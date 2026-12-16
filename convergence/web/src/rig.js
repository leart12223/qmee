// Assembles a skinned v2 character: kit body (glb) + generated parts on ONE skeleton,
// with body-shape sliders baked into the rest pose (no shearing when animating).
import * as THREE from 'three';
import { loadKitAsset } from './rig_glb.js';
import { initRest, REST, BONE_NAMES, san } from './anim.js';
import { charMat, outlineMat, lineColorFor } from './rig_toon.js';

const v = (a) => new THREE.Vector3(...a);

// ---- shape: per-bone own (non-inherited) scale in bone space + joint repositioning ----
export function shapeOf(c) {
  const SH = { head: 1, shoulders: 1, legs: 1, hair: 1, ...(c.shape || {}) };
  const b = c.build ?? 0.5, fem = c.body === 'f';
  const tor = 0.9 + 0.22 * b, limb = 0.88 + 0.26 * b;
  const S = {};
  for (const n of BONE_NAMES) S[n] = [1, 1, 1];
  S.hips = [tor * (fem ? 1.02 : 1), 1, tor];
  S.spine = [tor, 1, tor];
  S.chest = [tor * (0.88 + 0.12 * SH.shoulders) * (fem ? 0.96 : 1.02), 1, tor];
  for (const s of ['L', 'R']) {
    S['shoulder.' + s] = [1, 0.9 + 0.1 * SH.shoulders * (fem ? 0.94 : 1.04), 1];
    S['upper_arm.' + s] = [limb, 1, limb]; S['forearm.' + s] = [limb * 0.96, 1, limb * 0.96];
    S['thigh.' + s] = [limb, SH.legs, limb]; S['shin.' + s] = [limb * 0.95, SH.legs, limb * 0.95];
  }
  const hs = 1.1 * SH.head; S.head = [hs, hs, hs]; S.neck = [0.96 + 0.08 * b, 1, 0.96 + 0.08 * b];
  return { S, legs: SH.legs, hair: SH.hair };
}

// new joint positions (char space) + deformation matrix per bone
function shapeBones(shape) {
  const pos = {}, M = {}, Nm = {};
  for (const b of BONE_NAMES) {
    const p = REST.parent[b];
    if (!p) { pos[b] = REST.worldPos[b].clone(); continue; }
    const d = REST.worldPos[b].clone().sub(REST.worldPos[p]).applyQuaternion(REST.world[p].clone().invert());
    const s = shape.S[p]; d.set(d.x * s[0], d.y * s[1], d.z * s[2]).applyQuaternion(REST.world[p]);
    pos[b] = pos[p].clone().add(d);
    if (b === 'hips') pos[b].y += (shape.legs - 1) * (REST.worldPos.hips.y - REST.worldPos['foot.L'].y);
  }
  for (const b of BONE_NAMES) {
    const R = new THREE.Matrix4().makeRotationFromQuaternion(REST.world[b]), Ri = R.clone().transpose();
    const s = shape.S[b];
    const m = new THREE.Matrix4().makeTranslation(pos[b].x, pos[b].y, pos[b].z).multiply(R).multiply(new THREE.Matrix4().makeScale(s[0], s[1], s[2])).multiply(Ri)
      .multiply(new THREE.Matrix4().makeTranslation(-REST.worldPos[b].x, -REST.worldPos[b].y, -REST.worldPos[b].z));
    M[b] = m; Nm[b] = new THREE.Matrix3().getNormalMatrix(m);
  }
  return { pos, M, Nm };
}

// bake a kit mesh into the shaped rest pose. jointNames = the asset's skin joint order.
function bakeGeometry(src, jointNames, SB, boneIndex, opts = {}) {
  const g = src.clone();
  const P = g.attributes.position, N = g.attributes.normal, ON = g.attributes.outlineNormal, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const tv = new THREE.Vector3(), acc = new THREE.Vector3(), tn = new THREE.Vector3(), an = new THREE.Vector3(), ao = new THREE.Vector3();
  const remap = jointNames.map((n) => (n === 'weapon' ? 'hand.R' : n));
  const pre = opts.pre; // optional per-vertex pre-transform (hair volume)
  for (let i = 0; i < P.count; i++) {
    tv.fromBufferAttribute(P, i); if (pre) pre(tv, i);
    acc.set(0, 0, 0); an.set(0, 0, 0); ao.set(0, 0, 0);
    let ws = 0;
    for (let k = 0; k < 4; k++) {
      const w = SW.getComponent(i, k); if (w <= 0) continue;
      const bn = remap[SI.getComponent(i, k)] || 'hips';
      acc.addScaledVector(tn.copy(tv).applyMatrix4(SB.M[bn]), w);
      an.addScaledVector(tn.fromBufferAttribute(N, i).applyMatrix3(SB.Nm[bn]), w);
      if (ON) ao.addScaledVector(tn.fromBufferAttribute(ON, i).applyMatrix3(SB.Nm[bn]), w);
      ws += w;
    }
    if (ws > 0) { acc.multiplyScalar(1 / ws); P.setXYZ(i, acc.x, acc.y, acc.z); an.normalize(); N.setXYZ(i, an.x, an.y, an.z); if (ON) { ao.normalize(); ON.setXYZ(i, ao.x, ao.y, ao.z); } }
    for (let k = 0; k < 4; k++) SI.setComponent(i, k, boneIndex[remap[SI.getComponent(i, k)]] ?? 0);
  }
  return g;
}

// ---------------------------------------------------------------- the rig object
export class Rig {
  constructor(custom) {
    this.custom = custom;
    this.body = loadKitAsset(custom.body === 'f' ? 'base_body_f' : 'base_body_m') || loadKitAsset('base_body_m');
    initRest(this.body.nodes);
    this.shape = shapeOf(custom);
    this.SB = shapeBones(this.shape);
    this.extraBones = []; // {name, parent, head:[x,y,z] char space, tail:[x,y,z]}
    this.pieces = [];     // {geo (BufferGeometry with skinIndex as bone NAMES via builder) | kit, mat, outline}
    this.rigid = [];      // {obj, bone}
    this.springs = [];    // {bones:[names], stiff, damp, grav, kind, collide}
  }
  // joint world position (shaped rest), char space
  J(b) { return this.SB.pos[b] ? this.SB.pos[b].clone() : null; }
  addBone(name, parent, head, tail) { this.extraBones.push({ name, parent, head: v(head), tail: v(tail) }); return name; }
  // kit asset meshes, filter(meshName) -> material key | null (skip) | fn(faceCentroid)->key
  // baked (shaped) kit meshes, cached per asset: [{name, geo}] with skinIndex = base bone indices
  kitBaked(assetId, opts = {}) {
    this._baked = this._baked || {};
    if (this._baked[assetId]) return this._baked[assetId];
    const a = loadKitAsset(assetId); if (!a) return null;
    const bi = {}; BONE_NAMES.forEach((b, i) => (bi[b] = i));
    return (this._baked[assetId] = a.meshes.map((m) => ({ name: m.name, geo: bakeGeometry(m.geometry, a.jointNames, this.SB, bi, opts) })));
  }
  bakeKitGeometry(geo, jointNames, opts = {}) { const bi = {}; BONE_NAMES.forEach((b, i) => (bi[b] = i)); return bakeGeometry(geo, jointNames, this.SB, bi, opts); }
  addKit(assetId, assign, opts = {}) {
    const meshes = this.kitBaked(assetId, opts); if (!meshes) return false;
    for (const m of meshes) { const k = assign(m.name, m); if (k) this.pieces.push({ geo: m.geo, name: m.name, mat: k, opts }); }
    return true;
  }
  addGeo(builder, mat, opts = {}) { this.pieces.push({ builder, mat, opts }); }
  attach(obj, bone) { this.rigid.push({ obj, bone }); }

  build(matFor) {
    // ---- skeleton ----
    const bones = {}, list = [];
    for (const b of BONE_NAMES) {
      const bone = new THREE.Bone(); bone.name = san(b);
      const p = REST.parent[b];
      const pp = p ? this.SB.pos[p] : new THREE.Vector3();
      bone.position.copy(this.SB.pos[b]).sub(pp).applyQuaternion(p ? REST.world[p].clone().invert() : new THREE.Quaternion());
      bone.quaternion.copy(REST.local[b]);
      if (p) bones[p].add(bone);
      bones[b] = bone; list.push(bone);
    }
    // extra (spring / cloth) bones: rest orientation = +Y along head->tail
    const worldQ = {}; for (const b of BONE_NAMES) worldQ[b] = REST.world[b];
    const worldP = {}; for (const b of BONE_NAMES) worldP[b] = this.SB.pos[b];
    for (const e of this.extraBones) {
      const bone = new THREE.Bone(); bone.name = san(e.name);
      const dir = e.tail.clone().sub(e.head).normalize();
      const wq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const pq = worldQ[e.parent], pinv = pq.clone().invert();
      bone.position.copy(e.head).sub(worldP[e.parent]).applyQuaternion(pinv);
      bone.quaternion.copy(pinv).multiply(wq);
      bone.userData.restQ = bone.quaternion.clone(); bone.userData.len = e.tail.distanceTo(e.head);
      bones[e.parent].add(bone); bones[e.name] = bone; list.push(bone);
      worldQ[e.name] = wq; worldP[e.name] = e.head.clone();
    }
    const root = bones.root;
    root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(list);
    skeleton.calculateInverses();
    const boneIndex = {}; list.forEach((b, i) => { boneIndex[[...BONE_NAMES, ...this.extraBones.map((e) => e.name)][i]] = i; });
    this.bones = bones; this.skeleton = skeleton; this.boneIndex = boneIndex;
    // ---- geometry buckets by material ----
    const buckets = new Map();
    for (const pc of this.pieces) {
      let g;
      if (pc.geo) g = pc.geo;
      else g = pc.builder.finalize(boneIndex, pc.opts);
      if (pc.opts.reweight) pc.opts.reweight(g, boneIndex);
      // per-face material assignment
      if (typeof pc.mat === 'function') {
        const idx = g.index.array, P = g.attributes.position, sub = new Map();
        for (let i = 0; i < idx.length; i += 3) {
          const cx = (P.getX(idx[i]) + P.getX(idx[i + 1]) + P.getX(idx[i + 2])) / 3, cy = (P.getY(idx[i]) + P.getY(idx[i + 1]) + P.getY(idx[i + 2])) / 3, cz = (P.getZ(idx[i]) + P.getZ(idx[i + 1]) + P.getZ(idx[i + 2])) / 3;
          const k = pc.mat(cx, cy, cz, pc.name); if (!k) continue;
          if (!sub.has(k)) sub.set(k, []); sub.get(k).push(idx[i], idx[i + 1], idx[i + 2]);
        }
        for (const [k, ids] of sub) { const gg = g.clone(); gg.setIndex(ids); push(k, gg, pc.opts); }
      } else push(pc.mat, g, pc.opts);
    }
    function push(k, g, o) { if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push({ g, o }); }
    const group = new THREE.Group(); group.name = 'character';
    group.add(root);
    const meshes = {}, outlineParts = [];
    for (const [k, arr] of buckets) {
      const geo = mergeSkinned(arr.map((x) => x.g));
      const mat = matFor(k);
      const mesh = new THREE.SkinnedMesh(geo, mat); mesh.name = 'mesh_' + k;
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.castShadow = !mat.transparent; mesh.frustumCulled = false;
      group.add(mesh); meshes[k] = mesh;
      if (!mat.userData.noOutline && !arr.every((x) => x.o.noOutline)) outlineParts.push({ geo, line: lineColorFor('#' + mat.color.getHexString(), mat.userData.kind), parts: arr });
    }
    // ---- single merged outline hull ----
    if (outlineParts.length) {
      const geos = [];
      for (const op of outlineParts) {
        for (const { g, o } of op.parts) {
          if (o.noOutline) continue;
          const gg = g.clone(); const n = gg.attributes.position.count, lc = new Float32Array(n * 3);
          const col = o.lineColor ? new THREE.Color(o.lineColor) : op.line;
          for (let i = 0; i < n; i++) col.toArray(lc, i * 3);
          gg.setAttribute('lineColor', new THREE.BufferAttribute(lc, 3)); if (o.outlineScale !== undefined) { const ow = gg.attributes.outlineWidth; for (let i = 0; i < n; i++) ow.setX(i, ow.getX(i) * o.outlineScale); }
          geos.push(gg);
        }
      }
      const og = mergeSkinned(geos, ['lineColor']);
      const om = new THREE.SkinnedMesh(og, outlineMat()); om.name = 'outline'; om.userData.isOutline = true; om.userData.noOutline = true;
      om.bind(skeleton, new THREE.Matrix4()); om.frustumCulled = false; om.castShadow = false; om.raycast = () => {};
      group.add(om); this.outline = om;
    }
    for (const r of this.rigid) bones[r.bone].add(r.obj);
    this.group = group; this.meshes = meshes;
    return this;
  }
}

const ATTRS = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight', 'outlineNormal', 'outlineWidth'];
export function mergeSkinned(geos, extra = []) {
  const names = [...ATTRS, ...extra];
  let vc = 0, ic = 0; for (const g of geos) { vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); const idx = new Uint32Array(ic);
  const arrs = {};
  for (const n of names) { const s = geos.find((g) => g.attributes[n])?.attributes[n]; if (!s) continue; const T = n === 'skinIndex' ? Uint16Array : Float32Array; arrs[n] = { a: new T(vc * s.itemSize), size: s.itemSize }; }
  let vo = 0, io = 0;
  for (const g of geos) {
    const c = g.attributes.position.count;
    for (const n in arrs) { const s = g.attributes[n]; const A = arrs[n]; if (s) { for (let i = 0; i < c * A.size; i++) A.a[vo * A.size + i] = s.array[i]; } else if (n === 'outlineWidth') A.a.fill(1, vo, vo + c); else if (n === 'skinWeight') for (let i = 0; i < c; i++) A.a[(vo + i) * 4] = 1; }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo; else for (let i = 0; i < c; i++) idx[io++] = vo + i;
    vo += c;
  }
  for (const n in arrs) out.setAttribute(n, new THREE.BufferAttribute(arrs[n].a, arrs[n].size));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}
