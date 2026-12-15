// Enemies: Hollow grunts, ranged Adjuchas, Arrancar (built with the same customisable
// character kit), Menos Grande, and the Togabito boss of the Hell Convergence.
// AI uses an attack token system so only a couple of enemies commit at once (DMC style).
import * as THREE from 'three';
import { R, toonMat, addOutlines, impactFrame, shake } from './render.js';
import { buildCharacter, applyPose, POSES, lerpPose, sampleTrack, defaultCustom, setFace } from './character.js';
import { G, emit, damageEnemy } from './game.js';
import { Actor } from './actor.js';
import { yawTo, angleDiff } from './combat.js';
import { collide, groundAt } from './world.js';
import { spawnProjectile } from './abilities.js';
import { ring, beam, burst, hitSpark, pillar, dome, chains, crater } from './vfx.js';
import { sfxPlay } from './audio.js';

const GRAV = 30;
let tokens = 0;
const MAX_TOKENS = 2;

// ---------------- procedural Hollow body ----------------
function hollowBody(o) {
  const root = new THREE.Group();
  const body = toonMat(o.body || '#16141c', { unique: true, rim: true });
  const bone = toonMat(o.bone || '#efe9dc', { unique: true });
  const red = toonMat(o.eye || '#ff2a3a', { emissive: o.eye || '#ff2a3a', emissiveIntensity: 2, unique: true });
  const s = o.scale || 1;
  const J = {};
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), body); torso.scale.set(1, 0.8, 1.25); torso.position.y = 1.2; root.add(torso); J.torso = torso;
  // hollow hole
  const hole = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 6, 16), toonMat('#000000')); hole.position.set(0, 0.05, 0.66); torso.add(hole);
  const head = new THREE.Group(); head.position.set(0, 0.35, 0.85); torso.add(head); J.head = head;
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), bone); mask.rotation.x = Math.PI / 2.2; mask.scale.set(1, 1.2, 0.9); head.add(mask);
  for (const x of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), red); eye.position.set(0.15 * x, 0.08, 0.35); head.add(eye);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5, 6), bone); horn.position.set(0.25 * x, 0.25, 0); horn.rotation.z = -0.6 * x; head.add(horn);
  }
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.35), bone); jaw.position.set(0, -0.22, 0.2); head.add(jaw); J.jaw = jaw;
  for (let i = -2; i <= 2; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 4), bone); t.position.set(i * 0.08, -0.14, 0.36); t.rotation.x = Math.PI; head.add(t); }
  const legs = [];
  for (const [x, z] of [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]]) {
    const leg = new THREE.Group(); leg.position.set(x, 1.0, z); root.add(leg);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.8, 6), body); up.position.y = -0.4; leg.add(up);
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 4), bone); claw.position.set(0, -0.85, 0.1); claw.rotation.x = Math.PI * 0.6; leg.add(claw);
    legs.push(leg);
  }
  J.legs = legs;
  if (o.arms) {
    J.arms = [];
    for (const x of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(0.75 * x, 1.45, 0.4); root.add(arm);
      const a = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 1.1, 6), body); a.position.y = -0.5; arm.add(a);
      for (let k = -1; k <= 1; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.4, 4), bone); c.position.set(k * 0.07, -1.15, 0.05); c.rotation.x = Math.PI; arm.add(c); }
      J.arms.push(arm);
    }
  }
  if (o.tail) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.6, 6), body); t.position.set(0, 1.3, -1.2); t.rotation.x = -1.9; root.add(t); J.tail = t; }
  root.scale.setScalar(s);
  addOutlines(root, 0.03);
  root.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return { root, J, mats: { body, bone, red } };
}

function menosBody() {
  const root = new THREE.Group();
  const cloak = toonMat('#0d0c12', { unique: true, rim: true });
  const bone = toonMat('#f1ece0', { unique: true });
  const c = new THREE.Mesh(new THREE.ConeGeometry(2.6, 14, 14, 1, true), cloak); c.position.y = 7; root.add(c);
  const head = new THREE.Group(); head.position.y = 14; root.add(head);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 10), cloak); head.add(hood);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 8), bone); nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.1, 1.9); head.add(nose);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(1.25, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), bone); mask.rotation.x = Math.PI / 2; mask.position.z = 0.6; head.add(mask);
  for (const x of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), toonMat('#000')); e.position.set(0.5 * x, 0.35, 1.5); head.add(e); }
  for (let i = 0; i < 9; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.2, 4), bone); const a = (i / 9) * Math.PI * 2; sp.position.set(Math.cos(a) * 2.4, 1.0, Math.sin(a) * 2.4); sp.rotation.x = Math.PI; root.add(sp); }
  addOutlines(root, 0.06);
  return { root, J: { head }, mats: { cloak, bone } };
}

function togabitoBody() {
  const root = new THREE.Group();
  const dark = toonMat('#1a0c0c', { unique: true, rim: true });
  const iron = toonMat('#3a3236', { unique: true });
  const ember = toonMat('#ff4a1a', { emissive: '#ff4a1a', emissiveIntensity: 2.2, unique: true });
  const skull = toonMat('#d9cdb8', { unique: true });
  const J = {};
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.8, 2.4, 8), dark); torso.position.y = 3.2; root.add(torso); J.torso = torso;
  const ribs = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.08, 4, 12), ember); ribs.position.set(0, 0.2, 0.75); torso.add(ribs);
  const head = new THREE.Group(); head.position.y = 1.7; torso.add(head); J.head = head;
  const sk = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), skull); sk.scale.set(1, 1.15, 1); head.add(sk);
  for (const x of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), ember); e.position.set(0.22 * x, 0.1, 0.52); head.add(e);
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.4, 6), iron); h.position.set(0.45 * x, 0.7, -0.1); h.rotation.z = -0.7 * x; head.add(h);
  }
  // Kushanāda-style shackled spine chains
  for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 4, 8), iron); l.position.set(0, 1.2 - i * 0.35, -0.9); l.rotation.y = i % 2 ? Math.PI / 2 : 0; torso.add(l); }
  J.arms = [];
  for (const x of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(1.3 * x, 4.0, 0); root.add(arm);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.25, 2.2, 6), dark); a.position.y = -1.1; arm.add(a);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.4, 8), iron); cuff.position.y = -1.9; arm.add(cuff);
    if (x > 0) { const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.6, 0.6), iron); blade.position.set(0, -3.6, 0.3); arm.add(blade); const edge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.6, 0.1), ember); edge.position.set(0, -3.6, 0.62); arm.add(edge); J.blade = blade; }
    J.arms.push(arm);
  }
  for (const x of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 2.2, 6), dark); l.position.set(0.55 * x, 1.1, 0); root.add(l); }
  addOutlines(root, 0.04);
  root.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return { root, J, mats: { dark, ember } };
}

// ---------------- Enemy class ----------------
const TYPES = {
  grunt: { hp: 260, def: 20, speed: 5.2, radius: 0.9, height: 1.8, xp: 25, dmg: 55, reach: 2.3, color: '#16141c', poise: 0 },
  adjuchas: { hp: 420, def: 30, speed: 6.5, radius: 0.8, height: 2.0, xp: 45, dmg: 50, reach: 2.4, ranged: true, color: '#2a1a2a', poise: 0 },
  arrancar: { hp: 800, def: 45, speed: 8, radius: 0.45, height: 1.8, xp: 120, dmg: 80, reach: 2.4, humanoid: true, poise: 60, clash: true },
  menos: { hp: 3200, def: 60, speed: 2.2, radius: 2.6, height: 15, xp: 300, dmg: 120, reach: 4, ranged: true, mass: 10, poise: 200, immovable: true },
  togabito: { hp: 9000, def: 55, speed: 6.5, radius: 1.3, height: 5, xp: 1500, dmg: 140, reach: 5.5, mass: 8, poise: 260, boss: true, clash: true },
};

export class Enemy extends Actor {
  constructor(type, pos, o = {}) {
    const T = { ...TYPES[type], ...o };
    super({ team: 'enemy', radius: T.radius, height: T.height, hp: T.hp, maxHp: T.hp, def: T.def, mass: T.mass || 1, maxPoise: T.poise, poise: T.poise, immovable: !!T.immovable });
    this.type = type; this.T = T; this.pos.copy(pos); this.name = o.name || { grunt: 'Hollow', adjuchas: 'Adjuchas', arrancar: 'Arrancar', menos: 'Gillian (Menos Grande)', togabito: 'Togabito' }[type];
    this.state = 'idle'; this.t = 0; this.cd = 1 + Math.random() * 1.5; this.hasToken = false; this.atk = null; this.flash = 0; this.phase = 1; this.canClash = !!T.clash; this.clashWeight = 1; this.strafeDir = Math.random() < 0.5 ? -1 : 1; this.color = T.color;
    if (type === 'menos') this.vis = menosBody();
    else if (type === 'togabito') this.vis = togabitoBody();
    else if (T.humanoid) {
      const c = o.custom || randomArrancar();
      this.char = buildCharacter(c); this.vis = { root: this.char.root, J: this.char.joints, mats: this.char.mats };
    } else this.vis = hollowBody({ scale: type === 'adjuchas' ? 1.15 : 1, arms: type === 'adjuchas' || Math.random() < 0.5, tail: type === 'adjuchas', body: T.color, eye: type === 'adjuchas' ? '#ffcc33' : '#ff2a3a' });
    R.scene.add(this.vis.root);
    this.animT = Math.random() * 10;
    this.spawnFx();
  }
  spawnFx() {
    // tear in the sky (Garganta) for hollows
    ring(this.pos.clone().setY(0.1), this.type === 'togabito' ? '#ff4a1a' : '#000000', this.radius * 3, 0.6);
    burst(this.pos.clone().setY(1), '#0b0a10', 16, 5, 0.6, 0.2);
  }
  center(out = new THREE.Vector3()) { return out.copy(this.pos).setY(this.pos.y + this.height * (this.type === 'menos' ? 0.85 : 0.55)); }
  // -------- AI --------
  update(dt) {
    const p = G.player; this.t += dt; this.animT += dt;
    for (const [k, v] of Object.entries(this.status)) { this.status[k] = v - dt; if (this.status[k] <= 0) delete this.status[k]; }
    if (this.status.burn && Math.floor(this.t * 2) !== Math.floor((this.t - dt) * 2)) damageEnemy(this, this.maxHp * 0.012, { stun: 0, color: '#ff6a2a' });
    if (this.status.poison && Math.floor(this.t * 2) !== Math.floor((this.t - dt) * 2)) damageEnemy(this, this.maxHp * 0.01, { stun: 0, color: '#9aff5a' });
    if (this.dead) return;
    const frozen = this.status.freeze || this.status.bind || this.status.stun;
    const slow = this.status.slow ? 0.5 : 1;
    if (this.hitstun > 0) {
      this.hitstun -= 1; this.releaseToken(); this.atk = null; this.attacking = false; this.attackActive = false;
      if (this.staggered && this.hitstun <= 0) this.staggered = false;
      this.physics(dt, this.launched && !this.onGround ? 0.55 : 1);
      this.poseHurt();
      return;
    }
    if (this.launched && this.onGround) { this.launched = false; this.juggle = 0; this.hitstun = 20; this.vel.set(0, 0, 0); }
    if (!this.onGround) { this.physics(dt, 1); this.poseIdle(dt); return; }
    if (frozen) { this.vel.set(0, 0, 0); this.physics(dt, 1); return; }
    if (!p || p.dead) { this.poseIdle(dt); return; }
    const dist = this.pos.distanceTo(p.pos);
    const toP = yawTo(this.pos, p.pos);
    if (this.atk) { this.tickAttack(dt * slow, p); this.physics(dt, 1); return; }
    if (this.status.blind) { this.yaw += dt; this.poseIdle(dt); this.physics(dt, 1); return; }
    this.yaw += angleDiff(toP, this.yaw) * Math.min(1, dt * 6);
    this.cd -= dt * slow;
    const T = this.T;
    // boss logic
    if (T.boss) return this.bossBrain(dt, p, dist, toP);
    const wantRange = T.ranged ? 12 : T.reach * 0.85;
    let mv = 0, strafe = 0;
    if (!this.hasToken) {
      // circle the player at a distance and wait for a token
      if (dist > wantRange + 4) mv = 1; else if (dist < wantRange + 1.5 && !T.ranged) mv = -0.5; else strafe = this.strafeDir * 0.6;
      if (this.cd <= 0 && tokens < MAX_TOKENS + (this.type === 'menos' ? 1 : 0)) { this.hasToken = true; tokens++; }
    } else {
      if (T.ranged && dist < 22 && this.cd <= 0) this.beginAttack(this.type === 'menos' ? 'cero' : Math.random() < 0.6 ? 'bala' : 'claw');
      else if (dist > T.reach) mv = 1;
      else if (this.cd <= 0) this.beginAttack(T.humanoid ? (Math.random() < 0.3 ? 'cero' : Math.random() < 0.5 ? 'combo' : 'lunge') : Math.random() < 0.35 ? 'pounce' : 'claw');
    }
    if (Math.random() < 0.005) this.strafeDir *= -1;
    const sp = T.speed * slow;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    this.vel.x += ((fx * mv + fz * strafe) * sp - this.vel.x) * Math.min(1, dt * 8);
    this.vel.z += ((fz * mv - fx * strafe) * sp - this.vel.z) * Math.min(1, dt * 8);
    if (T.humanoid && dist > 18 && Math.random() < 0.01) this.sonido(p);
    this.physics(dt, 1);
    this.poseMove(dt, Math.hypot(this.vel.x, this.vel.z));
  }
  releaseToken() { if (this.hasToken) { this.hasToken = false; tokens = Math.max(0, tokens - 1); } }
  sonido(p) {
    const a = Math.random() * Math.PI * 2; const tgt = p.pos.clone().add(new THREE.Vector3(Math.cos(a) * 4, 0, Math.sin(a) * 4));
    burst(this.center(), '#ffffff', 6, 3, 0.3, 0.08); this.pos.copy(tgt); sfxPlay('sonido');
  }
  beginAttack(kind) {
    const T = this.T;
    const A = {
      claw: { wind: 0.55, active: 0.12, rec: 0.5, dmg: T.dmg, reach: T.reach, arc: 110, lunge: 3 },
      pounce: { wind: 0.7, active: 0.25, rec: 0.7, dmg: T.dmg * 1.3, reach: T.reach + 1, arc: 90, lunge: 13, heavy: true },
      bala: { wind: 0.5, active: 0.05, rec: 0.5, ranged: 'bala' },
      cero: { wind: this.type === 'menos' ? 1.8 : 1.0, active: 0.6, rec: 0.8, ranged: 'cero' },
      combo: { wind: 0.4, active: 0.1, rec: 0.25, dmg: T.dmg * 0.8, reach: T.reach, arc: 120, lunge: 4, chain: 2 },
      lunge: { wind: 0.5, active: 0.15, rec: 0.6, dmg: T.dmg * 1.2, reach: T.reach + 1.5, arc: 60, lunge: 16, heavy: true },
      // boss
      cleave: { wind: 0.9, active: 0.2, rec: 0.8, dmg: T.dmg * 1.4, reach: T.reach + 1, arc: 180, lunge: 3, heavy: true },
      slam: { wind: 1.1, active: 0.1, rec: 1.1, dmg: T.dmg * 1.2, reach: 9, arc: 360, heavy: true, launch: true, slam: true, unblockable: false },
      chains: { wind: 0.8, active: 0.1, rec: 0.6, ranged: 'chains' },
      hellfire: { wind: 1.4, active: 1.5, rec: 1.2, ranged: 'hellfire' },
    }[kind];
    this.atk = { kind, ...A, t: 0, hit: false, phase: 'wind' };
    this.attacking = true; this.attackActive = false;
    // telegraph: red glint (unblockable = red flash on screen in HUD)
    if (A.heavy) { hitSpark(this.center().add(new THREE.Vector3(Math.sin(this.yaw) * 0.6, 0.6, Math.cos(this.yaw) * 0.6)), '#ff3344', 0.7); }
    if (A.ranged === 'cero') { this.ceroFx = ring(this.center().add(new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw))), this.type === 'menos' ? '#ff2a5a' : '#ff3355', 0.8, A.wind, false, 0.3); sfxPlay('charge'); }
    if (kind === 'slam') emit('telegraph', { text: 'Jump!', color: '#ff3344' });
  }
  tickAttack(dt, p) {
    const a = this.atk; a.t += dt;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    if (a.phase === 'wind') {
      this.vel.multiplyScalar(0.8);
      if (!a.ranged || a.ranged === 'bala') this.yaw += angleDiff(yawTo(this.pos, p.pos), this.yaw) * Math.min(1, dt * 5);
      this.poseWind(a.t / a.wind, a);
      if (a.t >= a.wind) { a.phase = 'active'; a.t = 0; this.attackActive = true; this.fire(a, p); if (a.lunge) { this.vel.x = fx * a.lunge; this.vel.z = fz * a.lunge; } sfxPlay(a.heavy ? 'swingHeavy' : 'swing'); }
    } else if (a.phase === 'active') {
      this.poseStrike(a);
      if (!a.ranged && !a.hit) {
        const d = this.pos.distanceTo(p.pos) - p.radius;
        const ang = Math.abs(angleDiff(yawTo(this.pos, p.pos), this.yaw)) * 180 / Math.PI;
        const dy = Math.abs(p.pos.y - this.pos.y);
        if (d < a.reach && (a.arc >= 360 || ang < a.arc / 2) && (dy < (a.slam ? 1.2 : 2.5) + this.height * 0.3)) { a.hit = true; p.receiveHit(this, a.dmg, { heavy: a.heavy, launch: a.launch, unblockable: a.unblockable }); }
      }
      if (a.slam && a.t < dt * 1.5) { shake(0.7); impactFrame(3); ring(this.pos.clone().setY(0.1), '#ff4a1a', 9, 0.5); crater(this.pos.clone(), 4); sfxPlay('explode'); }
      if (a.t >= a.active) { a.phase = 'rec'; a.t = 0; this.attackActive = false; this.vel.multiplyScalar(0.2); }
    } else {
      this.poseIdle(dt);
      if (a.t >= a.rec) {
        if (a.chain && a.chain > 0) { const c = a.chain - 1; this.beginAttack('combo'); this.atk.chain = c; this.atk.wind = 0.25; return; }
        this.atk = null; this.attacking = false; this.cd = (this.T.boss ? 0.6 : 1.4) + Math.random() * (this.T.boss ? 0.8 : 1.8) / (this.phase || 1); this.releaseToken();
      }
    }
  }
  fire(a, p) {
    const c = this.center(); const dir = p.center(new THREE.Vector3()).sub(c).normalize();
    if (a.ranged === 'bala') { spawnProjectile({ owner: this, pos: c.clone().addScaledVector(dir, 1), dir, speed: 30, range: 40, radius: 0.6, dmg: this.T.dmg * 0.6, color: '#ff3355', color2: '#ffffff', shape: 'orb', size: 0.5, enemy: true }); sfxPlay('fire'); }
    if (a.ranged === 'cero') {
      const len = this.type === 'menos' ? 45 : 30, rad = this.type === 'menos' ? 2.2 : 1;
      const origin = this.type === 'menos' ? this.center().add(new THREE.Vector3(Math.sin(this.yaw) * 3, 0, Math.cos(this.yaw) * 3)) : c;
      const d2 = p.center(new THREE.Vector3()).sub(origin).normalize();
      beam(origin, d2, '#ff2a5a', '#ffffff', len, rad, a.active); sfxPlay('cero'); shake(0.3);
      // line test
      const toP = p.center(new THREE.Vector3()).sub(origin); const along = toP.dot(d2);
      if (along > 0 && along < len && toP.clone().addScaledVector(d2, -along).length() < rad + p.radius) p.receiveHit(this, this.T.dmg * 1.3, { heavy: true });
    }
    if (a.ranged === 'chains') {
      for (let i = -1; i <= 1; i++) { const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.25); spawnProjectile({ owner: this, pos: c.clone(), dir: d, speed: 28, range: 30, radius: 0.8, dmg: this.T.dmg * 0.5, color: '#6a5a60', color2: '#ff4a1a', shape: 'chains', size: 1.6, enemy: true, status: 'bind' }); }
      sfxPlay('clang');
    }
    if (a.ranged === 'hellfire') {
      for (let i = 0; i < 6; i++) {
        const tp = p.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 10, 0, (Math.random() - 0.5) * 10));
        setTimeout(() => { if (this.dead) return; pillar(tp, '#ff4a1a', 1.6, 14, 0.6); sfxPlay('explode', 0.5); if (G.player && G.player.pos.distanceTo(tp) < 2.2) G.player.receiveHit(this, this.T.dmg * 0.6, { heavy: true, launch: true, status: 'burn' }); }, 200 + i * 220);
        ring(tp.clone().setY(0.1), '#ff4a1a', 1.8, 0.2 + i * 0.22);
      }
    }
  }
  bossBrain(dt, p, dist, toP) {
    const hpF = this.hp / this.maxHp;
    if (this.phase === 1 && hpF < 0.66) { this.phase = 2; emit('bossPhase', { boss: this, phase: 2, text: 'The chains of Hell tighten' }); this.T.speed *= 1.2; this.poise = this.maxPoise; }
    if (this.phase === 2 && hpF < 0.33) { this.phase = 3; emit('bossPhase', { boss: this, phase: 3, text: 'Togabito: Hell Unbound' }); this.T.speed *= 1.15; this.vis.mats.ember.emissiveIntensity = 4; this.canClash = true; }
    const sp = this.T.speed;
    if (this.cd <= 0) {
      const r = Math.random();
      if (dist < 6) this.beginAttack(r < 0.45 ? 'cleave' : r < 0.75 || this.phase < 2 ? 'slam' : 'hellfire');
      else if (dist < 18) this.beginAttack(r < 0.4 ? 'chains' : this.phase >= 2 && r < 0.7 ? 'hellfire' : 'cleave');
      else { this.beginAttack('chains'); }
      if (this.atk && this.atk.kind === 'cleave' && dist > 6) { this.atk.lunge = Math.min(22, dist * 1.4); }
      this.physics(dt, 1);
      return;
    }
    const mv = dist > 5 ? 1 : 0;
    this.vel.x += (Math.sin(this.yaw) * mv * sp - this.vel.x) * Math.min(1, dt * 5);
    this.vel.z += (Math.cos(this.yaw) * mv * sp - this.vel.z) * Math.min(1, dt * 5);
    this.physics(dt, 1); this.poseMove(dt, Math.hypot(this.vel.x, this.vel.z));
  }
  physics(dt, g) {
    if (!this.onGround) this.vel.y -= GRAV * g * dt;
    this.pos.addScaledVector(this.vel, dt);
    const gy = groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (this.pos.y <= gy) {
      if (!this.onGround && this.vel.y < -15) { burst(this.pos.clone(), '#bbbbbb', 8, 4, 0.4, 0.1); shake(0.15); sfxPlay('land'); }
      this.pos.y = gy; this.vel.y = 0; this.onGround = true;
      if (!this.atk) { this.vel.x *= 0.85; this.vel.z *= 0.85; }
    } else if (this.pos.y > gy + 0.05) this.onGround = false;
    if (this.wallbounce) { this.wallbounce = false; }
    // separation from other enemies
    for (const o of G.enemies) { if (o === this || o.dead) continue; const d = this.pos.distanceTo(o.pos), m = this.radius + o.radius; if (d < m && d > 0.001) { const push = tmp.subVectors(this.pos, o.pos).setY(0).normalize().multiplyScalar((m - d) * 0.5); this.pos.add(push); } }
    const p = G.player; if (p) { const d = this.pos.distanceTo(p.pos), m = this.radius + p.radius; if (d < m && d > 0.001 && Math.abs(this.pos.y - p.pos.y) < 1.5) { const push = tmp.subVectors(this.pos, p.pos).setY(0).normalize().multiplyScalar(m - d); if (this.mass > 3) p.pos.sub(push); else this.pos.add(push); } }
    collide(this.pos, this.radius);
    this.sync();
  }
  sync() {
    const r = this.vis.root; r.position.copy(this.pos); r.rotation.y = this.yaw;
    if (this.flash > 0) { this.flash--; r.traverse((m) => { if (m.isMesh && m.material.emissive && !m.userData.isOutline) { m.material.emissive.setScalar(this.flash > 0 ? 0.9 : 0); } }); if (this.flash === 0) this.restoreEmissive(); }
  }
  restoreEmissive() { const m = this.vis.mats; if (m.red) m.red.emissive.set('#ff2a3a'); if (m.ember) m.ember.emissive.set('#ff4a1a'); if (this.char) { const g = this.char.mats.glow; if (g) g.emissive.set(this.char.custom.colors.glow); } }
  // -------- poses --------
  poseIdle(dt) {
    if (this.char) { applyPose(this.char, lerpPose(POSES.idle, POSES.guard, 0.4 + 0.1 * Math.sin(this.animT * 3))); return; }
    const J = this.vis.J; if (J.head) J.head.rotation.x = Math.sin(this.animT * 2) * 0.08;
    if (J.legs) J.legs.forEach((l, i) => (l.rotation.x = 0));
    if (J.arms) J.arms.forEach((a, i) => (a.rotation.x = Math.sin(this.animT * 2 + i) * 0.1));
  }
  poseMove(dt, speed) {
    if (this.char) { const ph = this.animT * 10; applyPose(this.char, speed > 1 ? lerpPose(POSES.run1, POSES.run2, (Math.sin(ph) + 1) / 2) : lerpPose(POSES.idle, POSES.guard, 0.5)); return; }
    const J = this.vis.J; const ph = this.animT * speed * 1.6;
    if (J.legs) J.legs.forEach((l, i) => (l.rotation.x = Math.sin(ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.6));
    if (J.head) J.head.rotation.x = Math.sin(ph * 2) * 0.05;
    if (this.type === 'menos') this.vis.root.position.y = this.pos.y + Math.abs(Math.sin(ph)) * 0.3;
  }
  poseWind(k, a) {
    if (this.char) { applyPose(this.char, a.ranged ? POSES.cast : lerpPose(POSES.guard, POSES.heavyA, Math.min(1, k * 2))); setFace(this.char, 'angry'); return; }
    const J = this.vis.J;
    if (J.arms) J.arms.forEach((ar) => (ar.rotation.x = -2.2 * Math.min(1, k * 1.5)));
    if (J.head && !J.arms) J.head.rotation.x = -0.4 * k;
    if (J.jaw) J.jaw.rotation.x = a.ranged ? 0.6 * k : 0;
    if (this.type === 'menos' && J.head) J.head.rotation.x = -0.1 * k;
  }
  poseStrike(a) {
    if (this.char) { applyPose(this.char, a.ranged ? POSES.release : POSES.heavyB); return; }
    const J = this.vis.J;
    if (J.arms) J.arms.forEach((ar) => (ar.rotation.x = a.slam ? 0.3 : 1.2));
    if (J.head && !J.arms) J.head.rotation.x = 0.4;
  }
  poseHurt() {
    if (this.char) { applyPose(this.char, this.onGround ? POSES.hit : POSES.fall); setFace(this.char, 'hurt'); return; }
    const J = this.vis.J; if (J.head) J.head.rotation.x = -0.4; if (J.torso) J.torso.rotation.z = Math.sin(this.t * 40) * 0.05;
  }
  destroy() { this.releaseToken(); R.scene.remove(this.vis.root); }
}
const tmp = new THREE.Vector3();

export function randomArrancar() {
  const c = defaultCustom('hollow');
  const hairs = ['hair_spiky', 'hair_slicked_back', 'hair_long_straight', 'hair_short', 'hair_wild_spikes', 'hair_ponytail'];
  c.hair = hairs[Math.floor(Math.random() * hairs.length)];
  c.colors.hair = ['#5ad1ff', '#e8e8e8', '#2a2a30', '#ff6aa8', '#9a7aff', '#b0ff9a'][Math.floor(Math.random() * 6)];
  c.colors.glow = ['#5ad1ff', '#7aff8a', '#ff4a6a', '#ffd04a'][Math.floor(Math.random() * 4)];
  c.mask = ['jaw', 'horn', 'helmet'][Math.floor(Math.random() * 3)];
  c.body = Math.random() < 0.5 ? 'm' : 'f';
  return c;
}

export function spawnEnemy(type, pos, o) { const e = new Enemy(type, pos, o); G.enemies.push(e); return e; }
export function updateEnemies(dt) {
  for (const e of G.enemies) e.update(dt);
  // remove corpses after a delay (dissolve into reishi)
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    if (e.dead) { e.deadT = (e.deadT || 0) + dt; e.vis.root.scale.multiplyScalar(0.94); e.vis.root.position.y += dt * 2; if (e.deadT > 0.6) { e.destroy(); G.enemies.splice(i, 1); } }
  }
}
export function clearEnemies() { for (const e of G.enemies) e.destroy(); G.enemies.length = 0; tokens = 0; }
