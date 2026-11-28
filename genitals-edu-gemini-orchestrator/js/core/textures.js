/**
 * Procedural High-Resolution PBR Texture Generator (Netter Medical Illustration Palette)
 * Generates diffuse albedo, bump/normal, and roughness maps entirely in-browser via offscreen Canvas2D.
 * Zero external image dependencies.
 */
import { fbm2D, clamp, lerp } from './math.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(THREE, canvas, isSRGB = false, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isSRGB) tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1. Cutaneous Skin Map (Netter watercolor-wash dermal tone + fine pores + subtle capillary warmth)
 */
function buildSkinTextures(THREE) {
  const S = 512;
  const colC = makeCanvas(S, S);
  const bumpC = makeCanvas(S, S);
  const cCtx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const cImg = cCtx.createImageData(S, S);
  const bImg = bCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      // Seamless-friendly periodic coordinates via trig projection
      const angU = u * Math.PI * 2;
      const angV = v * Math.PI * 2;
      const nx = Math.cos(angU) * 1.4 + Math.sin(angV) * 0.4;
      const ny = Math.sin(angU) * 1.4 + Math.cos(angV) * 0.4;

      const macro = fbm2D(nx * 2.2, ny * 2.2, 3);
      const grain = fbm2D(u * 26, v * 26, 2);
      const pore = fbm2D(u * 68, v * 68, 2);

      // Subtle warm-ochre / rose watercolor wash variation around neutral white (tinted by material color + vertexColor)
      const r = clamp(244 + macro * 10 + grain * 5 + pore * 3, 215, 255);
      const g = clamp(236 + macro * 12 + grain * 4 + pore * 2, 200, 255);
      const b = clamp(230 + macro * 13 + grain * 4 + pore * 2, 192, 255);

      const idx = (y * S + x) * 4;
      cImg.data[idx] = r;
      cImg.data[idx + 1] = g;
      cImg.data[idx + 2] = b;
      cImg.data[idx + 3] = 255;

      const h = clamp(128 + grain * 24 + pore * 26, 0, 255);
      bImg.data[idx] = h;
      bImg.data[idx + 1] = h;
      bImg.data[idx + 2] = h;
      bImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: toTexture(THREE, colC, true, 2, 2),
    bumpMap: toTexture(THREE, bumpC, false, 3, 3)
  };
}

/**
 * 2. Mucosal Tissue Map (moist fine micro-folds + rich capillary blush)
 */
function buildMucosaTextures(THREE) {
  const S = 512;
  const colC = makeCanvas(S, S);
  const bumpC = makeCanvas(S, S);
  const cCtx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const cImg = cCtx.createImageData(S, S);
  const bImg = bCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const m1 = fbm2D(u * 10, v * 10, 3);
      const fine = fbm2D(u * 38, v * 28, 2);

      const r = clamp(248 + m1 * 10 + fine * 4, 220, 255);
      const g = clamp(224 + m1 * 18 + fine * 6, 185, 252);
      const b = clamp(226 + m1 * 16 + fine * 5, 188, 252);

      const idx = (y * S + x) * 4;
      cImg.data[idx] = r;
      cImg.data[idx + 1] = g;
      cImg.data[idx + 2] = b;
      cImg.data[idx + 3] = 255;

      const h = clamp(128 + m1 * 18 + fine * 20, 0, 255);
      bImg.data[idx] = h;
      bImg.data[idx + 1] = h;
      bImg.data[idx + 2] = h;
      bImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: toTexture(THREE, colC, true, 2, 2),
    bumpMap: toTexture(THREE, bumpC, false, 2, 2)
  };
}

/**
 * 3. Scrotal Dartos Rugae Bump & Albedo Map (authentic transverse corrugated dartos muscle folds)
 */
function buildScrotumTextures(THREE) {
  const S = 512;
  const colC = makeCanvas(S, S);
  const bumpC = makeCanvas(S, S);
  const cCtx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const cImg = cCtx.createImageData(S, S);
  const bImg = bCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const warp = fbm2D(u * 8, v * 8, 3) * 0.14;
      const rugae1 = Math.sin((v * 26 + warp * 9) * Math.PI * 2);
      const rugae2 = Math.sin((v * 48 + warp * 14 + u * 3) * Math.PI * 2) * 0.4;
      const pore = fbm2D(u * 42, v * 42, 2);

      const ridge = (rugae1 * 0.65 + rugae2 * 0.35);
      const shade = 232 + ridge * 14 + pore * 6;

      const idx = (y * S + x) * 4;
      cImg.data[idx] = clamp(shade + 8, 185, 255);
      cImg.data[idx + 1] = clamp(shade - 4, 170, 248);
      cImg.data[idx + 2] = clamp(shade - 10, 160, 240);
      cImg.data[idx + 3] = 255;

      const h = clamp(128 + ridge * 68 + pore * 22, 0, 255);
      bImg.data[idx] = h;
      bImg.data[idx + 1] = h;
      bImg.data[idx + 2] = h;
      bImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: toTexture(THREE, colC, true, 1.5, 1.5),
    bumpMap: toTexture(THREE, bumpC, false, 1.5, 1.5)
  };
}

/**
 * 4. Testis Tunica Albuginea Texture (Netter Plate 366: pearlescent bluish-ivory fibrous capsule
 *    with fine branching capsular testicular blood vessels)
 */
function buildTestisTextures(THREE) {
  const S = 512;
  const colC = makeCanvas(S, S);
  const bumpC = makeCanvas(S, S);
  const cCtx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  // Pearlescent bluish-ivory tunica albuginea base
  const grad = cCtx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#ebe7e2');
  grad.addColorStop(0.5, '#f2eee9');
  grad.addColorStop(1, '#e4ddd6');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, S, S);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, S, S);

  // Subtle fibrous sheen & branching sub-tunical vessels (Netter signature detail)
  cCtx.lineCap = 'round';
  const vessels = [
    { x0: 0.18, y0: 0.12, ang: 0.85, len: 0.55, w: 2.2 },
    { x0: 0.52, y0: 0.08, ang: 1.45, len: 0.65, w: 2.5 },
    { x0: 0.82, y0: 0.16, ang: 1.95, len: 0.52, w: 2.0 },
    { x0: 0.34, y0: 0.42, ang: 0.65, len: 0.42, w: 1.6 },
    { x0: 0.68, y0: 0.48, ang: 2.10, len: 0.44, w: 1.7 }
  ];

  function drawVessel(x, y, ang, len, width, depth) {
    if (depth > 3 || len < 0.04) return;
    const steps = 10;
    let cx = x * S;
    let cy = y * S;
    cCtx.beginPath();
    cCtx.moveTo(cx, cy);
    bCtx.beginPath();
    bCtx.moveTo(cx, cy);

    let a = ang;
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      a += Math.sin(f * 6.0 + depth * 2.1 + x * 12) * 0.22;
      cx += Math.cos(a) * (len * S / steps);
      cy += Math.sin(a) * (len * S / steps);
      cCtx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
      if (i === 5 && depth < 3) {
        drawVessel(cx / S, cy / S, a + 0.55, len * 0.56, width * 0.62, depth + 1);
        drawVessel(cx / S, cy / S, a - 0.48, len * 0.48, width * 0.58, depth + 1);
      }
    }
    cCtx.strokeStyle = depth === 0 ? 'rgba(165, 62, 74, 0.36)' : 'rgba(178, 76, 92, 0.24)';
    cCtx.lineWidth = width;
    cCtx.stroke();

    bCtx.strokeStyle = 'rgba(165, 165, 165, 0.35)';
    bCtx.lineWidth = width * 1.1;
    bCtx.stroke();
  }

  vessels.forEach(v => drawVessel(v.x0, v.y0, v.ang, v.len, v.w, 0));

  // Subtle bluish venous tint along posterior pole
  const vGrad = cCtx.createRadialGradient(S * 0.5, S * 0.2, 20, S * 0.5, S * 0.5, S * 0.6);
  vGrad.addColorStop(0, 'rgba(150, 172, 196, 0.14)');
  vGrad.addColorStop(1, 'rgba(218, 176, 162, 0.08)');
  cCtx.fillStyle = vGrad;
  cCtx.fillRect(0, 0, S, S);

  return {
    map: toTexture(THREE, colC, true, 1, 1),
    bumpMap: toTexture(THREE, bumpC, false, 1, 1)
  };
}

/**
 * 5. Epididymis Coiled Tubule Texture (Netter Plate 366: pale rosy-tan lobulated coiled ductules)
 */
function buildEpididymisTextures(THREE) {
  const S = 256;
  const colC = makeCanvas(S, S);
  const bumpC = makeCanvas(S, S);
  const cCtx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const cImg = cCtx.createImageData(S, S);
  const bImg = bCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      // Coiled sinuous ductule pattern
      const coil = Math.sin((u * 14 + Math.sin(v * 22 * Math.PI) * 0.45) * Math.PI * 2) *
                   Math.cos((v * 18 + Math.sin(u * 16 * Math.PI) * 0.35) * Math.PI * 2);
      const n = fbm2D(u * 18, v * 18, 2);
      const val = coil * 0.65 + n * 0.35;

      const idx = (y * S + x) * 4;
      cImg.data[idx]     = clamp(228 + val * 18, 190, 252);
      cImg.data[idx + 1] = clamp(188 + val * 18, 155, 224);
      cImg.data[idx + 2] = clamp(174 + val * 14, 142, 206);
      cImg.data[idx + 3] = 255;

      const h = clamp(128 + val * 74, 0, 255);
      bImg.data[idx] = h;
      bImg.data[idx + 1] = h;
      bImg.data[idx + 2] = h;
      bImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: toTexture(THREE, colC, true, 1.5, 2.5),
    bumpMap: toTexture(THREE, bumpC, false, 1.5, 2.5)
  };
}

/**
 * 6. Spermatic Cord Vascular & Cremasteric Texture (pampiniform plexus veins + ductus deferens + cremaster)
 */
function buildCordTextures(THREE) {
  const S = 256;
  const colC = makeCanvas(S, S);
  const bumpC = makeCanvas(S, S);
  const cCtx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  cCtx.fillStyle = '#dcbba8';
  cCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, S, S);

  // Longitudinal cremaster fibers & intertwined bluish pampiniform plexus veins
  for (let i = 0; i < 16; i++) {
    const xBase = (i / 16) * S;
    cCtx.beginPath();
    bCtx.beginPath();
    for (let y = 0; y <= S; y += 8) {
      const wave = Math.sin((y / S) * Math.PI * 6 + i * 1.3) * 8;
      const px = xBase + wave;
      if (y === 0) { cCtx.moveTo(px, y); bCtx.moveTo(px, y); }
      else { cCtx.lineTo(px, y); bCtx.lineTo(px, y); }
    }
    const isVein = i % 3 === 0;
    const isArtery = i % 7 === 1;
    cCtx.strokeStyle = isVein
      ? 'rgba(84, 114, 168, 0.52)'
      : isArtery
        ? 'rgba(186, 62, 68, 0.42)'
        : 'rgba(184, 128, 112, 0.32)';
    cCtx.lineWidth = isVein ? 5.5 : 3.0;
    cCtx.stroke();

    bCtx.strokeStyle = isVein ? 'rgba(210, 210, 210, 0.5)' : 'rgba(165, 165, 165, 0.35)';
    bCtx.lineWidth = isVein ? 5.0 : 2.5;
    bCtx.stroke();
  }

  return {
    map: toTexture(THREE, colC, true, 1, 2),
    bumpMap: toTexture(THREE, bumpC, false, 1, 2)
  };
}

let cachedTextures = null;

export function getAnatomicalTextures(THREE) {
  if (cachedTextures) return cachedTextures;
  if (typeof document === 'undefined') {
    // Headless Node verification stub
    cachedTextures = {
      skin: { map: null, bumpMap: null },
      mucosa: { map: null, bumpMap: null },
      scrotum: { map: null, bumpMap: null },
      testis: { map: null, bumpMap: null },
      epididymis: { map: null, bumpMap: null },
      cord: { map: null, bumpMap: null }
    };
    return cachedTextures;
  }
  cachedTextures = {
    skin: buildSkinTextures(THREE),
    mucosa: buildMucosaTextures(THREE),
    scrotum: buildScrotumTextures(THREE),
    testis: buildTestisTextures(THREE),
    epididymis: buildEpididymisTextures(THREE),
    cord: buildCordTextures(THREE)
  };
  return cachedTextures;
}
