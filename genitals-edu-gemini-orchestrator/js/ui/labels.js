/**
 * 3D-Projected Bilateral Anatomical Callout Labels & SVG Leader Lines
 * Includes dynamic Testis & Epididymis callout when Male anatomy is active!
 */
import { KEYS } from '../config.js';
import { state, TERMS, curI18n } from '../state.js';
import { getLabelAnchors } from '../anatomy/assembler.js';
import { camera, viewport, togglePin } from './scene.js';

const THREE = window.THREE;

export const lblEls = {};
export const lineEls = {};
export const dotEls = {};

let labelsEl, leadersEl;
const _v = new THREE.Vector3();
let onHighlightChange = null;

export function initLabels(callbacks = {}) {
  onHighlightChange = callbacks.onHighlightChange;
  labelsEl = document.getElementById('labels');
  leadersEl = document.getElementById('leaders');
  if (!labelsEl || !leadersEl) return;

  labelsEl.innerHTML = '';
  leadersEl.innerHTML = '';
  labelsEl.appendChild(leadersEl);

  const ns = 'http://www.w3.org/2000/svg';

  KEYS.forEach(k => {
    const d = document.createElement('div');
    d.className = 'lbl';
    d.dataset.tissue = k;
    d.textContent = TERMS.tissues[k].name;

    d.addEventListener('mouseenter', () => { if (!state.pinned && onHighlightChange) onHighlightChange(k); });
    d.addEventListener('mouseleave', () => { if (!state.pinned && onHighlightChange) onHighlightChange(null); });
    d.addEventListener('click', () => togglePin(k));

    labelsEl.appendChild(d);
    lblEls[k] = d;

    const l = document.createElementNS(ns, 'line');
    l.setAttribute('class', 'leader');
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('class', 'ldot');
    c.setAttribute('r', '3.2');

    leadersEl.appendChild(l);
    leadersEl.appendChild(c);
    lineEls[k] = l;
    dotEls[k] = c;
  });

  document.getElementById('btn-labels')?.addEventListener('click', () => setLabels(!state.labels));
}

export function setLabels(v) {
  state.labels = v;
  labelsEl?.classList.toggle('show', v);
  const btn = document.getElementById('btn-labels');
  if (btn) {
    btn.classList.toggle('on', v);
    btn.setAttribute('aria-pressed', String(v));
  }
}

export function updateLabelTexts(metaKey) {
  const aLabels = curI18n().arousalLabels;
  KEYS.forEach(k => {
    const el = lblEls[k];
    if (!el) return;
    let txt = metaKey === 's0' ? TERMS.tissues[k].name : (TERMS.tissues[k][metaKey] || TERMS.tissues[k].name);
    if (state.arousal > 0.4) {
      if (k === 'urogenitalFolds' && metaKey.startsWith('female')) txt = aLabels.partedLabia;
      if (k === 'genitalTubercle' && metaKey.startsWith('female')) txt = aLabels.tumescentClitoris;
      if (k === 'genitalTubercle' && metaKey.startsWith('male')) txt = aLabels.erectPenis;
      if (k === 'urogenitalSinus' && metaKey.startsWith('female')) txt = aLabels.patentVestibule;
      if (k === 'testes' && metaKey.startsWith('male')) txt = aLabels.elevatedTestes;
    }
    if (el.textContent !== txt) el.textContent = txt;
  });
}

export function updateLabels() {
  if (!state.labels || !state.derived || !viewport || !camera) return;
  const p = state.derived;
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const anchors = getLabelAnchors(p);
  const isMale = p.sexMale > 0.45;

  KEYS.forEach(k => {
    const el = lblEls[k];
    const ln = lineEls[k];
    const dt = dotEls[k];
    if (!el || !ln || !dt) return;

    // Hide Testes callout during female / W7 stages (ovaries are internal)
    if (k === 'testes' && (!isMale || p.testes.visible < 0.3)) {
      el.style.display = 'none';
      ln.style.display = 'none';
      dt.style.display = 'none';
      return;
    }

    _v.set(...anchors[k]).project(camera);
    if (_v.z > 1) {
      el.style.display = 'none';
      ln.style.display = 'none';
      dt.style.display = 'none';
      return;
    }

    el.style.display = '';
    ln.style.display = '';
    dt.style.display = '';

    const sx = (_v.x * 0.5 + 0.5) * w;
    const sy = (-_v.y * 0.5 + 0.5) * h;

    // Bilateral balanced Netter plate callout placement (guaranteed clear of top-left legend & bottom dock!)
    const isRight = k === 'urogenitalFolds' || k === 'labioscrotalSwellings' || k === 'testes';
    const ew = el.offsetWidth;
    const tx = isRight ? Math.max(16, w - ew - 42) : 18;

    const legendEl = document.getElementById('legend');
    const legendBottom = legendEl
      ? legendEl.offsetTop + legendEl.offsetHeight + 14
      : 0.42 * h;
    const leftBaseY = Math.max(legendBottom, 0.50 * h);

    const tyMap = {
      genitalTubercle: Math.min(leftBaseY, h - 220),
      urogenitalSinus: Math.min(leftBaseY + 38, h - 182),
      urogenitalFolds: 0.16 * h,
      labioscrotalSwellings: 0.36 * h,
      testes: 0.56 * h
    };
    const ty = tyMap[k];

    el.style.transform = `translate3d(${tx}px,${ty}px,0)`;
    ln.setAttribute('x1', sx);
    ln.setAttribute('y1', sy);
    ln.setAttribute('x2', isRight ? tx : tx + ew);
    ln.setAttribute('y2', ty + 12);
    dt.setAttribute('cx', sx);
    dt.setAttribute('cy', sy);
  });
}
