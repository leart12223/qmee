// Energy VFX: sword slashes & trails, crescent waves, cero beams, Quincy arrows, kidō, reiatsu aura.
import * as THREE from 'three';
import { R, FX, shake, chroma, flashFrame, impactFrame } from '../render.js';
import { smoothOutlineNormals } from '../toon.js';
import { addFx, particle, spray, K, rnd, col, hdr, shellMat, ribbonMat, distortMat, noise, U, mesh, stepT, quality, clock } from './core.js';
import { hitSpark, shockwave, groundCrack, dust, debris, releasePillar } from './impact.js';

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

// Orthonormal frame with +Z along dir and a roll (radians) around it.
function frame(dir, roll = 0) {
  const z = dir.clone().normalize();
  let x = new THREE.Vector3().crossVectors(UP, z); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
  return q;
}

// ---------------- slash: thick crescent ribbon sweeping around the body ----------------
// The arc spine lives in the slash plane; the ribbon's width is bent toward the camera every frame so the
// crescent always reads as a thick drawn stroke (never edge-on), like a hand-drawn smear.
function arcRibbon(segs) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array((segs + 1) * 2 * 3), uv = [], idx = [];
  for (let i = 0; i <= segs; i++) { const s = i / segs; uv.push(s, 0, s, 1); if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
function layoutArc(geo, center, q, r, thick, a0, a1, cam, face = 0.65) {
  const arr = geo.attributes.position.array, segs = arr.length / 6 - 1;
  const o = new THREE.Vector3(), inw = new THREE.Vector3(), tan = new THREE.Vector3(), view = new THREE.Vector3(), side = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, a = a0 + (a1 - a0) * s;
    const th = thick * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.75)), 0.7) * 0.95 + thick * 0.05;
    o.set(Math.sin(a) * r, 0, Math.cos(a) * r).applyQuaternion(q).add(center);
    inw.set(-Math.sin(a), 0, -Math.cos(a)).applyQuaternion(q);
    tan.set(Math.cos(a), 0, -Math.sin(a)).applyQuaternion(q);
    view.copy(cam).sub(o).normalize();
    side.crossVectors(tan, view).normalize();
    if (side.dot(inw) < 0) side.negate();
    inw.lerp(side, face).normalize();
    arr.set([o.x + inw.x * th, o.y + inw.y * th, o.z + inw.z * th, o.x, o.y, o.z], i * 6);
  }
  geo.attributes.position.needsUpdate = true; geo.computeBoundingSphere();
}
/**
 * slash(pos, dir, color, opts) — thick crescent slash arc centred on pos (chest), facing dir.
 * opts: radius (1.7), thick (0.7), arc (deg, 210), roll (rad: 0 = horizontal, ±1.2 diagonal, 1.57 vertical),
 *       life (0.26), dark (black body/red rim), reverse (sweep direction)
 */
export function slash(pos, dir, color = '#cfeaff', o = {}) {
  const r = o.radius ?? 1.7, thick = o.thick ?? 0.7, arc = THREE.MathUtils.degToRad(o.arc ?? 210), life = o.life ?? 0.26;
  const a0 = (o.reverse ? -1 : 1) * arc * 0.55, a1 = -(o.reverse ? -1 : 1) * arc * 0.45;
  const q = frame(dir, o.roll ?? 0);
  const center = pos.clone();
  const g = new THREE.Group();
  const main = mesh(arcRibbon(44), ribbonMat({ color, dark: o.dark, coreW: 0.34, inkW: 0.1, intensity: 1.5 }));
  const sub = mesh(arcRibbon(44), ribbonMat({ color, intensity: 1.1, coreW: 0.0, inkW: 0.0 }));
  g.add(sub, main);
  main.renderOrder = 8; sub.renderOrder = 7;
  const c = col(color);
  let lastHead = 0;
  return addFx(g, life, (t) => {
    const cam = R.camera.position;
    layoutArc(main.geometry, center, q, r, thick, a0, a1, cam);
    layoutArc(sub.geometry, center, q, r * 1.16, thick * 0.4, a0 * 0.92, a1 * 0.96, cam, 0.8);
    const st = stepT(t, 30, life);
    const head = Math.min(1, 1 - Math.pow(1 - Math.min(1, st / 0.4), 3));
    const tail = st < 0.35 ? 0 : Math.pow((st - 0.35) / 0.65, 1.4);
    for (const m of [main, sub]) { m.material.uniforms.uHead.value = head; m.material.uniforms.uTail.value = Math.min(head, tail * 1.02); }
    sub.material.uniforms.uAlpha.value = 0.5;
    if (head > lastHead + 0.05 && quality() !== 'low') {
      const a = a0 + (a1 - a0) * head;
      const p = new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r).applyQuaternion(q).add(center);
      const tang = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(Math.sign(a1 - a0)).applyQuaternion(q);
      particle({ pos: p, vel: tang.multiplyScalar(rnd(6, 11)).add(new THREE.Vector3(rnd(-1, 1), rnd(0, 2), rnd(-1, 1))), kind: K.spark, color: hdr(c.clone().lerp(new THREE.Color(1, 1, 1), 0.5), 2.2), life: 0.2, size: 0.06, size1: 0.01, drag: 4 });
      lastHead = head;
    }
  });
}

// ---------------- weapon trail (back-compat class) ----------------
export class Trail {
  constructor(color = '#ffffff', len = 10) {
    this.n = len; this.pts = []; this.color = col(color);
    this.seg = len * 3;
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.seg * 2 * 3); const uv = new Float32Array(this.seg * 2 * 2);
    for (let i = 0; i < this.seg; i++) { const s = 1 - i / (this.seg - 1); uv.set([s, 0, s, 1], i * 4); }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const idx = []; for (let i = 0; i < this.seg - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(idx);
    this.mat = ribbonMat({ color: this.color, coreW: 0.34, inkW: 0.1, intensity: 1.6 });
    this.mat.uniforms.uTail.value = 0.0;
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; R.scene.add(this.mesh);
    this.active = false;
    this.ch = [new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3()]), new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3()])];
  }
  setColor(c) { this.color.set(c); this.mat.uniforms.uColor.value.copy(hdr(c, 1.6)); }
  push(a, b) {
    // extend the ribbon a little past the tip so it reads as a wide arc
    const tip = b.clone().addScaledVector(b.clone().sub(a), 0.15);
    this.pts.unshift([a.clone(), tip]); if (this.pts.length > this.n) this.pts.pop();
  }
  update(emitting) {
    if (!emitting && this.pts.length) this.pts.pop();
    if (!emitting && this.pts.length) this.pts.pop();
    const P = this.pts;
    this.mesh.visible = P.length >= 2;
    if (!this.mesh.visible) return;
    for (let k = 0; k < 2; k++) { this.ch[k].points = P.map((p) => p[k]); this.ch[k].updateArcLengths && this.ch[k].updateArcLengths(); }
    const used = P.length / this.n;
    for (let i = 0; i < this.seg; i++) {
      const s = Math.min(1, i / (this.seg - 1) / Math.max(used, 1e-3));
      for (let k = 0; k < 2; k++) { this.ch[k].getPoint(Math.min(0.9999, s), _a); this.pos.set([_a.x, _a.y, _a.z], (i * 2 + k) * 3); }
    }
    // fade the whole ribbon as it shortens
    this.mat.uniforms.uTail.value = 1 - used;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeBoundingSphere();
  }
  dispose() { R.scene.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
}

// ---------------- crescent wave (original design, Getsuga-style) ----------------
function crescentGeo(w, h, thick, sweep, segs = 36, rows = 6) {
  // crescent in local XY (convex toward +Y), ends swept back along -Z. uv.x along span, uv.y across (1 = convex leading edge)
  const pos = [], uv = [], idx = [];
  const th = 1.15;                                  // half-angle of the arc (rad)
  const R0 = w / (2 * Math.sin(th));
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, a = (s * 2 - 1) * th;
    const taper = Math.pow(Math.max(0, Math.cos((s * 2 - 1) * Math.PI / 2)), 0.7);
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const rr = R0 - thick * taper * (1 - v);
      const x = Math.sin(a) * rr, y = Math.cos(a) * rr - R0 * Math.cos(th) - (R0 - R0 * Math.cos(th)) * 0.55;
      const z = -sweep * Math.pow(s * 2 - 1, 2) - (1 - v) * thick * 0.25;
      pos.push(x, y * (h / (R0 - R0 * Math.cos(th) + 1e-3)) * 0.5, z); uv.push(s, v);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < rows; j++) {
    const a = i * (rows + 1) + j, b = a + rows + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const crescentMat = (color, core, dark) => new THREE.ShaderMaterial({
  uniforms: {
    uColor: { value: hdr(color, dark ? 2.4 : 1.9) }, uCore: { value: hdr(core, 2.8) }, uInk: { value: col(dark ? '#050307' : '#0b0a14') },
    uDark: { value: dark ? 1 : 0 }, uAlpha: { value: 1 }, uErode: { value: 0 }, tNoise: { value: noise() }, uTime: U.t12,
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform vec3 uCore; uniform vec3 uInk; uniform float uDark; uniform float uAlpha; uniform float uErode; uniform sampler2D tNoise; uniform float uTime; varying vec2 vUv;
    void main(){
      float y = vUv.y, x = vUv.x;
      float n = texture2D(tNoise, vec2(x * 2.5 + uTime * 0.6, y * 0.6 - uTime * 1.7)).r;
      float n2 = texture2D(tNoise, vec2(x * 6.0 - uTime, y * 1.5 + uTime * 2.3)).g;
      float wisp = y + (n - 0.5) * 0.55 + (n2 - 0.5) * 0.25;   // trailing (concave) edge breaks into flame-like wisps
      if (wisp < 0.18 + uErode) discard;
      float endFade = smoothstep(0.0, 0.08, x) * smoothstep(1.0, 0.92, x);
      if (endFade < n * 0.6) discard;
      vec3 c;
      if (uDark > 0.5) c = y > 0.9 ? uColor * 1.3 : (y > 0.74 ? uColor : (wisp < 0.36 ? uColor * 0.6 : uInk));
      else c = y > 0.93 ? uInk : (y > 0.66 ? uCore : (wisp < 0.34 ? uInk * 0.5 + uColor * 0.3 : uColor));
      gl_FragColor = vec4(c, uAlpha);
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
/** crescentMesh(color, color2, scale) — a crescent wave mesh that travels along local +Z (back-compat). */
export function crescentMesh(color = '#9fd8ff', color2 = '#ffffff', scale = 1, o = {}) {
  const piv = new THREE.Group();
  const dark = !!o.dark;
  const geo = crescentGeo(3.4, 2.6, 1.25, 1.0);
  const main = new THREE.Mesh(geo, crescentMat(col(color), col(color2 || '#ffffff'), dark)); main.userData.ownMat = true; main.renderOrder = 8;
  const ghost = new THREE.Mesh(geo, crescentMat(col(color), col(color), dark)); ghost.userData.ownMat = true; ghost.userData.keepGeo = true;
  ghost.scale.setScalar(0.82); ghost.position.z = -0.55; ghost.material.uniforms.uAlpha.value = 0.45; ghost.renderOrder = 7;
  const ghost2 = new THREE.Mesh(geo, ghost.material); ghost2.userData.keepGeo = true; ghost2.scale.setScalar(0.66); ghost2.position.z = -1.05; ghost2.renderOrder = 6;
  piv.add(ghost2, ghost, main);
  piv.rotation.z = o.roll ?? 0;
  const outer = new THREE.Group(); outer.add(piv); outer.scale.setScalar(scale * 0.62);
  outer.userData.crescent = { main, ghost };
  return outer;
}
/**
 * getsuga(from, dir, color, opts) — fire a travelling crescent wave.
 * opts: dark (black/crimson powered form), scale (1), speed (26), range (24), roll (rad), ground (gouge + dust, default true),
 *       onEnd(pos)
 */
export function getsuga(from, dir, color = '#9fd8ff', o = {}) {
  const d = dir.clone().setY(o.keepY ? dir.y : 0).normalize();
  const scale = o.scale ?? 1, speed = o.speed ?? 26, range = o.range ?? 24, life = range / speed;
  const g = crescentMesh(o.dark ? (o.rim || '#ff1a3a') : color, '#ffffff', scale * 2.2, { dark: o.dark, roll: o.roll ?? 0 });
  g.position.copy(from); g.quaternion.copy(frame(d));
  const c = col(o.dark ? (o.rim || '#ff1a3a') : color);
  const ground = o.ground !== false;
  // launch flash
  particle({ pos: from, kind: K.disc, color: hdr(c, 2.5), life: 0.12, size: 1.2 * scale, size1: 2.2 * scale });
  shockwave(from, 2.6 * scale, c, false, 0.25, 0.12);
  shake(0.35 * scale); chroma(1.2);
  let gouge = null, gougeLen = 0, dustT = 0;
  if (ground) {
    gouge = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#100c14', transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    gouge.rotation.x = -Math.PI / 2; gouge.rotation.z = -Math.atan2(d.x, d.z) + Math.PI / 2 * 0 ; gouge.renderOrder = 1;
    gouge.quaternion.copy(frame(d)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
    addFx(gouge, life + 6, (t, dt, e) => { gouge.material.opacity = 0.75 * Math.min(1, (1 - t) * 4); });
  }
  const start = from.clone();
  return addFx(g, life, (t, dt, e) => {
    g.position.addScaledVector(d, speed * dt);
    const k = t < 0.1 ? t / 0.1 : 1;
    const flick = 1 + 0.05 * Math.sin(Math.floor(clock * 12) * 2.7);
    g.scale.setScalar(scale * 0.62 * 2.2 * (0.6 + 0.4 * k) * flick);
    const fade = t > 0.8 ? 1 - (t - 0.8) / 0.2 : 1;
    const cm = g.userData.crescent; cm.main.material.uniforms.uErode.value = (1 - fade) * 0.6;
    cm.ghost.material.uniforms.uAlpha.value = 0.45 * fade;
    e.pos = g.position;
    if (ground) {
      gougeLen = g.position.distanceTo(start);
      gouge.scale.set(0.35 * scale, Math.max(0.01, gougeLen), 1);
      gouge.position.copy(start).addScaledVector(d, gougeLen / 2); gouge.position.y = start.y - (from.y - (o.groundY ?? 0)) + 0.03;
      if (o.groundY === undefined) gouge.position.y = 0.03;
      dustT -= dt;
      if (dustT <= 0) {
        dustT = 0.05;
        const p = g.position.clone(); p.y = gouge.position.y + 0.1;
        spray(p, { n: 2, kind: K.smoke, additive: false, color: col('#cbbfae'), speed: [2, 5], up: 0.3, drag: 4, life: 0.45, size: 0.22 * scale, size1: 0.5 * scale, dir: d.clone().negate(), focus: 0.4 });
        spray(p, { n: 2, kind: K.shard, additive: false, color: col('#4f4a55'), speed: [3, 6], up: 1.2, grav: 20, life: 0.7, size: 0.1 });
      }
    }
    if (quality() !== 'low') particle({ pos: g.position.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(scale)), vel: d.clone().multiplyScalar(-4).add(new THREE.Vector3(0, 1.5, 0)), kind: K.flame, color: hdr(c, 2), life: 0.3, size: 0.35 * scale, size1: 0.1 });
  }, { onEnd: () => { const p = g.position.clone(); hitSpark(p, c, 1.5 * scale, true); if (o.onEnd) o.onEnd(p); } });
}

// ---------------- beams (cero, raikōhō) ----------------
function helixGeo(len, r, turns, width, segs = 80) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, a = s * turns * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    pos.push(ca * r, sa * r, s * len - width * 0.5, ca * r, sa * r, s * len + width * 0.5);
    uv.push(s, 0, s, 1);
    if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function fireBeam(origin, dir, color, color2, length, radius, life, o = {}) {
  const c = col(color), c2 = col(color2 || '#ffffff');
  const g = new THREE.Group(); g.position.copy(origin); g.quaternion.copy(frame(dir));
  const cyl = (r0, r1, mat, segs = 20) => { const m = mesh(new THREE.CylinderGeometry(r1, r0, length, segs, 1, true), mat); m.rotation.x = Math.PI / 2; m.position.z = length / 2; return m; };
  const ink = cyl(radius * 1.3, radius * 1.12, shellMat({ color: c, intensity: 1.2, core: c, coreIntensity: 1.2, ink: '#0b0a10', inkAmt: 1, additive: false, opacity: 0.9, erode: 0.38, scroll: [0, -6], scale: [3, 6], side: THREE.FrontSide }));
  const outer = cyl(radius, radius * 0.86, shellMat({ color: c, intensity: 1.25, core: c2, coreIntensity: 1.5, ink: '#140810', inkAmt: 1, additive: false, scroll: [0.2, -6], scale: [3, length / 6], fresPow: 1.3, side: THREE.FrontSide }));
  const core = cyl(radius * 0.42, radius * 0.36, shellMat({ color: c2, intensity: 1.5, core: '#ffffff', coreIntensity: 2.4, additive: false, scroll: [0, -8], scale: [2, length / 4], side: THREE.FrontSide }), 12);
  const hel = new THREE.Group(); hel.add(mesh(helixGeo(length, radius * 1.35, length / 4, radius * 0.35), shellMat({ color: c, intensity: 1.3, scroll: [-2, 0], scale: [4, 1], erode: 0.25 })));
  const hel2 = mesh(helixGeo(length, radius * 1.35, length / 4, radius * 0.25), shellMat({ color: c2, intensity: 1.2, scroll: [-2, 0], scale: [4, 1], erode: 0.3 })); hel2.rotation.z = Math.PI; hel.add(hel2);
  const muzzle = mesh(new THREE.SphereGeometry(radius * 1.7, 18, 12), shellMat({ color: c, intensity: 1.3, core: '#ffffff', coreIntensity: 2.0, ink: '#140810', inkAmt: 1, additive: false, scroll: [0.5, -2], scale: [2, 2], erode: 0.15, side: THREE.FrontSide }));
  ink.renderOrder = 4; outer.renderOrder = 6; core.renderOrder = 7;
  g.add(ink, outer, core, hel, muzzle);
  const end = origin.clone().addScaledVector(dir.clone().normalize(), length);
  let haze = null;
  if (quality() !== 'low') {
    haze = mesh(new THREE.CylinderGeometry(radius * 2.2, radius * 2.2, length, 12, 1, true), distortMat({ strength: 0.018, scale: 5 }));
    haze.rotation.x = Math.PI / 2; haze.position.z = length / 2;
    const hg = new THREE.Group(); hg.add(haze); hg.position.copy(origin); hg.quaternion.copy(g.quaternion);
    addFx(hg, life, (t) => { haze.material.uniforms.uAlpha.value = t < 0.1 ? t * 10 : 1 - t; }, { distort: true });
  }
  // impact at the far end
  const imp = mesh(new THREE.SphereGeometry(1, 20, 14), shellMat({ color: c, intensity: 1.3, core: '#ffffff', coreIntensity: 2.0, ink: '#140810', inkAmt: 1, additive: false, scroll: [0.3, -1.5], scale: [3, 3], erode: 0.0, side: THREE.FrontSide }));
  imp.position.copy(end);
  if (o.impact !== false) {
    addFx(imp, life + 0.3, (t, dt, e) => {
      const k = Math.min(1, e.age / 0.12);
      imp.scale.setScalar(radius * (2.2 + 1.5 * k) * (1 + 0.08 * Math.sin(Math.floor(clock * 24) * 2.3)));
      imp.material.uniforms.uErode.value = Math.max(0, (t - 0.55) / 0.45);
    });
    shockwave(end, radius * 7, c, false, 0.4, 0.15);
    if (end.y < 1.5) groundCrack(end.clone().setY(0), radius * 3, c, 6);
    spray(end, { n: 24, kind: K.spark, color: hdr(c, 2.5), speed: [8, 18], life: 0.35, size: 0.1, drag: 3, grav: 6 });
  } else imp.geometry.dispose();
  flashFrame(c.clone().lerp(new THREE.Color(1, 1, 1), 0.7), 0.35);
  shake(0.45); chroma(2.0);
  return addFx(g, life, (t) => {
    const k = t < 0.08 ? t / 0.08 : 1 - Math.max(0, (t - 0.7) / 0.3);
    const st = Math.floor(clock * 24);
    const w = (0.35 + 0.65 * k) * (0.92 + 0.08 * Math.sin(st * 2.7));
    const grow = Math.min(1, t / 0.08);
    for (const m of [ink, outer, core]) { m.scale.set(w, grow, w); m.position.z = length / 2 * grow; }
    hel.scale.set(w, w, grow); hel.rotation.z = Math.floor(clock * 12) * 0.9;
    muzzle.scale.setScalar(w * (1 + 0.1 * Math.sin(st * 1.9)));
    outer.material.uniforms.uAlpha.value = k; core.material.uniforms.uAlpha.value = k; ink.material.uniforms.uAlpha.value = 0.55 * k;
    hel.children.forEach((h) => (h.material.uniforms.uAlpha.value = k));
    if (quality() !== 'low' && Math.random() < 0.6) {
      const s = Math.random() * length * grow;
      const p = origin.clone().addScaledVector(dir, s);
      particle({ pos: p, vel: new THREE.Vector3(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)), kind: K.spark, color: hdr(c, 2.2), life: 0.2, size: 0.08, drag: 3 });
    }
  });
}
/** back-compat beam(origin, dir, color, color2, length, radius, life) */
export function beam(origin, dir, color, color2, length, radius, life = 0.5) {
  return fireBeam(origin, dir.clone().normalize(), color, color2, length, radius, life);
}
/**
 * cero(from, to, color, opts) — charge (converging sparks, growing orb) then fire a thick beam with spiral ribbons.
 * opts: charge (0.6 s), duration (0.9 s), radius (0.7), color2 (core colour), onFire()
 * Returns the charge handle; set handle.dead = true to cancel before firing.
 */
export function cero(from, to, color = '#ff2a4a', o = {}) {
  const charge = o.charge ?? 0.6, radius = o.radius ?? 0.7, dur = o.duration ?? 0.9;
  const c = col(color);
  const orb = mesh(new THREE.SphereGeometry(1, 20, 14), shellMat({ color: c, intensity: 1.3, core: '#ffffff', coreIntensity: 2.2, ink: '#140810', inkAmt: 1, additive: false, scroll: [0.6, -2], scale: [3, 3], side: THREE.FrontSide }));
  const ink = mesh(new THREE.SphereGeometry(1, 16, 12), shellMat({ color: '#0b0a10', core: '#0b0a10', additive: false, opacity: 0.6, erode: 0.35, side: THREE.BackSide }));
  const g = new THREE.Group(); g.add(ink, orb); g.position.copy(from);
  let fired = false, emit = 0;
  const e = addFx(g, charge, (t, dt) => {
    const k = stepT(t, 24, charge);
    const s = radius * (0.2 + 1.2 * k) * (1 + 0.12 * Math.sin(Math.floor(clock * 24) * 2.1));
    orb.scale.setScalar(s); ink.scale.setScalar(s * 1.25);
    emit -= dt;
    while (emit <= 0) {
      emit += quality() === 'low' ? 0.03 : 0.012;
      const v = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
      const rr = rnd(1.6, 3.2);
      const p = from.clone().addScaledVector(v, rr);
      const lifeP = 0.28;
      particle({ pos: p, vel: v.clone().multiplyScalar(-rr / lifeP), kind: K.spark, color: hdr(c.clone().lerp(new THREE.Color(1, 1, 1), 0.3), 2.4), life: lifeP, size: 0.07, size1: 0.03 });
    }
  }, {
    onEnd: (h) => {
      if (fired || h.dead && h.age < charge * 0.98) return; fired = true;
      const dir = to.clone().sub(from); const len = dir.length(); dir.normalize();
      fireBeam(from, dir, c, o.color2 || '#ffffff', len, radius, dur);
      if (o.onFire) o.onFire();
    },
  });
  return e;
}

// ---------------- Quincy arrows ----------------
function arrowMesh(color, size = 1) {
  const g = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(0.035 * size, 0.02 * size, 1.6 * size, 6, 1, true), shellMat({ color, intensity: 2.6, core: '#ffffff', coreIntensity: 3.5, scroll: [0, -4] }));
  shaft.rotation.x = Math.PI / 2;
  const head = mesh(new THREE.ConeGeometry(0.11 * size, 0.42 * size, 4, 1, true), shellMat({ color, intensity: 2.4, core: '#ffffff', coreIntensity: 3.5 }));
  head.rotation.x = Math.PI / 2; head.position.z = 0.95 * size;
  const fin = mesh(new THREE.ConeGeometry(0.16 * size, 0.35 * size, 3, 1, true), shellMat({ color, intensity: 1.6, erode: 0.15 }));
  fin.rotation.x = -Math.PI / 2; fin.position.z = -0.75 * size;
  g.add(shaft, head, fin);
  return g;
}
/** arrow(from, to, color, opts) — a Heilig-Pfeil-style reishi arrow. opts: speed (70), size, onHit(pos) */
export function arrow(from, to, color = '#7fc8ff', o = {}) {
  const c = col(color);
  const d = to.clone().sub(from); const len = d.length(); d.normalize();
  const speed = o.speed ?? 70, life = Math.max(0.05, len / speed);
  const g = arrowMesh(c, o.size ?? 1); g.position.copy(from); g.quaternion.copy(frame(d));
  particle({ pos: from, kind: K.disc, color: hdr(c, 2), life: 0.08, size: 0.3, size1: 0.6 });
  let tr = 0;
  return addFx(g, life, (t, dt) => {
    g.position.copy(from).addScaledVector(d, len * t);
    tr -= dt;
    while (tr <= 0) {
      tr += 0.008;
      particle({ pos: g.position.clone().addScaledVector(d, -0.6), vel: new THREE.Vector3(rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-0.5, 0.5)), kind: K.mote, color: hdr(c, 1.8), life: 0.25, size: 0.07, size1: 0.01, drag: 2 });
    }
  }, {
    onEnd: () => {
      hitSpark(to, c, 0.8, false);
      particle({ pos: to, kind: K.ring, color: hdr(c, 1.8), life: 0.2, size: 0.3, size1: 1.4 });
      if (o.onHit) o.onHit(to.clone());
    },
  });
}
/** volley(from, dir, opts) — arrows materialise in a fan behind the archer, hold, then fire forward. opts: n (12), range (28), color, spread */
export function volley(from, dir, o = {}) {
  const n = o.n ?? 12, range = o.range ?? 28, c = col(o.color ?? '#7fc8ff');
  const d = dir.clone().setY(0).normalize(); const q = frame(d);
  const hold = o.hold ?? 0.35;
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : i / (n - 1) * 2 - 1;
    const a = u * 1.2;
    const local = new THREE.Vector3(Math.sin(a) * 2.2, 1.2 + Math.cos(a) * 1.4 + rnd(-0.2, 0.2), -0.8 - Math.cos(a) * 0.6);
    const p = from.clone().add(local.applyQuaternion(q));
    const delay = i * 0.02;
    const tgt = from.clone().addScaledVector(d, range).add(new THREE.Vector3(rnd(-1, 1), 0, rnd(-1, 1)).multiplyScalar(o.spread ?? 3)).setY(from.y + rnd(-0.5, 0.8));
    const g = arrowMesh(c, 0.8); g.position.copy(p); g.quaternion.copy(frame(tgt.clone().sub(p)));
    g.scale.setScalar(0.01);
    addFx(g, hold + delay, (t, dt, e) => { const k = Math.min(1, e.age / 0.12); g.scale.setScalar(Math.max(0.01, k)); }, { onEnd: () => arrow(p, tgt, c, { size: 0.8, speed: o.speed ?? 80 }) });
    particle({ pos: p, kind: K.disc, color: hdr(c, 2), life: 0.1, size: 0.2, size1: 0.5, delay });
  }
}
/** heilig(center, opts) — a rain of reishi arrows over a circle (Heilig-style volley). opts: n (30), radius (5), color, duration (0.9) */
export function heilig(center, o = {}) {
  const n = o.n ?? 30, rad = o.radius ?? 5, c = col(o.color ?? '#7fc8ff'), dur = o.duration ?? 0.9;
  // glyph on the ground
  const glyph = mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uC: { value: hdr(c, 1.8) }, uA: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`uniform vec3 uC; uniform float uA; varying vec2 vUv;
      float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
      void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p);
        float m = step(abs(r - 0.95), 0.025) + step(abs(r - 0.82), 0.012);
        for (int i = 0; i < 5; i++) { float a0 = 1.5708 + float(i) * 2.5133; float a1 = a0 + 2.5133 * 2.0; m += step(seg(p, vec2(cos(a0), sin(a0)) * 0.82, vec2(cos(a1), sin(a1)) * 0.82), 0.014); }
        if (m < 0.5) discard; gl_FragColor = vec4(uC, uA); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4,
  }));
  glyph.rotation.x = -Math.PI / 2; glyph.position.copy(center); glyph.position.y += 0.06; glyph.scale.setScalar(rad);
  addFx(glyph, dur + 0.8, (t, dt, e) => { glyph.material.uniforms.uA.value = Math.min(1, e.age * 6) * (1 - Math.max(0, (t - 0.75) / 0.25)); glyph.rotation.z = Math.floor(e.age * 12) * 0.03; });
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, r = rad * Math.sqrt(Math.random());
    const tgt = center.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    const src = tgt.clone().add(new THREE.Vector3(rnd(-3, 3), 22 + rnd(0, 6), rnd(-3, 3)));
    const delay = 0.25 + (i / n) * dur;
    addFx(null, delay, null, { onEnd: () => arrow(src, tgt, c, { speed: 90, onHit: (p) => { if (Math.random() < 0.35) dust(p, 0.8, '#d6cdbf', 4); } }) });
  }
}

// ---------------- kidō ----------------
/** fireball(from, to, opts) — Hadō-style red fireball (Shakkahō-like). opts: color ('#ff3a1a'), speed (22), size (1), onHit(pos) */
export function fireball(from, to, o = {}) {
  const c = col(o.color ?? '#ff3a1a'), size = o.size ?? 1;
  const d = to.clone().sub(from); const len = d.length(); d.normalize();
  const speed = o.speed ?? 22, life = Math.max(0.05, len / speed);
  const g = new THREE.Group(); g.position.copy(from);
  const shell = mesh(new THREE.SphereGeometry(0.55 * size, 18, 12), shellMat({ color: c, intensity: 2.2, core: '#ffd27a', coreIntensity: 3, scroll: [0.3, -2.5], scale: [3, 2], inkAmt: 0.0 }));
  const ink = mesh(new THREE.SphereGeometry(0.7 * size, 16, 10), shellMat({ color: '#2a0505', core: '#2a0505', additive: false, opacity: 0.7, erode: 0.42, scroll: [0.2, -2], scale: [3, 2], side: THREE.BackSide }));
  g.add(ink, shell);
  let em = 0;
  return addFx(g, life, (t, dt) => {
    g.position.copy(from).addScaledVector(d, len * t);
    const s = 1 + 0.12 * Math.sin(Math.floor(clock * 12) * 2.3); g.scale.setScalar(s);
    em -= dt;
    while (em <= 0) {
      em += 0.016;
      particle({ pos: g.position.clone().add(new THREE.Vector3(rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(-0.3, 0.3)).multiplyScalar(size)), vel: d.clone().multiplyScalar(-rnd(2, 5)).add(new THREE.Vector3(0, rnd(0.5, 2), 0)), kind: K.flame, additive: false, color: hdr(Math.random() < 0.5 ? c : col('#ff8a2a'), 1.3), life: 0.32, size: 0.38 * size, size1: 0.12 });
    }
  }, { onEnd: () => explosion(to, c, size, o) });
}
export function explosion(pos, color = '#ff5a1a', size = 1, o = {}) {
  const c = col(color);
  spray(pos, { n: 22, kind: K.flame, additive: false, color: hdr(c, 1.25), speed: [3 * size, 9 * size], up: 0.6, drag: 3, life: 0.5, size: 0.55 * size, size1: 0.2 * size });
  spray(pos, { n: 10, kind: K.flame, color: hdr('#ffb040', 1.2), speed: [2 * size, 6 * size], up: 0.8, drag: 3, life: 0.4, size: 0.4 * size, size1: 0.1 * size });
  spray(pos, { n: 14, kind: K.smoke, additive: false, color: col('#2a2026'), speed: [1.5 * size, 4 * size], up: 1.0, drag: 2, life: 1.1, size: 0.7 * size, size1: 1.5 * size, delay: 0.08 });
  spray(pos, { n: 16, kind: K.spark, color: hdr('#ffd27a', 2.5), speed: [8, 16], life: 0.3, size: 0.08, drag: 3, grav: 6 });
  particle({ pos, kind: K.disc, color: hdr(c, 1.8), life: 0.08, size: 0.8 * size, size1: 1.6 * size });
  shockwave(pos, 4 * size, c, false, 0.3, 0.15);
  if (pos.y < 1.2) groundCrack(pos.clone().setY(0), 1.8 * size, c, 6);
  shake(0.4 * size); chroma(1.5);
  if (o.onHit) o.onHit(pos.clone());
}
/** lightning(from, to, opts) — jagged kidō lightning (Byakurai / Raikōhō-like). opts: color ('#bfe0ff'), life (0.35), width (0.12), branches (3) */
export function lightning(from, to, o = {}) {
  const c = col(o.color ?? '#bfe0ff'), life = o.life ?? 0.35, width = o.width ?? 0.12;
  const g = new THREE.Group();
  const N = 24;
  const mkStrip = (pts, w, mat) => {
    const geo = new THREE.BufferGeometry(); const arr = new Float32Array(pts.length * 2 * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const idx = []; for (let i = 0; i < pts.length - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } geo.setIndex(idx);
    const m = mesh(geo, mat); m.userData.w = w; m.userData.pts = pts; return m;
  };
  const coreMat = new THREE.MeshBasicMaterial({ color: hdr('#ffffff', 3.5), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const glowMat = new THREE.MeshBasicMaterial({ color: hdr(c, 2.0), transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const strips = [];
  const regen = () => {
    for (const s of strips) { g.remove(s); s.geometry.dispose(); }
    strips.length = 0;
    const main = []; const d = to.clone().sub(from); const L = d.length();
    const side = new THREE.Vector3().crossVectors(d, UP).normalize(); const up2 = new THREE.Vector3().crossVectors(side, d).normalize();
    for (let i = 0; i <= N; i++) {
      const s = i / N; const env = Math.sin(s * Math.PI);
      main.push(from.clone().addScaledVector(d, s).addScaledVector(side, rnd(-1, 1) * L * 0.04 * env).addScaledVector(up2, rnd(-1, 1) * L * 0.04 * env));
    }
    strips.push(mkStrip(main, width * 3, glowMat), mkStrip(main, width, coreMat));
    for (let b = 0; b < (o.branches ?? 3); b++) {
      const i0 = 3 + Math.floor(Math.random() * (N - 8)); const br = [main[i0].clone()];
      const bd = d.clone().normalize().add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(0.9)).normalize();
      for (let k = 1; k < 7; k++) br.push(br[k - 1].clone().addScaledVector(bd, L * 0.03).add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(L * 0.012)));
      strips.push(mkStrip(br, width * 1.6, glowMat), mkStrip(br, width * 0.5, coreMat));
    }
    strips.forEach((s) => { s.userData.keepGeo = false; s.material === coreMat ? (s.userData.ownMat = false) : (s.userData.ownMat = false); g.add(s); });
  };
  const orient = () => {
    const cam = R.camera.position;
    for (const s of strips) {
      const pts = s.userData.pts, arr = s.geometry.attributes.position.array, w = s.userData.w;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], pr = pts[Math.max(i - 1, 0)];
        _a.copy(q).sub(pr).normalize(); _b.copy(cam).sub(p).normalize();
        const sd = new THREE.Vector3().crossVectors(_a, _b).normalize().multiplyScalar(w * (i === pts.length - 1 ? 0.3 : 1));
        arr.set([p.x - sd.x, p.y - sd.y, p.z - sd.z, p.x + sd.x, p.y + sd.y, p.z + sd.z], i * 6);
      }
      s.geometry.attributes.position.needsUpdate = true; s.geometry.computeBoundingSphere();
    }
  };
  regen(); orient();
  let lastStep = -1;
  hitSpark(to, c, 1.0, true);
  particle({ pos: from, kind: K.disc, color: hdr(c, 2.5), life: 0.1, size: 0.5, size1: 0.9 });
  flashFrame(c.clone().lerp(new THREE.Color(1, 1, 1), 0.8), 0.25);
  return addFx(g, life, (t, dt, e) => {
    const st = Math.floor(e.age * 15);
    if (st !== lastStep) { lastStep = st; regen(); }
    orient();
    const k = 1 - stepT(t, 15, life);
    coreMat.opacity = k; glowMat.opacity = 0.7 * k;
  }, { onEnd: () => { coreMat.dispose(); glowMat.dispose(); for (const s of strips) s.geometry.dispose(); } });
}
/** bind(target, color, life) — bakudō: six light rods converge on the target, plus spinning chains. */
export function bind(target, color = '#ffd36a', life = 2.5) {
  const c = col(color);
  const g = new THREE.Group();
  const rods = [];
  for (let i = 0; i < 6; i++) {
    const rod = mesh(new THREE.BoxGeometry(0.06, 0.45, 1.3), shellMat({ color: c, intensity: 1.3, core: '#fff6d0', coreIntensity: 1.6, ink: '#2a1a05', inkAmt: 1, additive: false, scroll: [0, -1], scale: [1, 1] }));
    const a = (i / 6) * Math.PI * 2; rod.userData.a = a; rods.push(rod); g.add(rod);
  }
  const links = new THREE.InstancedMesh(new THREE.TorusGeometry(0.09, 0.025, 4, 8), new THREE.MeshBasicMaterial({ color: hdr(c, 1.1) }), 36);
  links.userData.ownMat = true; links.frustumCulled = false; g.add(links);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ss = new THREE.Vector3(1, 1, 1), pp = new THREE.Vector3();
  return addFx(g, life, (t, dt, e) => {
    const p = target.pos || target; g.position.copy(p);
    const h = (target.height || 1.8);
    const k = Math.min(1, e.age / 0.18);
    const fade = t > 0.9 ? (1 - t) * 10 : 1;
    rods.forEach((rod) => {
      const r = 3.2 - 2.4 * k;
      rod.position.set(Math.cos(rod.userData.a) * r, h * 0.55, Math.sin(rod.userData.a) * r);
      rod.rotation.y = -rod.userData.a; rod.material.uniforms.uAlpha.value = fade;
    });
    const spin = Math.floor(e.age * 12) * 0.25;
    for (let i = 0; i < 36; i++) {
      const s = i / 36, a = s * Math.PI * 4 + spin, r = 0.55 + 0.05 * Math.sin(i);
      pp.set(Math.cos(a) * r, 0.2 + s * h * 0.9, Math.sin(a) * r);
      qq.setFromEuler(new THREE.Euler(i % 2 ? Math.PI / 2 : 0, -a, 0));
      m4.compose(pp, qq, ss.setScalar(fade * Math.min(1, e.age * 4 - s))); links.setMatrixAt(i, m4);
    }
    links.instanceMatrix.needsUpdate = true;
  });
}

// ---------------- reiatsu aura ----------------
const flameMat = (color, level, hollow) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: hdr(color, 1.15) }, uCore: { value: hdr(color.clone().lerp(new THREE.Color(1, 1, 1), 0.7), 1.6) }, uInk: { value: col('#0b0a12') }, uTime: U.t12, tNoise: { value: noise() }, uA: { value: 1 }, uSeed: { value: Math.random() }, uLevel: { value: level }, uHollow: { value: hollow ? 1 : 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform vec3 uCore; uniform vec3 uInk; uniform float uTime; uniform sampler2D tNoise; uniform float uA; uniform float uSeed; uniform float uLevel; uniform float uHollow; varying vec2 vUv;
    void main(){
      vec2 p = vUv; float x = p.x * 2.0 - 1.0;
      float n = texture2D(tNoise, vec2(p.x * 1.1 + uSeed, p.y * 0.7 - uTime * 1.5)).r;
      float n2 = texture2D(tNoise, vec2(p.x * 2.7 - uSeed, p.y * 1.4 - uTime * 2.2)).g;
      // tongues licking up from a body-wide base
      float body = 1.0 - pow(abs(x), 2.2);
      float h = body * (0.5 + 0.17 * uLevel) + (n - 0.5) * 0.8 + (n2 - 0.5) * 0.4;
      float f = h - p.y;
      if (f < 0.0 || p.y < 0.015) discard;
      // front sheets keep the fighter readable: hollow body-shaped centre, flames only at the silhouette and above
      if (uHollow > 0.5) { float bw = 0.5 * (1.0 - smoothstep(0.55, 0.85, p.y)); if (abs(x) < bw + (n2 - 0.5) * 0.15) discard; }
      vec3 c = f < 0.045 ? uInk : (f < 0.16 ? uColor : uCore);
      gl_FragColor = vec4(c, uA);
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
const hullMat = (color) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: hdr(color, 2.0) }, uW: { value: 0.03 }, uA: { value: 1 }, uTime: U.t12 },
  vertexShader: /* glsl */`
    uniform float uW; uniform float uTime; attribute vec3 outlineNormal; varying float vF;
    #include <common>
    #include <skinning_pars_vertex>
    void main(){
      vec3 objectNormal = outlineNormal;
      #include <skinbase_vertex>
      #include <begin_vertex>
      #include <skinnormal_vertex>
      #include <skinning_vertex>
      vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
      vec3 n = normalize(normalMatrix * objectNormal);
      float wob = 0.75 + 0.25 * sin(uTime * 23.0 + position.y * 9.0 + position.x * 5.0);
      mv.xyz += n * uW * wob;
      vF = 1.0 - abs(dot(n, normalize(-mv.xyz)));
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: 'uniform vec3 uColor; uniform float uA; varying float vF; void main(){ float e = step(0.35, vF); if (e < 0.5) discard; gl_FragColor = vec4(uColor, uA); }',
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
});
/**
 * aura(actor, color, level) — reiatsu flames hugging the body. level 1 (flicker) .. 3 (bankai: + light column + haze).
 * Back-compat signature aura(target, color, life, size) also works (life > 5 or size given).
 * Returns a handle: set .dead = true to stop; handle.setLevel(n), handle.setColor(c).
 */
export function aura(actor, color = '#9fd8ff', a = 2, b) {
  let level = 2, life = 9999;
  if (b !== undefined || a > 3) { life = a; level = b === undefined ? 1.5 : b >= 1.35 ? 3 : b >= 1.05 ? 2 : 1; }
  else level = a;
  const c = col(color);
  const g = new THREE.Group();
  const sheets = [];
  const NS = quality() === 'low' ? 2 : 4;
  for (let i = 0; i < NS; i++) {
    const m = mesh(new THREE.PlaneGeometry(1, 1), flameMat(c, level, i % 2 === 1)); m.renderOrder = i % 2 ? 9 : 2;
    m.userData.off = (i / NS - 0.5) * 0.5; g.add(m); sheets.push(m);
  }
  // body hull glow, attached to the character's meshes so it follows animation
  const hulls = []; const hm = hullMat(c);
  const root = actor && actor.char && actor.char.root;
  if (root) {
    const src = [];
    root.traverse((o) => { if ((o.isMesh || o.isSkinnedMesh) && !o.userData.isOutline && !o.userData.noOutline && !o.userData.auraHull && o.geometry && o.geometry.attributes.normal) src.push(o); });
    for (const o of src) {
      smoothOutlineNormals(o.geometry);
      let h;
      if (o.isSkinnedMesh) { h = new THREE.SkinnedMesh(o.geometry, hm); h.bind(o.skeleton, o.bindMatrix); } else h = new THREE.Mesh(o.geometry, hm);
      h.userData.auraHull = true; h.userData.keepGeo = true; h.userData.isOutline = true; h.raycast = () => {}; h.renderOrder = 9; h.frustumCulled = false;
      o.add(h); hulls.push(h);
    }
  }
  let column = null, haze = null;
  const setLevel = (L) => {
    level = L; sheets.forEach((s) => (s.material.uniforms.uLevel.value = L));
    hm.uniforms.uW.value = 0.015 + 0.015 * L;
    if (L >= 3 && !column) {
      column = mesh(new THREE.CylinderGeometry(1.1, 1.5, 14, 20, 1, true), shellMat({ color: c, intensity: 1.2, core: '#ffffff', coreIntensity: 1.5, invert: true, opacity: 0.4, scroll: [0.3, -2.5], scale: [3, 3], erode: 0.3, vfade: [0.05, 0.7] }));
      column.position.y = 7; g.add(column);
      if (quality() !== 'low') { haze = mesh(new THREE.CylinderGeometry(1.4, 1.8, 6, 12, 1, true), distortMat({ strength: 0.012, scale: 3 })); R.distortScene.add(haze); }
    }
  };
  setLevel(level);
  let emit = 0, ringT = 0;
  const e = addFx(g, life, (t, dt, e) => {
    const p = actor.pos || actor; g.position.copy(p);
    const h = (actor.height || 1.8);
    const cam = R.camera.position;
    const yaw = Math.atan2(cam.x - p.x, cam.z - p.z);
    const fade = life < 9000 ? Math.min(1, (1 - t) * life * 3) : 1;
    const st = Math.floor(clock * 12);
    sheets.forEach((s, i) => {
      const k = i / sheets.length;
      const w = h * (0.62 + 0.14 * level) * (1 + 0.06 * Math.sin(st * 1.7 + i * 2.1));
      const hh = h * (0.95 + 0.25 * level);
      s.scale.set(w * (1 - k * 0.25), hh, 1);
      s.position.set(Math.sin(yaw + Math.PI / 2) * s.userData.off, hh / 2 - 0.05, Math.cos(yaw + Math.PI / 2) * s.userData.off);
      // alternate sheets behind / in front of the body
      const back = i % 2 === 0 ? -0.35 : 0.25;
      s.position.x += Math.sin(yaw) * back; s.position.z += Math.cos(yaw) * back;
      s.rotation.set(0, yaw, 0);
      s.material.uniforms.uA.value = fade * (i % 2 === 0 ? 1 : 0.92);
    });
    hm.uniforms.uA.value = fade;
    if (column) { column.material.uniforms.uAlpha.value = 0.4 * fade; column.rotation.y = st * 0.2; }
    if (haze) { haze.position.copy(p); haze.position.y += 3; haze.material.uniforms.uAlpha.value = fade; }
    emit -= dt;
    while (emit <= 0) {
      emit += (quality() === 'low' ? 0.12 : 0.05) / level;
      const a = Math.random() * 6.28, r = rnd(0.3, 0.8);
      particle({ pos: new THREE.Vector3(p.x + Math.cos(a) * r, p.y + rnd(0, h), p.z + Math.sin(a) * r), vel: new THREE.Vector3(0, rnd(2, 4) * level, 0), kind: K.mote, color: hdr(c, 2), life: 0.6, size: 0.06 + 0.02 * level, size1: 0.01 });
    }
    if (level >= 2) {
      ringT -= dt;
      if (ringT <= 0) { ringT = 0.5 / level; particle({ pos: p.clone().setY(p.y + 0.06), kind: K.ring, color: hdr(c, 1.5), life: 0.4, size: 0.6, size1: 2.2 + level * 0.6 }); }
    }
  }, {
    onEnd: () => {
      for (const h of hulls) h.parent && h.parent.remove(h);
      hm.dispose();
      if (haze) { R.distortScene.remove(haze); haze.geometry.dispose(); haze.material.dispose(); }
    },
  });
  e.setLevel = setLevel;
  e.setColor = (cc) => { c.set(cc); hm.uniforms.uColor.value.copy(hdr(c, 2)); sheets.forEach((s) => { s.material.uniforms.uColor.value.copy(hdr(c, 1.9)); s.material.uniforms.uCore.value.copy(hdr(c.clone().lerp(new THREE.Color(1, 1, 1), 0.6), 2.6)); }); };
  return e;
}

export { releasePillar };
