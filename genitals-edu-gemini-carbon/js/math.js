/**
 * Mathematical utilities, parallel-transport spline frames, procedural noise,
 * and exact Möller–Trumbore raycasting for procedural 3D anatomical sculpting.
 */

export const EPS = 1e-6;
export const PI = Math.PI;
export const TAU = Math.PI * 2;

export function clamp(x, a, b) {
  return x < a ? a : x > b ? b : x;
}

export function saturate(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(e0, e1, x) {
  const t = saturate((x - e0) / (e1 - e0 || EPS));
  return t * t * (3 - 2 * t);
}

export function smootherstep(e0, e1, x) {
  const t = saturate((x - e0) / (e1 - e0 || EPS));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function gaussian(x, mu, sigma) {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d);
}

export function smin(a, b, k = 0.25) {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0.0, 1.0);
  return lerp(b, a, h) - k * h * (1.0 - h);
}

export function smax(a, b, k = 0.25) {
  return -smin(-a, -b, k);
}

export function mixColor(c0, c1, t, out = [0, 0, 0]) {
  out[0] = c0[0] + (c1[0] - c0[0]) * t;
  out[1] = c0[1] + (c1[1] - c0[1]) * t;
  out[2] = c0[2] + (c1[2] - c0[2]) * t;
  return out;
}

/* ---------------- Vec3 Helpers ---------------- */

export function v3(x = 0, y = 0, z = 0) {
  return [x, y, z];
}

export function v3Add(a, b, out = [0, 0, 0]) {
  out[0] = a[0] + b[0];
  out[1] = a[1] + b[1];
  out[2] = a[2] + b[2];
  return out;
}

export function v3Sub(a, b, out = [0, 0, 0]) {
  out[0] = a[0] - b[0];
  out[1] = a[1] - b[1];
  out[2] = a[2] - b[2];
  return out;
}

export function v3Scale(a, s, out = [0, 0, 0]) {
  out[0] = a[0] * s;
  out[1] = a[1] * s;
  out[2] = a[2] * s;
  return out;
}

export function v3Lerp(a, b, t, out = [0, 0, 0]) {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
  return out;
}

export function v3Dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function v3Cross(a, b, out = [0, 0, 0]) {
  const ax = a[0], ay = a[1], az = a[2];
  const bx = b[0], by = b[1], bz = b[2];
  out[0] = ay * bz - az * by;
  out[1] = az * bx - ax * bz;
  out[2] = ax * by - ay * bx;
  return out;
}

export function v3Len(a) {
  return Math.hypot(a[0], a[1], a[2]);
}

export function v3Dist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function v3Norm(a, out = [0, 0, 0]) {
  const l = Math.hypot(a[0], a[1], a[2]);
  if (l < 1e-9) {
    out[0] = 0; out[1] = 0; out[2] = 1;
    return out;
  }
  const inv = 1 / l;
  out[0] = a[0] * inv;
  out[1] = a[1] * inv;
  out[2] = a[2] * inv;
  return out;
}

/* ---------------- Mat4 Helpers (Column-Major for WebGL2) ---------------- */

export function mat4Identity(out = new Float32Array(16)) {
  out.fill(0);
  out[0] = 1; out[5] = 1; out[10] = 1; out[15] = 1;
  return out;
}

export function mat4Perspective(fovRad, aspect, near, far, out = new Float32Array(16)) {
  const f = 1.0 / Math.tan(fovRad * 0.5);
  const nf = 1.0 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

export function mat4LookAt(eye, target, up, out = new Float32Array(16)) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz);
  if (len < 1e-6) {
    xx = 1; xy = 0; xz = 0;
  } else {
    xx /= len; xy /= len; xz /= len;
  }

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[15] = 1;
  return out;
}

export function mat4Mul(a, b, out = new Float32Array(16)) {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

  for (let i = 0; i < 4; i++) {
    const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
    out[i * 4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
  }
  return out;
}

export function mat4Invert(m, out = new Float32Array(16)) {
  const m00 = m[0], m01 = m[1], m02 = m[2], m03 = m[3];
  const m10 = m[4], m11 = m[5], m12 = m[6], m13 = m[7];
  const m20 = m[8], m21 = m[9], m22 = m[10], m23 = m[11];
  const m30 = m[12], m31 = m[13], m32 = m[14], m33 = m[15];

  const b00 = m00 * m11 - m01 * m10;
  const b01 = m00 * m12 - m02 * m10;
  const b02 = m00 * m13 - m03 * m10;
  const b03 = m01 * m12 - m02 * m11;
  const b04 = m01 * m13 - m03 * m11;
  const b05 = m02 * m13 - m03 * m12;
  const b06 = m20 * m31 - m21 * m30;
  const b07 = m20 * m32 - m22 * m30;
  const b08 = m20 * m33 - m23 * m30;
  const b09 = m21 * m32 - m22 * m31;
  const b10 = m21 * m33 - m23 * m31;
  const b11 = m22 * m33 - m23 * m32;

  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) return null;
  det = 1.0 / det;

  out[0] = (m11 * b11 - m12 * b10 + m13 * b09) * det;
  out[1] = (m02 * b10 - m01 * b11 - m03 * b09) * det;
  out[2] = (m31 * b05 - m32 * b04 + m33 * b03) * det;
  out[3] = (m22 * b04 - m21 * b05 - m23 * b03) * det;
  out[4] = (m12 * b08 - m10 * b11 - m13 * b07) * det;
  out[5] = (m00 * b11 - m02 * b08 + m03 * b07) * det;
  out[6] = (m32 * b02 - m30 * b05 - m33 * b01) * det;
  out[7] = (m20 * b05 - m22 * b02 + m23 * b01) * det;
  out[8] = (m10 * b10 - m11 * b08 + m13 * b06) * det;
  out[9] = (m01 * b08 - m00 * b10 - m03 * b06) * det;
  out[10] = (m30 * b04 - m31 * b02 + m33 * b00) * det;
  out[11] = (m21 * b02 - m20 * b04 - m23 * b00) * det;
  out[12] = (m11 * b07 - m10 * b09 - m12 * b06) * det;
  out[13] = (m00 * b09 - m01 * b07 + m02 * b06) * det;
  out[14] = (m31 * b01 - m30 * b03 - m32 * b00) * det;
  out[15] = (m20 * b03 - m21 * b01 + m22 * b00) * det;
  return out;
}

export function projectPoint(p, viewProj, viewportWidth, viewportHeight) {
  const x = p[0], y = p[1], z = p[2];
  const cx = viewProj[0] * x + viewProj[4] * y + viewProj[8] * z + viewProj[12];
  const cy = viewProj[1] * x + viewProj[5] * y + viewProj[9] * z + viewProj[13];
  const cz = viewProj[2] * x + viewProj[6] * y + viewProj[10] * z + viewProj[14];
  const cw = viewProj[3] * x + viewProj[7] * y + viewProj[11] * z + viewProj[15];
  if (cw <= 0.001) return null;
  const ndcX = cx / cw;
  const ndcY = cy / cw;
  const ndcZ = cz / cw;
  return {
    x: (ndcX * 0.5 + 0.5) * viewportWidth,
    y: (0.5 - ndcY * 0.5) * viewportHeight,
    ndcZ,
    visible: ndcX >= -1.15 && ndcX <= 1.15 && ndcY >= -1.15 && ndcY <= 1.15 && ndcZ <= 1.0,
  };
}

export function screenToWorldRay(px, py, width, height, invViewProj) {
  const ndcX = (px / width) * 2 - 1;
  const ndcY = 1 - (py / height) * 2;

  const unproj = (z) => {
    const x = invViewProj[0] * ndcX + invViewProj[4] * ndcY + invViewProj[8] * z + invViewProj[12];
    const y = invViewProj[1] * ndcX + invViewProj[5] * ndcY + invViewProj[9] * z + invViewProj[13];
    const zz = invViewProj[2] * ndcX + invViewProj[6] * ndcY + invViewProj[10] * z + invViewProj[14];
    const w = invViewProj[3] * ndcX + invViewProj[7] * ndcY + invViewProj[11] * z + invViewProj[15] || 1;
    return [x / w, y / w, zz / w];
  };

  const nearPt = unproj(-1);
  const farPt = unproj(1);
  const dir = v3Norm(v3Sub(farPt, nearPt));
  return { origin: nearPt, dir };
}

/* ---------------- Catmull-Rom Spline & Parallel Transport (Bishop) Frames ---------------- */

export function evalCatmullRom(pts, t, out = [0, 0, 0]) {
  const n = pts.length - 1;
  const st = clamp(t, 0, 1) * n;
  const i = Math.min(Math.floor(st), n - 1);
  const u = st - i;

  const p0 = pts[Math.max(0, i - 1)];
  const p1 = pts[i];
  const p2 = pts[Math.min(n, i + 1)];
  const p3 = pts[Math.min(n, i + 2)];

  const u2 = u * u;
  const u3 = u2 * u;

  for (let k = 0; k < 3; k++) {
    const v0 = p0[k], v1 = p1[k], v2 = p2[k], v3k = p3[k];
    out[k] = 0.5 * (
      2 * v1 +
      (-v0 + v2) * u +
      (2 * v0 - 5 * v1 + 4 * v2 - v3k) * u2 +
      (-v0 + 3 * v1 - 3 * v2 + v3k) * u3
    );
  }
  return out;
}

/**
 * Builds twist-free Bishop parallel-transport frames along a sampled 3D curve.
 * Guarantees smooth anatomical dorsal/lateral axes even when the phallus or cord curves through vertical/horizontal inflections.
 */
export function buildSplineFrames(controlPts, count, initialRightHint = [1, 0, 0]) {
  const positions = new Array(count);
  const tangents = new Array(count);
  const rights = new Array(count);
  const dorsals = new Array(count);

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    positions[i] = evalCatmullRom(controlPts, t);
  }

  for (let i = 0; i < count; i++) {
    const pPrev = positions[Math.max(0, i - 1)];
    const pNext = positions[Math.min(count - 1, i + 1)];
    tangents[i] = v3Norm(v3Sub(pNext, pPrev));
  }

  // Seed initial frame with anatomical lateral (+X) right hint so bilateral symmetry never twists
  const t0 = tangents[0];
  let r = v3Sub(initialRightHint, v3Scale(t0, v3Dot(initialRightHint, t0)));
  if (v3Len(r) < 1e-5) r = [1, 0, 0];
  r = v3Norm(r);
  rights[0] = r;
  dorsals[0] = v3Norm(v3Cross(t0, r));

  for (let i = 1; i < count; i++) {
    const prevT = tangents[i - 1];
    const curT = tangents[i];
    let prevR = rights[i - 1];

    // Parallel transport previous right vector onto plane orthogonal to curT
    let projR = v3Sub(prevR, v3Scale(curT, v3Dot(prevR, curT)));
    // Blend gently toward world +X when sagittal so bilateral symmetry stays locked
    if (Math.abs(curT[0]) < 0.35) {
      const symR = v3Norm(v3Sub([1, 0, 0], v3Scale(curT, curT[0])));
      projR = v3Lerp(projR, symR, 0.25);
    }
    rights[i] = v3Norm(projR);
    // T x R: if T points anteriorly (+Z) and R points +X, T x R = (0,0,1) x (1,0,0) = (0,1,0) = +Y (Superior/Dorsal)!
    dorsals[i] = v3Norm(v3Cross(curT, rights[i]));
  }

  return { positions, tangents, rights, dorsals };
}

/* ---------------- Procedural CPU 3D Noise (for Scrotal Rugae & Organic Folds) ---------------- */

function hash3(ix, iy, iz) {
  let n = ix * 15731 + iy * 789221 + iz * 1376312589;
  n = (n << 13) ^ n;
  return 1.0 - ((n * (n * n * 15731 + 789221) + 1376312589) & 0x7fffffff) / 1073741824.0;
}

export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);

  const x00 = lerp(c000, c100, ux);
  const x10 = lerp(c010, c110, ux);
  const x01 = lerp(c001, c101, ux);
  const x11 = lerp(c011, c111, ux);

  const y0 = lerp(x00, x10, uy);
  const y1 = lerp(x01, x11, uy);
  return lerp(y0, y1, uz);
}

/* ---------------- Smooth Vertex Normals & Bounding Box ---------------- */

export function computeNormalsAndBounds(positions, indices, normalsOut, seamWrapCols = 0, rows = 0) {
  normalsOut.fill(0);
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  const vertCount = positions.length / 3;
  for (let v = 0; v < vertCount; v++) {
    const x = positions[v * 3];
    const y = positions[v * 3 + 1];
    const z = positions[v * 3 + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }

  const triCount = indices.length / 3;
  for (let t = 0; t < triCount; t++) {
    const i0 = indices[t * 3] * 3;
    const i1 = indices[t * 3 + 1] * 3;
    const i2 = indices[t * 3 + 2] * 3;

    const ax = positions[i1] - positions[i0];
    const ay = positions[i1 + 1] - positions[i0 + 1];
    const az = positions[i1 + 2] - positions[i0 + 2];

    const bx = positions[i2] - positions[i0];
    const by = positions[i2 + 1] - positions[i0 + 1];
    const bz = positions[i2 + 2] - positions[i0 + 2];

    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;

    normalsOut[i0] += nx; normalsOut[i0 + 1] += ny; normalsOut[i0 + 2] += nz;
    normalsOut[i1] += nx; normalsOut[i1 + 1] += ny; normalsOut[i1 + 2] += nz;
    normalsOut[i2] += nx; normalsOut[i2 + 1] += ny; normalsOut[i2 + 2] += nz;
  }

  // Weld periodic seam normals on cylindrical/polar tubes so theta=0 & theta=2PI have zero shading seam
  if (seamWrapCols > 0 && rows > 0) {
    for (let r = 0; r < rows; r++) {
      const a = (r * seamWrapCols) * 3;
      const b = (r * seamWrapCols + (seamWrapCols - 1)) * 3;
      const sx = normalsOut[a] + normalsOut[b];
      const sy = normalsOut[a + 1] + normalsOut[b + 1];
      const sz = normalsOut[a + 2] + normalsOut[b + 2];
      normalsOut[a] = sx; normalsOut[a + 1] = sy; normalsOut[a + 2] = sz;
      normalsOut[b] = sx; normalsOut[b + 1] = sy; normalsOut[b + 2] = sz;
    }
  }

  for (let v = 0; v < vertCount; v++) {
    const idx = v * 3;
    const len = Math.hypot(normalsOut[idx], normalsOut[idx + 1], normalsOut[idx + 2]);
    if (len > 1e-10) {
      const inv = 1 / len;
      normalsOut[idx] *= inv;
      normalsOut[idx + 1] *= inv;
      normalsOut[idx + 2] *= inv;
    } else {
      normalsOut[idx] = 0;
      normalsOut[idx + 1] = 0;
      normalsOut[idx + 2] = 1;
    }
  }

  return { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] };
}

/* ---------------- Ray-AABB & Möller–Trumbore Ray-Triangle Intersection ---------------- */

export function rayIntersectsAABB(origin, dir, min, max, maxT = Infinity) {
  let tmin = 0;
  let tmax = maxT;
  for (let i = 0; i < 3; i++) {
    const invD = 1.0 / (Math.abs(dir[i]) < 1e-9 ? 1e-9 : dir[i]);
    let t0 = (min[i] - origin[i]) * invD;
    let t1 = (max[i] - origin[i]) * invD;
    if (invD < 0) {
      const tmp = t0; t0 = t1; t1 = tmp;
    }
    if (t0 > tmin) tmin = t0;
    if (t1 < tmax) tmax = t1;
    if (tmax < tmin) return false;
  }
  return true;
}

export function raycastMesh(origin, dir, mesh, options = {}) {
  const { maxDistance = Infinity, cutawayTest = null } = options;
  if (!mesh.bounds || !rayIntersectsAABB(origin, dir, mesh.bounds.min, mesh.bounds.max, maxDistance)) {
    return null;
  }

  const pos = mesh.positions;
  const idx = mesh.indices;
  const parts = mesh.partIds;
  const meta = mesh.tissueMeta;
  const triCount = mesh.indexCount ? mesh.indexCount / 3 : idx.length / 3;

  let bestT = maxDistance;
  let bestVert = -1;
  let bestPoint = null;

  const ox = origin[0], oy = origin[1], oz = origin[2];
  const dx = dir[0], dy = dir[1], dz = dir[2];

  for (let t = 0; t < triCount; t++) {
    const v0 = idx[t * 3];
    const v1 = idx[t * 3 + 1];
    const v2 = idx[t * 3 + 2];

    const i0 = v0 * 3, i1 = v1 * 3, i2 = v2 * 3;
    const p0x = pos[i0], p0y = pos[i0 + 1], p0z = pos[i0 + 2];
    const e1x = pos[i1] - p0x, e1y = pos[i1 + 1] - p0y, e1z = pos[i1 + 2] - p0z;
    const e2x = pos[i2] - p0x, e2y = pos[i2 + 1] - p0y, e2z = pos[i2 + 2] - p0z;

    const hx = dy * e2z - dz * e2y;
    const hy = dz * e2x - dx * e2z;
    const hz = dx * e2y - dy * e2x;

    const a = e1x * hx + e1y * hy + e1z * hz;
    if (a > -1e-7 && a < 1e-7) continue;

    const f = 1.0 / a;
    const sx = ox - p0x, sy = oy - p0y, sz = oz - p0z;
    const u = f * (sx * hx + sy * hy + sz * hz);
    if (u < 0.0 || u > 1.0) continue;

    const qx = sy * e1z - sz * e1y;
    const qy = sz * e1x - sx * e1z;
    const qz = sx * e1y - sy * e1x;
    const v = f * (dx * qx + dy * qy + dz * qz);
    if (v < 0.0 || u + v > 1.0) continue;

    const dist = f * (e2x * qx + e2y * qy + e2z * qz);
    if (dist > 0.05 && dist < bestT) {
      const hitPt = [ox + dx * dist, oy + dy * dist, oz + dz * dist];
      const w0 = 1 - u - v;
      const pickV = w0 >= u && w0 >= v ? v0 : u >= v ? v1 : v2;
      if (cutawayTest && cutawayTest(hitPt, pickV, meta)) {
        continue;
      }
      bestT = dist;
      bestVert = pickV;
      bestPoint = hitPt;
    }
  }

  if (bestVert < 0) return null;
  return {
    distance: bestT,
    point: bestPoint,
    vertexIndex: bestVert,
    partId: parts ? Math.round(parts[bestVert]) : mesh.defaultPartId || 0,
    primordiumId: meta ? Math.round(meta[bestVert * 4]) : 0,
  };
}
