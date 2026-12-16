// Toon (cel) shading library — shared by characters, world and enemies.
//
//   toonMaterial({ color, shadowTint, rim, rimStrength, threshold, softness, spec, specSize, hair, ... })
//   outline(mesh, { width, color })        // inverted hull: smoothed normals, constant screen width
//   addOutlines(obj, width)                // outline every mesh under obj (skips userData.noOutline)
//   TOON.*                                 // global (per-realm) uniforms: shadow colour, rim, key, resolution
//
// The shading model follows the Guilty Gear Xrd / Storm recipe (docs/research/STORM4_VISUALS.md §1):
//  * hard two-tone terminator decided by a threshold on N·L (plus received shadow), optional 2nd deep step
//  * shadows are base × TINT (per-material tint × realm shadow colour) with saturation kept — never grey
//  * thin hard rim (view fresnel) brightest on the lit side, plus an optional reiatsu-coloured rim
//  * stepped specular; hair gets an anime "angel ring" band
//  * received shadow-map shadows are pushed through the same step so they land cleanly on the ramp
import * as THREE from 'three';

// ---------------- global uniforms (set per realm by render.js presets) ----------------
export const TOON = {
  shadowColor: { value: new THREE.Color(0.80, 0.76, 0.98) }, // realm tint multiplied into every shadow
  rimColor: { value: new THREE.Color(1.0, 0.92, 0.84) },     // realm rim (warm at dusk, cool at night)
  rimStrength: { value: 0.35 },
  litBoost: { value: 1.0 },                                   // overall exposure of the lit tone
  resolution: { value: new THREE.Vector2(1920, 1080) },       // drawing-buffer size, for outline px width
  outlineScale: { value: 1.0 },                               // global outline multiplier (quality / resolution)
  inkColor: { value: new THREE.Color('#120c16') },
  time: { value: 0 },
};

// ---------------- colour helpers ----------------
const _hsl = { h: 0, s: 0, l: 0 };
/** Pick a shadow tint for a base colour: warm red-ish for skin, cool lavender for cloth, saturation-keeping. */
export function autoShadowTint(color) {
  const c = new THREE.Color(color); c.getHSL(_hsl);
  const { h, s, l } = _hsl;
  if (h > 0.0 && h < 0.12 && s > 0.2 && s < 0.85 && l > 0.55) return new THREE.Color(0.92, 0.66, 0.66); // skin: GG "skin shadows lean red"
  if (l > 0.85) return new THREE.Color(0.70, 0.71, 0.86);   // whites: lavender-blue shadow (#A7A9BE family)
  if (l < 0.12) return new THREE.Color(0.55, 0.55, 0.72);   // blacks: push darker but cool
  if (s > 0.35) {
    // saturated cloth/hair: shift slightly toward violet, keep chroma (done in shader too)
    return new THREE.Color(0.64, 0.6, 0.82);
  }
  return new THREE.Color(0.66, 0.65, 0.84);
}
/** Outline colour: a darkened, desaturated version of the local colour (Storm style), not pure black. */
export function inkFor(color) {
  const c = new THREE.Color(color); c.getHSL(_hsl);
  return new THREE.Color().setHSL(_hsl.h, Math.min(_hsl.s, 0.55) * 0.7, Math.min(0.12, _hsl.l * 0.22 + 0.035));
}

// ---------------- the toon material ----------------
const ToonPars = /* glsl */`
varying vec3 vViewPosition;
struct ToonMaterial { vec3 diffuseColor; };
uniform vec4 uRamp;        // x threshold, y softness, z 2nd-step threshold, w 2nd-step depth (0 = off)
uniform vec3 uShadowTint;
uniform vec3 uRimColor; uniform float uRimStrength; uniform float uRimWidth; uniform float uGlobalRim;
uniform vec3 uSpec;        // x strength, y size, z hair (angel ring) 0/1
uniform float uShadeAmt;   // 0 = unlit flat colour, 1 = full toon
uniform vec3 tShadowColor; uniform vec3 tRimColor; uniform float tRimStrength; uniform float tLitBoost;
vec3 toonRaw = vec3(0.0); bool toonRawSet = false;
vec3 toonKey = vec3(0.0); vec3 toonKeyLit = vec3(0.0); float toonW = 0.0; float toonLitW = 0.0; float toonDeepW = 0.0;
vec3 toonKeyDir = vec3(0.0, 1.0, 0.0); float toonKeyBest = -1.0;
vec3 toonAmb = vec3(0.0);
float toonLuma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
  vec3 raw = toonRawSet ? toonRaw : directLight.color; toonRawSet = false;
  float lr = toonLuma(raw);
  if (lr < 1e-4) return;
  float vis = clamp(toonLuma(directLight.color) / lr, 0.0, 1.0);
  vis = smoothstep(0.42, 0.58, vis);                         // received shadow -> hard edge on the ramp
  float nl = dot(geometryNormal, directLight.direction);
  float band = smoothstep(uRamp.x - uRamp.y, uRamp.x + uRamp.y, nl);
  float lit = band * vis;
  float deep = 1.0 - smoothstep(uRamp.z - uRamp.y, uRamp.z + uRamp.y, nl);
  toonKey += raw; toonKeyLit += raw * lit; toonW += lr; toonLitW += lr * lit; toonDeepW += lr * deep;
  if (lr > toonKeyBest) { toonKeyBest = lr; toonKeyDir = directLight.direction; }
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
  toonAmb += irradiance;
}
#define RE_Direct RE_Direct_Toon
#define RE_IndirectDiffuse RE_IndirectDiffuse_Toon
`;

const ToonResolve = /* glsl */`
{
  vec3 base = material.diffuseColor;
  float litF = toonW > 0.0 ? toonLitW / toonW : 1.0;
  float deepF = toonW > 0.0 ? toonDeepW / toonW : 0.0;
  vec3 amb = toonAmb;
  // flatten the hemisphere gradient a little: anime shading reads as flat fills
  amb = mix(vec3(toonLuma(amb)), amb, 0.6) * 0.85 + amb * 0.15;
  vec3 litCol = base * (toonKey + amb) * RECIPROCAL_PI * tLitBoost;
  float bl = toonLuma(base);
  vec3 satBase = max(mix(vec3(bl), base, 1.22), 0.0);
  vec3 shCol = satBase * uShadowTint * tShadowColor * (amb + toonKey * 0.42) * RECIPROCAL_PI * tLitBoost;
  shCol = mix(shCol, shCol * uRamp.w, deepF * step(0.001, uRamp.w) * (1.0 - litF));
  vec3 col = mix(shCol, litCol, litF);
  vec3 V = normalize(vViewPosition);
  vec3 N = normalize(normal);
  // rim: thin, hard, brightest on the key side; reiatsu rim always on
  float fres = 1.0 - max(dot(N, V), 0.0);
  float rimEdge = smoothstep(1.0 - uRimWidth - 0.03, 1.0 - uRimWidth + 0.03, fres);
  float keySide = smoothstep(-0.25, 0.35, dot(N, toonKeyDir));
  col += tRimColor * rimEdge * tRimStrength * uGlobalRim * keySide * (0.4 + 0.6 * litF) * max(base, vec3(0.25));
  col += uRimColor * rimEdge * uRimStrength;
  // specular
  if (uSpec.x > 0.0) {
    vec3 H = normalize(toonKeyDir + V);
    float s;
    if (uSpec.z > 0.5) {
      // anime hair "angel ring": a band where the view-space normal tilts ~30° up, broken by jagged teeth
      float tooth = 0.5 + 0.5 * sin(atan(N.x, N.z) * 22.0);
      float ny = N.y - 0.42 - tooth * 0.08;
      s = 1.0 - smoothstep(uSpec.y * 0.5, uSpec.y * 0.5 + 0.02, abs(ny));
      s *= smoothstep(0.0, 0.3, N.z);
    } else {
      s = smoothstep(1.0 - uSpec.y, 1.0 - uSpec.y + 0.01, max(dot(N, H), 0.0));
    }
    col += toonKey * RECIPROCAL_PI * s * uSpec.x * (0.35 + 0.65 * litF);
  }
  reflectedLight.directDiffuse = mix(base, col, uShadeAmt);
  reflectedLight.indirectDiffuse = vec3(0.0);
}
`;

let lightsBeginPatched = null;
function patchedLightsBegin() {
  if (lightsBeginPatched) return lightsBeginPatched;
  lightsBeginPatched = THREE.ShaderChunk.lights_fragment_begin.replace(
    /(get(Directional|Point|Spot)LightInfo\([^;]*\);)/g,
    '$1 toonRaw = directLight.color; toonRawSet = true;');
  return lightsBeginPatched;
}

const DEF = { threshold: 0.0, softness: 0.012, deep: -0.55, deepAmt: 0, rimWidth: 0.3, rimStrength: 0, spec: 0, specSize: 0.06, hair: false, shade: 1 };

/**
 * toonMaterial(opts) — the shared toon material factory.
 *  color        base (lit) colour
 *  shadowTint   colour multiplied into the shadow tone (default: autoShadowTint(color))
 *  threshold    N·L where light turns to shadow (-1..1, default 0); softness: edge AA width (0.012)
 *  deep, deepAmt  optional 2nd (painted-occlusion-like) step: N·L threshold and darkness multiplier (0 = off)
 *  rim, rimStrength, rimWidth   reiatsu rim colour/strength (strength > 1 blooms)
 *  globalRim    0/1: also apply the realm rim light (default 1 when rim is given, i.e. characters; 0 for props/world)
 *  spec, specSize, hair         stepped highlight (hair:true => angel-ring band)
 *  emissive, emissiveIntensity, map, transparent, opacity, side, fog, outline (colour for outline())
 *  shade        0..1 mix from flat unlit colour to toon (use < 1 for low-contrast backgrounds)
 */
export function toonMaterial(opts = {}) {
  const o = { ...DEF, ...opts };
  const color = new THREE.Color(o.color ?? '#ffffff');
  const params = {
    color, transparent: !!o.transparent, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide,
  };
  if (o.map) params.map = o.map;
  if (o.emissive) { params.emissive = new THREE.Color(o.emissive); params.emissiveIntensity = o.emissiveIntensity ?? 1; }
  if (o.vertexColors) params.vertexColors = true;
  if (o.fog === false) params.fog = false;
  if (o.depthWrite === false) params.depthWrite = false;
  const m = new THREE.MeshToonMaterial(params);
  const tint = o.shadowTint ? new THREE.Color(o.shadowTint) : autoShadowTint(color);
  const u = {
    uRamp: { value: new THREE.Vector4(o.threshold, o.softness, o.deep, o.deepAmt) },
    uShadowTint: { value: tint },
    uRimColor: { value: new THREE.Color(o.rim || '#000000') },
    uRimStrength: { value: o.rimStrength },
    uRimWidth: { value: o.rimWidth },
    uSpec: { value: new THREE.Vector3(o.spec, o.specSize, o.hair ? 1 : 0) },
    uShadeAmt: { value: o.shade },
    uGlobalRim: { value: o.globalRim ?? (o.rim ? 1 : 0) },
  };
  m.userData.toon = u;
  // back-compat with the old toonMat rim hooks
  m.userData.rim = u.uRimColor; m.userData.rimStrength = u.uRimStrength;
  m.userData.ink = o.outline ? new THREE.Color(o.outline) : inkFor(color);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, {
      tShadowColor: TOON.shadowColor, tRimColor: TOON.rimColor, tRimStrength: TOON.rimStrength, tLitBoost: TOON.litBoost,
    });
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <lights_toon_pars_fragment>', ToonPars)
      .replace('#include <lights_fragment_begin>', patchedLightsBegin())
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + ToonResolve);
  };
  m.customProgramCacheKey = () => 'bctoon2';
  return m;
}

/** Tweak a toon material's ramp/rim at runtime (e.g. release glow). */
export function setToon(m, p = {}) {
  const u = m && m.userData && m.userData.toon; if (!u) return;
  if (p.shadowTint) u.uShadowTint.value.set(p.shadowTint);
  if (p.rim) u.uRimColor.value.set(p.rim);
  if (p.rimStrength !== undefined) u.uRimStrength.value = p.rimStrength;
  if (p.threshold !== undefined) u.uRamp.value.x = p.threshold;
  if (p.softness !== undefined) u.uRamp.value.y = p.softness;
  if (p.spec !== undefined) u.uSpec.value.x = p.spec;
  if (p.shade !== undefined) u.uShadeAmt.value = p.shade;
}

// ---------------- outlines: inverted hull, smoothed normals, constant screen width ----------------
const smoothCache = new WeakMap();
/** Adds an 'outlineNormal' attribute: normals averaged over coincident positions so hard edges don't split the hull. */
export function smoothOutlineNormals(geo) {
  if (smoothCache.has(geo)) return geo;
  const pos = geo.attributes.position; if (!pos) return geo;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const n = pos.count, map = new Map(), acc = [], key = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = Math.round(pos.getX(i) * 2000) + ',' + Math.round(pos.getY(i) * 2000) + ',' + Math.round(pos.getZ(i) * 2000);
    let id = map.get(k); if (id === undefined) { id = acc.length / 3; map.set(k, id); acc.push(0, 0, 0); }
    key[i] = id; acc[id * 3] += nrm.getX(i); acc[id * 3 + 1] += nrm.getY(i); acc[id * 3 + 2] += nrm.getZ(i);
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const id = key[i]; let x = acc[id * 3], y = acc[id * 3 + 1], z = acc[id * 3 + 2];
    const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
  }
  geo.setAttribute('outlineNormal', new THREE.BufferAttribute(out, 3));
  smoothCache.set(geo, true);
  return geo;
}

const outlineVert = /* glsl */`
uniform float uWidthPx; uniform vec2 tRes; uniform float tOutlineScale; uniform float uRefDist;
attribute vec3 outlineNormal;
#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
void main(){
  vec3 objectNormal = outlineNormal;
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 mvPosition = vec4(transformed, 1.0);
  vec3 nObj = objectNormal;
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
    nObj = mat3(instanceMatrix) * nObj;
  #endif
  mvPosition = modelViewMatrix * mvPosition;
  vec3 nv = normalize(normalMatrix * nObj);
  vec4 clip = projectionMatrix * mvPosition;
  vec2 nc = (projectionMatrix * vec4(nv, 0.0)).xy * tRes;
  float l = length(nc);
  nc = l > 1e-5 ? nc / l : vec2(0.0);
  float dist = max(-mvPosition.z, 0.01);
  float px = uWidthPx * tOutlineScale * clamp(uRefDist / dist, 0.35, 1.0) * (tRes.y / 1080.0);
  clip.xy += nc * px * 2.0 / tRes * clip.w;
  clip.z += 0.0004 * clip.w; // push the hull back a hair so it never z-fights the surface
  gl_Position = clip;
  #include <fog_vertex>
}`;
const outlineFrag = /* glsl */`
uniform vec3 color;
#include <common>
#include <fog_pars_fragment>
void main(){
  gl_FragColor = vec4(color, 1.0);
  #include <fog_fragment>
}`;

const olCache = new Map();
function outlineMat(color, widthPx, skinned) {
  const c = new THREE.Color(color);
  const key = c.getHexString() + '|' + widthPx.toFixed(2);
  if (olCache.has(key)) return olCache.get(key);
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { color: { value: c }, uWidthPx: { value: widthPx }, uRefDist: { value: 7.0 } }]),
    vertexShader: outlineVert, fragmentShader: outlineFrag, side: THREE.BackSide, fog: true,
  });
  m.uniforms.tRes = TOON.resolution; m.uniforms.tOutlineScale = TOON.outlineScale;
  m.userData.isOutlineMat = true;
  olCache.set(key, m);
  return m;
}
/** Legacy world-unit width (0.016 char, 0.03 enemy, 0.06 boss) -> pixels at 1080p. */
export const widthToPx = (w) => 2.6 * Math.sqrt(Math.max(w, 0.002) / 0.016);

/** Outline one mesh. opts: { width (legacy units) | px, color }. Returns the hull mesh. */
export function outline(mesh, opts = {}) {
  if (!mesh.geometry || mesh.userData.noOutline || mesh.userData.isOutline) return null;
  const px = opts.px ?? widthToPx(opts.width ?? 0.016);
  const src = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const col = opts.color ?? (src && src.userData && src.userData.ink) ?? (src && src.color ? inkFor(src.color) : TOON.inkColor.value);
  smoothOutlineNormals(mesh.geometry);
  const mat = outlineMat(col, px);
  let line;
  if (mesh.isSkinnedMesh) { line = new THREE.SkinnedMesh(mesh.geometry, mat); line.bind(mesh.skeleton, mesh.bindMatrix); }
  else if (mesh.isInstancedMesh) { line = new THREE.InstancedMesh(mesh.geometry, mat, mesh.count); line.instanceMatrix = mesh.instanceMatrix; }
  else line = new THREE.Mesh(mesh.geometry, mat);
  line.userData.isOutline = true; line.userData.keepGeo = true;
  line.castShadow = false; line.receiveShadow = false;
  line.raycast = () => {};
  line.renderOrder = mesh.renderOrder;
  mesh.add(line);
  return line;
}

/** Outline every mesh under obj (skips userData.noOutline, transparent and existing outlines). */
export function addOutlines(obj, width = 0.016, opts = {}) {
  const list = [];
  obj.traverse((o) => {
    if ((o.isMesh || o.isSkinnedMesh) && !o.userData.noOutline && !o.userData.isOutline && !o.isPoints && !o.isLine) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && m.transparent && m.opacity < 0.95) return;
      list.push(o);
    }
  });
  for (const o of list) outline(o, { width, ...opts });
  return list.length;
}
