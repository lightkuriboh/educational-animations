/**
 * WebGL2 (#version 300 es) Shaders for Frank H. Netter Clinical Atlas Rendering:
 * - Studio warm parchment radial backdrop with subtle paper grain
 * - Pre-integrated skin subsurface scattering (wrap diffuse + hemoglobin terminator scatter)
 * - Dual-lobe mucosal specular sheen (hydrated vestibule, glans clitoridis, urethral meatus)
 * - Procedural dartos scrotal rugae, tunica albuginea branching vessels, & epididymal lobules
 * - Embryology Clay homology mode & Fresnel-weighted Scrotal Cutaway / Translucency
 */

export const BACKDROP_VERT = `#version 300 es
precision highp float;
out vec2 vUV;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUV = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.9999, 1.0);
}
`;

export const BACKDROP_FRAG = `#version 300 es
precision highp float;
in vec2 vUV;
uniform int uRenderMode; // 0 = Netter Clinical Atlas, 1 = Embryology Clay
uniform vec2 uResolution;
out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 aspectUV = (vUV - 0.5) * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
  float r = length(aspectUV);

  // Warm Netter parchment vs Museum clay studio backdrop
  vec3 centerCol = (uRenderMode == 0)
    ? vec3(0.972, 0.949, 0.906)  // Warm cream vellum (#F8F2E7)
    : vec3(0.948, 0.936, 0.914); // Museum alabaster paper

  vec3 edgeCol = (uRenderMode == 0)
    ? vec3(0.882, 0.835, 0.762)  // Warm antique parchment margin
    : vec3(0.845, 0.826, 0.795);

  float vig = smoothstep(0.12, 0.95, r);
  vec3 col = mix(centerCol, edgeCol, vig);

  // Subtle fine paper fiber texture
  float grain = (hash21(gl_FragCoord.xy * 0.65) - 0.5) * 0.012;
  col += grain;

  fragColor = vec4(col, 1.0);
}
`;

export const TISSUE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUV;
layout(location = 3) in vec4 aColorRough; // rgb: resting linear/sRGB albedo, a: roughness
layout(location = 4) in vec4 aTissueMeta; // x: primordiumId, y: vascularity, z: cavityAO, w: scrotalWeight / detail
layout(location = 5) in float aPartId;

uniform mat4 uViewProj;
uniform mat4 uModel;

out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUV;
out vec4 vColorRough;
out vec4 vTissueMeta;
flat out int vPartId;
out float vPartIdSmooth;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel) * aNormal);
  vUV = aUV;
  vColorRough = aColorRough;
  vTissueMeta = aTissueMeta;
  vPartId = int(floor(aPartId + 0.5));
  vPartIdSmooth = aPartId;
  gl_Position = uViewProj * wp;
}
`;

export const TISSUE_FRAG = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUV;
in vec4 vColorRough;
in vec4 vTissueMeta;
flat in int vPartId;
in float vPartIdSmooth;

uniform vec3 uCameraPos;
uniform int uRenderMode;       // 0 = Netter Clinical Atlas, 1 = Embryology Clay
uniform int uProceduralStyle;  // 0 = Skin/Mucosa/Scrotum, 1 = Tunica Albuginea, 2 = Epididymis, 3 = Spermatic Cord, 4 = Septum/Internal
uniform float uArousal;        // 0..1 effective physiological vasocongestion
uniform float uStage;          // 0..1 Week 7 -> Adult
uniform float uSex;            // 0 = 46,XX, 1 = 46,XY
uniform float uScrotalOpacity; // 0..1
uniform int uCutawayMode;      // 0 = Off, 1 = Bilateral Anterolateral Window
uniform int uTransparentPass;  // 0 = Opaque pass, 1 = Scrotal Fresnel transparent pass
uniform int uHoveredPartId;
uniform int uSelectedPartId;
uniform int uHoveredPrimordium;

out vec4 fragColor;

/* --- 3D Value Noise & FBM for Organic Tissue Micro-Detail --- */
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float vnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * 2.07 + vec3(13.1, 7.7, 5.3);
    a *= 0.5;
  }
  return v;
}

/* --- Primordium Clay Palette for Homology Mode --- */
vec3 getClayColor(int primId) {
  if (primId == 1) return vec3(0.84, 0.42, 0.33); // Genital Tubercle: Terracotta Coral
  if (primId == 2) return vec3(0.85, 0.65, 0.27); // Urogenital Folds: Warm Ochre Gold
  if (primId == 3) return vec3(0.37, 0.61, 0.50); // Labioscrotal Swellings: Sage Viridian
  if (primId == 4) return vec3(0.32, 0.51, 0.73); // Urogenital Sinus: Cerulean Slate
  if (primId == 5) return vec3(0.57, 0.39, 0.68); // Gonad / Mesonephric / Cord: Royal Plum
  return vec3(0.87, 0.83, 0.77);                  // Somatic Pelvis: Warm Museum Clay
}

/* --- Cutaway Window Signed Distance Function --- */
float scrotalCutawaySDF(vec3 p) {
  // Two clean anatomical inspection windows on the anterior-lateral walls of R (-X) & L (+X) hemiscrota
  // Leaves the median scrotal raphe/septum bridge intact (|x| > 0.36 cm) for unmistakable Netter cutaway clarity!
  vec3 cR = vec3(-1.52, -3.55 + 1.15 * uArousal, 1.55);
  vec3 cL = vec3( 1.56, -4.35 + 1.15 * uArousal, 1.48);
  vec3 rad = vec3(1.28, 2.55, 1.55);
  float dR = length((p - cR) / rad) - 1.0;
  float dL = length((p - cL) / rad) - 1.0;
  float dEllip = min(dR, dL);
  // Keep midline raphe strip |x| < 0.34 cm intact
  float midlineGuard = 0.34 - abs(p.x);
  return max(dEllip, midlineGuard);
}

void main() {
  float scrotalW = vTissueMeta.w;
  int primId = int(floor(vTissueMeta.x + 0.5));
  float vascularity = vTissueMeta.y;
  float cavityAO = clamp(vTissueMeta.z, 0.06, 1.0);

  // Outer pelvic vignette fade into warm parchment studio backdrop
  float radialPelvis = length(vec2(vWorldPos.x * 0.088, (vWorldPos.y + 1.2) * 0.094));
  if (uProceduralStyle == 0 && radialPelvis > 1.04) {
    discard;
  }

  // Handle Cutaway window clipping on Scrotal Wall
  float cutDist = 1.0;
  bool isCutRim = false;
  if (uProceduralStyle == 0 && scrotalW > 0.22 && uCutawayMode == 1 && uSex > 0.45) {
    cutDist = scrotalCutawaySDF(vWorldPos);
    if (cutDist < 0.0) {
      discard;
    }
    if (cutDist < 0.11) {
      isCutRim = true;
    }
  }

  // Pass separation when scrotal wall is translucent
  bool scrotumIsTranslucent = (uScrotalOpacity < 0.985) && (uSex > 0.35);
  if (uProceduralStyle == 0 && scrotumIsTranslucent) {
    if (uTransparentPass == 0 && scrotalW > 0.12) {
      discard;
    }
    if (uTransparentPass == 1 && scrotalW <= 0.12) {
      discard;
    }
  }

  // Base normal (flip on backfaces for clean two-sided scrotal cutaway/translucency)
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) {
    N = -N;
  }
  vec3 V = normalize(uCameraPos - vWorldPos);

  vec3 baseCol = vColorRough.rgb;
  float roughness = vColorRough.a;
  float sssStrength = 0.48;
  float wetCoat = 0.0;

  /* --- Procedural Tissue Micro-Relief & Optical Differentiation --- */
  if (uProceduralStyle == 0) {
    // 1. Dermal micro-grain
    vec3 gPos = vWorldPos * 14.0;
    float skinGrain = fbm(gPos) - 0.5;
    vec3 dN = vec3(
      vnoise(gPos + vec3(0.2, 0.0, 0.0)) - vnoise(gPos - vec3(0.2, 0.0, 0.0)),
      vnoise(gPos + vec3(0.0, 0.2, 0.0)) - vnoise(gPos - vec3(0.0, 0.2, 0.0)),
      vnoise(gPos + vec3(0.0, 0.0, 0.2)) - vnoise(gPos - vec3(0.0, 0.0, 0.2))
    );
    N = normalize(N + dN * 0.055 * (1.0 - vascularity * 0.5));

    // 2. Scrotal Dartos Transverse Corrugated Rugae (only in 46,XY scrotal territory, never on female labia majora!)
    float rugaeMask = scrotalW * smoothstep(0.35, 0.85, uSex) * smoothstep(0.25, 0.85, uStage);
    if (rugaeMask > 0.01) {
      float dartosTight = 1.0 + 0.95 * uArousal;
      // Transverse wrinkles curving out from median raphe
      float warp = fbm(vWorldPos * 2.6) * 1.4;
      float wavePhase = (vWorldPos.y * 8.5 * dartosTight) + abs(vWorldPos.x) * 2.2 + warp;
      float ruga = sin(wavePhase);
      float rugaDeriv = cos(wavePhase) * 8.5 * dartosTight;
      // Suppress right on the midline raphe ridge so the raphe stands out cleanly
      float offRaphe = smoothstep(0.06, 0.32, abs(vWorldPos.x + 0.05));
      float rugaStrength = rugaeMask * offRaphe * (0.11 + 0.09 * uArousal);
      N = normalize(N + vec3(0.0, rugaDeriv * 0.018 * rugaStrength, (1.0 - abs(ruga)) * 0.08 * rugaStrength));
      // Warm hemoglobin tint inside rugae furrows
      float furrow = clamp(-ruga * 0.5 + 0.5, 0.0, 1.0);
      baseCol = mix(baseCol, baseCol * vec3(0.84, 0.68, 0.66), furrow * rugaeMask * offRaphe * (0.22 + 0.14 * uArousal));
      roughness = clamp(roughness + furrow * 0.06 * rugaeMask, 0.08, 0.85);
    }

    // 3. Vascular Arousal Blush (NO -> cGMP vasocongestion) & Mucosal Lubrication
    if (vascularity > 0.02) {
      vec3 engorgedTint = mix(
        vec3(0.76, 0.34, 0.35), // Rich arterial rose
        vec3(0.58, 0.16, 0.23), // Deep engorged burgundy-plum (sex-skin / glans plateau)
        smoothstep(0.35, 1.0, vascularity)
      );
      float blushAmt = vascularity * uArousal * (0.42 + 0.28 * vascularity);
      baseCol = mix(baseCol, engorgedTint, clamp(blushAmt, 0.0, 0.78));

      // Wet mucosal tear-film coat on vestibule, introitus, urethral papilla, glans clitoridis, meatus
      float isMucosa = smoothstep(0.55, 0.92, vascularity);
      wetCoat = isMucosa * (0.48 + 0.52 * uArousal);
      roughness = mix(roughness, mix(0.19, 0.085, uArousal), isMucosa);
      sssStrength = mix(0.48, 0.68, vascularity);
    }

    // Dartos muscular cut-rim coloration on Cutaway edge
    if (isCutRim && uRenderMode == 0) {
      float innerLayer = smoothstep(0.11, 0.02, cutDist);
      // Outer dermis -> reddish dartos smooth muscle -> pale parietal tunica vaginalis
      vec3 dartosMuscle = vec3(0.74, 0.31, 0.30);
      baseCol = mix(baseCol, dartosMuscle, innerLayer * 0.82);
      roughness = 0.34;
    }

    // Back-face inside scrotal pouch = glistening serous parietal tunica vaginalis
    if (!gl_FrontFacing && scrotalW > 0.2 && uRenderMode == 0) {
      baseCol = mix(baseCol, vec3(0.83, 0.62, 0.63), 0.55);
      roughness = 0.26;
      wetCoat = 0.35;
    }
  } else if (uProceduralStyle == 1) {
    // TUNICA ALBUGINEA OF TESTIS: Pearlescent bluish-ivory collagen + fine branching capsular vessels
    sssStrength = 0.26;
    wetCoat = 0.42; // Glistening visceral tunica vaginalis mesothelium
    roughness = 0.25;

    // Procedural branching capsular micro-vessels (tunica vasculosa shining through)
    vec3 vp = vWorldPos * 3.4;
    float v1 = abs(vnoise(vp * vec3(1.2, 0.8, 1.2) + fbm(vp * 1.8) * 1.35) - 0.5);
    float v2 = abs(vnoise(vp * 2.3 + vec3(4.2, 1.7, 8.1) + fbm(vp * 2.6) * 0.9) - 0.5);
    float vessel = smoothstep(0.036, 0.005, v1) * 0.72 + smoothstep(0.028, 0.004, v2) * 0.45;
    vec3 vesselCol = mix(vec3(0.68, 0.16, 0.20), vec3(0.28, 0.34, 0.58), smoothstep(0.3, 0.7, vnoise(vp)));
    baseCol = mix(baseCol, vesselCol, clamp(vessel * (0.58 + 0.28 * uArousal), 0.0, 0.78));

    // Pearlescent bluish-opalescent grazing sheen
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    baseCol = mix(baseCol, vec3(0.82, 0.88, 0.95), fres * 0.38);
  } else if (uProceduralStyle == 2) {
    // EPIDIDYMIS: Finely coiled ductus epididymidis lobular convolutions
    sssStrength = 0.45;
    wetCoat = 0.28;
    float coil = sin(vUV.y * 68.0 + sin(vUV.x * 18.0) * 2.6) * 0.5 + 0.5;
    float lobule = sin(vUV.y * 16.0) * 0.5 + 0.5;
    N = normalize(N + vec3(cos(vUV.x * 18.0) * 0.08, cos(vUV.y * 68.0) * 0.14, 0.0));
    baseCol = mix(baseCol * vec3(0.88, 0.76, 0.74), baseCol * 1.06, coil * 0.65 + lobule * 0.35);
    roughness = 0.34;
  } else if (uProceduralStyle == 3) {
    // SPERMATIC CORD (Vas deferens / Pampiniform plexus / Cremasteric fibers)
    sssStrength = 0.38;
    wetCoat = 0.24;
    float striation = sin(vUV.x * 28.0 + vUV.y * 8.0) * 0.04;
    baseCol += striation;
  } else if (uProceduralStyle == 4) {
    // MEDIAN SCROTAL SEPTUM & INTERNAL CORPUS SPONGIOSUM / SPONGY URETHRA
    sssStrength = 0.52;
    wetCoat = 0.32;
  }

  /* --- Override Albedo & Roughness in Embryology Clay Mode --- */
  if (uRenderMode == 1) {
    baseCol = getClayColor(primId);
    roughness = 0.58;
    sssStrength = 0.20;
    wetCoat = 0.04;
  }

  /* --- Studio Three-Point Clinical Lithotomy Lighting (Netter 3/4 Chiaroscuro Modeling) --- */
  vec3 Lkey = normalize(vec3(-0.44, 0.54, 0.72));  // Classic upper-left 3/4 modeling light for crisp labial & coronal relief
  vec3 Lfill = normalize(vec3(0.56, -0.24, 0.79)); // Soft warm-neutral right-inferior fill
  vec3 Lrim = normalize(vec3(0.0, 0.75, -0.66));   // Subtle superior rim separating contours

  float ndlKey = dot(N, Lkey);
  float ndlFill = dot(N, Lfill);

  // Pre-integrated wrap diffuse + warm hemoglobin terminator subsurface scatter
  float wrap = (uRenderMode == 0) ? 0.38 : 0.18;
  float diffKey = clamp((ndlKey + wrap) / (1.0 + wrap), 0.0, 1.0);
  float diffFill = clamp((ndlFill + 0.35) / 1.35, 0.0, 1.0);

  // Mid-terminator blood scatter band (prevents cold grey shadows on skin/mucosa!)
  float sssBand = exp(-pow((ndlKey + 0.08) / 0.38, 2.0)) * sssStrength;
  vec3 sssTint = mix(vec3(0.90, 0.28, 0.18), vec3(0.75, 0.12, 0.20), vascularity * uArousal);

  // Thin-fold back-translucency (labia minora, frenulum, dartos sac)
  float backLight = pow(clamp(dot(-Lkey, V), 0.0, 1.0), 2.5) * (0.15 + 0.22 * vascularity) * sssStrength;

  // Hemisphere studio ambient (warm cream ceiling + warm perineal bounce)
  vec3 hemiAmb = mix(vec3(0.58, 0.47, 0.44), vec3(0.97, 0.94, 0.90), N.y * 0.5 + 0.5);
  // Warm hemoglobin cavity ambient occlusion (creases tint warm sienna/crimson, never dirty black!)
  vec3 aoColor = (uRenderMode == 0)
    ? mix(vec3(0.46, 0.21, 0.20), vec3(1.0), cavityAO)
    : vec3(mix(0.42, 1.0, cavityAO));

  vec3 lit = baseCol * (
    hemiAmb * 0.44 * aoColor +
    vec3(1.00, 0.97, 0.93) * diffKey * 0.68 * mix(0.35, 1.0, cavityAO) +
    vec3(0.88, 0.91, 0.96) * diffFill * 0.24 * cavityAO
  );

  if (uRenderMode == 0) {
    lit += baseCol * sssTint * (sssBand * 0.34 + backLight * 0.28) * mix(0.4, 1.0, cavityAO);
  }

  /* --- Dual-Lobe Specular (Dermal Satin + Hydrated Mucosal Coat), Occluded in Deep Cavities --- */
  float specOcc = smoothstep(0.12, 0.72, cavityAO);
  vec3 Hkey = normalize(Lkey + V);
  vec3 Hfill = normalize(Lfill + V);
  float ndhKey = max(dot(N, Hkey), 0.0);
  float ndhFill = max(dot(N, Hfill), 0.0);

  float shininess = mix(180.0, 9.0, roughness * roughness);
  float normFactor = (shininess + 8.0) / 25.1327;
  float specBase = normFactor * pow(ndhKey, shininess) * 0.032 +
                   normFactor * pow(ndhFill, shininess * 0.7) * 0.012;

  // Hydrated clear mucosal/serous specular coat
  float coatShiny = mix(160.0, 420.0, uArousal);
  float specCoat = wetCoat * ((coatShiny + 8.0) / 25.1327) * (
    pow(ndhKey, coatShiny) * 0.048 +
    pow(ndhFill, coatShiny * 0.65) * 0.022
  );

  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.4) * max(dot(N, Lrim), 0.0) * 0.10 * specOcc;
  lit += (specBase + specCoat) * specOcc * vec3(1.0, 0.98, 0.96) + rim * vec3(0.98, 0.93, 0.88);

  /* --- Subtle Frank H. Netter Gouache Ink-Wash Contour Accent --- */
  float grazing = 1.0 - abs(dot(N, V));
  vec3 inkCol = (uRenderMode == 0) ? vec3(0.32, 0.19, 0.16) : vec3(0.28, 0.25, 0.22);
  float inkLine = smoothstep(0.64, 0.96, grazing) * 0.26;
  lit = mix(lit, lit * inkCol * 1.45, inkLine);

  /* --- Interactive Hover / Selection / Homology Matrix Highlight --- */
  bool isSelected = (uSelectedPartId > 0 && vPartId == uSelectedPartId);
  bool isHovered = (uHoveredPartId > 0 && vPartId == uHoveredPartId);
  bool isHomologyHover = (uHoveredPrimordium > 0 && primId == uHoveredPrimordium);

  if (isSelected || isHovered || isHomologyHover) {
    float rimPulse = pow(1.0 - abs(dot(N, V)), 2.0);
    vec3 hiCol = isSelected
      ? vec3(0.98, 0.78, 0.32)
      : (isHomologyHover ? getClayColor(primId) * 1.25 : vec3(1.0, 0.88, 0.58));
    float strength = isSelected ? 0.34 : 0.24;
    lit = mix(lit, hiCol, strength * (0.35 + 0.65 * rimPulse));
  }

  /* --- Soft Parchment Blending at Outer Pelvic Margin --- */
  if (uProceduralStyle == 0 && radialPelvis > 0.80) {
    float edgeFade = smoothstep(0.80, 1.03, radialPelvis);
    vec3 bgMatch = (uRenderMode == 0) ? vec3(0.925, 0.888, 0.828) : vec3(0.895, 0.880, 0.855);
    lit = mix(lit, bgMatch, edgeFade);
  }

  /* --- Fresnel-Weighted Scrotal Wall Alpha (in Transparent Pass) --- */
  float outAlpha = 1.0;
  if (uTransparentPass == 1 && uProceduralStyle == 0) {
    if (uScrotalOpacity <= 0.015) {
      discard;
    }
    float fresnel = pow(1.0 - abs(dot(N, V)), 1.75);
    float ghostAlpha = clamp(uScrotalOpacity * (0.42 + 1.38 * fresnel), 0.04, 0.97);
    outAlpha = mix(1.0, ghostAlpha, smoothstep(0.12, 0.65, scrotalW));
  }

  // Tone-mapping & subtle gamma polish
  lit = clamp(lit, 0.0, 1.0);
  fragColor = vec4(lit, outAlpha);
}
`;
