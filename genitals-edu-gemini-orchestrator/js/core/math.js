/**
 * Core Mathematical Utilities for Smooth Parametric Anatomical Sculpting
 * Zero external dependencies — works in both browser and Node.js verification.
 */

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Convert perceptual sRGB [0..1] to Linear RGB for Three.js vertex color attributes (sRGBEncoding output)
 */
export const srgbToLinear = c => Math.pow(clamp(c, 0, 1), 2.2);

export const lerp = (a, b, t) => a + (b - a) * t;

export const smoothstep = (e0, e1, x) => {
  if (e0 === e1) return x < e0 ? 0 : 1;
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export const smootherstep = (e0, e1, x) => {
  if (e0 === e1) return x < e0 ? 0 : 1;
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

export const gaussian = (x, mu, sigma) => {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d);
};

/**
 * Smooth minimum (polynomial smin) for organic anatomical blending without hard creases
 */
export const smin = (a, b, k = 0.15) => {
  const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1);
  return lerp(b, a, h) - k * h * (1 - h);
};

export const smax = (a, b, k = 0.15) => -smin(-a, -b, k);

/**
 * Deterministic 2D smooth value noise for subtle organic skin/mucosal micro-variation
 */
function hash2(ix, iy) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function noise2D(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

export function fbm2D(x, y, octaves = 3) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * (noise2D(x * freq, y * freq) * 2 - 1);
    freq *= 2.03;
    amp *= 0.5;
  }
  return val;
}

/**
 * Cubic Bezier evaluation for anatomical centerlines (phallus, epididymis, spermatic cord)
 */
export function cubicBezier3(p0, p1, p2, p3, t, out = [0, 0, 0]) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  out[0] = uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0];
  out[1] = uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1];
  out[2] = uuu * p0[2] + 3 * uu * t * p1[2] + 3 * u * tt * p2[2] + ttt * p3[2];
  return out;
}

export function cubicBezierTangent3(p0, p1, p2, p3, t, out = [0, 0, 0]) {
  const u = 1 - t;
  const a = 3 * u * u;
  const b = 6 * u * t;
  const c = 3 * t * t;
  out[0] = a * (p1[0] - p0[0]) + b * (p2[0] - p1[0]) + c * (p3[0] - p2[0]);
  out[1] = a * (p1[1] - p0[1]) + b * (p2[1] - p1[1]) + c * (p3[1] - p2[1]);
  out[2] = a * (p1[2] - p0[2]) + b * (p2[2] - p1[2]) + c * (p3[2] - p2[2]);
  const len = Math.hypot(out[0], out[1], out[2]) || 1;
  out[0] /= len;
  out[1] /= len;
  out[2] /= len;
  return out;
}

/**
 * Construct an orthonormal frame { T, R, D } along a sagittal/3D curve where:
 *   T = unit tangent along distal direction
 *   R = anatomical left (+X-aligned lateral axis)
 *   D = anatomical dorsal (+Y/+Z upward axis perpendicular to T and R)
 */
export function buildAnatomicalFrame(tangent, refRight = [1, 0, 0]) {
  const tx = tangent[0], ty = tangent[1], tz = tangent[2];
  // D = normalize(T x refRight) ->Wait: if T = (0, 0, 1) and refRight = (1, 0, 0),
  // refRight x T = (0, -1, 0), so T x refRight = (0, +1, 0) = dorsal (+Y)!
  let dx = ty * refRight[2] - tz * refRight[1];
  let dy = tz * refRight[0] - tx * refRight[2];
  let dz = tx * refRight[1] - ty * refRight[0];
  let dl = Math.hypot(dx, dy, dz);
  if (dl < 1e-5) {
    dx = 0; dy = 0; dz = 1; dl = 1;
  }
  dx /= dl; dy /= dl; dz /= dl;

  // R = D x T -> if D = (0,1,0) and T = (0,0,1), D x T = (1,0,0) = anatomical left (+X)!
  let rx = dy * tz - dz * ty;
  let ry = dz * tx - dx * tz;
  let rz = dx * ty - dy * tx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; ry /= rl; rz /= rl;

  return {
    T: [tx, ty, tz],
    R: [rx, ry, rz],
    D: [dx, dy, dz]
  };
}

/**
 * Recursive smooth interpolation of nested plain-object parameter profiles
 */
export function lerpProfile(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') {
    return a + (b - a) * t;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.map((v, i) => lerpProfile(v, b[i], t));
  }
  if (a && b && typeof a === 'object') {
    const out = {};
    for (const k of Object.keys(a)) {
      out[k] = lerpProfile(a[k], b[k], t);
    }
    return out;
  }
  return b;
}

/**
 * Recompute smooth vertex normals on an indexed BufferGeometry (pure JS, no Three dependency required)
 */
export function computeSmoothNormals(positions, indices, normals) {
  normals.fill(0);
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3;
    const i1 = indices[i + 1] * 3;
    const i2 = indices[i + 2] * 3;

    const ax = positions[i0], ay = positions[i0 + 1], az = positions[i0 + 2];
    const ux = positions[i1] - ax, uy = positions[i1 + 1] - ay, uz = positions[i1 + 2] - az;
    const vx = positions[i2] - ax, vy = positions[i2 + 1] - ay, vz = positions[i2 + 2] - az;

    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;

    normals[i0] += nx; normals[i0 + 1] += ny; normals[i0 + 2] += nz;
    normals[i1] += nx; normals[i1 + 1] += ny; normals[i1 + 2] += nz;
    normals[i2] += nx; normals[i2 + 1] += ny; normals[i2 + 2] += nz;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (len > 1e-8) {
      normals[i] /= len;
      normals[i + 1] /= len;
      normals[i + 2] /= len;
    } else {
      normals[i] = 0;
      normals[i + 1] = 0;
      normals[i + 2] = 1;
    }
  }
}
