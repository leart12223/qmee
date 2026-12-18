// Fan-made canon character models (private builds only).
//
// `node build.mjs --fan` embeds convergence/models_fan/manifest.json + its glbs as virtual:fanmodels;
// the default build embeds an empty list, so nothing here runs and every caller falls back to the
// procedural / VRM characters. The models are MMD (pmx) characters converted to glb by
// tools in the private workflow (skeleton, textures and a few face morphs kept; see
// credits/characters.md for the authors). They are NOT redistributable: models_fan/ is git-ignored.
//
// A fan character behaves like a VRM character for the rest of the game (character.js
// updateCharacter's `char.vrm` path): our authored clips drive an invisible kit skeleton and each
// frame the world-space rotation deltas are retargeted onto the MMD bones (MMD A-pose rest is
// handled by per-bone alignment, exactly like rig_vrm.js). Hips rotation goes to 下半身 and the
// root translation to センター (MMD keeps upper and lower body as siblings).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import fan from 'virtual:fanmodels';
import { REST, BONE_NAMES, san, gripSocket, Animator, initRest } from './anim.js';
import { charMat, lineColorFor } from './rig_toon.js';
import { loadKitAsset } from './rig_glb.js';
import { smoothOutlineNormals } from './toon.js';
import { buildWeaponMesh } from './rig_parts.js';
import { Springs } from './rig_spring.js';

export const FAN_MODELS = fan.list || [];
export const fanCredits = () => FAN_MODELS.filter((e) => fan.files && fan.files[e.id]).map((e) => e.credit).filter((c, i, a) => c && a.indexOf(c) === i);

// ---------------------------------------------------------------- loading
const TPL = {}, PROPS = {};
let readyP = null, done = false;
const WAIT = {};
export const fanHas = (id) => !!TPL[id];
export function fanWhen(id) {
  if (TPL[id] || done || !FAN_MODELS.some((e) => e.id === id)) return Promise.resolve(!!TPL[id]);
  fanReady(); return new Promise((r) => (WAIT[id] ||= []).push(r));
}
export const fanPending = (id) => !done && !TPL[id] && FAN_MODELS.some((e) => e.id === id && fan.files && fan.files[id]);
export function fanReady() {
  if (readyP) return readyP;
  readyP = (async () => {
    if (!FAN_MODELS.length) { done = true; return false; }
    try { initRest(loadKitAsset('base_body_m').nodes); } catch (e) { /* kit missing: REST stays empty */ }
    const L = new GLTFLoader();
    for (const e of FAN_MODELS) {
      const b64 = fan.files && fan.files[e.id];
      if (b64) {
        try {
          const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
          const gltf = await L.parseAsync(bin.buffer, '');
          if (e.kind === 'prop') PROPS[e.id] = prepProp(gltf, e);
          else TPL[e.id] = prepTemplate(gltf, e);
        } catch (err) { console.warn('fan model failed', e.id, err); }
      }
      for (const r of WAIT[e.id] || []) r(!!TPL[e.id]); delete WAIT[e.id];
      await new Promise((r) => setTimeout(r, 0));
    }
    done = true;
    for (const k of Object.keys(WAIT)) { for (const r of WAIT[k]) r(!!TPL[k]); delete WAIT[k]; }
    return Object.keys(TPL).length > 0;
  })();
  return readyP;
}
if (typeof window !== 'undefined') { window.__FAN = { has: fanHas, list: FAN_MODELS, tpl: TPL }; if (FAN_MODELS.length) fanReady(); }

// ---------------------------------------------------------------- template prep
const K2V = { hips: 'hips', spine: 'spine', chest: 'chest', neck: 'neck', head: 'head', 'shoulder.L': 'leftShoulder', 'shoulder.R': 'rightShoulder',
  'upper_arm.L': 'leftUpperArm', 'upper_arm.R': 'rightUpperArm', 'forearm.L': 'leftLowerArm', 'forearm.R': 'rightLowerArm', 'hand.L': 'leftHand', 'hand.R': 'rightHand',
  'thigh.L': 'leftUpperLeg', 'thigh.R': 'rightUpperLeg', 'shin.L': 'leftLowerLeg', 'shin.R': 'rightLowerLeg', 'foot.L': 'leftFoot', 'foot.R': 'rightFoot' };
// direction used to align each humanoid bone with the kit bone (null = keep frames as they are)
const VCHILD = { spine: 'chest', chest: 'neck', neck: 'head', leftShoulder: 'leftUpperArm', rightShoulder: 'rightUpperArm',
  leftUpperArm: 'leftLowerArm', rightUpperArm: 'rightLowerArm', leftLowerArm: 'leftHand', rightLowerArm: 'rightHand', leftHand: 'leftMiddleProximal', rightHand: 'rightMiddleProximal',
  leftUpperLeg: 'leftLowerLeg', rightUpperLeg: 'rightLowerLeg', leftLowerLeg: 'leftFoot', rightLowerLeg: 'rightFoot' };
const KCHILD = { spine: 'chest', chest: 'neck', neck: 'head', 'shoulder.L': 'upper_arm.L', 'shoulder.R': 'upper_arm.R', 'upper_arm.L': 'forearm.L', 'upper_arm.R': 'forearm.R',
  'forearm.L': 'hand.L', 'forearm.R': 'hand.R', 'thigh.L': 'shin.L', 'thigh.R': 'shin.R', 'shin.L': 'foot.L', 'shin.R': 'foot.R' };
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'], SEGS = ['Proximal', 'Intermediate', 'Distal'];

function prepProp(gltf, e) {
  let mesh = null; gltf.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
  return { mesh, entry: e };
}

function prepTemplate(gltf, e) {
  const scene = gltf.scene;
  let info = null; scene.traverse((o) => { if (!info && o.userData && o.userData.fan) info = o.userData.fan; });
  if (!info) throw new Error('no fan info');
  const byName = {}; scene.traverse((o) => { if (o.name && !byName[o.name]) byName[o.name] = o; });
  const hum = {}; for (const [k, v] of Object.entries(info.humanoid)) if (byName[v]) hum[k] = v;
  const C = new THREE.Group(); C.add(scene); C.updateMatrixWorld(true);
  const restQ = {}, restP = {};
  scene.traverse((o) => { if (o.name) { restQ[o.name] = o.getWorldQuaternion(new THREE.Quaternion()); restP[o.name] = o.getWorldPosition(new THREE.Vector3()); } });
  const meshes = []; scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  for (const m of meshes) smoothOutlineNormals(m.geometry);
  C.remove(scene);
  const height = info.height || 1.7;
  const S = (e.height || 1.78) / height;
  const T = { id: e.id, entry: e, scene, hum, restQ, restP, center: info.center && byName[info.center] ? info.center : null, S, meshNames: meshes.map((m) => m.name) };
  // ---- kit alignment ----
  const align = {}, invKT = {};
  const vdir = (vb) => { const a = restP[hum[vb]], c = VCHILD[vb] && hum[VCHILD[vb]] ? restP[hum[VCHILD[vb]]] : null; return c ? c.clone().sub(a).normalize() : null; };
  for (const kb of Object.keys(K2V)) {
    const vb = K2V[kb]; if (!hum[vb]) continue;
    let kd = KCHILD[kb] ? REST.worldPos[KCHILD[kb]].clone().sub(REST.worldPos[kb]).normalize() : null;
    const vd = vdir(vb);
    if (/hand/.test(kb)) kd = REST.dir[kb].clone();
    align[kb] = kd && vd && vd.lengthSq() > 0.5 ? new THREE.Quaternion().setFromUnitVectors(kd, vd) : new THREE.Quaternion();
    invKT[kb] = align[kb].clone().multiply(REST.world[kb]).invert();
  }
  T.align = align; T.invKT = invKT;
  const order = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', 'leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand',
    'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg', 'leftFoot', 'rightFoot'].filter((v) => hum[v]);
  const V2K = {}; for (const [k, v] of Object.entries(K2V)) V2K[v] = k;
  T.order = order.map((v) => ({ v, node: hum[v], k: V2K[v] || null }));
  // fists (relaxed curl): curl axis in character space -> bone local
  T.fingers = [];
  for (const side of ['left', 'right']) {
    const s = side === 'left' ? 1 : -1;
    for (const f of FINGERS) for (let si = 0; si < 3; si++) {
      const name = hum[side + f + SEGS[si]]; if (!name) continue;
      const axisC = f === 'Thumb' ? new THREE.Vector3(0, 1, 0).multiplyScalar(s) : new THREE.Vector3(0, 0, -s);
      const axisL = axisC.applyQuaternion(restQ[name].clone().invert()).normalize();
      const amt = f === 'Thumb' ? [0.2, 0.35, 0.3][si] : [1.15, 1.3, 0.8][si] * (f === 'Index' ? 0.9 : 1);
      T.fingers.push({ name, side, axisL, amt });
    }
  }
  // ---- coat tails: bones hanging off the hips that sit below it (MMD "スカート" rows) ----
  const hipsN = byName[hum.hips];
  T.tails = [];
  if (hipsN) for (const c of hipsN.children) {
    if (!c.isBone || Object.values(hum).includes(c.name)) continue;
    const p = restP[c.name], h = restP[hum.hips];
    if (p.y > h.y + 0.05) continue;
    const lx = restP[hum.leftUpperLeg] ? restP[hum.leftUpperLeg].x : 0.1;
    T.tails.push({ name: c.name, side: p.x >= 0 === lx >= 0 ? 'left' : 'right', w: Math.min(1, Math.abs(p.x - h.x) / (Math.abs(lx - h.x) * 1.6 + 1e-3)), front: Math.sign(p.z - h.z) });
  }
  return T;
}

// outline hull that follows morph targets (the face mesh blinks / talks)
const OUTLINE_VS = `
uniform float uWidth;
attribute vec3 outlineNormal; attribute float outlineWidth; attribute vec3 lineColor;
varying vec3 vLine;
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
void main(){
  vec3 objectNormal = outlineNormal;
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  vec3 n = normalize(normalMatrix * objectNormal);
  float d = clamp(-mvPosition.z, 0.8, 30.0);
  float w = uWidth * outlineWidth * d * 1.7 / projectionMatrix[1][1];
  mvPosition.xyz += n * w;
  mvPosition.z -= 0.0015 * d;
  vLine = lineColor;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const OUTLINE_FS = `
varying vec3 vLine;
#include <common>
#include <fog_pars_fragment>
void main(){ gl_FragColor = vec4(vLine, 1.0);
  #include <fog_fragment>
}`;
function fanOutlineMat(width) {
  return new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uWidth: { value: width } }]), vertexShader: OUTLINE_VS, fragmentShader: OUTLINE_FS, side: THREE.BackSide, fog: true });
}

// ---------------------------------------------------------------- per-character rig
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v = new THREE.Vector3(), _I = new THREE.Quaternion();

export class FanRig {
  constructor(custom, id) {
    const T = TPL[id]; this.T = T; this.custom = custom;
    this.scene = skClone(T.scene);
    this.byName = {}; this.scene.traverse((o) => { if (o.name && !this.byName[o.name]) this.byName[o.name] = o; });
    this.container = new THREE.Group(); this.container.name = 'fan_body'; this.container.add(this.scene);
    this.container.updateMatrixWorld(true);
    this.hs = 1; this.legLift = 0;
    this.springs = []; this.springBones = {};
    this.sbm = { update() {} };
  }
  J(b) { if (b === 'root') return new THREE.Vector3(); const v = K2V[b]; const n = v && this.T.hum[v]; return n ? this.T.restP[n].clone().multiplyScalar(this.T.S) : null; }

  build() {
    const T = this.T;
    // ---- materials: our toon shader over the model's own textures (no recolouring) ----
    this.mats = []; this.morphMeshes = [];
    const meshes = []; this.scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
    for (const mesh of meshes) {
      const src = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const out = src.map((m) => {
        const f = (m.userData && m.userData.fan) || {};
        const kind = f.kind === 'hair' ? 'hair' : f.kind === 'face' ? 'face' : 'cloth';
        const hex = m.map ? '#ffffff' : '#' + m.color.getHexString();
        // lenses (manifest "seeThrough": texture names) are drawn see-through so the eyes read
        const st = T.entry.seeThrough || [], see = (f.tex && st.includes(f.tex)) || (!f.tex && st.includes(f.names));
        if (see) { m.transparent = true; m.opacity = 0.28; }
        const tm = charMat(hex, { kind, map: m.map || null, side: m.side, alphaTest: m.alphaTest || 0, transparent: m.transparent, opacity: m.opacity,
          shade: kind === 'face' ? '#e2c2c0' : kind === 'hair' ? '#8c8ca4' : '#aeb0c8', lit: kind === 'face' ? 0.3 : 0, sheen: kind === 'hair' ? 0.12 : undefined });
        const avg = f.avg || [200, 200, 200];
        const avgHex = '#' + new THREE.Color(avg[0] / 255, avg[1] / 255, avg[2] / 255).getHexString();
        tm.userData.line = lineColorFor(avgHex, kind === 'face' ? 'skin' : kind);
        tm.userData.edge = f.edge === 0 || see ? 0 : 1;
        if (see) { tm.depthWrite = false; tm.userData.toon.uSheen.value = 0.8; }
        tm.userData.fanKind = kind;
        return tm;
      });
      mesh.material = out.length === 1 ? out[0] : out; this.mats.push(...out);
      mesh.castShadow = true; mesh.frustumCulled = false;
      if (mesh.morphTargetInfluences && mesh.morphTargetDictionary) this.morphMeshes.push(mesh);
      // ---- outline hull: per-vertex line colour + width from each material group ----
      const g = mesh.geometry, n = g.attributes.position.count;
      const la = new Float32Array(n * 3), wa = new Float32Array(n);
      const groups = g.groups.length ? g.groups : [{ start: 0, count: g.index.count, materialIndex: 0 }];
      for (const gr of groups) {
        const m = out[gr.materialIndex] || out[0]; const lc = m.userData.line;
        const w = m.userData.edge ? (m.userData.fanKind === 'face' ? 0.7 : m.alphaTest > 0 ? 0.6 : 1) : 0;
        for (let i = gr.start; i < gr.start + gr.count; i++) { const v = g.index.getX(i); lc.toArray(la, v * 3); wa[v] = w; }
      }
      const og = new THREE.BufferGeometry();
      for (const k of ['position', 'skinIndex', 'skinWeight', 'outlineNormal']) og.setAttribute(k, g.attributes[k]);
      og.setAttribute('normal', g.attributes.outlineNormal || g.attributes.normal);
      og.setAttribute('lineColor', new THREE.BufferAttribute(la, 3)); og.setAttribute('outlineWidth', new THREE.BufferAttribute(wa, 1));
      og.setIndex(g.index); og.morphAttributes = g.morphAttributes; og.morphTargetsRelative = g.morphTargetsRelative;
      const om = new THREE.SkinnedMesh(og, fanOutlineMat(0.0032)); om.name = 'outline'; om.userData.isOutline = true; om.userData.noOutline = true; om.castShadow = false; om.frustumCulled = false; om.raycast = () => {};
      om.bind(mesh.skeleton, mesh.bindMatrix); om.position.copy(mesh.position); om.quaternion.copy(mesh.quaternion); om.scale.copy(mesh.scale);
      if (mesh.morphTargetInfluences) { om.morphTargetInfluences = mesh.morphTargetInfluences; om.morphTargetDictionary = mesh.morphTargetDictionary; }
      mesh.parent.add(om);
    }
    this.body = meshes[0];
    // ---- kit proxies (kit bone frames on the model bones) ----
    const boneOf = (k) => { if (k === 'root') return this.byName[T.hum.hips]; const v = K2V[k]; return v ? this.byName[T.hum[v]] : null; };
    const proxies = {};
    for (const k of BONE_NAMES) {
      if (k === 'root') continue; const b = boneOf(k); if (!b) continue;
      const p = new THREE.Group(); p.name = 'kit_' + san(k);
      const Wv = b.getWorldQuaternion(new THREE.Quaternion());
      p.quaternion.copy(Wv.clone().invert().multiply(T.align[k] || _I).multiply(REST.world[k]));
      const ws = b.getWorldScale(new THREE.Vector3());
      p.scale.set(1 / (T.S * ws.x), 1 / (T.S * ws.y), 1 / (T.S * ws.z));
      b.add(p); proxies[k] = p;
    }
    proxies.root = this.container;
    this.proxies = proxies;
    this.container.scale.setScalar(T.S);
    this.group = this.container;
    // retarget scratch
    this.KW = {}; this.KP = {}; for (const k of BONE_NAMES) { this.KW[k] = new THREE.Quaternion(); this.KP[k] = new THREE.Vector3(); }
    this.D = {}; for (const k of Object.keys(K2V)) this.D[k] = new THREE.Quaternion();
    this.memo = new Map();
    this.nodes = T.order.map((o) => ({ ...o, obj: this.byName[o.node], rest: T.restQ[o.node] }));
    this.centerObj = T.center ? this.byName[T.center] : this.byName[T.hum.hips];
    this.centerRest = this.centerObj.position.clone();
    const hipH = T.restP[T.hum.hips].y * T.S; this.hipK = REST.worldPos.hips ? hipH / REST.worldPos.hips.y : 1;
    this.fingerObjs = T.fingers.map((f) => ({ ...f, obj: this.byName[f.name], restL: this.byName[f.name].quaternion.clone() })).filter((f) => f.obj);
    this.curl = { left: 0.9, right: 1.0 };
    this.tailObjs = T.tails.map((t) => ({ ...t, obj: this.byName[t.name], restL: this.byName[t.name].quaternion.clone() })).filter((t) => t.obj);
    this.legs = ['left', 'right'].map((s) => ({ s, thigh: this.byName[T.hum[s + 'UpperLeg']], hips: this.byName[T.hum.hips], rest: T.restQ[T.hum[s + 'UpperLeg']], hipsRest: T.restQ[T.hum.hips] }));
    this.swing = { left: new THREE.Quaternion(), right: new THREE.Quaternion() };
    this.feet = ['leftFoot', 'rightFoot'].map((v) => T.hum[v] && this.byName[T.hum[v]]).filter(Boolean).map((obj) => ({ obj, restY: T.restP[obj.name].y }));
    return this;
  }

  _world(o) {
    if (o === this.container || !o || o === this.scene.parent) return _I;
    let w = this.memo.get(o); if (w) return w;
    w = this._world(o.parent).clone().multiply(o.quaternion); this.memo.set(o, w); return w;
  }

  retarget(kb) {
    const T = this.T, KW = this.KW, KP = this.KP;
    for (const k of BONE_NAMES) {
      const b = kb[k]; const p = REST.parent[k];
      if (!p) { KW[k].copy(b.quaternion); KP[k].copy(b.position); continue; }
      KW[k].copy(KW[p]).multiply(b.quaternion);
      KP[k].copy(b.position).applyQuaternion(KW[p]).add(KP[p]);
    }
    for (const k of Object.keys(this.D)) if (T.invKT[k]) this.D[k].copy(KW[k]).multiply(T.invKT[k]);
    this.memo.clear();
    // root translation on センター (kit metres -> model units, scaled by the hip-height ratio)
    _v.copy(KP.hips).sub(REST.worldPos.hips).multiplyScalar(this.hipK / T.S);
    this.centerObj.position.copy(this.centerRest).add(_v);
    for (const n of this.nodes) {
      const D = n.k ? this.D[n.k] : this.D.chest;
      const Wv = _q.copy(D).multiply(n.rest);
      const pw = this._world(n.obj.parent);
      n.obj.quaternion.copy(_q2.copy(pw).invert().multiply(Wv));
      this.memo.set(n.obj, Wv.clone());
    }
    // foot contact: the lower foot sits as high above the ground as the kit's lower foot does
    // (proportions differ from the kit, so the same joint angles would sink or float the soles)
    if (this.feet.length === 2) {
      const kitLow = Math.min(KP['foot.L'].y - REST.worldPos['foot.L'].y, KP['foot.R'].y - REST.worldPos['foot.R'].y);
      this.container.updateWorldMatrix(true, false);
      _m.copy(this.container.matrixWorld).invert();
      let low = 1e9;
      for (const f of this.feet) { f.obj.updateWorldMatrix(true, false); _v.setFromMatrixPosition(f.obj.matrixWorld).applyMatrix4(_m); low = Math.min(low, _v.y - f.restY); }
      this.centerObj.position.y += kitLow / T.S - low;
    }
    for (const f of this.fingerObjs) f.obj.quaternion.copy(f.restL).multiply(_q.setFromAxisAngle(f.axisL, f.amt * this.curl[f.side]));
    // coat tails follow the thighs a little (no cloth physics on these models)
    if (this.tailObjs.length) {
      for (const L of this.legs) {
        if (!L.thigh) continue;
        // thigh swing relative to the hips, in hips space: S = inv(Wh)*Wt * inv(inv(Wh0)*Wt0)
        const Wh = this._world(L.hips), Wt = this._world(L.thigh);
        this.swing[L.s].copy(Wh).invert().multiply(Wt).multiply(_q2.copy(L.rest).invert().multiply(L.hipsRest));
      }
      for (const t of this.tailObjs) {
        _q3.slerpQuaternions(_I, this.swing[t.side], 0.55 * t.w * (t.front > 0 ? 1 : 0.6));
        t.obj.quaternion.copy(_q3).multiply(t.restL); // tails are direct children of the hips bone
      }
    }
  }

  setExpressions(w) {
    for (const mesh of this.morphMeshes) {
      const m = mesh.morphTargetInfluences, d = mesh.morphTargetDictionary; m.fill(0);
      for (const [name, v] of Object.entries(w)) { if (!v) continue; const i = d[name]; if (i !== undefined) m[i] = Math.min(1, m[i] + v); }
      if (m[d.blink] > 0 && d.happy === undefined) m[d.blink] = Math.min(1, m[d.blink]);
    }
  }
}

// ---------------------------------------------------------------- character
function kitProxySkeleton() {
  const bones = {};
  for (const b of BONE_NAMES) {
    const bone = new THREE.Bone(); bone.name = san(b);
    bone.position.copy(REST.pos[b]); bone.quaternion.copy(REST.local[b]);
    const p = REST.parent[b]; if (p) bones[p].add(bone);
    bones[b] = bone;
  }
  const holder = new THREE.Group(); holder.add(bones.root);
  return { bones, holder };
}
function multiEmissive(arr) {
  const proxy = { setScalar(v) { for (const m of arr) m.emissive && m.emissive.setScalar(v); return proxy; }, set(v) { for (const m of arr) m.emissive && m.emissive.set(v); return proxy; }, setHex(v) { for (const m of arr) m.emissive && m.emissive.setHex(v); return proxy; }, copy(c) { for (const m of arr) m.emissive && m.emissive.copy(c); return proxy; } };
  Object.defineProperty(arr, 'emissive', { value: proxy, enumerable: false });
}

// fan bow (Heilig Bogen) replacing the procedural reishi crescent
function fanBow(J, glow) {
  const P = PROPS.fan_bogen; if (!P || !P.mesh || !J.offhand) return;
  const off = J.offhand.getObjectByName('offhandMesh'); if (!off) return;
  for (const o of [...off.children]) if (!o.isLine) o.visible = false;
  const src = P.mesh.material;
  const m = new THREE.MeshBasicMaterial({ map: src.map, color: '#ffffff', transparent: true, opacity: Math.max(0.6, src.opacity || 0.75), side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const bow = new THREE.Mesh(P.mesh.geometry, m); bow.name = 'fanBow'; bow.userData.noOutline = true;
  // the pmx stands the bow up along +Y with the belly toward -Z; socket: limbs along Z, bowing toward +X
  const sz = P.mesh.geometry.boundingBox || (P.mesh.geometry.computeBoundingBox(), P.mesh.geometry.boundingBox);
  const len = sz.max.y - sz.min.y; const s = 1.05 / Math.max(0.2, len);
  bow.scale.setScalar(s); bow.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  off.add(bow);
  // soft glow halo
  const halo = new THREE.Mesh(P.mesh.geometry, new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.25, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  halo.scale.setScalar(1.04); halo.userData.noOutline = true; bow.add(halo);
}

// buildCharacter() calls this for customs with `fan: <id>` once fanHas(id)
export function buildFanCharacter(c, id, opts, makeMats) {
  const rig = new FanRig(c, id).build();
  const { mats, ch } = makeMats(c);
  rig.mats.forEach((m, i) => (mats['fan_' + i] = m));
  const root = new THREE.Group(); root.name = 'character'; root.add(rig.container);
  const joints = {};
  for (const [n, p] of Object.entries(rig.proxies)) joints[n] = p;
  for (const s of ['R', 'L']) {
    const sock = new THREE.Group(); sock.name = s === 'R' ? 'weapon' : 'offhand';
    const gs = gripSocket(s); sock.position.copy(gs.pos); sock.quaternion.copy(gs.rot);
    joints['hand.' + s].add(sock); joints[s === 'R' ? 'weapon' : 'offhand'] = sock;
  }
  Object.defineProperty(joints, '_ch', { value: ch, enumerable: false, configurable: true });
  Object.defineProperty(joints, '_race', { value: c.race, enumerable: false, writable: true });
  Object.defineProperty(joints, '_release', { value: 0, enumerable: false, writable: true });
  Object.defineProperty(joints, '_power', { value: c.power, enumerable: false, writable: true });
  const weapon = buildWeaponMesh(c.weapon, joints, ch, { release: 0, race: c.race });
  if (c.weapon === 'wpn_quincy_bow') fanBow(joints, c.colors.glow);
  // height comes from the model manifest (custom.height only sizes the kit fallback)
  ch('glow'); ch('black'); ch('mask_bone');
  multiEmissive(rig.mats);
  const kitSk = kitProxySkeleton();
  const anim = new Animator(root, kitSk.bones, kitSk.holder);
  const springs = new Springs([], {});
  const char = { root, joints, mats, weapon, custom: c, face: 'neutral', rig, anim, springs, vrm: 'fan:' + id, fan: id, kitBones: kitSk.bones,
    hipsBase: rig.J('hips').y, blinkT: 2 + Math.random() * 3, _hitAlt: 0, expW: {}, _sc: { scale: { x: 1 } } };
  root.userData.character = char;
  anim.play(opts.clip || 'idle', { fade: 0 });
  anim.update(Math.random() * 2);
  rig.retarget(kitSk.bones);
  root.updateMatrixWorld(true);
  return char;
}
