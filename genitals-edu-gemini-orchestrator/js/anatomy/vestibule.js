/**
 * Sculpted Urogenital Sinus ->
 *  - Female: Recessed Glistening Vestibule, Urethral Papilla & Meatus, Deep 3D Vaginal Introitus Canal & Hymenal Caruncles
 *  - Male: Internal Tubular Spongy (Penile) Urethra running through the corpus spongiosum to the apical glans meatus
 */
import { clamp, lerp, smoothstep, gaussian, srgbToLinear, computeSmoothNormals } from '../core/math.js';
import { evalPhallusFrame, evalPhallusCrossSection } from './phallus.js';

const NR = 36; // Radial rings from center of vestibule/introitus outward to Hart's line
const NA = 52; // Angular resolution around vestibule

// Spongy urethra internal tube resolution
const US = 44;
const UT = 16;

export function createVestibuleSystem(THREE, matAtlas, matClay, matUrethraLumen) {
  // === 1. Female Vestibule + 3D Recessed Vaginal Introitus + Urethral Papilla ===
  const vCount = (NR + 1) * (NA + 1);
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const colors = new Float32Array(vCount * 3);
  const indices = new Uint32Array(NR * NA * 6);

  let ptr = 0;
  for (let ir = 0; ir <= NR; ir++) {
    for (let ia = 0; ia <= NA; ia++) {
      const vi = ir * (NA + 1) + ia;
      uvs[vi * 2] = ia / NA;
      uvs[vi * 2 + 1] = ir / NR;
      if (ir < NR && ia < NA) {
        const a = vi;
        const b = vi + 1;
        const c = vi + (NA + 1);
        const d = c + 1;
        indices[ptr++] = a; indices[ptr++] = b; indices[ptr++] = d;
        indices[ptr++] = a; indices[ptr++] = d; indices[ptr++] = c;
      }
    }
  }

  const vestGeo = new THREE.BufferGeometry();
  vestGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  vestGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  vestGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  vestGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  vestGeo.setIndex(new THREE.BufferAttribute(indices, 1));

  const vestibuleMesh = new THREE.Mesh(vestGeo, matAtlas);
  vestibuleMesh.userData.tissue = 'urogenitalSinus';
  vestibuleMesh.renderOrder = 3;

  // === 2. Male Internal Spongy Urethra Tube ===
  const uCount = (US + 1) * (UT + 1);
  const uPos = new Float32Array(uCount * 3);
  const uNorm = new Float32Array(uCount * 3);
  const uIdx = new Uint32Array(US * UT * 6);

  let uPtr = 0;
  for (let is = 0; is <= US; is++) {
    for (let it = 0; it <= UT; it++) {
      const vi = is * (UT + 1) + it;
      if (is < US && it < UT) {
        const a = vi;
        const b = vi + 1;
        const c = vi + (UT + 1);
        const d = c + 1;
        uIdx[uPtr++] = a; uIdx[uPtr++] = b; uIdx[uPtr++] = d;
        uIdx[uPtr++] = a; uIdx[uPtr++] = d; uIdx[uPtr++] = c;
      }
    }
  }

  const urethraGeo = new THREE.BufferGeometry();
  urethraGeo.setAttribute('position', new THREE.BufferAttribute(uPos, 3));
  urethraGeo.setAttribute('normal', new THREE.BufferAttribute(uNorm, 3));
  urethraGeo.setIndex(new THREE.BufferAttribute(uIdx, 1));

  const urethraMesh = new THREE.Mesh(urethraGeo, matUrethraLumen);
  urethraMesh.userData.tissue = 'urogenitalSinus';
  urethraMesh.renderOrder = 5;

  const labelAnchor = [0, -0.30, 0.02];

  function update(prof) {
    const vs = prof.vestibule;
    const ph = prof.phallus;
    const open = clamp(vs.open, 0, 1);
    const ar = prof.arousal || 0;

    // 1. Update Female / W7 Vestibule & 3D Introitus
    vestibuleMesh.visible = open > 0.03;
    if (vestibuleMesh.visible) {
      const cy = (vs.yTop + vs.yBot) * 0.5;
      const halfY = (vs.yTop - vs.yBot) * 0.5;

      for (let ir = 0; ir <= NR; ir++) {
        const rFrac = ir / NR; // 0 = deep center of vaginal introitus -> 1 = outer vestibular margin
        for (let ia = 0; ia <= NA; ia++) {
          const ang = (ia / NA) * Math.PI * 2;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);

          // Almond-shaped vestibular perimeter tapering anteriorly & posteriorly
          const x = ca * vs.widthX * rFrac * (0.72 + 0.28 * (1 - sa * sa));
          const y = cy + sa * halfY * rFrac;

          // Base vestibular bowl elevation (slightly recessed below labia minora roots)
          let z = vs.depthZ + 0.14 * Math.pow(rFrac, 1.4);

          // Distance to Vaginal Introitus center
          const dxI = x / Math.max(0.02, vs.introitusRx);
          const dyI = (y - vs.introitusY) / Math.max(0.02, vs.introitusRy);
          const dI = Math.hypot(dxI, dyI);

          // Deep 3D recessed vaginal introitus canal with soft mucosal wall & hymenal caruncles
          const canal = 1.0 - smoothstep(0.45, 1.15, dI);
          const hymenRim = gaussian(dI, 1.02, 0.18) * vs.hymenStrength;
          const caruncleWave = 0.5 + 0.5 * Math.sin(Math.atan2(dyI, dxI) * 7 + 0.5) * Math.cos(Math.atan2(dyI, dxI) * 3 - 0.3);
          z -= vs.canalDepth * Math.pow(canal, 1.35);
          z += hymenRim * (0.028 + 0.024 * caruncleWave);

          // Urethral Papilla & External Urethral Meatus (small raised rosette anterior to introitus)
          const dU = Math.hypot(x / 0.065, (y - vs.urethraY) / 0.075);
          const papilla = gaussian(dU, 0.85, 0.45) * vs.hymenStrength * 0.036;
          const meatusDimple = gaussian(dU, 0, 0.38) * (0.045 + 0.02 * vs.hymenStrength);
          z += papilla - meatusDimple;

          const vi = ir * (NA + 1) + ia;
          positions[vi * 3] = x * open;
          positions[vi * 3 + 1] = y;
          positions[vi * 3 + 2] = z;

          // Rich moist Netter mucosal coloring:
          // Outer vestibule = warm glistening coral-rose; deep vaginal introitus & urethral meatus = deep shadowed plum-crimson
          let r = lerp(0.80, 0.70, ar * 0.4);
          let g = lerp(0.42, 0.24, ar * 0.45);
          let b = lerp(0.46, 0.30, ar * 0.40);

          // Hymenal caruncles slightly brighter pink
          r += hymenRim * 0.06;
          g += hymenRim * 0.05;
          b += hymenRim * 0.05;

          // Deep anatomical interior shadow inside vaginal canal & urethral orifice
          const darkCanal = clamp(canal * 0.92 + gaussian(dU, 0, 0.36) * 0.78, 0, 0.96);
          r = lerp(r, 0.22, darkCanal);
          g = lerp(g, 0.05, darkCanal);
          b = lerp(b, 0.09, darkCanal);

          colors[vi * 3]     = srgbToLinear(clamp(r, 0.05, 1.0));
          colors[vi * 3 + 1] = srgbToLinear(clamp(g, 0.02, 1.0));
          colors[vi * 3 + 2] = srgbToLinear(clamp(b, 0.03, 1.0));
        }
      }

      computeSmoothNormals(positions, indices, normals);
      vestGeo.attributes.position.needsUpdate = true;
      vestGeo.attributes.normal.needsUpdate = true;
      vestGeo.attributes.color.needsUpdate = true;

      labelAnchor[0] = 0;
      labelAnchor[1] = vs.introitusY * 0.6 + vs.urethraY * 0.4;
      labelAnchor[2] = vs.depthZ + 0.08;
    }

    // 2. Update Male Internal Spongy Urethra Tube
    const uVis = vs.spongyUrethraVis;
    urethraMesh.visible = uVis > 0.05;
    if (urethraMesh.visible) {
      const tubeR = 0.045 * (0.65 + 0.35 * prof.maturity);
      for (let is = 0; is <= US; is++) {
        const s = lerp(0.02, 0.96, is / US);
        const f = evalPhallusFrame(s, ph);
        const csVentral = evalPhallusCrossSection(s, Math.PI * 1.5, ph, prof.sexMale);
        // Seat the spongy urethra cleanly inside the ventral corpus spongiosum (~55% toward ventral wall)
        const offsetD = csVentral.localD * 0.52;
        const cx = f.pos[0] + f.D[0] * offsetD;
        const cy = f.pos[1] + f.D[1] * offsetD;
        const cz = f.pos[2] + f.D[2] * offsetD;

        for (let it = 0; it <= UT; it++) {
          const th = (it / UT) * Math.PI * 2;
          const ca = Math.cos(th);
          const sa = Math.sin(th);
          const vi = is * (UT + 1) + it;
          uPos[vi * 3]     = cx + (f.R[0] * ca + f.D[0] * sa) * tubeR;
          uPos[vi * 3 + 1] = cy + (f.R[1] * ca + f.D[1] * sa) * tubeR;
          uPos[vi * 3 + 2] = cz + (f.R[2] * ca + f.D[2] * sa) * tubeR;
        }

        if (is === Math.floor(US * 0.55) && !vestibuleMesh.visible) {
          labelAnchor[0] = cx;
          labelAnchor[1] = cy;
          labelAnchor[2] = cz;
        }
      }
      computeSmoothNormals(uPos, uIdx, uNorm);
      urethraGeo.attributes.position.needsUpdate = true;
      urethraGeo.attributes.normal.needsUpdate = true;
    }
  }

  return { vestibuleMesh, urethraMesh, update, labelAnchor };
}
