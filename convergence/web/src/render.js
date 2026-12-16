// Renderer: toon shading (toon.js), HDR scene target, and an anime post stack:
//   multi-mip HDR bloom (threshold > 1) · dusk god rays · reiatsu heat-haze distortion · DOF for cutscenes
//   · flash-step radial blur · chromatic punch · speed lines · manga impact frames · per-realm filmic grade
//   · cinematic letterbox · optional screen-space depth edge pass · vignette + grain.
// Quality levels low / med / high (setQuality) trade MSAA, bloom mips and the optional passes.
import * as THREE from 'three';
import { TOON, toonMaterial, addOutlines as toonAddOutlines, outline as toonOutline, autoShadowTint, inkFor, smoothOutlineNormals, setToon, widthToPx } from './toon.js';

export { TOON, toonMaterial, toonOutline as outline, autoShadowTint, inkFor, smoothOutlineNormals, setToon };
export const R = {};

// ---------------- back-compat material API ----------------
const gradCache = {};
export function toonGradient(steps = 3) {
  if (gradCache[steps]) return gradCache[steps];
  const data = steps === 2 ? new Uint8Array([150, 255]) : new Uint8Array([120, 185, 255]);
  const t = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return (gradCache[steps] = t);
}
const matCache = new Map();
/** Legacy factory: toonMat(color, { steps, emissive, emissiveIntensity, rim, rimStrength, transparent, opacity, side, unique, ...toonMaterial opts }) */
export function toonMat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!opts.unique && matCache.has(key)) return matCache.get(key);
  const o = { ...opts, color };
  if (opts.steps === 3 && o.deepAmt === undefined) o.deepAmt = 0.62;
  const m = toonMaterial(o);
  if (!opts.unique) matCache.set(key, m);
  return m;
}
/** Legacy: a standalone outline material (prefer outline(mesh) / addOutlines). */
export function outlineMaterial(width = 0.03) {
  const tmp = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial());
  tmp.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
  const l = toonOutline(tmp, { width, color: TOON.inkColor.value });
  return l.material;
}
export function addOutlines(obj, width = 0.03, opts) { return toonAddOutlines(obj, width, opts); }

// ---------------- realm grade presets ----------------
// lift/gamma/gain are display-space; shadow & rim feed the toon shader; rays = dusk god-ray strength.
export const GRADES = {
  karakura: { exposure: 1.0, contrast: 1.08, sat: 1.18, lift: [0.02, 0.0, 0.035], gamma: [1, 1, 1], gain: [1.03, 0.99, 0.95], shadow: '#c9bdf2', rim: '#ffe2c4', rimStr: 0.45, bloom: 0.85, rays: 0.55, rayColor: '#ffcf9a' },
  dusk: { exposure: 1.0, contrast: 1.1, sat: 1.2, lift: [0.03, 0.0, 0.04], gamma: [1, 1, 1], gain: [1.05, 0.98, 0.92], shadow: '#c2b0ee', rim: '#ffd2a8', rimStr: 0.5, bloom: 0.9, rays: 0.75, rayColor: '#ffbf80' },
  night: { exposure: 0.95, contrast: 1.12, sat: 1.1, lift: [0.0, 0.01, 0.04], gamma: [1, 1, 0.97], gain: [0.95, 0.98, 1.06], shadow: '#a9b4ee', rim: '#bcd4ff', rimStr: 0.5, bloom: 1.0, rays: 0.0, rayColor: '#c0d8ff' },
  hueco: { exposure: 0.98, contrast: 1.16, sat: 1.02, lift: [0.0, 0.0, 0.03], gamma: [1, 1, 0.96], gain: [0.96, 0.98, 1.05], shadow: '#a7b2e6', rim: '#d6e2ff', rimStr: 0.55, bloom: 1.0, rays: 0.25, rayColor: '#dfe8ff' },
  soul: { exposure: 1.02, contrast: 1.06, sat: 1.12, lift: [0.0, 0.015, 0.03], gamma: [1, 1, 1], gain: [1.0, 1.01, 1.0], shadow: '#b8c2ee', rim: '#ffffff', rimStr: 0.35, bloom: 0.8, rays: 0.35, rayColor: '#fff4dc' },
  hell: { exposure: 0.98, contrast: 1.2, sat: 1.15, lift: [0.03, 0.0, 0.0], gamma: [0.97, 1.02, 1.04], gain: [1.08, 0.94, 0.9], shadow: '#d29aa6', rim: '#ff9a6a', rimStr: 0.55, bloom: 1.1, rays: 0.3, rayColor: '#ff6a3a' },
  neutral: { exposure: 1.0, contrast: 1.06, sat: 1.15, lift: [0, 0, 0.01], gamma: [1, 1, 1], gain: [1, 1, 1], shadow: '#c4c0ee', rim: '#fff4ea', rimStr: 0.35, bloom: 0.85, rays: 0.0, rayColor: '#ffffff' },
};

// ---------------- quality ----------------
const QUALITY = {
  low: { pr: 1.0, msaa: 0, mips: 4, rays: false, dof: false, distort: false, edge: false, shadowSize: 1024, shadowType: THREE.BasicShadowMap, raySamples: 0 },
  med: { pr: 1.25, msaa: 4, mips: 5, rays: true, dof: true, distort: true, edge: false, shadowSize: 2048, shadowType: THREE.PCFShadowMap, raySamples: 24 },
  high: { pr: 2.0, msaa: 4, mips: 6, rays: true, dof: true, distort: true, edge: true, shadowSize: 2048, shadowType: THREE.PCFShadowMap, raySamples: 40 },
};
let QL = 'high';
try { const s = new URLSearchParams(location.search).get('q') || localStorage.getItem('bc_quality'); if (QUALITY[s]) QL = s; } catch (e) { /* storage blocked */ }
export function getQuality() { return QL; }

// ---------------- shaders ----------------
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DOWN13 = /* glsl */`
vec3 down13(sampler2D t, vec2 uv, vec2 px){
  vec3 a = texture2D(t, uv + px * vec2(-2.0, -2.0)).rgb, b = texture2D(t, uv + px * vec2(0.0, -2.0)).rgb, c = texture2D(t, uv + px * vec2(2.0, -2.0)).rgb;
  vec3 d = texture2D(t, uv + px * vec2(-2.0, 0.0)).rgb, e = texture2D(t, uv).rgb, f = texture2D(t, uv + px * vec2(2.0, 0.0)).rgb;
  vec3 g = texture2D(t, uv + px * vec2(-2.0, 2.0)).rgb, h = texture2D(t, uv + px * vec2(0.0, 2.0)).rgb, i = texture2D(t, uv + px * vec2(2.0, 2.0)).rgb;
  vec3 j = texture2D(t, uv + px * vec2(-1.0, -1.0)).rgb, k = texture2D(t, uv + px * vec2(1.0, -1.0)).rgb, l = texture2D(t, uv + px * vec2(-1.0, 1.0)).rgb, m = texture2D(t, uv + px * vec2(1.0, 1.0)).rgb;
  return e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
}`;
const prefilterFS = /* glsl */`
uniform sampler2D tSrc; uniform vec2 px; uniform float threshold; uniform float knee; varying vec2 vUv;
${DOWN13}
void main(){
  vec3 c = min(down13(tSrc, vUv, px), vec3(40.0));
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - threshold + knee, 0.0, 2.0 * knee); soft = soft * soft / (4.0 * knee + 1e-4);
  float w = max(soft, br - threshold) / max(br, 1e-4);
  gl_FragColor = vec4(c * w, 1.0);
}`;
const downFS = `uniform sampler2D tSrc; uniform vec2 px; varying vec2 vUv; ${DOWN13} void main(){ gl_FragColor = vec4(down13(tSrc, vUv, px), 1.0); }`;
const upFS = /* glsl */`
uniform sampler2D tLow; uniform sampler2D tHigh; uniform vec2 px; uniform float radius; uniform float highW; varying vec2 vUv;
void main(){
  vec2 r = px * radius;
  vec3 s = texture2D(tLow, vUv).rgb * 4.0;
  s += (texture2D(tLow, vUv + vec2(-r.x, 0.0)).rgb + texture2D(tLow, vUv + vec2(r.x, 0.0)).rgb + texture2D(tLow, vUv + vec2(0.0, -r.y)).rgb + texture2D(tLow, vUv + vec2(0.0, r.y)).rgb) * 2.0;
  s += texture2D(tLow, vUv + vec2(-r.x, -r.y)).rgb + texture2D(tLow, vUv + vec2(r.x, -r.y)).rgb + texture2D(tLow, vUv + vec2(-r.x, r.y)).rgb + texture2D(tLow, vUv + vec2(r.x, r.y)).rgb;
  gl_FragColor = vec4(s / 16.0 + texture2D(tHigh, vUv).rgb * highW, 1.0);
}`;
const raysFS = /* glsl */`
uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 sun; uniform float aspect; uniform int samples; varying vec2 vUv;
void main(){
  vec2 d = (vUv - sun);
  float fall = clamp(1.0 - length(d * vec2(aspect, 1.0)) * 0.9, 0.0, 1.0);
  d *= 0.85 / float(samples);
  vec2 p = vUv; vec3 acc = vec3(0.0); float illum = 1.0;
  for (int i = 0; i < 48; i++) {
    if (i >= samples) break;
    float dep = texture2D(tDepth, p).x;
    vec3 s = texture2D(tColor, p).rgb;
    float sky = step(0.99995, dep);
    acc += max(s - 0.45, 0.0) * sky * illum;
    illum *= 0.965; p -= d;
  }
  gl_FragColor = vec4(acc / float(samples) * 3.0 * fall, 1.0);
}`;

const compositeFS = /* glsl */`
uniform sampler2D tScene; uniform sampler2D tDepth; uniform sampler2D tBloom; uniform sampler2D tRays; uniform sampler2D tDist;
uniform sampler2D tDofA; uniform sampler2D tDofB;
uniform vec2 res; uniform float aspect; uniform float time; uniform float cnear; uniform float cfar;
uniform float bloomStr; uniform float raysStr; uniform vec3 rayColor; uniform float distStr;
uniform float dofAmt; uniform float dofFocus; uniform float dofRange;
uniform float radial; uniform vec2 focus; uniform float chroma; uniform float speed;
uniform float impact; uniform float invert; uniform vec3 impactAccent;
uniform float exposure; uniform float contrast; uniform float sat; uniform vec3 lift; uniform vec3 gammaV; uniform vec3 gain;
uniform vec3 grade; uniform float gradeAmt; uniform float mono;
uniform float vignette; uniform float grain; uniform float letterbox; uniform float edge; uniform vec3 inkCol; uniform float flash; uniform vec3 flashCol;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float linZ(float d){ float z = d * 2.0 - 1.0; return 2.0 * cnear * cfar / (cfar + cnear - z * (cfar - cnear)); }
vec3 srgb(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 sceneAt(vec2 uv){
  if (chroma > 0.001) {
    vec2 dir = (uv - 0.5) * chroma * 0.01;
    return vec3(texture2D(tScene, uv + dir).r, texture2D(tScene, uv).g, texture2D(tScene, uv - dir).b);
  }
  return texture2D(tScene, uv).rgb;
}
void main(){
  vec2 uv = vUv;
  // letterbox bars (cinematic 2.39:1 at letterbox = 1)
  float bar = letterbox * 0.128;
  if (uv.y < bar || uv.y > 1.0 - bar) { gl_FragColor = vec4(0.012, 0.01, 0.016, 1.0); return; }
  // heat haze / reiatsu distortion
  if (distStr > 0.0) uv += texture2D(tDist, uv).xy * distStr;
  vec3 c;
  if (radial > 0.001) {
    vec3 acc = vec3(0.0); float wsum = 0.0;
    for (int i = 0; i < 12; i++) {
      float k = float(i) / 11.0; float w = 1.0 - k * 0.6;
      acc += sceneAt(focus + (uv - focus) * (1.0 - k * radial * 0.09)) * w; wsum += w;
    }
    c = acc / wsum;
  } else c = sceneAt(uv);
  float dep = texture2D(tDepth, uv).x;
  float lz = linZ(dep);
  // depth of field (cutscenes)
  if (dofAmt > 0.001) {
    float coc = clamp(abs(lz - dofFocus) / max(dofRange, 0.01), 0.0, 1.0) * dofAmt;
    vec3 a = texture2D(tDofA, uv).rgb, b = texture2D(tDofB, uv).rgb;
    c = mix(c, mix(a, b, smoothstep(0.4, 1.0, coc)), smoothstep(0.0, 0.4, coc));
  }
  // screen-space ink edge from depth (helps unoutlined props read at range)
  if (edge > 0.001 && dep < 0.9999) {
    vec2 p = 1.0 / res;
    float l = linZ(texture2D(tDepth, uv + vec2(-p.x, 0.0)).x), r = linZ(texture2D(tDepth, uv + vec2(p.x, 0.0)).x);
    float u = linZ(texture2D(tDepth, uv + vec2(0.0, p.y)).x), dn = linZ(texture2D(tDepth, uv + vec2(0.0, -p.y)).x);
    float lap = abs(l + r + u + dn - 4.0 * lz) / lz;
    float e = smoothstep(0.06, 0.14, lap) * (1.0 - smoothstep(60.0, 160.0, lz));
    c = mix(c, inkCol * (0.5 + 0.5 * c), e * edge);
  }
  c += texture2D(tBloom, uv).rgb * bloomStr;
  if (raysStr > 0.001) c += texture2D(tRays, uv).rgb * rayColor * raysStr;
  c *= exposure;
  // white-hot cores: only very hot HDR energy desaturates toward white (anime glow look)
  float mx = max(c.r, max(c.g, c.b));
  c = mix(c, vec3(mx), clamp((mx - 1.7) * 0.35, 0.0, 0.8));
  // hue-preserving filmic shoulder on the max channel: identity below 0.72 so toon fills stay exact & saturated
  mx = max(c.r, max(c.g, c.b));
  float k = 0.72;
  float mxT = mx < k ? mx : k + (1.0 - k) * (1.0 - exp(-(mx - k) / (1.0 - k)));
  c *= mxT / max(mx, 1e-4);
  c = srgb(c);
  // display-space grade
  c = pow(max(c * gain + lift * (1.0 - c), 0.0), 1.0 / gammaV);
  c = (c - 0.5) * contrast + 0.5;
  float l0 = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l0), c, sat);
  c = mix(c, c * grade * 1.3, gradeAmt);
  float lum = dot(clamp(c, 0.0, 1.0), vec3(0.299, 0.587, 0.114));
  if (mono > 0.0) c = mix(c, vec3(smoothstep(0.05, 0.95, lum)), mono);
  // anime speed lines (polar, stepped at 15 fps, tapered)
  if (speed > 0.001) {
    vec2 p = uv - focus; p.x *= aspect;
    float ang = atan(p.y, p.x); float r = length(p);
    float seg = floor(ang * 70.0); float ft = floor(time * 15.0);
    float n = hash(vec2(seg, ft));
    float wid = fract(ang * 70.0); float thin = 1.0 - smoothstep(0.0, 0.35 + n * 0.3, abs(wid - 0.5) * 2.0);
    float reach = 0.22 + 0.25 * hash(vec2(seg, ft + 7.0));
    float line = step(0.8, n) * smoothstep(reach, reach + 0.25, r) * thin;
    c = mix(c, vec3(1.0), line * speed);
  }
  // manga impact frame: ink threshold, one accent colour kept, optional inversion
  if (impact > 0.001) {
    float mxc = max(c.r, max(c.g, c.b)), mnc = min(c.r, min(c.g, c.b));
    vec3 ink = vec3(step(0.42, lum));
    if (mxc - mnc > 0.62 && lum > 0.2) ink = impactAccent;
    if (invert > 0.5) ink = vec3(1.0) - ink;
    c = mix(c, ink, impact);
  }
  if (flash > 0.001) c = mix(c, flashCol, flash);
  vec2 vv = vUv - 0.5; c *= 1.0 - dot(vv, vv) * vignette;
  c += (hash(vUv * res * 0.5 + fract(time) * 31.0) - 0.5) * grain;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

// ---------------- setup ----------------
function makeRT(w, h, o = {}) {
  return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
}
function passMat(fs, uniforms) { return new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false }); }

export function initRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = QUALITY[QL].shadowType;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
  const distortScene = new THREE.Scene();
  const depthTex = new THREE.DepthTexture(4, 4); depthTex.type = THREE.UnsignedIntType;
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: QUALITY[QL].msaa, depthTexture: depthTex, depthBuffer: true });
  const comp = passMat(compositeFS, {
    tScene: { value: rt.texture }, tDepth: { value: depthTex }, tBloom: { value: null }, tRays: { value: null }, tDist: { value: null }, tDofA: { value: null }, tDofB: { value: null },
    res: { value: new THREE.Vector2(1, 1) }, aspect: { value: 1 }, time: { value: 0 }, cnear: { value: 0.1 }, cfar: { value: 900 },
    bloomStr: { value: 0.85 }, raysStr: { value: 0 }, rayColor: { value: new THREE.Color('#ffcf9a') }, distStr: { value: 0 },
    dofAmt: { value: 0 }, dofFocus: { value: 5 }, dofRange: { value: 6 },
    radial: { value: 0 }, focus: { value: new THREE.Vector2(0.5, 0.5) }, chroma: { value: 0 }, speed: { value: 0 },
    impact: { value: 0 }, invert: { value: 0 }, impactAccent: { value: new THREE.Color('#e3102c') },
    exposure: { value: 1 }, contrast: { value: 1.08 }, sat: { value: 1.18 }, lift: { value: new THREE.Vector3() }, gammaV: { value: new THREE.Vector3(1, 1, 1) }, gain: { value: new THREE.Vector3(1, 1, 1) },
    grade: { value: new THREE.Color(1, 1, 1) }, gradeAmt: { value: 0 }, mono: { value: 0 },
    vignette: { value: 0.5 }, grain: { value: 0.012 }, letterbox: { value: 0 }, edge: { value: 0 }, inkCol: { value: new THREE.Color('#140c16') },
    flash: { value: 0 }, flashCol: { value: new THREE.Color(1, 1, 1) },
  });
  const pre = passMat(prefilterFS, { tSrc: { value: null }, px: { value: new THREE.Vector2() }, threshold: { value: 1.15 }, knee: { value: 0.3 } });
  const down = passMat(downFS, { tSrc: { value: null }, px: { value: new THREE.Vector2() } });
  const up = passMat(upFS, { tLow: { value: null }, tHigh: { value: null }, px: { value: new THREE.Vector2() }, radius: { value: 1.0 }, highW: { value: 1.0 } });
  const rays = passMat(raysFS, { tColor: { value: rt.texture }, tDepth: { value: depthTex }, sun: { value: new THREE.Vector2(0.5, 0.7) }, aspect: { value: 1 }, samples: { value: 32 } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), comp); quad.frustumCulled = false;
  const postScene = new THREE.Scene(); postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  Object.assign(R, { renderer, scene, camera, rt, depthTex, post: comp, comp, pre, down, up, raysMat: rays, quad, postScene, postCam, canvas, distortScene, mips: [], ups: [], W: 4, H: 4 });
  // back-compat: old code poked R.post.uniforms.bloom/saturation
  comp.uniforms.bloom = comp.uniforms.bloomStr; comp.uniforms.saturation = comp.uniforms.sat;
  R.resize = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[QL].pr));
    renderer.setSize(w, h, false);
    const pr = renderer.getPixelRatio();
    const W = Math.floor(w * pr), H = Math.floor(h * pr);
    R.W = W; R.H = H;
    rt.setSize(W, H);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    comp.uniforms.aspect.value = w / h; comp.uniforms.res.value.set(W, H); rays.uniforms.aspect.value = w / h;
    TOON.resolution.value.set(W, H);
    buildTargets(W, H);
  };
  addEventListener('resize', R.resize); R.resize();
  return R;
}

function buildTargets(W, H) {
  for (const t of [...R.mips, ...R.ups, R.raysRT, R.distRT, R.dofA, R.dofB, R.dofC]) if (t) t.dispose();
  const q = QUALITY[QL];
  R.mips = []; R.ups = [];
  let w = W >> 1, h = H >> 1;
  for (let i = 0; i < q.mips; i++) { R.mips.push(makeRT(w, h)); R.ups.push(makeRT(w, h)); w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); }
  R.raysRT = makeRT(W >> 2, H >> 2);
  R.distRT = makeRT(W >> 1, H >> 1);
  R.dofA = makeRT(W >> 1, H >> 1); R.dofB = makeRT(W >> 2, H >> 2); R.dofC = makeRT(W >> 2, H >> 2);
  const black = makeRT(1, 1); R.blackRT = R.blackRT || black;
}

/** setQuality('low' | 'med' | 'high') — persists; returns the active level. */
export function setQuality(level) {
  if (level === 'medium') level = 'med';
  if (!QUALITY[level]) return QL;
  QL = level;
  try { localStorage.setItem('bc_quality', level); } catch (e) { /* ignore */ }
  if (!R.renderer) return QL;
  const q = QUALITY[QL];
  R.renderer.shadowMap.type = q.shadowType;
  R.rt.samples = q.msaa; R.rt.dispose();
  shadowStamp = -1; R.resize();
  R.scene.traverse((o) => { if (o.material && o.material.needsUpdate !== undefined && o.receiveShadow) o.material.needsUpdate = true; });
  return QL;
}

// ---------------- frame ----------------
function pass(mat, target) { R.quad.material = mat; R.renderer.setRenderTarget(target); R.renderer.render(R.postScene, R.postCam); }
const _v = new THREE.Vector3();
let shadowStamp = 0;
function tuneShadows() {
  const q = QUALITY[QL];
  R.scene.traverse((o) => {
    if (o.isDirectionalLight && o.castShadow) {
      const s = o.shadow; if (s.userData_q === QL) return;
      s.userData_q = QL;
      if (s.normalBias < 0.02) s.normalBias = 0.035;
      if (s.mapSize.x !== q.shadowSize) { s.mapSize.set(q.shadowSize, q.shadowSize); if (s.map) { s.map.dispose(); s.map = null; } }
    }
  });
}

export function renderFrame(t) {
  const { renderer, scene, camera, rt, comp } = R;
  const q = QUALITY[QL], u = comp.uniforms;
  u.time.value = t; TOON.time.value = t;
  if (shadowStamp-- <= 0) { tuneShadows(); shadowStamp = 60; }
  u.cnear.value = camera.near; u.cfar.value = camera.far;
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  // distortion buffer (reiatsu heat haze, shockwave refraction)
  const hasDist = q.distort && R.distortScene.children.length > 0;
  if (hasDist) {
    renderer.setRenderTarget(R.distRT); renderer.setClearColor(0x000000, 0); renderer.clear();
    const bg = R.distortScene.background; renderer.render(R.distortScene, camera);
    renderer.setClearColor(0x000000, 1);
  }
  u.distStr.value = hasDist ? 1 : 0; u.tDist.value = R.distRT.texture;
  // bloom: prefilter -> down chain -> tent up chain
  const M = R.mips, U = R.ups;
  R.pre.uniforms.tSrc.value = rt.texture; R.pre.uniforms.px.value.set(1 / R.W, 1 / R.H); pass(R.pre, M[0]);
  for (let i = 1; i < M.length; i++) { R.down.uniforms.tSrc.value = M[i - 1].texture; R.down.uniforms.px.value.set(1 / M[i - 1].width, 1 / M[i - 1].height); pass(R.down, M[i]); }
  let low = M[M.length - 1];
  for (let i = M.length - 2; i >= 0; i--) {
    R.up.uniforms.tLow.value = low.texture; R.up.uniforms.tHigh.value = M[i].texture; R.up.uniforms.highW.value = 1.0;
    R.up.uniforms.px.value.set(1 / low.width, 1 / low.height); pass(R.up, U[i]); low = U[i];
  }
  u.tBloom.value = low.texture;
  u.bloomStr.value = (_cur.bloom * FX.bloom) * 1.3 / M.length;
  // god rays (only when the sun/moon is on screen)
  let raysOn = 0;
  if (q.rays && FX._rays > 0.01 && FX.sunPos) {
    _v.copy(FX.sunPos).project(camera);
    const sx = _v.x * 0.5 + 0.5, sy = _v.y * 0.5 + 0.5;
    const inFront = _v.z < 1;
    const vis = inFront ? Math.max(0, 1 - Math.max(Math.abs(sx - 0.5) - 0.5, Math.abs(sy - 0.5) - 0.5, 0) * 2.5) : 0;
    if (vis > 0.01) {
      R.raysMat.uniforms.sun.value.set(sx, sy); R.raysMat.uniforms.samples.value = q.raySamples;
      pass(R.raysMat, R.raysRT); raysOn = FX._rays * vis;
    }
  }
  u.raysStr.value = raysOn; u.tRays.value = R.raysRT.texture;
  // depth of field blur sources
  if (q.dof && FX._dof > 0.01) {
    R.down.uniforms.tSrc.value = rt.texture; R.down.uniforms.px.value.set(1 / R.W, 1 / R.H); pass(R.down, R.dofA);
    R.down.uniforms.tSrc.value = R.dofA.texture; R.down.uniforms.px.value.set(2 / R.W, 2 / R.H); pass(R.down, R.dofB);
    R.up.uniforms.tLow.value = R.dofB.texture; R.up.uniforms.tHigh.value = R.dofB.texture; R.up.uniforms.highW.value = 0.0;
    R.up.uniforms.px.value.set(4 / R.W, 4 / R.H); R.up.uniforms.radius.value = 2.0; pass(R.up, R.dofC); R.up.uniforms.radius.value = 1.0;
    u.tDofA.value = R.dofA.texture; u.tDofB.value = R.dofC.texture;
    u.dofAmt.value = FX._dof;
  } else u.dofAmt.value = 0;
  u.edge.value = q.edge ? FX.edge : 0;
  pass(comp, null);
}

// ---------------- screen effect state, decayed each frame by fxUpdate ----------------
export const FX = {
  impactT: 0, speed: 0, speedTarget: 0, chroma: 0, shake: 0, mono: 0, monoTarget: 0, gradeAmt: 0, gradeTarget: 0, grade: new THREE.Color(1, 1, 1),
  focus: null,            // THREE.Vector2 uv for speed lines / radial blur, null = centre
  radial: 0,              // flash-step radial blur target 0..1 (decays)
  letterbox: 0,           // cinematic bars target 0..1
  dof: { on: false, focus: 5, aperture: 0.6 },
  realm: null,            // 'karakura'|'dusk'|'night'|'hueco'|'soul'|'hell'|'neutral' (null = guess from fog)
  sunPos: null,           // THREE.Vector3 world position of the sun/moon for god rays
  godrays: null,          // override ray strength (null = realm preset)
  bloom: 1, exposure: 1, edge: 0.35,
  flash: 0, flashColor: new THREE.Color(1, 1, 1),
  impactAccent: new THREE.Color('#e3102c'),
  _lb: 0, _dof: 0, _rays: 0, _radial: 0, _grade: null,
};
export function impactFrame(frames = 4) { FX.impactT = Math.max(FX.impactT, frames); FX.chroma = Math.max(FX.chroma, 3); }
export function shake(a) { FX.shake = Math.max(FX.shake, a); }
export function chroma(a = 3) { FX.chroma = Math.max(FX.chroma, a); }
export function flashFrame(color = '#ffffff', amt = 0.8) { FX.flashColor.set(color); FX.flash = Math.max(FX.flash, amt); }
export function radialBlur(a = 0.8, focus = null) { FX.radial = Math.max(FX.radial, a); if (focus) FX.focus = focus; }
export function setDOF(on, focusDist = 5, aperture = 0.6) { FX.dof.on = !!on; FX.dof.focus = focusDist; FX.dof.aperture = aperture; }
export function setLetterbox(a) { FX.letterbox = a ? (a === true ? 1 : a) : 0; }
export function setRealm(name) { FX.realm = name; }

function guessRealm() {
  const f = R.scene.fog; if (!f || !f.color) return 'neutral';
  const c = f.color, l = (c.r + c.g + c.b) / 3;
  if (c.r > c.b * 2.2 && l < 0.12) return 'hell';
  if (l < 0.06) return 'hueco';
  if (c.r > 0.6 && c.r > c.b * 1.3) return 'karakura';
  if (c.b > c.r && l > 0.4) return 'soul';
  return 'neutral';
}
const _cur = { exposure: 1, contrast: 1.08, sat: 1.18, lift: new THREE.Vector3(), gamma: new THREE.Vector3(1, 1, 1), gain: new THREE.Vector3(1, 1, 1), shadow: new THREE.Color('#c4c0ee'), rim: new THREE.Color('#fff4ea'), rimStr: 0.35, bloom: 0.85, rays: 0, rayColor: new THREE.Color('#ffffff') };
const _tc = new THREE.Color();
let realmTimer = 0, realmName = 'neutral', firstGrade = true;

export function fxUpdate(dt) {
  const u = R.comp.uniforms;
  // impact frames: 1st frame inverted, then manga ink, then 1 in-between fade (photosensitivity)
  if (FX.impactT > 0) {
    const f = FX.impactT;
    u.impact.value = f > 1 ? 1 : Math.max(0, f);
    u.invert.value = Math.floor(f) % 2 === 1 && f < 3 ? 1 : 0;
    FX.impactT -= dt * 60;
  } else { u.impact.value = 0; u.invert.value = 0; }
  u.impactAccent.value.copy(FX.impactAccent);
  FX.speed += (FX.speedTarget - FX.speed) * Math.min(1, dt * 8);
  u.speed.value = FX.speed;
  FX.chroma = Math.max(0, FX.chroma - dt * 12); u.chroma.value = FX.chroma;
  FX.mono += (FX.monoTarget - FX.mono) * Math.min(1, dt * 6); u.mono.value = FX.mono;
  FX.gradeAmt += (FX.gradeTarget - FX.gradeAmt) * Math.min(1, dt * 3); u.gradeAmt.value = FX.gradeAmt;
  u.grade.value.copy(FX.grade);
  FX.shake = Math.max(0, FX.shake - dt * 3);
  // flash-step radial blur (decays) + speed lines also add a little
  FX._radial = Math.max(FX.radial, FX._radial - dt * 5); FX.radial = Math.max(0, FX.radial - dt * 6);
  u.radial.value = Math.min(1, FX._radial + FX.speed * 0.25);
  if (FX.focus && FX.focus.isVector2) u.focus.value.copy(FX.focus); else u.focus.value.set(0.5, 0.5);
  FX._lb += ((+FX.letterbox || 0) - FX._lb) * Math.min(1, dt * 5); u.letterbox.value = FX._lb < 0.002 ? 0 : FX._lb;
  const dofT = FX.dof && FX.dof.on ? (FX.dof.aperture ?? 0.6) : 0;
  FX._dof += (dofT - FX._dof) * Math.min(1, dt * 4);
  if (FX.dof) { u.dofFocus.value = FX.dof.focus || 5; u.dofRange.value = Math.max(1.5, (FX.dof.focus || 5) * 1.2); }
  FX.flash = Math.max(0, FX.flash - dt * 6); u.flash.value = FX.flash; u.flashCol.value.copy(FX.flashColor);
  // realm grade, eased so gate transitions blend
  if ((realmTimer -= dt) <= 0) { realmTimer = 0.5; realmName = FX.realm && GRADES[FX.realm] ? FX.realm : guessRealm(); }
  const P = GRADES[realmName] || GRADES.neutral;
  const k = firstGrade ? 1 : Math.min(1, dt * 2); firstGrade = false;
  const L = (a, b) => a + (b - a) * k;
  _cur.exposure = L(_cur.exposure, P.exposure); _cur.contrast = L(_cur.contrast, P.contrast); _cur.sat = L(_cur.sat, P.sat);
  _cur.lift.lerp(_v.fromArray(P.lift), k); _cur.gamma.lerp(_v.fromArray(P.gamma), k); _cur.gain.lerp(_v.fromArray(P.gain), k);
  _cur.shadow.lerp(_tc.set(P.shadow), k); _cur.rim.lerp(_tc.set(P.rim), k); _cur.rimStr = L(_cur.rimStr, P.rimStr);
  _cur.bloom = L(_cur.bloom, P.bloom); _cur.rays = L(_cur.rays, FX.godrays ?? P.rays); _cur.rayColor.lerp(_tc.set(P.rayColor), k);
  u.exposure.value = _cur.exposure * FX.exposure; u.contrast.value = _cur.contrast; u.sat.value = _cur.sat;
  u.lift.value.copy(_cur.lift); u.gammaV.value.copy(_cur.gamma); u.gain.value.copy(_cur.gain);
  u.rayColor.value.copy(_cur.rayColor); FX._rays = _cur.rays;
  TOON.shadowColor.value.copy(_cur.shadow); TOON.rimColor.value.copy(_cur.rim); TOON.rimStrength.value = _cur.rimStr;
}

export { widthToPx };
