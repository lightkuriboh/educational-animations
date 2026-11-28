/**
 * Zero-dependency WebGL2 Renderer, Damped Clinical Lithotomy Camera,
 * Multi-Pass Fresnel Scrotal Transparency, 3D Callout Projection,
 * and Opacity-Aware Anatomical Raycaster.
 */

import {
  clamp,
  lerp,
  mat4Identity,
  mat4Invert,
  mat4LookAt,
  mat4Mul,
  mat4Perspective,
  projectPoint,
  raycastMesh,
  screenToWorldRay,
} from './math.js';
import { BACKDROP_FRAG, BACKDROP_VERT, TISSUE_FRAG, TISSUE_VERT } from './shaders.js';

function compileShader(gl, type, source) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`WebGL2 Shader compile error: ${info}`);
  }
  return sh;
}

function createProgram(gl, vsSource, fsSource) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    throw new Error(`WebGL2 Program link error: ${info}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

export class WebGLAnatomyEngine {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      depth: true,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 is required for real-time 3D anatomical sculpting.');
    }
    this.gl = gl;

    this.backdropProg = createProgram(gl, BACKDROP_VERT, BACKDROP_FRAG);
    this.tissueProg = createProgram(gl, TISSUE_VERT, TISSUE_FRAG);
    this.emptyVAO = gl.createVertexArray();

    this.backdropUniforms = {
      uRenderMode: gl.getUniformLocation(this.backdropProg, 'uRenderMode'),
      uResolution: gl.getUniformLocation(this.backdropProg, 'uResolution'),
    };

    const tp = this.tissueProg;
    this.tissueUniforms = {
      uViewProj: gl.getUniformLocation(tp, 'uViewProj'),
      uModel: gl.getUniformLocation(tp, 'uModel'),
      uCameraPos: gl.getUniformLocation(tp, 'uCameraPos'),
      uRenderMode: gl.getUniformLocation(tp, 'uRenderMode'),
      uProceduralStyle: gl.getUniformLocation(tp, 'uProceduralStyle'),
      uArousal: gl.getUniformLocation(tp, 'uArousal'),
      uStage: gl.getUniformLocation(tp, 'uStage'),
      uSex: gl.getUniformLocation(tp, 'uSex'),
      uScrotalOpacity: gl.getUniformLocation(tp, 'uScrotalOpacity'),
      uCutawayMode: gl.getUniformLocation(tp, 'uCutawayMode'),
      uTransparentPass: gl.getUniformLocation(tp, 'uTransparentPass'),
      uHoveredPartId: gl.getUniformLocation(tp, 'uHoveredPartId'),
      uSelectedPartId: gl.getUniformLocation(tp, 'uSelectedPartId'),
      uHoveredPrimordium: gl.getUniformLocation(tp, 'uHoveredPrimordium'),
    };

    this.modelMatrix = mat4Identity();
    this.projMatrix = new Float32Array(16);
    this.viewMatrix = new Float32Array(16);
    this.viewProjMatrix = new Float32Array(16);
    this.invViewProjMatrix = new Float32Array(16);

    // Clinical Lithotomy Camera State (in cm)
    this.camera = {
      yaw: 0.0,
      pitch: -0.05,
      distance: 26.2,
      target: [0.0, -2.0, 0.4],
      targetGoal: [0.0, -2.0, 0.4],
      yawGoal: 0.0,
      pitchGoal: -0.05,
      distanceGoal: 26.2,
      fov: (35 * Math.PI) / 180,
      eye: [0, -2.0, 26.5],
    };

    this.gpuMeshes = new Map();
    this.orderedMeshKeys = [];

    this.renderState = {
      renderMode: 0,       // 0 = Netter Clinical Atlas, 1 = Embryology Clay
      arousal: 0.0,
      stage: 1.0,
      sex: 1.0,
      scrotalOpacity: 1.0,
      cutawayMode: 0,
      hoveredPartId: 0,
      selectedPartId: 0,
      hoveredPrimordium: 0,
    };

    this.width = 1;
    this.height = 1;
    this.dpr = 1;

    this._initPointerControls();
    this.resize();
  }

  setCameraPreset(presetName, sex = 1.0, stage = 1.0) {
    const isMale = sex > 0.5;
    const isEmbryo = stage < 0.45;
    if (presetName === 'lithotomy') {
      this.camera.yawGoal = 0.0;
      this.camera.pitchGoal = isEmbryo ? -0.02 : -0.05;
      this.camera.distanceGoal = isEmbryo ? 17.5 : isMale ? 26.2 : 21.2;
      this.camera.targetGoal = isEmbryo ? [0.0, -0.8, 0.5] : isMale ? [0.0, -2.1, 0.5] : [0.0, -1.7, 0.4];
    } else if (presetName === 'oblique') {
      this.camera.yawGoal = 0.56;
      this.camera.pitchGoal = 0.12;
      this.camera.distanceGoal = isMale ? 26.0 : 20.5;
      this.camera.targetGoal = isMale ? [0.0, -1.8, 0.8] : [0.0, -1.6, 0.5];
    } else if (presetName === 'perineal') {
      this.camera.yawGoal = 0.0;
      this.camera.pitchGoal = -0.46;
      this.camera.distanceGoal = 22.5;
      this.camera.targetGoal = [0.0, -3.0, 0.1];
    } else if (presetName === 'gonadal') {
      this.camera.yawGoal = 0.24;
      this.camera.pitchGoal = -0.04;
      this.camera.distanceGoal = 17.5;
      this.camera.targetGoal = [0.15, -3.4, 0.6];
    }
  }

  focusPoint(pt, distance = 14.8, yawOffset = null) {
    this.camera.targetGoal = [pt[0], pt[1], pt[2]];
    this.camera.distanceGoal = distance;
    if (yawOffset !== null) {
      this.camera.yawGoal = yawOffset;
    }
  }

  _initPointerControls() {
    const el = this.canvas;
    const pointers = new Map();
    let prevPinchDist = 0;
    let prevMid = [0, 0];
    let downPos = [0, 0];
    let dragged = false;

    el.addEventListener('pointerdown', (e) => {
      // Allow touch/mouse capture on canvas
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });
      if (pointers.size === 1) {
        downPos = [e.clientX, e.clientY];
        dragged = false;
      } else if (pointers.size === 2) {
        const pts = [...pointers.values()];
        prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        prevMid = [(pts[0].x + pts[1].x) * 0.5, (pts[0].y + pts[1].y) * 0.5];
      }
    });

    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;

      if (!pointers.has(e.pointerId)) {
        if (this.onHoverMove) {
          this.onHoverMove(localX, localY);
        }
        return;
      }

      const prev = pointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: prev.button });

      if (Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]) > 5) {
        dragged = true;
      }

      if (pointers.size === 1) {
        const isPan = prev.button === 2 || prev.button === 1 || e.shiftKey;
        if (isPan) {
          const panScale = this.camera.distance * 0.0014;
          const cy = Math.cos(this.camera.yawGoal);
          const sy = Math.sin(this.camera.yawGoal);
          this.camera.targetGoal[0] -= dx * cy * panScale;
          this.camera.targetGoal[2] += dx * sy * panScale;
          this.camera.targetGoal[1] += dy * panScale;
        } else {
          this.camera.yawGoal = clamp(this.camera.yawGoal - dx * 0.0068, -1.35, 1.35);
          this.camera.pitchGoal = clamp(this.camera.pitchGoal + dy * 0.0065, -0.95, 0.88);
        }
      } else if (pointers.size === 2) {
        const pts = [...pointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = [(pts[0].x + pts[1].x) * 0.5, (pts[0].y + pts[1].y) * 0.5];
        if (prevPinchDist > 8) {
          const ratio = prevPinchDist / Math.max(dist, 8);
          this.camera.distanceGoal = clamp(this.camera.distanceGoal * ratio, 8.2, 34.0);
        }
        const panScale = this.camera.distance * 0.0014;
        this.camera.targetGoal[0] -= (mid[0] - prevMid[0]) * panScale;
        this.camera.targetGoal[1] += (mid[1] - prevMid[1]) * panScale;
        prevPinchDist = dist;
        prevMid = mid;
        dragged = true;
      }
    });

    const endPointer = (e) => {
      const wasSingleTap = pointers.size === 1 && !dragged && e.type === 'pointerup' && e.button === 0;
      pointers.delete(e.pointerId);
      if (wasSingleTap && this.onCanvasClick) {
        const rect = el.getBoundingClientRect();
        this.onCanvasClick(e.clientX - rect.left, e.clientY - rect.top);
      }
    };

    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = Math.exp(e.deltaY * 0.0011);
        this.camera.distanceGoal = clamp(this.camera.distanceGoal * factor, 8.2, 34.0);
      },
      { passive: false }
    );
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.dpr = dpr;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  upsertMesh(key, meshData) {
    const gl = this.gl;
    let rec = this.gpuMeshes.get(key);
    const usage = meshData.dynamic !== false ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW;

    if (!rec) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const posBuf = gl.createBuffer();
      const normBuf = gl.createBuffer();
      const uvBuf = gl.createBuffer();
      const colBuf = gl.createBuffer();
      const metaBuf = gl.createBuffer();
      const partBuf = gl.createBuffer();
      const idxBuf = gl.createBuffer();

      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, meshData.positions, usage);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, meshData.normals, usage);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, meshData.uvs, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
      gl.bufferData(gl.ARRAY_BUFFER, meshData.colorRough, usage);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, metaBuf);
      gl.bufferData(gl.ARRAY_BUFFER, meshData.tissueMeta, usage);
      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, partBuf);
      gl.bufferData(gl.ARRAY_BUFFER, meshData.partIds, usage);
      gl.enableVertexAttribArray(5);
      gl.vertexAttribPointer(5, 1, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, meshData.indices, gl.STATIC_DRAW);

      gl.bindVertexArray(null);

      rec = {
        key,
        vao,
        posBuf,
        normBuf,
        uvBuf,
        colBuf,
        metaBuf,
        partBuf,
        idxBuf,
        indexCount: meshData.indices.length,
        indexType: meshData.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
        data: meshData,
      };
      this.gpuMeshes.set(key, rec);
      this.orderedMeshKeys.push(key);
    } else {
      gl.bindBuffer(gl.ARRAY_BUFFER, rec.posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, meshData.positions);

      gl.bindBuffer(gl.ARRAY_BUFFER, rec.normBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, meshData.normals);

      gl.bindBuffer(gl.ARRAY_BUFFER, rec.colBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, meshData.colorRough);

      gl.bindBuffer(gl.ARRAY_BUFFER, rec.metaBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, meshData.tissueMeta);

      gl.bindBuffer(gl.ARRAY_BUFFER, rec.partBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, meshData.partIds);

      rec.data = meshData;
      rec.indexCount = meshData.indices.length;
    }
  }

  updateCamera(dt) {
    const smooth = 1.0 - Math.exp(-Math.min(dt, 0.1) * 11.0);
    const cam = this.camera;
    cam.yaw = lerp(cam.yaw, cam.yawGoal, smooth);
    cam.pitch = lerp(cam.pitch, cam.pitchGoal, smooth);
    cam.distance = lerp(cam.distance, cam.distanceGoal, smooth);
    for (let i = 0; i < 3; i++) {
      cam.target[i] = lerp(cam.target[i], cam.targetGoal[i], smooth);
    }

    const cp = Math.cos(cam.pitch);
    const sp = Math.sin(cam.pitch);
    const cy = Math.cos(cam.yaw);
    const sy = Math.sin(cam.yaw);

    // Smoothly widen & elevate framing during male erection so both scrotal fundus and full erect glans stay comfortably framed!
    const maleErectFraming = this.renderState.arousal * clamp((this.renderState.sex - 0.35) / 0.65, 0, 1);
    const effDist = cam.distance + 10.2 * maleErectFraming;
    const effTargetY = cam.target[1] + 4.85 * maleErectFraming;

    cam.eye[0] = cam.target[0] + effDist * cp * sy;
    cam.eye[1] = effTargetY + effDist * sp;
    cam.eye[2] = cam.target[2] + effDist * cp * cy;

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    // Wider FOV automatically on narrow portrait mobile screens so anatomy never clips horizontally
    const portraitBoost = aspect < 0.85 ? lerp(1.26, 1.0, clamp((aspect - 0.45) / 0.4, 0, 1)) : 1.0;
    mat4Perspective(cam.fov * portraitBoost, aspect, 1.2, 95.0, this.projMatrix);
    mat4LookAt(cam.eye, [cam.target[0], effTargetY, cam.target[2]], [0, 1, 0], this.viewMatrix);
    mat4Mul(this.projMatrix, this.viewMatrix, this.viewProjMatrix);
    mat4Invert(this.viewProjMatrix, this.invViewProjMatrix);
  }

  projectLandmarks(landmarks) {
    const results = [];
    for (const lm of landmarks) {
      if (!lm.visible) continue;
      const proj = projectPoint(lm.position, this.viewProjMatrix, this.width, this.height);
      if (!proj || !proj.visible) continue;
      results.push({
        ...lm,
        screenX: proj.x,
        screenY: proj.y,
        ndcZ: proj.ndcZ,
      });
    }
    return results;
  }

  pickStructure(cssX, cssY) {
    const ray = screenToWorldRay(cssX, cssY, this.width, this.height, this.invViewProjMatrix);
    const st = this.renderState;
    const passThroughScrotum = st.scrotalOpacity < 0.65;

    const cutawayTest = (pt, vertIdx, meta) => {
      if (!meta) return false;
      const scrotalW = meta[vertIdx * 4 + 3];
      if (scrotalW > 0.25 && st.sex > 0.45) {
        if (passThroughScrotum) return true;
        if (st.cutawayMode === 1) {
          // Match GLSL scrotalCutawaySDF
          const ay = 1.15 * st.arousal;
          const dxR = (pt[0] - -1.52) / 1.28;
          const dyR = (pt[1] - (-3.55 + ay)) / 2.55;
          const dzR = (pt[2] - 1.55) / 1.55;
          const dR = Math.hypot(dxR, dyR, dzR) - 1.0;

          const dxL = (pt[0] - 1.56) / 1.28;
          const dyL = (pt[1] - (-4.35 + ay)) / 2.55;
          const dzL = (pt[2] - 1.48) / 1.55;
          const dL = Math.hypot(dxL, dyL, dzL) - 1.0;

          const dEllip = Math.min(dR, dL);
          const midlineGuard = 0.34 - Math.abs(pt[0]);
          if (Math.max(dEllip, midlineGuard) < 0.0) return true;
        }
      }
      return false;
    };

    let bestHit = null;
    for (const key of this.orderedMeshKeys) {
      const rec = this.gpuMeshes.get(key);
      const m = rec.data;
      if (!m.visible) continue;
      // Internal male structures are only pickable when visible (male/primordial + translucent or cutaway)
      if (m.isInternalScrotal && st.scrotalOpacity >= 0.92 && st.cutawayMode === 0) {
        continue;
      }
      const hit = raycastMesh(ray.origin, ray.dir, m, {
        maxDistance: bestHit ? bestHit.distance : Infinity,
        cutawayTest: m.hasScrotalRegion ? cutawayTest : null,
      });
      if (hit && (!bestHit || hit.distance < bestHit.distance)) {
        bestHit = { ...hit, meshKey: key };
      }
    }
    return bestHit;
  }

  render(dt = 0.016) {
    const gl = this.gl;
    this.updateCamera(dt);

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    // 1. Studio Parchment Backdrop
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.backdropProg);
    gl.uniform1i(this.backdropUniforms.uRenderMode, this.renderState.renderMode);
    gl.uniform2f(this.backdropUniforms.uResolution, this.canvas.width, this.canvas.height);
    gl.bindVertexArray(this.emptyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Opaque Anatomical Structures Pass
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);

    const st = this.renderState;
    const u = this.tissueUniforms;
    gl.useProgram(this.tissueProg);
    gl.uniformMatrix4fv(u.uViewProj, false, this.viewProjMatrix);
    gl.uniformMatrix4fv(u.uModel, false, this.modelMatrix);
    gl.uniform3fv(u.uCameraPos, this.camera.eye);
    gl.uniform1i(u.uRenderMode, st.renderMode);
    gl.uniform1f(u.uArousal, st.arousal);
    gl.uniform1f(u.uStage, st.stage);
    gl.uniform1f(u.uSex, st.sex);
    gl.uniform1f(u.uScrotalOpacity, st.scrotalOpacity);
    gl.uniform1i(u.uCutawayMode, st.cutawayMode);
    gl.uniform1i(u.uTransparentPass, 0);
    gl.uniform1i(u.uHoveredPartId, st.hoveredPartId);
    gl.uniform1i(u.uSelectedPartId, st.selectedPartId);
    gl.uniform1i(u.uHoveredPrimordium, st.hoveredPrimordium);

    for (const key of this.orderedMeshKeys) {
      const rec = this.gpuMeshes.get(key);
      const m = rec.data;
      if (!m.visible) continue;
      // Skip internal gonadal meshes if scrotum is 100% opaque and cutaway is off (saves fillrate + zero z-poke)
      if (m.isInternalScrotal && st.scrotalOpacity >= 0.995 && st.cutawayMode === 0 && st.sex > 0.55 && st.stage > 0.72) {
        continue;
      }

      if (m.twoSided || (m.hasScrotalRegion && st.cutawayMode === 1)) {
        gl.disable(gl.CULL_FACE);
      } else {
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
      }

      gl.uniform1i(u.uProceduralStyle, m.proceduralStyle || 0);
      gl.bindVertexArray(rec.vao);
      gl.drawElements(gl.TRIANGLES, rec.indexCount, rec.indexType, 0);
    }

    // 3. Fresnel-Weighted Two-Pass Scrotal Wall Transparency (Back-faces then Front-faces)
    const needsTranslucentPass = st.scrotalOpacity < 0.985 && st.scrotalOpacity > 0.015 && st.sex > 0.35;
    if (needsTranslucentPass) {
      const pelvicRec = this.gpuMeshes.get('pelvis_continuum');
      if (pelvicRec && pelvicRec.data.visible) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.enable(gl.CULL_FACE);

        gl.uniform1i(u.uTransparentPass, 1);
        gl.uniform1i(u.uProceduralStyle, 0);
        gl.bindVertexArray(pelvicRec.vao);

        // Pass 3A: Back faces of translucent scrotal sac
        gl.cullFace(gl.FRONT);
        gl.drawElements(gl.TRIANGLES, pelvicRec.indexCount, pelvicRec.indexType, 0);

        // Pass 3B: Front faces of translucent scrotal sac
        gl.cullFace(gl.BACK);
        gl.drawElements(gl.TRIANGLES, pelvicRec.indexCount, pelvicRec.indexType, 0);

        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    gl.bindVertexArray(null);
  }
}
