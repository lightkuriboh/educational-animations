/**
 * Visual Style Engine (Netter Clinical Atlas vs. Embryology Clay),
 * Dynamic Scrotal Opacity & Fresnel Shell Control, and Per-Frame Tissue Highlighting
 */
import { STYLE_SETS, KEYS, EMISSIVE_BASE } from '../config.js';
import { state } from '../state.js';
import { MAT, EXTRA_MATS } from '../core/materials.js';
import { meshContext } from '../anatomy/assembler.js';
import { scene, ambient, hemi, keyLight, fillLight, rimLight, viewport } from './scene.js';

const gsap = window.gsap;

let onLabelsToggle = null;

export function initStyles(callbacks = {}) {
  onLabelsToggle = callbacks.onLabelsToggle;
  document.getElementById('btn-style-atlas')?.addEventListener('click', () => setStyle('atlas'));
  document.getElementById('btn-style-clay')?.addEventListener('click', () => setStyle('clay'));
}

export function setStyle(name) {
  state.style = name === 'clay' ? 'clay' : 'atlas';
  const atlas = state.style === 'atlas';
  const S = STYLE_SETS[state.style];

  if (meshContext.meshTissue) {
    meshContext.meshTissue.forEach(([m, k]) => {
      m.material = MAT[state.style][k];
    });
  }
  if (meshContext.extraStyleMeshes) {
    meshContext.extraStyleMeshes.forEach(item => {
      item.mesh.material = atlas ? item.atlas : item.clay;
    });
  }
  if (meshContext.pelvis && state.derived) {
    meshContext.pelvis.update(state.derived, state.style);
  }
  if (scene) scene.background.setHex(S.sceneBg);

  if (ambient) gsap.to(ambient, { intensity: S.amb, duration: 0.35 });
  if (hemi) {
    hemi.color.setHex(S.hemiSky);
    hemi.groundColor.setHex(S.hemiGround);
    gsap.to(hemi, { intensity: S.hemi, duration: 0.35 });
  }
  if (keyLight) {
    keyLight.color.setHex(S.keyColor);
    gsap.to(keyLight, { intensity: S.key, duration: 0.35 });
  }
  if (fillLight) {
    fillLight.color.setHex(S.fillColor);
    gsap.to(fillLight, { intensity: S.fill, duration: 0.35 });
  }
  if (rimLight) {
    rimLight.color.setHex(S.rimColor);
    gsap.to(rimLight, { intensity: S.rim, duration: 0.35 });
  }

  viewport?.classList.toggle('atlas', atlas);
  document.body.classList.toggle('atlas-on', atlas);

  const btnAtlas = document.getElementById('btn-style-atlas');
  const btnClay = document.getElementById('btn-style-clay');
  if (btnAtlas) {
    btnAtlas.classList.toggle('active', atlas);
    btnAtlas.setAttribute('aria-pressed', String(atlas));
  }
  if (btnClay) {
    btnClay.classList.toggle('active', !atlas);
    btnClay.setAttribute('aria-pressed', String(!atlas));
  }

  if (onLabelsToggle) onLabelsToggle(atlas);
}

/**
 * Per-frame material updates:
 *  - Highlight pulsing & non-selected tissue dimming
 *  - Dynamic Scrotal Opacity + Fresnel shell uniform + internal median septum reveal
 *  - Dynamic dartos rugae bump modulation during male arousal
 *  - Internal spongy urethra reveal when urogenitalSinus is isolated or scrotum opacity is lowered
 */
export function applyVisuals(time) {
  const hl = state.highlight;
  const p = state.derived;
  if (!p) return;

  const pulse = 0.24 + 0.16 * Math.sin(time * 4.2);
  const isMaleScrotum = p.swellings.scrotal > 0.35;
  const userScrotumOp = isMaleScrotum ? state.scrotumOpacity : 1.0;

  // 1. Primary tissue materials
  for (const k of KEYS) {
    const dim = hl && hl !== k ? 0.26 : 1.0;

    for (const set of ['atlas', 'clay']) {
      const m = MAT[set][k];
      if (!m) continue;

      let targetOp = dim;
      if (k === 'labioscrotalSwellings' && isMaleScrotum) {
        // Combine user scrotum opacity slider with highlight dimming (also auto-dim if user highlights internal testes!)
        const testesFocusCap = hl === 'testes' ? Math.min(userScrotumOp, 0.24) : userScrotumOp;
        targetOp = testesFocusCap * (hl && hl !== k && hl !== 'testes' ? 0.45 : 1.0);
        if (m.userData.shaderUniforms) {
          m.userData.shaderUniforms.uShellOpacity.value = targetOp;
        }
        // Modulate dartos rugae bump contrast dynamically with arousal/contraction
        if (m.bumpMap) {
          m.bumpScale = (set === 'atlas' ? 0.016 : 0.008) + p.swellings.rugaeStrength * (set === 'atlas' ? 0.020 : 0.010);
        }
      } else if (m.userData.shaderUniforms) {
        m.userData.shaderUniforms.uShellOpacity.value = targetOp;
      }

      const isTransparent = targetOp < 0.99;
      if (m.transparent !== isTransparent) {
        m.transparent = isTransparent;
        m.needsUpdate = true;
      }
      m.opacity = targetOp;
      m.depthWrite = !isTransparent;
      m.emissiveIntensity = hl === k ? pulse : EMISSIVE_BASE[set];
    }
  }

  // 1b. Labia Majora dedicated smooth skin Atlas material tracks 'labioscrotalSwellings' highlight/dimming
  if (EXTRA_MATS.labiaMajoraAtlas) {
    const labDim = hl && hl !== 'labioscrotalSwellings' ? 0.26 : 1.0;
    const isT = labDim < 0.99;
    if (EXTRA_MATS.labiaMajoraAtlas.transparent !== isT) {
      EXTRA_MATS.labiaMajoraAtlas.transparent = isT;
      EXTRA_MATS.labiaMajoraAtlas.needsUpdate = true;
    }
    EXTRA_MATS.labiaMajoraAtlas.opacity = labDim;
    EXTRA_MATS.labiaMajoraAtlas.depthWrite = !isT;
    EXTRA_MATS.labiaMajoraAtlas.emissiveIntensity = hl === 'labioscrotalSwellings' ? pulse : EMISSIVE_BASE.atlas;
  }

  // Hide scrotum mesh completely at 0% opacity to avoid any edge artifact
  if (meshContext.scrotum && meshContext.scrotum.scrotumMesh) {
    const scVis = p.swellings.scrotal > 0.20 && userScrotumOp > 0.01;
    meshContext.scrotum.scrotumMesh.visible = scVis;
  }

  // 2. Epididymis & Spermatic Cord secondary materials track 'testes' highlight & dimming
  const testesDim = hl && hl !== 'testes' ? 0.26 : 1.0;
  [EXTRA_MATS.epididymisAtlas, EXTRA_MATS.epididymisClay, EXTRA_MATS.cordAtlas, EXTRA_MATS.cordClay].forEach(m => {
    if (!m) return;
    const isT = testesDim < 0.99;
    if (m.transparent !== isT) { m.transparent = isT; m.needsUpdate = true; }
    m.opacity = testesDim;
    m.depthWrite = !isT;
    m.emissiveIntensity = hl === 'testes' ? pulse : EMISSIVE_BASE[state.style];
  });

  // 3. Internal Median Scrotal Septum subtly revealed when scrotal wall is translucent
  if (meshContext.scrotum && meshContext.scrotum.septumMesh && EXTRA_MATS.septum) {
    const showSeptum = isMaleScrotum && userScrotumOp < 0.85 && userScrotumOp > 0.02;
    meshContext.scrotum.septumMesh.visible = showSeptum;
    if (showSeptum) {
      EXTRA_MATS.septum.opacity = 0.22 * (1.0 - userScrotumOp * 0.65);
    }
  }

  // 4. Internal Male Spongy Urethra lumen revealed when Urogenital Sinus is highlighted or scrotum cutaway is active
  if (EXTRA_MATS.urethraLumen && meshContext.vestibule) {
    const isMale = p.sexMale > 0.45;
    const revealSinus = isMale && (hl === 'urogenitalSinus' || userScrotumOp < 0.45);
    meshContext.vestibule.urethraMesh.visible = revealSinus;
    if (revealSinus) {
      EXTRA_MATS.urethraLumen.opacity = hl === 'urogenitalSinus' ? 0.92 : (0.45 - userScrotumOp) * 1.1;
      EXTRA_MATS.urethraLumen.emissiveIntensity = hl === 'urogenitalSinus' ? pulse + 0.15 : 0.10;
    }
  }

  // 5. Female mucosal hydration sheen increases slightly during arousal
  if (MAT.atlas.urogenitalSinus && MAT.atlas.urogenitalFolds) {
    const wet = p.sexFemale * (p.arousal || 0);
    MAT.atlas.urogenitalSinus.roughness = 0.24 - 0.10 * wet;
    MAT.atlas.urogenitalFolds.roughness = 0.30 - 0.10 * wet;
  }
}
