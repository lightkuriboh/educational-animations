/**
 * Sculpted Lithotomy Pelvis, Mons Pubis, Abducted Thighs, Genitocrural Creases & Anal Verge
 * Netter Plate 356 / 359 / 362 clinical perineal examination framing.
 */
import { clamp, lerp, smoothstep, gaussian, fbm2D, srgbToLinear, computeSmoothNormals } from '../core/math.js';

const NX = 112;
const NY = 104;
const HALF_W = 5.4;
const HALF_H = 4.6;

/**
 * Evaluate exact pelvic height Z(x, y) and surface zone shading for a given profile
 */
export function evalPelvisZ(x, y, prof) {
  const pl = prof.pelvis;
  const ax = Math.abs(x);

  // 1. Subtle convex pelvic floor contour tapering gently away at outer edges
  let z = -0.10 - 0.018 * (x * x * 0.45 + y * y * 0.35);

  // 2. Central urogenital fossa depression (clean cradle for vestibule / scrotal root)
  const fossa = gaussian(x, 0, 0.72) * gaussian(y, -0.22, 0.92);
  z -= pl.perinealDepth * fossa;

  // 3. Mons Pubis adipose mound (anterior triangular elevation above pubic symphysis)
  const monsY = gaussian(y, 2.05, 0.92);
  const monsX = gaussian(x, 0, pl.monsWidth * (0.62 + 0.35 * smoothstep(0.6, 2.4, y)));
  z += pl.monsHeight * monsY * monsX;

  // Lower anterior abdominal wall continuing cranially above mons pubis
  const abd = smoothstep(2.2, 4.4, y) * gaussian(x, 0, 2.8);
  z += 0.24 * abd;

  // 4. Abducted Thighs (lithotomy position — bilateral cylindrical-ovoid columns sweeping forward & outward)
  // Inguinal / genitocrural crease line curves outward as y rises from perineum toward groin
  const creaseX = 1.06 + 0.22 * smoothstep(-1.2, 1.8, y) + 0.14 * smoothstep(1.2, 3.2, y);
  const thighMask = smoothstep(creaseX - 0.18, creaseX + 1.35, ax);
  // Thighs are fullest in the mid-anterior lithotomy sweep (y ∈ [-0.8, 2.6])
  const thighY = gaussian(y, 0.85, 2.25) * 0.88 + 0.12;
  const thighRise = (1.58 * Math.pow(thighMask, 1.15) - 0.24 * Math.pow(Math.max(0, ax - 3.6), 1.4)) * thighY;
  z += thighRise * pl.thighAbduction;

  // Crisp anatomical genitocrural / inguinal crease sulcus separating thigh from labia majora / scrotum
  const creaseDist = ax - (creaseX + 0.06);
  const creaseGroove = gaussian(creaseDist, 0, 0.20) * smoothstep(-2.3, -1.1, y) * smoothstep(2.8, 1.4, y);
  z -= 0.16 * creaseGroove;

  // 5. Perineal body (gentle fibromuscular bridge between posterior commissure/scrotum and anus)
  const perineum = gaussian(x, 0, 0.42) * gaussian(y, -1.85, 0.36);
  z += 0.09 * perineum;

  // Median perineal raphe line
  const raphe = gaussian(x, 0, 0.045) * smoothstep(-2.45, -2.2, y) * smoothstep(-1.1, -1.55, y);
  z += 0.015 * raphe * (0.4 + 0.6 * prof.sexMale);

  // 6. Anal verge & radial anocutaneous rugae (Netter Plate 356/359 detail)
  const ay = y - (-2.68);
  const rAnus = Math.hypot(x * 1.08, ay);
  const anusDimple = gaussian(rAnus, 0, 0.24);
  const anusRim = gaussian(rAnus, 0.26, 0.14);
  const ang = Math.atan2(ay, x);
  const rugae = Math.cos(ang * 11 + 0.4) * 0.5 + Math.cos(ang * 17 - 0.9) * 0.25;
  z -= pl.analDepth * anusDimple;
  z += 0.022 * anusRim * (0.5 + 0.5 * rugae);

  // Posterior gluteal cleft & medial gluteal mounds
  const glutMask = smoothstep(-2.2, -3.5, y);
  const cleft = gaussian(x, 0, 0.28) * glutMask;
  const cheek = smoothstep(0.25, 1.45, ax) * gaussian(ax, 1.55, 1.35) * glutMask;
  z -= 0.22 * cleft;
  z += 0.34 * cheek;

  return { z, creaseGroove, fossa, anusDimple, rAnus, monsY: monsY * monsX };
}

export function createPelvisMesh(THREE, materials) {
  const vCount = (NX + 1) * (NY + 1);
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const colors = new Float32Array(vCount * 3);
  const edgeAlpha = new Float32Array(vCount);
  const indices = new Uint32Array(NX * NY * 6);

  let ptr = 0;
  for (let iy = 0; iy <= NY; iy++) {
    const v = iy / NY;
    const y = (v * 2 - 1) * HALF_H;
    for (let ix = 0; ix <= NX; ix++) {
      const u = ix / NX;
      const x = (u * 2 - 1) * HALF_W;
      const vi = iy * (NX + 1) + ix;
      positions[vi * 3] = x;
      positions[vi * 3 + 1] = y;
      positions[vi * 3 + 2] = 0;
      uvs[vi * 2] = u * 2.4;
      uvs[vi * 2 + 1] = v * 2.4;

      // Smooth elliptical edge alpha falloff into studio background (zero hard borders)
      const er = Math.hypot(x / (HALF_W * 0.94), y / (HALF_H * 0.94));
      edgeAlpha[vi] = 1.0 - smoothstep(0.68, 0.98, er);

      if (ix < NX && iy < NY) {
        const a = vi;
        const b = vi + 1;
        const c = vi + (NX + 1);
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
  geo.setAttribute('aEdgeAlpha', new THREE.BufferAttribute(edgeAlpha, 1));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mesh = new THREE.Mesh(geo, materials.pelvisAtlas);
  mesh.renderOrder = 1;
  mesh.userData.isPelvis = true;

  function update(prof, style = 'atlas') {
    const isAtlas = style === 'atlas';
    mesh.material = isAtlas ? materials.pelvisAtlas : materials.pelvisClay;

    // Netter warm natural skin base vs. Embryology dark studio slate base (sRGB -> Linear!)
    const baseR = isAtlas ? 0.87 : 0.34;
    const baseG = isAtlas ? 0.68 : 0.42;
    const baseB = isAtlas ? 0.56 : 0.55;

    for (let iy = 0; iy <= NY; iy++) {
      const y = ((iy / NY) * 2 - 1) * HALF_H;
      for (let ix = 0; ix <= NX; ix++) {
        const x = ((ix / NX) * 2 - 1) * HALF_W;
        const vi = iy * (NX + 1) + ix;
        const { z, creaseGroove, fossa, anusDimple, rAnus, monsY } = evalPelvisZ(x, y, prof);

        positions[vi * 3 + 2] = z;

        // Baked cavity AO + anatomical skin tone variation
        const micro = fbm2D(x * 1.4, y * 1.4, 2) * 0.018;
        let r = baseR + micro;
        let g = baseG + micro * 0.8;
        let b = baseB + micro * 0.7;

        if (isAtlas) {
          // Subtle warm rose-brown pigmentation in genitocrural creases, perineal fossa & perianal area
          const aoCrease = creaseGroove * 0.19;
          const aoFossa = fossa * 0.16;
          const perianal = gaussian(rAnus, 0, 0.42) * 0.24 + anusDimple * 0.28;
          r = clamp(r + monsY * 0.035 - aoCrease * 0.75 - aoFossa * 0.50 - perianal * 0.78, 0.18, 0.96);
          g = clamp(g + monsY * 0.015 - aoCrease * 1.05 - aoFossa * 0.85 - perianal * 1.08, 0.12, 0.88);
          b = clamp(b - monsY * 0.010 - aoCrease * 1.05 - aoFossa * 0.85 - perianal * 1.02, 0.10, 0.82);
        } else {
          const ao = creaseGroove * 0.20 + fossa * 0.18 + anusDimple * 0.26;
          r = clamp(r * (1 - ao), 0.10, 0.65);
          g = clamp(g * (1 - ao), 0.14, 0.72);
          b = clamp(b * (1 - ao), 0.20, 0.85);
        }

        colors[vi * 3]     = srgbToLinear(r);
        colors[vi * 3 + 1] = srgbToLinear(g);
        colors[vi * 3 + 2] = srgbToLinear(b);
      }
    }

    computeSmoothNormals(positions, indices, normals);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  return { mesh, update };
}
