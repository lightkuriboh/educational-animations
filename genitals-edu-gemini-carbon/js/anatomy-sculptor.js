/**
 * Real-Time Procedural 3D Anatomical Sculpting & Morphogenesis Engine
 * Fidelity Reference: Frank H. Netter's Atlas of Human Anatomy (Plates 356–366) & Langman's Medical Embryology
 *
 * Key Anatomical Guarantees:
 * 1. Full-Volume Separated Adult Testes (~4.8 x 3.0 x 2.6 cm, ~20 mL each; >=3x schematic models)
 *    with tight ~2.6 mm dartos/skin envelopment physically weighting the bilobate scrotum,
 *    authentic left-lower asymmetry (+0.95 cm), and anterolateral superior pole tilt.
 * 2. Continuous Watertight Pelvic–Perineal–Vulvar–Scrotal Surface (zero floating seams),
 *    paired with a flush-rooted trefoil Penis / hooded Glans Clitoridis / Week 7 Genital Tubercle.
 * 3. Natural Flaccid Gravity Drape (zero rigid peg, guaranteed non-clipping clearance in front of scrotum)
 *    morphing smoothly into +50% length / +35% girth upward dorsal erection arc + dartos/cremasteric reflex,
 *    and Female NO->cGMP labial vasocongestion, parting, clitoral tumescence, & vestibular lubrication.
 */

import {
  PI,
  TAU,
  buildSplineFrames,
  clamp,
  computeNormalsAndBounds,
  gaussian,
  lerp,
  mixColor,
  noise3,
  saturate,
  smax,
  smootherstep,
  smoothstep,
  v3Add,
  v3Scale,
} from './math.js';

export const PRIMORDIA = {
  SOMATIC: 0,
  GENITAL_TUBERCLE: 1,
  UROGENITAL_FOLDS: 2,
  LABIOSCROTAL: 3,
  UROGENITAL_SINUS: 4,
  GONADAL_SYSTEM: 5,
};

export const PART_IDS = {
  MONS_PUBIS: 1,
  INGUINAL_THIGH: 2,
  PERINEAL_BODY: 3,
  ANAL_VERGE: 4,
  PRIMORDIAL_TUBERCLE: 5,
  PRIMORDIAL_UG_FOLDS: 6,
  PRIMORDIAL_LS_SWELLINGS: 7,
  PRIMORDIAL_UG_GROOVE: 8,
  PENILE_SHAFT: 9,
  CORONA_GLANDIS: 10,
  GLANS_PENIS: 11,
  MALE_MEATUS: 12,
  PREPUTIAL_FRENULUM: 13,
  SCROTUM: 14,
  SCROTAL_RAPHE: 15,
  TESTIS_LEFT: 16,
  TESTIS_RIGHT: 17,
  EPIDIDYMIS: 18,
  SPERMATIC_CORD: 19,
  SCROTAL_SEPTUM: 20,
  SPONGY_URETHRA: 21,
  GLANS_CLITORIDIS: 22,
  CLITORAL_HOOD: 23,
  LABIA_MAJORA: 24,
  LABIA_MINORA: 25,
  VULVAR_VESTIBULE: 26,
  VAGINAL_INTROITUS: 27,
};

/* --- Natural Dermatological & Mucosal Tissue Palettes (Netter Gouache Tuned) --- */
const PALETTE = {
  somaticSkin: [0.895, 0.735, 0.635],
  monsSkin: [0.882, 0.718, 0.618],
  genitalSkin: [0.805, 0.595, 0.515],
  scrotalSkin: [0.768, 0.538, 0.468],
  raphePigment: [0.645, 0.415, 0.365],
  analSkin: [0.685, 0.455, 0.415],
  labiaMinora: [0.815, 0.485, 0.478],
  vestibuleMucosa: [0.835, 0.435, 0.448],
  deepIntroitus: [0.545, 0.205, 0.235],
  glansPenis: [0.795, 0.485, 0.505],
  coronaRim: [0.775, 0.455, 0.488],
  glansClitoris: [0.845, 0.455, 0.475],
  dorsalVeinTint: [0.695, 0.535, 0.555],
  embryoSkin: [0.905, 0.758, 0.685],
  embryoGroove: [0.815, 0.475, 0.485],
  tunicaAlbuginea: [0.915, 0.935, 0.958],
  epididymis: [0.855, 0.645, 0.585],
  vasDeferens: [0.925, 0.885, 0.815],
  pampiniformBlue: [0.255, 0.365, 0.595],
  cremasterMuscle: [0.785, 0.385, 0.375],
  dartosSeptum: [0.795, 0.455, 0.445],
  corpusSpongiosum: [0.735, 0.295, 0.345],
};

/* --- Grid Topology Builders --- */

function createGridIndices(cols, rows) {
  const triCount = (cols - 1) * (rows - 1) * 2;
  const indices = cols * rows > 65535 ? new Uint32Array(triCount * 3) : new Uint16Array(triCount * 3);
  let ptr = 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const i00 = r * cols + c;
      const i10 = i00 + 1;
      const i01 = (r + 1) * cols + c;
      const i11 = i01 + 1;
      // Counter-clockwise outward winding: (i10 - i00) x (i01 - i00) = +Outward Normal
      indices[ptr++] = i00;
      indices[ptr++] = i10;
      indices[ptr++] = i01;
      indices[ptr++] = i10;
      indices[ptr++] = i11;
      indices[ptr++] = i01;
    }
  }
  return indices;
}

function allocateMeshBuffers(cols, rows, options = {}) {
  const vertCount = cols * rows;
  const uvs = new Float32Array(vertCount * 2);
  for (let r = 0; r < rows; r++) {
    const v = r / (rows - 1);
    for (let c = 0; c < cols; c++) {
      const u = c / (cols - 1);
      const idx = (r * cols + c) * 2;
      uvs[idx] = u;
      uvs[idx + 1] = v;
    }
  }
  return {
    cols,
    rows,
    vertCount,
    positions: new Float32Array(vertCount * 3),
    normals: new Float32Array(vertCount * 3),
    uvs,
    colorRough: new Float32Array(vertCount * 4),
    tissueMeta: new Float32Array(vertCount * 4),
    partIds: new Float32Array(vertCount),
    indices: createGridIndices(cols, rows),
    bounds: null,
    visible: true,
    proceduralStyle: options.proceduralStyle || 0,
    twoSided: Boolean(options.twoSided),
    isInternalScrotal: Boolean(options.isInternalScrotal),
    hasScrotalRegion: Boolean(options.hasScrotalRegion),
    seamWrapCols: options.seamWrap ? cols : 0,
  };
}

/**
 * Concentrates grid resolution near the midline urogenital cleft & coronal/vestibular micro-anatomy (~0.35 mm spacing!)
 * while smoothly spanning the full abducted lithotomy thighs and mons pubis.
 */
function warpPelvicX(uNorm) {
  const s = uNorm * 2 - 1; // -1..1
  return 10.6 * (0.20 * s + 0.80 * s * s * s);
}

function warpPelvicY(vNorm) {
  const t = vNorm * 2 - 1; // -1 (inferior/anal) .. +1 (superior/mons)
  // Concentrate density around [-5.5, +1.8] cm (vestibule, introitus, clitoral hood, scrotum)
  return -1.45 + 8.65 * (0.34 * t + 0.66 * t * t * t);
}

/**
 * Ray-Ellipsoid positive intersection distance from interior point C along unit vector d.
 */
function rayEllipsoidDistance(cx, cy, cz, dx, dy, dz, ex, ey, ez, rx, ry, rz) {
  const ox = (cx - ex) / rx;
  const oy = (cy - ey) / ry;
  const oz = (cz - ez) / rz;
  const vx = dx / rx;
  const vy = dy / ry;
  const vz = dz / rz;

  const A = vx * vx + vy * vy + vz * vz;
  const B = ox * vx + oy * vy + oz * vz;
  const C = ox * ox + oy * oy + oz * oz - 1.0;
  const disc = B * B - A * C;
  if (disc <= 0.0) return 0.2;
  return Math.max(0.15, (-B + Math.sqrt(disc)) / A);
}

/**
 * Base Lithotomy Somatic Pelvis Heightfield z_base(x, y) (Mons pubis, Inguinal creases, Abducted thighs, Perineum, Anal verge)
 */
function evalSomaticPelvisZ(x, y, stageScale) {
  const ax = Math.abs(x);
  // Global torso cylindrical-pelvic curvature curving gently back laterally & inferiorly
  let z = 0.55 - 0.020 * x * x - 0.023 * Math.pow(y - 0.6, 2);

  // Mons pubis triangular subcutaneous adipose cushion over pubic symphysis (y: +0.6..+6.4)
  const monsWidth = lerp(2.15, 3.25, smoothstep(0.6, 4.8, y));
  const mons = 1.52 * stageScale * gaussian(x, 0, monsWidth) * smoothstep(-1.0, 2.0, y) * smoothstep(7.8, 3.4, y);
  z += mons;

  // Abducted medial thighs in clinical lithotomy (~48 deg abduction), hugging closely outside the labiocrural/inguinal folds
  const thighCenter = 4.95 + Math.max(0, -y) * 0.28;
  const thighBulge = 2.15 * gaussian(ax, thighCenter, 2.65) * smoothstep(5.6, -2.5, y);
  z += thighBulge;

  // Crisp inguinocrural / labiocrural crease directly bounding the outer Labia Majora / Scrotal neck
  const creaseLineX = 2.38 + Math.max(0, 1.4 - y) * 0.13;
  const crease = -0.64 * gaussian(ax, creaseLineX, 0.44) * smoothstep(4.4, -5.8, y);
  z += crease;

  // Posterior perineum & natal/intergluteal cleft curving away posteriorly (-Z)
  const posteriorCurve = -1.65 * smoothstep(-4.4, -9.8, y) * gaussian(x, 0, 3.6);
  // Ischiorectal / gluteal mounds flanking the natal cleft
  const glutealMound = 0.92 * smoothstep(-4.8, -9.2, y) * gaussian(ax, 3.2, 1.85);
  z += posteriorCurve + glutealMound;

  return { z, creaseDepth: -crease };
}

export class AnatomySculptEngine {
  constructor() {
    // 1. Unified Pelvic–Perineal–Vulvar–Scrotal Continuum (168 x 192 = 32,256 verts)
    this.pelvisMesh = allocateMeshBuffers(168, 192, {
      proceduralStyle: 0,
      hasScrotalRegion: true,
    });

    // 2. Flush-Rooted Phallus / Clitoris / Genital Tubercle (92 radial x 116 axial = 10,672 verts)
    this.phallusMesh = allocateMeshBuffers(92, 116, {
      proceduralStyle: 0,
      seamWrap: true,
    });

    // 3. Separated Full-Volume Left & Right Testes (44 x 40 each)
    this.testisLeftMesh = allocateMeshBuffers(44, 40, {
      proceduralStyle: 1,
      isInternalScrotal: true,
      seamWrap: true,
    });
    this.testisRightMesh = allocateMeshBuffers(44, 40, {
      proceduralStyle: 1,
      isInternalScrotal: true,
      seamWrap: true,
    });

    // 4. Separated Coiled Lobular Left & Right Epididymides (28 x 54 each)
    this.epidLeftMesh = allocateMeshBuffers(28, 54, {
      proceduralStyle: 2,
      isInternalScrotal: true,
      seamWrap: true,
    });
    this.epidRightMesh = allocateMeshBuffers(28, 54, {
      proceduralStyle: 2,
      isInternalScrotal: true,
      seamWrap: true,
    });

    // 5. Multi-Strand Left & Right Spermatic Cords:
    //    - Pampiniform Venous Plexus + Cremasteric Fascia Sheath (32 x 52)
    //    - Distinct Muscular Ductus (Vas) Deferens (18 x 46)
    this.cordLeftMesh = allocateMeshBuffers(32, 52, {
      proceduralStyle: 3,
      isInternalScrotal: true,
      seamWrap: true,
    });
    this.cordRightMesh = allocateMeshBuffers(32, 52, {
      proceduralStyle: 3,
      isInternalScrotal: true,
      seamWrap: true,
    });
    this.vasLeftMesh = allocateMeshBuffers(18, 46, {
      proceduralStyle: 3,
      isInternalScrotal: true,
      seamWrap: true,
    });
    this.vasRightMesh = allocateMeshBuffers(18, 46, {
      proceduralStyle: 3,
      isInternalScrotal: true,
      seamWrap: true,
    });

    // 6. Median Scrotal Septum (Septum Scroti) (24 x 28 two-sided sheet)
    this.septumMesh = allocateMeshBuffers(24, 28, {
      proceduralStyle: 4,
      twoSided: true,
      isInternalScrotal: true,
    });

    // 7. Internal Bulb of Penis, Corpus Spongiosum & Tubular Spongy Urethra (26 x 56)
    this.urethraMesh = allocateMeshBuffers(26, 56, {
      proceduralStyle: 4,
      isInternalScrotal: true,
      seamWrap: true,
    });

    this.landmarks = [];
    this.lastMetrics = {};
  }

  getAllMeshes() {
    return [
      ['pelvis_continuum', this.pelvisMesh],
      ['phallus_organ', this.phallusMesh],
      ['testis_left', this.testisLeftMesh],
      ['testis_right', this.testisRightMesh],
      ['epididymis_left', this.epidLeftMesh],
      ['epididymis_right', this.epidRightMesh],
      ['cord_left', this.cordLeftMesh],
      ['cord_right', this.cordRightMesh],
      ['vas_left', this.vasLeftMesh],
      ['vas_right', this.vasRightMesh],
      ['scrotal_septum', this.septumMesh],
      ['spongy_urethra', this.urethraMesh],
    ];
  }

  /**
   * Sculpts all 12 anatomical meshes for the current physiological state:
   * @param {object} params
   * @param {number} params.stage   0.0 (Week 7 Bipotential) -> 0.78 (Neonatal) -> 1.0 (Post-Pubertal Adult)
   * @param {number} params.sex     0.0 (46,XX Female) -> 1.0 (46,XY Male)
   * @param {number} params.arousal 0.0 (Resting/Flaccid) -> 1.0 (Peak NO->cGMP Vasocongestion)
   */
  sculpt({ stage, sex, arousal }) {
    const s = clamp(stage, 0, 1);
    const sx = clamp(sex, 0, 1);
    // Physiological arousal applies to post-pubertal adult maturation
    const ar = clamp(arousal, 0, 1) * smoothstep(0.82, 0.99, s);

    // Exact Partition of Unity: embryoWeight + effectiveFemale + effectiveMale === 1.0 everywhere!
    const diffFactor = smoothstep(0.04, 0.48, s); // Sexual differentiation divergence
    const effectiveMale = sx * diffFactor;
    const effectiveFemale = (1.0 - sx) * diffFactor;
    const embryoWeight = 1.0 - diffFactor;

    // Pubertal somatic & gonadal growth curve
    // Week 7 -> Neonatal (~0.78) -> Post-Pubertal Adult (1.0)
    const pubertalSurge = smoothstep(0.76, 1.0, s);
    const stageBodyScale = lerp(0.58, 1.0, smoothstep(0.0, 0.95, s));

    /* --- 1. Compute Exact 3D Gonadal Positions & Full-Volume Dimensions (in cm) --- */
    const gonads = this._computeGonadalKinematics(s, sx, ar, pubertalSurge);

    /* --- 2. Sculpt Unified Pelvic–Perineal–Vulvar–Scrotal Continuum --- */
    this._sculptPelvicContinuum({
      s,
      sx,
      ar,
      effectiveMale,
      effectiveFemale,
      embryoWeight,
      pubertalSurge,
      stageBodyScale,
      gonads,
    });

    /* --- 3. Sculpt Flush-Rooted Penis / Clitoris / Genital Tubercle & Spongy Urethra --- */
    const phallusInfo = this._sculptPhallusAndUrethra({
      s,
      sx,
      ar,
      effectiveMale,
      effectiveFemale,
      embryoWeight,
      pubertalSurge,
      stageBodyScale,
      gonads,
    });

    /* --- 4. Sculpt Separated Testes, Epididymides, Spermatic Cords & Median Septum --- */
    this._sculptInternalGonads(s, sx, ar, gonads);

    /* --- 5. Assemble 3D Anatomical Callout Landmarks --- */
    this._buildLandmarks({ s, sx, ar, effectiveMale, effectiveFemale, embryoWeight, gonads, phallusInfo });

    return {
      landmarks: this.landmarks,
      metrics: this.lastMetrics,
      effectiveArousal: ar,
    };
  }

  _computeGonadalKinematics(s, sx, ar, pubertalSurge) {
    // Testicular descent:
    // s = 0.00..0.35: Transabdominal phase (high near deep inguinal ring: y ~ +3.1, x ~ +-2.2, z ~ -0.7)
    // s = 0.35..0.76: Inguinal canal transit (passing superficial inguinal ring y ~ +1.8 -> scrotum)
    // s = 0.76..1.00: Scrotal fundus maturation & pubertal >=3x volume expansion (~20 mL adult ovoids!)
    const descent = smootherstep(0.28, 0.78, s);

    // Cremasteric + dartos reflex elevation during physiological arousal (+1.32 cm upward!)
    const cremasterLift = 1.32 * ar;
    const arousalCongestion = 1.0 + 0.042 * ar; // ~+13% volume engorgement at plateau

    // True Adult Human Testis Semi-Axes:
    // Length = 4.80 cm (ry = 2.40), AP = 3.00 cm (rz = 1.50), Width = 2.60 cm (rx = 1.30) -> Volume = 19.6 mL!
    // Left testis slightly fuller (~20.6 mL) and hangs 0.92 cm lower than Right due to longer left spermatic cord!
    const gonadLinearScale = lerp(0.28, 0.54, smoothstep(0.0, 0.76, s)); // Embryo -> Neonatal (~1.6 cm)
    const adultScale = lerp(gonadLinearScale, 1.0, pubertalSurge) * arousalCongestion;

    const rightRadii = [1.30 * adultScale, 2.40 * adultScale, 1.50 * adultScale];
    const leftRadii = [1.33 * adultScale, 2.45 * adultScale, 1.52 * adultScale];

    // High inguinal/retroperitoneal start -> Descended asymmetric scrotal resting position
    const highR = [-2.25, 3.05, -0.65];
    const highL = [ 2.25, 2.95, -0.65];

    // Descended scrotal centers (Right higher at y=-3.48, Left 0.94 cm lower at y=-4.42 in adult relaxed!)
    const lowR = [
      lerp(-0.92, -1.42, pubertalSurge),
      lerp(-2.35, -3.48, pubertalSurge) + cremasterLift,
      lerp(0.68, 0.92, pubertalSurge) + 0.16 * ar,
    ];
    const lowL = [
      lerp(0.95, 1.46, pubertalSurge),
      lerp(-2.72, -4.42, pubertalSurge) + cremasterLift,
      lerp(0.62, 0.78, pubertalSurge) + 0.16 * ar,
    ];

    const maleDescend = descent * smoothstep(0.25, 0.75, sx);
    const centerR = [
      lerp(highR[0], lowR[0], maleDescend),
      lerp(highR[1], lowR[1], maleDescend),
      lerp(highR[2], lowR[2], maleDescend),
    ];
    const centerL = [
      lerp(highL[0], lowL[0], maleDescend),
      lerp(highL[1], lowL[1], maleDescend),
      lerp(highL[2], lowL[2], maleDescend),
    ];

    // Superficial inguinal rings (where spermatic cords emerge & disappear smoothly beneath prepubic skin)
    const inguinalRingR = [-2.18, 2.25, 0.18];
    const inguinalRingL = [ 2.18, 2.25, 0.18];

    // Single testis volume in mL = (4/3)*pi*rx*ry*rz
    const volRightML = (4 / 3) * PI * rightRadii[0] * rightRadii[1] * rightRadii[2];
    const volLeftML = (4 / 3) * PI * leftRadii[0] * leftRadii[1] * leftRadii[2];

    this.lastMetrics.testisVolumeML = ((volRightML + volLeftML) * 0.5).toFixed(1);
    this.lastMetrics.testisLengthCm = (leftRadii[1] * 2).toFixed(1);

    return {
      descent: maleDescend,
      adultScale,
      cremasterLift,
      centerR,
      centerL,
      rightRadii,
      leftRadii,
      inguinalRingR,
      inguinalRingL,
      // Scrotal pouch interior ray-envelope origin (strictly inside central bridge between R & L compartments)
      sacOrigin: [
        0.02,
        0.5 * (centerR[1] + centerL[1]) + 0.38 * adultScale,
        0.5 * (centerR[2] + centerL[2]) - 0.05,
      ],
    };
  }

  _sculptPelvicContinuum({
    s,
    sx,
    ar,
    effectiveMale,
    effectiveFemale,
    embryoWeight,
    pubertalSurge,
    stageBodyScale,
    gonads,
  }) {
    const mesh = this.pelvisMesh;
    const { cols, rows, positions, normals, colorRough, tissueMeta, partIds, indices } = mesh;

    // Scrotal 3D pendulous sac activation (as labioscrotal swellings fuse & testes descend)
    const scrotalFusion = effectiveMale * smoothstep(0.22, 0.62, s);
    const pouchWeight = effectiveMale * smoothstep(0.45, 0.82, s);
    // Wall thickness = ~2.6 mm (0.26 cm) of dartos + tunica + corrugated skin tightly enveloping the testes!
    const wallThick = lerp(0.22, 0.27, pubertalSurge);

    // Compartment envelope semi-axes (testis + posterolateral epididymis + thin ~2.6mm dartos/skin wrap)
    const envR = [
      gonads.rightRadii[0] + wallThick + 0.08,
      gonads.rightRadii[1] + wallThick + 0.06,
      gonads.rightRadii[2] + wallThick + 0.08,
    ];
    const envL = [
      gonads.leftRadii[0] + wallThick + 0.08,
      gonads.leftRadii[1] + wallThick + 0.06,
      gonads.leftRadii[2] + wallThick + 0.08,
    ];
    const bridgeCenter = [
      0.0,
      0.5 * (gonads.centerR[1] + gonads.centerL[1]) + 0.55 * gonads.adultScale,
      0.5 * (gonads.centerR[2] + gonads.centerL[2]) - 0.12,
    ];
    const bridgeRadii = [
      0.92 * gonads.adultScale + 0.25,
      2.15 * gonads.adultScale + 0.35,
      1.32 * gonads.adultScale + 0.22,
    ];

    const colTmp = [0, 0, 0];

    for (let r = 0; r < rows; r++) {
      const vNorm = r / (rows - 1);
      const y0 = warpPelvicY(vNorm);

      for (let c = 0; c < cols; c++) {
        const uNorm = c / (cols - 1);
        const x0 = warpPelvicX(uNorm);
        const ax = Math.abs(x0);
        const vIdx = r * cols + c;
        const p3 = vIdx * 3;
        const p4 = vIdx * 4;

        // Start from somatic lithotomy pelvic surface
        const som = evalSomaticPelvisZ(x0, y0, stageBodyScale);
        let px = x0;
        let py = y0;
        let pz = som.z;

        let baseColor = PALETTE.somaticSkin.slice();
        let roughness = 0.62;
        let primordium = PRIMORDIA.SOMATIC;
        let vascularity = 0.04;
        let cavityAO = clamp(1.0 - som.creaseDepth * 0.72, 0.32, 1.0);
        let scrotalMask = 0.0;
        let partId = PART_IDS.INGUINAL_THIGH;

        // Mons pubis region classification
        if (y0 > 1.15 && ax < 3.1) {
          partId = PART_IDS.MONS_PUBIS;
          mixColor(baseColor, PALETTE.monsSkin, smoothstep(3.1, 1.2, ax) * smoothstep(1.0, 2.5, y0), baseColor);
        }

        // Perineal body & Anal triangle (y0 < -4.8)
        if (y0 < -4.6 && ax < 2.6) {
          partId = PART_IDS.PERINEAL_BODY;
          // Subtle raised median perineal raphe in 46,XY (urogenital/labioscrotal fusion line)
          const perinealRaphe = scrotalFusion * 0.075 * gaussian(x0, 0, 0.11) * smoothstep(-4.3, -5.0, y0) * smoothstep(-7.7, -6.8, y0);
          pz += perinealRaphe;
          if (perinealRaphe > 0.015) {
            mixColor(baseColor, PALETTE.raphePigment, 0.55, baseColor);
          }
        }

        // Anal Verge & Radiating Anocutaneous Folds around (0, -8.15)
        const dyAnal = y0 - -8.15;
        const rAnal = Math.hypot(x0 * 1.08, dyAnal);
        if (rAnal < 1.55) {
          const angAnal = Math.atan2(dyAnal, x0);
          const puckers = Math.cos(angAnal * 11.0) * 0.065 * gaussian(rAnal, 0.58, 0.28);
          const analPit = -0.62 * gaussian(rAnal, 0.0, 0.26);
          const analRim = 0.14 * gaussian(rAnal, 0.52, 0.24);
          pz += puckers + analPit + analRim;
          const analBlend = smoothstep(1.35, 0.35, rAnal);
          mixColor(baseColor, PALETTE.analSkin, analBlend * 0.78, baseColor);
          cavityAO = Math.min(cavityAO, lerp(1.0, 0.14, gaussian(rAnal, 0.0, 0.34)));
          roughness = lerp(roughness, 0.46, analBlend);
          if (rAnal < 1.18) partId = PART_IDS.ANAL_VERGE;
        }

        /* =======================================================================
         * A. WEEK 7 BIPOTENTIAL EMBRYOLOGICAL PRIMORDIA (embryoWeight > 0)
         * ======================================================================= */
        if (embryoWeight > 0.001) {
          // 1. Lateral Labioscrotal Swellings (paired smooth oblong elevations at |x| ~ 1.25, y ~ -1.8..+0.6)
          const lsEnv = gaussian(ax, 1.28, 0.52) * smoothstep(-4.1, -2.8, y0) * smoothstep(1.4, -0.1, y0);
          // 2. Medial Urogenital Folds (sharp paired ridges flanking urogenital groove at |x| ~ 0.42)
          const ugFoldEnv = gaussian(ax, 0.42, 0.19) * smoothstep(-3.7, -2.7, y0) * smoothstep(0.95, 0.1, y0);
          // 3. Recessed Central Urogenital Groove & Membrane (|x| < 0.28, y ~ -3.2..+0.4)
          const ugGrooveEnv = gaussian(x0, 0.0, 0.21) * smoothstep(-3.5, -2.7, y0) * smoothstep(0.75, 0.0, y0);
          // Pre-tubercle collar superiorly around (0, +0.95)
          const tubCollar = 0.42 * gaussian(x0, 0, 0.62) * gaussian(y0, 0.95, 0.55);

          const zEmbryoDelta = 0.56 * lsEnv + 0.44 * ugFoldEnv - 0.48 * ugGrooveEnv + tubCollar;
          pz += embryoWeight * zEmbryoDelta;

          if (embryoWeight > 0.45) {
            if (ugGrooveEnv > 0.36) {
              primordium = PRIMORDIA.UROGENITAL_SINUS;
              partId = PART_IDS.PRIMORDIAL_UG_GROOVE;
              mixColor(baseColor, PALETTE.embryoGroove, ugGrooveEnv * embryoWeight * 0.85, baseColor);
              cavityAO = Math.min(cavityAO, lerp(1.0, 0.25, ugGrooveEnv * embryoWeight));
              vascularity = Math.max(vascularity, 0.65 * embryoWeight);
            } else if (ugFoldEnv > 0.30) {
              primordium = PRIMORDIA.UROGENITAL_FOLDS;
              partId = PART_IDS.PRIMORDIAL_UG_FOLDS;
              mixColor(baseColor, PALETTE.labiaMinora, ugFoldEnv * embryoWeight * 0.55, baseColor);
            } else if (lsEnv > 0.26) {
              primordium = PRIMORDIA.LABIOSCROTAL;
              partId = PART_IDS.PRIMORDIAL_LS_SWELLINGS;
              mixColor(baseColor, PALETTE.embryoSkin, lsEnv * embryoWeight * 0.6, baseColor);
            }
          }
        }

        /* =======================================================================
         * B. FEMALE (46,XX) EXTERNAL GENITALIA — Netter Plate 356 Natural Almond-Oval Vulva:
         *    - Smooth Elliptical/Teardrop Plump Labia Majora (ZERO rectangular corners!)
         *      merging seamlessly into Mons Pubis & Posterior Commissure
         *    - Softly Apposed Resting Labia Minora partially shielding the Vestibule,
         *      parting laterally on Arousal to reveal Urethral Papilla & Vaginal Introitus
         *    - 100% Continuous Smoothstep Color/Roughness/AO Blending (ZERO polygon sawtooth!)
         * ======================================================================= */
        if (effectiveFemale > 0.001) {
          const femScale = lerp(0.68, 1.0, pubertalSurge);

          // Elliptical / inverted-teardrop vulvar coordinate frame centered at (0, -1.55):
          // Width tapers smoothly from 2.55 cm anteriorly (at mons/commissure) to 1.68 cm posteriorly (at posterior commissure)
          const yc = (y0 - -1.55) / (3.65 * femScale); // -1 = posterior commissure (-5.20), +1 = anterior mons merge (+2.10)
          const ovalHalfWidth = lerp(1.65, 2.58, clamp(yc * 0.5 + 0.5, 0.0, 1.0)) * (1.0 + 0.06 * ar) * femScale;
          const rVulvaOval = Math.hypot(x0 / ovalHalfWidth, yc);

          // Smooth elliptical outer envelope -> guarantees ZERO squared corners anywhere in 3/4 or Lithotomy view!
          const outerOvalEnv = Math.pow(smootherstep(1.12, 0.24, rVulvaOval), 1.15);

          // Pudendal Cleft (Rima Pudendi) inner almond opening:
          // Narrow & softly apposed at rest (ar=0), parting ovally around mid-vestibule during arousal (ar=1)
          const cleftLongEnv = Math.pow(clamp(1.0 - Math.pow((y0 - -1.72) / (2.75 * femScale), 2.0), 0.0, 1.0), 1.35);
          const majInnerHalf = (0.16 + lerp(0.38, 0.72, ar) * cleftLongEnv) * femScale;

          // Plump rounded crescentic Labia Majora cushions:
          // Smooth rise from pudendal cleft -> full convex adipose crest -> smooth elliptical descent into labiocrural fold!
          const majMedialRise = smootherstep(majInnerHalf * 0.45, majInnerHalf + 0.78 * femScale, ax);
          const majCushion = majMedialRise * outerOvalEnv;
          // Anterior commissure seamlessly bridges into Mons Pubis above y = +1.05; posterior commissure unites softly at y = -4.75
          const antMonsBridge = 0.62 * femScale * smootherstep(1.18, 0.25, Math.hypot(x0 / (2.35 * femScale), (y0 - 1.95) / 1.75));
          const majHeight = lerp(1.32, 1.14, ar) * femScale * majCushion + antMonsBridge * (1.0 - 0.35 * cleftLongEnv);

          // Gentle shaded Interlabial Sulcus (broad sigma >= 0.24 cm so normals stay silky-smooth with zero grid faceting!)
          const sulcusCenter = (0.28 + lerp(0.34, 0.66, ar) * cleftLongEnv) * femScale;
          const interlabialSulcus = -0.24 * femScale * gaussian(ax, sulcusCenter, 0.25 * femScale) * cleftLongEnv;

          // Softly Apposed, Gently Ruffled Petal-Like Labia Minora (y: -4.15 .. +0.85)
          // At rest (ar=0), peak sits close to midline (~0.24 cm) and folds gently inward to partially veil the vestibule!
          // At arousal (ar=1), labia minora thicken and part laterally (~0.66 cm) to expose the glistening vestibule & introitus!
          const organicWave = (0.036 * Math.sin(y0 * 1.95 + (x0 >= 0 ? 0.3 : -0.2)) + 0.018 * Math.sin(y0 * 3.8)) * cleftLongEnv;
          const minoraSpan = Math.pow(clamp(1.0 - Math.pow((y0 - -1.62) / (2.48 * femScale), 2.0), 0.0, 1.0), 1.15);
          const minPeakX = (lerp(0.23, 0.64, ar) * (0.38 + 0.62 * minoraSpan) + organicWave) * femScale;
          const minSigma = lerp(0.22, 0.28, ar) * femScale; // Smooth anatomical slope -> zero polygon serration!
          const minBody = gaussian(ax, Math.max(0.10, minPeakX), minSigma) * minoraSpan;
          const minProminence = lerp(0.46, 0.66, ar) * femScale * minBody;

          // Anterior Bifurcation into Smooth Arched Clitoral Prepuce (Hood) & Delicate Clitoral Frenulum:
          const hoodRetractY = 0.14 * ar;
          const hoodArchY = 0.66 + hoodRetractY + 0.22 * clamp(1.0 - Math.pow(ax / (0.52 * femScale), 2.0), 0, 1);
          const clitoralHood = (0.64 + 0.06 * ar) * femScale * gaussian(y0, hoodArchY, 0.28 * femScale) * smoothstep(0.68 * femScale, 0.0, ax);
          const hoodPocket = -0.20 * femScale * gaussian(x0, 0, 0.26 * femScale) * gaussian(y0, 0.38 + hoodRetractY * 0.5, 0.20 * femScale);

          // Smooth subtle Clitoral Frenulum V-fold merging labia minora to underside of glans (broad sigma=0.16 -> zero horizontal ridge seam!)
          const frenulumY = 0.14 - 0.18 * ax;
          const clitoralFrenulum = 0.20 * femScale * gaussian(y0, frenulumY, 0.16 * femScale) * smoothstep(0.52 * femScale, 0.04, ax);

          // Posterior Fourchette soft union at y ~ -4.02 framing Navicular Fossa
          const fourchette = 0.26 * femScale * gaussian(y0, -4.02 + 0.18 * ax, 0.20 * femScale) * smoothstep(0.58 * femScale, 0.0, ax);

          // Recessed Moist Vulvar Vestibule (veiled narrowly at rest, dilated & glistening on arousal!)
          const vestHalfW = lerp(0.18, 0.58, ar) * femScale * cleftLongEnv;
          const vestFloorMask = smootherstep(vestHalfW + 0.22 * femScale, Math.max(0.02, vestHalfW - 0.12 * femScale), ax) *
            smoothstep(-4.05, -3.55, y0) * smoothstep(0.22, -0.22, y0);
          const vestibuleRecess = -lerp(0.24, 0.38, ar) * femScale * vestFloorMask;
          const navicularFossa = -0.18 * femScale * gaussian(x0, 0, 0.30 * femScale) * gaussian(y0, -3.68, 0.24 * femScale);

          // Raised Urethral Papilla & Central Meatus at (0, -0.84)
          const rUrethra = Math.hypot(x0 / (0.26 * femScale), (y0 - -0.84) / (0.30 * femScale));
          const urethralPapilla = 0.22 * femScale * Math.exp(-0.5 * rUrethra * rUrethra) * (0.55 + 0.45 * ar);
          const rUrethralSlit = Math.hypot(x0 / (0.08 * femScale), (y0 - -0.84) / (0.15 * femScale));
          const urethralMeatusPit = -0.38 * femScale * Math.exp(-0.5 * rUrethralSlit * rUrethralSlit);

          // Deep 3D-Recessed Vaginal Introitus & Scalloped Hymenal Caruncles at (0, -2.48)
          // Narrower/partially shielded at rest (rx=0.25 cm), dilating smoothly with arousal (rx=0.56 cm)!
          const introitusRx = lerp(0.25, 0.56, ar) * femScale;
          const introitusRy = lerp(0.68, 0.96, ar) * femScale;
          const rIntroitus = Math.hypot(x0 / introitusRx, (y0 - -2.48) / introitusRy);
          const angIntroitus = Math.atan2(y0 - -2.48, x0);
          const caruncleScallop = 0.65 + 0.35 * Math.cos(angIntroitus * 8.0 + 0.4);
          const hymenalRim = 0.15 * femScale * caruncleScallop * gaussian(rIntroitus, 1.04, 0.18);
          const lumenDepthMask = smootherstep(1.06, 0.20, rIntroitus);
          const antVaginalWall = 0.18 * femScale * smoothstep(0.1, 0.9, Math.sin(angIntroitus)) * gaussian(rIntroitus, 0.62, 0.26);
          const introitusPlunge = -lerp(1.45, 1.92, ar) * femScale * lumenDepthMask + antVaginalWall * lumenDepthMask;

          const zFem =
            majHeight +
            interlabialSulcus +
            minProminence +
            clitoralHood +
            hoodPocket +
            clitoralFrenulum +
            fourchette +
            vestibuleRecess +
            navicularFossa +
            urethralPapilla +
            urethralMeatusPit +
            hymenalRim +
            introitusPlunge;

          pz += effectiveFemale * zFem;
          // At rest (ar=0), gently drape Labia Minora & medial Labia Majora inward toward the midline cleft!
          const minoraAppositionX = -Math.sign(x0) * 0.13 * (1.0 - ar) * minBody * effectiveFemale;
          const majoraAppositionX = -Math.sign(x0) * 0.14 * (1.0 - 0.6 * ar) * majCushion * cleftLongEnv * effectiveFemale;
          px += minoraAppositionX + majoraAppositionX;
          py += effectiveFemale * 0.34 * lumenDepthMask;

          /* --- 100% Continuous Smooth-Blended Vulvar Tissue Color, Specular Roughness & Cavity AO (Zero Sawtooth!) --- */
          const wMajora = saturate(majCushion * 1.25) * effectiveFemale;
          const wMedialHart = smoothstep(1.45 * femScale, 0.45 * femScale, ax) * wMajora;
          const wMinora = saturate((minBody * 1.15 + clitoralHood * 1.25 + clitoralFrenulum * 1.4 + fourchette * 1.2)) * effectiveFemale;
          const wVestibule = saturate(vestFloorMask * 1.1 + Math.exp(-0.5 * rUrethra * rUrethra) * 0.9) * effectiveFemale;
          const wIntroitusRim = smootherstep(1.28, 0.85, rIntroitus) * effectiveFemale;
          const wIntroitusDeep = smootherstep(1.02, 0.30, rIntroitus) * effectiveFemale;

          // Progressive layered continuous color blending (Outer Dermis -> Medial Labia Majora -> Labia Minora -> Moist Vestibule -> Deep Introitus)
          mixColor(baseColor, PALETTE.genitalSkin, clamp(0.28 * wMajora + 0.42 * wMedialHart, 0, 0.85), baseColor);
          mixColor(baseColor, PALETTE.labiaMinora, clamp(wMinora * 0.88, 0, 0.90), baseColor);
          mixColor(baseColor, PALETTE.vestibuleMucosa, clamp(Math.max(wVestibule * 0.88, wIntroitusRim * 0.92), 0, 0.94), baseColor);
          mixColor(baseColor, PALETTE.deepIntroitus, clamp(wIntroitusDeep * 0.96, 0, 0.96), baseColor);

          vascularity = lerp(vascularity, 0.20 + 0.25 * wMedialHart, wMajora);
          vascularity = lerp(vascularity, 0.86, clamp(wMinora, 0, 1));
          vascularity = lerp(vascularity, 0.95, clamp(Math.max(wVestibule, wIntroitusRim), 0, 1));

          roughness = lerp(roughness, 0.53 - 0.08 * wMedialHart, wMajora);
          roughness = lerp(roughness, 0.26, clamp(wMinora, 0, 1));
          roughness = lerp(roughness, 0.12, clamp(Math.max(wVestibule, wIntroitusRim), 0, 1));

          // Smooth continuous Cavity AO in interlabial sulcus, sub-preputial pocket, urethral meatus & vaginal introitus
          const sulcusAO = gaussian(ax, sulcusCenter, 0.24 * femScale) * cleftLongEnv * 0.52 * effectiveFemale;
          const meatusAO = Math.exp(-0.5 * rUrethralSlit * rUrethralSlit) * 0.82 * effectiveFemale;
          const pocketAO = clamp(-hoodPocket * 1.8, 0, 0.55) * effectiveFemale;
          const introitusAO = wIntroitusDeep * 0.92;
          cavityAO = Math.min(cavityAO, 1.0 - Math.max(sulcusAO, meatusAO, pocketAO, introitusAO));

          // Discrete IDs ONLY for raycast/hover selection & Clay Homology mode
          if (sx < 0.5 && embryoWeight < 0.5) {
            if (rIntroitus < 1.12) {
              primordium = PRIMORDIA.UROGENITAL_SINUS;
              partId = PART_IDS.VAGINAL_INTROITUS;
            } else if (rUrethra < 1.08 || vestFloorMask > 0.48) {
              primordium = PRIMORDIA.UROGENITAL_SINUS;
              partId = PART_IDS.VULVAR_VESTIBULE;
            } else if (clitoralHood > 0.16 || clitoralFrenulum > 0.10) {
              primordium = PRIMORDIA.UROGENITAL_FOLDS;
              partId = PART_IDS.CLITORAL_HOOD;
            } else if (minBody > 0.26 || fourchette > 0.12) {
              primordium = PRIMORDIA.UROGENITAL_FOLDS;
              partId = PART_IDS.LABIA_MINORA;
            } else if (majCushion > 0.14) {
              primordium = PRIMORDIA.LABIOSCROTAL;
              partId = PART_IDS.LABIA_MAJORA;
            }
          }
        }

        /* =======================================================================
         * C. MALE (46,XY) EXTERNAL PERINEUM, PENOSCROTAL COLLAR &
         *    TIGHT-ENVELOPED PENDULOUS BILOBATE SCROTUM (>=3x Testis Volume Coupled!)
         * ======================================================================= */
        if (effectiveMale > 0.001) {
          // 1. Mid-fetal progressive urethral zippering visualization (s: 0.18..0.55)
          if (s < 0.58) {
            const zipFrontY = lerp(-3.4, 0.8, smoothstep(0.16, 0.52, s));
            const openAhead = smoothstep(zipFrontY - 0.25, zipFrontY + 0.35, y0) * smoothstep(0.85, 0.0, y0);
            const fetalGroove = -0.34 * openAhead * gaussian(x0, 0, 0.20) * (1.0 - pouchWeight);
            pz += effectiveMale * fetalGroove;
          }

          // 2. Prepubic & Penoscrotal Flush Root Collar around penile emergence (0, +1.05)
          const rRoot = Math.hypot(x0 / 1.72, (y0 - 1.15) / 1.58);
          const rootMound = 1.08 * stageBodyScale * Math.exp(-0.5 * rRoot * rRoot);
          pz += effectiveMale * rootMound;

          // Subtle subcutaneous fullness over superficial inguinal rings (spermatic cords emerging at +-2.15, +2.1)
          const cordBulge =
            0.26 *
            pubertalSurge *
            (gaussian(x0, -2.1, 0.68) + gaussian(x0, 2.1, 0.68)) *
            smoothstep(-0.6, 1.4, y0) *
            smoothstep(3.6, 2.0, y0);
          pz += effectiveMale * cordBulge;

          // 3. True 3D Pendulous Bilobate Scrotal Pouch Mapped from Elliptical Perineal Domain
          // Domain centered at (0, -2.15) with radii (rxDom = 3.05, ryDom = 2.65)
          const us = x0 / 3.05;
          const vs = (y0 - -2.15) / 2.65;
          const rDom = Math.hypot(us, vs);

          if (rDom < 1.08 && pouchWeight > 0.001) {
            // Smooth attachment blend: 1.0 across entire pendulous sac (rDom < 0.74), feathering smoothly to 0 at rDom = 1.04
            const sacBlend = smootherstep(1.04, 0.72, rDom) * pouchWeight;
            scrotalMask = smootherstep(1.00, 0.78, rDom) * pouchWeight;

            // Map Cartesian patch (us, vs) onto 3D spherical-cap ray directions dHat without ANY polar pinch at rDom=0!
            // rDom = 0 -> anterior center of scrotum; rDom = 0.85 -> wraps all the way around lateral, inferior & posterior undercut!
            const maxSacAngle = lerp(0.56 * PI, 0.79 * PI, pubertalSurge);
            const thetaSac = clamp(rDom / 0.92, 0.0, 1.0) * maxSacAngle;
            const sinThetaOverR = rDom > 1e-4 ? Math.sin(thetaSac) / rDom : maxSacAngle / 0.92;

            // Forward axis of sac tilts downward & anteriorly (-0.28 Y, +0.96 Z)
            const localX = sinThetaOverR * us;
            const localY = sinThetaOverR * vs;
            const localZ = Math.cos(thetaSac);

            const tiltAng = lerp(-0.22, -0.32 + 0.10 * ar, pubertalSurge); // Relaxed hangs steeper; dartos lifts slightly
            const ct = Math.cos(tiltAng);
            const st = Math.sin(tiltAng);
            const dx = localX;
            const dy = localY * ct + localZ * st;
            const dz = -localY * st + localZ * ct;
            const dLen = Math.hypot(dx, dy, dz) || 1;
            const ux = dx / dLen, uy = dy / dLen, uz = dz / dLen;

            // Exact tight envelope distance around BOTH full-volume asymmetric testes + central bridge!
            const cx = gonads.sacOrigin[0], cy = gonads.sacOrigin[1], cz = gonads.sacOrigin[2];
            const tR = rayEllipsoidDistance(
              cx, cy, cz, ux, uy, uz,
              gonads.centerR[0], gonads.centerR[1], gonads.centerR[2],
              envR[0], envR[1], envR[2]
            );
            const tL = rayEllipsoidDistance(
              cx, cy, cz, ux, uy, uz,
              gonads.centerL[0], gonads.centerL[1], gonads.centerL[2],
              envL[0], envL[1], envL[2]
            );
            const tB = rayEllipsoidDistance(
              cx, cy, cz, ux, uy, uz,
              bridgeCenter[0], bridgeCenter[1], bridgeCenter[2],
              bridgeRadii[0], bridgeRadii[1], bridgeRadii[2]
            );

            let tau = smax(smax(tR, tL, 0.24), tB, 0.20);

            // Subtle superior scrotal neck narrowing (above superior poles of testes in relaxed warm state, tighter in arousal)
            const neckPinch = (1.0 - 0.45 * ar) * smoothstep(0.15, 0.72, uy) * smoothstep(0.96, 0.55, rDom) * 0.22;
            tau *= 1.0 - neckPinch;

            // Bilobate inter-hemiscrotal median furrow + raised pigmented Median Scrotal Raphe
            const rapheX = ux + 0.025 * smoothstep(0.0, -0.8, uy); // Slight leftward inferior drift due to lower left testis
            const bilobateFurrow = -0.14 * gonads.adultScale * gaussian(rapheX, 0.0, 0.14) * smoothstep(0.88, 0.35, rDom);
            const rapheRidge = 0.065 * gaussian(rapheX, 0.0, 0.036) * smoothstep(0.95, 0.25, rDom);

            // Physical 3D vertex dartos corrugation (deepens with arousal dartos contraction!)
            const offRaphe = smoothstep(0.03, 0.12, Math.abs(rapheX));
            const rugaFreq = 7.8 * (1.0 + 0.85 * ar);
            const rugaWave = Math.sin((cy + tau * uy) * rugaFreq + Math.abs(cx + tau * ux) * 1.9 + noise3(ux * 3, uy * 3, uz * 3) * 1.4);
            const dartosDisp = rugaWave * (0.032 + 0.038 * ar) * offRaphe * smoothstep(0.92, 0.52, rDom) * pubertalSurge;

            const finalTau = tau + bilobateFurrow + rapheRidge + dartosDisp;
            const sacX = cx + finalTau * ux;
            const sacY = cy + finalTau * uy;
            const sacZ = cz + finalTau * uz;

            px = lerp(px, sacX, sacBlend);
            py = lerp(py, sacY, sacBlend);
            pz = lerp(pz, sacZ, sacBlend);

            if (effectiveMale > 0.45 && sacBlend > 0.18) {
              primordium = PRIMORDIA.LABIOSCROTAL;
              const onRaphe = Math.abs(rapheX) < 0.055 && rDom < 0.92;
              partId = onRaphe ? PART_IDS.SCROTAL_RAPHE : PART_IDS.SCROTUM;
              mixColor(baseColor, onRaphe ? PALETTE.raphePigment : PALETTE.scrotalSkin, sacBlend * 0.92, baseColor);
              roughness = lerp(roughness, 0.53, sacBlend);
              vascularity = lerp(vascularity, 0.36, sacBlend);
              // Posterior/inferior scrotal crease AO where pendulous scrotum overhangs the perineum!
              const overhangAO = lerp(0.38, 1.0, clamp(uz * 0.55 + 0.58, 0.0, 1.0));
              cavityAO = Math.min(cavityAO, lerp(1.0, overhangAO, sacBlend));
            }
          } else if (scrotalFusion > 0.1 && rDom < 1.05) {
            // Early fetal labioscrotal inferomedial swelling before full testicular descent
            const earlySwell = 0.58 * (1.0 - pouchWeight) * gaussian(ax, lerp(1.15, 0.55, scrotalFusion), 0.62) * smoothstep(1.05, 0.25, rDom);
            pz += effectiveMale * earlySwell;
            if (effectiveMale > 0.45 && earlySwell > 0.12) {
              primordium = PRIMORDIA.LABIOSCROTAL;
              partId = ax < 0.12 ? PART_IDS.SCROTAL_RAPHE : PART_IDS.SCROTUM;
              mixColor(baseColor, PALETTE.scrotalSkin, 0.65, baseColor);
            }
          }
        }

        positions[p3] = px;
        positions[p3 + 1] = py;
        positions[p3 + 2] = pz;

        colorRough[p4] = baseColor[0];
        colorRough[p4 + 1] = baseColor[1];
        colorRough[p4 + 2] = baseColor[2];
        colorRough[p4 + 3] = roughness;

        tissueMeta[p4] = primordium;
        tissueMeta[p4 + 1] = vascularity;
        tissueMeta[p4 + 2] = cavityAO;
        tissueMeta[p4 + 3] = scrotalMask;

        partIds[vIdx] = partId;
      }
    }

    mesh.bounds = computeNormalsAndBounds(positions, indices, normals);
  }

  _sculptPhallusAndUrethra({
    s,
    sx,
    ar,
    effectiveMale,
    effectiveFemale,
    embryoWeight,
    pubertalSurge,
    stageBodyScale,
    gonads,
  }) {
    const mesh = this.phallusMesh;
    const { cols, rows, positions, normals, colorRough, tissueMeta, partIds, indices } = mesh;

    /* --- 1. Construct Arc-Length & Angle-Integrated Anatomical Phallic/Clitoral Spine --- */
    // CRITICAL KINEMATIC INVARIANT:
    // Integrating segment lengths & elevation angles (rather than linearly lerping Cartesian endpoints!)
    // guarantees strictly monotonic organ elongation (9.0 cm -> 11.0 cm at 44% -> 13.6 cm at 100%)
    // across EVERY intermediate arousal value without ever squashing or inverting at mid-arousal!
    const scrotalMidValleyZ = 0.5 * (gonads.centerR[2] + gonads.centerL[2]) + 0.5 * (gonads.rightRadii[2] + gonads.leftRadii[2]);
    const maleScale = lerp(0.42, 1.0, pubertalSurge);

    const elevT = smootherstep(0.02, 0.98, ar);
    const lenT = smoothstep(0.0, 1.0, ar);
    const totalMaleLen = maleScale * lerp(9.0, 13.6, lenT);

    // 4 progressive spine segments from deep prepubic symphysis root -> shaft -> glans apex
    const segFractions = [0.20, 0.26, 0.28, 0.26];
    // Flaccid angles (radians in Y-Z plane, 0 = +Z anterior, -PI/2 = -Y downward hang):
    // Arches gently forward clear of the scrotal neck (+8 deg -> -38 deg), then drapes downward by gravity (-74 deg -> -84 deg)!
    const flaccidAngles = [0.12, -0.66, -1.30, -1.46];
    // Erect angles: natural upward dorsal banana-arc (+22 deg -> +32 deg -> +39 deg -> +44 deg)!
    const erectAngles = [0.38, 0.56, 0.68, 0.77];

    // Ensure root emerges comfortably clear of scrotal valley at all stages
    const rootZ = Math.max(0.85 * stageBodyScale, scrotalMidValleyZ - 1.35 * maleScale);
    const malePts = [[0, 1.05, rootZ]];
    for (let k = 0; k < 4; k++) {
      const prev = malePts[k];
      const ang = lerp(flaccidAngles[k], erectAngles[k], elevT);
      const segLen = totalMaleLen * segFractions[k];
      malePts.push([0, prev[1] + Math.sin(ang) * segLen, prev[2] + Math.cos(ang) * segLen]);
    }

    // Female Clitoral Body -> Glans Clitoridis Spine (tucked naturally beneath clitoral prepuce arch at y ~ +0.78 -> +0.34)
    const femScale = lerp(0.68, 1.0, pubertalSurge);
    const hoodRetractY = 0.16 * ar;
    const baseFemZ = evalSomaticPelvisZ(0, 0.5, stageBodyScale).z;
    const femalePts = [
      [0, 0.92 + hoodRetractY * 0.4, baseFemZ + 0.10],
      [0, 0.74 + hoodRetractY * 0.4, baseFemZ + 0.34],
      [0, 0.58 + hoodRetractY * 0.4, baseFemZ + 0.54 + 0.05 * ar],
      [0, 0.45 + hoodRetractY * 0.4, baseFemZ + 0.68 + 0.10 * ar],
      [0, 0.35 + hoodRetractY * 0.4, baseFemZ + 0.78 + 0.15 * ar],
    ];

    // Week 7 Bipotential Genital Tubercle Spine
    const embryoPts = [
      [0, 1.02, 0.72],
      [0, 0.92, 1.18],
      [0, 0.78, 1.62],
      [0, 0.62, 1.98],
      [0, 0.48, 2.26],
    ];

    // Blend spine control points across Embryo -> Female / Male
    const blendedPts = new Array(5);
    for (let i = 0; i < 5; i++) {
      blendedPts[i] = [
        0,
        embryoWeight * embryoPts[i][1] + effectiveFemale * femalePts[i][1] + effectiveMale * malePts[i][1],
        embryoWeight * embryoPts[i][2] + effectiveFemale * femalePts[i][2] + effectiveMale * malePts[i][2],
      ];
    }

    const frames = buildSplineFrames(blendedPts, rows, [1, 0, 0]);

    // Compute real external shaft length metric (from skin emergence uAx=0.12 to apex uAx=1.0)
    let arcLen = 0;
    const startRow = effectiveMale > 0.5 ? Math.floor(rows * 0.08) : 1;
    for (let i = startRow; i < rows; i++) {
      arcLen += Math.hypot(
        frames.positions[i][0] - frames.positions[i - 1][0],
        frames.positions[i][1] - frames.positions[i - 1][1],
        frames.positions[i][2] - frames.positions[i - 1][2]
      );
    }
    this.lastMetrics.phallusLengthCm = arcLen.toFixed(1);

    const girthScale = 1.0 + 0.34 * ar; // +34% shaft girth on cavernosal erection
    const maleRxBase = 1.26 * maleScale * girthScale;
    const maleRyBase = 1.16 * maleScale * girthScale;
    const femRadBase = 0.22 * femScale * (1.0 + 0.16 * ar);
    const embRadBase = 0.46;

    for (let r = 0; r < rows; r++) {
      const uAx = r / (rows - 1); // 0 = buried symphysis root, 1 = distal glans apex
      const center = frames.positions[r];
      const tang = frames.tangents[r];
      const right = frames.rights[r];
      const dorsal = frames.dorsals[r];

      // Closed manifold cap buried inside prepubic symphysis (uAx=0); clean cylindrical emergence without mid-air bell skirt!
      const startCap = smoothstep(0.0, 0.035, uAx);
      const rootFillet = Math.pow(1.0 - smoothstep(0.03, 0.14, uAx), 2.0) * startCap;

      for (let c = 0; c < cols; c++) {
        const theta = (c / (cols - 1)) * TAU;
        const cosT = Math.cos(theta); // +X lateral
        const sinT = Math.sin(theta); // +1 = Dorsal, -1 = Ventral

        const vIdx = r * cols + c;
        const p3 = vIdx * 3;
        const p4 = vIdx * 4;

        /* --- Male (46,XY) Strictly Convex Acorn Glans, Oblique Corona, Recessed Sulcus & Slit Meatus --- */
        const sSulcus = 0.695;
        const sCorona = 0.735;

        // Symmetric-centered oblique coronal tilt (-0.28 cm proximal on dorsum, +0.28 cm distal on ventrum + subtle 0.08 cm V-indent)
        // Decays gently over a broad glans span so d(axial)/d(uAx) stays strictly > +6 cm everywhere (ZERO cup inversion, ZERO beak!)
        const vNotch = 0.08 * Math.exp(-Math.pow(cosT / 0.24, 2.0)) * smoothstep(-0.35, -1.0, sinT);
        const coronaTiltBell = smoothstep(0.42, 0.70, uAx) * (1.0 - smootherstep(0.75, 0.97, uAx));
        const obliqueTangShift = (-0.28 * sinT + vNotch) * maleScale * coronaTiltBell;

        // Ventral penoscrotal web softly connecting proximal ventral shaft into anterior scrotal neck
        const penoscrotalWeb = 0.22 * rootFillet * smoothstep(-0.2, -1.0, sinT);
        const rxM = maleRxBase * (1.0 + 0.14 * rootFillet);
        const ryM = maleRyBase * (1.0 + 0.14 * rootFillet + penoscrotalWeb);

        // Shaft trefoil cross-section (paired dorsal corpora cavernosa + ventral corpus spongiosum)
        const shaftMask = smoothstep(0.08, 0.18, uAx) * smoothstep(sCorona, sSulcus - 0.03, uAx);
        const cavernosaLobe = sinT > 0 ? 0.065 * Math.sin(theta * 2 - PI * 0.5) * sinT : 0.0;
        const dorsalVein = (0.024 + 0.068 * ar) * maleScale * Math.exp(-Math.pow(cosT / 0.10, 2.0)) * smoothstep(0.6, 1.0, sinT) * shaftMask;
        const spongiosumBulge = (0.12 + 0.05 * ar) * maleScale * Math.exp(-Math.pow(cosT / 0.42, 2.0)) * smoothstep(-0.2, -1.0, sinT) * shaftMask;
        const penileRaphe = 0.032 * maleScale * Math.exp(-Math.pow(cosT / 0.055, 2.0)) * smoothstep(-0.6, -1.0, sinT) * smoothstep(0.05, 0.72, uAx);

        // Crisp recessed coronal sulcus (neck of penis) & smooth overhanging rounded corona glandis rim
        const sulcusDip = -0.15 * maleScale * gaussian(uAx, sSulcus, 0.018);
        const coronaFlare = (0.13 + 0.085 * ar) * maleScale * gaussian(uAx, sCorona, 0.022);
        // Subtle anatomical Frenulum of Prepuce bridging the ventral coronal sulcus (0.11 cm fold, never a sharp beak!)
        const onVentralFrenulum =
          Math.exp(-Math.pow(cosT / 0.08, 2.0)) *
          smoothstep(-0.75, -1.0, sinT) *
          gaussian(uAx, sSulcus + 0.015, 0.036);
        const frenulumBridge = 0.11 * maleScale * onVentralFrenulum;

        // Authentic convex acorn dome taper across glans penis (uAx: sCorona -> 1.0)
        let glansTaper = 1.0;
        if (uAx > sCorona) {
          const ug = clamp((uAx - sCorona) / (1.0 - sCorona), 0.0, 1.0);
          glansTaper = Math.pow(Math.max(0.0, Math.cos(ug * PI * 0.5)), 0.68) * (1.0 - 0.10 * ug);
        }

        // Taper radial perturbations smoothly to 0 toward distal glans tip so the apex is a clean smooth dome!
        const apexCleanFade = smoothstep(0.985, 0.84, uAx);
        const radialDeltaM = (cavernosaLobe * maleScale + dorsalVein + spongiosumBulge + penileRaphe + sulcusDip + coronaFlare + frenulumBridge) * apexCleanFade;
        const xLocalM = (rxM * glansTaper + radialDeltaM) * cosT;
        const yLocalM = (ryM * glansTaper * (uAx > sCorona ? 0.91 : 1.0) + radialDeltaM) * sinT;

        // Subtle proximal corona overhang (-0.08 cm) + crisp vertical slit External Urethral Meatus near ventral apex!
        const coronaOverhangShift = -0.085 * maleScale * gaussian(uAx, sCorona, 0.018) * (1.0 - 0.6 * onVentralFrenulum);
        // Evaluate slit meatus against normalized angular coordinates near apex so slit stays narrow (~1.6 mm) & realistic!
        const slitX = cosT / 0.065;
        const slitY = (uAx - 0.978 + 0.012 * (sinT + 1.0)) / 0.018;
        const rMeatus = Math.hypot(slitX, slitY);
        const onDistalVentralApex = smoothstep(-0.35, 0.25, -sinT) * smoothstep(0.92, 0.965, uAx);
        const meatusSlitDepth = -0.18 * maleScale * Math.exp(-0.5 * rMeatus * rMeatus) * onDistalVentralApex;
        const meatusLips = 0.022 * maleScale * gaussian(Math.abs(slitX), 1.15, 0.40) * smoothstep(1.3, 0.1, Math.abs(slitY)) * onDistalVentralApex;

        /* --- Female (46,XX) Petite Rounded Glans Clitoridis --- */
        const clitTaper = uAx > 0.55 ? Math.pow(Math.max(0.0, Math.cos(((uAx - 0.55) / 0.45) * PI * 0.5)), 0.72) : 1.0;
        const xLocalF = femRadBase * clitTaper * cosT;
        const yLocalF = femRadBase * 0.92 * clitTaper * sinT;

        /* --- Week 7 Embryo Genital Tubercle Profile --- */
        const embTaper = uAx > 0.52 ? Math.pow(Math.max(0.0, Math.cos(((uAx - 0.52) / 0.48) * PI * 0.5)), 0.70) : 1.0;
        const embVentralGroove = -0.10 * Math.exp(-Math.pow(cosT / 0.25, 2.0)) * smoothstep(-0.3, -1.0, sinT) * smoothstep(0.90, 0.2, uAx);
        const xLocalE = (embRadBase * (1.0 + 0.35 * rootFillet) * embTaper + embVentralGroove) * cosT;
        const yLocalE = (embRadBase * 0.95 * (1.0 + 0.35 * rootFillet) * embTaper + embVentralGroove) * sinT;

        const xLoc = startCap * (embryoWeight * xLocalE + effectiveFemale * xLocalF + effectiveMale * (xLocalM + Math.sign(cosT) * meatusLips));
        const yLoc = startCap * (embryoWeight * yLocalE + effectiveFemale * yLocalF + effectiveMale * yLocalM);
        const tangShift = effectiveMale * (obliqueTangShift + coronaOverhangShift + meatusSlitDepth);

        const px = center[0] + right[0] * xLoc + dorsal[0] * yLoc + tang[0] * tangShift;
        const py = center[1] + right[1] * xLoc + dorsal[1] * yLoc + tang[1] * tangShift;
        const pz = center[2] + right[2] * xLoc + dorsal[2] * yLoc + tang[2] * tangShift;

        positions[p3] = px;
        positions[p3 + 1] = py;
        positions[p3 + 2] = pz;

        /* --- Material, Primordium & Part Classification --- */
        let col = PALETTE.genitalSkin.slice();
        let rough = 0.52;
        let prim = PRIMORDIA.GENITAL_TUBERCLE;
        let vasc = 0.32;
        let ao = clamp(1.0 - rootFillet * 0.14, 0.1, 1.0);
        let pId = PART_IDS.PENILE_SHAFT;

        if (embryoWeight >= 0.5) {
          col = PALETTE.embryoSkin.slice();
          pId = PART_IDS.PRIMORDIAL_TUBERCLE;
          if (embVentralGroove < -0.04) {
            prim = PRIMORDIA.UROGENITAL_SINUS;
            mixColor(col, PALETTE.embryoGroove, 0.75, col);
            ao = 0.38;
          }
          rough = 0.48;
          vasc = 0.45;
        } else if (sx < 0.5) {
          // Glans clitoridis: glistening mucosal rose, high vascularity on arousal
          col = uAx > 0.42 ? PALETTE.glansClitoris.slice() : PALETTE.labiaMinora.slice();
          pId = PART_IDS.GLANS_CLITORIDIS;
          prim = PRIMORDIA.GENITAL_TUBERCLE;
          rough = uAx > 0.42 ? 0.16 : 0.34;
          vasc = uAx > 0.42 ? 0.95 : 0.68;
        } else {
          // Smooth skin pigment blend from prepubic mons skin at root (uAx < 0.18) -> genital shaft skin -> rose-plum glans
          const shaftCol = [0, 0, 0];
          mixColor(PALETTE.monsSkin, PALETTE.genitalSkin, smoothstep(0.04, 0.18, uAx), shaftCol);
          const isGlans = smoothstep(sSulcus, sCorona - 0.005, uAx);
          mixColor(shaftCol, PALETTE.glansPenis, isGlans, col);

          if (dorsalVein > 0.015) {
            mixColor(col, PALETTE.dorsalVeinTint, clamp(dorsalVein * 6.5, 0, 0.62), col);
          }

          // Ventral shaft skin & raphe derive from Urogenital Folds!
          const isVentralFold = smoothstep(-0.48, -0.92, sinT) * smoothstep(0.90, 0.10, uAx);
          if (isVentralFold > 0.45) {
            prim = PRIMORDIA.UROGENITAL_FOLDS;
          }

          if (rMeatus < 1.15 && onDistalVentralApex > 0.45) {
            prim = PRIMORDIA.UROGENITAL_SINUS;
            pId = PART_IDS.MALE_MEATUS;
            mixColor(col, PALETTE.deepIntroitus, Math.exp(-0.4 * rMeatus * rMeatus) * 0.88, col);
            rough = 0.12;
            vasc = 0.96;
            ao = lerp(0.55, 0.08, Math.exp(-0.5 * rMeatus * rMeatus));
          } else if (onVentralFrenulum > 0.35 || (penileRaphe > 0.018 && uAx < sSulcus)) {
            prim = PRIMORDIA.UROGENITAL_FOLDS;
            pId = PART_IDS.PREPUTIAL_FRENULUM;
            mixColor(col, onVentralFrenulum > 0.35 ? PALETTE.vestibuleMucosa : PALETTE.raphePigment, 0.68, col);
            rough = onVentralFrenulum > 0.35 ? 0.22 : 0.50;
            vasc = onVentralFrenulum > 0.35 ? 0.85 : 0.38;
          } else if (Math.abs(uAx - sCorona) < 0.048) {
            pId = PART_IDS.CORONA_GLANDIS;
            mixColor(col, PALETTE.coronaRim, 0.55, col);
            rough = 0.30;
            vasc = 0.86;
            if (sulcusDip < -0.04) {
              ao = Math.min(ao, lerp(1.0, 0.36, -sulcusDip / (0.20 * maleScale)));
            }
          } else if (uAx > sCorona) {
            pId = PART_IDS.GLANS_PENIS;
            rough = lerp(0.34, 0.22, ar);
            vasc = 0.84;
          } else {
            pId = PART_IDS.PENILE_SHAFT;
            rough = lerp(0.55, 0.42, ar);
            vasc = 0.44;
          }
        }

        colorRough[p4] = col[0];
        colorRough[p4 + 1] = col[1];
        colorRough[p4 + 2] = col[2];
        colorRough[p4 + 3] = rough;

        tissueMeta[p4] = prim;
        tissueMeta[p4 + 1] = vasc;
        tissueMeta[p4 + 2] = ao;
        tissueMeta[p4 + 3] = 0.0;

        partIds[vIdx] = pId;
      }
    }

    mesh.bounds = computeNormalsAndBounds(positions, indices, normals, cols, rows);

    /* --- Sculpt Internal Bulb of Penis, Corpus Spongiosum & Tubular Spongy Urethra (46,XY) --- */
    this.urethraMesh.visible = sx > 0.45 && s > 0.25;
    if (this.urethraMesh.visible) {
      // Runs deep inside perineal membrane (-0.85 Z) -> curving cleanly inside penile root & ventral shaft!
      const bulbStart = [0, -1.65, -0.85];
      const bulbTurn = [0, 0.25, 0.25];
      const uPts = [
        bulbStart,
        bulbTurn,
        v3Add(frames.positions[Math.floor(rows * 0.14)], v3Scale(frames.dorsals[Math.floor(rows * 0.14)], -0.45 * maleScale)),
        v3Add(frames.positions[Math.floor(rows * 0.48)], v3Scale(frames.dorsals[Math.floor(rows * 0.48)], -0.42 * maleScale)),
        v3Add(frames.positions[Math.floor(rows * 0.82)], v3Scale(frames.dorsals[Math.floor(rows * 0.82)], -0.18 * maleScale)),
        v3Add(frames.positions[rows - 3], v3Scale(frames.dorsals[rows - 3], -0.06 * maleScale)),
      ];
      this._sculptTubeMesh(this.urethraMesh, uPts, (t) => {
        const bulb = 0.34 * gaussian(t, 0.08, 0.09);
        const navicular = 0.07 * gaussian(t, 0.90, 0.06);
        return (0.21 + bulb + navicular) * maleScale * (1.0 + 0.16 * ar);
      }, {
        color: PALETTE.corpusSpongiosum,
        roughness: 0.28,
        primordium: PRIMORDIA.UROGENITAL_SINUS,
        vascularity: 0.82,
        partId: PART_IDS.SPONGY_URETHRA,
      });
    }

    return {
      frames,
      maleScale,
      tipPos: frames.positions[rows - 1],
      coronaPos: v3Add(
        frames.positions[Math.floor(rows * 0.73)],
        v3Scale(frames.dorsals[Math.floor(rows * 0.73)], effectiveMale > 0.5 ? maleRyBase * 1.08 : femRadBase)
      ),
      shaftMidPos: v3Add(
        frames.positions[Math.floor(rows * 0.42)],
        v3Scale(frames.dorsals[Math.floor(rows * 0.42)], effectiveMale > 0.5 ? maleRyBase : femRadBase)
      ),
      frenulumPos: v3Add(
        frames.positions[Math.floor(rows * 0.78)],
        v3Scale(frames.dorsals[Math.floor(rows * 0.78)], -(effectiveMale > 0.5 ? maleRyBase : femRadBase))
      ),
    };
  }

  _sculptInternalGonads(s, sx, ar, gonads) {
    const showMaleGonads = sx > 0.45 || s < 0.22;
    this.testisLeftMesh.visible = showMaleGonads;
    this.testisRightMesh.visible = showMaleGonads;
    this.epidLeftMesh.visible = showMaleGonads;
    this.epidRightMesh.visible = showMaleGonads;
    this.cordLeftMesh.visible = showMaleGonads;
    this.cordRightMesh.visible = showMaleGonads;
    this.vasLeftMesh.visible = showMaleGonads && s > 0.18;
    this.vasRightMesh.visible = showMaleGonads && s > 0.18;
    this.septumMesh.visible = sx > 0.45 && s > 0.42;

    if (!showMaleGonads) return;

    // Sculpt Separated Full-Volume Right (-X) and Left (+X, lower) Ovoid Testes
    // Authentic tilt: superior pole tilted slightly anteriorly (~17 deg) and laterally (~11 deg)
    this._sculptTestisEllipsoid(this.testisRightMesh, gonads.centerR, gonads.rightRadii, -1, PART_IDS.TESTIS_RIGHT);
    this._sculptTestisEllipsoid(this.testisLeftMesh, gonads.centerL, gonads.leftRadii, +1, PART_IDS.TESTIS_LEFT);

    // Sculpt Proportional C-Curved Coiled Epididymis (Caput on superior-posterior pole -> Corpus posterolaterally -> Cauda inferiorly)
    this._sculptEpididymis(this.epidRightMesh, gonads.centerR, gonads.rightRadii, -1);
    this._sculptEpididymis(this.epidLeftMesh, gonads.centerL, gonads.leftRadii, +1);

    // Sculpt Ascending Spermatic Cords (Pampiniform Plexus + Cremasteric Fibers + Distinct Vas Deferens) into Inguinal Rings!
    this._sculptSpermaticCord(this.cordRightMesh, this.vasRightMesh, gonads.centerR, gonads.rightRadii, gonads.inguinalRingR, -1, ar);
    this._sculptSpermaticCord(this.cordLeftMesh, this.vasLeftMesh, gonads.centerL, gonads.leftRadii, gonads.inguinalRingL, +1, ar);

    // Sculpt Median Scrotal Septum (Septum Scroti) cleanly dividing Right and Left hemiscrotal cavities
    if (this.septumMesh.visible) {
      this._sculptMedianSeptum(gonads);
    }
  }

  _evalTiltedTestisPoint(center, radii, sideSign, lx, ly, lz) {
    // Tilt superior pole (+ly) anteriorly (+Z by 0.28 rad ~ 16 deg) and laterally (sideSign * +X by 0.19 rad ~ 11 deg)
    const sx = lx * radii[0];
    const sy = ly * radii[1];
    const sz = lz * radii[2];

    const pitch = -0.28; // +Y tilts toward +Z
    const roll = -0.19 * sideSign; // +Y tilts toward sideSign * +X

    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const y1 = sy * cp - sz * sp;
    const z1 = sy * sp + sz * cp;

    const cr = Math.cos(roll), sr = Math.sin(roll);
    const x2 = sx * cr - y1 * sr;
    const y2 = sx * sr + y1 * cr;

    return [center[0] + x2, center[1] + y2, center[2] + z1];
  }

  _sculptTestisEllipsoid(mesh, center, radii, sideSign, partId) {
    const { cols, rows, positions, normals, colorRough, tissueMeta, partIds, indices } = mesh;
    for (let r = 0; r < rows; r++) {
      // Smooth pole parameterization
      const phi = (r / (rows - 1)) * PI;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi); // +1 superior pole, -1 inferior pole

      for (let c = 0; c < cols; c++) {
        const theta = (c / (cols - 1)) * TAU;
        const lx = sinP * Math.cos(theta);
        const ly = cosP;
        const lz = sinP * Math.sin(theta);

        const pt = this._evalTiltedTestisPoint(center, radii, sideSign, lx, ly, lz);
        const vIdx = r * cols + c;
        const p3 = vIdx * 3;
        const p4 = vIdx * 4;

        positions[p3] = pt[0];
        positions[p3 + 1] = pt[1];
        positions[p3 + 2] = pt[2];

        colorRough[p4] = PALETTE.tunicaAlbuginea[0];
        colorRough[p4 + 1] = PALETTE.tunicaAlbuginea[1];
        colorRough[p4 + 2] = PALETTE.tunicaAlbuginea[2];
        colorRough[p4 + 3] = 0.25;

        // Subtle cavity shading on posterolateral mediastinum/sinus of epididymis
        const epidShadow = smoothstep(0.1, -0.8, lz) * smoothstep(-0.1, 0.8, lx * sideSign);
        tissueMeta[p4] = PRIMORDIA.GONADAL_SYSTEM;
        tissueMeta[p4 + 1] = 0.28;
        tissueMeta[p4 + 2] = lerp(0.98, 0.58, epidShadow);
        tissueMeta[p4 + 3] = 0.0;

        partIds[vIdx] = partId;
      }
    }
    mesh.bounds = computeNormalsAndBounds(positions, indices, normals, cols, rows);
  }

  _sculptEpididymis(mesh, center, radii, sideSign) {
    // C-curved spine hugging superior pole (Caput) -> posterolateral border (Corpus) -> inferior pole (Cauda)
    const spinePts = [
      this._evalTiltedTestisPoint(center, radii, sideSign, 0.12 * sideSign, 1.05, 0.22),  // Anterior caput tip
      this._evalTiltedTestisPoint(center, radii, sideSign, 0.38 * sideSign, 1.06, -0.35), // Globular Caput crest
      this._evalTiltedTestisPoint(center, radii, sideSign, 0.62 * sideSign, 0.58, -0.88), // Upper Corpus
      this._evalTiltedTestisPoint(center, radii, sideSign, 0.66 * sideSign, -0.05, -0.96),// Mid Corpus
      this._evalTiltedTestisPoint(center, radii, sideSign, 0.52 * sideSign, -0.68, -0.85),// Lower Corpus
      this._evalTiltedTestisPoint(center, radii, sideSign, 0.22 * sideSign, -1.04, -0.52),// Cauda curving to Vas
    ];

    const scale = radii[1] / 2.40;
    this._sculptTubeMesh(
      mesh,
      spinePts,
      (t, theta) => {
        // Expanded globular Caput (t < 0.28), comma-tapered Corpus, firm Cauda + lobular undulations
        const caput = 0.28 * gaussian(t, 0.14, 0.13);
        const cauda = 0.07 * gaussian(t, 0.90, 0.10);
        const lobule = 0.025 * Math.sin(t * 34.0) + 0.015 * Math.cos(theta * 3.0 + t * 18.0);
        // Slightly flattened against the testis surface
        const flat = 1.0 - 0.16 * Math.pow(Math.cos(theta), 2);
        return (0.24 + caput + cauda + lobule) * scale * flat;
      },
      {
        color: PALETTE.epididymis,
        roughness: 0.34,
        primordium: PRIMORDIA.GONADAL_SYSTEM,
        vascularity: 0.42,
        partId: PART_IDS.EPIDIDYMIS,
      }
    );
  }

  _sculptSpermaticCord(cordMesh, vasMesh, center, radii, inguinalRing, sideSign, ar) {
    const scale = clamp(radii[1] / 2.40, 0.45, 1.05);
    const supPost = this._evalTiltedTestisPoint(center, radii, sideSign, 0.15 * sideSign, 0.85, -0.52);
    const caudaStart = this._evalTiltedTestisPoint(center, radii, sideSign, 0.12 * sideSign, -0.92, -0.58);

    // Ascending spermatic cord disappearing smoothly into superficial inguinal ring + deep canal continuation
    const deepRing = [inguinalRing[0] * 1.18, inguinalRing[1] + 1.35, inguinalRing[2] - 0.85];
    const midCord1 = [
      lerp(supPost[0], inguinalRing[0], 0.36),
      lerp(supPost[1], inguinalRing[1], 0.34),
      lerp(supPost[2], inguinalRing[2], 0.38) + 0.12,
    ];
    const midCord2 = [
      lerp(supPost[0], inguinalRing[0], 0.74),
      lerp(supPost[1], inguinalRing[1], 0.72),
      lerp(supPost[2], inguinalRing[2], 0.75) + 0.16,
    ];

    const cordPts = [supPost, midCord1, midCord2, inguinalRing, deepRing];

    // Pampiniform venous plexus + cremasteric muscle fascicles (tortuous braided surface relief! Left plexus slightly fuller!)
    const leftPlexusBoost = sideSign > 0 ? 1.12 : 1.0;
    const { cols, rows, positions, normals, colorRough, tissueMeta, partIds, indices } = cordMesh;
    const frames = buildSplineFrames(cordPts, rows, [1, 0, 0]);
    const colTmp = [0, 0, 0];

    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);
      const cen = frames.positions[r];
      const rt = frames.rights[r];
      const up = frames.dorsals[r];
      const taper = smoothstep(1.0, 0.82, t) * 0.35 + 0.65;

      for (let c = 0; c < cols; c++) {
        const theta = (c / (cols - 1)) * TAU;
        // Braided 4-strand tortuous pampiniform venous plexus + spiraling cremasteric muscle loops!
        const helix = Math.sin(theta * 4.0 + t * 22.0 * sideSign);
        const veinRidge = Math.max(0, helix);
        const cremasterSpiral = Math.max(0, Math.cos(theta * 3.0 - t * 14.0));
        const rad = (0.31 * leftPlexusBoost + 0.065 * veinRidge + 0.032 * cremasterSpiral * (1.0 + 0.35 * ar)) * scale * taper;

        const vIdx = r * cols + c;
        const p3 = vIdx * 3;
        const p4 = vIdx * 4;

        positions[p3] = cen[0] + (rt[0] * Math.cos(theta) + up[0] * Math.sin(theta)) * rad;
        positions[p3 + 1] = cen[1] + (rt[1] * Math.cos(theta) + up[1] * Math.sin(theta)) * rad;
        positions[p3 + 2] = cen[2] + (rt[2] * Math.cos(theta) + up[2] * Math.sin(theta)) * rad;

        // Color differentiates venous-blue pampiniform strands from rose cremasteric muscle fibers!
        mixColor(PALETTE.cremasterMuscle, PALETTE.pampiniformBlue, smoothstep(0.15, 0.85, veinRidge), colTmp);
        colorRough[p4] = colTmp[0];
        colorRough[p4 + 1] = colTmp[1];
        colorRough[p4 + 2] = colTmp[2];
        colorRough[p4 + 3] = lerp(0.38, 0.22, veinRidge);

        tissueMeta[p4] = PRIMORDIA.GONADAL_SYSTEM;
        tissueMeta[p4 + 1] = 0.45;
        tissueMeta[p4 + 2] = lerp(0.58, 0.96, 0.5 + 0.5 * helix);
        tissueMeta[p4 + 3] = 0.0;

        partIds[vIdx] = PART_IDS.SPERMATIC_CORD;
      }
    }
    cordMesh.bounds = computeNormalsAndBounds(positions, indices, normals, cols, rows);

    // Distinct firm ivory-cream Ductus (Vas) Deferens ascending posteromedially from Cauda Epididymidis!
    if (vasMesh.visible) {
      const vasPts = [
        caudaStart,
        this._evalTiltedTestisPoint(center, radii, sideSign, -0.08 * sideSign, 0.05, -0.88),
        [supPost[0] - 0.18 * sideSign, supPost[1] + 0.15, supPost[2] - 0.16],
        [midCord1[0] - 0.16 * sideSign, midCord1[1], midCord1[2] - 0.18],
        [inguinalRing[0] - 0.12 * sideSign, inguinalRing[1], inguinalRing[2] - 0.12],
        deepRing,
      ];
      this._sculptTubeMesh(vasMesh, vasPts, () => 0.115 * scale, {
        color: PALETTE.vasDeferens,
        roughness: 0.28,
        primordium: PRIMORDIA.GONADAL_SYSTEM,
        vascularity: 0.18,
        partId: PART_IDS.SPERMATIC_CORD,
      });
    }
  }

  _sculptMedianSeptum(gonads) {
    const mesh = this.septumMesh;
    const { cols, rows, positions, normals, colorRough, tissueMeta, partIds, indices } = mesh;
    // Strictly bounded inside the scrotal chamber between the paired testes (NEVER poking above the scrotal neck!)
    const topY = Math.max(gonads.centerR[1] + gonads.rightRadii[1] * 0.68, gonads.centerL[1] + gonads.leftRadii[1] * 0.68);
    const botY = Math.min(gonads.centerR[1] - gonads.rightRadii[1] * 0.92, gonads.centerL[1] - gonads.leftRadii[1] * 0.92);
    const frontZ = 0.5 * (gonads.centerR[2] + gonads.centerL[2]) + 0.82 * gonads.rightRadii[2];
    const backZ = 0.5 * (gonads.centerR[2] + gonads.centerL[2]) - 0.82 * gonads.rightRadii[2];

    for (let r = 0; r < rows; r++) {
      const v = r / (rows - 1); // 0 inferior .. 1 superior
      const y = lerp(botY, topY, v);
      // Rounded elliptical sagittal profile fitting cleanly inside the scrotal sac
      const yMid = 0.5 * (topY + botY);
      const yHalf = Math.max(0.5, 0.5 * (topY - botY));
      const ny = clamp((y - yMid) / yHalf, -1, 1);
      const chord = Math.sqrt(Math.max(0.04, 1.0 - ny * ny * 0.86));

      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1); // 0 posterior .. 1 anterior
        const zMid = 0.5 * (frontZ + backZ);
        const zHalf = 0.5 * (frontZ - backZ) * chord;
        const z = lerp(zMid - zHalf, zMid + zHalf, u);
        // Gentle anatomical leftward inferior curve matching lower left testis
        const x = -0.05 * (1.0 - v);

        const vIdx = r * cols + c;
        const p3 = vIdx * 3;
        const p4 = vIdx * 4;

        positions[p3] = x;
        positions[p3 + 1] = y;
        positions[p3 + 2] = z;

        colorRough[p4] = PALETTE.dartosSeptum[0];
        colorRough[p4 + 1] = PALETTE.dartosSeptum[1];
        colorRough[p4 + 2] = PALETTE.dartosSeptum[2];
        colorRough[p4 + 3] = 0.42;

        tissueMeta[p4] = PRIMORDIA.LABIOSCROTAL;
        tissueMeta[p4 + 1] = 0.45;
        tissueMeta[p4 + 2] = 0.72;
        tissueMeta[p4 + 3] = 0.0;

        partIds[vIdx] = PART_IDS.SCROTAL_SEPTUM;
      }
    }
    mesh.bounds = computeNormalsAndBounds(positions, indices, normals);
  }

  _sculptTubeMesh(mesh, controlPts, radiusFn, mat) {
    const { cols, rows, positions, normals, colorRough, tissueMeta, partIds, indices } = mesh;
    const frames = buildSplineFrames(controlPts, rows, [1, 0, 0]);

    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);
      const cen = frames.positions[r];
      const rt = frames.rights[r];
      const up = frames.dorsals[r];
      // Cap ends smoothly
      const endCap = smoothstep(0.0, 0.035, t) * smoothstep(1.0, 0.965, t);

      for (let c = 0; c < cols; c++) {
        const theta = (c / (cols - 1)) * TAU;
        const rad = radiusFn(t, theta) * (0.22 + 0.78 * endCap);
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        const vIdx = r * cols + c;
        const p3 = vIdx * 3;
        const p4 = vIdx * 4;

        positions[p3] = cen[0] + (rt[0] * cosT + up[0] * sinT) * rad;
        positions[p3 + 1] = cen[1] + (rt[1] * cosT + up[1] * sinT) * rad;
        positions[p3 + 2] = cen[2] + (rt[2] * cosT + up[2] * sinT) * rad;

        colorRough[p4] = mat.color[0];
        colorRough[p4 + 1] = mat.color[1];
        colorRough[p4 + 2] = mat.color[2];
        colorRough[p4 + 3] = mat.roughness;

        tissueMeta[p4] = mat.primordium;
        tissueMeta[p4 + 1] = mat.vascularity;
        tissueMeta[p4 + 2] = 0.85;
        tissueMeta[p4 + 3] = 0.0;

        partIds[vIdx] = mat.partId;
      }
    }
    mesh.bounds = computeNormalsAndBounds(positions, indices, normals, cols, rows);
  }

  _buildLandmarks({ s, sx, ar, effectiveMale, effectiveFemale, embryoWeight, gonads, phallusInfo }) {
    const lms = [];
    const femScale = lerp(0.68, 1.0, smoothstep(0.76, 1.0, s));

    // Shared landmarks
    lms.push({
      partId: PART_IDS.MONS_PUBIS,
      side: 'left',
      priority: 2,
      visible: true,
      position: [-0.8, 3.3, 1.85],
    });
    lms.push({
      partId: PART_IDS.ANAL_VERGE,
      side: 'right',
      priority: 2,
      visible: s > 0.25,
      position: [0.15, -8.15, -1.65],
    });

    if (embryoWeight >= 0.5) {
      lms.push(
        { partId: PART_IDS.PRIMORDIAL_TUBERCLE, side: 'left', priority: 1, visible: true, position: phallusInfo.tipPos },
        { partId: PART_IDS.PRIMORDIAL_UG_FOLDS, side: 'right', priority: 1, visible: true, position: [0.44, -1.4, 0.95] },
        { partId: PART_IDS.PRIMORDIAL_LS_SWELLINGS, side: 'left', priority: 1, visible: true, position: [-1.32, -1.6, 0.98] },
        { partId: PART_IDS.PRIMORDIAL_UG_GROOVE, side: 'right', priority: 1, visible: true, position: [0.0, -1.85, 0.22] },
        { partId: PART_IDS.TESTIS_LEFT, side: 'right', priority: 2, visible: true, position: gonads.centerL }
      );
    } else if (sx >= 0.5) {
      lms.push(
        { partId: PART_IDS.PENILE_SHAFT, side: 'left', priority: 1, visible: true, position: phallusInfo.shaftMidPos },
        { partId: PART_IDS.CORONA_GLANDIS, side: 'left', priority: 1, visible: true, position: phallusInfo.coronaPos },
        { partId: PART_IDS.GLANS_PENIS, side: 'right', priority: 1, visible: true, position: phallusInfo.tipPos },
        { partId: PART_IDS.MALE_MEATUS, side: 'right', priority: 2, visible: true, position: [phallusInfo.tipPos[0], phallusInfo.tipPos[1] - 0.14, phallusInfo.tipPos[2]] },
        { partId: PART_IDS.PREPUTIAL_FRENULUM, side: 'left', priority: 2, visible: ar > 0.25, position: phallusInfo.frenulumPos },
        {
          partId: PART_IDS.SCROTUM,
          side: 'left',
          priority: 1,
          visible: true,
          position: [gonads.centerR[0] - gonads.rightRadii[0] * 0.72, gonads.centerR[1] - 0.3, gonads.centerR[2] + gonads.rightRadii[2] * 0.85],
        },
        {
          partId: PART_IDS.SCROTAL_RAPHE,
          side: 'right',
          priority: 2,
          visible: true,
          position: [0.0, gonads.centerR[1] - 0.6, gonads.centerR[2] + gonads.rightRadii[2] * 0.78],
        },
        // Internal Male Structures (shown prominently when scrotal opacity < 0.88 or cutaway active, plus selectable!)
        {
          partId: PART_IDS.TESTIS_LEFT,
          side: 'right',
          priority: 1,
          visible: true,
          internalOnly: true,
          position: [gonads.centerL[0] + 0.25, gonads.centerL[1], gonads.centerL[2] + gonads.leftRadii[2] * 0.85],
        },
        {
          partId: PART_IDS.TESTIS_RIGHT,
          side: 'left',
          priority: 1,
          visible: true,
          internalOnly: true,
          position: [gonads.centerR[0] - 0.25, gonads.centerR[1], gonads.centerR[2] + gonads.rightRadii[2] * 0.85],
        },
        {
          partId: PART_IDS.EPIDIDYMIS,
          side: 'right',
          priority: 1,
          visible: true,
          internalOnly: true,
          position: [gonads.centerL[0] + gonads.leftRadii[0] * 0.65, gonads.centerL[1] + gonads.leftRadii[1] * 0.88, gonads.centerL[2] - 0.25],
        },
        {
          partId: PART_IDS.SPERMATIC_CORD,
          side: 'left',
          priority: 1,
          visible: true,
          internalOnly: true,
          position: [lerp(gonads.centerR[0], gonads.inguinalRingR[0], 0.55), lerp(gonads.centerR[1] + gonads.rightRadii[1], gonads.inguinalRingR[1], 0.45), 0.55],
        },
        {
          partId: PART_IDS.SCROTAL_SEPTUM,
          side: 'right',
          priority: 2,
          visible: s > 0.5,
          internalOnly: true,
          position: [0.0, 0.5 * (gonads.centerR[1] + gonads.centerL[1]), gonads.centerR[2] + 0.4],
        },
        {
          partId: PART_IDS.SPONGY_URETHRA,
          side: 'left',
          priority: 2,
          visible: true,
          internalOnly: true,
          position: [0.0, -0.95, 0.55],
        }
      );
    } else {
      const minX = lerp(0.36, 0.78, ar) * femScale;
      const majX = lerp(1.18, 1.38, ar) * femScale;
      lms.push(
        { partId: PART_IDS.CLITORAL_HOOD, side: 'left', priority: 1, visible: true, position: [-0.06, 0.82 + 0.14 * ar, 1.58] },
        { partId: PART_IDS.GLANS_CLITORIDIS, side: 'right', priority: 1, visible: true, position: phallusInfo.tipPos },
        { partId: PART_IDS.LABIA_MAJORA, side: 'left', priority: 1, visible: true, position: [-majX, -1.35, 1.72] },
        { partId: PART_IDS.LABIA_MINORA, side: 'right', priority: 1, visible: true, position: [minX, -1.55, 1.25] },
        { partId: PART_IDS.VULVAR_VESTIBULE, side: 'left', priority: 1, visible: true, position: [0.0, -0.82, 0.56] },
        { partId: PART_IDS.VAGINAL_INTROITUS, side: 'right', priority: 1, visible: true, position: [0.16, -2.48, 0.15] },
        { partId: PART_IDS.PERINEAL_BODY, side: 'left', priority: 2, visible: true, position: [-0.1, -5.5, -0.15] }
      );
    }

    this.landmarks = lms;
  }
}
