/**
 * Application State & Reactive Terminology Registry
 */
import { TISSUE_COLORS, KEYS } from './config.js';
import { getI18n, getInitialLanguage } from './i18n/index.js';

export const state = {
  lang: getInitialLanguage(),
  t: 0,
  playing: false,
  loop: true,
  style: 'atlas', // Default to Netter Clinical Atlas mode
  highlight: null,
  pinned: null,
  duration: 24,
  dwell: 1.4,
  tweening: false,
  scrubbing: false,
  labels: true,
  derived: null,
  advMode: true,  // Default to Advanced mode so Adult & Arousal & Scrotum controls are immediately discoverable
  arousal: 0,
  arousalPulse: false,
  scrotumOpacity: 1.0, // 0..1 user-controllable scrotal wall opacity
  autoFrame: true
};

export const curI18n = () => getI18n(state.lang);

export const TERMS = {
  get s0()          { return curI18n().stageMeta.s0Title; },
  get femaleNeo()   { return curI18n().stageMeta.femaleNeoTitle; },
  get femaleAdult() { return curI18n().stageMeta.femaleAdultTitle; },
  get maleNeo()     { return curI18n().stageMeta.maleNeoTitle; },
  get maleAdult()   { return curI18n().stageMeta.maleAdultTitle; },
  tissues: {}
};

KEYS.forEach(k => {
  TERMS.tissues[k] = {
    get color()       { return TISSUE_COLORS[k].clay; },
    get atlas()       { return TISSUE_COLORS[k].atlas; },
    get name()        { return curI18n().tissues[k].name; },
    get s0()          { return curI18n().tissues[k].s0; },
    get femaleNeo()   { return curI18n().tissues[k].femaleNeo; },
    get femaleAdult() { return curI18n().tissues[k].femaleAdult; },
    get maleNeo()     { return curI18n().tissues[k].maleNeo; },
    get maleAdult()   { return curI18n().tissues[k].maleAdult; },
    get desc()        { return curI18n().tissues[k].desc; }
  };
});
