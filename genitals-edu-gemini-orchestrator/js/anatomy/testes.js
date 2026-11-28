/**
 * Separated Male Testicles (Left & Right), Epididymides (Caput, Corpus, Cauda) & Spermatic Cords
 * Modeled directly from Netter's Atlas of Human Anatomy (Plate 366: Testis, Epididymis, and Ductus Deferens).
 *
 * Key Anatomical Details:
 *  - Completely separated Left and Right testicular assemblies nested strictly inside the scrotal cavity
 *  - Authentic human ovoid proportions (mediolaterally compressed ~1 : 1.48 : 1.17)
 *  - Natural left-lower asymmetry matching the longer left spermatic cord
 *  - Distinct comma-shaped C-curved Epididymis hugging the superior pole (caput) & posterolateral border (corpus/cauda)
 *  - Ascending Spermatic Cord (ductus deferens + pampiniform venous plexus + cremasteric fascia) curving smoothly
 *    up into the bilateral superficial inguinal rings
 *  - Dynamic embryological descent during 46,XY differentiation & cremasteric elevation + engorgement during arousal
 */
import {
  clamp, lerp, smoothstep, gaussian,
  cubicBezier3, cubicBezierTangent3, buildAnatomicalFrame, computeSmoothNormals
} from '../core/math.js';

// Base adult testis semi-axes (scene units; 1 unit ≈ 3.5 cm => ~2.5 x 4.0 x 3.0 cm)
export const TESTIS_RADII = { rx: 0.22, ry: 0.33, rz: 0.26 };

const TS_U = 36;
const TS_V = 44;
const EP_S = 38;
const EP_T = 18;
const CD_S = 34;
const CD_T = 16;

/**
 * Build a smooth, laterally compressed ovoid testis geometry (tunica albuginea)
 */
function buildTestisGeometry(THREE) {
  const vCount = (TS_U + 1) * (TS_V + 1);
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const indices = new Uint32Array(TS_U * TS_V * 6);

  let ptr = 0;
  for (let iu = 0; iu <= TS_U; iu++) {
    const v = iu / TS_U;
    const lat = lerp(0.004, Math.PI - 0.004, v);
    const sinL = Math.sin(lat);
    const cosL = Math.cos(lat); // +1 = superior pole, -1 = inferior pole
    // Subtle organic egg taper: superior pole slightly fuller than inferior pole
    const poleTaper = 1.0 + 0.06 * cosL;

    for (let iv = 0; iv <= TS_V; iv++) {
      const u = iv / TS_V;
      const phi = u * Math.PI * 2;
      const vi = iu * (TS_V + 1) + iv;

      // Subtle posterolateral hilum flattening where the mediastinum testis & epididymis attach
      const hilumFlat = 1.0 - 0.05 * smoothstep(0.3, 0.95, -Math.sin(phi)) * sinL;

      positions[vi * 3]     = Math.cos(phi) * sinL * TESTIS_RADII.rx * poleTaper * hilumFlat;
      positions[vi * 3 + 1] = cosL * TESTIS_RADII.ry;
      positions[vi * 3 + 2] = Math.sin(phi) * sinL * TESTIS_RADII.rz * poleTaper * hilumFlat;

      uvs[vi * 2] = u;
      uvs[vi * 2 + 1] = v;

      if (iu < TS_U && iv < TS_V) {
        const a = vi;
        const b = vi + 1;
        const c = vi + (TS_V + 1);
        const d = c + 1;
        // Outward CCW winding: (a->b = +phi) x (a->c = +lat) = OUTWARD
        indices[ptr++] = a; indices[ptr++] = b; indices[ptr++] = d;
        indices[ptr++] = a; indices[ptr++] = d; indices[ptr++] = c;
      }
    }
  }

  computeSmoothNormals(positions, indices, normals);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * Build a sculpted comma-shaped Epididymis (Caput -> Corpus -> Cauda) in local testis coordinates.
 * side = -1 (anatomical right testis, posterolateral = -X, -Z), side = +1 (anatomical left testis, posterolateral = +X, -Z)
 */
function buildEpididymisGeometry(THREE, side) {
  const p0 = [side * 0.02,  TESTIS_RADII.ry * 1.04,  0.04];  // Caput (head) sitting atop superior pole
  const p1 = [side * 0.20,  TESTIS_RADII.ry * 0.96, -0.20];  // Upper curve onto posterolateral border
  const p2 = [side * 0.22, -TESTIS_RADII.ry * 0.45, -0.26];  // Slender corpus descending posterolaterally
  const p3 = [side * 0.08, -TESTIS_RADII.ry * 0.96, -0.10];  // Cauda curving at inferior pole toward ductus deferens

  const vCount = (EP_S + 1) * (EP_T + 1);
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const indices = new Uint32Array(EP_S * EP_T * 6);

  let ptr = 0;
  for (let is = 0; is <= EP_S; is++) {
    const s = is / EP_S;
    const c = cubicBezier3(p0, p1, p2, p3, s);
    const T = cubicBezierTangent3(p0, p1, p2, p3, s);
    const f = buildAnatomicalFrame(T, [side, 0, 0]);

    // Bulbous Caput (head) -> tapered Corpus -> subtly curled Cauda, smoothly rounded caps at s=0 and s=1
    const cap0 = smoothstep(0.0, 0.08, s);
    const cap1 = smoothstep(1.0, 0.91, s);
    const capEnv = Math.pow(cap0 * cap1, 0.45);
    const rProfile = (0.095 * gaussian(s, 0.14, 0.22) + 0.048 * (1 - 0.18 * s) + 0.016 * gaussian(s, 0.88, 0.12)) * capEnv;

    for (let it = 0; it <= EP_T; it++) {
      const th = (it / EP_T) * Math.PI * 2;
      const ca = Math.cos(th);
      const sa = Math.sin(th);
      // Slight lobulated coiled surface texture along epididymis
      const lobule = 1.0 + 0.08 * Math.sin(s * Math.PI * 14 + th * 2);
      const r = Math.max(0.002, rProfile * lobule);

      const vi = is * (EP_T + 1) + it;
      positions[vi * 3]     = c[0] + (f.R[0] * ca + f.D[0] * sa) * r;
      positions[vi * 3 + 1] = c[1] + (f.R[1] * ca + f.D[1] * sa) * r * 1.15;
      positions[vi * 3 + 2] = c[2] + (f.R[2] * ca + f.D[2] * sa) * r;

      uvs[vi * 2] = it / EP_T;
      uvs[vi * 2 + 1] = s;

      if (is < EP_S && it < EP_T) {
        const a = vi;
        const b = vi + 1;
        const cI = vi + (EP_T + 1);
        const d = cI + 1;
        // Outward CCW winding: (a->b = +theta) x (a->cI = +T) = OUTWARD
        indices[ptr++] = a; indices[ptr++] = b; indices[ptr++] = d;
        indices[ptr++] = a; indices[ptr++] = d; indices[ptr++] = cI;
      }
    }
  }

  computeSmoothNormals(positions, indices, normals);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * Build a dynamic Spermatic Cord BufferGeometry updated per-frame as the testis descends or ascends!
 */
function createDynamicCordMesh(THREE, matAtlas) {
  const vCount = (CD_S + 1) * (CD_T + 1);
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  for (let i = 2; i < normals.length; i += 3) normals[i] = 1;
  const uvs = new Float32Array(vCount * 2);
  const indices = new Uint32Array(CD_S * CD_T * 6);

  let ptr = 0;
  for (let is = 0; is <= CD_S; is++) {
    for (let it = 0; it <= CD_T; it++) {
      const vi = is * (CD_T + 1) + it;
      uvs[vi * 2] = it / CD_T;
      uvs[vi * 2 + 1] = is / CD_S;
      if (is < CD_S && it < CD_T) {
        const a = vi;
        const b = vi + 1;
        const c = vi + (CD_T + 1);
        const d = c + 1;
        // Outward CCW winding: (a->b = +theta) x (a->c = +T) = OUTWARD
        indices[ptr++] = a; indices[ptr++] = b; indices[ptr++] = d;
        indices[ptr++] = a; indices[ptr++] = d; indices[ptr++] = c;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mesh = new THREE.Mesh(geo, matAtlas);
  mesh.userData.tissue = 'testes';
  mesh.renderOrder = 9;

  function updateCord(side, testisCenter, scale, maturity) {
    // Starts at posterior-superior hilum of testis, ascends inside scrotal neck and tucks flush into the superficial inguinal ring
    const p0 = [
      testisCenter[0] + side * 0.04 * scale,
      testisCenter[1] + TESTIS_RADII.ry * 0.58 * scale,
      testisCenter[2] - 0.14 * scale
    ];
    const p1 = [
      testisCenter[0] + side * 0.05 * scale,
      lerp(p0[1], -0.08, 0.48),
      lerp(p0[2], -0.06, 0.55)
    ];
    const p2 = [
      side * lerp(0.32, 0.44, maturity),
      lerp(p0[1], 0.24, 0.78),
      -0.22
    ];
    const p3 = [
      side * lerp(0.46, 0.62, maturity),
      lerp(0.36, 0.58, maturity),
      -0.56
    ];

    const baseR = (0.085 + 0.025 * maturity) * clamp(scale, 0.4, 1.15);

    for (let is = 0; is <= CD_S; is++) {
      const s = is / CD_S;
      const c = cubicBezier3(p0, p1, p2, p3, s);
      const T = cubicBezierTangent3(p0, p1, p2, p3, s);
      const f = buildAnatomicalFrame(T, [side, 0, 0]);

      // Gentle vascular twist (pampiniform venous plexus contour) tapering slightly into inguinal ring
      const taper = lerp(1.08, 0.82, s) * (0.92 + 0.08 * Math.sin(s * Math.PI));

      for (let it = 0; it <= CD_T; it++) {
        const th = (it / CD_T) * Math.PI * 2;
        const twist = Math.sin(th * 3 + s * 10.0) * 0.09;
        const r = baseR * taper * (1 + twist);
        const ca = Math.cos(th);
        const sa = Math.sin(th);

        const vi = is * (CD_T + 1) + it;
        positions[vi * 3]     = c[0] + (f.R[0] * ca + f.D[0] * sa) * r;
        positions[vi * 3 + 1] = c[1] + (f.R[1] * ca + f.D[1] * sa) * r;
        positions[vi * 3 + 2] = c[2] + (f.R[2] * ca + f.D[2] * sa) * r;
      }
    }

    computeSmoothNormals(positions, indices, normals);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
  }

  return { mesh, updateCord };
}

/**
 * Create the complete separated Bilateral Testicular System:
 *   - Left Testicle + Left Epididymis + Left Spermatic Cord
 *   - Right Testicle + Right Epididymis + Right Spermatic Cord
 */
export function createTestesSystem(THREE, mats) {
  const rootGroup = new THREE.Group();

  const testisGeo = buildTestisGeometry(THREE);

  // === Right Testicle Assembly (viewer's left, X < 0, naturally slightly higher) ===
  const rightGroup = new THREE.Group();
  const rightTestisMesh = new THREE.Mesh(testisGeo, mats.testisAtlas);
  rightTestisMesh.userData = { tissue: 'testes', side: 'right', part: 'testis' };
  rightTestisMesh.renderOrder = 10;

  const rightEpididymisMesh = new THREE.Mesh(buildEpididymisGeometry(THREE, -1), mats.epididymisAtlas);
  rightEpididymisMesh.userData = { tissue: 'testes', side: 'right', part: 'epididymis' };
  rightEpididymisMesh.renderOrder = 10;

  rightGroup.add(rightTestisMesh, rightEpididymisMesh);
  const rightCord = createDynamicCordMesh(THREE, mats.cordAtlas);
  rightCord.mesh.userData = { tissue: 'testes', side: 'right', part: 'cord' };

  // === Left Testicle Assembly (viewer's right, X > 0, naturally hangs slightly lower) ===
  const leftGroup = new THREE.Group();
  const leftTestisMesh = new THREE.Mesh(testisGeo, mats.testisAtlas);
  leftTestisMesh.userData = { tissue: 'testes', side: 'left', part: 'testis' };
  leftTestisMesh.renderOrder = 10;

  const leftEpididymisMesh = new THREE.Mesh(buildEpididymisGeometry(THREE, 1), mats.epididymisAtlas);
  leftEpididymisMesh.userData = { tissue: 'testes', side: 'left', part: 'epididymis' };
  leftEpididymisMesh.renderOrder = 10;

  leftGroup.add(leftTestisMesh, leftEpididymisMesh);
  const leftCord = createDynamicCordMesh(THREE, mats.cordAtlas);
  leftCord.mesh.userData = { tissue: 'testes', side: 'left', part: 'cord' };

  rootGroup.add(rightGroup, leftGroup, rightCord.mesh, leftCord.mesh);

  const labelAnchor = [0.42, -1.08, 0.42];
  const stateReadout = {
    visible: false,
    rightCenter: [-0.41, -0.96, 0.34],
    leftCenter: [0.41, -1.10, 0.36],
    scale: 1.0
  };

  function update(prof) {
    const td = prof.testes;
    const vis = smoothstep(0.18, 0.52, td.visible);
    rootGroup.visible = vis > 0.02;
    stateReadout.visible = rootGroup.visible;

    if (!rootGroup.visible) return;

    // Embryological inguinal descent interpolation when entering male pathway
    const desc = clamp(td.descent, 0, 1);
    const rPos = [
      lerp(-0.46, td.rightPos[0], desc),
      lerp(0.45, td.rightPos[1], desc),
      lerp(-0.12, td.rightPos[2], desc)
    ];
    const lPos = [
      lerp(0.46, td.leftPos[0], desc),
      lerp(0.42, td.leftPos[1], desc),
      lerp(-0.12, td.leftPos[2], desc)
    ];

    const sc = td.scale * (0.25 + 0.75 * vis);

    rightGroup.position.set(rPos[0], rPos[1], rPos[2]);
    rightGroup.rotation.set(td.tiltX, 0.10, td.tiltZ);
    rightGroup.scale.set(sc, sc, sc);

    leftGroup.position.set(lPos[0], lPos[1], lPos[2]);
    leftGroup.rotation.set(td.tiltX + 0.04, -0.10, -td.tiltZ);
    leftGroup.scale.set(sc, sc, sc);

    rightCord.updateCord(-1, rPos, sc, prof.maturity);
    leftCord.updateCord(1, lPos, sc, prof.maturity);

    stateReadout.rightCenter = rPos;
    stateReadout.leftCenter = lPos;
    stateReadout.scale = sc;

    labelAnchor[0] = lPos[0];
    labelAnchor[1] = lPos[1];
    labelAnchor[2] = lPos[2] + TESTIS_RADII.rz * sc * 0.8;
  }

  return {
    rootGroup,
    leftGroup,
    rightGroup,
    leftTestisMesh,
    rightTestisMesh,
    leftEpididymisMesh,
    rightEpididymisMesh,
    leftCordMesh: leftCord.mesh,
    rightCordMesh: rightCord.mesh,
    update,
    labelAnchor,
    stateReadout
  };
}
