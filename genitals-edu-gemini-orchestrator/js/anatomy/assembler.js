/**
 * Master Anatomical Rig Assembler
 * Instantiates and coordinates all Netter-grade procedural meshes, raycast pickables,
 * dynamic organ bounding box (auto-framing), and 3D anatomical label anchors.
 */
import { sampleAnatomy } from '../core/profiles.js';
import { initMaterials, MAT, EXTRA_MATS } from '../core/materials.js';
import { createPelvisMesh } from './pelvis.js';
import { createPhallusSystem, evalPhallusFrame } from './phallus.js';
import { createFoldsSystem } from './folds.js';
import { createVestibuleSystem } from './vestibule.js';
import { createScrotumSystem } from './scrotum.js';
import { createTestesSystem } from './testes.js';

export const pickables = [];
export const meshContext = {
  pelvis: null,
  phallus: null,
  folds: null,
  vestibule: null,
  scrotum: null,
  testes: null,
  meshTissue: [],
  extraStyleMeshes: [],
  organMeshes: []
};

export function initMeshes(scene, THREE = window.THREE) {
  initMaterials(THREE);

  const pelvis = createPelvisMesh(THREE, {
    pelvisAtlas: EXTRA_MATS.pelvisAtlas,
    pelvisClay: EXTRA_MATS.pelvisClay
  });

  const phallus = createPhallusSystem(THREE, MAT.atlas.genitalTubercle, MAT.clay.genitalTubercle);
  const folds = createFoldsSystem(THREE, MAT.atlas.urogenitalFolds, MAT.clay.urogenitalFolds);
  const vestibule = createVestibuleSystem(
    THREE,
    MAT.atlas.urogenitalSinus,
    MAT.clay.urogenitalSinus,
    EXTRA_MATS.urethraLumen
  );
  const scrotum = createScrotumSystem(
    THREE,
    MAT.atlas.labioscrotalSwellings,
    EXTRA_MATS.labiaMajoraAtlas,
    MAT.clay.labioscrotalSwellings,
    EXTRA_MATS.septum
  );
  const testes = createTestesSystem(THREE, {
    testisAtlas: MAT.atlas.testes,
    epididymisAtlas: EXTRA_MATS.epididymisAtlas,
    cordAtlas: EXTRA_MATS.cordAtlas
  });

  meshContext.pelvis = pelvis;
  meshContext.phallus = phallus;
  meshContext.folds = folds;
  meshContext.vestibule = vestibule;
  meshContext.scrotum = scrotum;
  meshContext.testes = testes;

  // Register primary tissue meshes for Atlas/Clay switching
  meshContext.meshTissue = [
    [phallus.mesh, 'genitalTubercle'],
    [phallus.hoodMesh, 'genitalTubercle'],
    [folds.leftMesh, 'urogenitalFolds'],
    [folds.rightMesh, 'urogenitalFolds'],
    [vestibule.vestibuleMesh, 'urogenitalSinus'],
    [scrotum.scrotumMesh, 'labioscrotalSwellings'],
    [testes.leftTestisMesh, 'testes'],
    [testes.rightTestisMesh, 'testes']
  ];

  // Secondary meshes with dedicated Atlas textures (smooth labia majora skin, epididymis, spermatic cord)
  meshContext.extraStyleMeshes = [
    { mesh: scrotum.leftLabMesh, atlas: EXTRA_MATS.labiaMajoraAtlas, clay: MAT.clay.labioscrotalSwellings, tissue: 'labioscrotalSwellings' },
    { mesh: scrotum.rightLabMesh, atlas: EXTRA_MATS.labiaMajoraAtlas, clay: MAT.clay.labioscrotalSwellings, tissue: 'labioscrotalSwellings' },
    { mesh: testes.leftEpididymisMesh, atlas: EXTRA_MATS.epididymisAtlas, clay: EXTRA_MATS.epididymisClay, tissue: 'testes' },
    { mesh: testes.rightEpididymisMesh, atlas: EXTRA_MATS.epididymisAtlas, clay: EXTRA_MATS.epididymisClay, tissue: 'testes' },
    { mesh: testes.leftCordMesh, atlas: EXTRA_MATS.cordAtlas, clay: EXTRA_MATS.cordClay, tissue: 'testes' },
    { mesh: testes.rightCordMesh, atlas: EXTRA_MATS.cordAtlas, clay: EXTRA_MATS.cordClay, tissue: 'testes' }
  ];

  // Organ meshes used to compute tight auto-framing bounding box
  meshContext.organMeshes = [
    phallus.mesh,
    phallus.hoodMesh,
    folds.leftMesh,
    folds.rightMesh,
    vestibule.vestibuleMesh,
    scrotum.leftLabMesh,
    scrotum.rightLabMesh,
    scrotum.scrotumMesh,
    testes.leftTestisMesh,
    testes.rightTestisMesh
  ];

  // Interactive hover/click raycasting targets
  pickables.length = 0;
  pickables.push(
    phallus.mesh,
    phallus.hoodMesh,
    folds.leftMesh,
    folds.rightMesh,
    vestibule.vestibuleMesh,
    scrotum.leftLabMesh,
    scrotum.rightLabMesh,
    scrotum.scrotumMesh,
    testes.leftTestisMesh,
    testes.rightTestisMesh,
    testes.leftEpididymisMesh,
    testes.rightEpididymisMesh,
    testes.leftCordMesh,
    testes.rightCordMesh
  );

  scene.add(
    pelvis.mesh,
    vestibule.vestibuleMesh,
    vestibule.urethraMesh,
    scrotum.leftLabMesh,
    scrotum.rightLabMesh,
    scrotum.scrotumMesh,
    scrotum.septumMesh,
    folds.leftMesh,
    folds.rightMesh,
    phallus.mesh,
    phallus.hoodMesh,
    testes.rootGroup
  );

  return meshContext;
}

export function updateMorph(t, appState) {
  const prof = sampleAnatomy(t, appState.advMode, appState.arousal);
  appState.derived = prof;

  if (meshContext.pelvis) meshContext.pelvis.update(prof, appState.style);
  if (meshContext.phallus) meshContext.phallus.update(prof);
  if (meshContext.folds) meshContext.folds.update(prof);
  if (meshContext.vestibule) meshContext.vestibule.update(prof);
  if (meshContext.scrotum) meshContext.scrotum.update(prof);
  if (meshContext.testes) meshContext.testes.update(prof);

  return prof;
}

/**
 * Compute world bounding box of visible genital structures (excluding the wide pelvic backdrop)
 */
export function getOrganBounds(THREE = window.THREE) {
  const box = new THREE.Box3();
  const tmp = new THREE.Box3();
  for (const m of meshContext.organMeshes) {
    if (!m || !m.visible) continue;
    m.geometry.computeBoundingBox();
    tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
    if (!tmp.isEmpty()) box.union(tmp);
  }
  return box;
}

/**
 * Return exact 3D anchor positions for bilateral anatomical callouts
 */
export function getLabelAnchors(prof) {
  const phFrame = evalPhallusFrame(0.88, prof.phallus);
  const tubPos = [
    phFrame.pos[0],
    phFrame.pos[1] + phFrame.D[1] * prof.phallus.midRy * 0.7,
    phFrame.pos[2] + phFrame.D[2] * prof.phallus.midRy * 0.7
  ];

  return {
    genitalTubercle: tubPos,
    urogenitalFolds: meshContext.folds ? [...meshContext.folds.labelAnchor] : [0.2, 0, 0.3],
    labioscrotalSwellings: meshContext.scrotum ? [...meshContext.scrotum.labelAnchor] : [0.7, -0.7, 0.5],
    urogenitalSinus: meshContext.vestibule ? [...meshContext.vestibule.labelAnchor] : [0, -0.3, 0.05],
    testes: meshContext.testes ? [...meshContext.testes.labelAnchor] : [0.42, -1.08, 0.42]
  };
}
