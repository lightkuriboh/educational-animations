/**
 * Netter Atlas Anatomical Edition — Main Application Orchestrator
 */
import { CAM } from './config.js';
import { state } from './state.js';
import { getInitialLanguage } from './i18n/index.js';
import { initScene, scene, camera, renderer, controls, checkHoverPick, resizeViewport } from './ui/scene.js';
import { initMeshes, updateMorph, getOrganBounds } from './anatomy/assembler.js';
import { initStyles, setStyle, applyVisuals } from './ui/style.js';
import {
  initDock, advanceT, updateUIFromT, updatePlayIcon,
  jumpTo, setPlaying, setAdvMode, setArousal, setScrotumOpacity, cycleScrotumOpacity
} from './ui/dock.js';
import { initPanel, setHighlight, setPanelOpen, togglePanel, renderInfoCard } from './ui/panel.js';
import { initLabels, setLabels, updateLabels } from './ui/labels.js';
import { applyLanguage } from './ui/i18n-ui.js';

const THREE = window.THREE;
const gsap = window.gsap;

(function initApp() {
  if (typeof THREE === 'undefined' || typeof gsap === 'undefined' || !THREE.OrbitControls) {
    const err = document.getElementById('gl-error');
    if (err) err.style.display = 'grid';
    return;
  }

  // 1. Scene & Opacity-Aware Raycasting
  initScene({
    onHighlightChange: k => setHighlight(k),
    onPinChange: () => {}
  });
  controls.addEventListener('start', () => { state.autoFrame = false; });

  // 2. Build All Netter-Grade Procedural Anatomical Meshes
  initMeshes(scene, THREE);

  // 3. Visual Styles (Netter Atlas / Embryology Clay)
  initStyles({
    onLabelsToggle: atlasActive => setLabels(atlasActive)
  });

  // 4. Dock, Scrubber, Arousal & Scrotum Opacity Controls
  initDock({
    onStageChange: () => {
      if (state.highlight) renderInfoCard();
    }
  });

  // 5. Educational Guide Panel & Homology Matrix
  initPanel();

  // 6. Bilateral 3D Anatomical Labels
  initLabels({
    onHighlightChange: k => setHighlight(k)
  });

  // 7. Reset Camera Button
  document.getElementById('btn-reset')?.addEventListener('click', () => {
    state.autoFrame = true;
    gsap.to(camera.position, { x: CAM.pos[0], y: CAM.pos[1], z: CAM.pos[2], duration: 0.9, ease: 'power2.out' });
    gsap.to(controls.target, { x: CAM.target[0], y: CAM.target[1], z: CAM.target[2], duration: 0.9, ease: 'power2.out' });
  });

  // 8. Language Selector
  document.getElementById('lang-select')?.addEventListener('change', e => applyLanguage(e.target.value));

  // 9. Keyboard Shortcuts
  window.addEventListener('keydown', e => {
    const tag = e.target.tagName;
    if (tag === 'INPUT' && e.code !== 'Space' && !/^[12345sSaAlLiIoO]$/.test(e.key)) return;
    if (e.code === 'Space') {
      if (tag === 'BUTTON') return;
      e.preventDefault();
      setPlaying(!state.playing);
    } else if (e.key === '1') jumpTo(0);
    else if (e.key === '2') jumpTo(state.advMode ? 0.25 : 1 / 3);
    else if (e.key === '3') jumpTo(state.advMode ? 0.50 : 2 / 3);
    else if (e.key === '4' && state.advMode) jumpTo(0.75);
    else if (e.key === '5' && state.advMode) jumpTo(1.0);
    else if (e.key === 's' || e.key === 'S') setStyle(state.style === 'atlas' ? 'clay' : 'atlas');
    else if (e.key === 'l' || e.key === 'L') setLabels(!state.labels);
    else if (e.key === 'a' || e.key === 'A') setAdvMode(!state.advMode);
    else if (e.key === 'o' || e.key === 'O') cycleScrotumOpacity();
    else if (e.key === 'i' || e.key === 'I') togglePanel();
    else if (e.key === 'Escape') {
      const panel = document.getElementById('panel');
      if (panel && !panel.classList.contains('collapsed')) setPanelOpen(false);
    }
  });

  // 10. Viewport ResizeObserver
  const viewport = document.getElementById('viewport');
  if (viewport) new ResizeObserver(resizeViewport).observe(viewport);

  // 11. Defaults: Netter Clinical Atlas, Advanced Adult Mode, Playing Animation
  state.playing = true;
  applyLanguage(getInitialLanguage());
  setStyle('atlas');

  // 12. Parse URL Deep-Link Parameters
  const urlParams = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search) : null;
  if (urlParams) {
    if (urlParams.has('adv')) setAdvMode(urlParams.get('adv') === '1');
    if (urlParams.has('t')) {
      state.t = parseFloat(urlParams.get('t'));
      state.playing = false;
    }
    if (urlParams.has('play')) state.playing = urlParams.get('play') === '1';
    if (urlParams.has('style')) setStyle(urlParams.get('style'));
    if (urlParams.has('labels')) setLabels(urlParams.get('labels') === '1');
    if (urlParams.has('arousal')) setArousal(parseFloat(urlParams.get('arousal')), false);
    if (urlParams.has('scrotumOpacity')) setScrotumOpacity(parseFloat(urlParams.get('scrotumOpacity')), false);
    if (urlParams.has('panel')) setPanelOpen(urlParams.get('panel') === '1');
    if (urlParams.has('cam')) {
      const parts = urlParams.get('cam').split(',').map(Number);
      if (parts.length === 3 && parts.every(Number.isFinite)) {
        state.autoFrame = false;
        camera.position.set(parts[0], parts[1], parts[2]);
        controls.update();
      }
    }
  }

  // 13. Initial Sync
  resizeViewport();
  updatePlayIcon();
  updateMorph(state.t, state);
  updateUIFromT();

  // 14. Main Render Loop
  let last = performance.now();
  let lastT = -1;
  let lastArousal = -1;
  const _c = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _dir = new THREE.Vector3();

  function autoFrame(dt) {
    if (!state.autoFrame || state.scrubbing) return;
    const b = getOrganBounds(THREE);
    if (!b || b.isEmpty()) return;
    b.getCenter(_c);
    b.getSize(_s);
    const fovV = THREE.MathUtils.degToRad(camera.fov);
    const fitH = (_s.y * 1.95) / (2 * Math.tan(fovV / 2));
    const fitW = (_s.x * 1.85) / (2 * Math.tan(fovV / 2) * camera.aspect);
    const dist = THREE.MathUtils.clamp(Math.max(fitH, fitW) + _s.z * 1.05, 5.2, 11.4);
    const k = 1 - Math.exp(-dt * 2.4);
    controls.target.x += (0 - controls.target.x) * k;
    // Shift target slightly downward so organ frames cleanly above the bottom dock and below the top header
    controls.target.y += ((_c.y - 0.34) - controls.target.y) * k;
    controls.target.z += (_c.z * 0.38 - controls.target.z) * k;
    _dir.copy(camera.position).sub(controls.target).normalize();
    const cur = camera.position.distanceTo(controls.target);
    camera.position.copy(controls.target).addScaledVector(_dir, cur + (dist - cur) * k);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) {
      last = now;
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (state.playing && !state.scrubbing && !state.tweening) {
      advanceT(dt);
    }

    if (state.t !== lastT || state.arousal !== lastArousal) {
      updateMorph(state.t, state);
      lastT = state.t;
      lastArousal = state.arousal;
      updateUIFromT();
    }

    checkHoverPick();
    applyVisuals(now / 1000);
    autoFrame(dt);
    controls.update();
    renderer.render(scene, camera);
    updateLabels();
  }

  requestAnimationFrame(frame);
})();
