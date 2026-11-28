/**
 * Three.js Scene, Tone-Mapped Studio Lighting, OrbitControls & Opacity-Aware Raycasting
 * When scrotal opacity is reduced (< 70%), raycasting intelligently passes through the
 * translucent scrotal shell so users can directly hover and select the internal testicles!
 */
import { CAM, STYLE_SETS } from '../config.js';
import { state } from '../state.js';
import { pickables } from '../anatomy/assembler.js';

const THREE = window.THREE;

export let scene, camera, renderer, controls;
export let ambient, hemi, keyLight, fillLight, rimLight;
export let viewport, canvas;

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
export let mouseIn = false;
let downPos = null;

let onHighlightChange = null;
let onPinChange = null;

export function initScene(callbacks = {}) {
  onHighlightChange = callbacks.onHighlightChange;
  onPinChange = callbacks.onPinChange;

  viewport = document.getElementById('viewport');
  canvas = document.getElementById('gl');

  const S = STYLE_SETS[state.style] || STYLE_SETS.atlas;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(S.sceneBg);

  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(...CAM.pos);

  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  controls = new THREE.OrbitControls(camera, canvas);
  Object.assign(controls, {
    enableDamping: true,
    dampingFactor: 0.08,
    minDistance: 2.6,
    maxDistance: 13.0,
    enablePan: true
  });
  controls.target.set(...CAM.target);
  controls.update();

  // Soft 4-point medical illustration lighting (Netter studio rig)
  ambient = new THREE.AmbientLight(0xfff7ee, S.amb);
  hemi = new THREE.HemisphereLight(S.hemiSky, S.hemiGround, S.hemi);
  keyLight = new THREE.DirectionalLight(S.keyColor, S.key);
  keyLight.position.set(3.2, 4.4, 5.4);

  fillLight = new THREE.DirectionalLight(S.fillColor, S.fill);
  fillLight.position.set(-4.2, 1.2, 3.8);

  rimLight = new THREE.DirectionalLight(S.rimColor, S.rim);
  rimLight.position.set(-2.5, -3.2, -3.4);

  scene.add(ambient, hemi, keyLight, fillLight, rimLight);

  // Pointer interactions
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    mouseIn = true;
  });

  canvas.addEventListener('pointerleave', () => {
    mouseIn = false;
    if (!state.pinned && onHighlightChange) onHighlightChange(null);
  });

  canvas.addEventListener('pointerdown', e => {
    downPos = [e.clientX, e.clientY];
  });

  canvas.addEventListener('click', e => {
    if (downPos && Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]) > 5) return;
    const k = pickAt(mouse, e);
    togglePin(k);
  });

  return { scene, camera, renderer, controls };
}

/**
 * Opacity-aware anatomical raycasting:
 * If scrotal opacity is reduced (< 0.70), clicks/hovers pass through the translucent scrotal wall
 * to pick an underlying testicle, epididymis, or spermatic cord when present!
 */
export function pickAt(m, e) {
  if (e) {
    const r = canvas.getBoundingClientRect();
    m = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }
  raycaster.setFromCamera(m, camera);
  const visibleTargets = pickables.filter(o => {
    if (!o.visible) return false;
    if (o.parent && !o.parent.visible) return false;
    if (o.parent && o.parent.parent && !o.parent.parent.visible) return false;
    // Skip fully invisible cutaway scrotum completely
    if (o.userData.isScrotum && state.scrotumOpacity <= 0.03) return false;
    return true;
  });

  const hits = raycaster.intersectObjects(visibleTargets, false);
  if (!hits.length) return null;

  if (state.scrotumOpacity < 0.70 && hits[0].object.userData.isScrotum) {
    const internalHit = hits.find(h => h.object.userData.tissue === 'testes');
    if (internalHit) return 'testes';
  }
  return hits[0].object.userData.tissue || null;
}

export function togglePin(k) {
  if (!k || state.pinned === k) {
    state.pinned = null;
    if (onHighlightChange) onHighlightChange(null);
  } else {
    state.pinned = k;
    if (onHighlightChange) onHighlightChange(k);
  }
  if (onPinChange) onPinChange(state.pinned);
}

export function checkHoverPick() {
  if (mouseIn && !state.pinned) {
    const k = pickAt(mouse);
    if (k !== state.highlight && onHighlightChange) onHighlightChange(k);
  }
}

export function resizeViewport() {
  if (!viewport || !renderer || !camera) return;
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 0.9 ? 38 / Math.max(0.56, (w / h) * 1.05) : 38;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}
