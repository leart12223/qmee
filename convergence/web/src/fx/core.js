// VFX core: effect registry, stepped anime clocks, procedural noise, energy/shell/ribbon materials,
// GPU particle pools (instanced, simulated in the vertex shader) and the distortion (heat-haze) layer.
import * as THREE from 'three';
import { R } from '../render.js';

// ---------------- registry ----------------
export const list = [];
export const U = { t: { value: 0 }, t12: { value: 0 }, t24: { value: 0 } }; // shared clock uniforms
export let clock = 0;
export function addFx(obj, life, update, opts = {}) {
  if (obj) (opts.distort ? R.distortScene : R.scene).add(obj);
  const e = { obj, life, age: 0, update, dead: false, distort: !!opts.distort, extra: opts.extra || null, onEnd: opts.onEnd || null };
  list.push(e); return e;
}
function disposeObj(o) {
  o.traverse((c) => {
    if (c.geometry && !c.userData.keepGeo) c.geometry.dispose();
    if (c.material && c.userData.ownMat) (Array.isArray(c.material) ? c.material : [c.material]).forEach((m) => m.dispose());
  });
}
export function killFx(e) {
  if (!e) return;
  if (e.obj) { e.obj.parent && e.obj.parent.remove(e.obj); disposeObj(e.obj); }
  if (e.extra) for (const x of e.extra) { x.parent && x.parent.remove(x); disposeObj(x); }
  if (e.onEnd) { try { e.onEnd(e); } catch (err) { /* ignore */ } }
}
export function updateFx(dt) {
  clock += dt;
  U.t.value = clock; U.t12.value = Math.floor(clock * 12) / 12; U.t24.value = Math.floor(clock * 24) / 24;
  for (const p of pools) p.update();
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i]; e.age += dt;
    const t = e.age / e.life;
    if (t >= 1 || e.dead) { killFx(e); list.splice(i, 1); continue; }
    if (e.update) { try { e.update(t, dt, e); } catch (err) { console.warn('[fx] update failed', err); e.dead = true; } }
  }
}
export function clearFx() {
  for (const e of list) killFx(e);
  list.length = 0;
  for (const p of pools) p.clear();
}
export const stepT = (t, fps = 12, life = 1) => Math.floor(t * life * fps) / (life * fps);
export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
export const col = (c) => (c && c.isColor ? c.clone() : new THREE.Color(c ?? '#ffffff'));
/** HDR colour: multiply a colour so the bloom (threshold ~1) picks it up. */
export const hdr = (c, k = 2.2) => col(c).multiplyScalar(k);

// ---------------- noise texture (tileable value-fbm, RG = two scales) ----------------
let noiseTex = null;
export function noise() {
  if (noiseTex) return noiseTex;
  const N = 128, data = new Uint8Array(N * N * 4);
  const lat = (s, seed) => { const g = new Float32Array(s * s); let x = seed; for (let i = 0; i < s * s; i++) { x = (x * 16807) % 2147483647; g[i] = x / 2147483647; } return g; };
  const sample = (g, s, u, v) => {
    const x = u * s, y = v * s, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = g[(y0 % s) * s + (x0 % s)], b = g[(y0 % s) * s + ((x0 + 1) % s)], c = g[((y0 + 1) % s) * s + (x0 % s)], d = g[((y0 + 1) % s) * s + ((x0 + 1) % s)];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  const oct = [4, 8, 16, 32].map((s, i) => [s, lat(s, 1234 + i * 777)]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N;
    let f = 0, amp = 0.5, tot = 0; for (const [s, g] of oct) { f += sample(g, s, u, v) * amp; tot += amp; amp *= 0.5; }
    const f2 = sample(oct[1][1], 8, u, v) * 0.6 + sample(oct[3][1], 32, u, v) * 0.4;
    const k = (j * N + i) * 4; data[k] = Math.round((f / tot) * 255); data[k + 1] = Math.round(f2 * 255); data[k + 2] = Math.round(sample(oct[0][1], 4, u, v) * 255); data[k + 3] = 255;
  }
  noiseTex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.minFilter = THREE.LinearFilter; noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.needsUpdate = true;
  return noiseTex;
}

// ---------------- materials ----------------
/**
 * shellMat: fresnel-driven two/three-tone energy for cylinders, spheres, domes, flames, waves.
 * opts: color, core (white-hot), ink (dark edge), intensity, invert (dark core + bright edge), scroll [u,v], scale [u,v],
 *       erode (0..1 noise cut), additive, opacity, side, steps (frame-stepping fps: 12/24/0)
 */
export function shellMat(o = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: hdr(o.color ?? '#ffffff', o.intensity ?? 2.0) }, uCore: { value: hdr(o.core ?? '#ffffff', o.coreIntensity ?? 3.0) },
      uInk: { value: col(o.ink ?? '#0b0a10') }, uAlpha: { value: o.opacity ?? 1 }, uErode: { value: o.erode ?? 0.0 },
      uScroll: { value: new THREE.Vector2(...(o.scroll || [0, -1.2])) }, uScale: { value: new THREE.Vector2(...(o.scale || [2, 1])) },
      uInvert: { value: o.invert ? 1 : 0 }, uFresPow: { value: o.fresPow ?? 1.0 }, uInkAmt: { value: o.inkAmt ?? 0.0 },
      uVFade: { value: new THREE.Vector2(...(o.vfade || [0, 0])) },
      tNoise: { value: noise() }, uTime: o.steps === 0 ? U.t : o.steps === 24 ? U.t24 : U.t12,
    },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying float vFres;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vFres = 1.0 - abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform vec3 uCore; uniform vec3 uInk; uniform float uAlpha; uniform float uErode; uniform vec2 uScroll; uniform vec2 uScale;
      uniform float uInvert; uniform float uFresPow; uniform float uInkAmt; uniform vec2 uVFade; uniform sampler2D tNoise; uniform float uTime;
      varying vec2 vUv; varying float vFres;
      void main(){
        float n = texture2D(tNoise, vUv * uScale + uScroll * uTime).r;
        float n2 = texture2D(tNoise, vUv * uScale * 2.1 - uScroll * uTime * 0.7 + 0.37).g;
        float f = pow(clamp(vFres, 0.0, 1.0), uFresPow);
        float e = f + (n - 0.5) * 0.45 + (n2 - 0.5) * 0.2;
        float fadeV = 1.0;
        if (uVFade.x > 0.0) fadeV *= smoothstep(0.0, uVFade.x, vUv.y);
        if (uVFade.y > 0.0) fadeV *= smoothstep(0.0, uVFade.y, 1.0 - vUv.y);
        float cut = (n * 0.75 + n2 * 0.25) * fadeV;
        if (cut < uErode) discard;
        vec3 c;
        if (uInvert > 0.5) {
          // dark core, bright coloured edge (release column)
          c = e > 0.62 ? uCore : e > 0.38 ? uColor : uInk;
        } else {
          c = e < 0.32 ? uCore : e < 0.72 ? uColor : mix(uColor, uInk, uInkAmt);
        }
        float a = uAlpha * smoothstep(uErode, uErode + 0.04, cut);
        gl_FragColor = vec4(c, a);
      }`,
    transparent: true, depthWrite: false, side: o.side ?? THREE.DoubleSide,
    blending: o.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
  return m;
}

/**
 * ribbonMat: crescent / trail ribbons. uv.x along (0 tail -> 1 head), uv.y across (0 inner -> 1 outer).
 * Leading edge white-hot, coloured body, ink outer line, stepped noise erosion toward the tail.
 */
export function ribbonMat(o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: hdr(o.color ?? '#ffffff', o.intensity ?? 1.8) }, uCore: { value: hdr(o.core ?? '#ffffff', 2.6) }, uInk: { value: col(o.ink ?? '#0b0a10') },
      uHead: { value: 1 }, uTail: { value: 0 }, uAlpha: { value: 1 }, uErode: { value: 0 }, uInkW: { value: o.inkW ?? 0.12 }, uCoreW: { value: o.coreW ?? 0.28 },
      uDark: { value: o.dark ? 1 : 0 }, tNoise: { value: noise() }, uTime: U.t12,
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform vec3 uCore; uniform vec3 uInk; uniform float uHead; uniform float uTail; uniform float uAlpha; uniform float uErode;
      uniform float uInkW; uniform float uCoreW; uniform float uDark; uniform sampler2D tNoise; uniform float uTime; varying vec2 vUv;
      void main(){
        float x = vUv.x, y = vUv.y;
        if (x > uHead || x < uTail) discard;
        float span = max(uHead - uTail, 1e-3);
        float k = (x - uTail) / span;                       // 0 at tail, 1 at head
        float n = texture2D(tNoise, vec2(x * 3.0 - uTime * 1.3, y * 0.7 + uTime * 0.4)).r;
        // the ribbon narrows toward the tail: cut the inner side away
        float inner = pow(1.0 - k, 1.8) * 0.8 + (n - 0.5) * 0.22 + uErode;
        if (y < inner) discard;
        float yy = (y - inner) / max(1.0 - inner, 1e-3);
        vec3 c;
        if (uDark > 0.5) {
          // black body, crimson-hot edge (powered-up variant)
          c = yy > 1.0 - uInkW ? uColor * 1.4 : yy > 1.0 - uInkW - uCoreW ? uColor : uInk;
        } else {
          c = yy > 1.0 - uInkW ? uInk : yy > 1.0 - uInkW - uCoreW ? uCore : uColor;
        }
        gl_FragColor = vec4(c, uAlpha * smoothstep(0.0, 0.12, k));
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}

/** distortion material for R.distortScene: writes UV offsets (heat haze / shock refraction). */
export function distortMat(o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uStr: { value: o.strength ?? 0.012 }, uMode: { value: o.ring ? 1 : 0 }, uScale: { value: o.scale ?? 3 }, tNoise: { value: noise() }, uTime: U.t, uAlpha: { value: 1 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uStr; uniform float uMode; uniform float uScale; uniform sampler2D tNoise; uniform float uTime; uniform float uAlpha; varying vec2 vUv; varying vec3 vN;
      void main(){
        vec2 o;
        float m;
        if (uMode > 0.5) { vec2 p = vUv - 0.5; float r = length(p) * 2.0; m = smoothstep(0.6, 0.85, r) * (1.0 - smoothstep(0.85, 1.0, r)); o = normalize(p + 1e-4) * m; }
        else {
          vec2 q = vUv * uScale + vec2(0.0, -uTime * 1.6);
          o = vec2(texture2D(tNoise, q).r, texture2D(tNoise, q + 0.43).g) - 0.5;
          m = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.6, vUv.y) * (1.0 - pow(abs(vN.z), 3.0) * 0.3);
          o *= 2.0 * m;
        }
        gl_FragColor = vec4(o * uStr * uAlpha, 0.0, 1.0);
      }`,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

// ---------------- GPU particles ----------------
// kinds: 0 disc (two-tone), 1 spark streak, 2 smoke puff, 3 shard/debris, 4 reishi diamond, 5 flame tongue, 6 ring
export const K = { disc: 0, spark: 1, smoke: 2, shard: 3, mote: 4, flame: 5, ring: 6 };
const pools = [];
class Pool {
  constructor(cap, additive) {
    this.cap = cap; this.i = 0; this.lo = Infinity; this.hi = -1;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.a = { p: mk(4), v: mk(4), c: mk(4), s: mk(4) };
    for (let k = 0; k < cap; k++) this.a.p.array[k * 4 + 3] = -1e6;
    g.setAttribute('aP', this.a.p); g.setAttribute('aV', this.a.v); g.setAttribute('aC', this.a.c); g.setAttribute('aS', this.a.s);
    g.instanceCount = cap;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: U.t, tNoise: { value: noise() }, uAdd: { value: additive ? 1 : 0 } },
      vertexShader: /* glsl */`
        attribute vec4 aP; attribute vec4 aV; attribute vec4 aC; attribute vec4 aS;
        uniform float uTime; varying vec2 vUv; varying vec4 vC; varying float vK; varying float vAge; varying float vSeed;
        void main(){
          float age = uTime - aP.w; float life = aV.w;
          float k = floor(aC.w + 0.5);
          if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float stepped = (k == 1.0 || k == 6.0) ? age : floor(age * 24.0) / 24.0;   // most kinds animate on 2s (24fps)
          float t = stepped / life;
          float drag = max(aS.w, 1e-3);
          float dd = (1.0 - exp(-drag * stepped)) / drag;
          vec3 pos = aP.xyz + aV.xyz * dd + vec3(0.0, -0.5 * aS.z * stepped * stepped, 0.0);
          vec3 vel = aV.xyz * exp(-drag * stepped) + vec3(0.0, -aS.z * stepped, 0.0);
          float size = mix(aS.x, aS.y, t);
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          vec2 q = position.xy;
          vSeed = fract(aP.w * 13.37 + aC.w * 7.1 + aP.x);
          if (k == 1.0) {
            vec3 vv = (modelViewMatrix * vec4(vel, 0.0)).xyz;
            vec2 d = vv.xy; float l = length(d); d = l > 1e-4 ? d / l : vec2(0.0, 1.0);
            vec2 side = vec2(-d.y, d.x);
            float len = size * (1.5 + min(l * 0.06, 4.0));
            mv.xy += d * q.y * len + side * q.x * size * 0.22;
          } else if (k == 3.0) {
            float a = vSeed * 6.28 + stepped * (4.0 + vSeed * 8.0);
            mat2 rot = mat2(cos(a), sin(a), -sin(a), cos(a));
            mv.xy += rot * q * size * vec2(1.0, 0.7 + vSeed * 0.5);
          } else if (k == 5.0) {
            mv.xy += q * size * vec2(0.6, 1.3) + vec2(0.0, size * 0.6);
          } else {
            float a = vSeed * 6.28;
            mat2 rot = mat2(cos(a), sin(a), -sin(a), cos(a));
            mv.xy += rot * q * size;
          }
          gl_Position = projectionMatrix * mv;
          vUv = q * 0.5 + 0.5; vC = vec4(aC.rgb, 1.0); vK = k; vAge = t;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tNoise; uniform float uAdd; varying vec2 vUv; varying vec4 vC; varying float vK; varying float vAge; varying float vSeed;
        void main(){
          vec2 p = vUv * 2.0 - 1.0; float r = length(p);
          vec3 c = vC.rgb; float a = 1.0;
          float n = texture2D(tNoise, vUv * 0.5 + vSeed).r;
          if (vK < 0.5) {                     // disc: white core, colour ring, hard edge, shrinks via erosion
            float edge = 1.0 - vAge * 0.6;
            if (r > edge) discard;
            c = r < edge * 0.45 ? vec3(max(max(c.r, c.g), c.b)) * 1.2 : c;
          } else if (vK < 1.5) {              // spark streak: diamond
            float d = abs(p.x) + abs(p.y) * 0.25 * (1.0 + p.y);
            if (d > 0.75 * (1.0 - vAge)) discard;
            c = abs(p.x) < 0.3 ? c * 1.6 + 0.4 : c;
          } else if (vK < 2.5) {              // smoke: noise-eroded puff, two-tone
            float th = r + (n - 0.5) * 0.7;
            float cut = 0.55 + 0.4 * (1.0 - vAge);
            if (th > cut) discard;
            c = th < cut - 0.25 ? c * 1.25 : c;
            a = 0.92;
          } else if (vK < 3.5) {              // shard
            float d = abs(p.x) * 1.2 + abs(p.y);
            if (d > 1.0) discard;
            c = p.x + p.y > 0.2 ? c * 1.4 : c * 0.7;
          } else if (vK < 4.5) {              // reishi mote: diamond with core
            float d = abs(p.x) + abs(p.y);
            if (d > 1.0 - vAge * 0.5) discard;
            c = d < 0.35 ? vec3(1.6) + c : c;
          } else if (vK < 5.5) {              // flame tongue: teardrop eroded by noise
            float w = (1.0 - vUv.y) * 0.9 + 0.1;
            float d = abs(p.x) / max(w, 0.05) + (n - 0.5) * 0.6;
            float cut = 1.0 - vAge * 0.9;
            if (d > cut || vUv.y < 0.02) discard;
            c = d < cut * 0.38 ? mix(c, vec3(1.0, 0.92, 0.6) * max(max(c.r, c.g), c.b), 0.65) : (d > cut * 0.85 ? c * 0.55 : c);
          } else {                            // ring
            float w = 0.18 * (1.0 - vAge);
            if (abs(r - 0.8) > w) discard;
          }
          gl_FragColor = vec4(c, a);
        }`,
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 5 : 4;
    this.geo = g; this.attached = false;
  }
  attach() { if (R.scene && this.mesh.parent !== R.scene) R.scene.add(this.mesh); }
  emit(pos, vel, color, kind, life, size0, size1, grav = 0, drag = 0, delay = 0) {
    this.attach();
    const i = this.i; this.i = (this.i + 1) % this.cap;
    const { p, v, c, s } = this.a;
    p.array.set([pos.x, pos.y, pos.z, clock + delay], i * 4);
    v.array.set([vel.x, vel.y, vel.z, life], i * 4);
    c.array.set([color.r, color.g, color.b, kind], i * 4);
    s.array.set([size0, size1, grav, drag], i * 4);
    if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i;
  }
  update() {
    if (this.mesh.parent !== R.scene && this.hi >= 0) this.attach();
    if (this.hi < 0) return;
    for (const k of ['p', 'v', 'c', 's']) {
      const at = this.a[k]; at.clearUpdateRanges(); at.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); at.needsUpdate = true;
    }
    this.lo = Infinity; this.hi = -1;
  }
  clear() { for (let k = 0; k < this.cap; k++) this.a.p.array[k * 4 + 3] = -1e6; this.lo = 0; this.hi = this.cap - 1; }
}
let addPool = null, alphaPool = null;
export function quality() { try { return localStorage.getItem('bc_quality') || 'high'; } catch (e) { return 'high'; } }
function pool(additive) {
  if (!addPool) { const lo = quality() === 'low'; addPool = new Pool(lo ? 2048 : 6144, true); alphaPool = new Pool(lo ? 1024 : 3072, false); pools.push(addPool, alphaPool); }
  return additive ? addPool : alphaPool;
}
const _p = new THREE.Vector3(), _vv = new THREE.Vector3();
/** emit one particle. o: { pos, vel, color, kind, life, size, size1, grav, drag, additive, delay } */
export function particle(o) {
  const c = o.color && o.color.isColor ? o.color : col(o.color);
  pool(o.additive !== false).emit(o.pos, o.vel || _vv.set(0, 0, 0), c, o.kind ?? 0, o.life ?? 0.5, o.size ?? 0.2, o.size1 ?? (o.size ?? 0.2) * 0.3, o.grav ?? 0, o.drag ?? 0, o.delay ?? 0);
}
/** spherical burst helper. o: { n, speed:[a,b], up (bias), spread, ...particle opts } */
export function spray(pos, o = {}) {
  const n = o.n ?? 12; const lowQ = quality() === 'low';
  const count = lowQ ? Math.ceil(n * 0.5) : n;
  const dir = o.dir ? o.dir.clone().normalize() : null;
  for (let i = 0; i < count; i++) {
    let v = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1));
    if (v.lengthSq() < 1e-3) v.set(0, 1, 0);
    v.normalize();
    if (o.flat) { v.y = Math.abs(v.y) * (o.flatY ?? 0.15); v.normalize(); }
    if (dir) v.lerp(dir, o.focus ?? 0.6).normalize();
    v.y += o.up ?? 0;
    v.multiplyScalar(rnd(...(o.speed || [2, 6])));
    const p = _p.copy(pos); if (o.jitter) p.add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(o.jitter));
    const sz = (o.size ?? 0.2) * rnd(0.6, 1.4);
    particle({ ...o, pos: p, vel: v, size: sz, size1: o.size1 !== undefined ? o.size1 * sz / (o.size ?? 0.2) : sz * 0.2, life: (o.life ?? 0.5) * rnd(0.7, 1.3), delay: (o.delay ?? 0) + rnd(0, o.delayJitter ?? 0) });
  }
}
export function poolStats() { return pools.map((p) => p.cap); }

// ---------------- misc helpers ----------------
export function billboard(obj) { obj.quaternion.copy(R.camera.quaternion); }
export function own(mesh) { mesh.userData.ownMat = true; return mesh; }
export function mesh(geo, mat) { const m = new THREE.Mesh(geo, mat); m.userData.ownMat = true; m.frustumCulled = false; return m; }
