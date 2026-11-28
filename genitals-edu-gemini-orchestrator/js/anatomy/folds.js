/**
 * Sculpted Urogenital / Urethral Folds -> Labia Minora (Female) / Ventral Penile Raphe (Male)
 *
 * Netter Plate 356 / 362 Anatomical Accuracy:
 *  - Female: Pliant, organically undulating double-sided cutaneous-mucosal leaf folds
 *    • Anterior bifurcation: lateral lamellae sweep upward into the clitoral prepuce (hood),
 *      medial lamellae attach beneath the glans clitoridis as the clitoral frenulum.
 *    • Posterior convergence: taper smoothly across the midline into the posterior fourchette
 *      (frenulum of labia minora) framing the navicular fossa.
 *    • Resting state: nestled gently along the pudendal cleft.
 *    • Arousal state: thicken via vasocongestion, deepen to rich burgundy-rose, and part laterally.
 *  - Male: Proximal-to-distal midline zipper fusion along the ventral penile shaft forming
 *    the anatomical ventral penile raphe terminating cleanly at the frenulum of the prepuce.
 */
import { clamp, lerp, smoothstep, gaussian, srgbToLinear, computeSmoothNormals } from '../core/math.js';
import { evalPhallusSurfacePoint } from './phallus.js';

const NU = 56; // Cranial-to-caudal longitudinal segments
const NV = 20; // Closed cross-section profile around each labial leaf (medial base -> free crest -> lateral base)

/**
 * Evaluate the 3D point of a single labial fold (side = -1 right, +1 left) at (u, v)
 *   u ∈ [0, 1]: 0 = anterior/cranial apex (clitoral bifurcation), 1 = posterior fourchette
 *   v ∈ [0, 1]: closed loop around the fold thickness (0 & 1 = deep root, 0.5 = rounded free crest)
 */
function buildSingleFoldGeometry(THREE) {
  const vCount = (NU + 1) * (NV + 1);
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const colors = new Float32Array(vCount * 3);
  const indices = new Uint32Array(NU * NV * 6);

  let ptr = 0;
  for (let iu = 0; iu <= NU; iu++) {
    for (let iv = 0; iv <= NV; iv++) {
      const vi = iu * (NV + 1) + iv;
      uvs[vi * 2] = iv / NV;
      uvs[vi * 2 + 1] = iu / NU;
      if (iu < NU && iv < NV) {
        const a = vi;
        const b = vi + 1;
        const c = vi + (NV + 1);
        const d = c + 1;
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
  return { geo, positions, normals, colors, indices };
}

export function createFoldsSystem(THREE, matAtlas, matClay) {
  const leftBuf = buildSingleFoldGeometry(THREE);
  const rightBuf = buildSingleFoldGeometry(THREE);

  const leftMesh = new THREE.Mesh(leftBuf.geo, matAtlas);
  const rightMesh = new THREE.Mesh(rightBuf.geo, matAtlas);
  leftMesh.userData.tissue = 'urogenitalFolds';
  rightMesh.userData.tissue = 'urogenitalFolds';
  leftMesh.renderOrder = 8;
  rightMesh.renderOrder = 8;

  // Anchor readout for bilateral labels
  const labelAnchor = [0.22, -0.1, 0.35];

  function updateSide(buf, side, prof) {
    const fd = prof.folds;
    const ph = prof.phallus;
    const fuse = clamp(fd.fuse, 0, 1);
    const ar = prof.arousal || 0;
    const { positions, normals, colors, indices, geo } = buf;

    for (let iu = 0; iu <= NU; iu++) {
      const u = iu / NU; // 0 = anterior (cranial/distal), 1 = posterior (caudal/proximal)

      // === Female / Week 7 Unfused Labial Trajectory ===
      const yFem = lerp(fd.yTop, fd.yBot, u);

      // Longitudinal projection envelope: tapers cleanly to 0 at both cranial & caudal tips (zero blunt cutoffs!)
      const tipPinch = smoothstep(0.0, 0.09, u) * smoothstep(1.0, 0.88, u);
      const envFem =
        Math.pow(Math.sin(clamp(u, 0, 1) * Math.PI), 0.78) *
        (0.76 + 0.34 * gaussian(u, 0.34, 0.28)) *
        tipPinch;

      // Anterior bifurcation sweep toward clitoral hood & posterior curve inward to form fourchette
      const antPullIn = Math.pow(Math.max(0, 1 - u * 4.2), 1.8) * 0.14;
      const postFourchetteIn = Math.pow(smoothstep(0.76, 1.0, u), 1.6) * fd.fourchette;

      // Subtle organic natural asymmetry & gentle scalloped margin undulation
      const wave1 = Math.sin(u * Math.PI * 5.0 + side * 0.7) * fd.ruffleAmp * tipPinch;
      const wave2 = Math.sin(u * Math.PI * 11.0 - side * 1.1) * fd.ruffleAmp * 0.38 * tipPinch;

      const rootXFem = side * Math.max(0.015, fd.rootX * (0.45 + 0.55 * Math.sin(u * Math.PI)) * (1 - postFourchetteIn * 0.82));
      const rootZFem = -0.18 + 0.06 * Math.sin(u * Math.PI);

      const edgeXFem = side * (
        Math.max(0.012, (fd.edgeX + (fd.rootX - fd.edgeX) * 0.25 * Math.sin(u * Math.PI) - antPullIn) * (1 - postFourchetteIn * 0.92)) +
        wave1
      );
      const edgeZFem = rootZFem + fd.heightZ * envFem + wave2 * 0.65;

      // === Male Fused Ventral Penile Raphe Trajectory ===
      // Maps u=0 (distal frenulum near corona) -> u=1 (penoscrotal junction at root s=0.04)
      const sMale = lerp(ph.glansStart + 0.04, 0.03, u);
      // Ventral midline is theta = 3π/2 (-D)
      const maleCenter = evalPhallusSurfacePoint(clamp(sMale, 0.02, 0.94), Math.PI * 1.5, ph, prof.sexMale);
      const rapheR = (0.012 + 0.010 * fd.rapheWeight) * Math.sin(u * Math.PI);

      // Blend smoothly between unfused labial fold and fused male ventral raphe
      const foldThick = lerp(fd.thickness * (0.12 + 0.88 * envFem) * (0.35 + 0.65 * tipPinch), rapheR, fuse);

      for (let iv = 0; iv <= NV; iv++) {
        const v = iv / NV; // 0..1 closed loop around fold cross-section
        const ang = v * Math.PI * 2;
        // Profile parameter: h ∈ [0, 1] height from root (0) to free crest (1)
        const h = 0.5 - 0.5 * Math.cos(ang); // 0 at v=0/1, 1 at v=0.5 (free crest)
        // Cross-section width offset perpendicular to fold plane (medial vs. lateral wall)
        const sideWall = Math.sin(ang); // +1 one wall, -1 other wall

        // Smooth curved leaf spine from deep root to gently everted free crest
        const spineX = lerp(rootXFem, edgeXFem, Math.pow(h, 0.82));
        const spineZ = lerp(rootZFem, edgeZFem, h);
        // Gentle outward/medial bow along mid-wall
        const bow = Math.sin(h * Math.PI) * 0.035 * side * (1 - ar * 1.4);

        const fx = spineX + bow + sideWall * foldThick * (0.55 + 0.45 * Math.sin(h * Math.PI * 0.85));
        const fy = yFem;
        const fz = spineZ;

        // Male ventral raphe subtle welded seam along ventral midline of penile shaft
        const mx = maleCenter[0] + side * rapheR * 0.35 + Math.cos(ang) * rapheR;
        const my = maleCenter[1] + Math.sin(ang) * rapheR * 0.7;
        const mz = maleCenter[2] - 0.008 + Math.sin(ang) * rapheR * 0.7;

        const px = lerp(fx, mx, fuse);
        const py = lerp(fy, my, fuse);
        const pz = lerp(fz, mz, fuse);

        const vi = iu * (NV + 1) + iv;
        positions[vi * 3] = px;
        positions[vi * 3 + 1] = py;
        positions[vi * 3 + 2] = pz;

        if (side === 1 && iu === Math.floor(NU * 0.44) && iv === Math.floor(NV * 0.5)) {
          labelAnchor[0] = px;
          labelAnchor[1] = py;
          labelAnchor[2] = pz;
        }

        // Anatomical coloring:
        // Female labia minora: warm rose-coral mucosal base, deeper pigmented/vascular free crest,
        // intensifying to rich burgundy-rose during arousal vasocongestion.
        // Male raphe: subtle warm tan-sienna cutaneous seam.
        const isMedial = smoothstep(-0.3, 0.5, -side * sideWall);
        let rFem = lerp(0.84, 0.80, h);
        let gFem = lerp(0.54, 0.38, h * 0.85 + isMedial * 0.15);
        let bFem = lerp(0.53, 0.42, h * 0.85 + isMedial * 0.15);

        // Female arousal vasocongestion blush
        if (ar > 0.01 && prof.sexFemale > 0.2) {
          const bl = ar * prof.sexFemale;
          rFem = lerp(rFem, 0.74, bl * 0.65);
          gFem = lerp(gFem, 0.20, bl * 0.65);
          bFem = lerp(bFem, 0.28, bl * 0.65);
        }

        const rMale = 0.76, gMale = 0.55, bMale = 0.46;
        colors[vi * 3]     = srgbToLinear(lerp(rFem, rMale, fuse));
        colors[vi * 3 + 1] = srgbToLinear(lerp(gFem, gMale, fuse));
        colors[vi * 3 + 2] = srgbToLinear(lerp(bFem, bMale, fuse));
      }
    }

    computeSmoothNormals(positions, indices, normals);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  function update(prof) {
    updateSide(leftBuf, 1, prof);
    updateSide(rightBuf, -1, prof);
  }

  return { leftMesh, rightMesh, update, labelAnchor };
}
