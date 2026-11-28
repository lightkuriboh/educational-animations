/**
 * Main Application Controller — External Genital Homology & Morphogenesis (Netter Edition)
 * Coordinates real-time 3D WebGL2 sculpting, milestone dwell animation, bilateral leader-line
 * Netter callouts, opacity-aware internal gonadal inspection, bilingual (EN/VI) localization,
 * modern accessible Web UI controls, and PWA registration.
 */

import { AnatomySculptEngine, PART_IDS } from './anatomy-sculptor.js';
import { clamp, lerp } from './math.js';
import {
  ANATOMY_ENCYCLOPEDIA,
  CLINICAL_CORRELATES,
  ENDOCRINE_CASCADE,
  HOMOLOGY_MATRIX,
  PRIMORDIA_LEGEND,
  STAGE_MILESTONES,
  UI_STRINGS,
} from './pedagogy-data.js';
import { WebGLAnatomyEngine } from './webgl-engine.js';

class GenitalHomologyApp {
  constructor() {
    this.lang = 'en';
    this.state = {
      stage: 1.0,        // 0 = Week 7 -> 0.78 = Neonatal -> 1.0 = Post-Pubertal Adult
      stageGoal: 1.0,
      sex: 1.0,          // 0 = 46,XX Female -> 1 = 46,XY Male
      sexGoal: 1.0,
      arousal: 0.0,      // 0..1 NO -> cGMP vasocongestion
      arousalGoal: 0.0,
      scrotalOpacity: 1.0,
      scrotalOpacityGoal: 1.0,
      cutawayMode: 0,
      renderMode: 0,     // 0 = Netter Clinical Atlas, 1 = Embryology Clay
      calloutMode: 'key', // 'key' | 'all' | 'hover'
      hoveredPartId: 0,
      selectedPartId: PART_IDS.PENILE_SHAFT,
      hoveredPrimordium: 0,
      isPlaying: false,
      dwellTimer: 0,
      lastDwellIndex: -1,
    };

    this.canvas = document.getElementById('anatomy-canvas');
    this.svgOverlay = document.getElementById('callout-svg');
    this.calloutLayer = document.getElementById('callout-layer');

    this.engine = new WebGLAnatomyEngine(this.canvas);
    this.sculptor = new AnatomySculptEngine();

    this.sliders = {
      stage: document.getElementById('slider-stage'),
      arousal: document.getElementById('slider-arousal'),
      scrotal: document.getElementById('slider-scrotal-opacity'),
      continuum: document.getElementById('slider-sex-continuum'),
    };

    this.needsSculpt = true;
    this.activeLandmarks = [];
    this.calloutElements = new Map();

    this._initFallbacks();
    this._bindControls();
    this._buildStaticLists();
    this._applyLocalization();
    this._syncAllSlidersCSS();

    // Initial sculpt & upload to WebGL2
    this._performSculpt();
    this.engine.setCameraPreset('lithotomy', this.state.sex, this.state.stage);

    window.addEventListener('resize', () => {
      this.engine.resize();
    });

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._frame(t));
  }

  /* --- Modern Web Platform Fallbacks (Dialog closedby, Tabs focusgroup/scroll, Sliders) --- */
  _initFallbacks() {
    // 1. Light-dismiss fallback for browsers without native HTMLDialogElement.prototype.closedBy (e.g., Safari)
    const dialog = document.getElementById('atlas-dialog');
    if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) dialog.close();
      });
    }

    // Invoker command fallback if commandForElement is not natively supported
    const openBtn = document.getElementById('btn-open-atlas-modal');
    if (openBtn && dialog && !('commandForElement' in HTMLButtonElement.prototype)) {
      openBtn.addEventListener('click', () => {
        if (!dialog.open) dialog.showModal();
      });
    }

    // 2. Scrollability IntersectionObserver fallback if CSS scroll-driven animations unsupported
    if (!CSS.supports('animation-timeline', 'scroll()')) {
      for (const scroller of document.querySelectorAll('.scroller')) {
        const first = scroller.firstElementChild;
        const last = scroller.lastElementChild;
        if (!first || !last) continue;
        const obs = new IntersectionObserver(
          (entries) => {
            for (const { target, intersectionRatio } of entries) {
              scroller.classList.toggle(target === first ? 'more-start' : 'more-end', intersectionRatio < 1);
            }
          },
          { root: scroller, threshold: 1, rootMargin: '1px' }
        );
        obs.observe(first);
        obs.observe(last);
      }
    }

    // 3. Accessible Tablist Selection + Keyboard Arrow Fallback (when native focusgroup is absent)
    const tablist = document.querySelector('[role="tablist"]');
    if (tablist) {
      const tabs = [...tablist.querySelectorAll('[role="tab"]')];
      const panels = tabs.map((t) => document.getElementById(t.dataset.panel));

      const selectTab = (selectedTab, moveFocus = false) => {
        for (let i = 0; i < tabs.length; i++) {
          const tab = tabs[i];
          const panel = panels[i];
          const active = tab === selectedTab;
          tab.setAttribute('aria-selected', active ? 'true' : 'false');
          tab.toggleAttribute('focusgroupstart', active);
          if (!('focusGroup' in HTMLElement.prototype)) {
            tab.tabIndex = active ? 0 : -1;
          }
          if (panel) {
            if (active) {
              panel.removeAttribute('hidden');
              panel.tabIndex = 0;
            } else {
              panel.setAttribute('hidden', 'until-found');
              panel.removeAttribute('tabindex');
            }
          }
        }
        if (moveFocus) selectedTab.focus();
        try {
          selectedTab.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
        } catch {
          selectedTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      };

      tabs.forEach((tab, idx) => {
        if (!('focusGroup' in HTMLElement.prototype)) {
          tab.tabIndex = idx === 0 ? 0 : -1;
        }
        tab.addEventListener('click', () => selectTab(tab, false));
        // Selection follows focus
        tab.addEventListener('focus', () => {
          if (tab.getAttribute('aria-selected') !== 'true') {
            selectTab(tab, false);
          }
        });
      });

      if (!('focusGroup' in HTMLElement.prototype)) {
        tablist.addEventListener('keydown', (e) => {
          const curIdx = tabs.indexOf(document.activeElement);
          if (curIdx < 0) return;
          let nextIdx = -1;
          if (e.key === 'ArrowRight') nextIdx = (curIdx + 1) % tabs.length;
          else if (e.key === 'ArrowLeft') nextIdx = (curIdx - 1 + tabs.length) % tabs.length;
          else if (e.key === 'Home') nextIdx = 0;
          else if (e.key === 'End') nextIdx = tabs.length - 1;
          if (nextIdx >= 0) {
            e.preventDefault();
            selectTab(tabs[nextIdx], true);
          }
        });
      }

      // Sync tab if browser find-in-page reveals a hidden="until-found" panel
      panels.forEach((panel, idx) => {
        if (!panel) return;
        panel.addEventListener('beforematch', () => selectTab(tabs[idx], false));
      });
    }
  }

  _syncSliderVars(slider) {
    if (!slider) return;
    slider.style.setProperty('--attr-min', slider.min || 0);
    slider.style.setProperty('--attr-max', slider.max || 100);
    slider.style.setProperty('--control-value', slider.value);
  }

  _syncAllSlidersCSS() {
    Object.values(this.sliders).forEach((s) => this._syncSliderVars(s));
  }

  _bindControls() {
    const st = this.state;

    // Karyotype buttons (46,XY vs 46,XX)
    document.getElementById('btn-sex-xy').addEventListener('click', () => this.setSex(1.0));
    document.getElementById('btn-sex-xx').addEventListener('click', () => this.setSex(0.0));

    // Homology continuum slider
    this.sliders.continuum.addEventListener('input', (e) => {
      const val = Number(e.target.value) / 100;
      st.sex = val;
      st.sexGoal = val;
      this._syncSliderVars(e.target);
      this._updateSexButtonsUI();
      this.needsSculpt = true;
    });

    // Dual rendering modes (Netter Clinical Atlas vs Embryology Clay)
    document.getElementById('btn-mode-netter').addEventListener('click', () => this.setRenderMode(0));
    document.getElementById('btn-mode-clay').addEventListener('click', () => this.setRenderMode(1));

    // Bilingual localization (EN / VI)
    document.getElementById('btn-lang-en').addEventListener('click', () => this.setLanguage('en'));
    document.getElementById('btn-lang-vi').addEventListener('click', () => this.setLanguage('vi'));

    // Developmental Stage Timeline
    this.sliders.stage.addEventListener('input', (e) => {
      st.isPlaying = false;
      this._updatePlayButtonUI();
      const val = Number(e.target.value) / 1000;
      st.stage = val;
      st.stageGoal = val;
      this._syncSliderVars(e.target);
      this.needsSculpt = true;
    });

    // Play / Pause Morphogenesis with milestone dwell
    document.getElementById('btn-play-morph').addEventListener('click', () => {
      st.isPlaying = !st.isPlaying;
      if (st.isPlaying && st.stage >= 0.99) {
        st.stage = 0.0;
        st.stageGoal = 0.0;
        st.lastDwellIndex = 0;
        st.dwellTimer = 0.55;
        this.needsSculpt = true;
      }
      this._updatePlayButtonUI();
    });

    // Physiological Arousal (0..100%)
    this.sliders.arousal.addEventListener('input', (e) => {
      const val = Number(e.target.value) / 100;
      st.arousalGoal = val;
      st.arousal = val;
      // Medically accurate safeguard: physiological sexual arousal applies to Post-Pubertal Adult anatomy
      if (val > 0.02 && st.stageGoal < 0.98) {
        st.isPlaying = false;
        this._updatePlayButtonUI();
        st.stageGoal = 1.0;
      }
      this._syncSliderVars(e.target);
      this.needsSculpt = true;
    });

    // Scrotal Opacity Slider & Presets
    this.sliders.scrotal.addEventListener('input', (e) => {
      const val = Number(e.target.value) / 100;
      st.scrotalOpacity = val;
      st.scrotalOpacityGoal = val;
      if (val < 0.98) st.cutawayMode = 0;
      this._syncSliderVars(e.target);
      this._updateScrotalPresetButtons();
    });

    document.querySelectorAll('[data-scrotal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.scrotal;
        if (mode === 'opaque') {
          st.scrotalOpacityGoal = 1.0;
          st.cutawayMode = 0;
        } else if (mode === 'translucent') {
          st.scrotalOpacityGoal = 0.40;
          st.cutawayMode = 0;
        } else if (mode === 'ghost') {
          st.scrotalOpacityGoal = 0.16;
          st.cutawayMode = 0;
        } else if (mode === 'cutaway') {
          st.scrotalOpacityGoal = 1.0;
          st.cutawayMode = 1;
        }
        this._updateScrotalPresetButtons(mode);
      });
    });

    // Camera Presets
    document.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const camMode = btn.dataset.cam;
        document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('is-active', b === btn));
        // If user clicks Gonadal Close-Up in 46,XY while 100% opaque, reveal internal testes automatically!
        if (camMode === 'gonadal' && st.sexGoal > 0.5 && st.scrotalOpacityGoal > 0.85 && st.cutawayMode === 0) {
          st.scrotalOpacityGoal = 0.36;
          this._updateScrotalPresetButtons('translucent');
        }
        this.engine.setCameraPreset(camMode, st.sexGoal, st.stageGoal);
      });
    });

    // Callout density cycling (Key -> All -> Hover)
    document.getElementById('btn-cycle-labels').addEventListener('click', () => {
      const order = ['key', 'all', 'hover'];
      const next = order[(order.indexOf(st.calloutMode) + 1) % order.length];
      st.calloutMode = next;
      this._updateCalloutModeLabel();
    });

    // 3D Raycasting on Hover & Tap/Click
    this.engine.onHoverMove = (x, y) => {
      const hit = this.engine.pickStructure(x, y);
      const newHover = hit ? hit.partId : 0;
      if (newHover !== st.hoveredPartId) {
        st.hoveredPartId = newHover;
        this.canvas.style.cursor = newHover > 0 ? 'pointer' : 'grab';
        this._highlightHomologyRowForPart(newHover || st.selectedPartId);
      }
    };

    this.engine.onCanvasClick = (x, y) => {
      const hit = this.engine.pickStructure(x, y);
      if (hit && hit.partId) {
        this.selectPart(hit.partId);
      }
    };
  }

  setSex(targetSex) {
    this.state.sexGoal = targetSex;
    // Pick natural default structure when switching sex
    this.state.selectedPartId =
      this.state.stageGoal < 0.22
        ? PART_IDS.PRIMORDIAL_TUBERCLE
        : targetSex > 0.5
          ? PART_IDS.PENILE_SHAFT
          : PART_IDS.LABIA_MINORA;
    this._updateSexButtonsUI();
    this._renderInspectorCard();
  }

  setRenderMode(mode) {
    this.state.renderMode = mode;
    const isClay = mode === 1;
    document.getElementById('btn-mode-netter').classList.toggle('is-active', !isClay);
    document.getElementById('btn-mode-netter').setAttribute('aria-pressed', String(!isClay));
    document.getElementById('btn-mode-clay').classList.toggle('is-active', isClay);
    document.getElementById('btn-mode-clay').setAttribute('aria-pressed', String(isClay));
    document.getElementById('clay-legend').hidden = !isClay;
  }

  setLanguage(lang) {
    this.lang = lang;
    document.documentElement.lang = lang;
    document.getElementById('btn-lang-en').classList.toggle('is-active', lang === 'en');
    document.getElementById('btn-lang-en').setAttribute('aria-pressed', String(lang === 'en'));
    document.getElementById('btn-lang-vi').classList.toggle('is-active', lang === 'vi');
    document.getElementById('btn-lang-vi').setAttribute('aria-pressed', String(lang === 'vi'));
    this._applyLocalization();
  }

  selectPart(partId) {
    this.state.selectedPartId = partId;
    this._renderInspectorCard();
    this._highlightHomologyRowForPart(partId);
    // Switch desktop sidebar to Inspector tab if another tab was open? Keep user's chosen tab unless on Inspector!
  }

  applyPreset(preset) {
    const st = this.state;
    st.isPlaying = false;
    this._updatePlayButtonUI();
    if (preset.sex !== undefined) st.sexGoal = preset.sex;
    if (preset.stage !== undefined) st.stageGoal = preset.stage;
    if (preset.arousal !== undefined) st.arousalGoal = preset.arousal;
    if (preset.scrotalOpacity !== undefined) st.scrotalOpacityGoal = preset.scrotalOpacity;
    if (preset.cutawayMode !== undefined) st.cutawayMode = preset.cutawayMode;
    if (preset.partId) {
      st.selectedPartId = preset.partId;
      this._renderInspectorCard();
    }
    if (preset.cam) {
      this.engine.setCameraPreset(preset.cam, st.sexGoal, st.stageGoal);
    }
    this._updateSexButtonsUI();
    this._updateScrotalPresetButtons();

    const dialog = document.getElementById('atlas-dialog');
    if (dialog && dialog.open) dialog.close();
  }

  _updateSexButtonsUI() {
    const isMale = this.state.sexGoal >= 0.5;
    document.getElementById('btn-sex-xy').classList.toggle('is-active', isMale);
    document.getElementById('btn-sex-xy').setAttribute('aria-pressed', String(isMale));
    document.getElementById('btn-sex-xx').classList.toggle('is-active', !isMale);
    document.getElementById('btn-sex-xx').setAttribute('aria-pressed', String(!isMale));
    document.getElementById('scrotal-card').hidden = this.state.sexGoal < 0.35;
    document.getElementById('bio-testis-wrap').hidden = this.state.sexGoal < 0.35;
  }

  _updatePlayButtonUI() {
    const t = UI_STRINGS[this.lang];
    document.getElementById('play-icon').textContent = this.state.isPlaying ? '⏸' : '▶';
    document.getElementById('ui-play-morph').textContent = this.state.isPlaying ? t.pauseMorph : t.playMorph;
  }

  _updateScrotalPresetButtons(explicitMode = null) {
    const op = this.state.scrotalOpacityGoal;
    const cut = this.state.cutawayMode === 1;
    document.querySelectorAll('[data-scrotal]').forEach((btn) => {
      const m = btn.dataset.scrotal;
      const active = explicitMode
        ? m === explicitMode
        : cut
          ? m === 'cutaway'
          : m === 'opaque'
            ? op > 0.92
            : m === 'translucent'
              ? op >= 0.28 && op <= 0.65
              : m === 'ghost'
                ? op > 0.02 && op < 0.28
                : false;
      btn.classList.toggle('is-active', active);
    });
  }

  _updateCalloutModeLabel() {
    const t = UI_STRINGS[this.lang];
    const map = { key: t.labelsKey, all: t.labelsAll, hover: t.labelsOff };
    document.getElementById('ui-labels-mode').textContent = map[this.state.calloutMode];
  }

  _buildStaticLists() {
    // Milestone tick buttons
    const ticksEl = document.getElementById('milestone-ticks');
    ticksEl.innerHTML = '';
    STAGE_MILESTONES.forEach((ms) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'milestone-btn';
      btn.dataset.stageVal = String(ms.value);
      btn.addEventListener('click', () => {
        this.state.isPlaying = false;
        this._updatePlayButtonUI();
        this.state.stageGoal = ms.value;
        if (ms.value < 0.9) this.state.arousalGoal = 0.0;
        if (ms.value < 0.22) {
          this.selectPart(PART_IDS.PRIMORDIAL_TUBERCLE);
        } else {
          this.selectPart(this.state.sexGoal > 0.5 ? PART_IDS.PENILE_SHAFT : PART_IDS.LABIA_MINORA);
        }
      });
      ticksEl.appendChild(btn);
    });
  }

  _applyLocalization() {
    const t = UI_STRINGS[this.lang];
    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setTxt('ui-plate-badge', t.plateBadge);
    setTxt('ui-app-title', t.appTitle);
    setTxt('ui-app-subtitle', t.appSubtitle);
    setTxt('ui-sex-xy', t.sexXY);
    setTxt('ui-sex-xx', t.sexXX);
    setTxt('ui-mode-netter', t.modeNetter);
    setTxt('ui-mode-clay', t.modeClay);
    setTxt('ui-open-atlas-sheet', t.openAtlasSheet);
    setTxt('ui-close-dialog', t.closeDialog);
    setTxt('atlas-dialog-title', t.openAtlasSheet);
    setTxt('ui-cam-lithotomy', t.camLithotomy);
    setTxt('ui-cam-oblique', t.camOblique);
    setTxt('ui-cam-perineal', t.camPerineal);
    setTxt('ui-cam-gonadal', t.camGonadal);
    setTxt('ui-labels-label', t.labelsLabel);
    setTxt('ui-metric-length', t.metricLength);
    setTxt('ui-metric-testis', t.metricTestisVol);
    setTxt('ui-clay-legend-title', t.clayLegendTitle);
    setTxt('ui-scrotal-title', t.scrotalInspectorTitle);
    setTxt('ui-scrotal-opacity-label', t.scrotalOpacityLabel);
    setTxt('ui-preset-opaque', t.presetOpaque);
    setTxt('ui-preset-translucent', t.presetTranslucent);
    setTxt('ui-preset-ghost', t.presetGhost);
    setTxt('ui-preset-cutaway', t.presetCutaway);
    setTxt('ui-timeline-label', t.timelineLabel);
    setTxt('ui-arousal-label', t.arousalLabel);
    setTxt('ui-sex-continuum-label', t.sexContinuumLabel);
    setTxt('ui-tab-inspector', t.tabInspector);
    setTxt('ui-tab-homology', t.tabHomology);
    setTxt('ui-tab-endocrine', t.tabEndocrine);
    setTxt('ui-tab-clinical', t.tabClinical);
    setTxt('homology-caption-side', t.homologyCaption);
    setTxt('homology-caption-modal', t.homologyCaption);
    setTxt('modal-endocrine-heading', t.tabEndocrine);
    setTxt('modal-clinical-heading', t.tabClinical);

    this._updatePlayButtonUI();
    this._updateCalloutModeLabel();

    // Update milestone button labels
    const tickBtns = document.querySelectorAll('.milestone-btn');
    STAGE_MILESTONES.forEach((ms, i) => {
      if (tickBtns[i]) tickBtns[i].textContent = ms[this.lang].short;
    });

    // Update Clay Legend
    const legendList = document.getElementById('clay-legend-list');
    legendList.innerHTML = '';
    PRIMORDIA_LEGEND.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'clay-legend-item';
      li.innerHTML = `<span class="clay-swatch" style="background:${item.color}"></span><span>${item[this.lang]}</span>`;
      li.addEventListener('pointerenter', () => {
        this.state.hoveredPrimordium = item.id;
      });
      li.addEventListener('pointerleave', () => {
        this.state.hoveredPrimordium = 0;
      });
      legendList.appendChild(li);
    });

    // Update Homology Tables (Side + Modal) including responsive @container CSS variable labels!
    document.querySelectorAll('.homology-table').forEach((tbl) => {
      tbl.style.setProperty('--label-2', `"${t.colMale}"`);
      tbl.style.setProperty('--label-3', `"${t.colFemale}"`);
      tbl.style.setProperty('--label-4', `"${t.colSignal}"`);
      tbl.querySelector('.th-primordium').textContent = t.colPrimordium;
      tbl.querySelector('.th-male').textContent = t.colMale;
      tbl.querySelector('.th-female').textContent = t.colFemale;
      tbl.querySelector('.th-signal').textContent = t.colSignal;
    });

    this._populateHomologyBody(document.getElementById('homology-tbody-side'));
    this._populateHomologyBody(document.getElementById('homology-tbody-modal'));

    this._populateEndocrineList(document.getElementById('endocrine-list-side'));
    this._populateEndocrineList(document.getElementById('endocrine-list-modal'));

    this._populateClinicalList(document.getElementById('clinical-list-side'));
    this._populateClinicalList(document.getElementById('clinical-list-modal'));

    this._updateDynamicReadouts();
    this._renderInspectorCard();

    // Refresh existing callout pill texts immediately (strip parenthetical subtitles cleanly on compact floating pills!)
    for (const [partId, el] of this.calloutElements.entries()) {
      const entry = ANATOMY_ENCYCLOPEDIA[partId];
      if (entry) el.textContent = entry[this.lang].name.replace(/\s*\([^)]*\)/g, '').trim();
    }
  }

  _populateHomologyBody(tbody) {
    if (!tbody) return;
    tbody.innerHTML = '';
    HOMOLOGY_MATRIX.forEach((row) => {
      const tr = document.createElement('tr');
      tr.dataset.primordium = String(row.primordiumId);
      const loc = row[this.lang];
      tr.innerHTML = `
        <th scope="row">
          <span class="clay-swatch" style="display:inline-block;background:${row.color};margin-right:6px;vertical-align:middle"></span>
          ${loc.primordium}
        </th>
        <td>${loc.male}</td>
        <td>${loc.female}</td>
        <td>${loc.signal}</td>
      `;
      tr.addEventListener('pointerenter', () => {
        this.state.hoveredPrimordium = row.primordiumId;
      });
      tr.addEventListener('pointerleave', () => {
        this.state.hoveredPrimordium = 0;
      });
      tr.addEventListener('click', () => {
        const targetPart = this.state.sexGoal > 0.5 ? row.malePartId : row.femalePartId;
        if (row.revealInternalMale && this.state.sexGoal > 0.5 && this.state.scrotalOpacityGoal > 0.85 && this.state.cutawayMode === 0) {
          this.state.scrotalOpacityGoal = 0.36;
          this._updateScrotalPresetButtons('translucent');
        }
        this.selectPart(targetPart);
        const dialog = document.getElementById('atlas-dialog');
        if (dialog && dialog.open) dialog.close();
      });
      tbody.appendChild(tr);
    });
  }

  _populateEndocrineList(container) {
    if (!container) return;
    const t = UI_STRINGS[this.lang];
    container.innerHTML = '';
    ENDOCRINE_CASCADE.forEach((node) => {
      const loc = node[this.lang];
      const card = document.createElement('article');
      card.className = 'ref-card';
      card.innerHTML = `
        <div class="ref-card-top">
          <span class="ref-badge" style="border-left: 3px solid ${node.color}">${node.badge}</span>
        </div>
        <h3>${loc.title}</h3>
        <p>${loc.detail}</p>
        <button type="button" class="jump-3d-btn">${t.apply3DPreset}</button>
      `;
      card.querySelector('.jump-3d-btn').addEventListener('click', () => this.applyPreset(node.preset));
      container.appendChild(card);
    });
  }

  _populateClinicalList(container) {
    if (!container) return;
    const t = UI_STRINGS[this.lang];
    container.innerHTML = '';
    CLINICAL_CORRELATES.forEach((item) => {
      const loc = item[this.lang];
      const tagStr = typeof item.tag === 'object' ? item.tag[this.lang] : item.tag;
      const card = document.createElement('article');
      card.className = 'ref-card';
      card.innerHTML = `
        <div class="ref-card-top">
          <span class="ref-badge">${tagStr}</span>
        </div>
        <h3>${loc.title}</h3>
        <p>${loc.body}</p>
        <button type="button" class="jump-3d-btn">${t.apply3DPreset}</button>
      `;
      card.querySelector('.jump-3d-btn').addEventListener('click', () => this.applyPreset(item.preset));
      container.appendChild(card);
    });
  }

  _highlightHomologyRowForPart(partId) {
    const entry = ANATOMY_ENCYCLOPEDIA[partId];
    const primId = entry ? entry.primordiumId : 0;
    document.querySelectorAll('.homology-table tbody tr').forEach((tr) => {
      tr.classList.toggle('is-highlighted', Number(tr.dataset.primordium) === primId && primId > 0);
    });
  }

  _renderInspectorCard() {
    const card = document.getElementById('inspector-detail-card');
    if (!card) return;
    const t = UI_STRINGS[this.lang];
    const activeId = this.state.selectedPartId;
    const entry = ANATOMY_ENCYCLOPEDIA[activeId];
    if (!entry) {
      card.innerHTML = `<p>${t.selectPrompt}</p>`;
      return;
    }

    const loc = entry[this.lang];
    const primLegend = PRIMORDIA_LEGEND.find((p) => p.id === entry.primordiumId);
    const primLabel = primLegend ? primLegend[this.lang] : 'Somatic Pelvis';
    const primColor = primLegend ? primLegend.color : '#B69F82';

    card.innerHTML = `
      <div class="struct-header">
        <div class="struct-primordium-tag">
          <span class="clay-swatch" style="background:${primColor}"></span>
          <span>${primLabel}</span>
        </div>
        <h2 class="struct-title">${loc.name}</h2>
        <div class="struct-latin">${entry.latin}</div>
      </div>
      <div class="struct-field">
        <h3>${t.originHeading}</h3>
        <p>${loc.origin}</p>
      </div>
      <div class="struct-field">
        <h3>${t.vascularHeading}</h3>
        <p>${loc.vascular}</p>
      </div>
      <div class="struct-field">
        <h3>${t.physiologyHeading}</h3>
        <p>${loc.physiology}</p>
      </div>
    `;
  }

  _getNearestMilestone(s) {
    let best = STAGE_MILESTONES[0];
    let bestDist = Infinity;
    for (const ms of STAGE_MILESTONES) {
      const d = Math.abs(ms.value - s);
      if (d < bestDist) {
        bestDist = d;
        best = ms;
      }
    }
    return best;
  }

  _updateDynamicReadouts() {
    const t = UI_STRINGS[this.lang];
    const st = this.state;
    const nearest = this._getNearestMilestone(st.stage);
    const msLoc = nearest[this.lang];

    const stageSummary =
      st.stage > 0.88 && msLoc.summaryXX && msLoc.summaryXY
        ? st.sex >= 0.5
          ? msLoc.summaryXY
          : msLoc.summaryXX
        : msLoc.summary;

    document.getElementById('val-stage-title').textContent = msLoc.title;
    document.getElementById('sidebar-stage-heading').textContent = msLoc.title;
    document.getElementById('sidebar-stage-summary').textContent = stageSummary;
    this.sliders.stage.setAttribute('aria-valuetext', msLoc.title);

    // Highlight closest milestone tick button
    const tickBtns = document.querySelectorAll('.milestone-btn');
    STAGE_MILESTONES.forEach((ms, i) => {
      if (tickBtns[i]) tickBtns[i].classList.toggle('is-active', ms === nearest);
    });

    // Arousal readout
    const pct = Math.round(st.arousal * 100);
    const phaseTxt =
      pct < 8 ? t.arousalResting : pct < 72 ? t.arousalTumescent : t.arousalPlateau;
    const arousalStr = `${pct}% · ${phaseTxt}`;
    document.getElementById('val-arousal-state').textContent = arousalStr;
    this.sliders.arousal.setAttribute('aria-valuetext', arousalStr);

    // Scrotal opacity readout
    const opPct = Math.round(st.scrotalOpacity * 100);
    const opStr = st.cutawayMode === 1 ? t.presetCutaway : `${opPct}%`;
    document.getElementById('val-scrotal-opacity').textContent = opStr;
    this.sliders.scrotal.setAttribute('aria-valuetext', opStr);

    // Homology continuum badge
    const sexPct = Math.round(st.sex * 100);
    const sexBadge = sexPct > 92 ? '46,XY' : sexPct < 8 ? '46,XX' : `${sexPct}% XY`;
    document.getElementById('val-sex-continuum').textContent = sexBadge;

    // Show Scrotal Opacity Card & Testis Volume biometric ONLY in differentiated 46,XY views
    const showMaleGonadUI = st.sex >= 0.35 && st.stage >= 0.22;
    document.getElementById('scrotal-card').hidden = !showMaleGonadUI;
    document.getElementById('bio-testis-wrap').hidden = !showMaleGonadUI;

    // Live anatomical dimensions
    const m = this.sculptor.lastMetrics;
    if (m.phallusLengthCm) {
      document.getElementById('val-phallus-length').textContent = `${m.phallusLengthCm} cm`;
    }
    if (m.testisVolumeML) {
      document.getElementById('val-testis-vol').textContent = `${m.testisVolumeML} mL`;
    }
  }

  _performSculpt() {
    const res = this.sculptor.sculpt({
      stage: this.state.stage,
      sex: this.state.sex,
      arousal: this.state.arousal,
    });
    this.activeLandmarks = res.landmarks;

    for (const [key, meshData] of this.sculptor.getAllMeshes()) {
      this.engine.upsertMesh(key, meshData);
    }

    this._updateDynamicReadouts();
    this.needsSculpt = false;
  }

  /* --- Bilateral Netter Leader-Line Callout Layout Solver (Zero Overlapping Pills!) --- */
  _renderCallouts() {
    const st = this.state;
    const w = this.engine.width;
    const h = this.engine.height;
    if (w < 120 || h < 120) return;

    const internalVisible = (st.scrotalOpacity < 0.85 || st.cutawayMode === 1) && st.sex > 0.45;

    // Filter landmarks according to callout density & internal scrotal visibility
    const filtered = this.activeLandmarks.filter((lm) => {
      if (lm.internalOnly && !internalVisible) return false;
      const isActive = lm.partId === st.hoveredPartId || lm.partId === st.selectedPartId;
      if (st.calloutMode === 'hover') return isActive;
      if (st.calloutMode === 'key') {
        if (w < 540 && !isActive && lm.priority > 1) return false;
        return lm.priority === 1 || isActive || (lm.internalOnly && internalVisible && lm.priority <= 2);
      }
      return true;
    });

    const projected = this.engine.projectLandmarks(filtered);

    // Measure live safe vertical band between top HUD bar and bottom stack so zero callouts collide with UI!
    const stageRect = this.canvas.getBoundingClientRect();
    const topBarEl = document.querySelector('.viewport-top-bar');
    const botStackEl = document.getElementById('viewport-bottom-stack');
    const safeTopY = topBarEl
      ? Math.max(52, topBarEl.getBoundingClientRect().bottom - stageRect.top + 16)
      : 56;
    const safeBotY = botStackEl
      ? Math.min(h - 30, botStackEl.getBoundingClientRect().top - stageRect.top - 16)
      : h - 165;

    if (safeBotY - safeTopY < 70) {
      for (const pill of this.calloutElements.values()) pill.hidden = true;
      this.svgOverlay.innerHTML = '';
      return;
    }

    // Partition into Left and Right Netter label columns
    const leftItems = [];
    const rightItems = [];
    const midX = w * 0.5;
    for (const p of projected) {
      if (p.screenY < safeTopY - 22 || p.screenY > safeBotY + 22) continue;
      const side = p.screenX < midX - 25 ? 'left' : p.screenX > midX + 25 ? 'right' : p.side;
      const item = { ...p, resolvedSide: side, labelY: clamp(p.screenY, safeTopY, safeBotY) };
      if (side === 'left') leftItems.push(item);
      else rightItems.push(item);
    }

    const resolveColumnCollisions = (items) => {
      items.sort((a, b) => a.labelY - b.labelY);
      const minGap = w < 640 ? 24 : 29;
      for (let pass = 0; pass < 5; pass++) {
        for (let i = 1; i < items.length; i++) {
          const overlap = minGap - (items[i].labelY - items[i - 1].labelY);
          if (overlap > 0) {
            items[i - 1].labelY -= overlap * 0.5;
            items[i].labelY += overlap * 0.5;
          }
        }
        for (let i = 0; i < items.length; i++) {
          items[i].labelY = clamp(items[i].labelY, safeTopY + i * 3, safeBotY - (items.length - 1 - i) * 3);
        }
      }
    };

    resolveColumnCollisions(leftItems);
    resolveColumnCollisions(rightItems);

    const allPlaced = [...leftItems, ...rightItems];
    const usedIds = new Set();

    // Reserve guaranteed horizontal gutter (pillGuardPx) so callout pills NEVER clip off left or right canvas edges!
    const pillGuardPx = w < 520 ? Math.round(w * 0.415) : 212;
    const spread = Math.min(w * 0.27, 215);
    const leftColX = Math.max(pillGuardPx, midX - spread);
    const rightColX = Math.min(w - pillGuardPx, midX + spread);

    let svgMarkup = '';

    for (const item of allPlaced) {
      usedIds.add(item.partId);
      const isLeft = item.resolvedSide === 'left';
      const anchorX = isLeft
        ? clamp(Math.min(leftColX, item.screenX - 14), pillGuardPx, midX - 6)
        : clamp(Math.max(rightColX, item.screenX + 14), midX + 6, w - pillGuardPx);
      const elbowX = isLeft ? anchorX + 12 : anchorX - 12;
      const isActive = item.partId === st.hoveredPartId || item.partId === st.selectedPartId;

      svgMarkup += `<polyline class="leader-line${isActive ? ' is-active' : ''}" points="${item.screenX.toFixed(1)},${item.screenY.toFixed(1)} ${elbowX.toFixed(1)},${item.labelY.toFixed(1)} ${anchorX.toFixed(1)},${item.labelY.toFixed(1)}" />`;
      svgMarkup += `<circle class="leader-dot${isActive ? ' is-active' : ''}" cx="${item.screenX.toFixed(1)}" cy="${item.screenY.toFixed(1)}" r="${isActive ? 3.5 : 2.6}" />`;

      let pill = this.calloutElements.get(item.partId);
      if (!pill) {
        pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'callout-pill';
        const entry = ANATOMY_ENCYCLOPEDIA[item.partId];
        pill.textContent = entry ? entry[this.lang].name.replace(/\s*\([^)]*\)/g, '').trim() : '';
        pill.addEventListener('pointerenter', () => {
          this.state.hoveredPartId = item.partId;
          this._highlightHomologyRowForPart(item.partId);
        });
        pill.addEventListener('pointerleave', () => {
          if (this.state.hoveredPartId === item.partId) this.state.hoveredPartId = 0;
        });
        pill.addEventListener('click', () => this.selectPart(item.partId));
        this.calloutLayer.appendChild(pill);
        this.calloutElements.set(item.partId, pill);
      }

      pill.hidden = false;
      pill.classList.toggle('side-left', isLeft);
      pill.classList.toggle('side-right', !isLeft);
      pill.classList.toggle('is-internal', Boolean(item.internalOnly));
      pill.classList.toggle('is-active', isActive);

      pill.style.top = `${item.labelY.toFixed(1)}px`;
      if (isLeft) {
        pill.style.right = `${(w - anchorX + 4).toFixed(1)}px`;
        pill.style.left = 'auto';
      } else {
        pill.style.left = `${(anchorX + 4).toFixed(1)}px`;
        pill.style.right = 'auto';
      }
    }

    for (const [id, pill] of this.calloutElements.entries()) {
      if (!usedIds.has(id)) pill.hidden = true;
    }

    this.svgOverlay.innerHTML = svgMarkup;
  }

  _frame(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const st = this.state;

    // 1. Automated Morphogenesis Playback with Milestone Dwell Pauses!
    if (st.isPlaying) {
      if (st.dwellTimer > 0) {
        st.dwellTimer -= dt;
      } else {
        const prev = st.stageGoal;
        const next = Math.min(1.0, prev + dt * 0.14);
        // Check if we crossed a developmental milestone for a gentle pedagogical dwell pause
        for (let i = 1; i < STAGE_MILESTONES.length; i++) {
          const mv = STAGE_MILESTONES[i].value;
          if (prev < mv && next >= mv && st.lastDwellIndex !== i) {
            st.stageGoal = mv;
            st.lastDwellIndex = i;
            st.dwellTimer = i === STAGE_MILESTONES.length - 1 ? 0 : 0.65;
            break;
          } else {
            st.stageGoal = next;
          }
        }
        if (st.stageGoal >= 1.0) {
          st.stageGoal = 1.0;
          st.isPlaying = false;
          this._updatePlayButtonUI();
        }
      }
    }

    // 2. Smooth Physiological Parameter Interpolation
    const ease = 1.0 - Math.exp(-dt * 9.5);
    if (Math.abs(st.stage - st.stageGoal) > 0.0004) {
      st.stage = lerp(st.stage, st.stageGoal, ease);
      this.sliders.stage.value = String(Math.round(st.stage * 1000));
      this._syncSliderVars(this.sliders.stage);
      this.needsSculpt = true;
    } else if (st.stage !== st.stageGoal) {
      st.stage = st.stageGoal;
      this.needsSculpt = true;
    }

    if (Math.abs(st.sex - st.sexGoal) > 0.0004) {
      st.sex = lerp(st.sex, st.sexGoal, ease);
      this.sliders.continuum.value = String(Math.round(st.sex * 100));
      this._syncSliderVars(this.sliders.continuum);
      this.needsSculpt = true;
    } else if (st.sex !== st.sexGoal) {
      st.sex = st.sexGoal;
      this.needsSculpt = true;
    }

    if (Math.abs(st.arousal - st.arousalGoal) > 0.0004) {
      st.arousal = lerp(st.arousal, st.arousalGoal, ease);
      this.sliders.arousal.value = String(Math.round(st.arousal * 100));
      this._syncSliderVars(this.sliders.arousal);
      this.needsSculpt = true;
    } else if (st.arousal !== st.arousalGoal) {
      st.arousal = st.arousalGoal;
      this.needsSculpt = true;
    }

    if (Math.abs(st.scrotalOpacity - st.scrotalOpacityGoal) > 0.001) {
      st.scrotalOpacity = lerp(st.scrotalOpacity, st.scrotalOpacityGoal, ease);
      this.sliders.scrotal.value = String(Math.round(st.scrotalOpacity * 100));
      this._syncSliderVars(this.sliders.scrotal);
      this._updateDynamicReadouts();
    } else {
      st.scrotalOpacity = st.scrotalOpacityGoal;
    }

    if (this.needsSculpt) {
      this._performSculpt();
    }

    // 3. Sync WebGL2 Engine Uniform State & Render Frame
    const effectiveArousal = st.arousal * clamp((st.stage - 0.82) / 0.17, 0, 1);
    Object.assign(this.engine.renderState, {
      renderMode: st.renderMode,
      arousal: effectiveArousal,
      stage: st.stage,
      sex: st.sex,
      scrotalOpacity: st.scrotalOpacity,
      cutawayMode: st.cutawayMode,
      hoveredPartId: st.hoveredPartId,
      selectedPartId: st.selectedPartId,
      hoveredPrimordium: st.hoveredPrimordium,
    });

    this.engine.render(dt);
    this._renderCallouts();

    requestAnimationFrame((t) => this._frame(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new GenitalHomologyApp();

  // Register offline-capable PWA Service Worker
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
});
