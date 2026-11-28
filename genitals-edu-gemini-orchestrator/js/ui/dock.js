/**
 * Playback Dock Controls, Timeline Scrubber, Stage Jumps,
 * Physiological Arousal Controls & Scrotal Wall Opacity Inspector
 */
import { KEYS } from '../config.js';
import { state, curI18n, TERMS } from '../state.js';
import { clamp } from '../core/math.js';
import { updateMorph } from '../anatomy/assembler.js';
import { updateLabelTexts } from './labels.js';

const gsap = window.gsap;

let scrubber, arousalSlider, scrotumSlider, stagesContainer, ticksContainer;
let onStageChange = null;
let lastStageSig = '';

export function getStageMeta(t) {
  const L = curI18n().stageMeta;
  if (state.advMode) {
    if (t < 0.12) return { key: 's0', title: L.s0Title, sub: L.s0Sub, color: '#8B5CF6' };
    if (t < 0.38) return { key: 'femaleNeo', title: L.femaleNeoTitle, sub: L.femaleNeoSub, color: '#F472B6' };
    if (t < 0.62) return { key: 'femaleAdult', title: L.femaleAdultTitle, sub: L.femaleAdultSub, color: '#EC4899' };
    if (t < 0.88) return { key: 'maleNeo', title: L.maleNeoTitle, sub: L.maleNeoSub, color: '#60A5FA' };
    return { key: 'maleAdult', title: L.maleAdultTitle, sub: L.maleAdultSub, color: '#3B82F6' };
  } else {
    if (t < 0.15 || t > 0.85) return { key: 's0', title: L.s0Title, sub: L.s0SubStd, color: '#8B5CF6' };
    if (t < 0.50) return { key: 'femaleNeo', title: L.femaleNeoTitle, sub: L.femaleNeoSubStd, color: '#EC4899' };
    return { key: 'maleNeo', title: L.maleNeoTitle, sub: L.maleNeoSubStd, color: '#3B82F6' };
  }
}

export function initDock(callbacks = {}) {
  onStageChange = callbacks.onStageChange;

  scrubber = document.getElementById('scrubber');
  arousalSlider = document.getElementById('arousal-slider');
  scrotumSlider = document.getElementById('scrotum-opacity-slider');
  stagesContainer = document.getElementById('stages-container');
  ticksContainer = document.getElementById('ticks');

  // Play / Pause / Loop
  document.getElementById('btn-play')?.addEventListener('click', () => setPlaying(!state.playing));
  const btnLoop = document.getElementById('btn-loop');
  btnLoop?.addEventListener('click', () => {
    state.loop = !state.loop;
    btnLoop.classList.toggle('on', state.loop);
    btnLoop.setAttribute('aria-pressed', String(state.loop));
  });

  // Scrubber events
  if (scrubber) {
    scrubber.addEventListener('pointerdown', () => {
      state.scrubbing = true;
      gsap.killTweensOf(state, 't');
      state.tweening = false;
    });
    ['pointerup', 'pointercancel', 'blur', 'change'].forEach(ev => {
      scrubber.addEventListener(ev, () => { state.scrubbing = false; });
    });
    scrubber.addEventListener('input', () => {
      gsap.killTweensOf(state, 't');
      state.tweening = false;
      state.t = scrubber.value / 1000;
      updateMorph(state.t, state);
      updateUIFromT();
    });
  }

  // Advanced Adult & Arousal toggle
  document.getElementById('btn-adv')?.addEventListener('click', () => setAdvMode(!state.advMode));

  // Scrotum Opacity slider & presets
  if (scrotumSlider) {
    scrotumSlider.addEventListener('input', e => setScrotumOpacity(parseFloat(e.target.value) / 100, false));
  }
  document.getElementById('btn-scrotum-100')?.addEventListener('click', () => setScrotumOpacity(1.0, true));
  document.getElementById('btn-scrotum-35')?.addEventListener('click', () => setScrotumOpacity(0.35, true));
  document.getElementById('btn-scrotum-12')?.addEventListener('click', () => setScrotumOpacity(0.12, true));
  document.getElementById('btn-scrotum-0')?.addEventListener('click', () => setScrotumOpacity(0.0, true));

  // Arousal slider & presets
  if (arousalSlider) {
    arousalSlider.addEventListener('input', e => setArousal(parseFloat(e.target.value), false));
  }
  document.getElementById('btn-arousal-0')?.addEventListener('click', () => setArousal(0, true));
  document.getElementById('btn-arousal-50')?.addEventListener('click', () => setArousal(50, true));
  document.getElementById('btn-arousal-100')?.addEventListener('click', () => setArousal(100, true));

  const btnPulse = document.getElementById('btn-arousal-pulse');
  btnPulse?.addEventListener('click', () => {
    state.arousalPulse = !state.arousalPulse;
    btnPulse.classList.toggle('active', state.arousalPulse);
    const L = curI18n();
    btnPulse.textContent = state.arousalPulse ? L.arousalPulseStop : L.arousalPulsePlay;
    if (state.arousalPulse) {
      const loopPulse = () => {
        if (!state.arousalPulse) return;
        gsap.to(state, {
          arousal: state.arousal > 0.5 ? 0 : 1,
          duration: 2.4,
          ease: 'power1.inOut',
          onUpdate: () => {
            if (arousalSlider) arousalSlider.value = Math.round(state.arousal * 100);
            syncArousalUI();
            updateMorph(state.t, state);
          },
          onComplete: loopPulse
        });
      };
      loopPulse();
    } else {
      gsap.killTweensOf(state, 'arousal');
    }
  });

  buildDockControls();
  updatePlayIcon();
  syncScrotumUI();
}

export function updatePlayIcon() {
  const icPlay = document.getElementById('ic-play');
  const icPause = document.getElementById('ic-pause');
  if (icPlay) icPlay.style.display = state.playing ? 'none' : 'block';
  if (icPause) icPause.style.display = state.playing ? 'block' : 'none';
}

export function setPlaying(v) {
  state.playing = v;
  if (v && !state.loop && state.t >= 1) {
    state.t = 0;
    state.dwell = 0;
  }
  updatePlayIcon();
}

export function jumpTo(target) {
  gsap.killTweensOf(state, 't');
  state.tweening = true;
  gsap.to(state, {
    t: target,
    duration: 1.5,
    ease: 'power2.inOut',
    onUpdate: () => {
      updateMorph(state.t, state);
      updateUIFromT();
    },
    onComplete: () => {
      state.tweening = false;
      state.dwell = 1.4;
    }
  });
}

export function setAdvMode(v) {
  state.advMode = v;
  const btnAdv = document.getElementById('btn-adv');
  if (btnAdv) {
    btnAdv.classList.toggle('on', v);
    btnAdv.setAttribute('aria-pressed', String(v));
  }
  buildDockControls();
  if (v && Math.abs(state.t - 1 / 3) < 0.05) state.t = 0.50;
  if (v && Math.abs(state.t - 2 / 3) < 0.05) state.t = 1.00;
  updateMorph(state.t, state);
  updateUIFromT();
}

export function setScrotumOpacity(val01, animate = false) {
  const target = clamp(val01, 0, 1);
  gsap.killTweensOf(state, 'scrotumOpacity');
  if (animate) {
    gsap.to(state, {
      scrotumOpacity: target,
      duration: 0.55,
      ease: 'power2.out',
      onUpdate: () => {
        if (scrotumSlider) scrotumSlider.value = Math.round(state.scrotumOpacity * 100);
        syncScrotumUI();
      }
    });
  } else {
    state.scrotumOpacity = target;
    if (scrotumSlider) scrotumSlider.value = Math.round(target * 100);
    syncScrotumUI();
  }
}

export function cycleScrotumOpacity() {
  if (state.scrotumOpacity > 0.65) setScrotumOpacity(0.35, true);
  else if (state.scrotumOpacity > 0.18) setScrotumOpacity(0.12, true);
  else if (state.scrotumOpacity > 0.02) setScrotumOpacity(0.0, true);
  else setScrotumOpacity(1.0, true);
}

export function syncScrotumUI() {
  const pct = Math.round(state.scrotumOpacity * 100);
  const L = curI18n();
  const badge = document.getElementById('scrotum-badge');
  if (badge) {
    if (pct >= 98) badge.textContent = L.scrotumBadgeOpaque;
    else if (pct <= 2) badge.textContent = L.scrotumBadgeCutaway;
    else badge.textContent = L.scrotumBadgeTranslucent(pct);
  }
  if (scrotumSlider && Number(scrotumSlider.value) !== pct) {
    scrotumSlider.value = pct;
  }
  const b100 = document.getElementById('btn-scrotum-100');
  const b35 = document.getElementById('btn-scrotum-35');
  const b12 = document.getElementById('btn-scrotum-12');
  const b0 = document.getElementById('btn-scrotum-0');
  if (b100) b100.classList.toggle('active', pct >= 95);
  if (b35) b35.classList.toggle('active', pct >= 25 && pct <= 45);
  if (b12) b12.classList.toggle('active', pct >= 5 && pct <= 20);
  if (b0) b0.classList.toggle('active', pct <= 2);

  // Show Scrotum Opacity box whenever Male anatomy is present
  const scrotumBox = document.getElementById('scrotum-box');
  const isMale = state.derived ? state.derived.swellings.scrotal > 0.35 : false;
  if (scrotumBox) scrotumBox.classList.toggle('show', isMale);
}

export function setArousal(val, animate) {
  const num = clamp(val / 100, 0, 1);
  gsap.killTweensOf(state, 'arousal');
  if (animate) {
    gsap.to(state, {
      arousal: num,
      duration: 1.15,
      ease: 'power2.out',
      onUpdate: () => {
        if (arousalSlider) arousalSlider.value = Math.round(state.arousal * 100);
        syncArousalUI();
        updateMorph(state.t, state);
      }
    });
  } else {
    state.arousal = num;
    if (arousalSlider) arousalSlider.value = Math.round(num * 100);
    syncArousalUI();
    updateMorph(state.t, state);
  }
}

export function syncArousalUI() {
  const pct = Math.round(state.arousal * 100);
  const isMale = state.derived ? state.derived.sexMale > 0.5 : false;
  const L = curI18n();
  let statusText;
  if (pct === 0) statusText = L.arousalBadgeResting;
  else if (pct < 60) statusText = isMale ? L.arousalBadgeMalePlat(pct) : L.arousalBadgeFemalePlat(pct);
  else statusText = isMale ? L.arousalBadgeMalePeak(pct) : L.arousalBadgeFemalePeak(pct);

  const badge = document.getElementById('arousal-badge');
  if (badge) badge.textContent = statusText;

  document.getElementById('btn-arousal-0')?.classList.toggle('active', pct === 0);
  document.getElementById('btn-arousal-50')?.classList.toggle('active', pct >= 40 && pct <= 60);
  document.getElementById('btn-arousal-100')?.classList.toggle('active', pct === 100);
}

export function buildDockControls() {
  if (!stagesContainer || !ticksContainer) return;
  const L = curI18n();
  const list = state.advMode ? L.stagesAdv : L.stagesStd;
  stagesContainer.innerHTML = '';
  ticksContainer.innerHTML = '';

  list.forEach((s, idx) => {
    if (idx < list.length - (state.advMode ? 0 : 1)) {
      const b = document.createElement('button');
      b.className = 'stg';
      b.dataset.t = String(s.t);
      b.innerHTML = '<i></i>' + s.label;
      b.addEventListener('click', () => jumpTo(s.t));
      stagesContainer.appendChild(b);
    }
    const tb = document.createElement('button');
    tb.dataset.t = String(s.t);
    tb.style.left = s.t * 100 + '%';
    tb.title = s.label;
    tb.textContent = s.tick;
    tb.addEventListener('click', () => jumpTo(s.t));
    ticksContainer.appendChild(tb);
  });

  const arousalBox = document.getElementById('arousal-box');
  if (arousalBox) arousalBox.classList.toggle('show', state.advMode);

  const btnAdv = document.getElementById('btn-adv');
  if (btnAdv) {
    btnAdv.classList.toggle('on', state.advMode);
    btnAdv.setAttribute('aria-pressed', String(state.advMode));
  }
}

export function advanceT(dt) {
  if (state.dwell > 0) {
    state.dwell -= dt;
    return;
  }
  const prev = state.t;
  let nt = prev + dt / state.duration;
  const milestones = state.advMode ? [0.25, 0.50, 0.75, 1.0] : [1 / 3, 2 / 3, 1];
  for (const m of milestones) {
    if (prev < m - 1e-9 && nt >= m) {
      nt = m;
      state.dwell = 1.4;
      break;
    }
  }
  if (nt >= 1) {
    if (state.loop) nt = 0;
    else {
      nt = 1;
      state.playing = false;
      updatePlayIcon();
    }
  }
  state.t = nt;
}

export function updateUIFromT() {
  const t = state.t;
  const pct = Math.round(t * 100);

  const stagePct = document.getElementById('stage-pct');
  if (stagePct) stagePct.textContent = pct + '%';
  if (scrubber && !state.scrubbing) scrubber.value = Math.round(t * 1000);

  const meta = getStageMeta(t);
  const sig = meta.title + meta.sub + (state.arousal > 0.05 ? `[Ar:${Math.round(state.arousal * 100)}]` : '');
  if (sig !== lastStageSig) {
    lastStageSig = sig;
    const stageTitle = document.getElementById('stage-title');
    const stageSub = document.getElementById('stage-sub');
    const d = document.getElementById('status-dot');
    if (stageTitle) stageTitle.textContent = meta.title;
    if (stageSub) stageSub.textContent = meta.sub;
    if (d) {
      d.style.background = meta.color;
      d.style.color = meta.color;
    }
  }

  const stepList = state.advMode ? [0, 0.25, 0.50, 0.75, 1.0] : [0, 1 / 3, 2 / 3, 1];
  const nearIdx = stepList.findIndex(m => Math.abs(t - m) <= 0.04);
  document.querySelectorAll('.stg').forEach((b, i) =>
    b.classList.toggle('active', nearIdx === i || (!state.advMode && i === 0 && nearIdx === stepList.length - 1))
  );
  document.querySelectorAll('.ticks button').forEach((b, i) =>
    b.classList.toggle('on', nearIdx === i)
  );

  KEYS.forEach(k => {
    const el = document.getElementById('der-' + k);
    if (el) el.textContent = '\u2192 ' + (TERMS.tissues[k][meta.key] || TERMS.tissues[k].s0);
  });

  updateLabelTexts(meta.key);
  if (onStageChange) onStageChange(meta);
  syncArousalUI();
  syncScrotumUI();
}

export function resetStageSig() {
  lastStageSig = '';
}
