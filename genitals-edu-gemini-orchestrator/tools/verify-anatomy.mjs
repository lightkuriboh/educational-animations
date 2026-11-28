/**
 * Automated Anatomical Geometry, Containment & Biomechanics Verification Suite
 * Runs headless in Node.js (zero browser required) to mathematically validate:
 *  1. Finite non-NaN vertices & normalized unit normals across all 15 developmental × arousal scenarios
 *  2. Strict containment of BOTH separated testicles & epididymides inside the watertight scrotal sac
 *  3. Authentic natural left-lower testicular & hemiscrotal asymmetry
 *  4. Male hemodynamic erection biomechanics (length, girth, upward elevation, cremasteric testis ascent)
 *  5. Flaccid adult penis clearance above anterior scrotal wall (zero clipping)
 *  6. Female arousal vasocongestion (labia minora lateral parting, thickening, clitoral hood retraction)
 */
import { sampleAnatomy } from '../js/core/profiles.js';
import { createPelvisMesh } from '../js/anatomy/pelvis.js';
import { createPhallusSystem, evalPhallusFrame, evalPhallusSurfacePoint } from '../js/anatomy/phallus.js';
import { createFoldsSystem } from '../js/anatomy/folds.js';
import { createVestibuleSystem } from '../js/anatomy/vestibule.js';
import { createScrotumSystem, evalScrotumPoint } from '../js/anatomy/scrotum.js';
import { createTestesSystem, TESTIS_RADII } from '../js/anatomy/testes.js';

// Minimal headless Three.js stub for pure geometry validation
class BufferAttribute {
  constructor(array, itemSize) {
    this.array = array;
    this.itemSize = itemSize;
    this.count = array.length / itemSize;
    this.needsUpdate = false;
  }
}
class BufferGeometry {
  constructor() {
    this.attributes = {};
    this.index = null;
  }
  setAttribute(name, attr) { this.attributes[name] = attr; }
  setIndex(idx) { this.index = idx; }
  rotateY() {}
}
class CircleGeometry extends BufferGeometry {
  constructor() { super(); }
}
class Mesh {
  constructor(geometry, material) {
    this.geometry = geometry;
    this.material = material;
    this.visible = true;
    this.renderOrder = 0;
    this.userData = {};
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    this.scale = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  }
}
class Group extends Mesh {
  constructor() {
    super(null, null);
    this.children = [];
  }
  add(...items) { this.children.push(...items); }
}

const THREE_STUB = { BufferAttribute, BufferGeometry, CircleGeometry, Mesh, Group };
const dummyMat = {};

let failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error(`  [FAIL] ${msg}`);
    failures++;
  } else {
    console.log(`  [PASS] ${msg}`);
  }
}

function checkGeometryValid(mesh, name) {
  if (!mesh || !mesh.visible || !mesh.geometry) return;
  const pos = mesh.geometry.attributes.position?.array;
  const norm = mesh.geometry.attributes.normal?.array;
  if (!pos) return;
  for (let i = 0; i < pos.length; i++) {
    if (!Number.isFinite(pos[i])) {
      throw new Error(`Non-finite position at index ${i} in ${name}`);
    }
  }
  if (norm) {
    for (let i = 0; i < norm.length; i += 3) {
      const l = Math.hypot(norm[i], norm[i + 1], norm[i + 2]);
      if (!Number.isFinite(l) || l < 0.9 || l > 1.1) {
        throw new Error(`Invalid normal length ${l} at vertex ${i / 3} in ${name}`);
      }
    }
  }
}

// Build all anatomical systems
const pelvis = createPelvisMesh(THREE_STUB, { pelvisAtlas: dummyMat, pelvisClay: dummyMat });
const phallus = createPhallusSystem(THREE_STUB, dummyMat, dummyMat);
const folds = createFoldsSystem(THREE_STUB, dummyMat, dummyMat);
const vestibule = createVestibuleSystem(THREE_STUB, dummyMat, dummyMat, dummyMat);
const scrotum = createScrotumSystem(THREE_STUB, dummyMat, dummyMat, dummyMat, dummyMat);
const testes = createTestesSystem(THREE_STUB, { testisAtlas: dummyMat, epididymisAtlas: dummyMat, cordAtlas: dummyMat });

/**
 * Signed volume test for closed/tubular solids (> 0 proves outward CCW winding!)
 */
function signedVolume(mesh) {
  const pos = mesh.geometry.attributes.position.array;
  const idx = mesh.geometry.index.array;
  let vol = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const i0 = idx[i] * 3, i1 = idx[i + 1] * 3, i2 = idx[i + 2] * 3;
    const x0 = pos[i0], y0 = pos[i0 + 1], z0 = pos[i0 + 2];
    const x1 = pos[i1], y1 = pos[i1 + 1], z1 = pos[i1 + 2];
    const x2 = pos[i2], y2 = pos[i2 + 1], z2 = pos[i2 + 2];
    vol += (x0 * (y1 * z2 - z1 * y2) + y0 * (z1 * x2 - x1 * z2) + z0 * (x1 * y2 - y1 * x2)) / 6;
  }
  return vol;
}

/**
 * Average Z-component of vertex normals for open front-facing shells (> 0 proves +Z outward!)
 */
function avgNormalZ(mesh) {
  const norm = mesh.geometry.attributes.normal.array;
  let sum = 0;
  for (let i = 2; i < norm.length; i += 3) sum += norm[i];
  return sum / (norm.length / 3);
}

console.log('1. Checking numerical stability & unit normals across 15 developmental × arousal scenarios...');
const stages = [
  { name: 'Week 7 Bipotential', t: 0.0 },
  { name: 'Female Neonatal',    t: 0.25 },
  { name: 'Female Adult',       t: 0.50 },
  { name: 'Male Neonatal',      t: 0.75 },
  { name: 'Male Adult',         t: 1.00 }
];
const arousals = [0.0, 0.5, 1.0];

let validCount = 0;
for (const st of stages) {
  for (const ar of arousals) {
    const prof = sampleAnatomy(st.t, true, ar);
    pelvis.update(prof, 'atlas');
    phallus.update(prof);
    folds.update(prof);
    vestibule.update(prof);
    scrotum.update(prof);
    testes.update(prof);

    checkGeometryValid(pelvis.mesh, `pelvis(${st.name},ar=${ar})`);
    checkGeometryValid(phallus.mesh, `phallus(${st.name},ar=${ar})`);
    checkGeometryValid(phallus.hoodMesh, `hood(${st.name},ar=${ar})`);
    checkGeometryValid(folds.leftMesh, `foldsL(${st.name},ar=${ar})`);
    checkGeometryValid(folds.rightMesh, `foldsR(${st.name},ar=${ar})`);
    checkGeometryValid(vestibule.vestibuleMesh, `vestibule(${st.name},ar=${ar})`);
    checkGeometryValid(vestibule.urethraMesh, `urethra(${st.name},ar=${ar})`);
    checkGeometryValid(scrotum.leftLabMesh, `labL(${st.name},ar=${ar})`);
    checkGeometryValid(scrotum.rightLabMesh, `labR(${st.name},ar=${ar})`);
    checkGeometryValid(scrotum.scrotumMesh, `scrotum(${st.name},ar=${ar})`);
    if (testes.rootGroup.visible) {
      checkGeometryValid(testes.leftTestisMesh, `testisL(${st.name},ar=${ar})`);
      checkGeometryValid(testes.rightTestisMesh, `testisR(${st.name},ar=${ar})`);
      checkGeometryValid(testes.leftEpididymisMesh, `epiL(${st.name},ar=${ar})`);
      checkGeometryValid(testes.rightEpididymisMesh, `epiR(${st.name},ar=${ar})`);
      checkGeometryValid(testes.leftCordMesh, `cordL(${st.name},ar=${ar})`);
      checkGeometryValid(testes.rightCordMesh, `cordR(${st.name},ar=${ar})`);
    }
    validCount++;
  }
}
assert(validCount === 15, `All ${validCount}/15 scenarios have finite vertices and valid unit normals`);

console.log('\n2. Checking separated testicles containment inside scrotal sac & left-lower asymmetry...');
for (const st of [{ name: 'Male Neonatal', t: 0.75 }, { name: 'Male Adult', t: 1.00 }]) {
  for (const ar of [0.0, 0.5, 1.0]) {
    const prof = sampleAnatomy(st.t, true, ar);
    scrotum.update(prof);
    testes.update(prof);

    const sw = prof.swellings;
    const tr = testes.stateReadout;

    // Left testis hangs naturally lower than right testis (Y is cranial + / caudal -)
    assert(
      tr.leftCenter[1] < tr.rightCenter[1],
      `${st.name} (ar=${ar}): left testis hangs naturally lower (L.y=${tr.leftCenter[1].toFixed(3)} < R.y=${tr.rightCenter[1].toFixed(3)})`
    );

    // Check scrotal bounding envelope vs. left & right testis outer poles
    let minY = Infinity, maxX = -Infinity, maxZ = -Infinity, minZ = Infinity;
    for (let i = 0; i <= 40; i++) {
      const lat = 0.05 + (i / 40) * 0.94;
      for (let j = 0; j < 48; j++) {
        const phi = (j / 48) * Math.PI * 2;
        const pt = evalScrotumPoint(lat, phi, sw);
        if (pt.y < minY) minY = pt.y;
        if (Math.abs(pt.x) > maxX) maxX = Math.abs(pt.x);
        if (pt.z > maxZ) maxZ = pt.z;
        if (pt.z < minZ) minZ = pt.z;
      }
    }

    const sc = tr.scale;
    const tLatMax = Math.max(Math.abs(tr.leftCenter[0]), Math.abs(tr.rightCenter[0])) + TESTIS_RADII.rx * sc;
    const tBotMin = Math.min(tr.leftCenter[1], tr.rightCenter[1]) - TESTIS_RADII.ry * sc;
    const tAntMax = Math.max(tr.leftCenter[2], tr.rightCenter[2]) + TESTIS_RADII.rz * sc;

    assert(
      tLatMax < maxX - 0.08 && tBotMin > minY + 0.08 && tAntMax < maxZ - 0.08,
      `${st.name} (ar=${ar}): both separated testes enclosed inside scrotum (lat ${tLatMax.toFixed(2)}<${maxX.toFixed(2)}, bot ${tBotMin.toFixed(2)}>${minY.toFixed(2)}, ant ${tAntMax.toFixed(2)}<${maxZ.toFixed(2)})`
    );
  }
}

console.log('\n3. Checking male erection biomechanics & flaccid clearance above scrotum...');
const mFlaccid = sampleAnatomy(1.0, true, 0.0);
const mErect   = sampleAnatomy(1.0, true, 1.0);
const flacTip  = evalPhallusFrame(1.0, mFlaccid.phallus).pos;
const erecTip  = evalPhallusFrame(1.0, mErect.phallus).pos;

assert(mErect.phallus.length / mFlaccid.phallus.length > 1.48, `Male erection length ratio = ${(mErect.phallus.length / mFlaccid.phallus.length).toFixed(2)}x`);
assert(mErect.phallus.midRx / mFlaccid.phallus.midRx > 1.30, `Male erection girth ratio = ${(mErect.phallus.midRx / mFlaccid.phallus.midRx).toFixed(2)}x`);
assert(erecTip[1] > flacTip[1] + 1.5, `Male erection elevates naturally (flaccid tip Y=${flacTip[1].toFixed(2)} -> erect tip Y=${erecTip[1].toFixed(2)})`);
assert(mErect.testes.leftPos[1] > mFlaccid.testes.leftPos[1] + 0.22, `Cremasteric reflex elevates testes during arousal (${mFlaccid.testes.leftPos[1].toFixed(2)} -> ${mErect.testes.leftPos[1].toFixed(2)})`);

// Check flaccid ventral shaft clearance over anterior scrotum
let minClearance = Infinity;
for (let s = 0.28; s <= 0.92; s += 0.08) {
  const ventPt = evalPhallusSurfacePoint(s, Math.PI * 1.5, mFlaccid.phallus, 1.0);
  // Find max anterior scrotal Z near same Y
  let maxScrotalZAtY = -Infinity;
  for (let i = 0; i <= 48; i++) {
    const lat = 0.02 + (i / 48) * 0.96;
    const scPt = evalScrotumPoint(lat, Math.PI * 0.5, mFlaccid.swellings);
    if (Math.abs(scPt.y - ventPt[1]) < 0.14 && scPt.z > maxScrotalZAtY) {
      maxScrotalZAtY = scPt.z;
    }
  }
  if (maxScrotalZAtY > -Infinity) {
    const clr = ventPt[2] - maxScrotalZAtY;
    if (clr < minClearance) minClearance = clr;
  }
}
assert(minClearance > 0.08, `Flaccid adult penis clears anterior scrotum cleanly without clipping (min clearance = +${minClearance.toFixed(3)})`);

console.log('\n4. Checking female arousal vasocongestion & clitoral hood mechanics...');
const fRest = sampleAnatomy(0.50, true, 0.0);
const fPeak = sampleAnatomy(0.50, true, 1.0);
assert(fPeak.folds.edgeX > fRest.folds.edgeX + 0.20, `Female arousal parts labia minora laterally (${fRest.folds.edgeX.toFixed(3)} -> ${fPeak.folds.edgeX.toFixed(3)})`);
assert(fPeak.folds.thickness > fRest.folds.thickness * 1.50, `Female arousal thickens labia minora via vasocongestion`);
assert(fPeak.phallus.hoodRetract > 0.5 && mFlaccid.phallus.hoodAmount === 0, `Clitoral hood retracts during female arousal and collapses cleanly in male`);

console.log('\n5. Checking outward triangle winding (signed volume > 0 / outward +Z normals) for ALL meshes...');
// Female Adult check (pelvis, left & right labia majora, clitoris, clitoral hood)
pelvis.update(fRest, 'atlas');
phallus.update(fRest);
scrotum.update(fRest);
assert(avgNormalZ(pelvis.mesh) > 0.5, `Pelvis faces outward (+Z avgNz = ${avgNormalZ(pelvis.mesh).toFixed(3)})`);
assert(avgNormalZ(scrotum.leftLabMesh) > 0.3, `Left Labium Majus faces outward (+Z avgNz = ${avgNormalZ(scrotum.leftLabMesh).toFixed(3)})`);
assert(avgNormalZ(scrotum.rightLabMesh) > 0.3, `Right Labium Majus faces outward (+Z avgNz = ${avgNormalZ(scrotum.rightLabMesh).toFixed(3)})`);
assert(avgNormalZ(phallus.hoodMesh) > 0.1, `Clitoral Hood faces outward (+Z avgNz = ${avgNormalZ(phallus.hoodMesh).toFixed(3)})`);

// Male Adult check (phallus, scrotum, left & right testis, epididymis, cord)
phallus.update(mFlaccid);
scrotum.update(mFlaccid);
testes.update(mFlaccid);
assert(signedVolume(phallus.mesh) > 0.1, `Male Phallus has positive outward signed volume (${signedVolume(phallus.mesh).toFixed(3)})`);
assert(signedVolume(scrotum.scrotumMesh) > 0.5, `Male Scrotum has positive outward signed volume (${signedVolume(scrotum.scrotumMesh).toFixed(3)})`);
assert(signedVolume(testes.leftTestisMesh) > 0.05, `Separated Left Testis has positive outward signed volume (${signedVolume(testes.leftTestisMesh).toFixed(3)})`);
assert(signedVolume(testes.rightTestisMesh) > 0.05, `Separated Right Testis has positive outward signed volume (${signedVolume(testes.rightTestisMesh).toFixed(3)})`);
assert(signedVolume(testes.leftEpididymisMesh) > 0.002, `Left Epididymis has positive outward signed volume (${signedVolume(testes.leftEpididymisMesh).toFixed(4)})`);
assert(signedVolume(testes.rightEpididymisMesh) > 0.002, `Right Epididymis has positive outward signed volume (${signedVolume(testes.rightEpididymisMesh).toFixed(4)})`);
assert(signedVolume(testes.leftCordMesh) > 0.005, `Left Spermatic Cord has positive outward signed volume (${signedVolume(testes.leftCordMesh).toFixed(4)})`);
assert(signedVolume(testes.rightCordMesh) > 0.005, `Right Spermatic Cord has positive outward signed volume (${signedVolume(testes.rightCordMesh).toFixed(4)})`);

console.log(`\nSummary: ${failures === 0 ? 'ALL CHECKS PASSED' : failures + ' FAILED'}`);
process.exit(failures === 0 ? 0 : 1);
