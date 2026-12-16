// Anime character shading for the skinned v2 rig.
// - Hard two-tone cel with a hand-picked shadow colour per material (not base*0.5).
// - Character key light defined in CAMERA space (Guilty Gear / Storm practice), so faces stay
//   readable wherever the camera is. A world sun is only used for ground shadows.
// - Cool stepped rim on the shadow side; stepped "sheen band" for hair and dark cloth.
// - Faces: transferred proxy normals (baked in the kit) + a lit bias, so no nose/cheek blobs.
// - Inverted-hull outline drawn along a smoothed outline normal (kit attribute), width in
//   roughly constant screen pixels, colour = darkened local colour ("iro-tore").
// Built on MeshToonMaterial so skinning, fog, emissive (hit flash / release glow) keep working.
import * as THREE from 'three';

// Global character lighting (camera space). The world / cutscenes may change these per realm or shot.
export const CHAR_LIGHT = {
  dir: { value: new THREE.Vector3(-0.45, 0.62, 0.64).normalize() }, // view space: upper front-left
  color: { value: new THREE.Color('#fff6ee') },   // lit tint
  shade: { value: new THREE.Color('#d9dcf2') },   // multiplies every material's shadow colour (ambient)
  rim: { value: new THREE.Color('#9fb4ff') },     // cool rim
  rimAmt: { value: 0.55 },
};
export function setCharacterLighting({ light, shade, rim, rimAmt, dir } = {}) {
  if (light) CHAR_LIGHT.color.value.set(light);
  if (shade) CHAR_LIGHT.shade.value.set(shade);
  if (rim) CHAR_LIGHT.rim.value.set(rim);
  if (rimAmt !== undefined) CHAR_LIGHT.rimAmt.value = rimAmt;
  if (dir) CHAR_LIGHT.dir.value.copy(dir).normalize();
}

const _c = new THREE.Color(), _hsl = {};
// anime colour design: pick a shadow hue per material kind
export function shadowColorFor(hex, kind) {
  const c = new THREE.Color(hex); c.getHSL(_hsl);
  const L = _hsl.l;
  if (kind === 'skin') { c.setHSL((_hsl.h + 0.985) % 1, Math.min(1, _hsl.s * 1.25 + 0.08), L * 0.8); return c; } // warm, slightly red
  if (kind === 'hair') { c.setHSL((_hsl.h + 0.97) % 1, Math.min(1, _hsl.s * 1.1 + 0.05), Math.max(0.03, L * 0.55)); return c; }
  if (L > 0.75) { // white cloth -> cool lavender-blue
    _c.set('#a9adc6'); return _c.clone().lerp(new THREE.Color(hex).multiplyScalar(0.72), 0.35);
  }
  if (L < 0.2) { // black cloth -> darker, slightly blue
    c.setHSL(0.66, Math.min(0.35, _hsl.s + 0.12), L * 0.5); return c;
  }
  // saturated cloth keeps saturation and shifts a little toward blue/purple
  c.setHSL((_hsl.h + 0.985) % 1, Math.min(1, _hsl.s * 1.08), L * 0.62); return c;
}
// iro-tore outline colour: darkened, saturated local colour. Black cloth gets a blue-grey line.
export function lineColorFor(hex, kind) {
  const c = new THREE.Color(hex); c.getHSL(_hsl);
  if (_hsl.l < 0.14) return new THREE.Color('#05060a');
  if (kind === 'skin') return new THREE.Color(hex).lerp(new THREE.Color('#4a2018'), 0.75);
  c.setHSL(_hsl.h, Math.min(1, _hsl.s * 1.2 + 0.1), Math.min(0.2, _hsl.l * 0.3)); return c;
}

const KIND = { skin: 0, cloth: 1, hair: 2, metal: 3, face: 4, glow: 5, dark: 6 };

// opts: { kind, shade, sheen, rimBoost, lit (face bias), map, transparent, side, emissive, emissiveIntensity }
export function charMat(color, opts = {}) {
  const kind = opts.kind || 'cloth';
  let k = kind;
  const base = new THREE.Color(color); base.getHSL(_hsl);
  if (kind === 'cloth' && _hsl.l < 0.16) k = 'dark';
  const m = new THREE.MeshToonMaterial({
    color, map: opts.map || null, transparent: !!opts.transparent, opacity: opts.opacity ?? 1, side: opts.side ?? THREE.FrontSide,
    alphaTest: opts.alphaTest || 0, depthWrite: opts.depthWrite ?? true,
    ...(opts.emissive ? { emissive: opts.emissive, emissiveIntensity: opts.emissiveIntensity ?? 1 } : {}),
  });
  if (opts.polygonOffset) { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4; }
  const U = {
    uShade: { value: opts.shade ? new THREE.Color(opts.shade) : shadowColorFor(color, kind) },
    uSheen: { value: opts.sheen ?? (k === 'hair' ? 0.22 : k === 'dark' ? 0.12 : k === 'metal' ? 0.6 : 0) },
    uLitBias: { value: opts.lit ?? (kind === 'face' || kind === 'skin' ? 0.12 : 0) },
    uKind: { value: KIND[k] ?? 1 },
    uRimBoost: { value: opts.rimBoost ?? (k === 'dark' ? 1.5 : 1) },
    uGlow: { value: kind === 'glow' ? 1 : 0 },
  };
  m.userData.rim = { value: new THREE.Color('#000000') };
  m.userData.rimStrength = { value: 0 };
  m.userData.toon = U; m.userData.kind = kind;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uLDir: CHAR_LIGHT.dir, uLCol: CHAR_LIGHT.color, uAmb: CHAR_LIGHT.shade, uRimCol: CHAR_LIGHT.rim, uRimAmt: CHAR_LIGHT.rimAmt, rimColor: m.userData.rim, rimStrength: m.userData.rimStrength });
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uShade, uLCol, uAmb, uRimCol, rimColor; uniform vec3 uLDir; uniform float uSheen, uLitBias, uKind, uRimBoost, uRimAmt, rimStrength, uGlow;`)
      .replace('#include <opaque_fragment>', `
  vec3 N = normalize(normal); vec3 Vd = normalize(vViewPosition);
  float ndl = dot(N, uLDir) + uLitBias;
  float lit = smoothstep(-0.02, 0.02, ndl);
  vec3 shadeC = uShade * uAmb;
  if (uKind > 3.5 && uKind < 4.5) lit = max(lit, 0.0); // face (bias handles it)
  vec3 col = mix(shadeC * (diffuseColor.rgb / max(vec3(0.001), diffuse)), diffuseColor.rgb * uLCol, lit);
  // stepped sheen band (hair angel ring / black cloth fold crest / metal)
  vec3 H = normalize(uLDir + Vd);
  float ndh = dot(N, H);
  float band = (uKind > 1.5 && uKind < 2.5) ? smoothstep(0.86, 0.875, ndh) * (1.0 - smoothstep(0.93, 0.945, ndh)) : smoothstep(0.9, 0.915, ndh);
  col += vec3(1.0, 0.97, 0.95) * band * uSheen * (0.35 + 0.65 * lit);
  // stepped cool rim, strongest on the shadow side (separates dark cloth from dark streets)
  float fres = 1.0 - max(dot(N, Vd), 0.0);
  float rimE = smoothstep(0.6, 0.64, fres * fres * (1.4 + 0.3 * N.y));
  col += uRimCol * rimE * uRimAmt * uRimBoost * (0.35 + 0.65 * (1.0 - lit)) * 0.6;
  col += rimColor * smoothstep(0.5, 0.56, fres) * rimStrength;
  col = mix(col, diffuseColor.rgb, uGlow);
  gl_FragColor = vec4(col + totalEmissiveRadiance, diffuseColor.a);`);
  };
  m.customProgramCacheKey = () => 'charToon1';
  // game code clones materials (release glow); keep the toon shader on clones
  m.clone = () => { const c = charMat('#' + m.color.getHexString(), { ...opts, map: m.map, shade: '#' + U.uShade.value.getHexString() }); c.emissive.copy(m.emissive); c.emissiveIntensity = m.emissiveIntensity; c.side = m.side; return c; };
  return m;
}

// ---- outline ----
const OUTLINE_VS = `
uniform float uWidth;
attribute vec3 outlineNormal; attribute float outlineWidth; attribute vec3 lineColor;
varying vec3 vLine;
#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
void main(){
  vec3 objectNormal = outlineNormal;
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  vec3 n = normalize(normalMatrix * objectNormal);
  // ~constant pixel width: grows with distance, clamped so it neither bloats nor vanishes
  float d = clamp(-mvPosition.z, 0.8, 30.0);
  float w = uWidth * outlineWidth * d * 1.7 / projectionMatrix[1][1];
  mvPosition.xyz += n * w;
  mvPosition.z -= 0.0015 * d; // pushes the hull slightly back: hides lines in valleys
  vLine = lineColor;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const OUTLINE_FS = `
uniform vec3 uTint; uniform float uTintAmt; varying vec3 vLine;
#include <common>
#include <fog_pars_fragment>
void main(){ gl_FragColor = vec4(mix(vLine, uTint, uTintAmt), 1.0);
  #include <fog_fragment>
}`;
export function outlineMat(width = 0.0035) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uWidth: { value: width }, uTint: { value: new THREE.Color('#000') }, uTintAmt: { value: 0 } }]),
    vertexShader: OUTLINE_VS, fragmentShader: OUTLINE_FS, side: THREE.BackSide, fog: true,
  });
}
