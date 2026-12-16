// VRM anime characters (VIPE Heroes, CC BY — see credits/characters.md).
//
// The VRMs are embedded (virtual:models2, list "vrm"), parsed ONCE at startup (async, three-vrm)
// into templates; every character is then a synchronous clone: the game can keep calling
// buildCharacter() synchronously once vrmReady() has resolved.
//
// Per clone we build:
//  - one body SkinnedMesh whose triangles are split into material groups: textured skin, painted
//    tight cloth (region plan of the outfit, same idea as the kit body), hair and irises (grey
//    atlas regions tinted by the creator colours) — all with our toon material (rig_toon.js)
//  - inverted-hull outlines, the outfit's loose garments (rig_garments.js) skinned to the VRM bones
//  - spring bones: the model's own VRM spring bones (hair) via three-vrm + our verlet chains (cloth)
//  - expressions (blink / talk / angry / hurt / shock) from the VRM blend shapes
//  - "kit proxies": Groups on the VRM bones whose frames match the kit skeleton, so weapons,
//    accessories, masks and the game's release extras keep their kit-space offsets
// Animation: our authored clips drive an invisible kit skeleton (anim.js Animator); each frame the
// world-space rotation deltas are retargeted onto the VRM raw bones.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { VRMLoaderPlugin, VRMSpringBoneJoint, VRMSpringBoneManager, VRMSpringBoneCollider } from '@pixiv/three-vrm';
import kit from 'virtual:models2';
import { REST, BONE_NAMES, san, initRest } from './anim.js';
import { loadKitAsset } from './rig_glb.js';
import { outlineMat, lineColorFor } from './rig_toon.js';
import { mergeSkinned } from './rig.js';

// ---------------------------------------------------------------- catalogue
export const VRM_MODELS = (kit.manifest.vrm || []).map((e) => ({ id: e.id, body: e.body, source: e.source }));
// hair option -> base model, per sex (the VRM's own hair is the style; colours are free)
const HAIR_TO_VRM = {
  m: { hair_spiky: 'vrm_m_spiky', hair_mohawk: 'vrm_m_spiky', hair_short: 'vrm_m_short', hair_side_part: 'vrm_m_short', hair_bob_strand: 'vrm_m_short', hair_bald: 'vrm_m_short',
    hair_wild_spikes: 'vrm_m_wild', hair_long_spikes: 'vrm_m_wild', hair_messy_mid: 'vrm_m_wild', hair_slicked_back: 'vrm_m_swept', hair_undercut: 'vrm_m_swept',
    hair_long_straight: 'vrm_f_twin', hair_long_flowing: 'vrm_f_twin', hair_hime: 'vrm_f_twin', hair_twin_tails: 'vrm_f_twin', hair_ponytail: 'vrm_f_braid', hair_bun: 'vrm_f_curly' },
  f: { hair_spiky: 'vrm_f_curly', hair_mohawk: 'vrm_f_curly', hair_short: 'vrm_f_bob', hair_side_part: 'vrm_f_bob', hair_bob_strand: 'vrm_f_bob', hair_bald: 'vrm_f_bob',
    hair_wild_spikes: 'vrm_f_curly', hair_long_spikes: 'vrm_f_twin', hair_messy_mid: 'vrm_f_curly', hair_slicked_back: 'vrm_f_bob', hair_undercut: 'vrm_f_bob',
    hair_long_straight: 'vrm_f_twin', hair_long_flowing: 'vrm_f_twin', hair_hime: 'vrm_f_twin', hair_twin_tails: 'vrm_f_twin', hair_ponytail: 'vrm_f_braid', hair_bun: 'vrm_f_curly' },
};
export function vrmIdFor(c) {
  const known = (id) => !!id && (TPL[id] || (!loadDone && VRM_MODELS.some((m) => m.id === id))); // loaded, or still loading
  if (c.vrm && known(c.vrm)) return c.vrm;
  const sex = c.body === 'f' ? 'f' : 'm';
  const id = HAIR_TO_VRM[sex][c.hair] || (sex === 'f' ? 'vrm_f_bob' : 'vrm_m_short');
  return known(id) ? id : Object.keys(TPL)[0] || null;
}

// ---------------------------------------------------------------- loading
const TPL = {};
let readyP = null, isReady = false, loadDone = false;
export const vrmIsReady = () => isReady;
// Models are parsed one at a time (a few hundred ms each); a model somebody asked for jumps the
// queue, so the player's character is usually ready long before all eight are.
const WAIT = {}; let queue = null;
export function vrmHas(id) { return !!TPL[id]; }
export function vrmWhen(id) {
  if (TPL[id] || loadDone) return Promise.resolve(!!TPL[id]);
  vrmReady();
  if (queue) { const i = queue.findIndex((e) => e.id === id); if (i > 0) queue.unshift(...queue.splice(i, 1)); }
  return new Promise((res) => (WAIT[id] ||= []).push(res));
}
export const vrmTimes = {};
export function vrmReady() {
  if (readyP) return readyP;
  queue = [...(kit.manifest.vrm || [])];
  readyP = (async () => {
    initRest(loadKitAsset('base_body_m').nodes);
    const files = kit.files || {};
    const L = new GLTFLoader();
    L.register((p) => new VRMLoaderPlugin(p, { autoUpdateHumanBones: false }));
    L.setMeshoptDecoder(MeshoptDecoder);
    await MeshoptDecoder.ready;
    while (queue.length) {
      const e = queue.shift();
      const b64 = files[e.id];
      if (b64) {
        const t0 = performance.now();
        try {
          const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
          const gltf = await L.parseAsync(bin.buffer, '');
          const t1 = performance.now();
          TPL[e.id] = prepTemplate(e.id, gltf, e);
          vrmTimes[e.id] = [Math.round(t1 - t0), Math.round(performance.now() - t1)]; // [parse, prep] ms
        } catch (err) { console.warn('VRM load failed', e.id, err); }
      }
      for (const r of WAIT[e.id] || []) r(!!TPL[e.id]); delete WAIT[e.id];
      await new Promise((r) => setTimeout(r, 0)); // let the game breathe between models
    }
    isReady = Object.keys(TPL).length > 0; loadDone = true;
    for (const k of Object.keys(WAIT)) { for (const r of WAIT[k]) r(!!TPL[k]); delete WAIT[k]; }
    return isReady;
  })();
  return readyP;
}
if (typeof window !== 'undefined') { window.__VRM = { times: vrmTimes, has: vrmHas, ready: () => isReady }; vrmReady(); }

// ---------------------------------------------------------------- template prep
const K2V = { hips: 'hips', spine: 'spine', chest: 'chest', neck: 'neck', head: 'head', 'shoulder.L': 'leftShoulder', 'shoulder.R': 'rightShoulder',
  'upper_arm.L': 'leftUpperArm', 'upper_arm.R': 'rightUpperArm', 'forearm.L': 'leftLowerArm', 'forearm.R': 'rightLowerArm', 'hand.L': 'leftHand', 'hand.R': 'rightHand',
  'thigh.L': 'leftUpperLeg', 'thigh.R': 'rightUpperLeg', 'shin.L': 'leftLowerLeg', 'shin.R': 'rightLowerLeg', 'foot.L': 'leftFoot', 'foot.R': 'rightFoot' };
const VCHILD = { hips: 'spine', spine: 'chest', chest: 'upperChest', upperChest: 'neck', neck: 'head', leftShoulder: 'leftUpperArm', rightShoulder: 'rightUpperArm',
  leftUpperArm: 'leftLowerArm', rightUpperArm: 'rightLowerArm', leftLowerArm: 'leftHand', rightLowerArm: 'rightHand', leftHand: 'leftMiddleProximal', rightHand: 'rightMiddleProximal',
  leftUpperLeg: 'leftLowerLeg', rightUpperLeg: 'rightLowerLeg', leftLowerLeg: 'leftFoot', rightLowerLeg: 'rightFoot', leftFoot: 'leftToes', rightFoot: 'rightToes' };
const KCHILD = { hips: 'spine', spine: 'chest', chest: 'neck', neck: 'head', 'shoulder.L': 'upper_arm.L', 'shoulder.R': 'upper_arm.R', 'upper_arm.L': 'forearm.L', 'upper_arm.R': 'forearm.R',
  'forearm.L': 'hand.L', 'forearm.R': 'hand.R', 'thigh.L': 'shin.L', 'thigh.R': 'shin.R', 'shin.L': 'foot.L', 'shin.R': 'foot.R' };
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'], SEGS = ['Proximal', 'Intermediate', 'Distal'];
const SCALE = 1.1; // VIPE heroes are ~1.62 m with hair; the game's kit is ~1.78 m

function regionOfBone(hb) {
  if (!hb) return 'torso';
  if (/Shoulder|UpperArm/.test(hb)) return 'upper_arms';
  if (/LowerArm/.test(hb)) return 'forearms';
  if (/Hand|Thumb|Index|Middle|Ring|Little/.test(hb)) return 'hands';
  if (/UpperLeg/.test(hb)) return 'thighs';
  if (/LowerLeg/.test(hb)) return 'shins';
  if (/Foot|Toes/.test(hb)) return 'feet';
  if (hb === 'neck') return 'neck';
  if (/head|Eye|jaw/i.test(hb)) return 'head';
  return 'torso';
}

function prepTemplate(id, gltf, entry) {
  const vrm = gltf.userData.vrm; const scene = vrm.scene;
  vrm.humanoid?.normalizedHumanBonesRoot?.removeFromParent();
  const flip = vrm.meta?.metaVersion === '0';
  // ---- spring bones (re-created per clone) ----
  const sbm = vrm.springBoneManager;
  const cgs = sbm ? sbm.colliderGroups : [];
  const colliderGroups = cgs.map((g) => ({ colliders: g.colliders.map((c) => ({ bone: c.parent?.name, shape: c.shape, pos: c.position.clone() })) }));
  const joints = sbm ? [...sbm.joints].map((j) => ({ bone: j.bone.name, child: j.child ? j.child.name : null, settings: { ...j.settings, gravityDir: j.settings.gravityDir.clone() }, groups: j.colliderGroups.map((g) => cgs.indexOf(g)).filter((i) => i >= 0), center: j.center ? j.center.name : null })) : [];
  if (sbm) for (const c of sbm.colliders) c.removeFromParent();
  // ---- humanoid ----
  const hum = {}; const hbOfNode = new Map();
  for (const n of Object.keys(vrm.humanoid.humanBones)) { const node = vrm.humanoid.getRawBoneNode(n); if (node) { hum[n] = node.name; hbOfNode.set(node.name, n); } }
  // ---- rest (container space: the model rotated to face +Z, unscaled) ----
  const C = new THREE.Group(); C.add(scene); scene.rotation.y = flip ? Math.PI : 0; C.updateMatrixWorld(true);
  const restQ = {}, restP = {};
  scene.traverse((o) => { restQ[o.name] = o.getWorldQuaternion(new THREE.Quaternion()); restP[o.name] = o.getWorldPosition(new THREE.Vector3()); });
  const hipsNode = scene.getObjectByName(hum.hips);
  const hipsParentInv = hipsNode.parent.matrixWorld.clone().invert();
  // ---- meshes ----
  const meshes = []; scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const mname = (o) => (Array.isArray(o.material) ? o.material[0] : o.material).name.replace(/ \(Outline\)/, '');
  const prim = {}; for (const m of meshes) prim[mname(m)] = m;
  const body = prim.body_Mat, clothes = prim.clothes_Mat;
  const geo = body.geometry;
  const nV = geo.attributes.position.count;
  // per-vertex region + rest position (container space)
  const skel = body.skeleton, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  const boneRegion = skel.bones.map((b) => { let o = b; while (o && !hbOfNode.has(o.name)) o = o.parent; return regionOfBone(o ? hbOfNode.get(o.name) : null); });
  const vRegion = new Array(nV), vPos = new Float32Array(nV * 3), tv = new THREE.Vector3();
  for (let i = 0; i < nV; i++) {
    let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > bw) { bw = w; best = SI.getComponent(i, k); } }
    vRegion[i] = boneRegion[best];
    tv.fromBufferAttribute(geo.attributes.position, i); body.applyBoneTransform(i, tv); tv.applyMatrix4(body.matrixWorld); tv.toArray(vPos, i * 3); // quantized: positions only make sense skinned
  }
  // triangles of the body primitive with their region
  const tris = (m) => (m ? Array.from(m.geometry.index.array) : []);
  const bodyIdx = tris(body); const hairMesh = prim.hair_Mat, eyeMesh = prim.eye_Mat; // own vertex arrays (meshopt reorders per primitive)
  const triRegion = new Array(bodyIdx.length / 3);
  for (let t = 0; t < bodyIdx.length; t += 3) {
    const a = vRegion[bodyIdx[t]], b = vRegion[bodyIdx[t + 1]], c = vRegion[bodyIdx[t + 2]];
    triRegion[t / 3] = a === b || a === c ? a : b === c ? b : a;
  }
  // outline attributes on the shared template geometry
  const addOutlineAttrs = (g) => { if (!g.attributes.outlineNormal) { g.setAttribute('outlineNormal', g.attributes.normal); g.setAttribute('outlineWidth', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); } };
  addOutlineAttrs(geo); for (const m of [clothes, hairMesh, eyeMesh]) if (m) addOutlineAttrs(m.geometry);
  // ---- expressions -> morph indices on the body ----
  const expr = {};
  for (const e of vrm.expressionManager?.expressions || []) {
    const m = new Map();
    for (const b of e.binds) if (b.primitives && b.primitives.some((p) => p.geometry === geo || p.geometry.attributes.position === geo.attributes.position)) m.set(b.index, Math.max(m.get(b.index) || 0, b.weight));
    if (m.size) expr[e.expressionName] = [...m];
  }
  // ---- atlas: skin-neutral body, grey hair + iris regions ----
  const atlas = makeAtlas((Array.isArray(body.material) ? body.material[0] : body.material).map, geo, bodyIdx, triRegion, hairMesh && hairMesh.geometry, eyeMesh && eyeMesh.geometry);
  const clothesMap = clothes ? (Array.isArray(clothes.material) ? clothes.material[0] : clothes.material).map : null;
  if (clothesMap) { clothesMap.colorSpace = THREE.SRGBColorSpace; }
  C.remove(scene);
  // ---- retarget tables (need the kit rest) ----
  const T = { id, vrm, scene, flip, hum, restQ, restP, hipsParentInv, bodyName: body.name, clothesName: clothes ? clothes.name : null, primNames: meshes.map((m) => m.name), hairName: hairMesh ? hairMesh.name : null, eyeName: eyeMesh ? eyeMesh.name : null,
    geo, clothesGeo: clothes ? clothes.geometry : null, vPos, vRegion, bodyIdx, triRegion, expr, atlas, clothesMap, colliderGroups, joints, entry };
  buildRetargetTables(T);
  return T;
}

function makeAtlas(map, geo, bodyIdx, triRegion, hairGeo, eyeGeo) {
  const img = map && map.image; if (!img) return null;
  const W = Math.min(1024, img.width), H = Math.min(1024, img.height);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, W, H);
  const id = cx.getImageData(0, 0, W, H), d = id.data;
  const UV0 = geo.attributes.uv; map.updateMatrix();
  const um = map.matrix, _uv = new THREE.Vector2();
  const UV = { getX: (i) => _uv.fromBufferAttribute(UV0, i).applyMatrix3(um).x, getY: (i) => _uv.fromBufferAttribute(UV0, i).applyMatrix3(um).y };
  const px = (u, v) => (Math.min(H - 1, Math.max(0, Math.floor(v * H))) * W + Math.min(W - 1, Math.max(0, Math.floor(u * W)))) * 4;
  // skin base: median of texels under limb triangles
  const sr = [], sg = [], sb = [];
  for (let t = 0; t < bodyIdx.length; t += 3) {
    if (!/arms|thighs|shins/.test(triRegion[t / 3])) continue;
    let u = 0, v = 0; for (let k = 0; k < 3; k++) { u += UV.getX(bodyIdx[t + k]) / 3; v += UV.getY(bodyIdx[t + k]) / 3; }
    const p = px(u, v); sr.push(d[p]); sg.push(d[p + 1]); sb.push(d[p + 2]);
  }
  const med = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1] || 220; };
  const skin = [med(sr), med(sg), med(sb)];
  // UV boxes of hair / iris triangles
  const box = (g) => { const b = [1, 1, 0, 0]; const A = g.attributes.uv; for (const i of g.index.array) { _uv.fromBufferAttribute(A, i).applyMatrix3(um); const u = _uv.x, v = _uv.y; b[0] = Math.min(b[0], u); b[1] = Math.min(b[1], v); b[2] = Math.max(b[2], u); b[3] = Math.max(b[3], v); } return b; };
  const hb = hairGeo ? box(hairGeo) : [2, 2, 2, 2], eb = eyeGeo ? box(eyeGeo) : [2, 2, 2, 2];
  const inB = (b, u, v) => u >= b[0] - 0.004 && u <= b[2] + 0.004 && v >= b[1] - 0.004 && v <= b[3] + 0.004;
  const lum = (i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  const meanL = (b) => { let s = 0, n = 0; for (let y = Math.floor(b[1] * H); y < Math.min(H, b[3] * H); y++) for (let x = Math.floor(b[0] * W); x < Math.min(W, b[2] * W); x++) { const i = (y * W + x) * 4; if (d[i + 3] > 128 && lum(i) > 8) { s += lum(i); n++; } } return n ? s / n : 128; };
  const hm = meanL(hb), em = meanL(eb);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, u = (x + 0.5) / W, v = (y + 0.5) / H;
    if (inB(hb, u, v) && u > 0.78) { const g = Math.min(255, (lum(i) / hm) * 0.8 * 255); d[i] = d[i + 1] = d[i + 2] = g; }
    else if (inB(eb, u, v)) { const g = Math.min(255, Math.pow(lum(i) / em, 1.15) * 0.75 * 255); d[i] = d[i + 1] = d[i + 2] = g; }
    else { d[i] = Math.min(255, (d[i] / skin[0]) * 255); d[i + 1] = Math.min(255, (d[i + 1] / skin[1]) * 255); d[i + 2] = Math.min(255, (d[i + 2] / skin[2]) * 255); }
  }
  cx.putImageData(id, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  tex.offset.copy(map.offset); tex.repeat.copy(map.repeat); tex.rotation = map.rotation; tex.center.copy(map.center);
  return tex;
}

function buildRetargetTables(T) {
  // T-pose-aligned kit rest: per kit bone, the rotation turning the kit bone direction onto the VRM one
  const align = {}, invKT = {};
  const vdir = (vb) => { const a = T.restP[T.hum[vb]], c = VCHILD[vb] && T.hum[VCHILD[vb]] ? T.restP[T.hum[VCHILD[vb]]] : null; return c ? c.clone().sub(a).normalize() : null; };
  for (const kb of Object.keys(K2V)) {
    let vb = K2V[kb]; if (!T.hum[vb]) continue;
    let kd = KCHILD[kb] ? REST.worldPos[KCHILD[kb]].clone().sub(REST.worldPos[kb]).normalize() : null;
    let vd = vdir(vb);
    if (/hand/.test(kb)) { kd = REST.dir[kb].clone(); }
    if (/foot/.test(kb) || kb === 'head' || !kd || !vd) align[kb] = /hand/.test(kb) && vd ? new THREE.Quaternion().setFromUnitVectors(kd, vd) : new THREE.Quaternion();
    else align[kb] = new THREE.Quaternion().setFromUnitVectors(kd, vd);
    invKT[kb] = align[kb].clone().multiply(REST.world[kb]).invert();
  }
  T.align = align; T.invKT = invKT;
  // order of retargeted VRM bones (parents first)
  const order = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', 'leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand',
    'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg', 'leftFoot', 'rightFoot'].filter((v) => T.hum[v]);
  const V2K = {}; for (const [k, v] of Object.entries(K2V)) V2K[v] = k;
  T.order = order.map((v) => ({ v, node: T.hum[v], k: V2K[v] || null }));
  // finger curl axes (bone-local) for a fist
  T.fingers = [];
  for (const side of ['left', 'right']) {
    const s = side === 'left' ? 1 : -1;
    for (const f of FINGERS) for (let si = 0; si < 3; si++) {
      const name = T.hum[side + f + SEGS[si]]; if (!name) continue;
      const axisC = f === 'Thumb' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, -s);
      const axisL = axisC.applyQuaternion(T.restQ[name].clone().invert()).normalize();
      const amt = f === 'Thumb' ? [0.25, 0.45, 0.4][si] : [1.25, 1.35, 0.8][si] * (f === 'Index' ? 0.9 : 1);
      T.fingers.push({ name, side, axisL, amt });
    }
  }
}

// ---------------------------------------------------------------- per-character rig
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _I = new THREE.Quaternion();

export class VRMRig {
  constructor(custom, tplId) {
    const T = TPL[tplId]; this.T = T; this.custom = custom;
    this.scene = skClone(T.scene);
    this.byName = {}; this.scene.traverse((o) => { if (o.name) this.byName[o.name] = o; });
    this.container = new THREE.Group(); this.container.name = 'vrm_body'; this.container.add(this.scene);
    this.container.updateMatrixWorld(true);
    // shape: head size, shoulder width, leg length (joint offsets), build (container x/z scale)
    const SH = { head: 1, shoulders: 1, legs: 1, hair: 1, ...(custom.shape || {}) };
    this.hs = SH.head; this.legs = SH.legs;
    const N = (v) => this.byName[T.hum[v]];
    if (N('head')) N('head').scale.setScalar(SH.head);
    for (const s of ['left', 'right']) {
      const ua = N(s + 'UpperArm'); if (ua) ua.position.x *= 0.85 + 0.15 * SH.shoulders * (custom.body === 'f' ? 0.95 : 1.05);
      for (const b of [s + 'LowerLeg', s + 'Foot']) { const n = N(b); if (n) n.position.multiplyScalar(SH.legs); }
    }
    this.legLift = (SH.legs - 1) * (T.restP[T.hum.hips].y - T.restP[T.hum.leftFoot].y);
    this.container.updateMatrixWorld(true);
    // rest data of this instance (after shaping)
    this.restP = {}; for (const [n, o] of Object.entries(this.byName)) this.restP[n] = o.getWorldPosition(new THREE.Vector3());
    // Rig-compatible state for rig_garments / rig_parts
    this.shape = { S: { hips: [1, 1, 1], head: [SH.head, SH.head, SH.head] }, hair: 1, legs: SH.legs };
    this.extraBones = []; this.pieces = []; this.rigid = []; this.springs = [];
  }
  // kit-named joint position, container space (kit-ish metres: container is scaled by SCALE later)
  J(b) {
    if (b === 'root') return new THREE.Vector3();
    const v = K2V[b]; const n = v && this.T.hum[v]; return n ? this.restP[n].clone() : null;
  }
  addBone(name, parent, head, tail) { this.extraBones.push({ name, parent, head: new THREE.Vector3(...head), tail: new THREE.Vector3(...tail) }); return name; }
  addGeo(builder, mat, opts = {}) { this.pieces.push({ builder, mat, opts }); }
  attach(obj, bone) { this.rigid.push({ obj, bone }); }
  // pseudo kit body meshes (for the garment radius maps): body vertices by region
  kitBaked() {
    if (this._kb) return this._kb;
    const T = this.T, by = {};
    for (let i = 0; i < T.vRegion.length; i++) { const r = T.vRegion[i]; (by[r] ||= []).push(T.vPos[i * 3], T.vPos[i * 3 + 1], T.vPos[i * 3 + 2]); }
    // apply the instance's shoulder / leg offsets roughly: limbs follow their joints
    return (this._kb = Object.entries(by).map(([r, a]) => ({ name: 'body_' + r, geo: { attributes: { position: { array: new Float32Array(a) } } } })));
  }

  // matFor(key) -> material; plan(x,y,z,'body_'+region) -> key|null; opts {casual, bald}
  build(matFor, plan, opts = {}) {
    const T = this.T, sc = this.scene;
    // ---- body mesh with material groups ----
    const body = this.byName[T.bodyName];
    const hairM = T.hairName ? this.byName[T.hairName] : null, eyeM = T.eyeName ? this.byName[T.eyeName] : null;
    for (const n of T.primNames) { const o = this.byName[n]; if (o && o !== body && o !== hairM && o !== eyeM && o.name !== T.clothesName) o.removeFromParent(); }
    const clothes = T.clothesName ? this.byName[T.clothesName] : null;
    const P = T.vPos, I = T.bodyIdx, groups = new Map();
    const push = (k, a, b, c) => { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(a, b, c); };
    for (let t = 0; t < I.length; t += 3) {
      const r = T.triRegion[t / 3];
      let k = 'skin';
      if (!opts.casual) {
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
        k = plan((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3, 'body_' + r);
      }
      if (r === 'head' || r === 'neck' && k === null) k = 'skin';
      if (!k) continue;
      push(k === 'skin' ? 'skin_tex' : k, I[t], I[t + 1], I[t + 2]);
    }
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(T.geo.attributes)) g.setAttribute(k, a);
    g.morphAttributes = T.geo.morphAttributes; g.morphTargetsRelative = T.geo.morphTargetsRelative;
    const all = []; const mats = []; let start = 0;
    for (const [k, ids] of groups) { g.addGroup(start, ids.length, mats.length); mats.push(matFor(k)); all.push(...ids); start += ids.length; }
    g.setIndex(all); g.boundingSphere = T.geo.boundingSphere ? T.geo.boundingSphere.clone() : null; g.boundingBox = T.geo.boundingBox;
    body.geometry = g; body.material = mats; body.castShadow = true; body.frustumCulled = false; body.name = 'vrm_skin';
    this.body = body; this.groupKeys = [...groups.keys()];
    // outlines: one hull per VRM mesh (uniform line colour per material key is approximated by
    // the dominant colour: skin line for the body, hair line drawn by a 2nd hull over hair tris)
    const hull = (mesh, geo, color, w = 1) => {
      const m = outlineMat(0.0032 * w); m.uniforms.uTint.value.copy(color); m.uniforms.uTintAmt.value = 1;
      const o = new THREE.SkinnedMesh(geo, m); o.name = 'outline'; o.userData.isOutline = true; o.userData.noOutline = true; o.castShadow = false; o.frustumCulled = false; o.raycast = () => {};
      o.bind(mesh.skeleton, mesh.bindMatrix); o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale);
      mesh.parent.add(o); return o;
    };
    const sub = (keys) => { const gg = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) gg.setAttribute(k, a); const ids = []; for (const k of keys) if (groups.has(k)) ids.push(...groups.get(k)); gg.setIndex(ids); return gg; };
    const lineOf = (k) => { const m = matFor(k); return m.userData.line || lineColorFor('#' + m.color.getHexString(), m.userData.kind); };
    for (const k of groups.keys()) hull(body, sub([k]), lineOf(k));
    if (hairM) { if (opts.bald) hairM.removeFromParent(); else { hairM.material = matFor('hair_tex'); hairM.castShadow = true; hairM.frustumCulled = false; hull(hairM, hairM.geometry, lineOf('hair_tex'), 1.15); } }
    if (eyeM) { eyeM.material = matFor('eye_tex'); eyeM.frustumCulled = false; }
    this.morphMeshes = [body, hairM, eyeM].filter((m) => m && m.parent && m.morphTargetInfluences);
    if (clothes) {
      if (opts.casual) { const cm = matFor('vrm_clothes'); clothes.material = cm; clothes.castShadow = true; clothes.frustumCulled = false; hull(clothes, clothes.geometry, new THREE.Color('#141018')); }
      else clothes.removeFromParent();
    }
    // ---- garments + extra (spring) bones on the VRM skeleton ----
    const boneOf = (k) => { if (k === 'root') return this.byName[T.hum.hips]; const v = K2V[k]; return v ? this.byName[T.hum[v]] : null; };
    const list = [], idx = {};
    for (const k of BONE_NAMES) { const b = boneOf(k); if (!b) continue; idx[k] = list.length; list.push(b); }
    const worldQ = {}; for (const k of BONE_NAMES) { const b = boneOf(k); if (b) worldQ[k] = b.getWorldQuaternion(new THREE.Quaternion()); }
    const worldP = {}; for (const k of BONE_NAMES) { const b = boneOf(k); if (b) worldP[k] = b.getWorldPosition(new THREE.Vector3()); }
    const extra = {};
    for (const e of this.extraBones) {
      const bone = new THREE.Bone(); bone.name = 'x_' + san(e.name);
      const dir = e.tail.clone().sub(e.head).normalize();
      const wq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const par = extra[e.parent] || boneOf(e.parent);
      const pq = worldQ[e.parent], pinv = pq.clone().invert();
      bone.position.copy(e.head).sub(worldP[e.parent]).applyQuaternion(pinv);
      // parent may be scaled (head slider): undo its world scale on the offset
      const ps = par.getWorldScale(new THREE.Vector3()); bone.position.divide(ps);
      bone.quaternion.copy(pinv).multiply(wq);
      bone.userData.restQ = bone.quaternion.clone(); bone.userData.len = e.tail.distanceTo(e.head);
      par.add(bone); bone.updateMatrixWorld(true);
      extra[e.name] = bone; idx[e.name] = list.length; list.push(bone); worldQ[e.name] = wq; worldP[e.name] = e.head.clone();
    }
    this.extra = extra;
    this.container.updateMatrixWorld(true);
    if (this.pieces.length) {
      const skeleton = new THREE.Skeleton(list); skeleton.calculateInverses();
      const buckets = new Map();
      for (const pc of this.pieces) { const gg = pc.builder.finalize(idx, pc.opts); if (!buckets.has(pc.mat)) buckets.set(pc.mat, []); buckets.get(pc.mat).push({ g: gg, o: pc.opts }); }
      const lines = [];
      for (const [k, arr] of buckets) {
        const geo = mergeSkinned(arr.map((x) => x.g)); const mat = matFor(k);
        const mesh = new THREE.SkinnedMesh(geo, mat); mesh.name = 'garment_' + k; mesh.bind(skeleton, new THREE.Matrix4()); mesh.castShadow = !mat.transparent; mesh.frustumCulled = false;
        this.container.add(mesh);
        const lc = lineOf(k);
        for (const { g: gg, o } of arr) { if (o.noOutline) continue; const c2 = gg.clone(); const n = c2.attributes.position.count, la = new Float32Array(n * 3); const col = o.lineColor ? new THREE.Color(o.lineColor) : lc; for (let i = 0; i < n; i++) col.toArray(la, i * 3); c2.setAttribute('lineColor', new THREE.BufferAttribute(la, 3)); if (o.outlineScale !== undefined) { const ow = c2.attributes.outlineWidth; for (let i = 0; i < n; i++) ow.setX(i, ow.getX(i) * o.outlineScale); } lines.push(c2); }
      }
      if (lines.length) { const og = mergeSkinned(lines, ['lineColor']); const om = new THREE.SkinnedMesh(og, outlineMat(0.0032)); om.name = 'outline'; om.userData.isOutline = true; om.userData.noOutline = true; om.bind(skeleton, new THREE.Matrix4()); om.frustumCulled = false; om.castShadow = false; om.raycast = () => {}; this.container.add(om); }
    }
    // ---- kit proxies (kit bone frames on the VRM bones) ----
    const proxies = {};
    for (const k of BONE_NAMES) {
      if (k === 'root') continue; const b = boneOf(k); if (!b) continue;
      const p = new THREE.Group(); p.name = 'kit_' + san(k);
      // local rotation = inv(VRM rest world) * align * kit rest world  (constant)
      const Wv = b.getWorldQuaternion(new THREE.Quaternion());
      p.quaternion.copy(Wv.clone().invert().multiply(T.align[k] || _I).multiply(REST.world[k]));
      const ws = b.getWorldScale(new THREE.Vector3());
      p.scale.set(1 / (SCALE * ws.x), 1 / (SCALE * ws.y), 1 / (SCALE * ws.z));
      if (k === 'head') { p.scale.multiplyScalar(1.12); p.position.y = -0.085; } // VIPE eyes sit just above the head joint
      b.add(p); proxies[k] = p;
    }
    proxies.root = this.container;
    for (const r of this.rigid) (proxies[r.bone] || this.container).add(r.obj);
    this.proxies = proxies;
    // ---- VRM spring bones (hair) ----
    this.sbm = new VRMSpringBoneManager();
    const cgs = T.colliderGroups.map((cg) => ({ colliders: cg.colliders.filter((c) => this.byName[c.bone]).map((c) => { const col = new VRMSpringBoneCollider(c.shape); col.position.copy(c.pos); this.byName[c.bone].add(col); return col; }) }));
    for (const j of T.joints) {
      const b = this.byName[j.bone]; if (!b) continue;
      const jt = new VRMSpringBoneJoint(b, j.child ? this.byName[j.child] : null, { ...j.settings, gravityDir: j.settings.gravityDir.clone() }, j.groups.map((i) => cgs[i]));
      if (j.center && this.byName[j.center]) jt.center = this.byName[j.center];
      this.sbm.addJoint(jt);
    }
    this.container.updateMatrixWorld(true);
    this.sbm.setInitState();
    // ---- bones dict for our verlet chains (kit names -> VRM bones) ----
    this.springBones = { ...extra }; for (const k of BONE_NAMES) { const b = boneOf(k); if (b) this.springBones[k] = b; }
    this.container.scale.setScalar(SCALE);
    // build slider: a little wider / narrower (x/z)
    const bw = 0.93 + 0.14 * (this.custom.build ?? 0.5);
    this.container.scale.x *= bw; this.container.scale.z *= bw;
    this.group = this.container;
    // retarget scratch
    this.KW = {}; this.KP = {}; for (const k of BONE_NAMES) { this.KW[k] = new THREE.Quaternion(); this.KP[k] = new THREE.Vector3(); }
    this.D = {}; for (const k of Object.keys(K2V)) this.D[k] = new THREE.Quaternion();
    this.memo = new Map();
    this.nodes = T.order.map((o) => ({ ...o, obj: this.byName[o.node], rest: T.restQ[o.node] }));
    this.hipsObj = this.byName[T.hum.hips]; this.hipsRestC = this.restP[T.hum.hips].clone();
    this.fingerObjs = T.fingers.map((f) => ({ ...f, obj: this.byName[f.name], restL: this.byName[f.name].quaternion.clone() }));
    this.curl = { left: 0.9, right: 1.0 };
    this.morph = body.morphTargetInfluences;
    return this;
  }

  _world(o) {
    if (o === this.container || !o) return _I;
    let w = this.memo.get(o); if (w) return w;
    w = this._world(o.parent).clone().multiply(o.quaternion); this.memo.set(o, w); return w;
  }

  // copy the kit proxy skeleton pose (bones by kit name) onto the VRM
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
    for (const n of this.nodes) {
      let D;
      if (n.k) D = this.D[n.k];
      else if (n.v === 'upperChest') D = this.D.chest;
      else D = this.D.chest;
      const Wv = _q.copy(D).multiply(n.rest);
      const pw = this._world(n.obj.parent);
      n.obj.quaternion.copy(_q2.copy(pw).invert().multiply(Wv));
      this.memo.set(n.obj, Wv.clone());
    }
    // hips translation (kit metres -> container units)
    _v.copy(KP.hips).sub(REST.worldPos.hips).multiplyScalar(1 / SCALE).add(this.hipsRestC); _v.y += this.legLift;
    this.hipsObj.position.copy(_v.applyMatrix4(T.hipsParentInv));
    // fists
    for (const f of this.fingerObjs) f.obj.quaternion.copy(f.restL).multiply(_q.setFromAxisAngle(f.axisL, f.amt * this.curl[f.side]));
  }

  setExpressions(w) {
    for (const mesh of this.morphMeshes) {
      const m = mesh.morphTargetInfluences; m.fill(0);
      for (const [name, v] of Object.entries(w)) { if (!v) continue; const e = this.T.expr[name]; if (!e) continue; for (const [i, bw] of e) if (i < m.length) m[i] = Math.min(1, m[i] + v * bw); }
    }
  }
}

export const vrmTemplate = (id) => TPL[id];
