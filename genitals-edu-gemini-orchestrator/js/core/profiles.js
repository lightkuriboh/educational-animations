/**
 * Netter-Grade Anatomical Keyframe Profiles & Physiological Arousal Modulation
 *
 * Coordinate convention (1 Three.js unit ≈ 3.5 cm in adult scale):
 *   +X = Anatomical Left (viewer's right)
 *   -X = Anatomical Right (viewer's left)
 *   +Y = Anterior / Cranial (toward mons pubis & abdominal wall)
 *   -Y = Posterior / Caudal (toward perineal body & anal verge)
 *   +Z = Ventral / Superficial (outward toward viewer)
 *   -Z = Deep / Dorsal (toward pelvic floor)
 */
import { clamp, lerp, smootherstep, lerpProfile } from './math.js';

export const PROFILES = {
  // Gestational Week 7: Bipotential Indifferent Primordium (Langman / Netter Embryology)
  w7: {
    sexMale: 0,
    sexFemale: 0,
    maturity: 0,
    pelvis: {
      monsHeight: 0.16,
      monsWidth: 1.25,
      thighAbduction: 1.0,
      perinealDepth: 0.14,
      analDepth: 0.16
    },
    phallus: {
      root: [0, 0.58, -0.02],
      length: 0.62,
      pitchStart: 0.42,       // Slight ventral-caudal angle
      pitchEnd: 0.18,
      baseRx: 0.21,
      baseRy: 0.19,
      midRx: 0.20,
      midRy: 0.18,
      glansStart: 0.66,
      glansFlare: 1.06,
      coronaOblique: 0.02,    // Minimal corona at Week 7
      sulcusDepth: 0.03,
      trefoil: 0.08,          // Primordial rounded profile
      spongiosumRidge: 0.05,
      ventralGroove: 0.28,    // Open primordial urethral groove underneath
      meatusDepth: 0.04,
      frenulumHeight: 0.0,
      prepuceCollar: 0.0,
      veinRelief: 0.0,
      hoodAmount: 0.0,
      hoodRetract: 0.0
    },
    folds: {
      fuse: 0.0,              // 0 = completely unfused
      yTop: 0.50,
      yBot: -0.78,
      rootX: 0.17,
      edgeX: 0.20,
      heightZ: 0.26,
      thickness: 0.075,
      ruffleAmp: 0.008,
      fourchette: 0.15,
      anteriorSplit: 0.0,
      rapheWeight: 0.0
    },
    swellings: {
      scrotal: 0.0,           // 0 = labioscrotal cushions / labia majora; 1 = fused scrotum
      yTop: 0.88,
      yBot: -0.94,
      peakX: 0.56,
      halfWidth: 0.28,
      heightZ: 0.34,
      anteriorComm: 0.30,
      posteriorComm: 0.22,
      scrotalTopY: 0.22,
      scrotalDepthY: 0.90,
      scrotalWidthX: 0.55,
      scrotalFrontZ: 0.48,
      scrotalBackZ: -0.10,
      leftDropY: 0.02,
      bilobeIndent: 0.04,
      rugaeStrength: 0.0,
      rapheDepth: 0.02
    },
    vestibule: {
      open: 0.72,             // Urogenital groove open
      yTop: 0.42,
      yBot: -0.72,
      widthX: 0.14,
      depthZ: -0.16,
      urethraY: 0.12,
      introitusY: -0.34,
      introitusRx: 0.06,
      introitusRy: 0.14,
      canalDepth: 0.14,
      hymenStrength: 0.0,
      spongyUrethraVis: 0.0
    },
    testes: {
      visible: 0.0,
      descent: 0.0,           // 0 = high inguinal, 1 = full intrascrotal
      scale: 0.25,
      rightPos: [-0.42, 0.55, -0.14],
      leftPos: [0.42, 0.55, -0.14],
      tiltX: 0.15,
      tiltZ: 0.10,
      engorge: 0.0
    }
  },

  // 46,XX Female Neonatal (Week 16+ / Birth)
  femaleNeo: {
    sexMale: 0,
    sexFemale: 1,
    maturity: 0.35,
    pelvis: {
      monsHeight: 0.28,
      monsWidth: 1.40,
      thighAbduction: 1.0,
      perinealDepth: 0.16,
      analDepth: 0.20
    },
    phallus: {
      root: [0, 0.78, 0.06],
      length: 0.42,
      pitchStart: 0.55,
      pitchEnd: -0.35,
      baseRx: 0.11,
      baseRy: 0.10,
      midRx: 0.095,
      midRy: 0.09,
      glansStart: 0.48,
      glansFlare: 1.08,
      coronaOblique: 0.04,
      sulcusDepth: 0.04,
      trefoil: 0.05,
      spongiosumRidge: 0.0,
      ventralGroove: 0.04,
      meatusDepth: 0.0,
      frenulumHeight: 0.12,
      prepuceCollar: 0.0,
      veinRelief: 0.0,
      hoodAmount: 0.85,
      hoodRetract: 0.0
    },
    folds: {
      fuse: 0.0,
      yTop: 0.80,
      yBot: -0.94,
      rootX: 0.20,
      edgeX: 0.11,
      heightZ: 0.36,
      thickness: 0.042,
      ruffleAmp: 0.018,
      fourchette: 0.85,
      anteriorSplit: 0.85,
      rapheWeight: 0.0
    },
    swellings: {
      scrotal: 0.0,
      yTop: 1.18,
      yBot: -1.16,
      peakX: 0.49,
      halfWidth: 0.35,
      heightZ: 0.45,
      anteriorComm: 0.85,
      posteriorComm: 0.78,
      scrotalTopY: 0.20,
      scrotalDepthY: 0.85,
      scrotalWidthX: 0.50,
      scrotalFrontZ: 0.42,
      scrotalBackZ: -0.10,
      leftDropY: 0.0,
      bilobeIndent: 0.0,
      rugaeStrength: 0.0,
      rapheDepth: 0.0
    },
    vestibule: {
      open: 1.0,
      yTop: 0.62,
      yBot: -0.88,
      widthX: 0.21,
      depthZ: -0.14,
      urethraY: 0.14,
      introitusY: -0.40,
      introitusRx: 0.095,
      introitusRy: 0.24,
      canalDepth: 0.52,
      hymenStrength: 0.78,
      spongyUrethraVis: 0.0
    },
    testes: {
      visible: 0.0,
      descent: 0.0,
      scale: 0.25,
      rightPos: [-0.42, 0.55, -0.18],
      leftPos: [0.42, 0.55, -0.18],
      tiltX: 0.15,
      tiltZ: 0.10,
      engorge: 0.0
    }
  },

  // 46,XX Adult Female (Post-Pubertal Estrogen-Primed — Netter Plate 356)
  femaleAdult: {
    sexMale: 0,
    sexFemale: 1,
    maturity: 1.0,
    pelvis: {
      monsHeight: 0.48,
      monsWidth: 1.65,
      thighAbduction: 1.0,
      perinealDepth: 0.18,
      analDepth: 0.25
    },
    phallus: {
      root: [0, 0.86, 0.08],
      length: 0.48,
      pitchStart: 0.58,
      pitchEnd: -0.42,
      baseRx: 0.115,
      baseRy: 0.105,
      midRx: 0.10,
      midRy: 0.095,
      glansStart: 0.44,
      glansFlare: 1.12,
      coronaOblique: 0.05,
      sulcusDepth: 0.05,
      trefoil: 0.05,
      spongiosumRidge: 0.0,
      ventralGroove: 0.02,
      meatusDepth: 0.0,
      frenulumHeight: 0.22,
      prepuceCollar: 0.0,
      veinRelief: 0.0,
      hoodAmount: 1.0,
      hoodRetract: 0.0
    },
    folds: {
      fuse: 0.0,
      yTop: 0.90,
      yBot: -1.08,
      rootX: 0.24,
      edgeX: 0.085,          // Naturally nestled/lightly apposed at rest
      heightZ: 0.45,
      thickness: 0.044,
      ruffleAmp: 0.032,      // Natural organic labial contour undulation
      fourchette: 1.0,
      anteriorSplit: 1.0,
      rapheWeight: 0.0
    },
    swellings: {
      scrotal: 0.0,
      yTop: 1.38,
      yBot: -1.36,
      peakX: 0.54,
      halfWidth: 0.43,
      heightZ: 0.54,
      anteriorComm: 1.0,
      posteriorComm: 0.95,
      scrotalTopY: 0.20,
      scrotalDepthY: 0.85,
      scrotalWidthX: 0.50,
      scrotalFrontZ: 0.42,
      scrotalBackZ: -0.10,
      leftDropY: 0.0,
      bilobeIndent: 0.0,
      rugaeStrength: 0.0,
      rapheDepth: 0.0
    },
    vestibule: {
      open: 1.0,
      yTop: 0.70,
      yBot: -1.02,
      widthX: 0.26,
      depthZ: -0.16,
      urethraY: 0.18,
      introitusY: -0.46,
      introitusRx: 0.13,
      introitusRy: 0.32,
      canalDepth: 0.78,
      hymenStrength: 1.0,
      spongyUrethraVis: 0.0
    },
    testes: {
      visible: 0.0,
      descent: 0.0,
      scale: 0.25,
      rightPos: [-0.42, 0.55, -0.18],
      leftPos: [0.42, 0.55, -0.18],
      tiltX: 0.15,
      tiltZ: 0.10,
      engorge: 0.0
    }
  },

  // 46,XY Male Neonatal (Week 16+ / Birth — DHT-Differentiated)
  maleNeo: {
    sexMale: 1,
    sexFemale: 0,
    maturity: 0.35,
    pelvis: {
      monsHeight: 0.20,
      monsWidth: 1.30,
      thighAbduction: 1.0,
      perinealDepth: 0.14,
      analDepth: 0.20
    },
    phallus: {
      root: [0, 0.54, 0.02],
      length: 1.24,
      pitchStart: 0.08,       // Gently forward & slightly downward resting
      pitchEnd: -0.44,
      baseRx: 0.21,
      baseRy: 0.20,
      midRx: 0.195,
      midRy: 0.185,
      glansStart: 0.74,
      glansFlare: 1.15,
      coronaOblique: 0.11,
      sulcusDepth: 0.08,
      trefoil: 0.38,
      spongiosumRidge: 0.14,
      ventralGroove: 0.0,
      meatusDepth: 0.09,
      frenulumHeight: 0.70,
      prepuceCollar: 0.38,
      veinRelief: 0.08,
      hoodAmount: 0.0,
      hoodRetract: 0.0
    },
    folds: {
      fuse: 1.0,
      yTop: 0.52,
      yBot: -0.25,
      rootX: 0.0,
      edgeX: 0.0,
      heightZ: 0.0,
      thickness: 0.02,
      ruffleAmp: 0.0,
      fourchette: 0.0,
      anteriorSplit: 0.0,
      rapheWeight: 0.72
    },
    swellings: {
      scrotal: 1.0,
      yTop: 0.40,
      yBot: -1.18,
      peakX: 0.32,
      halfWidth: 0.25,
      heightZ: 0.40,
      anteriorComm: 0.0,
      posteriorComm: 0.0,
      scrotalTopY: 0.22,
      scrotalDepthY: 1.24,    // Fundus around Y = -1.02
      scrotalWidthX: 0.62,
      scrotalFrontZ: 0.62,
      scrotalBackZ: -0.14,
      leftDropY: 0.06,
      bilobeIndent: 0.045,
      rugaeStrength: 0.38,
      rapheDepth: 0.65
    },
    vestibule: {
      open: 0.0,
      yTop: 0.20,
      yBot: -0.20,
      widthX: 0.01,
      depthZ: -0.05,
      urethraY: 0.0,
      introitusY: -0.2,
      introitusRx: 0.005,
      introitusRy: 0.005,
      canalDepth: 0.0,
      hymenStrength: 0.0,
      spongyUrethraVis: 0.85
    },
    testes: {
      visible: 1.0,
      descent: 1.0,
      scale: 0.54,
      rightPos: [-0.25, -0.52, 0.22],
      leftPos: [0.25, -0.58, 0.23],
      tiltX: 0.22,
      tiltZ: 0.12,
      engorge: 0.0
    }
  },

  // 46,XY Adult Male (Post-Pubertal Resting/Flaccid — Netter Plates 362, 365, 366)
  maleAdult: {
    sexMale: 1,
    sexFemale: 0,
    maturity: 1.0,
    pelvis: {
      monsHeight: 0.30,
      monsWidth: 1.48,
      thighAbduction: 1.0,
      perinealDepth: 0.15,
      analDepth: 0.25
    },
    phallus: {
      root: [0, 0.68, -0.08],
      length: 2.54,           // Emerges flush from pubic arch; natural adult flaccid visible length (~8.5-9 cm)
      pitchStart: 0.14,       // Clears pubic symphysis forward first, then drapes naturally
      pitchEnd: -0.44,        // Natural gravity drape at glans in front of scrotum
      baseRx: 0.36,
      baseRy: 0.33,
      midRx: 0.33,
      midRy: 0.31,
      glansStart: 0.75,
      glansFlare: 1.18,       // Prominent anatomical corona glandis
      coronaOblique: 0.14,    // Authentic oblique dorsal-to-ventral corona slope
      sulcusDepth: 0.10,      // Distinct retroglandular sulcus (collum)
      trefoil: 0.62,          // Paired corpora cavernosa + ventral corpus spongiosum
      spongiosumRidge: 0.22,
      ventralGroove: 0.0,
      meatusDepth: 0.12,      // Vertical ventral-apical slit
      frenulumHeight: 1.0,
      prepuceCollar: 0.65,
      veinRelief: 0.22,       // Subtle dorsal superficial vein
      hoodAmount: 0.0,
      hoodRetract: 0.0
    },
    folds: {
      fuse: 1.0,
      yTop: 0.60,
      yBot: -0.30,
      rootX: 0.0,
      edgeX: 0.0,
      heightZ: 0.0,
      thickness: 0.025,
      ruffleAmp: 0.0,
      fourchette: 0.0,
      anteriorSplit: 0.0,
      rapheWeight: 1.0
    },
    swellings: {
      scrotal: 1.0,
      yTop: 0.44,
      yBot: -1.78,
      peakX: 0.42,
      halfWidth: 0.32,
      heightZ: 0.52,
      anteriorComm: 0.0,
      posteriorComm: 0.0,
      scrotalTopY: 0.16,
      scrotalDepthY: 1.98,    // Right fundus ~ -1.76, left fundus ~ -1.90
      scrotalWidthX: 0.94,
      scrotalFrontZ: 0.82,
      scrotalBackZ: -0.18,
      leftDropY: 0.14,        // Authentic human left-lower hemiscrotum asymmetry
      bilobeIndent: 0.075,    // Soft median sulcus between left & right compartments
      rugaeStrength: 0.72,    // Natural dartos muscle rugae
      rapheDepth: 1.0
    },
    vestibule: {
      open: 0.0,
      yTop: 0.20,
      yBot: -0.20,
      widthX: 0.01,
      depthZ: -0.05,
      urethraY: 0.0,
      introitusY: -0.2,
      introitusRx: 0.005,
      introitusRy: 0.005,
      canalDepth: 0.0,
      hymenStrength: 0.0,
      spongyUrethraVis: 1.0
    },
    testes: {
      visible: 1.0,
      descent: 1.0,
      scale: 1.0,
      rightPos: [-0.41, -0.96, 0.34],
      leftPos: [0.41, -1.10, 0.36],
      tiltX: 0.26,
      tiltZ: 0.14,
      engorge: 0.0
    }
  }
};

/**
 * Sample the continuous developmental timeline `t ∈ [0, 1]` and apply physiological arousal `arousal ∈ [0, 1]`
 */
export function sampleAnatomy(t, advMode = true, arousal = 0) {
  const ct = clamp(t, 0, 1);
  let p;

  if (advMode) {
    // 0.00 = W7 -> 0.25 = Female Neo -> 0.50 = Female Adult -> 0.75 = Male Neo -> 1.00 = Male Adult
    if (ct <= 0.25) {
      p = lerpProfile(PROFILES.w7, PROFILES.femaleNeo, smootherstep(0, 0.25, ct));
    } else if (ct <= 0.50) {
      p = lerpProfile(PROFILES.femaleNeo, PROFILES.femaleAdult, smootherstep(0.25, 0.50, ct));
    } else if (ct <= 0.75) {
      // Smooth embryological pathway transition via bipotential pivot
      const u = (ct - 0.50) / 0.25;
      if (u < 0.32) {
        const k = smootherstep(0, 0.32, u);
        p = lerpProfile(PROFILES.femaleAdult, PROFILES.w7, k);
      } else {
        const k = smootherstep(0.32, 1.0, u);
        p = lerpProfile(PROFILES.w7, PROFILES.maleNeo, k);
      }
    } else {
      p = lerpProfile(PROFILES.maleNeo, PROFILES.maleAdult, smootherstep(0.75, 1.0, ct));
    }
  } else {
    // Standard embryology cycle: 0 = W7 -> 1/3 = Female Neo -> 2/3 = Male Neo -> 1 = W7
    if (ct <= 1 / 3) {
      p = lerpProfile(PROFILES.w7, PROFILES.femaleNeo, smootherstep(0, 1 / 3, ct));
    } else if (ct <= 2 / 3) {
      const u = (ct - 1 / 3) / (1 / 3);
      if (u < 0.35) {
        p = lerpProfile(PROFILES.femaleNeo, PROFILES.w7, smootherstep(0, 0.35, u));
      } else {
        p = lerpProfile(PROFILES.w7, PROFILES.maleNeo, smootherstep(0.35, 1.0, u));
      }
    } else {
      p = lerpProfile(PROFILES.maleNeo, PROFILES.w7, smootherstep(2 / 3, 1.0, ct));
    }
  }

  // Apply physiological arousal (vasocongestion, tumescence, erection, cremasteric reflex)
  const ar = clamp(arousal, 0, 1);
  p.arousal = ar;
  if (ar > 1e-4) {
    // Scale physiological response smoothly by maturity (strongest in adult, subtle in neonatal)
    const matScale = lerp(0.35, 1.0, clamp(p.maturity, 0, 1));
    const maleW = clamp(p.sexMale, 0, 1) * ar * matScale;
    const femW = clamp(p.sexFemale, 0, 1) * ar * matScale;

    if (maleW > 1e-4) {
      // Male hemodynamic erection (Masters & Johnson / Guyton & Hall):
      // +52% length, +34% girth, natural elevation & upward dorsal curve, prominent corona & vein relief
      p.phallus.length *= 1 + 0.52 * maleW;
      p.phallus.baseRx *= 1 + 0.32 * maleW;
      p.phallus.baseRy *= 1 + 0.34 * maleW;
      p.phallus.midRx  *= 1 + 0.35 * maleW;
      p.phallus.midRy  *= 1 + 0.36 * maleW;
      p.phallus.pitchStart = lerp(p.phallus.pitchStart, 0.42, maleW); // Elevates toward anterior abdominal wall
      p.phallus.pitchEnd   = lerp(p.phallus.pitchEnd,   0.56, maleW); // Slight natural upward dorsal curvature
      p.phallus.glansFlare += 0.09 * maleW;
      p.phallus.trefoil = clamp(p.phallus.trefoil + 0.28 * maleW, 0, 1);
      p.phallus.spongiosumRidge += 0.08 * maleW;
      p.phallus.veinRelief = clamp(p.phallus.veinRelief + 0.45 * maleW, 0, 1);
      p.phallus.prepuceCollar *= 1 - 0.55 * maleW; // Skin pulls taut

      // Scrotal dartos contraction & cremasteric ascent
      p.swellings.scrotalDepthY *= 1 - 0.18 * maleW;
      p.swellings.scrotalWidthX *= 1 - 0.09 * maleW;
      p.swellings.scrotalFrontZ *= 1 - 0.06 * maleW;
      p.swellings.rugaeStrength = clamp(p.swellings.rugaeStrength + 0.28 * maleW, 0, 1);
      p.swellings.leftDropY *= 1 - 0.28 * maleW;

      // Testicular cremasteric elevation & vasocongestive engorgement (+25-30% volume => ~+9% linear)
      const liftY = 0.28 * maleW;
      p.testes.rightPos[1] += liftY;
      p.testes.leftPos[1]  += liftY + 0.04 * maleW;
      p.testes.rightPos[2] += 0.03 * maleW;
      p.testes.leftPos[2]  += 0.03 * maleW;
      p.testes.rightPos[0] *= 1 - 0.07 * maleW;
      p.testes.leftPos[0]  *= 1 - 0.07 * maleW;
      p.testes.tiltX       += 0.14 * maleW;
      p.testes.scale       *= 1 + 0.085 * maleW;
      p.testes.engorge      = maleW;
    }

    if (femW > 1e-4) {
      // Female vasocongestion & tumescence (Masters & Johnson):
      // Clitoral glans swells & protrudes, hood retracts subtly; labia minora thicken & part laterally;
      // labia majora flatten & separate slightly; vestibule & introitus open with moist sheen.
      p.phallus.length *= 1 + 0.34 * femW;
      p.phallus.baseRx *= 1 + 0.28 * femW;
      p.phallus.baseRy *= 1 + 0.28 * femW;
      p.phallus.midRx  *= 1 + 0.30 * femW;
      p.phallus.midRy  *= 1 + 0.30 * femW;
      p.phallus.pitchEnd = lerp(p.phallus.pitchEnd, -0.12, femW);
      p.phallus.hoodRetract = 0.72 * femW;

      // Labia minora engorge & part laterally
      p.folds.edgeX += 0.26 * femW;
      p.folds.heightZ += 0.08 * femW;
      p.folds.thickness *= 1 + 0.65 * femW;
      p.folds.ruffleAmp *= 1 - 0.25 * femW; // Slightly turgid

      // Labia majora slightly flatten & open laterally
      p.swellings.peakX += 0.09 * femW;
      p.swellings.heightZ *= 1 - 0.08 * femW;

      // Vestibule & introitus dilate slightly
      p.vestibule.widthX *= 1 + 0.28 * femW;
      p.vestibule.introitusRx *= 1 + 0.42 * femW;
      p.vestibule.introitusRy *= 1 + 0.12 * femW;
    }
  }

  return p;
}
