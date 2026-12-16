// The living city: instanced civilians, cars, the train, crows and blowing petals/leaves.
// Everything is drawn with a handful of InstancedMeshes (one per body/car part), and the
// population streams around the player: agents that drift too far are respawned on the road
// graph just out of view, so the town always feels busy without simulating all of it.
// Civilians and drivers react to Hollow attacks: they scream, flee, and cars brake and are abandoned.
import * as THREE from 'three';
import { R, toonMat } from './render.js';
import { World } from './world.js';
import { districtAt, K } from './karakura.js';

const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const threats = []; // { x, z, r, t }
export const City = { civs: [], cars: [], active: false, threats };

// ------------------------------------------------------------ civilians
const OUTFITS = [['#1f2a4a', '#1f2a4a'], ['#f4f4f0', '#3a3f5a'], ['#c8483a', '#2a2a36'], ['#e8d8b0', '#4a5a7a'], ['#6a8a5a', '#3a3a40'], ['#f0c0c8', '#f4f4f0'], ['#2a2a32', '#2a2a32'], ['#4a7ac0', '#e8e4dc'], ['#e8e2d0', '#6a5a4a'], ['#8a4a6a', '#2a2a36'], ['#d8a040', '#3a4a6a'], ['#f2f2ee', '#1e2a4a']];
const SKIN = ['#f2d2bc', '#e8c4a8', '#d8b090', '#f6dcc8'], HAIR = ['#1a1a20', '#2a2026', '#3a2a20', '#6a4a30', '#1a1a20', '#8a7a70', '#c8a070'];
function partGeo(kind) {
  switch (kind) {
    case 'torso': return new THREE.CapsuleGeometry(0.21, 0.42, 3, 8).translate(0, 1.2, 0);
    case 'head': return new THREE.SphereGeometry(0.165, 10, 8).translate(0, 1.67, 0);
    case 'hair': return new THREE.SphereGeometry(0.18, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55).rotateX(-0.25).translate(0, 1.7, -0.01);
    case 'leg': return new THREE.CapsuleGeometry(0.085, 0.6, 3, 6).translate(0, -0.4, 0);
    case 'arm': return new THREE.CapsuleGeometry(0.062, 0.46, 3, 6).translate(0, -0.29, 0);
    case 'bag': return new THREE.BoxGeometry(0.28, 0.3, 0.12).translate(0, 0.95, 0);
  }
}
class Crowd {
  constructor(n) {
    this.n = n; this.list = [];
    const mat = toonMat('#ffffff', { unique: true });
    this.parts = {};
    for (const k of ['torso', 'head', 'hair', 'legL', 'legR', 'armL', 'armR', 'bag']) {
      const geo = partGeo(k.startsWith('leg') ? 'leg' : k.startsWith('arm') ? 'arm' : k);
      const im = new THREE.InstancedMesh(geo, mat, n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = true; im.frustumCulled = false; im.userData.noOutline = true;
      for (let i = 0; i < n; i++) { im.setMatrixAt(i, HIDE); im.setColorAt(i, _c.set('#ffffff')); }
      this.parts[k] = im; World.group.add(im);
    }
  }
  dress(i, a) {
    const P = this.parts; const [top, bot] = a.outfit;
    P.torso.setColorAt(i, _c.set(top)); P.armL.setColorAt(i, _c.set(a.short ? a.skin : top)); P.armR.setColorAt(i, _c.set(a.short ? a.skin : top));
    P.legL.setColorAt(i, _c.set(bot)); P.legR.setColorAt(i, _c.set(bot)); P.head.setColorAt(i, _c.set(a.skin)); P.hair.setColorAt(i, _c.set(a.hair)); P.bag.setColorAt(i, _c.set(a.bagCol));
    for (const k in P) P[k].instanceColor.needsUpdate = true;
  }
  pose(i, a, T) {
    const P = this.parts;
    if (!a.visible) { for (const k in P) P[k].setMatrixAt(i, HIDE); return; }
    _q.setFromAxisAngle(_v.set(0, 1, 0), a.yaw); _s.setScalar(a.h);
    const crouch = a.state === 'cower' ? 0.35 : 0;
    _m.compose(_v.set(a.x, a.y - crouch * a.h, a.z), _q, _s);
    const run = a.state === 'flee', spd = a.moving ? (run ? 11 : 6.5 * a.speed) : 0;
    const sw = a.moving ? Math.sin(a.ph) * (run ? 0.9 : 0.5) : 0;
    const bob = a.moving ? Math.abs(Math.sin(a.ph)) * (run ? 0.08 : 0.035) : 0;
    _m2.makeTranslation(0, bob, 0); const body = _m.clone().multiply(_m2);
    if (run) { _m2.makeRotationX(0.25); body.multiply(_m2); }
    P.torso.setMatrixAt(i, body); P.head.setMatrixAt(i, body); P.hair.setMatrixAt(i, body);
    P.bag.setMatrixAt(i, a.bag ? body.clone().multiply(_m2.makeTranslation(0.24, 0, 0)) : HIDE);
    const limb = (im, x, y, rx, rz = 0) => { _e.set(rx, 0, rz); _q.setFromEuler(_e); _m2.compose(_v.set(x, y, 0), _q, _s.set(1, 1, 1)); im.setMatrixAt(i, body.clone().multiply(_m2)); };
    limb(P.legL, -0.1, 0.86 + crouch, crouch ? -1.2 : sw); limb(P.legR, 0.1, 0.86 + crouch, crouch ? -1.2 : -sw);
    if (run && a.armsUp) { limb(P.armL, -0.27, 1.42, -2.6 + sw * 0.3, -0.2); limb(P.armR, 0.27, 1.42, -2.6 - sw * 0.3, 0.2); }
    else if (a.state === 'cower') { limb(P.armL, -0.25, 1.42, -2.2, 0.5); limb(P.armR, 0.25, 1.42, -2.2, -0.5); }
    else if (a.phone) { limb(P.armL, -0.27, 1.42, -sw * 0.8); limb(P.armR, 0.25, 1.42, -1.9, 0.5); }
    else { limb(P.armL, -0.27, 1.42, -sw * 0.8, -0.06); limb(P.armR, 0.27, 1.42, sw * 0.8, 0.06); }
  }
  commit() { for (const k in this.parts) this.parts[k].instanceMatrix.needsUpdate = true; }
}

// ------------------------------------------------------------ cars
class Traffic {
  constructor(n) {
    this.n = n;
    const lit = toonMat('#ffffff', { unique: true });
    const mk = (geo, count, mat = lit) => { const im = new THREE.InstancedMesh(geo, mat, count); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = mat === lit; im.frustumCulled = false; im.userData.noOutline = true; for (let i = 0; i < count; i++) { im.setMatrixAt(i, HIDE); im.setColorAt(i, _c.set('#ffffff')); } World.group.add(im); return im; };
    this.body = mk(new THREE.BoxGeometry(1.78, 0.72, 3.9).translate(0, 0.66, 0), n);
    this.cab = mk(new THREE.BoxGeometry(1.56, 0.6, 2.0).translate(0, 1.3, -0.2), n);
    this.wheel = mk(new THREE.CylinderGeometry(0.33, 0.33, 0.26, 10).rotateZ(Math.PI / 2), n * 4);
    const glow = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.head = mk(new THREE.PlaneGeometry(1.5, 0.2).translate(0, 0.72, 1.96), n, glow);
    this.tail = mk(new THREE.PlaneGeometry(1.5, 0.16).rotateY(Math.PI).translate(0, 0.78, -1.96), n, glow);
    this.beam = mk(new THREE.PlaneGeometry(2.6, 7).rotateX(-Math.PI / 2).translate(0, 0.06, 5.5), n, new THREE.MeshBasicMaterial({ color: '#ffe8b0', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    for (let i = 0; i < n; i++) { this.cab.setColorAt(i, _c.set('#3a4458')); this.wheel.setColorAt(i * 4, _c.set('#1a1a1e')); for (let k = 0; k < 4; k++) this.wheel.setColorAt(i * 4 + k, _c.set('#1a1a1e')); this.head.setColorAt(i, _c.set('#fff6d0')); this.tail.setColorAt(i, _c.set('#ff3a3a')); this.beam.setColorAt(i, _c.set('#ffe8b0')); }
  }
  paint(i, col, taxi) { this.body.setColorAt(i, _c.set(col)); this.cab.setColorAt(i, _c.set(taxi ? '#ffd040' : '#3a4458')); this.body.instanceColor.needsUpdate = true; this.cab.instanceColor.needsUpdate = true; }
  pose(i, c) {
    if (!c.visible) { for (const im of [this.body, this.cab, this.head, this.tail, this.beam]) im.setMatrixAt(i, HIDE); for (let k = 0; k < 4; k++) this.wheel.setMatrixAt(i * 4 + k, HIDE); return; }
    _q.setFromAxisAngle(_v.set(0, 1, 0), c.yaw); _m.compose(_v.set(c.x, c.y, c.z), _q, _s.set(1, 1, 1));
    this.body.setMatrixAt(i, _m); this.cab.setMatrixAt(i, _m); this.head.setMatrixAt(i, _m); this.beam.setMatrixAt(i, c.abandoned ? HIDE : _m);
    this.tail.setMatrixAt(i, _m);
    let k = 0; for (const [x, z] of [[-0.86, 1.25], [0.86, 1.25], [-0.86, -1.25], [0.86, -1.25]]) { _m2.makeRotationX(c.roll); _m2.setPosition(x, 0.33, z); this.wheel.setMatrixAt(i * 4 + k++, _m.clone().multiply(_m2)); }
  }
  commit() { for (const im of [this.body, this.cab, this.wheel, this.head, this.tail, this.beam]) im.instanceMatrix.needsUpdate = true; }
}
const CAR_COLS = ['#e8e8e4', '#c8323a', '#2a4a8a', '#f2f2f0', '#3a3a40', '#d8c040', '#8ab0c8', '#6a7a6a', '#b8b8c0', '#4a2a3a', '#f0f0ea'];

// ------------------------------------------------------------ nav helpers
function perp(dx, dz) { return [dz, -dx]; } // left of travel (Japan drives on the left)
function edgeDir(e, from) { const a = from === e.a ? e.a : e.b, b = from === e.a ? e.b : e.a; const L = e.len || 1; return [a, b, (b.x - a.x) / L, (b.z - a.z) / L]; }
function nearEdges(G, x, z, rMin, rMax, kindFilter) {
  const out = [];
  for (const e of G.edges) { if (kindFilter && !kindFilter(e)) continue; const mx = (e.a.x + e.b.x) / 2, mz = (e.a.z + e.b.z) / 2; const d = Math.hypot(mx - x, mz - z); if (d < rMax + e.len / 2 && d > rMin - e.len / 2) out.push(e); }
  return out;
}

// ------------------------------------------------------------ the city
let crowd = null, traffic = null, train = null, crows = null, petals = null, T = 0, focusFn = null;
export function initCity(opts = {}) {
  City.active = !!World.nav; threats.length = 0; City.civs = []; City.cars = [];
  if (!World.nav) return;
  focusFn = opts.focus || (() => World.focus || R.camera.position);
  const NC = opts.civs ?? 80, NV = opts.cars ?? 26;
  crowd = new Crowd(NC); traffic = new Traffic(NV);
  const f = focusFn();
  for (let i = 0; i < NC; i++) { const a = { i, outfit: OUTFITS[i % OUTFITS.length], skin: SKIN[i % SKIN.length], hair: HAIR[(i * 7) % HAIR.length], short: i % 5 === 0, bag: i % 3 === 0, bagCol: ['#3a2a20', '#c8483a', '#e8e4dc', '#2a3a6a'][i % 4], phone: i % 7 === 0, h: 0.86 + Math.random() * 0.2, speed: 0.85 + Math.random() * 0.4, ph: Math.random() * 6, state: 'walk', path: [], visible: false, x: 0, y: 0, z: 0, yaw: 0, moving: false, t: 0 };
    crowd.dress(i, a); spawnCiv(a, f, true); City.civs.push(a); }
  for (let i = 0; i < NV; i++) { const c = { i, col: CAR_COLS[i % CAR_COLS.length], taxi: i % 6 === 0, x: 0, y: 0, z: 0, yaw: 0, v: 0, vmax: 9 + Math.random() * 4, roll: 0, path: [], visible: false, stopT: 0 };
    traffic.paint(i, c.taxi ? '#2a2a30' : c.col, c.taxi); spawnCar(c, f, true); City.cars.push(c); }
  buildTrain(); buildCrows(); buildPetals();
  World.life.push(tickCity);
}
function spawnCiv(a, f, initial) {
  const G = World.nav;
  const edges = nearEdges(G, f.x, f.z, initial ? 0 : 55, initial ? 85 : 95);
  if (!edges.length) { a.visible = false; return; }
  for (let tries = 0; tries < 8; tries++) {
    const e = edges[Math.floor(Math.random() * edges.length)];
    const from = Math.random() < 0.5 ? e.a : e.b; const [A, B, dx, dz] = edgeDir(e, from);
    const side = e.kind === 'road' ? (Math.random() < 0.5 ? -1 : 1) * 5.2 : (Math.random() - 0.5) * 2.4;
    const [px, pz] = perp(dx, dz); const t = Math.random() * e.len;
    const x = A.x + dx * t + px * side, z = A.z + dz * t + pz * side;
    const d = Math.hypot(x - f.x, z - f.z); if (!initial && d < 50) continue;
    if (threats.some((th) => Math.hypot(th.x - x, th.z - z) < th.r + 10)) continue;
    // density by district: fewer people in quiet residential lanes
    const dist = districtAt(x, z); if (dist === 'residential' && Math.random() < 0.45) continue;
    a.x = x; a.z = z; a.y = World.heightFn ? World.heightFn(x, z) : 0; a.edge = e; a.side = side; a.from = A; a.to = B; a.state = Math.random() < 0.1 ? 'idle' : 'walk'; a.idleT = 3 + Math.random() * 8;
    a.path = [[B.x + px * side - dx * Math.abs(side), B.z + pz * side - dz * Math.abs(side)]];
    a.visible = true; a.fleeT = 0; return;
  }
  a.visible = false;
}
function nextLeg(a) {
  // arrived near node `to`: pick the next edge, then walk to its start corner (crossing if needed)
  const B = a.to; const opts = B.e.filter((e) => e !== a.edge); const e = opts.length ? opts[Math.floor(Math.random() * opts.length)] : a.edge;
  const [A2, B2, dx, dz] = edgeDir(e, B); const [px, pz] = perp(dx, dz);
  const side = e.kind === 'road' ? (Math.random() < 0.7 ? Math.sign(a.side || 1) : -Math.sign(a.side || 1)) * 5.2 : (Math.random() - 0.5) * 2.4;
  a.edge = e; a.side = side; a.from = A2; a.to = B2;
  a.path = [[A2.x + px * side + dx * Math.abs(side), A2.z + pz * side + dz * Math.abs(side)], [B2.x + px * side - dx * Math.abs(side), B2.z + pz * side - dz * Math.abs(side)]];
}
function spawnCar(c, f, initial) {
  const G = World.nav;
  const edges = nearEdges(G, f.x, f.z, initial ? 0 : 70, initial ? 120 : 130, (e) => e.kind === 'road');
  for (let tries = 0; tries < 8 && edges.length; tries++) {
    const e = edges[Math.floor(Math.random() * edges.length)]; const from = Math.random() < 0.5 ? e.a : e.b; const [A, B, dx, dz] = edgeDir(e, from); const [px, pz] = perp(dx, dz);
    const t = 8 + Math.random() * (e.len - 16); const x = A.x + dx * t + px * 2.1, z = A.z + dz * t + pz * 2.1;
    if (!initial && Math.hypot(x - f.x, z - f.z) < 60) continue;
    if (City.cars.some((o) => o !== c && o.visible && Math.hypot(o.x - x, o.z - z) < 9)) continue;
    if (threats.some((th) => Math.hypot(th.x - x, th.z - z) < th.r + 20)) continue;
    c.x = x; c.z = z; c.y = 0; c.yaw = Math.atan2(dx, dz); c.edge = e; c.to = B; c.v = c.vmax * 0.7; c.abandoned = false; c.stopT = 0;
    c.path = [[B.x + px * 2.1 - dx * 6.5, B.z + pz * 2.1 - dz * 6.5]]; c.visible = true; return;
  }
  c.visible = false;
}
function nextCarLeg(c) {
  const B = c.to; const opts = B.e.filter((e) => e !== c.edge && e.kind === 'road'); const e = opts.length ? opts[Math.floor(Math.random() * opts.length)] : c.edge;
  const [A2, B2, dx, dz] = edgeDir(e, B); const [px, pz] = perp(dx, dz);
  c.edge = e; c.to = B2;
  c.path = [[A2.x + px * 2.1 + dx * 6.5, A2.z + pz * 2.1 + dz * 6.5], [B2.x + px * 2.1 - dx * 6.5, B2.z + pz * 2.1 - dz * 6.5]];
}

// ------------------------------------------------------------ public API
// make civilians flee and cars stop around a danger point (Hollow attack, garganta, big fights)
export function panic(x, z, r = 50, secs = 25) {
  threats.push({ x, z, r, t: secs });
  for (const a of City.civs) if (a.visible && Math.hypot(a.x - x, a.z - z) < r) { a.state = 'flee'; a.fleeT = 6 + Math.random() * 6; a.fx = x; a.fz = z; a.armsUp = Math.random() < 0.5; a.scream = Math.random() < 0.3; }
  for (const c of City.cars) if (c.visible && Math.hypot(c.x - x, c.z - z) < r * 1.2) { c.abandoned = true; c.stopT = secs; }
}
export function calm() { threats.length = 0; }
export function civiliansNear(x, z, r) { return City.civs.filter((a) => a.visible && Math.hypot(a.x - x, a.z - z) < r); }

// ------------------------------------------------------------ per-frame
function tickCity(dt) {
  T += dt; const f = focusFn(); const G = World.nav; if (!G) return;
  for (let i = threats.length - 1; i >= 0; i--) { threats[i].t -= dt; if (threats[i].t <= 0) threats.splice(i, 1); }
  const enemies = (window.__G && window.__G.enemies) || [];
  // civilians
  for (const a of City.civs) {
    if (!a.visible || Math.hypot(a.x - f.x, a.z - f.z) > 110) { spawnCiv(a, f, false); crowd.pose(a.i, a, T); continue; }
    a.moving = false;
    // anyone near live Hollows panics even without an explicit event
    if (a.state !== 'flee' && a.state !== 'cower') for (const e of enemies) if (!e.dead && Math.hypot(e.pos.x - a.x, e.pos.z - a.z) < 16) { a.state = 'flee'; a.fleeT = 8; a.fx = e.pos.x; a.fz = e.pos.z; a.armsUp = Math.random() < 0.6; break; }
    if (a.state === 'flee') {
      let dx = a.x - a.fx, dz = a.z - a.fz; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      const sp = 5.2 * a.speed; const nx = a.x + dx * sp * dt, nz = a.z + dz * sp * dt;
      const p = { x: nx, y: a.y, z: nz }; const v = _v.set(nx, a.y, nz); pushOut(v, 0.3);
      if (Math.hypot(v.x - nx, v.z - nz) > 0.01) { // blocked: slide sideways
        a.fx += (Math.random() - 0.5) * 6; a.fz += (Math.random() - 0.5) * 6; }
      a.x = v.x; a.z = v.z; a.yaw = Math.atan2(dx, dz); a.moving = true; a.ph += dt * 11;
      a.fleeT -= dt; if (a.fleeT <= 0) { a.state = Math.random() < 0.4 ? 'cower' : 'walk'; a.cowerT = 6 + Math.random() * 6; if (a.state === 'walk') { a.path = []; } }
    } else if (a.state === 'cower') { a.cowerT -= dt; if (a.cowerT <= 0) { a.state = 'walk'; a.path = []; } }
    else if (a.state === 'idle') { a.idleT -= dt; if (a.idleT <= 0) a.state = 'walk'; a.yaw += Math.sin(T * 0.5 + a.i) * dt * 0.3; }
    else {
      if (!a.path.length) { // re-join the nav graph after fleeing: walk to the nearest node
        let best = null, bd = 1e9; for (const n of G.nodes) { const d = Math.hypot(n.x - a.x, n.z - a.z); if (d < bd) { bd = d; best = n; } }
        a.to = best; a.edge = null; a.side = 5.2; a.path = [[best.x + 5.2, best.z + 5.2]];
      }
      const [tx, tz] = a.path[0]; const dx = tx - a.x, dz = tz - a.z, L = Math.hypot(dx, dz);
      // step aside for the player
      const pd = Math.hypot(f.x - a.x, f.z - a.z);
      if (L < 0.4) { a.path.shift(); if (!a.path.length) nextLeg(a); }
      else { const sp = 1.25 * a.speed * (pd < 1.2 ? 0.3 : 1); a.x += dx / L * sp * dt; a.z += dz / L * sp * dt; const ty = Math.atan2(dx, dz); a.yaw += Math.atan2(Math.sin(ty - a.yaw), Math.cos(ty - a.yaw)) * Math.min(1, dt * 8); a.moving = true; a.ph += dt * 6.5 * a.speed; }
      if (pd < 0.9) { a.x += (a.x - f.x) / (pd || 1) * dt * 2; a.z += (a.z - f.z) / (pd || 1) * dt * 2; }
    }
    a.y = World.heightFn ? World.heightFn(a.x, a.z) : 0;
    if (a.y < -0.5 && Math.abs(a.x) < 7 && Math.abs(a.z - K.RIVER_Z) < 22) a.y = 0; // on the bridge deck
    crowd.pose(a.i, a, T);
  }
  crowd.commit();
  // cars
  for (const c of City.cars) {
    if (!c.visible || Math.hypot(c.x - f.x, c.z - f.z) > 150) { spawnCar(c, f, false); traffic.pose(c.i, c); continue; }
    if (c.abandoned) { c.stopT -= dt; c.v = Math.max(0, c.v - dt * 14); if (c.stopT <= 0 && !threats.some((th) => Math.hypot(th.x - c.x, th.z - c.z) < th.r)) c.abandoned = false; }
    const [tx, tz] = c.path[0] || [c.x, c.z]; const dx = tx - c.x, dz = tz - c.z, L = Math.hypot(dx, dz);
    if (L < 1.2) { c.path.shift(); if (!c.path.length) nextCarLeg(c); }
    // brake for anything ahead (player, people, cars, hollows)
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let block = false;
    const ahead = (x, z, r = 1.6) => { const ox = x - c.x, oz = z - c.z; const al = ox * fx + oz * fz, lat = Math.abs(ox * fz - oz * fx); return al > 0 && al < 9 && lat < r; };
    if (ahead(f.x, f.z)) block = true;
    if (!block) for (const o of City.cars) if (o !== c && o.visible && ahead(o.x, o.z, 1.4)) { block = true; break; }
    if (!block) for (const e of enemies) if (!e.dead && ahead(e.pos.x, e.pos.z, 2.5)) { block = true; break; }
    if (!block) for (const a of City.civs) if (a.visible && a.state !== 'walk' && ahead(a.x, a.z, 1.4)) { block = true; break; }
    const turn = c.path.length === 1 && L < 14 ? 0.55 : 1;
    const want = c.abandoned || block ? 0 : c.vmax * turn;
    c.v += (want - c.v) * Math.min(1, dt * (want < c.v ? 4 : 1.2));
    if (L > 0.01) { const ty = Math.atan2(dx, dz); c.yaw += Math.atan2(Math.sin(ty - c.yaw), Math.cos(ty - c.yaw)) * Math.min(1, dt * 3.2 * Math.max(0.3, c.v / 6)); }
    c.x += Math.sin(c.yaw) * c.v * dt; c.z += Math.cos(c.yaw) * c.v * dt; c.roll += c.v * dt / 0.33;
    traffic.pose(c.i, c);
  }
  traffic.commit();
  tickTrain(dt); tickCrows(dt, f); tickPetals(dt, f);
}
function pushOut(v, r) { // keep fleeing civilians out of buildings
  const a = World.grid; if (!a) return;
  for (const c of collidersAt(v.x, v.z)) { if (c.h < 1.2) continue; const cx = Math.max(c.minX, Math.min(v.x, c.maxX)), cz = Math.max(c.minZ, Math.min(v.z, c.maxZ)); const dx = v.x - cx, dz = v.z - cz, d = Math.hypot(dx, dz); if (d < r) { if (d === 0) { v.x += r; } else { v.x = cx + dx / d * r; v.z = cz + dz / d * r; } } }
}
function collidersAt(x, z) { return World.grid.get((Math.floor(x / 16) + 2048) + (Math.floor(z / 16) + 2048) * 4096) || []; }

// ------------------------------------------------------------ train on the viaduct
function buildTrain() {
  const g = new THREE.Group(); const n = 6;
  const bodyM = toonMat('#e8ecf0'), stripe = toonMat('#2a8a5a'), stripe2 = toonMat('#e8a43a'), dark = toonMat('#3a4050');
  const win = new THREE.MeshBasicMaterial({ color: '#ffe6b0' });
  for (let k = 0; k < n; k++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.1, 18.6), bodyM); c.position.set(0, 1.75, k * 19.2); g.add(c);
    const s = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.36, 18.64), stripe); s.position.set(0, 1.2, k * 19.2); g.add(s);
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.12, 18.64), stripe2); s2.position.set(0, 1.45, k * 19.2); g.add(s2);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 18), dark); roof.position.set(0, 3.4, k * 19.2); g.add(roof);
    for (const sx of [-1.48, 1.48]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.0), win); w.position.set(sx, 2.35, k * 19.2); w.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(w); }
  }
  const nose = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ color: '#fff8d8' })); nose.position.set(0, 2.2, -9.32); nose.rotation.y = Math.PI; g.add(nose);
  g.traverse((o) => { o.userData.noOutline = true; if (o.isMesh) o.castShadow = true; });
  g.position.set(K.RAIL_X - 1.6, 9.9, 340); World.group.add(g);
  train = { g, z: 340, v: 0, state: 'run', t: 6, dir: -1, len: n * 19.2 };
}
function tickTrain(dt) {
  if (!train) return; const st = K.STATION_Z - 2 - train.len / 2 + 9; // head stops at the platform
  if (train.state === 'wait') { train.t -= dt; if (train.t <= 0) train.state = 'go'; return; }
  if (train.state === 'run' && train.z > st && train.z - st < 80) { train.v = Math.max(3, Math.min(30, (train.z - st) * 0.7)); if (train.z - st < 0.5) { train.state = 'stop'; } }
  else if (train.state === 'stop') { train.state = 'wait'; train.t = 9; train.v = 0; return; }
  else train.v = Math.min(30, train.v + dt * 6);
  train.z -= train.v * dt; train.g.position.z = train.z;
  if (train.z < -360 - train.len) { train.z = 360; train.state = 'run'; train.v = 30; }
  if (train.state === 'go' && train.z < st - 10) train.state = 'out';
}

// ------------------------------------------------------------ crows
function buildCrows() {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.9, 0.15, 0, 0, 0, 0.3, 0, 0, -0.35, 0.9, 0.15, 0, 0, 0, -0.35, 0, 0, 0.3, 0, 0.05, 0.4, 0.1, -0.05, -0.2, -0.1, -0.05, -0.2], 3)); geo.computeVertexNormals();
  const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#1a141c', side: THREE.DoubleSide }), 24); im.frustumCulled = false; im.userData.noOutline = true; World.group.add(im);
  const list = []; for (let i = 0; i < 24; i++) list.push({ a: Math.random() * 6.28, rad: 18 + Math.random() * 30, y: 24 + Math.random() * 16, sp: 0.15 + Math.random() * 0.12, ph: Math.random() * 6, cx: (Math.random() - 0.5) * 80, cz: (Math.random() - 0.5) * 80, perch: i >= 14, px: 0, pz: 0, fly: 0 });
  crows = { im, list };
}
function tickCrows(dt, f) {
  if (!crows) return;
  crows.list.forEach((k, i) => {
    let x, y, z, flap = 1, yaw;
    if (k.perch && k.fly <= 0) {
      if (!k.pole || Math.hypot(k.px - f.x, k.pz - f.z) > 70) { // sit on a wire near the player
        const zr = K.ROADS_S[Math.floor(Math.random() * K.ROADS_S.length)]; k.px = f.x + (Math.random() - 0.5) * 80; k.pz = zr + 6.6 + (Math.random() - 0.5) * 1.6; k.pole = true; }
      x = k.px; y = 7.75; z = k.pz; flap = 0.15; yaw = k.ph;
      if (Math.hypot(x - f.x, z - f.z) < 9) { k.fly = 6; k.vx = (x - f.x); k.vz = (z - f.z); k.fy = y; }
    } else if (k.fly > 0) {
      k.fly -= dt; const L = Math.hypot(k.vx, k.vz) || 1; k.px += k.vx / L * dt * 9; k.pz += k.vz / L * dt * 9; k.fy += dt * 4; x = k.px; y = k.fy; z = k.pz; yaw = Math.atan2(k.vx, k.vz); flap = 1;
      if (k.fly <= 0) k.pole = false;
    } else { k.a += k.sp * dt; x = f.x * 0.2 + k.cx + Math.cos(k.a) * k.rad; y = k.y + Math.sin(T * 0.7 + k.ph) * 1.5; z = f.z * 0.2 + k.cz + Math.sin(k.a) * k.rad; yaw = -k.a; }
    _q.setFromAxisAngle(_v.set(0, 1, 0), yaw); _s.set(1.3, 1.3 * (flap < 1 ? 0.4 : 0.35 + Math.abs(Math.sin(T * 8 + k.ph))), 1.3);
    _m.compose(_v.set(x, y, z), _q, _s); crows.im.setMatrixAt(i, _m);
  });
  crows.im.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------ petals + blowing leaves
function buildPetals() {
  const N = 220, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3), c = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { p.set([(Math.random() - 0.5) * 60, Math.random() * 16, (Math.random() - 0.5) * 60], i * 3); _c.set(i % 5 === 0 ? '#c89a5a' : i % 7 === 0 ? '#8aa85a' : '#ffc4d6'); c.set([_c.r, _c.g, _c.b], i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.17, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false })); pts.userData.noOutline = true; pts.frustumCulled = false; World.group.add(pts);
  petals = { pts, g, N, gust: 0 };
}
function tickPetals(dt, f) {
  if (!petals) return; const { g, N } = petals; petals.gust = Math.max(0, Math.sin(T * 0.23) * 1.6 + Math.sin(T * 0.71) * 0.6);
  petals.pts.position.set(f.x, 0, f.z);
  const a = g.attributes.position;
  for (let i = 0; i < N; i++) {
    const leaf = i % 5 === 0;
    let x = a.getX(i) + (1.2 + petals.gust * 3) * dt + Math.sin(T * 1.3 + i) * dt * 0.8, y = a.getY(i) - dt * (leaf ? 1.6 : 0.7 + (i % 4) * 0.12) + (leaf ? Math.sin(T * 3 + i) * dt * petals.gust : 0), z = a.getZ(i) + Math.cos(T * 0.9 + i) * dt * 0.6;
    if (y < 0.05) { if (leaf && petals.gust > 0.6) y = 0.05 + Math.random() * 0.4; else { y += 16; } }
    if (x > 30) x -= 60; if (z > 30) z -= 60; if (z < -30) z += 60;
    a.setXYZ(i, x, y, z);
  }
  a.needsUpdate = true;
}
