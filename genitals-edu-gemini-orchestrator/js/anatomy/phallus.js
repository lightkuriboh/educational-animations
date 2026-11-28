/**
 * Sculpted Genital Tubercle -> Clitoris (+ Clitoral Prepuce Hood) / Male Penis
 *
 * Key Netter-Atlas Anatomical Features:
 *  - Natural curved centerline: flaccid resting drape over anterior scrotum -> rigid upward erect curve
 *  - True trefoil anatomical shaft cross-section (paired dorsal corpora cavernosa + ventral corpus spongiosum)
 *  - Oblique overhanging Corona Glandis (higher/proximal dorsally, dipping to ventral V-shaped frenular notch)
 *  - Distinct Retroglandular / Coronal Sulcus (collum glandis) & subtle retracted preputial collar
 *  - Sculpted Frenulum of Prepuce bridging ventral glans across coronal notch into ventral raphe
 *  - Vertical slit External Urethral Meatus positioned slightly ventral to the conical glans apex
 *  - Subtle dorsal superficial vein relief & smooth vertex-color transition from cutaneous shaft to rosy-plum glans
 *  - Dedicated anatomically arching Clitoral Prepuce (Hood) mesh in female pathway that cleanly collapses in male
 */
import {
  clamp, lerp, smoothstep, smootherstep, gaussian, srgbToLinear,
  cubicBezier3, cubicBezierTangent3, buildAnatomicalFrame, computeSmoothNormals
} from '../core/math.js';

const NS = 76; // Longitudinal resolution along shaft & glans
const NT = 56; // Circumferential resolution

/**
 * Compute cubic Bezier control points of the phallic centerline from root to glans apex
 */
export function getPhallusCurve(ph) {
  const [rx, ry, rz] = ph.root;
  const L = ph.length;
  const a0 = ph.pitchStart;
  const a1 = ph.pitchEnd;
  const aMid = lerp(a0, a1, 0.48);

  const p0 = [rx, ry, rz];
  const p1 = [
    rx,
    ry + Math.sin(a0) * L * 0.36,
    rz + Math.cos(a0) * L * 0.36
  ];
  const p2 = [
    rx,
    p1[1] + Math.sin(aMid) * L * 0.34,
    p1[2] + Math.cos(aMid) * L * 0.34
  ];
  const p3 = [
    rx,
    p2[1] + Math.sin(a1) * L * 0.30,
    p2[2] + Math.cos(a1) * L * 0.30
  ];
  return { p0, p1, p2, p3 };
}

/**
 * Evaluate centerline position and orthonormal anatomical frame { pos, T, R, D } at parameter s ∈ [0, 1]
 *   D = anatomical dorsal (+Y/+Z upward)
 *   R = anatomical left (+X)
 *   T = distal along shaft
 */
export function evalPhallusFrame(s, ph) {
  const { p0, p1, p2, p3 } = getPhallusCurve(ph);
  const pos = cubicBezier3(p0, p1, p2, p3, s);
  const T = cubicBezierTangent3(p0, p1, p2, p3, s);
  const frame = buildAnatomicalFrame(T, [1, 0, 0]);
  return { pos, ...frame };
}

/**
 * Evaluate local radial cross-section { dx, dy, isGlans, coronaMask, meatusMask, veinMask, rapheMask }
 * Angle theta ∈ [0, 2π):
 *   theta = 0       -> +R (left lateral)
 *   theta = +π/2    -> +D (dorsal aspect)
 *   theta = π       -> -R (right lateral)
 *   theta = 3π/2    -> -D (ventral aspect — corpus spongiosum & raphe)
 */
export function evalPhallusCrossSection(s, theta, ph, sexMale) {
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta); // +1 = dorsal, -1 = ventral

  // Base shaft taper from pubic root (slightly broader crura integration) -> mid-shaft -> coronal neck
  const rootFlare = 1.0 + 0.14 * Math.exp(-s * 7.5);
  let rx = lerp(ph.baseRx, ph.midRx, smoothstep(0.0, 0.65, s)) * rootFlare;
  let ry = lerp(ph.baseRy, ph.midRy, smoothstep(0.0, 0.65, s)) * rootFlare;

  // Oblique anatomical Corona Glandis boundary:
  // Dorsal (sinT = +1) sits more proximal; Ventral (sinT = -1) dips distally into the V-shaped frenular notch!
  const ventralV = Math.pow(Math.max(0, -sinT), 2.2);
  const sCorona = clamp(ph.glansStart - ph.coronaOblique * 0.55 * sinT + ph.coronaOblique * 0.45 * ventralV, 0.35, 0.90);

  const glansU = clamp((s - sCorona) / Math.max(0.05, 1.0 - sCorona), 0, 1);
  const isGlans = smoothstep(sCorona - 0.035, sCorona + 0.02, s);

  // 1. Retroglandular / Coronal Sulcus (collum glandis — smooth concavity immediately behind corona)
  const sulcus = gaussian(s, sCorona - 0.045, 0.040) * (1.0 - 0.45 * ventralV);
  const sulcusFactor = 1.0 - ph.sulcusDepth * sulcus;

  // Subtle retracted preputial collar roll just behind the coronal sulcus
  const collar = gaussian(s, sCorona - 0.115, 0.048) * ph.prepuceCollar * 0.055;

  // 2. Overhanging Corona Glandis ridge + natural ogive helmet dome of the glans
  // Ventral frenular notch suppresses the corona flare right at the ventral midline (sinT ≈ -1)
  const frenNotchSuppress = 1.0 - 0.62 * Math.pow(Math.max(0, -sinT), 6.0) * sexMale;
  const coronaPeak = gaussian(glansU, 0.13, 0.13) * (ph.glansFlare - 1.0) * frenNotchSuppress;

  // Smooth anatomical dome profile (slightly fuller dorsally, tapered softly to rounded apex — never pointy!)
  const domeBase = glansU > 0 ? Math.pow(Math.max(0, 1.0 - Math.pow(glansU, 2.08)), 0.48) : 1.0;
  // Slightly wider laterally & slightly taller dorsally on the glans
  const glansAsymY = 1.0 + 0.07 * sinT * isGlans;

  let radScale = sulcusFactor + collar;
  if (glansU > 0) {
    radScale = (radScale * (1 - isGlans) + domeBase * isGlans) * (1.0 + coronaPeak);
  }

  // 3. Trefoil anatomical shaft cross-section (paired dorsal corpora cavernosa + ventral corpus spongiosum)
  const shaftMask = smoothstep(0.04, 0.18, s) * (1.0 - isGlans);
  // Twin dorsolateral rounded lobes (corpora cavernosa) at theta ≈ π/2 ± 0.72
  const cavLobes = Math.cos(2 * (theta - Math.PI * 0.5)) * (-0.5) + 0.5; // peaks at ±lateral/dorsolateral
  const dorsalMidGroove = gaussian(cosT, 0, 0.22) * smoothstep(0.4, 0.95, sinT);
  const cavernosaMod = 1.0 + ph.trefoil * shaftMask * (0.065 * cavLobes * smoothstep(-0.3, 0.6, sinT) - 0.032 * dorsalMidGroove);

  // Ventral corpus spongiosum ridge along midline (sinT ≈ -1)
  const ventralMid = gaussian(cosT, 0, 0.34) * smoothstep(0.3, 0.95, -sinT);
  const spongiosumMod = ph.spongiosumRidge * shaftMask * ventralMid * 0.16;

  // Primordial open ventral urethral groove (Week 7 only)
  const grooveIndent = ph.ventralGroove * smoothstep(0.08, 0.85, s) * gaussian(cosT, 0, 0.26) * smoothstep(0.4, 0.95, -sinT);

  // 4. Frenulum of Prepuce (delicate ventral midline fold crossing coronal notch)
  const frenMask =
    ph.frenulumHeight *
    gaussian(s, sCorona + 0.015, 0.065) *
    gaussian(cosT, 0, 0.11) *
    smoothstep(0.65, 0.98, -sinT);

  // 5. Dorsal Superficial Vein contour (subtle organic sinuous line along dorsal shaft)
  const veinCenter = 0.08 * Math.sin(s * 11.0 + 0.5);
  const veinMask =
    ph.veinRelief *
    shaftMask *
    gaussian(cosT - veinCenter, 0, 0.075) *
    smoothstep(0.65, 0.98, sinT);

  // 6. Ventral Penile Raphe subtle ridge along shaft midline
  const rapheMask =
    sexMale *
    shaftMask *
    gaussian(cosT, 0, 0.055) *
    smoothstep(0.75, 0.99, -sinT);

  // 7. External Urethral Meatus (vertical slit slightly ventral to exact apex)
  const meatusS = gaussian(glansU, 0.91, 0.09);
  const meatusSide = gaussian(cosT, 0, 0.085);
  const meatusVentral = smoothstep(-0.15, 0.72, -sinT) * smoothstep(0.98, 0.35, -sinT);
  const meatusMask = clamp(meatusS * meatusSide * meatusVentral * (ph.meatusDepth > 0.01 ? 1 : 0), 0, 1);

  const rxFinal = Math.max(0.002, rx * radScale * cavernosaMod);
  const ryFinal = Math.max(0.002, ry * radScale * glansAsymY * cavernosaMod);

  let localR = cosT * rxFinal;
  let localD = sinT * ryFinal;

  // Add subtle anatomical surface reliefs along local radial normal
  const radialBoost =
    spongiosumMod * ry -
    grooveIndent * ry * 0.45 +
    frenMask * ry * 0.14 +
    veinMask * ry * 0.032 +
    rapheMask * ry * 0.016 -
    meatusMask * ph.meatusDepth * ry * 0.48;

  localR += cosT * radialBoost;
  localD += sinT * radialBoost;

  // Smoothly cap the distal apex pole (s = 1)
  const poleCollapse = smoothstep(0.982, 1.0, s);
  localR *= (1 - poleCollapse);
  localD *= (1 - poleCollapse);

  return {
    localR,
    localD,
    isGlans,
    coronaMask: clamp(coronaPeak * 5.0, 0, 1),
    sulcus,
    meatusMask,
    veinMask,
    rapheMask,
    frenMask
  };
}

/**
 * Evaluate world point on the phallus surface at (s, theta) — shared by folds.js & vestibule.js
 */
export function evalPhallusSurfacePoint(s, theta, ph, sexMale) {
  const f = evalPhallusFrame(s, ph);
  const cs = evalPhallusCrossSection(s, theta, ph, sexMale);
  return [
    f.pos[0] + f.R[0] * cs.localR + f.D[0] * cs.localD,
    f.pos[1] + f.R[1] * cs.localR + f.D[1] * cs.localD,
    f.pos[2] + f.R[2] * cs.localR + f.D[2] * cs.localD
  ];
}

/**
 * Create the main Phallus / Clitoris mesh AND the dedicated Clitoral Prepuce (Hood) cowl mesh
 */
export function createPhallusSystem(THREE, matAtlas, matClay) {
  // === 1. Primary Phallus / Genital Tubercle Mesh ===
  const vCount = (NS + 1) * (NT + 1);
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const colors = new Float32Array(vCount * 3);
  const indices = new Uint32Array(NS * NT * 6);

  let ptr = 0;
  for (let is = 0; is <= NS; is++) {
    const s = is / NS;
    for (let it = 0; it <= NT; it++) {
      const u = it / NT;
      const vi = is * (NT + 1) + it;
      uvs[vi * 2] = u;
      uvs[vi * 2 + 1] = s * 2.0;

      if (is < NS && it < NT) {
        const a = vi;
        const b = vi + 1;
        const c = vi + (NT + 1);
        const d = c + 1;
        // Outward CCW winding: (a->b = +theta) x (a->c = +T) = OUTWARD radial normal
        indices[ptr++] = a; indices[ptr++] = b; indices[ptr++] = d;
        indices[ptr++] = a; indices[ptr++] = d; indices[ptr++] = c;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mesh = new THREE.Mesh(geo, matAtlas);
  mesh.userData.tissue = 'genitalTubercle';
  mesh.renderOrder = 6;

  // === 2. Dedicated Clitoral Prepuce (Hood) Arching Cowl Mesh ===
  const HU = 28; // Longitudinal (cranial root -> overhanging distal hood margin)
  const HV = 36; // Transverse arch wrapping around dorsal & lateral glans clitoridis
  const hCount = (HU + 1) * (HV + 1);
  const hPos = new Float32Array(hCount * 3);
  const hNorm = new Float32Array(hCount * 3);
  const hUV = new Float32Array(hCount * 2);
  const hCol = new Float32Array(hCount * 3);
  const hIdx = new Uint32Array(HU * HV * 6);

  let hPtr = 0;
  for (let iu = 0; iu <= HU; iu++) {
    for (let iv = 0; iv <= HV; iv++) {
      const vi = iu * (HV + 1) + iv;
      hUV[vi * 2] = iv / HV;
      hUV[vi * 2 + 1] = iu / HU;
      if (iu < HU && iv < HV) {
        const a = vi;
        const b = vi + 1;
        const c = vi + (HV + 1);
        const d = c + 1;
        // Outward CCW winding over dorsal/anterior glans clitoridis
        hIdx[hPtr++] = a; hIdx[hPtr++] = b; hIdx[hPtr++] = d;
        hIdx[hPtr++] = a; hIdx[hPtr++] = d; hIdx[hPtr++] = c;
      }
    }
  }

  const hoodGeo = new THREE.BufferGeometry();
  hoodGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
  hoodGeo.setAttribute('normal', new THREE.BufferAttribute(hNorm, 3));
  hoodGeo.setAttribute('uv', new THREE.BufferAttribute(hUV, 2));
  hoodGeo.setAttribute('color', new THREE.BufferAttribute(hCol, 3));
  hoodGeo.setIndex(new THREE.BufferAttribute(hIdx, 1));

  const hoodMesh = new THREE.Mesh(hoodGeo, matAtlas);
  hoodMesh.userData.tissue = 'genitalTubercle';
  hoodMesh.renderOrder = 7;

  function update(prof) {
    const ph = prof.phallus;
    const sexMale = prof.sexMale;
    const ar = prof.arousal || 0;

    // 1. Update main Phallus / Clitoris vertices & anatomical vertex coloring
    for (let is = 0; is <= NS; is++) {
      // Cluster slightly more rings around corona & glans for crisp sculptural fidelity
      const linS = is / NS;
      const s = linS;
      const f = evalPhallusFrame(s, ph);

      for (let it = 0; it <= NT; it++) {
        const theta = (it / NT) * Math.PI * 2;
        const cs = evalPhallusCrossSection(s, theta, ph, sexMale);
        const vi = is * (NT + 1) + it;

        // Slight inward root flare at s=0 so base seats cleanly inside pelvic tissue
        const px = f.pos[0] + f.R[0] * cs.localR + f.D[0] * cs.localD;
        const py = f.pos[1] + f.R[1] * cs.localR + f.D[1] * cs.localD;
        const pz = f.pos[2] + f.R[2] * cs.localR + f.D[2] * cs.localD;

        positions[vi * 3] = px;
        positions[vi * 3 + 1] = py;
        positions[vi * 3 + 2] = pz;

        // Netter anatomical vertex shading:
        // Shaft = warm natural cutaneous tone; Glans = moist rosy-plum mucosal tone;
        // Arousal deepens vascular engorgement on glans & corona!
        const shaftR = 0.89, shaftG = 0.70, shaftB = 0.61;
        const glansR = lerp(0.84, 0.76, ar * 0.65);
        const glansG = lerp(0.51, 0.34, ar * 0.65);
        const glansB = lerp(0.52, 0.42, ar * 0.65);

        // Female clitoral glans is bright vascular rose-pink
        const femBlend = prof.sexFemale * smoothstep(0.35, 0.65, s);
        const glansMix = clamp(Math.max(cs.isGlans, femBlend), 0, 1);

        let r = lerp(shaftR, glansR, glansMix);
        let g = lerp(shaftG, glansG, glansMix);
        let b = lerp(shaftB, glansB, glansMix);

        // Subtle purple-rose corona rim highlight + slightly shadowed coronal sulcus
        r -= cs.sulcus * 0.08 + cs.coronaMask * 0.04;
        g -= cs.sulcus * 0.10 + cs.coronaMask * 0.09;
        b -= cs.sulcus * 0.07 - cs.coronaMask * 0.02;

        // Subtle bluish-warm superficial dorsal vein tint
        r -= cs.veinMask * 0.07;
        g -= cs.veinMask * 0.03;
        b += cs.veinMask * 0.05;

        // Slightly deeper warm-brown pigmentation on ventral penile raphe
        r -= cs.rapheMask * 0.09;
        g -= cs.rapheMask * 0.12;
        b -= cs.rapheMask * 0.11;

        // Darkened interior recess for external urethral meatus
        if (cs.meatusMask > 0.01) {
          r = lerp(r, 0.32, cs.meatusMask * 0.85);
          g = lerp(g, 0.10, cs.meatusMask * 0.85);
          b = lerp(b, 0.14, cs.meatusMask * 0.85);
        }

        // Gentle ambient occlusion at pubic root seam (convert perceptual sRGB -> Linear RGB)
        const rootAO = 1.0 - 0.14 * Math.exp(-s * 12.0);
        colors[vi * 3]     = srgbToLinear(clamp(r * rootAO, 0.08, 0.98));
        colors[vi * 3 + 1] = srgbToLinear(clamp(g * rootAO, 0.04, 0.96));
        colors[vi * 3 + 2] = srgbToLinear(clamp(b * rootAO, 0.04, 0.96));
      }
    }

    computeSmoothNormals(positions, indices, normals);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;

    // 2. Update Dedicated Clitoral Prepuce (Hood) Cowl
    const hoodW = clamp(ph.hoodAmount, 0, 1);
    hoodMesh.visible = hoodW > 0.02;
    if (hoodMesh.visible) {
      // Arching cutaneous-mucosal cowl seated smoothly over dorsal/lateral glans clitoridis,
      // continuous laterally with the anterior crura of the labia minora!
      const [cx, cy, cz] = ph.root;
      const retract = ph.hoodRetract * 0.09;
      const archSpan = 1.15; // radians half-width around dorsal apex

      for (let iu = 0; iu <= HU; iu++) {
        const u = iu / HU; // 0 = cranial commissure merge -> 1 = distal free hood margin over glans
        // u wraps back slightly at the lip (u > 0.82) to form a soft rounded double-thickness free margin
        const lipCurl = smoothstep(0.76, 1.0, u);
        const sHood = lerp(-0.18, 0.72 - retract, u - 0.12 * lipCurl);
        const f = evalPhallusFrame(clamp(sHood, 0, 0.92), ph);

        // Longitudinal arch profile: merges flat cranially, swells smoothly over glans, rolls under at margin
        const thickness = (0.046 * Math.sin(u * Math.PI * 0.88) + 0.022) * hoodW;
        const clearR = ph.midRx * 1.38 + thickness * 0.9 + 0.055 * (1 - u);
        const clearD = ph.midRy * 1.44 + thickness * 1.1 - 0.055 * lipCurl;

        for (let iv = 0; iv <= HV; iv++) {
          const v = (iv / HV) * 2 - 1; // -1 = right lateral crus, 0 = dorsal apex, +1 = left lateral crus
          const ang = Math.PI * 0.5 - v * archSpan * (0.85 + 0.25 * u);
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);

          // Flare laterally at the lower wings so the hood merges seamlessly into the labia minora crura
          const wingFlare = Math.pow(Math.abs(v), 2.2) * (0.09 + 0.05 * u) * hoodW;
          const localR = ca * clearR + Math.sign(v) * wingFlare;
          const localD = sa * clearD - Math.pow(Math.abs(v), 2.0) * 0.05;

          const vi = iu * (HV + 1) + iv;
          hPos[vi * 3]     = lerp(cx, f.pos[0] + f.R[0] * localR + f.D[0] * localD, hoodW);
          hPos[vi * 3 + 1] = lerp(cy + 0.14 * (1 - u), f.pos[1] + f.R[1] * localR + f.D[1] * localD, hoodW);
          hPos[vi * 3 + 2] = lerp(cz + 0.04, f.pos[2] + f.R[2] * localR + f.D[2] * localD + 0.03 * Math.sin(u * Math.PI), hoodW);

          // Smooth warm cutaneous -> rosy mucosal margin gradient (sRGB -> Linear)
          const marginTone = smoothstep(0.65, 1.0, u);
          hCol[vi * 3]     = srgbToLinear(lerp(0.86, 0.79, marginTone));
          hCol[vi * 3 + 1] = srgbToLinear(lerp(0.65, 0.46, marginTone));
          hCol[vi * 3 + 2] = srgbToLinear(lerp(0.55, 0.45, marginTone));
        }
      }

      computeSmoothNormals(hPos, hIdx, hNorm);
      hoodGeo.attributes.position.needsUpdate = true;
      hoodGeo.attributes.normal.needsUpdate = true;
      hoodGeo.attributes.color.needsUpdate = true;
    }
  }

  return { mesh, hoodMesh, update };
}
