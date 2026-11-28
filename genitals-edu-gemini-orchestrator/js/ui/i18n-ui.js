/**
 * UI Internationalization Synchronizer (EN / VI)
 */
import { KEYS } from '../config.js';
import { state, curI18n, TERMS } from '../state.js';
import { persistLanguage } from '../i18n/index.js';
import { renderMatrix, renderTissueDescs, renderPanelStatic, updateAccToggleLabel } from './panel.js';
import { buildDockControls, updateUIFromT, syncArousalUI, syncScrotumUI, resetStageSig } from './dock.js';
import { updateLabels } from './labels.js';

const $ = id => document.getElementById(id);

export function applyLanguage(lang) {
  if (lang !== 'en' && lang !== 'vi') lang = 'en';
  state.lang = lang;
  persistLanguage(lang);
  document.documentElement.lang = lang;

  const select = $('lang-select');
  if (select && select.value !== lang) select.value = lang;

  const L = curI18n();
  document.title = L.pageTitle;

  if ($('brand-title')) $('brand-title').textContent = L.brandTitle;
  if ($('brand-sub')) $('brand-sub').innerHTML = L.brandSub;

  if ($('btn-style-atlas')) {
    $('btn-style-atlas').innerHTML = `<span class="seg-full">${L.atlasBtn}</span><span class="seg-short">${L.atlasBtnShort}</span>`;
    $('btn-style-atlas').title = L.atlasTitle;
  }
  if ($('btn-style-clay')) {
    $('btn-style-clay').innerHTML = `<span class="seg-full">${L.clayBtn}</span><span class="seg-short">${L.clayBtnShort}</span>`;
    $('btn-style-clay').title = L.clayTitle;
  }
  if ($('txt-adv')) $('txt-adv').textContent = L.advBtn;
  if ($('btn-adv')) $('btn-adv').title = L.advTitle;
  if ($('txt-labels')) $('txt-labels').textContent = L.labelsBtn;
  if ($('btn-labels')) $('btn-labels').title = L.labelsTitle;
  if ($('txt-reset')) $('txt-reset').textContent = L.resetBtn;
  if ($('btn-reset')) $('btn-reset').title = L.resetTitle;
  if ($('txt-info')) $('txt-info').textContent = L.guideBtn;
  if ($('btn-info')) $('btn-info').title = L.guideTitle;
  if ($('gl-error')) $('gl-error').textContent = L.glError;

  // Legend
  if ($('legend-title')) $('legend-title').textContent = L.legendTitle;
  if ($('legend-hint')) $('legend-hint').textContent = L.legendHint;
  KEYS.forEach(k => {
    const row = document.querySelector(`.lrow[data-tissue="${k}"] .lname`);
    if (row) row.textContent = TERMS.tissues[k].name;
    const btn = document.querySelector(`.lrow[data-tissue="${k}"]`);
    if (btn) btn.setAttribute('aria-label', TERMS.tissues[k].name);
  });

  // Dock, Scrotum Opacity & Arousal
  if ($('btn-play')) $('btn-play').title = L.btnPlayTitle;
  if ($('btn-loop')) $('btn-loop').title = L.btnLoopTitle;
  if ($('scrubber')) $('scrubber').setAttribute('aria-label', L.scrubberLabel);

  if ($('scrotum-title-text')) $('scrotum-title-text').textContent = L.scrotumTitle;
  if ($('scrotum-sub-min')) $('scrotum-sub-min').textContent = L.scrotumSubMin;
  if ($('scrotum-sub-max')) $('scrotum-sub-max').textContent = L.scrotumSubMax;
  if ($('btn-scrotum-100')) $('btn-scrotum-100').textContent = L.scrotumPreset100;
  if ($('btn-scrotum-35')) $('btn-scrotum-35').textContent = L.scrotumPreset35;
  if ($('btn-scrotum-12')) $('btn-scrotum-12').textContent = L.scrotumPreset12;
  if ($('btn-scrotum-0')) $('btn-scrotum-0').textContent = L.scrotumPreset0;

  if ($('arousal-title-text')) $('arousal-title-text').textContent = L.arousalTitle;
  if ($('arousal-sub-min')) $('arousal-sub-min').textContent = L.arousalResting;
  if ($('arousal-sub-max')) $('arousal-sub-max').textContent = L.arousalPeak;
  if ($('btn-arousal-0')) $('btn-arousal-0').textContent = L.arousalPreset0;
  if ($('btn-arousal-50')) $('btn-arousal-50').textContent = L.arousalPreset50;
  if ($('btn-arousal-100')) $('btn-arousal-100').textContent = L.arousalPreset100;
  if ($('btn-arousal-pulse')) {
    $('btn-arousal-pulse').title = L.arousalPulseTitle;
    $('btn-arousal-pulse').textContent = state.arousalPulse ? L.arousalPulseStop : L.arousalPulsePlay;
  }

  // Guide Panel
  if ($('btn-panel')) $('btn-panel').title = L.guideTitle;
  if ($('panel-badge')) $('panel-badge').textContent = L.panelBadge;
  if ($('panel-title')) $('panel-title').textContent = L.panelTitle;
  if ($('btn-panel-close')) $('btn-panel-close').title = L.closeGuide;
  if ($('panel-desc')) $('panel-desc').textContent = L.panelDesc;
  if ($('acc-matrix-title')) $('acc-matrix-title').textContent = L.matrixTitle;
  if ($('matrix-hint')) $('matrix-hint').textContent = L.matrixHint;
  if ($('th-tissue')) $('th-tissue').textContent = L.thTissue;
  if ($('th-s0')) $('th-s0').textContent = L.thS0;
  if ($('th-female')) $('th-female').textContent = L.thFemale;
  if ($('th-male')) $('th-male').textContent = L.thMale;
  if ($('acc-origins-title')) $('acc-origins-title').textContent = L.originsTitle;
  if ($('acc-endocrine-title')) $('acc-endocrine-title').textContent = L.endocrineTitle;
  if ($('acc-pubertal-title')) $('acc-pubertal-title').textContent = L.pubertalTitle;
  if ($('acc-clinical-title')) $('acc-clinical-title').textContent = L.clinicalTitle;
  if ($('panel-notice')) $('panel-notice').textContent = L.notice;

  renderMatrix();
  renderTissueDescs();
  renderPanelStatic();
  updateAccToggleLabel();
  buildDockControls();
  resetStageSig();
  updateUIFromT();
  syncArousalUI();
  syncScrotumUI();
  updateLabels();
}
