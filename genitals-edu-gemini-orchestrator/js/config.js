/**
 * Global Constants & Visual Configuration — Netter Atlas Anatomical Edition
 */

export const TISSUE_COLORS = {
  genitalTubercle:       { clay: '#8B5CF6', atlas: '#DF9B90', label: '#8B5CF6' },
  urogenitalFolds:       { clay: '#F59E0B', atlas: '#D4767B', label: '#F59E0B' },
  labioscrotalSwellings: { clay: '#10B981', atlas: '#DCAE96', label: '#10B981' },
  urogenitalSinus:       { clay: '#64748B', atlas: '#8E3040', label: '#64748B' },
  testes:                { clay: '#06B6D4', atlas: '#E5DFD8', label: '#06B6D4' }
};

export const KEYS = Object.keys(TISSUE_COLORS);

export const CAM = {
  pos: [0.65, -0.35, 8.2],
  target: [0, -0.30, 0.15]
};

export const STYLE_SETS = {
  atlas: {
    amb: 0.16,
    hemiSky: 0xfff6ea,
    hemiGround: 0x7c5a4b,
    hemi: 0.44,
    keyColor: 0xfff8f0,
    key: 1.18,
    fillColor: 0xdce6fa,
    fill: 0.30,
    rimColor: 0xffd2b8,
    rim: 0.26,
    pelvisColor: 0xd8a184,
    sceneBg: 0xebe3d5
  },
  clay: {
    amb: 0.26,
    hemiSky: 0xf4f7ff,
    hemiGround: 0x1b2438,
    hemi: 0.72,
    keyColor: 0xfff9f2,
    key: 1.15,
    fillColor: 0xcfe2ff,
    fill: 0.46,
    rimColor: 0x93c5fd,
    rim: 0.42,
    pelvisColor: 0x3b4a64,
    sceneBg: 0x0b1120
  }
};

export const EMISSIVE_BASE = {
  atlas: 0.04,
  clay: 0.09
};
