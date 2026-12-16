// Skeletal animation for the v2 rig.
//
// Poses are authored in a compact semantic format (degrees, character space):
//   hipsY / hipsP:[x,y,z] (root offset, m), hipsRot, spine, chest, neck, head: [pitch(+fwd), yaw, roll]
//   shL/shR: [raise, forward] shoulder shrug, armL/armR: [fwd, out, twist], foreL/foreR: elbow bend,
//   wristR: blade aim ([0,0,0] = blade continues the forearm, as in the v1 poses), wristL: thumb aim,
//   legL/legR: [fwd, out, twist], kneeL/kneeR, footL/footR: ankle pitch (optional)
// A solver turns a pose into local bone quaternions for the kit skeleton (A-pose rest).
// Clips are authored as key poses with per-segment easing, then baked to THREE.AnimationClips:
// overlap (child bones lag their parents by a frame or two), follow-through overshoot after
// strikes, anticipation crouches before jumps. Clips play through THREE.AnimationMixer with
// crossfades; root motion is never baked (every clip is in place).
import * as THREE from 'three';

const D = THREE.MathUtils.degToRad;
export const BONE_NAMES = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'shoulder.L', 'shoulder.R', 'upper_arm.L', 'upper_arm.R', 'forearm.L', 'forearm.R', 'hand.L', 'hand.R',
  'thigh.L', 'thigh.R', 'shin.L', 'shin.R', 'foot.L', 'foot.R'];
export const san = (n) => n.replace('.', '_'); // PropertyBinding can't take dots in node names

// ---------------------------------------------------------------- rest table
export const REST = { ready: false, local: {}, pos: {}, world: {}, worldPos: {}, parent: {}, C: {}, Frest: {}, dir: {} };
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _m = new THREE.Matrix4();
const Y = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);

// nodes: [{name, t, r, parent(index)}] from the kit armature
export function initRest(nodes) {
  if (REST.ready) return;
  const byName = {}; nodes.forEach((n) => (byName[n.name] = n));
  for (const b of BONE_NAMES) {
    const n = byName[b];
    REST.local[b] = new THREE.Quaternion(...n.r);
    REST.pos[b] = new THREE.Vector3(...n.t);
    const p = n.parent >= 0 ? nodes[n.parent].name : null;
    REST.parent[b] = BONE_NAMES.includes(p) ? p : null;
  }
  for (const b of BONE_NAMES) {
    const p = REST.parent[b];
    REST.world[b] = p ? REST.world[p].clone().multiply(REST.local[b]) : REST.local[b].clone();
    REST.worldPos[b] = p ? REST.pos[b].clone().applyQuaternion(REST.world[p]).add(REST.worldPos[p]) : REST.pos[b].clone();
    REST.dir[b] = Y.clone().applyQuaternion(REST.world[b]);
  }
  for (const b of BONE_NAMES) {
    let C = REST.world[b].clone();
    if (/upper_arm|forearm/.test(b)) { const q0 = new THREE.Quaternion().setFromUnitVectors(REST.dir['upper_arm.' + b.slice(-1)], DOWN); C = q0.multiply(C); }
    REST.C[b] = C;
  }
  for (const s of ['L', 'R']) REST.Frest[s] = frameQuat(REST.dir['hand.' + s], new THREE.Vector3(0, 0, 1));
  REST.ready = true;
}
// rotation whose X axis = x (knuckles), Y axis = y (thumb side), Z = X x Y
function frameQuat(x, y, out = new THREE.Quaternion()) {
  const X = _v.copy(x).normalize(), Yv = _v2.copy(y).addScaledVector(X, -y.dot(X)).normalize(), Z = new THREE.Vector3().crossVectors(X, Yv);
  _m.makeBasis(X, Yv, Z); return out.setFromRotationMatrix(_m);
}
// offset of the weapon socket (grip, blade along -Z, edge along +X) in hand-bone local space
export function gripSocket(side) {
  const R = side === 'R';
  const grip = new THREE.Vector3(0.074, 0.0, R ? -0.028 : 0.028); // canonical hand frame (kit core.py GRIP_CANON)
  const Fr = REST.Frest[side];
  const toLocal = REST.world['hand.' + side].clone().invert();
  const pos = grip.clone().applyQuaternion(Fr).applyQuaternion(toLocal);
  // socket axes in canonical frame: X = knuckles, Y = back of hand, Z = -thumb
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0));
  const qs = new THREE.Quaternion().setFromRotationMatrix(M);
  const rot = toLocal.clone().multiply(Fr).multiply(qs);
  return { pos, rot };
}

// ---------------------------------------------------------------- pose solver
const E = new THREE.Euler();
const eq = (x, y, z, order = 'YXZ', out = new THREE.Quaternion()) => out.setFromEuler(E.set(D(x || 0), D(y || 0), D(z || 0), order));
const v3 = (a) => a || [0, 0, 0];
const O = {}; for (const b of BONE_NAMES) O[b] = new THREE.Quaternion();
const W = {}; for (const b of BONE_NAMES) W[b] = new THREE.Quaternion();

// returns { q: {sanName: Quaternion}, p: Vector3 root offset }
export function solvePose(pose, out = { q: {}, p: new THREE.Vector3() }) {
  const P = pose;
  const hp = P.hipsP || [0, 0, 0];
  out.p.set(hp[0] || 0, (hp[1] || 0) + (P.hipsY || 0), hp[2] || 0);
  O.root.identity();
  const hr = v3(P.hipsRot); eq(hr[0], hr[1], hr[2], 'YXZ', O.hips);
  const sp = v3(P.spine); O.spine.copy(O.hips).multiply(eq(sp[0], sp[1], sp[2]));
  const ch = v3(P.chest); O.chest.copy(O.spine).multiply(eq(ch[0], ch[1], ch[2]));
  const hd = v3(P.head), nk = P.neck || [hd[0] * 0.35, hd[1] * 0.35, hd[2] * 0.35];
  const hh = P.neck ? hd : [hd[0] * 0.65, hd[1] * 0.65, hd[2] * 0.65];
  O.neck.copy(O.chest).multiply(eq(nk[0], nk[1], nk[2]));
  O.head.copy(O.neck).multiply(eq(hh[0], hh[1], hh[2]));
  for (const s of ['L', 'R']) {
    const sg = s === 'L' ? 1 : -1;
    const sh = P['sh' + s] || [0, 0];
    O['shoulder.' + s].copy(O.chest).multiply(eq(0, -sh[1] * sg, sh[0] * sg));
    const a = v3(P['arm' + s]);
    O['upper_arm.' + s].copy(O['shoulder.' + s]).multiply(eq(-a[0], a[2] * sg, a[1] * sg));
    O['forearm.' + s].copy(O['upper_arm.' + s]).multiply(eq(-(P['fore' + s] || 0), 0, 0));
    const l = P['leg' + s] || [0, 0, 0];
    O['thigh.' + s].copy(O.hips).multiply(eq(-l[0], (l[2] || 0) * sg, (l[1] || 0) * sg));
    const kn = P['knee' + s] || 0;
    O['shin.' + s].copy(O['thigh.' + s]).multiply(eq(kn, 0, 0));
    const ft = P['foot' + s] !== undefined ? P['foot' + s] : -kn * 0.3 + (l[0] || 0) * 0.3;
    O['foot.' + s].copy(O['shin.' + s]).multiply(eq(ft, 0, 0));
  }
  for (const b of BONE_NAMES) {
    if (b === 'hand.L' || b === 'hand.R') continue;
    W[b].copy(O[b]).multiply(REST.C[b]);
  }
  // hands: aim the thumb side (= weapon axis) and keep the knuckles as close to the forearm line as possible
  for (const s of ['L', 'R']) {
    const w = v3(P['wrist' + s]);
    const Oh = s === 'R' ? _q.copy(O['forearm.R']).multiply(eq(-90 + w[0], w[1], w[2], 'XYZ')) : _q.copy(O['forearm.L']).multiply(eq(w[0], w[1], w[2], 'XYZ'));
    const b = new THREE.Vector3(0, 0, s === 'R' ? -1 : 1).applyQuaternion(Oh);
    const f = Y.clone().applyQuaternion(W['forearm.' + s]);
    let k = f.clone().addScaledVector(b, -f.dot(b));
    if (k.lengthSq() < 0.02) k = new THREE.Vector3(0, -1, 0).applyQuaternion(Oh).addScaledVector(b, -0.0);
    const Fd = frameQuat(k, b, _q2);
    W['hand.' + s].copy(Fd).multiply(_q.copy(REST.Frest[s]).invert()).multiply(REST.world['hand.' + s]);
  }
  for (const b of BONE_NAMES) {
    const p = REST.parent[b];
    const q = out.q[san(b)] || (out.q[san(b)] = new THREE.Quaternion());
    if (!p) q.copy(W[b]); else q.copy(W[p]).invert().multiply(W[b]);
  }
  return out;
}

// ---------------------------------------------------------------- pose library
export const POSES = {};
const tag = (o, k, v) => Object.defineProperty(o, k, { value: v, enumerable: false, configurable: true, writable: true });
export function P(name, o) { tag(o, '_n', name); POSES[name] = o; return o; }
const mix = (base, over) => ({ ...POSES[base], ...over });

export function lerpPose(a, b, t) {
  const o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k] ?? (Array.isArray(b[k]) ? b[k].map(() => 0) : 0), y = b[k] ?? (Array.isArray(a[k]) ? a[k].map(() => 0) : 0);
    o[k] = Array.isArray(x) ? x.map((v, i) => v + ((y[i] ?? 0) - v) * t) : x + (y - x) * t;
  }
  tag(o, '_a', a); tag(o, '_b', b); tag(o, '_t', t);
  return o;
}

// ---- neutral / locomotion ----
P('idle', { hipsY: -0.02, hipsRot: [0, -8, 0], spine: [3, 4, 0], chest: [2, 4, 0], head: [-2, 0, 1], shL: [0, 0], shR: [-2, 0], armR: [16, 10, 6], foreR: 34, wristR: [-48, 4, 4], armL: [4, 8, 4], foreL: 14, wristL: [0, 0, 0], legR: [6, 5, 8], kneeR: 7, legL: [-5, 3, -4], kneeL: 4 });
P('idle_in', mix('idle', { hipsY: -0.015, spine: [1, 4, 0], chest: [-2, 4, 0], head: [-3, 0, 1], shL: [3, 0], shR: [1, 0], armR: [17, 12, 6], armL: [5, 10, 4] }));
P('guard', { hipsY: -0.1, hipsRot: [0, -24, 0], spine: [12, -12, 0], chest: [4, -8, 0], head: [-6, 30, 0], shR: [4, 4], armR: [50, 18, -20], foreR: 62, wristR: [-6, 0, 36], armL: [40, -4, 0], foreL: 70, wristL: [-20, 0, 0], legR: [-22, 12, 18], kneeR: 26, legL: [30, 8, -10], kneeL: 30 });
P('stance', { hipsY: -0.08, hipsRot: [0, -28, 0], spine: [10, -6, 0], chest: [4, -6, 0], head: [-4, 30, 0], armR: [40, 22, -10], foreR: 50, wristR: [-20, 0, 30], armL: [24, 10, 0], foreL: 48, wristL: [0, 0, 0], legR: [-18, 12, 18], kneeR: 22, legL: [26, 8, -8], kneeL: 24 });
P('stance_in', mix('stance', { hipsY: -0.09, chest: [1, -6, 0], shL: [3, 0], shR: [3, 0] }));
P('run1', { hipsY: -0.05, hipsRot: [0, 10, 0], spine: [18, -6, 0], chest: [6, -10, 0], head: [-14, 8, 0], armR: [-38, 16, 0], foreR: 70, wristR: [50, 0, 0], armL: [48, 12, 0], foreL: 84, wristL: [0, 0, 0], legR: [55, 0], kneeR: 32, legL: [-38, 0], kneeL: 78, footL: 30 });
P('run2', { hipsY: -0.05, hipsRot: [0, -10, 0], spine: [18, 6, 0], chest: [6, 10, 0], head: [-14, -8, 0], armR: [46, 16, 0], foreR: 70, wristR: [50, 0, 0], armL: [-38, 12, 0], foreL: 84, wristL: [0, 0, 0], legR: [-38, 0], kneeR: 78, legL: [55, 0], kneeL: 32, footR: 30 });
P('dash', { hipsY: -0.18, spine: [38, 0, 0], chest: [10, 0, 0], head: [-32, 0, 0], shL: [4, -6], shR: [4, -6], armR: [-64, 26, 0], foreR: 18, wristR: [70, 0, 0], armL: [-56, 26, 0], foreL: 22, wristL: [0, 0, 0], legR: [40, 0], kneeR: 84, legL: [-52, 0], kneeL: 40 });
P('air', { hipsY: 0, spine: [8, 0, 0], chest: [0, 0, 0], head: [-4, 0, 0], armR: [30, 34, 0], foreR: 40, wristR: [-30, 0, 0], armL: [22, 36, 0], foreL: 44, legR: [54, 6], kneeR: 96, legL: [14, 6], kneeL: 56 });
P('fall', { hipsY: 0, spine: [-6, 0, 0], chest: [-4, 0, 0], head: [10, 0, 0], shL: [6, 0], shR: [6, 0], armR: [24, 62, 0], foreR: 24, wristR: [-30, 0, 0], armL: [24, 62, 0], foreL: 24, legR: [22, 6], kneeR: 34, legL: [-8, 6], kneeL: 46 });
P('land', { hipsY: -0.34, spine: [30, 0, 0], chest: [12, 0, 0], head: [-22, 0, 0], armR: [22, 44, 0], foreR: 40, wristR: [-20, 0, 0], armL: [22, 44, 0], foreL: 40, legR: [62, 12], kneeR: 104, legL: [-8, 12], kneeL: 112, footL: 20 });
P('hit', { hipsY: -0.08, hipsRot: [-6, 8, 0], spine: [-22, 10, 4], chest: [-12, 0, 0], head: [-26, 0, 12], shL: [8, 0], shR: [8, 0], armR: [-10, 32, 0], foreR: 24, wristR: [0, 0, 0], armL: [-10, 34, 0], foreL: 24, legR: [-12, 6], kneeR: 22, legL: [16, 6], kneeL: 22 });
P('hit2', { hipsY: -0.12, hipsRot: [0, -14, 0], spine: [26, -14, -8], chest: [14, -8, 0], head: [18, -10, -10], armR: [-14, 20, 0], foreR: 40, wristR: [10, 0, 0], armL: [30, 20, 0], foreL: 60, legR: [-10, 6], kneeR: 30, legL: [20, 6], kneeL: 34 });
P('down', { hipsY: -0.8, hipsRot: [-82, 0, 0], spine: [-6, 0, 0], chest: [0, 0, 0], head: [12, 14, 0], armR: [10, 72, 0], foreR: 12, wristR: [0, 0, 0], armL: [0, 66, 0], foreL: 22, legR: [6, 10], kneeR: 14, legL: [24, 8], kneeL: 40 });
P('taunt', { hipsY: 0, hipsRot: [0, 12, 0], spine: [-8, 8, 0], chest: [-6, 10, 0], head: [-10, -14, 8], armR: [40, 62, 0], foreR: 92, wristR: [-62, 0, 0], armL: [0, 22, 0], foreL: 118, legR: [5, 10], kneeR: 0, legL: [-5, 10], kneeL: 0 });
P('cast', { hipsY: -0.06, hipsRot: [0, -20, 0], spine: [8, -20, 0], chest: [0, -14, 0], head: [0, 30, 0], armR: [10, 16, 0], foreR: 30, wristR: [-24, 0, 0], armL: [88, -2, 0], foreL: 2, wristL: [0, 0, -90], legR: [-16, 8], kneeR: 16, legL: [20, 6], kneeL: 18 });
P('charge', { hipsY: -0.14, spine: [20, 0, 0], chest: [8, 0, 0], head: [-10, 0, 0], shL: [8, 0], shR: [8, 0], armR: [22, 50, 0], foreR: 62, wristR: [-62, 0, 0], armL: [22, 50, 0], foreL: 62, legR: [22, 18], kneeR: 46, legL: [-6, 18], kneeL: 46 });
P('release', { hipsY: -0.02, spine: [-12, 0, 0], chest: [-12, 0, 0], head: [-22, 0, 0], shR: [8, 0], armR: [150, 10, 0], foreR: 10, wristR: [-10, 0, 0], armL: [22, 42, 0], foreL: 30, legR: [0, 14], kneeR: 0, legL: [0, 14], kneeL: 0 });
// sword swings (right hand); wristR aims the blade
P('s1a', { hipsY: -0.08, hipsRot: [0, -30, 0], spine: [12, -26, 0], chest: [4, -22, 0], head: [0, 50, 0], shR: [10, 0], armR: [82, 62, -50], foreR: 72, wristR: [0, 30, 40], armL: [30, -10, 0], foreL: 70, legR: [-16, 8, 16], kneeR: 26, legL: [30, 6, -6], kneeL: 32 });
P('s1b', { hipsY: -0.13, hipsRot: [0, 28, 0], spine: [16, 22, 0], chest: [8, 20, 0], head: [0, -40, 0], shR: [0, 8], armR: [70, -30, 40], foreR: 10, wristR: [10, -20, -60], armL: [20, 30, 0], foreL: 70, legR: [-22, 8, 16], kneeR: 32, legL: [38, 6, -6], kneeL: 38 });
P('s2a', { hipsY: -0.08, hipsRot: [0, 30, 0], spine: [12, 26, 0], chest: [4, 20, 0], head: [0, -40, 0], armR: [60, -40, 30], foreR: 60, wristR: [0, -40, -60], armL: [30, 30, 0], foreL: 70, legR: [-16, 8, 16], kneeR: 26, legL: [30, 6, -6], kneeL: 32 });
P('s2b', { hipsY: -0.13, hipsRot: [0, -30, 0], spine: [18, -26, 0], chest: [6, -22, 0], head: [0, 40, 0], armR: [80, 70, -30], foreR: 10, wristR: [-10, 20, 60], armL: [20, -10, 0], foreL: 70, legR: [-22, 8, 16], kneeR: 32, legL: [38, 6, -6], kneeL: 38 });
P('s3a', { hipsY: -0.02, spine: [-12, -10, 0], chest: [-12, 0, 0], head: [-12, 10, 0], shR: [12, 0], shL: [12, 0], armR: [168, 20, 0], foreR: 40, wristR: [-60, 0, 0], armL: [150, -10, 0], foreL: 50, legR: [-16, 8], kneeR: 10, legL: [22, 6], kneeL: 16 });
P('s3b', { hipsY: -0.24, spine: [40, 0, 0], chest: [12, 0, 0], head: [-30, 0, 0], armR: [58, 10, 0], foreR: 0, wristR: [20, 0, 0], armL: [50, -10, 0], foreL: 20, legR: [-28, 8], kneeR: 44, legL: [48, 6], kneeL: 56 });
P('s4a', { hipsY: -0.16, hipsRot: [0, -40, 0], spine: [10, -40, 0], chest: [0, -30, 0], head: [0, 70, 0], shR: [10, 0], armR: [90, 80, -70], foreR: 30, wristR: [0, 40, 60], armL: [40, -40, 0], foreL: 50, legR: [-26, 12, 20], kneeR: 46, legL: [36, 10, -10], kneeL: 46 });
P('s4b', { hipsY: -0.24, hipsRot: [0, 40, 0], spine: [22, 40, 0], chest: [8, 30, 0], head: [0, -60, 0], armR: [90, -60, 60], foreR: 0, wristR: [0, -50, -80], armL: [30, 50, 0], foreL: 50, legR: [-32, 12, 20], kneeR: 52, legL: [46, 10, -10], kneeL: 52 });
P('lunge', { hipsY: -0.27, hipsRot: [0, -14, 0], spine: [34, -10, 0], chest: [10, -10, 0], head: [-30, 10, 0], armR: [90, 0, 0], foreR: 0, wristR: [90, 0, 0], armL: [-34, 32, 0], foreL: 20, legR: [-42, 6], kneeR: 20, legL: [72, 6], kneeL: 82, footR: 20 });
P('launchA', { hipsY: -0.32, spine: [34, 20, 0], chest: [10, 10, 0], head: [-20, -10, 0], armR: [20, 30, 40], foreR: 20, wristR: [60, 0, -40], armL: [30, 10, 0], foreL: 60, legR: [-10, 10], kneeR: 72, legL: [52, 10], kneeL: 92 });
P('launchB', { hipsY: 0.04, spine: [-15, -10, 0], chest: [-10, 0, 0], head: [-25, 0, 0], shR: [14, 0], armR: [175, 10, 0], foreR: 0, wristR: [-80, 0, 0], armL: [40, 30, 0], foreL: 60, legR: [0, 8], kneeR: 10, legL: [20, 8], kneeL: 30 });
P('heavyA', { hipsY: -0.1, hipsRot: [0, -36, 0], spine: [-10, -30, 0], chest: [-6, -28, 0], head: [0, 60, 0], shR: [14, 0], armR: [150, 80, -40], foreR: 50, wristR: [-30, 0, 70], armL: [120, -10, 0], foreL: 60, legR: [-22, 10, 14], kneeR: 30, legL: [32, 8, -6], kneeL: 36 });
P('heavyB', { hipsY: -0.3, hipsRot: [0, 24, 0], spine: [44, 20, 0], chest: [12, 10, 0], head: [-30, -20, 0], armR: [40, -10, 20], foreR: 0, wristR: [50, 0, -30], armL: [40, 10, 0], foreL: 30, legR: [-36, 10, 14], kneeR: 56, legL: [56, 10, -6], kneeL: 66 });
P('plunge', { hipsY: 0, spine: [30, 0, 0], chest: [10, 0, 0], head: [-20, 0, 0], armR: [40, 0, 0], foreR: 0, wristR: [120, 0, 0], armL: [40, 0, 0], foreL: 0, legR: [30, 5], kneeR: 60, legL: [10, 5], kneeL: 60 });
P('rave', { hipsY: 0, hipsRot: [0, 0, 30], spine: [10, 0, 20], chest: [0, 0, 20], head: [0, 0, -30], armR: [90, 90, 0], foreR: 0, wristR: [0, 90, 0], armL: [20, 60, 0], foreL: 40, legR: [70, 0], kneeR: 100, legL: [30, 0], kneeL: 100 });
P('bowDraw', { hipsY: -0.05, hipsRot: [0, -50, 0], spine: [5, -10, 0], chest: [0, -24, 0], head: [0, 76, 0], shR: [6, 0], armR: [88, -14, 0], foreR: 140, wristR: [0, 0, 0], armL: [88, -6, 0], foreL: 0, wristL: [0, 0, -10], legR: [-16, 14, 30], kneeR: 16, legL: [16, 14, -10], kneeL: 16 });
P('bowLoose', { hipsY: -0.05, hipsRot: [0, -50, 0], spine: [5, -10, 0], chest: [-4, -24, 0], head: [0, 76, 0], armR: [94, 44, 0], foreR: 40, wristR: [0, 0, 0], armL: [90, -6, 0], foreL: 0, wristL: [0, 0, -10], legR: [-16, 14, 30], kneeR: 16, legL: [16, 14, -10], kneeL: 16 });
P('punchA', { hipsY: -0.1, hipsRot: [0, -20, 0], spine: [10, -14, 0], chest: [0, -15, 0], head: [0, 30, 0], armR: [40, 20, 0], foreR: 112, wristR: [0, 0, 0], armL: [70, 0, 0], foreL: 82, legR: [-20, 10, 14], kneeR: 30, legL: [30, 8, -6], kneeL: 30 });
P('punchB', { hipsY: -0.12, hipsRot: [0, 20, 0], spine: [18, 14, 0], chest: [6, 20, 0], head: [-6, -30, 0], shR: [0, 12], armR: [90, 0, 0], foreR: 0, wristR: [0, 0, 0], armL: [30, 20, 0], foreL: 112, legR: [-25, 10, 14], kneeR: 40, legL: [40, 8, -6], kneeL: 30 });
P('kick', { hipsY: 0, hipsRot: [-10, 30, 0], spine: [-18, 10, 0], chest: [-10, 0, 0], head: [10, -30, 0], armR: [20, 50, 0], foreR: 70, wristR: [0, 0, 0], armL: [20, 50, 0], foreL: 70, legR: [100, 0], kneeR: 0, legL: [-5, 10], kneeL: 10 });
// new: cinematic poses
P('victory', { hipsY: 0, hipsRot: [0, 18, 0], spine: [-4, 6, 0], chest: [-4, 10, 0], head: [-6, -16, 4], shR: [4, 0], armR: [118, 28, 30], foreR: 128, wristR: [-150, 0, 20], armL: [0, 14, 0], foreL: 10, legR: [4, 8, 10], kneeR: 4, legL: [-6, 8, -6], kneeL: 6 });
P('talk', { hipsY: -0.01, hipsRot: [0, -6, 0], spine: [2, 2, 0], chest: [0, 2, 0], head: [-2, 0, 3], armR: [8, 8, 4], foreR: 26, wristR: [-60, 0, 0], armL: [14, 10, -10], foreL: 50, wristL: [0, 0, -20], legR: [4, 5, 8], kneeR: 6, legL: [-4, 4, -4], kneeL: 3 });
P('talk_g', mix('talk', { armL: [36, 22, -24], foreL: 78, wristL: [0, 0, -60], head: [2, 8, -2], chest: [0, 6, 0] }));
P('kido', { hipsY: -0.08, hipsRot: [0, -24, 0], spine: [8, -14, 0], chest: [2, -18, 0], head: [0, 34, 0], armR: [12, 18, 0], foreR: 30, wristR: [-30, 0, 0], armL: [92, 2, 0], foreL: 0, wristL: [0, 0, -90], legR: [-18, 10, 20], kneeR: 18, legL: [24, 8, -6], kneeL: 22 });
P('kido_wind', mix('kido', { hipsY: -0.12, spine: [14, -24, 0], chest: [6, -20, 0], armL: [40, 34, -30], foreL: 100, wristL: [0, 0, -20], armR: [30, 30, 0], foreR: 60 }));
P('cero_wind', { hipsY: -0.16, hipsRot: [0, -10, 0], spine: [16, -6, 0], chest: [8, -4, 0], head: [-6, 10, 0], shR: [10, 0], armR: [40, 40, 0], foreR: 90, wristR: [-30, 0, 0], armL: [70, 20, -20], foreL: 70, wristL: [0, 0, -80], legR: [-20, 14, 16], kneeR: 30, legL: [28, 12, -6], kneeL: 34 });
P('cero', { hipsY: -0.14, hipsRot: [0, -6, 0], spine: [12, -2, 0], chest: [-2, -2, 0], head: [-4, 6, 0], armR: [30, 30, 0], foreR: 60, wristR: [-20, 0, 0], armL: [96, -6, 0], foreL: 0, wristL: [0, 0, -90], legR: [-24, 14, 16], kneeR: 34, legL: [30, 12, -6], kneeL: 36 });
P('draw0', { hipsY: -0.06, hipsRot: [0, -16, 0], spine: [14, -24, 0], chest: [6, -16, 0], head: [-4, 24, 0], armR: [-6, -24, 50], foreR: 96, wristR: [-150, 0, 20], armL: [-4, -14, 30], foreL: 70, wristL: [0, 0, 40], legR: [-12, 8, 14], kneeR: 22, legL: [22, 6, -6], kneeL: 26 });
P('awaken_crouch', { hipsY: -0.3, spine: [36, 0, 0], chest: [16, 0, 0], head: [-16, 0, 0], shL: [10, 6], shR: [10, 6], armR: [40, -20, 0], foreR: 120, wristR: [-130, 0, 0], armL: [40, -24, 0], foreL: 120, wristL: [0, 0, 0], legR: [40, 16], kneeR: 90, legL: [24, 16], kneeL: 96 });
P('awaken', { hipsY: 0, spine: [-14, 0, 0], chest: [-16, 0, 0], head: [-24, 0, 0], shL: [8, -6], shR: [8, -6], armR: [70, 70, 0], foreR: 20, wristR: [-60, 0, 0], armL: [60, 76, 0], foreL: 16, wristL: [0, 0, 0], legR: [-4, 18], kneeR: 4, legL: [4, 18], kneeL: 4 });
P('getup1', { hipsY: -0.6, hipsRot: [-30, 0, 0], spine: [30, 0, 0], chest: [10, 0, 0], head: [-10, 0, 0], armR: [30, 40, 0], foreR: 40, wristR: [-20, 0, 0], armL: [50, 30, 0], foreL: 10, legR: [90, 10], kneeR: 140, legL: [40, 12], kneeL: 120 });
P('knock', { hipsY: -0.2, hipsRot: [-40, 0, 0], spine: [-30, 0, 0], chest: [-10, 0, 0], head: [-10, 0, 0], armR: [-20, 60, 0], foreR: 10, armL: [-30, 60, 0], foreL: 10, legR: [40, 10], kneeR: 30, legL: [20, 10], kneeL: 50 });
P('jumpUp', { hipsY: 0.02, spine: [-6, 0, 0], chest: [-6, 0, 0], head: [-8, 0, 0], armR: [60, 30, 0], foreR: 30, wristR: [-30, 0, 0], armL: [70, 24, 0], foreL: 24, legR: [-10, 4], kneeR: 20, legL: [20, 4], kneeL: 40, footR: -30, footL: -20 });
P('aerial_a', { hipsY: 0, hipsRot: [0, -40, -10], spine: [-6, -30, 0], chest: [-6, -20, 0], head: [0, 50, 0], armR: [150, 60, -30], foreR: 40, wristR: [-40, 0, 60], armL: [50, 30, 0], foreL: 70, legR: [60, 10], kneeR: 110, legL: [20, 10], kneeL: 70 });
P('aerial_b', { hipsY: 0, hipsRot: [0, 40, 10], spine: [26, 30, 0], chest: [10, 20, 0], head: [-20, -40, 0], armR: [50, -50, 40], foreR: 0, wristR: [40, -30, -60], armL: [10, 50, 0], foreL: 50, legR: [30, 10], kneeR: 60, legL: [60, 10], kneeL: 100 });

// ---------------------------------------------------------------- easing
const EASE = {
  lin: (t) => t,
  io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  in: (t) => t * t * t,
  out: (t) => 1 - Math.pow(1 - t, 3),
  snap: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)) / (1 - Math.pow(2, -10)), // anime strike: almost all of the travel in the first frames
  back: (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }, // overshoot then settle
  hold: (t) => (t < 1 ? 0 : 1),
  sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
};
const STRIKE = /^(s[1-4]b|heavyB|lunge|launchB|punch[AB]|kick|plunge|bowLoose|s4b|aerial_b|cero|kido)$/;

// overlap: how many seconds a bone lags the master timeline (scaled per clip)
const LAG = { root: 0, hips: 0, spine: 0.008, chest: 0.02, neck: 0.035, head: 0.05, 'shoulder.L': 0.02, 'shoulder.R': 0.02, 'upper_arm.L': 0.03, 'upper_arm.R': 0.012, 'forearm.L': 0.05, 'forearm.R': 0.02, 'hand.L': 0.065, 'hand.R': 0.028,
  'thigh.L': 0, 'thigh.R': 0, 'shin.L': 0.008, 'shin.R': 0.008, 'foot.L': 0.016, 'foot.R': 0.016 };

const asPose = (p) => (typeof p === 'string' ? POSES[p] || POSES.idle : p);
// keys: [[time(s), pose|poseName, ease-into-this-key], ...]
function evalKeys(keys, t, loop, dur) {
  if (loop) { t = ((t % dur) + dur) % dur; }
  if (t <= keys[0][0]) return asPose(keys[0][1]);
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, pa] = keys[i], [tb, pb, e] = keys[i + 1];
    if (t <= tb) { const k = tb > ta ? (t - ta) / (tb - ta) : 1; return lerpPose(asPose(pa), asPose(pb), (EASE[e || 'io'] || EASE.io)(k)); }
  }
  if (loop) { const [ta, pa] = keys[keys.length - 1]; const k = (t - ta) / Math.max(1e-4, dur - ta); return lerpPose(asPose(pa), asPose(keys[0][1]), EASE[keys[0][2] || 'io'](k)); }
  return asPose(keys[keys.length - 1][1]);
}

// bake keys -> AnimationClip (quaternion track per bone + root offset track)
export function bakeClip(name, keys, { loop = false, dur, fps = 30, overlap = 1 } = {}) {
  dur = dur ?? keys[keys.length - 1][0];
  const n = Math.max(2, Math.round(dur * fps) + 1);
  const times = new Float32Array(n);
  const qv = {}; for (const b of BONE_NAMES) qv[b] = new Float32Array(n * 4);
  const pv = new Float32Array(n * 3);
  const sol = { q: {}, p: new THREE.Vector3() };
  // sample the master timeline, then per bone resample with lag (overlap / follow-through)
  const lagSteps = new Set(BONE_NAMES.map((b) => LAG[b] * overlap));
  const cacheByLag = new Map();
  for (const lag of lagSteps) {
    const arr = [];
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * dur - lag;
      const pose = evalKeys(keys, loop ? t : Math.max(0, t), loop, dur);
      solvePose(pose, sol);
      const o = {}; for (const b of BONE_NAMES) o[b] = sol.q[san(b)].clone(); o._p = sol.p.clone();
      arr.push(o);
    }
    cacheByLag.set(lag, arr);
  }
  for (let i = 0; i < n; i++) times[i] = (i / (n - 1)) * dur;
  const tracks = [];
  for (const b of BONE_NAMES) {
    const arr = cacheByLag.get(LAG[b] * overlap); const v = qv[b];
    let prev = null;
    for (let i = 0; i < n; i++) { const q = arr[i][b]; if (prev && prev.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); q.toArray(v, i * 4); prev = q; }
    tracks.push(new THREE.QuaternionKeyframeTrack(san(b) + '.quaternion', times, v));
  }
  const base = cacheByLag.get(0);
  for (let i = 0; i < n; i++) base[i]._p.toArray(pv, i * 3);
  tracks.push(new THREE.VectorKeyframeTrack('root.position', times, pv));
  const clip = new THREE.AnimationClip(name, dur, tracks);
  clip.userData = { loop };
  return clip;
}

// ---------------------------------------------------------------- authored clip library
const CLIPS = {};
const DEF = {};
function def(name, keys, o = {}) { DEF[name] = { keys, o }; }
export function getClip(name) {
  if (CLIPS[name]) return CLIPS[name];
  if (DEF[name]) return (CLIPS[name] = bakeClip(name, DEF[name].keys, DEF[name].o));
  if (POSES[name]) return (CLIPS[name] = bakeClip(name, [[0, name], [0.1, name]], { loop: true }));
  return null;
}
export const hasClip = (name) => !!(DEF[name] || POSES[name]);
export const clipInfo = (name) => (DEF[name] ? DEF[name].o : {});

// breathing idle
def('idle', [[0, 'idle'], [1.3, 'idle_in', 'sine'], [2.6, 'idle', 'sine']], { loop: true });
def('stance', [[0, 'stance'], [0.9, 'stance_in', 'sine'], [1.8, 'stance', 'sine']], { loop: true });
def('guard', [[0, mix('guard', { hipsY: -0.14 })], [0.08, 'guard', 'out'], [1.0, mix('guard', { chest: [1, -8, 0] }), 'sine'], [2.0, 'guard', 'sine']], { loop: true, overlap: 0.6 });
def('talk', [[0, 'talk'], [0.9, 'talk_g', 'io'], [1.6, mix('talk_g', { head: [-4, 4, 2] }), 'sine'], [2.4, 'talk', 'io'], [3.6, mix('talk', { head: [0, -6, 2], chest: [-1, -2, 0] }), 'sine'], [4.4, 'talk', 'sine']], { loop: true });
// locomotion (stride-matched in the controller: walk 2.0 m/s, run 6.8, sprint 13)
const walkA = { hipsY: -0.03, hipsRot: [0, 7, 0], spine: [4, -4, 0], chest: [0, -6, 0], head: [-2, 4, 0], armR: [-16, 9, 0], foreR: 34, wristR: [-30, 0, 0], armL: [22, 9, 0], foreL: 22, legR: [30, 0], kneeR: 4, footR: -10, legL: [-22, 0], kneeL: 16, footL: 22 };
const walkB = { hipsY: 0.0, hipsRot: [0, 0, 2], spine: [4, 0, 0], chest: [0, 0, 0], head: [-2, 0, 0], armR: [2, 9, 0], foreR: 30, wristR: [-36, 0, 0], armL: [2, 9, 0], foreL: 18, legR: [6, 0], kneeR: 10, footR: 0, legL: [-6, 0], kneeL: 44, footL: 0 };
const flip = (p) => { const o = {}; for (const [k, v] of Object.entries(p)) { const m = k.match(/^(.*)([LR])$/); if (m && /^(arm|fore|leg|knee|foot|sh)$/.test(m[1])) o[m[1] + (m[2] === 'L' ? 'R' : 'L')] = v; else if (/^(hipsRot|spine|chest|head|neck)$/.test(k)) o[k] = [v[0], -v[1], -v[2]]; else o[k] = v; }
  // keep the sword arm (R) carrying the blade: swap swing amplitude, not grip
  if (o.wristL && !p.wristR) delete o.wristL; if (p.wristR) o.wristR = p.wristR; if (p.wristL !== undefined) o.wristL = p.wristL; return o; };
def('walk', [[0, walkA], [0.25, walkB, 'sine'], [0.5, flip(walkA), 'sine'], [0.75, flip(walkB), 'sine']], { loop: true, dur: 1.0, overlap: 1.4 });
const runA = { hipsY: -0.07, hipsRot: [0, 12, 0], spine: [16, -6, 0], chest: [6, -12, 0], head: [-14, 10, 0], armR: [-34, 14, 0], foreR: 74, wristR: [40, 0, 0], armL: [52, 10, 0], foreL: 88, legR: [52, 0], kneeR: 26, footR: -12, legL: [-34, 0], kneeL: 70, footL: 36 };
const runB = { hipsY: 0.02, hipsRot: [0, 0, 0], spine: [18, 0, 0], chest: [6, 0, 0], head: [-14, 0, 0], armR: [4, 14, 0], foreR: 80, wristR: [40, 0, 0], armL: [8, 10, 0], foreL: 88, legR: [8, 0], kneeR: 46, footR: 10, legL: [10, 0], kneeL: 110, footL: 20 };
def('run', [[0, runA], [0.17, runB, 'sine'], [0.34, flip(runA), 'sine'], [0.51, flip(runB), 'sine']], { loop: true, dur: 0.68, overlap: 1 });
// flash-step sprint: deep lean, sword arm swept back (Bleach shunpo silhouette)
const spA = { hipsY: -0.14, hipsRot: [8, 6, 0], spine: [30, -4, 0], chest: [10, -6, 0], head: [-30, 6, 0], shR: [4, -8], armR: [-60, 26, 0], foreR: 24, wristR: [70, 0, 0], armL: [-40, 24, 0], foreL: 40, legR: [62, 0], kneeR: 30, footR: -10, legL: [-44, 0], kneeL: 84, footL: 40 };
const spB = { ...spA, hipsY: -0.08, legR: [12, 0], kneeR: 60, legL: [14, 0], kneeL: 120 };
def('sprint', [[0, spA], [0.13, spB, 'sine'], [0.26, { ...spA, legR: spA.legL, kneeR: spA.kneeL, footR: spA.footL, legL: spA.legR, kneeL: spA.kneeR, footL: spA.footR, hipsRot: [8, -6, 0] }, 'sine'], [0.39, spB, 'sine']], { loop: true, dur: 0.52 });
def('dash', [[0, mix('dash', { hipsY: -0.24, spine: [44, 0, 0] })], [0.06, 'dash', 'out'], [0.3, mix('dash', { spine: [30, 0, 0], hipsY: -0.14 }), 'io']], { overlap: 1.5 });
// jump / air
def('jump', [[0, 'idle'], [0.07, mix('land', { hipsY: -0.22 }), 'out'], [0.14, 'jumpUp', 'snap'], [0.4, 'air', 'io']]);
def('air', [[0, 'jumpUp'], [0.22, 'air', 'out'], [0.6, mix('air', { spine: [4, 0, 0], kneeR: 90, kneeL: 64 }), 'io']]);
def('fall', [[0, 'air'], [0.35, 'fall', 'io'], [0.8, mix('fall', { armR: [20, 70, 0], armL: [20, 70, 0], kneeL: 52 }), 'sine'], [1.25, 'fall', 'sine']], { loop: false });
def('land', [[0, mix('land', { hipsY: -0.1 })], [0.05, mix('land', { hipsY: -0.4, spine: [36, 0, 0] }), 'out'], [0.3, 'idle', 'io']], { overlap: 1.6 });
def('hover', [[0, lerpPose(POSES.air, POSES.idle, 0.6)], [1.2, lerpPose(POSES.air, POSES.idle, 0.4), 'sine'], [2.4, lerpPose(POSES.air, POSES.idle, 0.6), 'sine']], { loop: true });
// reactions
def('hit', [[0, 'idle'], [0.04, 'hit', 'snap'], [0.12, mix('hit', { spine: [-26, 12, 6], head: [-30, 0, 14] }), 'out'], [0.45, 'stance', 'io']], { overlap: 1.5 });
def('hit2', [[0, 'idle'], [0.04, 'hit2', 'snap'], [0.14, mix('hit2', { spine: [30, -16, -10] }), 'out'], [0.45, 'stance', 'io']], { overlap: 1.5 });
def('knockdown', [[0, 'hit'], [0.12, 'knock', 'out'], [0.42, mix('down', { hipsY: -0.7 }), 'in'], [0.5, mix('down', { spine: [-12, 0, 0], head: [20, 14, 0] }), 'out'], [0.62, 'down', 'io']]);
def('down', [[0, 'down'], [1, mix('down', { chest: [-2, 0, 0] }), 'sine'], [2, 'down', 'sine']], { loop: true });
def('getup', [[0, 'down'], [0.25, 'getup1', 'io'], [0.5, mix('land', { hipsY: -0.25 }), 'io'], [0.8, 'stance', 'back']]);
// casts
def('charge', [[0, 'stance'], [0.18, 'charge', 'out'], [0.6, mix('charge', { hipsY: -0.16, chest: [12, 0, 0] }), 'sine'], [1.0, 'charge', 'sine']], { loop: false });
def('cast', [[0, 'kido_wind'], [0.12, 'kido_wind', 'out'], [0.2, 'kido', 'snap'], [0.32, mix('kido', { armL: [96, 0, 0], chest: [-4, -18, 0] }), 'out'], [0.9, 'kido', 'io']]);
def('cast_kido', DEF.cast.keys);
def('cast_cero', [[0, 'stance'], [0.2, 'cero_wind', 'io'], [0.5, mix('cero_wind', { hipsY: -0.18 }), 'sine'], [0.56, 'cero', 'snap'], [0.66, mix('cero', { spine: [4, -2, 0], head: [-10, 6, 0], hipsP: [0, 0, -0.06] }), 'out'], [1.2, 'cero', 'io']]);
def('bow_draw', [[0, 'stance'], [0.12, mix('bowDraw', { foreR: 60, armR: [92, -4, 0] }), 'out'], [0.36, 'bowDraw', 'io'], [0.8, mix('bowDraw', { chest: [-2, -26, 0] }), 'sine']]);
def('bow_shot', [[0, 'bowDraw'], [0.05, 'bowLoose', 'snap'], [0.12, mix('bowLoose', { armR: [100, 56, 0], foreR: 24 }), 'out'], [0.4, 'bowDraw', 'io']]);
def('release', [[0, 'stance'], [0.25, 'awaken_crouch', 'io'], [0.7, mix('awaken_crouch', { hipsY: -0.33, chest: [20, 0, 0] }), 'sine'], [0.78, 'awaken', 'snap'], [0.95, mix('awaken', { chest: [-20, 0, 0], head: [-30, 0, 0] }), 'out'], [1.8, 'release', 'io'], [2.4, mix('release', { chest: [-14, 0, 0] }), 'sine']], { overlap: 1.4 });
def('victory', [[0, 'stance'], [0.3, mix('victory', { armR: [150, 10, 30], foreR: 60, wristR: [-80, 0, 0] }), 'io'], [0.55, mix('victory', { foreR: 140 }), 'out'], [0.8, 'victory', 'back'], [2.4, mix('victory', { head: [-8, -18, 2], chest: [-6, 10, 0] }), 'sine']]);
def('taunt', [[0, 'stance'], [0.2, 'taunt', 'back'], [0.66, mix('taunt', { head: [-14, -16, 10] }), 'sine']]);
def('draw', [[0, 'idle'], [0.22, 'draw0', 'io'], [0.3, mix('draw0', { armR: [10, -10, 30] }), 'out'], [0.4, mix('s2b', { hipsY: -0.08 }), 'snap'], [0.52, mix('s2b', { armR: [86, 76, -30] }), 'out'], [0.9, 'stance', 'io']]);
// combat set, timed like combat.js (60 fps frames -> seconds)
const f = (n) => n / 60;
def('light1', [[0, 'stance'], [f(3), 's1a', 'out'], [f(5), 's1b', 'snap'], [f(8), mix('s1b', { armR: [66, -44, 48] }), 'out'], [f(20), 'stance', 'io']], { overlap: 0.6 });
def('light2', [[0, 's1b'], [f(3), 's2a', 'out'], [f(5), 's2b', 'snap'], [f(8), mix('s2b', { armR: [80, 80, -30] }), 'out'], [f(21), 'stance', 'io']], { overlap: 0.6 });
def('light3', [[0, 's2b'], [f(4), 's3a', 'out'], [f(7), 's3b', 'snap'], [f(10), mix('s3b', { spine: [46, 0, 0], hipsY: -0.27 }), 'out'], [f(26), 'stance', 'io']], { overlap: 0.6 });
def('light4', [[0, 's3b'], [f(6), 's4a', 'io'], [f(10), 's4b', 'snap'], [f(14), mix('s4b', { spine: [26, 50, 0], armR: [90, -76, 60] }), 'out'], [f(40), 'stance', 'io']], { overlap: 0.7 });
def('heavy', [[0, 'stance'], [f(8), 'heavyA', 'out'], [f(12), mix('heavyA', { chest: [-10, -32, 0] }), 'io'], [f(14), 'heavyB', 'snap'], [f(19), mix('heavyB', { spine: [48, 24, 0], hipsY: -0.33 }), 'out'], [f(38), 'stance', 'io']], { overlap: 0.7 });
def('aerial', [[0, 'air'], [f(4), 'aerial_a', 'out'], [f(7), 'aerial_b', 'snap'], [f(11), mix('aerial_b', { spine: [32, 36, 0] }), 'out'], [f(18), 'air', 'io']], { overlap: 0.8 });

// v1-style move tracks ([[frame, poseName], ...]) -> baked clip with anime timing:
// strike keys snap in, get a 3-frame follow-through overshoot, recoveries ease out.
const trackCache = new Map();
export function trackClip(track) {
  const key = track.map((k) => k[0] + ':' + k[1]).join('|');
  let c = trackCache.get(key);
  if (c) return c;
  const keys = [];
  for (let i = 0; i < track.length; i++) {
    const [fr, pn] = track[i];
    const prev = track[i - 1];
    const isStrike = STRIKE.test(pn);
    keys.push([fr / 60, pn === 'guard' && i === track.length - 1 ? 'stance' : pn, i === 0 ? 'io' : isStrike ? 'snap' : i === track.length - 1 ? 'io' : 'out']);
    const next = track[i + 1];
    if (isStrike && prev && next && next[0] - fr > 6) {
      const a = asPose(prev[1]), b = asPose(pn);
      const over = lerpPose(a, b, 1.14); // 14% past the strike = follow-through
      keys.push([(fr + 3) / 60, over, 'out']);
    }
  }
  const dur = keys[keys.length - 1][0];
  c = bakeClip('trk:' + key, keys.length > 1 ? keys : [[0, keys[0][1]], [0.1, keys[0][1]]], { dur: Math.max(dur, 0.1), overlap: 0.5 });
  trackCache.set(key, c);
  return c;
}
export function sampleTrackPose(track, fr) {
  let i = 0; while (i < track.length - 1 && track[i + 1][0] <= fr) i++;
  const [fa, pa] = track[i]; const nx = track[Math.min(i + 1, track.length - 1)];
  if (nx === track[i] || nx[0] === fa) return asPose(pa);
  const t = Math.min(1, (fr - fa) / (nx[0] - fa));
  return lerpPose(asPose(pa), asPose(nx[1]), EASE.io(t));
}

// ---------------------------------------------------------------- controller
// One per character: wraps an AnimationMixer, crossfades between clips, scrubs move clips
// to game frames, and blends in raw poses (for legacy callers) on top.
export class Animator {
  // root: the object the game moves (ground speed is measured from it); mixerRoot: where the
  // kit bones live (a detached proxy skeleton for VRM characters)
  constructor(root, bones, mixerRoot = root) {
    this.root = root; this.bones = bones; this.mixer = new THREE.AnimationMixer(mixerRoot);
    this.actions = new Map(); this.cur = null; this.curName = ''; this.scrub = false;
    this.raw = null; this.rawW = 0; this.rawTarget = 0; this.rawSol = { q: {}, p: new THREE.Vector3() };
    this.lastPos = new THREE.Vector3(); this.speed = 0; this.hasPos = false;
  }
  action(name) {
    let a = this.actions.get(name);
    if (a) return a;
    const clip = name.startsWith('trk:') ? null : getClip(name);
    if (!clip) return null;
    a = this.mixer.clipAction(clip);
    a.setLoop(clip.userData.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = true;
    this.actions.set(name, a);
    return a;
  }
  actionForClip(clip) {
    let a = this.actions.get(clip.name);
    if (!a) { a = this.mixer.clipAction(clip); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; this.actions.set(clip.name, a); }
    return a;
  }
  // play a clip. o: { fade, speed, time (scrub to this time, paused), restart, loop }
  play(nameOrClip, o = {}) {
    const a = typeof nameOrClip === 'string' ? this.action(nameOrClip) : this.actionForClip(nameOrClip);
    if (!a) return false;
    const name = a.getClip().name;
    if (o.loop !== undefined) a.setLoop(o.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    const fade = o.fade ?? 0.15;
    if (name !== this.curName || o.restart) {
      const prev = this.cur;
      a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.play();
      if (prev && prev !== a) { a.crossFadeFrom(prev, fade, false); } else if (!prev) a.fadeIn(0.0001);
      this.cur = a; this.curName = name;
    }
    a.timeScale = o.time !== undefined ? 0 : (o.speed ?? 1);
    if (o.time !== undefined) a.time = Math.min(o.time, a.getClip().duration);
    this.scrub = o.time !== undefined;
    this.rawTarget = 0;
    return true;
  }
  pose(p) { this.raw = p; this.rawTarget = 1; }
  update(dt) {
    // measure ground speed from the character root (game moves root.position)
    const rp = this.root.position;
    if (this.hasPos) { const d = Math.hypot(rp.x - this.lastPos.x, rp.z - this.lastPos.z) / Math.max(dt, 1e-3); this.speed += (Math.min(d, 40) - this.speed) * 0.35; }
    this.lastPos.copy(rp); this.hasPos = true;
    this.mixer.update(dt);
    this.rawW += (this.rawTarget - this.rawW) * Math.min(1, dt * 18);
    if (this.raw && this.rawW > 0.001) {
      const s = solvePose(this.raw, this.rawSol);
      for (const b of BONE_NAMES) { const bone = this.bones[b]; if (bone) bone.quaternion.slerp(s.q[san(b)], this.rawW); }
      this.bones.root && this.bones.root.position.lerp(s.p, this.rawW);
    }
  }
}
