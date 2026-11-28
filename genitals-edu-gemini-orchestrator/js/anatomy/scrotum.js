/**
 * Sculpted Labioscrotal Swellings ->
 *  - Female / W7: Paired Plump Adipose Labia Majora with Anterior & Posterior Commissures
 *  - Male: Unified Watertight Bilobate Pendulous Scrotal Sac with Natural Left-Lower Asymmetry,
 *          Median Scrotal Raphe, Dynamic Dartos Rugae, Translucent Opacity Mode & Median Septum
 */
import { clamp, lerp, smoothstep, gaussian, fbm2D, srgbToLinear, computeSmoothNormals } from '../core/math.js';

// Labia majora single cushion resolution
const LU = 46;
const LV = 32;

// Unified watertight male scrotal sac resolution
const SU = 64; // Polar latitude: 0 = superior neck / penoscrotal attachment -> 1 = inferior fundus apex
const SV = 64; // Azimuthal longitude around sac

function buildLabiumGeometry(THREE, side) {
  const vCount = (LU + 1) * (LV + 1);
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const colors = new Float32Array(vCount * 3);
  const indices = new Uint32Array(LU * LV * 6);

  let ptr = 0;
  for (let iu = 0; iu <= LU; iu++) {
    for (let iv = 0; iv <= LV; iv++) {
      const vi = iu * (LV + 1) + iv;
      uvs[vi * 2] = iv / LV;
      uvs[vi * 2 + 1] = iu / LU;
      if (iu < LU && iv < LV) {
        const a = vi;
        const b = vi + 1;
        const c = vi + (LV + 1);
        const d = c + 1;
        // Ensure outward (+Z) CCW winding for BOTH anatomical left (+1) and right (-1) sides!
        if (side < 0) {
          indices[ptr++] = a; indices[ptr++] = b; indices[ptr++] = d;
          indices[ptr++] = a; indices[ptr++] = d; indices[ptr++] = c;
        } else {
          indices[ptr++] = a; indices[ptr++] = d; indices[ptr++] = b;
          indices[ptr++] = a; indices[ptr++] = c; indices[ptr++] = d;
        }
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

/**
 * Evaluate a point on the watertight male scrotal sac surface for (lat ∈ [0, 1], phi ∈ [0, 2π))
 * Also exported so verification scripts can prove strict testicular containment inside the scrotal cavity!
 *
 * Orientation:
 *   phi = 0      -> +X (anatomical left lateral)
 *   phi = +π/2   -> +Z (anterior scrotal wall facing viewer)
 *   phi = π      -> -X (anatomical right lateral)
 *   phi = 3π/2   -> -Z (posterior perineal aspect)
 *   lat = 0      -> superior penoscrotal neck (Y ≈ scrotalTopY)
 *   lat = 1      -> inferior scrotal fundus pole
 */
export function evalScrotumPoint(lat, phi, sw) {
  const cp = Math.cos(phi); // +1 = left (+X), -1 = right (-X)
  const sp = Math.sin(phi); // +1 = anterior (+Z), -1 = posterior (-Z)

  // Pear-shaped pendulous profile: slightly narrower at superior neck, fullest around lower-middle belly (lat ≈ 0.62)
  const sinLat = Math.sin(lat * Math.PI);
  const bellyBoost = 0.76 + 0.36 * Math.sin(Math.pow(lat, 0.78) * Math.PI);
  const neckPinch = 1.0 - 0.16 * Math.exp(-lat * 5.2);

  // Horizontal width (X) and anteroposterior depth (Z)
  const widthX = sw.scrotalWidthX * Math.pow(sinLat, 0.62) * bellyBoost * neckPinch;
  // Anterior wall stays recessed near penoscrotal neck, then swells smoothly forward around testes (lat ≈ 0.58)
  const frontZ = sw.scrotalFrontZ * Math.pow(sinLat, 0.72) * (0.62 + 0.44 * gaussian(lat, 0.60, 0.30)) * neckPinch;
  const backZ = Math.abs(sw.scrotalBackZ) * Math.pow(sinLat, 0.64) + 0.24 * Math.pow(sinLat, 0.72);
  const zRadius = sp >= 0 ? frontZ : backZ;

  // Base vertical position from superior penoscrotal attachment down to fundus
  const topY = sw.scrotalTopY;
  const attachYOffset = 0.08 * sp * (1 - lat);
  // Natural anatomical left-lower asymmetry: left hemiscrotum (+X, cp > 0) hangs slightly lower!
  const leftMask = smoothstep(-0.15, 0.75, cp);
  const asymDropY = sw.leftDropY * leftMask * Math.pow(lat, 1.15);

  const yBase = topY + attachYOffset - (sw.scrotalDepthY + asymDropY) * (0.5 - 0.5 * Math.cos(lat * Math.PI));

  // Bilobate midline indentation separating left & right hemiscrotal compartments
  const midline = gaussian(cp, 0, 0.24); // Peaks at X = 0 (phi = π/2 anterior & 3π/2 posterior)
  const bilobe = sw.bilobeIndent * midline * Math.pow(sinLat, 0.9) * (0.5 + 0.5 * smoothstep(0.25, 0.95, lat));

  // Fundus bottom cleft between left and right testicles
  const fundusNotch = sw.bilobeIndent * 0.75 * midline * smoothstep(0.65, 1.0, lat);

  // Median Scrotal Raphe: fine raised cutaneous seam right along X = 0
  const rapheLine = gaussian(cp, 0, 0.048) * smoothstep(0.08, 0.96, lat);
  const rapheRidge = 0.014 * sw.rapheDepth * rapheLine;

  // Dynamic transverse Dartos Muscle Rugae (subtle real geometric corrugations modulated by arousal contraction)
  const rugaeEnv = smoothstep(0.12, 0.35, lat) * smoothstep(1.0, 0.78, lat);
  const warp = Math.sin(phi * 3.0 + lat * 7.0) * 0.35;
  const rugaeWave =
    (Math.sin((lat * 18.0 + warp) * Math.PI * 2) * 0.65 +
     Math.sin((lat * 31.0 - warp * 1.4) * Math.PI * 2) * 0.35) *
    0.011 * sw.rugaeStrength * rugaeEnv;

  let x = cp * widthX;
  let z = 0.14 * Math.pow(sinLat, 0.6) + sp * zRadius;
  let y = yBase + fundusNotch;

  // Apply bilobate sulcus, raphe ridge & dartos rugae radially
  const rHoriz = Math.hypot(x, z - 0.10) || 1;
  const nx = x / rHoriz;
  const nz = (z - 0.10) / rHoriz;
  const radialMod = -bilobe + rapheRidge + rugaeWave;
  x += nx * radialMod;
  z += nz * radialMod;

  // At superior neck (lat -> 0), seat cleanly beneath penoscrotal root (Y ≈ topY, Z ≈ 0.06)
  const neckBlend = Math.exp(-lat * 14.0);
  z = lerp(z, 0.06, neckBlend);

  return { x, y, z, midline, rapheLine, rugaeWave, leftMask };
}

export function createScrotumSystem(THREE, matScrotumAtlas, matLabiaAtlas, matClay, matSeptum) {
  // === 1. Bilateral Labia Majora Cushions (W7 & Female — smooth natural cutaneous skin) ===
  const leftLabBuf = buildLabiumGeometry(THREE, 1);
  const rightLabBuf = buildLabiumGeometry(THREE, -1);
  const leftLabMesh = new THREE.Mesh(leftLabBuf.geo, matLabiaAtlas || matScrotumAtlas);
  const rightLabMesh = new THREE.Mesh(rightLabBuf.geo, matLabiaAtlas || matScrotumAtlas);
  leftLabMesh.userData.tissue = 'labioscrotalSwellings';
  rightLabMesh.userData.tissue = 'labioscrotalSwellings';
  leftLabMesh.renderOrder = 5;
  rightLabMesh.renderOrder = 5;

  // === 2. Unified Watertight Male Scrotal Sac ===
  const sCount = (SU + 1) * (SV + 1);
  const sPos = new Float32Array(sCount * 3);
  const sNorm = new Float32Array(sCount * 3);
  const sUV = new Float32Array(sCount * 2);
  const sCol = new Float32Array(sCount * 3);
  const sIdx = new Uint32Array(SU * SV * 6);

  let sPtr = 0;
  for (let iu = 0; iu <= SU; iu++) {
    for (let iv = 0; iv <= SV; iv++) {
      const vi = iu * (SV + 1) + iv;
      sUV[vi * 2] = iv / SV;
      sUV[vi * 2 + 1] = iu / SU;
      if (iu < SU && iv < SV) {
        const a = vi;
        const b = vi + 1;
        const c = vi + (SV + 1);
        const d = c + 1;
        // Outward CCW winding
        sIdx[sPtr++] = a; sIdx[sPtr++] = b; sIdx[sPtr++] = d;
        sIdx[sPtr++] = a; sIdx[sPtr++] = d; sIdx[sPtr++] = c;
      }
    }
  }

  const scrotumGeo = new THREE.BufferGeometry();
  scrotumGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  scrotumGeo.setAttribute('normal', new THREE.BufferAttribute(sNorm, 3));
  scrotumGeo.setAttribute('uv', new THREE.BufferAttribute(sUV, 2));
  scrotumGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  scrotumGeo.setIndex(new THREE.BufferAttribute(sIdx, 1));

  const scrotumMesh = new THREE.Mesh(scrotumGeo, matScrotumAtlas);
  scrotumMesh.userData.tissue = 'labioscrotalSwellings';
  scrotumMesh.userData.isScrotum = true;
  scrotumMesh.renderOrder = 14; // Render AFTER opaque internal testicles for clean alpha compositing!

  // === 3. Internal Median Scrotal Septum (thin anatomical partition between left & right testes) ===
  const sepGeo = new THREE.CircleGeometry(0.62, 32);
  sepGeo.rotateY(Math.PI / 2); // Lies in sagittal plane X = 0
  const septumMesh = new THREE.Mesh(sepGeo, matSeptum);
  septumMesh.renderOrder = 11;
  septumMesh.visible = false;

  const labelAnchor = [0.78, -0.75, 0.55];

  function updateLabiumSide(buf, side, prof, scaleW) {
    const sw = prof.swellings;
    const { positions, normals, colors, indices, geo } = buf;

    for (let iu = 0; iu <= LU; iu++) {
      const u = iu / LU; // 0 = anterior labial commissure (mons merge) -> 1 = posterior labial commissure
      const y = lerp(sw.yTop, sw.yBot, u);

      // Teardrop anatomical envelope: broader & fuller anteriorly (u ≈ 0.28), tapering gracefully posteriorly
      const teardrop = Math.pow(Math.sin(u * Math.PI), 0.72) * (0.78 + 0.34 * gaussian(u, 0.30, 0.28));
      const commCurve = (1 - Math.sin(u * Math.PI));
      const antPull = Math.pow(Math.max(0, 1 - u * 2.4), 1.6) * sw.anteriorComm * 0.42;
      const postPull = Math.pow(Math.max(0, (u - 0.58) / 0.42), 1.6) * sw.posteriorComm * 0.48;

      const centerX = side * Math.max(0.08, sw.peakX * (1 - antPull - postPull));
      const halfW = sw.halfWidth * (0.36 + 0.64 * teardrop) * scaleW;
      const peakH = sw.heightZ * (0.18 + 0.82 * teardrop) * scaleW;

      for (let iv = 0; iv <= LV; iv++) {
        const v = iv / LV; // 0 = medial interlabial sulcus -> 0.5 = crown -> 1 = lateral genitocrural fold
        const ang = v * Math.PI; // Arch from deep medial root over rounded crown to deep lateral root
        const sV = Math.sin(ang);
        const cV = Math.cos(ang); // +1 medial, -1 lateral

        // Asymmetric natural cross-section: gently steeper medial border facing pudendal cleft, softer slope laterally
        const xOff = -cV * halfW * (cV > 0 ? 0.82 : 1.12);
        const px = centerX + side * xOff;
        // Smoothly tuck deep roots beneath pelvis Z so there's zero floating gap
        const rootZ = -0.22 + 0.08 * commCurve;
        const pz = rootZ + Math.pow(sV, 0.85) * (peakH + 0.16);

        const vi = iu * (LV + 1) + iv;
        positions[vi * 3] = px;
        positions[vi * 3 + 1] = y;
        positions[vi * 3 + 2] = pz;

        if (side === 1 && iu === Math.floor(LU * 0.45) && iv === Math.floor(LV * 0.52)) {
          labelAnchor[0] = px;
          labelAnchor[1] = y;
          labelAnchor[2] = pz;
        }

        // Netter warm natural cutaneous skin shading (sRGB -> Linear RGB!)
        const medialWarm = smoothstep(0.1, 0.9, cV) * 0.08;
        const rootAO = 1.0 - 0.16 * (1 - sV);
        const n = fbm2D(px * 2.2, y * 2.2, 2) * 0.015;
        colors[vi * 3]     = srgbToLinear(clamp((0.86 + n - medialWarm * 0.2) * rootAO, 0.2, 0.96));
        colors[vi * 3 + 1] = srgbToLinear(clamp((0.66 + n - medialWarm * 1.1) * rootAO, 0.14, 0.88));
        colors[vi * 3 + 2] = srgbToLinear(clamp((0.55 + n - medialWarm * 0.9) * rootAO, 0.12, 0.82));
      }
    }

    computeSmoothNormals(positions, indices, normals);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  function update(prof) {
    const sw = prof.swellings;
    const sc = clamp(sw.scrotal, 0, 1);

    // Smooth clean handoff between bilateral labia majora (Female/W7) and unified watertight scrotum (Male)
    const labScale = 1.0 - smoothstep(0.25, 0.65, sc);
    const sacScale = smoothstep(0.20, 0.72, sc);

    leftLabMesh.visible = labScale > 0.02;
    rightLabMesh.visible = labScale > 0.02;
    if (leftLabMesh.visible) {
      updateLabiumSide(leftLabBuf, 1, prof, labScale);
      updateLabiumSide(rightLabBuf, -1, prof, labScale);
    }

    scrotumMesh.visible = sacScale > 0.02;
    if (scrotumMesh.visible) {
      const scaledSw = {
        ...sw,
        scrotalWidthX: sw.scrotalWidthX * sacScale,
        scrotalDepthY: sw.scrotalDepthY * sacScale,
        scrotalFrontZ: sw.scrotalFrontZ * sacScale,
        scrotalBackZ: sw.scrotalBackZ * sacScale
      };

      for (let iu = 0; iu <= SU; iu++) {
        // Avoid exact poles with tiny epsilon so normals stay clean & finite
        const lat = lerp(0.004, 0.996, iu / SU);
        for (let iv = 0; iv <= SV; iv++) {
          const phi = (iv / SV) * Math.PI * 2;
          const pt = evalScrotumPoint(lat, phi, scaledSw);
          const vi = iu * (SV + 1) + iv;
          sPos[vi * 3] = pt.x;
          sPos[vi * 3 + 1] = pt.y;
          sPos[vi * 3 + 2] = pt.z;

          if (iu === Math.floor(SU * 0.56) && iv === Math.floor(SV * 0.08)) {
            labelAnchor[0] = pt.x;
            labelAnchor[1] = pt.y;
            labelAnchor[2] = pt.z;
          }

          // Authentic Netter scrotal pigmentation:
          // Scrotal skin is naturally slightly warmer/deeper ochre-sienna than abdominal skin,
          // with darker median scrotal raphe & subtle crevice shading inside dartos rugae!
          const rugaeShade = pt.rugaeWave * 4.2;
          const raphePigment = pt.rapheLine * 0.14 * sw.rapheDepth;
          const neckAO = 0.10 * Math.exp(-lat * 6.0);
          const bilobeAO = pt.midline * 0.06;

          const r = clamp(0.82 + rugaeShade * 0.7 - raphePigment * 0.85 - neckAO - bilobeAO, 0.22, 0.94);
          const g = clamp(0.60 + rugaeShade * 0.6 - raphePigment * 1.15 - neckAO - bilobeAO, 0.16, 0.82);
          const b = clamp(0.49 + rugaeShade * 0.5 - raphePigment * 1.05 - neckAO - bilobeAO, 0.14, 0.72);

          sCol[vi * 3]     = srgbToLinear(r);
          sCol[vi * 3 + 1] = srgbToLinear(g);
          sCol[vi * 3 + 2] = srgbToLinear(b);
        }
      }

      computeSmoothNormals(sPos, sIdx, sNorm);
      scrotumGeo.attributes.position.needsUpdate = true;
      scrotumGeo.attributes.normal.needsUpdate = true;
      scrotumGeo.attributes.color.needsUpdate = true;

      // Update internal median scrotal septum position & dimensions cleanly inside the sac
      const sepY = sw.scrotalTopY - sw.scrotalDepthY * 0.48 * sacScale;
      septumMesh.position.set(0, sepY, 0.30 * sacScale);
      septumMesh.scale.set(
        1,
        Math.max(0.1, sw.scrotalDepthY * 0.62 * sacScale),
        Math.max(0.1, sw.scrotalFrontZ * 0.62 * sacScale)
      );
    } else {
      septumMesh.visible = false;
    }
  }

  return { leftLabMesh, rightLabMesh, scrotumMesh, septumMesh, update, labelAnchor };
}
