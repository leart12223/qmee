// Third-person action camera: spring follow, mouse / stick look, soft + hard lock-on framing,
// dynamic FOV, collision against building AABBs, trauma shake with roll, clash framing, and a
// small shot-list "cine" player for finishers / releases / boss intros (dolly, orbit, rack focus).
import * as THREE from 'three';
import * as RN from './render.js';
import { R, FX } from './render.js';
import { G } from './game.js';
import { Input, consume } from './input.js';
import { World, groundAt, followShadow } from './world.js';
import { Settings } from './settings.js';

const V3 = () => new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const ad = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
export const ease = {
  linear: (t) => t,
  inOut: (t) => t * t * (3 - 2 * t),
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
  expoOut: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
};

// camera state that is not part of G.cam (G.cam keeps yaw/pitch/dist/pos/look for compatibility)
export const CAM = {
  pivot: V3(), look: V3(), lastManual: 99, lockW: 0, softW: 0, dist: 6, collDist: 99, fov: 62, fovKick: 0, roll: 0,
  cine: null, blend: null, t: 0, shoulder: 0.4, firstFrame: true, sprint: 0, clashA: 0, fightW: 0,
};

// ------------------------------------------------------------------ collision
// ray (o + d*t, t∈[0,1]) against the world's building AABBs; returns the nearest hit fraction
const _d = V3();
function rayAABB(o, d, c, pad) {
  let tmin = 0, tmax = 1;
  const lo = [c.minX - pad, -1e9, c.minZ - pad], hi = [c.maxX + pad, c.h + pad, c.maxZ + pad];
  const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(dd[i]) < 1e-8) { if (oo[i] < lo[i] || oo[i] > hi[i]) return 2; continue; }
    let t1 = (lo[i] - oo[i]) / dd[i], t2 = (hi[i] - oo[i]) / dd[i];
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return 2;
  }
  return tmin;
}
const _ray = new THREE.Raycaster();
export function cameraBlock(from, to, pad = 0.35) {
  _d.subVectors(to, from);
  let best = 1;
  for (const c of World.colliders || []) {
    // the pivot itself may stand on a roof: ignore boxes that contain the pivot
    if (from.x > c.minX && from.x < c.maxX && from.z > c.minZ && from.z < c.maxZ && from.y < c.h + 0.2) continue;
    const t = rayAABB(from, _d, c, pad); if (t < best) best = t;
  }
  // optional mesh blockers published by the world (e.g. big props); kept cheap: <= 64 meshes
  const bl = World.camBlockers;
  if (bl && bl.length) {
    const len = _d.length(); _ray.set(from, _d.clone().divideScalar(len)); _ray.far = len;
    const hit = _ray.intersectObjects(bl, false)[0]; if (hit) best = Math.min(best, Math.max(0, (hit.distance - pad) / len));
  }
  return best;
}

// ------------------------------------------------------------------ shake (smooth trauma noise + roll)
function noise(t, s) { return Math.sin(t * 1.0 + s) * 0.5 + Math.sin(t * 2.31 + s * 1.7) * 0.3 + Math.sin(t * 4.73 + s * 0.3) * 0.2; }
function applyShake(cam, dt) {
  const tr = Math.min(1.2, FX.shake || 0) * (Settings.shake ?? 1);
  CAM.t += dt;
  if (tr <= 0.001) return;
  const k = tr * tr, f = 28;
  const right = V3().setFromMatrixColumn(cam.matrixWorld, 0), up = V3().setFromMatrixColumn(cam.matrixWorld, 1);
  cam.position.addScaledVector(right, noise(CAM.t * f, 1.3) * 0.32 * k).addScaledVector(up, noise(CAM.t * f, 7.1) * 0.26 * k);
  cam.rotateZ(noise(CAM.t * f * 0.8, 3.7) * 0.07 * k);
}

// ------------------------------------------------------------------ cinematic shots
// shot: { dur, pose(k, t) -> {pos, look} | from()/to() -> [pos, look], fov | [a,b], roll | [a,b], ease, dof:{focus, aperture},
//         onStart(skipping), onTick(t, k) }
export function cine(shots, o = {}) {
  if (CAM.cine) endCine(true);
  CAM.cine = { shots, i: -1, t: 0, total: 0, skip: o.skip !== false, onDone: o.onDone, minT: o.minSkip ?? 0.25, blendOut: o.blendOut ?? 0.4 };
  nextShot();
  return CAM.cine;
}
export function cineActive() { return !!CAM.cine; }
export function skipCine() { if (CAM.cine) endCine(true); }
function nextShot(skipping = false) {
  const c = CAM.cine; c.i++; c.t = 0;
  const sh = c.shots[c.i]; if (!sh) return false;
  if (sh.from) { sh._a = sh.from(); sh._b = sh.to ? sh.to() : sh._a; }
  sh.onStart && sh.onStart(skipping);
  return true;
}
function endCine(skipping) {
  const c = CAM.cine; if (!c) return;
  if (skipping) while (nextShot(true)) {} // fire every remaining onStart so state changes (transformations) still happen
  CAM.cine = null;
  RN.setDOF ? RN.setDOF(false) : FX.dof && (FX.dof.on = false);
  CAM.blend = { pos: R.camera.position.clone(), quat: R.camera.quaternion.clone(), fov: R.camera.fov, t: 0, dur: c.blendOut };
  c.onDone && c.onDone(skipping);
}
const _p = V3(), _l = V3();
function runCine(dt) {
  const c = CAM.cine; const sh = c.shots[c.i];
  if (!sh) return endCine(false);
  c.t += dt; c.total += dt;
  if (c.skip && c.total > c.minT && (consume('light') || consume('confirm') || consume('pause') || consume('jump') || consume('special'))) return endCine(true);
  const k = Math.min(1, c.t / sh.dur), e = (ease[sh.ease] || ease.inOut)(k);
  let pos, look;
  if (sh.pose) ({ pos, look } = sh.pose(e, c.t));
  else { pos = _p.lerpVectors(sh._a[0], sh._b[0], e); look = _l.lerpVectors(sh._a[1], sh._b[1], e); }
  const cam = R.camera;
  cam.position.copy(pos); cam.lookAt(look);
  const roll = Array.isArray(sh.roll) ? sh.roll[0] + (sh.roll[1] - sh.roll[0]) * e : sh.roll || 0;
  if (roll) cam.rotateZ(roll);
  const fov = Array.isArray(sh.fov) ? sh.fov[0] + (sh.fov[1] - sh.fov[0]) * e : sh.fov || 50;
  cam.fov = fov; cam.updateProjectionMatrix();
  if (sh.dof) {
    const f = typeof sh.dof.focus === 'function' ? sh.dof.focus(e) : sh.dof.focus ?? cam.position.distanceTo(look);
    if (RN.setDOF) RN.setDOF(true, f, sh.dof.aperture ?? 0.5); else FX.dof = { on: true, focus: f, aperture: sh.dof.aperture ?? 0.5 };
  } else if (FX.dof && FX.dof.on) { RN.setDOF ? RN.setDOF(false) : (FX.dof.on = false); }
  sh.onTick && sh.onTick(c.t, e);
  applyShake(cam, dt);
  if (c.t >= sh.dur && !nextShot()) endCine(false);
}
// helpers for building shots around actors
export function orbitShot(center, { r0 = 4, r1 = 3, h0 = 1.4, h1 = 1.6, a0 = 0, a1 = 1, lookY = 1.4, dur = 1, fov = 40, ease: es = 'inOut', dof, roll, onStart, onTick } = {}) {
  const c = () => (typeof center === 'function' ? center() : center);
  return { dur, fov, ease: es, dof, roll, onStart, onTick, pose: (k) => {
    const o = c(), a = a0 + (a1 - a0) * k, r = r0 + (r1 - r0) * k, h = h0 + (h1 - h0) * k;
    return { pos: _p.set(o.x + Math.sin(a) * r, o.y + h, o.z + Math.cos(a) * r), look: _l.set(o.x, o.y + lookY, o.z) };
  } };
}

// ------------------------------------------------------------------ gameplay camera
const tmpA = V3(), tmpB = V3(), want = V3(), right = V3();
export function updateCamera(dt) {
  const p = G.player; if (!p) return;
  if (G.camOverride) return; // story.js owns the camera
  const cam = R.camera;
  if (CAM.cine) { runCine(dt); followShadow(p.pos, G.cam.yaw); return; }
  const c = G.cam;
  // ---- look input
  const inv = Settings.invertY ? -1 : 1;
  const mx = Input.mouse ? Input.mouse.x : Input.look.x / 0.12, my = Input.mouse ? Input.mouse.y : Input.look.y / 0.12;
  const sx = Input.lookStick ? Input.lookStick.x : 0, sy = Input.lookStick ? Input.lookStick.y : 0;
  const sens = Settings.sens ?? 1, ps = Settings.padSens ?? 1;
  const touch = Input.mode === 'touch' ? 1.4 : 1;
  const dyaw = -(mx * 0.0024 * sens * touch) - sx * 3.1 * ps * dt;
  const dpitch = (my * 0.0021 * sens * touch + sy * 1.9 * ps * dt) * inv;
  c.yaw += dyaw; c.pitch = Math.max(-0.5, Math.min(1.15, c.pitch + dpitch));
  const manual = Math.abs(dyaw) + Math.abs(dpitch) > 0.0008;
  CAM.lastManual = manual ? 0 : CAM.lastManual + dt;
  if (Input._wheel) { c.dist = Math.max(2.4, Math.min(9, c.dist + Input._wheel * 0.4)); Input._wheel = 0; }

  // ---- pivot (spring follow: snappy horizontally, softer vertically so jumps don't yank the frame)
  const ph = (p.height || 1.8) * (0.86 - 0.05 * CAM.fightW); // head-height pivot while exploring
  tmpA.set(p.pos.x, p.pos.y + ph, p.pos.z);
  if (CAM.firstFrame || CAM.pivot.distanceTo(tmpA) > 14) { CAM.pivot.copy(tmpA); CAM.firstFrame = false; }
  const kh = damp(G.mode === 'clash' ? 6 : 16, dt), kv = damp(p.onGround ? 10 : CAM.fightW > 0.5 ? 8 : 5, dt);
  CAM.pivot.x += (tmpA.x - CAM.pivot.x) * kh; CAM.pivot.z += (tmpA.z - CAM.pivot.z) * kh; CAM.pivot.y += (tmpA.y - CAM.pivot.y) * kv;

  // ---- clash: tight side-on two-shot that slowly dollies in
  if (G.clash && G.clash.e) return clashCam(dt, p, G.clash.e);
  CAM.clashA = 0;

  // ---- fight detection + group framing
  let nn = 0, gx = 0, gz = 0, spread = 0, closest = 99;
  for (const e of G.enemies) { if (e.dead) continue; const d = e.pos.distanceTo(p.pos); if (d < 18) { nn++; gx += e.pos.x; gz += e.pos.z; closest = Math.min(closest, d); } }
  if (nn) { gx /= nn; gz /= nn; for (const e of G.enemies) if (!e.dead && e.pos.distanceTo(p.pos) < 18) spread = Math.max(spread, Math.hypot(e.pos.x - gx, e.pos.z - gz)); }
  const fight = nn > 0 && (G.combatT > 0 || closest < 12);
  CAM.fightW += ((fight ? 1 : 0) - CAM.fightW) * damp(fight ? 2.5 : 1.1, dt);
  const hard = G.lock && !G.lock.dead ? G.lock : null;
  const soft = !hard && Settings.autoLock !== false && fight && G.soft && !G.soft.dead ? G.soft : null;
  const tgt = hard || soft;
  CAM.lockW += ((hard ? 1 : 0) - CAM.lockW) * damp(5, dt);
  CAM.softW += ((soft ? 1 : 0) - CAM.softW) * damp(2.2, dt);
  const look = tmpB.copy(CAM.pivot);
  let extra = 0;
  if (tgt) {
    const tc = tgt.center(V3());
    const sep = Math.hypot(tc.x - p.pos.x, tc.z - p.pos.z);
    const tall = Math.max(0, (tgt.height || 2) - 2.5);
    // focus = the target, pulled toward the pack's centre when several enemies are around
    const fx = nn > 1 ? tc.x * 0.65 + gx * 0.35 : tc.x, fz = nn > 1 ? tc.z * 0.65 + gz * 0.35 : tc.z;
    // camera sits behind the player, rotated so the player stands left of centre and the action right
    const desired = Math.atan2(p.pos.x - fx, p.pos.z - fz) + (hard ? 0.28 : 0.22);
    if (hard) {
      const rate = CAM.lastManual < 0.4 ? 1.2 : 6;
      c.yaw += ad(desired, c.yaw) * damp(rate, dt) * CAM.lockW;
      const wantPitch = 0.2 + Math.min(0.35, tall * 0.02) - Math.min(0.15, (tc.y - p.pos.y - 1) * 0.04);
      if (CAM.lastManual > 0.8) c.pitch += (wantPitch - c.pitch) * damp(2, dt);
      look.lerp(tc, Math.min(0.45, 0.25 + sep * 0.01) * CAM.lockW);
      look.y = Math.max(look.y, CAM.pivot.y - 0.2) + Math.min(tall * 0.25, 4) * CAM.lockW;
      extra = Math.min(7, 0.6 + (tgt.radius || 0.5) * 0.7 + Math.max(0, sep - 3) * 0.38 + tall * 0.35 + spread * 0.15) * CAM.lockW;
    } else {
      // soft lock auto-frame: the mouse always wins; after ~0.5 s without mouse input the camera eases
      // back toward framing (with a dead zone, so it never swings on every small step)
      const w = CAM.lastManual < 0.5 ? 0 : Math.min(1, (CAM.lastManual - 0.5) / 0.8);
      const off = ad(desired, c.yaw), dz = 0.32;
      if (Math.abs(off) > dz) c.yaw += (off - Math.sign(off) * dz) * damp(2.6, dt) * CAM.softW * w;
      const wantPitch = 0.2 + Math.min(0.18, spread * 0.015) + Math.min(0.3, tall * 0.02) - Math.min(0.12, Math.max(0, tc.y - p.pos.y - 1.5) * 0.04);
      if (CAM.lastManual > 0.9) c.pitch += (wantPitch - c.pitch) * damp(1.6, dt) * CAM.softW;
      look.lerp(tc, Math.min(0.32, 0.14 + sep * 0.012) * CAM.softW);
      look.y = Math.max(look.y, CAM.pivot.y - 0.35);
      // juggles: frame the air combo from slightly below, both fighters in shot
      if (!p.onGround && !tgt.onGround) { look.y += (tc.y - look.y) * 0.45 * CAM.softW; if (CAM.lastManual > 0.9) c.pitch += (0.04 - c.pitch) * damp(2.5, dt); extra += 0.8; }
      extra = Math.min(6, Math.max(0, sep - 3) * 0.32 + spread * 0.28 + tall * 0.35 + (tgt.radius || 0.5) * 0.4) * CAM.softW;
    }
  } else if (nn && CAM.fightW > 0.01) extra = Math.min(4, spread * 0.28) * CAM.fightW;

  // ---- distance: CLOSE over-the-shoulder while exploring, pulled back a little in fights
  const sprint = p.sprinting ? 1 : 0; CAM.sprint += (sprint - CAM.sprint) * damp(4, dt);
  const fw = CAM.fightW;
  const zoom = c.dist; // mouse wheel zoom (exploring distance)
  const baseDist = (zoom + fw * 1.7) * (p.release === 2 ? 1.08 : 1) * (G.bossActive ? 1.12 : 1) * (cam.aspect < 1 ? 1.3 : 1);
  const dist = baseDist + extra + CAM.sprint * 0.7 + (p.flying ? 1.2 : 0);
  // shoulder offset (camera right): wide while exploring so the character sits left-of-centre and large,
  // narrower in fights, fading while hard-locked (the two-shot is centred by the yaw offset instead)
  right.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
  const sh = (CAM.shoulder + (1 - fw) * 0.22) * (1 - CAM.lockW * 0.6);
  look.addScaledVector(right, sh);
  // pad players get a gentle chase camera while running and exploring (mouse players steer it themselves)
  if (Input.mode === 'pad' && fw < 0.3 && CAM.lastManual > 1.2 && Math.hypot(p.vel.x, p.vel.z) > 4 && !tgt) {
    const behind = Math.atan2(-p.vel.x, -p.vel.z); c.yaw += ad(behind, c.yaw) * damp(0.9, dt) * (1 - fw);
  }
  want.set(look.x + Math.sin(c.yaw) * Math.cos(c.pitch) * dist, look.y + Math.sin(c.pitch) * dist, look.z + Math.cos(c.yaw) * Math.cos(c.pitch) * dist);
  // ---- collision: pull in instantly, ease back out
  const from = tmpA.copy(CAM.pivot);
  const t = cameraBlock(from, want);
  const allowed = Math.max(0.9, from.distanceTo(want) * t - 0.05);
  CAM.collDist = allowed < CAM.collDist ? allowed : CAM.collDist + (allowed - CAM.collDist) * damp(3, dt);
  const full = from.distanceTo(want);
  if (CAM.collDist < full) want.sub(from).multiplyScalar(CAM.collDist / full).add(from);
  const g = groundAt(want.x, want.z, want.y + 1) + 0.35; if (want.y < g) want.y = g;
  c.pos.lerp(want, damp(22, dt)); c.look.lerp(look, damp(24, dt));
  cam.position.copy(c.pos); cam.lookAt(c.look);
  // ---- FOV: flash-step / sprint widen, heavy impacts punch in
  CAM.fovKick += (0 - CAM.fovKick) * damp(6, dt);
  const base = (Settings.fov || 62) - 5 * (1 - CAM.fightW); // a touch tighter (more cinematic) while exploring
  const fovT = base + (FX.speed || 0) * 14 + CAM.sprint * 8 + (p.release ? 2 : 0) + CAM.fovKick + (FX.impactT > 0 ? -4 : 0) + (G.timeScale < 0.6 ? -5 : 0);
  cam.fov += (fovT - cam.fov) * damp(10, dt); cam.updateProjectionMatrix();
  blendFromCine(cam, dt);
  applyShake(cam, dt);
  hideOccluders(cam);
  followShadow(p.pos, c.yaw);
}
// enemies that the camera is inside of (or nearly) are hidden so they never fill the frame
const _ec = V3();
function hideOccluders(cam) {
  for (const e of G.enemies) {
    const r = e.vis && e.vis.root; if (!r) continue;
    const near = cam.position.distanceTo(e.center(_ec)) < Math.max(1.1, (e.radius || 0.5) * 1.5 + 0.5) && e.height < 6;
    if (near !== !!e._camHidden) { e._camHidden = near; r.visible = !near; }
  }
}
// short blend from the last cine pose back into gameplay
function blendFromCine(cam, dt) {
  const b = CAM.blend; if (!b) return;
  b.t += dt; const k = ease.inOut(Math.min(1, b.t / b.dur));
  cam.position.lerpVectors(b.pos, cam.position, k);
  const q = cam.quaternion.clone(); cam.quaternion.copy(b.quat).slerp(q, k);
  cam.fov = b.fov + (cam.fov - b.fov) * k; cam.updateProjectionMatrix();
  if (k >= 1) CAM.blend = null;
}
function clashCam(dt, p, e) {
  const cam = R.camera, c = G.cam;
  CAM.clashA += dt;
  const mid = V3().addVectors(p.pos, e.pos).multiplyScalar(0.5);
  const ax = V3().subVectors(e.pos, p.pos).setY(0).normalize();
  const side = V3(ax.z, 0, -ax.x);
  const k = Math.min(1, CAM.clashA / 2.5);
  const r = 4.2 - k * 1.4, a = 0.35 + k * 0.25;
  const pos = mid.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(ax, -Math.sin(a) * r * 0.5).setY(mid.y + 1.1 - k * 0.3);
  c.pos.lerp(pos, damp(8, dt)); c.look.lerp(mid.clone().setY(mid.y + 1.35), damp(10, dt));
  cam.position.copy(c.pos); cam.lookAt(c.look);
  cam.fov += (44 - k * 6 - cam.fov) * damp(6, dt); cam.updateProjectionMatrix();
  c.yaw = Math.atan2(c.pos.x - mid.x, c.pos.z - mid.z);
  applyShake(cam, dt);
}
export function fovPunch(deg) { CAM.fovKick = Math.min(CAM.fovKick, -Math.abs(deg)); }
export function snapCamera() { CAM.firstFrame = true; CAM.collDist = 99; CAM.blend = null; }
