/**
 * Netter Clinical Atlas & Embryology Clay Material System
 * Features:
 *  - Warm subsurface-scattering (pseudo-SSS) wrap illumination & Netter rim shading
 *  - Dynamic Fresnel-weighted scrotal transparency so the scrotal silhouette stays
 *    readable even at low opacity while clearly revealing the separated internal testicles
 *  - Per-tissue vertex color modulation (anatomical pigmentation, mucosal blush, cavity AO)
 */
import { TISSUE_COLORS, EMISSIVE_BASE } from '../config.js';
import { getAnatomicalTextures } from './textures.js';

export const MAT = { atlas: {}, clay: {} };
export const EXTRA_MATS = {
  pelvisAtlas: null,
  pelvisClay: null,
  labiaMajoraAtlas: null,
  hoodAtlas: null,
  hoodClay: null,
  epididymisAtlas: null,
  epididymisClay: null,
  cordAtlas: null,
  cordClay: null,
  septum: null,
  urethraLumen: null
};

/**
 * Inject soft organic subsurface-wrap & subtle Netter anatomical sepia contour rim into MeshStandardMaterial
 */
function enhanceNetterShader(mat, options = {}) {
  const {
    sssColor = [0.76, 0.24, 0.16],
    sssStrength = 0.22,
    inkStrength = 0.16,
    fresnelShell = false
  } = options;

  mat.userData.shaderUniforms = {
    uSssStrength: { value: sssStrength },
    uInkStrength: { value: inkStrength },
    uFresnelShell: { value: fresnelShell ? 1.0 : 0.0 },
    uShellOpacity: { value: 1.0 }
  };

  mat.onBeforeCompile = shader => {
    shader.uniforms.uSssStrength = mat.userData.shaderUniforms.uSssStrength;
    shader.uniforms.uInkStrength = mat.userData.shaderUniforms.uInkStrength;
    shader.uniforms.uFresnelShell = mat.userData.shaderUniforms.uFresnelShell;
    shader.uniforms.uShellOpacity = mat.userData.shaderUniforms.uShellOpacity;

    shader.fragmentShader =
      `uniform float uSssStrength;\nuniform float uInkStrength;\nuniform float uFresnelShell;\nuniform float uShellOpacity;\n` +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      vec3 viewDirN = normalize(vViewPosition);
      float ndotv = clamp(abs(dot(normalize(normal), viewDirN)), 0.0, 1.0);
      float rim = pow(1.0 - ndotv, 2.4);

      // Warm organic subsurface scattering glow in mid-grazing angles
      vec3 sssTint = vec3(${sssColor[0].toFixed(3)}, ${sssColor[1].toFixed(3)}, ${sssColor[2].toFixed(3)});
      gl_FragColor.rgb += sssTint * uSssStrength * (0.28 + 0.72 * rim) * (1.0 - 0.45 * rim);

      // Subtle Netter sepia-umber ink edge definition at extreme silhouette
      float inkMask = smoothstep(0.58, 0.94, rim);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.46, 0.28, 0.24), inkMask * uInkStrength);

      // Fresnel-modulated anatomical glass/overlay cutaway for transparent scrotum
      if (uFresnelShell > 0.5 && uShellOpacity < 0.985) {
        float edgeBoost = mix(uShellOpacity * 0.72, clamp(uShellOpacity + 0.34, 0.0, 0.85), pow(1.0 - ndotv, 1.75));
        gl_FragColor.a = uShellOpacity <= 0.01 ? 0.0 : clamp(edgeBoost, 0.0, 1.0);
      }
      #include <dithering_fragment>
      `
    );
  };
  return mat;
}

export function initMaterials(THREE) {
  const tex = getAnatomicalTextures(THREE);

  // 1. Pelvis / Perineum backdrop material (with vertex color + radial edge alpha fade)
  EXTRA_MATS.pelvisAtlas = enhanceNetterShader(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: tex.skin.map,
      bumpMap: tex.skin.bumpMap,
      bumpScale: 0.012,
      roughness: 0.62,
      metalness: 0.0,
      transparent: true,
      depthWrite: true,
      side: THREE.FrontSide
    }),
    { sssColor: [0.68, 0.22, 0.14], sssStrength: 0.09, inkStrength: 0.08 }
  );

  // Inject vertex alpha fade via custom attribute 'aEdgeAlpha' on pelvis materials
  const addEdgeAlpha = mat => {
    const prevCompile = mat.onBeforeCompile;
    mat.onBeforeCompile = shader => {
      if (prevCompile) prevCompile(shader);
      shader.vertexShader =
        `attribute float aEdgeAlpha;\nvarying float vEdgeAlpha;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\nvEdgeAlpha = aEdgeAlpha;`
        );
      shader.fragmentShader =
        `varying float vEdgeAlpha;\n` +
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `gl_FragColor.a *= vEdgeAlpha;\n#include <dithering_fragment>`
        );
    };
    return mat;
  };
  addEdgeAlpha(EXTRA_MATS.pelvisAtlas);

  EXTRA_MATS.pelvisClay = addEdgeAlpha(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.74,
      metalness: 0.02,
      transparent: true,
      depthWrite: true,
      side: THREE.FrontSide
    })
  );

  // 2. Genital Tubercle (Glans & Shaft / Clitoris)
  MAT.atlas.genitalTubercle = enhanceNetterShader(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: tex.skin.map,
      bumpMap: tex.skin.bumpMap,
      bumpScale: 0.014,
      roughness: 0.38,
      metalness: 0.0,
      emissive: new THREE.Color('#8B5CF6'),
      emissiveIntensity: EMISSIVE_BASE.atlas
    }),
    { sssColor: [0.74, 0.18, 0.16], sssStrength: 0.13, inkStrength: 0.20 }
  );

  MAT.clay.genitalTubercle = new THREE.MeshStandardMaterial({
    color: new THREE.Color(TISSUE_COLORS.genitalTubercle.clay),
    roughness: 0.62,
    metalness: 0.04,
    emissive: new THREE.Color(TISSUE_COLORS.genitalTubercle.clay),
    emissiveIntensity: EMISSIVE_BASE.clay
  });

  // Clitoral hood shares genitalTubercle homology highlighting
  EXTRA_MATS.hoodAtlas = MAT.atlas.genitalTubercle;
  EXTRA_MATS.hoodClay = MAT.clay.genitalTubercle;

  // 3. Urogenital Folds (Labia Minora / Ventral Raphe)
  MAT.atlas.urogenitalFolds = enhanceNetterShader(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: tex.mucosa.map,
      bumpMap: tex.mucosa.bumpMap,
      bumpScale: 0.012,
      roughness: 0.30,
      metalness: 0.0,
      side: THREE.DoubleSide,
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: EMISSIVE_BASE.atlas
    }),
    { sssColor: [0.78, 0.16, 0.20], sssStrength: 0.16, inkStrength: 0.20 }
  );

  MAT.clay.urogenitalFolds = new THREE.MeshStandardMaterial({
    color: new THREE.Color(TISSUE_COLORS.urogenitalFolds.clay),
    roughness: 0.62,
    metalness: 0.04,
    side: THREE.DoubleSide,
    emissive: new THREE.Color(TISSUE_COLORS.urogenitalFolds.clay),
    emissiveIntensity: EMISSIVE_BASE.clay
  });

  // 4a. Labia Majora / Week 7 Labioscrotal Swellings (Smooth natural cutaneous skin — NO scrotal rugae!)
  EXTRA_MATS.labiaMajoraAtlas = enhanceNetterShader(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: tex.skin.map,
      bumpMap: tex.skin.bumpMap,
      bumpScale: 0.012,
      roughness: 0.54,
      metalness: 0.0,
      emissive: new THREE.Color('#10B981'),
      emissiveIntensity: EMISSIVE_BASE.atlas
    }),
    { sssColor: [0.70, 0.22, 0.14], sssStrength: 0.11, inkStrength: 0.18 }
  );

  // 4b. Male Scrotum (Dynamic dartos rugae + Fresnel translucent cutaway shell)
  MAT.atlas.labioscrotalSwellings = enhanceNetterShader(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: tex.scrotum.map,
      bumpMap: tex.scrotum.bumpMap,
      bumpScale: 0.022,
      roughness: 0.56,
      metalness: 0.0,
      emissive: new THREE.Color('#10B981'),
      emissiveIntensity: EMISSIVE_BASE.atlas
    }),
    { sssColor: [0.68, 0.22, 0.14], sssStrength: 0.11, inkStrength: 0.18, fresnelShell: true }
  );

  MAT.clay.labioscrotalSwellings = enhanceNetterShader(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(TISSUE_COLORS.labioscrotalSwellings.clay),
      bumpMap: tex.scrotum.bumpMap,
      bumpScale: 0.012,
      roughness: 0.65,
      metalness: 0.04,
      emissive: new THREE.Color(TISSUE_COLORS.labioscrotalSwellings.clay),
      emissiveIntensity: EMISSIVE_BASE.clay
    }),
    { sssColor: [0.1, 0.45, 0.32], sssStrength: 0.06, inkStrength: 0.0, fresnelShell: true }
  );

  // 5. Urogenital Sinus (Vestibule, Urethral Papilla, Vaginal Introitus / Spongy Urethra)
  MAT.atlas.urogenitalSinus = enhanceNetterShader(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: tex.mucosa.map,
      bumpMap: tex.mucosa.bumpMap,
      bumpScale: 0.010,
      roughness: 0.22,
      metalness: 0.0,
      side: THREE.DoubleSide,
      emissive: new THREE.Color('#64748B'),
      emissiveIntensity: EMISSIVE_BASE.atlas
    }),
    { sssColor: [0.86, 0.14, 0.22], sssStrength: 0.24, inkStrength: 0.12 }
  );

  MAT.clay.urogenitalSinus = new THREE.MeshStandardMaterial({
    color: new THREE.Color(TISSUE_COLORS.urogenitalSinus.clay),
    roughness: 0.58,
    metalness: 0.04,
    side: THREE.DoubleSide,
    emissive: new THREE.Color(TISSUE_COLORS.urogenitalSinus.clay),
    emissiveIntensity: EMISSIVE_BASE.clay
  });

  // 6. Male Testis (Separated Tunica Albuginea Mesh — pearlescent bluish-ivory with capsular vessels)
  MAT.atlas.testes = enhanceNetterShader(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.testis.map,
      bumpMap: tex.testis.bumpMap,
      bumpScale: 0.010,
      roughness: 0.24,
      metalness: 0.02,
      emissive: new THREE.Color('#06B6D4'),
      emissiveIntensity: EMISSIVE_BASE.atlas
    }),
    { sssColor: [0.68, 0.72, 0.85], sssStrength: 0.16, inkStrength: 0.20 }
  );

  MAT.clay.testes = new THREE.MeshStandardMaterial({
    color: new THREE.Color(TISSUE_COLORS.testes.clay),
    roughness: 0.48,
    metalness: 0.05,
    emissive: new THREE.Color(TISSUE_COLORS.testes.clay),
    emissiveIntensity: EMISSIVE_BASE.clay
  });

  // Epididymis (rosy-tan lobulated coiled tubules hugging each testis)
  EXTRA_MATS.epididymisAtlas = enhanceNetterShader(
    new THREE.MeshStandardMaterial({
      color: 0xf4dcd0,
      map: tex.epididymis.map,
      bumpMap: tex.epididymis.bumpMap,
      bumpScale: 0.022,
      roughness: 0.42,
      metalness: 0.0,
      emissive: new THREE.Color('#06B6D4'),
      emissiveIntensity: EMISSIVE_BASE.atlas
    }),
    { sssColor: [0.85, 0.36, 0.28], sssStrength: 0.20, inkStrength: 0.20 }
  );

  EXTRA_MATS.epididymisClay = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    roughness: 0.55,
    metalness: 0.04,
    emissive: new THREE.Color('#06B6D4'),
    emissiveIntensity: EMISSIVE_BASE.clay
  });

  // Spermatic Cord (ductus deferens + pampiniform plexus + cremasteric fascia)
  EXTRA_MATS.cordAtlas = enhanceNetterShader(
    new THREE.MeshStandardMaterial({
      color: 0xe6c8ba,
      map: tex.cord.map,
      bumpMap: tex.cord.bumpMap,
      bumpScale: 0.018,
      roughness: 0.48,
      metalness: 0.0,
      emissive: new THREE.Color('#06B6D4'),
      emissiveIntensity: EMISSIVE_BASE.atlas
    }),
    { sssColor: [0.72, 0.32, 0.36], sssStrength: 0.16, inkStrength: 0.18 }
  );

  EXTRA_MATS.cordClay = new THREE.MeshStandardMaterial({
    color: 0x0891b2,
    roughness: 0.58,
    metalness: 0.04,
    emissive: new THREE.Color('#06B6D4'),
    emissiveIntensity: EMISSIVE_BASE.clay
  });

  // Internal Median Scrotal Septum (visible subtly when scrotal opacity is reduced)
  EXTRA_MATS.septum = new THREE.MeshStandardMaterial({
    color: 0xd8a898,
    roughness: 0.62,
    metalness: 0.0,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  // Internal Spongy Urethra Lumen (visible when scrotal opacity is low or sinus highlighted)
  EXTRA_MATS.urethraLumen = new THREE.MeshStandardMaterial({
    color: 0xc24864,
    roughness: 0.32,
    metalness: 0.0,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    emissive: new THREE.Color('#9f1239'),
    emissiveIntensity: 0.12
  });

  return { MAT, EXTRA_MATS };
}
