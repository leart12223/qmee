// Game state, actors, the player controller (DMC-style frame-driven state machine),
// releases (Shikai/Bankai · Letzt Stil/Vollständig · Resurrección/Segunda Etapa),
// clash minigame, camera, and the fixed 60 Hz simulation loop.
import * as THREE from 'three';
import { R, FX, impactFrame, shake, toonMat } from './render.js';
import { buildCharacter, applyPose, sampleTrack, POSES, lerpPose, setFace, setRim, buildWeapon, updateCharacter } from './character.js';
import { Input, consume } from './input.js';
import { MOVESETS, weaponClass, InputBuffer, StyleRank, computeDamage, hitstun, inArc, yawTo, angleDiff, BUFFER, releaseMoveset, RELEASE_DESC } from './combat.js';
import { Trail, hitSpark, ring, burst, afterimage, aura, crater, dome, beam, pillar, crescentMesh, addFx, chains, mist } from './vfx.js';
import { sfxPlay, setMusic, heartbeat } from './audio.js';
import { collide, groundAt, World, followShadow } from './world.js';
import { byId, RACE_INFO, RELEASE_LEVEL, xpForLevel, writeSave } from './data.js';
import { castAbility, updateProjectiles, projectiles, spawnProjectile } from './abilities.js';
import { updateEnemies } from './enemies.js';
import { cine, orbitShot, fovPunch, CAM, cineActive, skipCine, snapCamera } from './camera.js';
import { Settings } from './settings.js';
import { initCheckpoints, tickCheckpoints } from './checkpoint.js';
export { updateCamera, cine, orbitShot, cineActive, skipCine, snapCamera } from './camera.js';

import { Actor } from './actor.js';
export { Actor };
const GRAV = 30, JUMP_V = 11.5;
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();

export const G = {
  frame: 0, time: 0, hitstop: 0, timeScale: 1, slowT: 0, witchT: 0, mode: 'play', player: null, enemies: [], allies: [],
  cam: { yaw: Math.PI, pitch: 0.16, dist: 3.3, pos: new THREE.Vector3(), look: new THREE.Vector3(), shakeOff: new THREE.Vector3() },
  lock: null, listeners: {}, profile: null, clash: null, combatT: 0, paused: false, stats: { maxCombo: 0, dmg: 0, kills: 0 },
};
export function on(ev, fn) { (G.listeners[ev] ||= []).push(fn); }
export function emit(ev, d) { for (const f of G.listeners[ev] || []) f(d); }
export function slowmo(scale, seconds) { G.timeScale = scale; G.slowT = seconds; }
// ---- Reiraku (霊絡): the perfect-dodge slow motion. Like Bayonetta's Witch Time, only the WORLD slows
// (enemies, their projectiles, their animation); the player keeps full speed. Pale spirit-ribbon grade.
export const WITCH = { scale: 0.22, perfect: 2.0, justBlock: 0.75 };
export function witchTime(sec) {
  const was = G.witchT > 0;
  G.witchT = Math.max(G.witchT, sec);
  if (!was) { G._wg = { t: FX.gradeTarget, c: FX.grade.clone(), m: FX.monoTarget }; emit('witchStart', { dur: sec }); }
  FX.monoTarget = 0.5; FX.grade.set('#b9dcff'); FX.gradeTarget = 0.5; FX.chroma = Math.max(FX.chroma || 0, 2.5);
}
export function endWitch() {
  if (G.witchT <= 0 && !G._wg) return;
  G.witchT = 0;
  if (G._wg) { FX.gradeTarget = G._wg.t; FX.grade.copy(G._wg.c); FX.monoTarget = G.mode === 'over' ? FX.monoTarget : 0; G._wg = null; }
  emit('witchEnd');
}

// ------------------------------------------------------------------
// ------------------------------------------------------------------
export class Player extends Actor {
  constructor(profile) {
    super({ team: 'player', radius: 0.45, height: 1.8 * (profile.custom.height || 1) });
    this.profile = profile; this.custom = profile.custom; this.race = profile.custom.race;
    this.info = RACE_INFO[this.race];
    this.maxHp = 1000 + (profile.level - 1) * 60; this.hp = this.maxHp;
    this.res = 100; this.maxRes = 100 + (profile.level - 1) * 5; this.stamina = 100; this.awaken = 0; this.instability = 0;
    this.char = buildCharacter(this.custom); R.scene.add(this.char.root);
    this.forms = this.makeForms(); this.formIdx = 0; this.applyForm(false);
    this.buf = new InputBuffer(); this.style = new StyleRank();
    this.state = 'neutral'; this.mf = 0; this.move = null; this.combo = 0; this.lastLightF = -999; this.hitLanded = false;
    this.airJumps = 1; this.airDash = 1; this.steps = []; this.invuln = 0; this.guardPressF = -999; this.counterUntil = -1;
    this.release = 0; this.releaseT = 0; this.releaseAura = null; this.trail = new Trail(this.custom.colors.glow || '#ffffff', 9);
    this.cooldowns = {}; this.buffs = {}; this.flying = false; this.reishiStand = false; this.comboHits = 0; this.comboT = 0;
    this.animF = 0; this.locoPhase = 0; this.lastHitT = -9; this.faceT = 0; this.wheelOpen = false; this.dashDir = new THREE.Vector3();
    this.assistCd = [0, 0];
  }
  makeForms() {
    const w = this.custom.weapon;
    if (this.race === 'quincy') return [{ id: 'bow', name: 'Heilig Bogen', weapon: w === 'wpn_seele_schneider' ? 'wpn_quincy_bow' : w }, { id: 'seele', name: 'Seele Schneider', weapon: 'wpn_seele_schneider' }];
    if (this.race === 'hollow') return [{ id: 'blade', name: 'Zanpakutō', weapon: w }, { id: 'claws', name: 'Claws', weapon: 'wpn_arrancar_claws' }];
    return [{ id: 'blade', name: 'Sealed', weapon: w }, { id: 'hakuda', name: 'Hakuda', weapon: 'wpn_gauntlets' }];
  }
  applyForm(announce = true) {
    const f = this.forms[this.formIdx];
    // swap weapon mesh
    const J = this.char.joints;
    J.weapon.clear(); J.offhand.clear();
    const mats = this.char.mats;
    const ch = (k) => mats[k] || (mats[k] = toonMat(this.custom.colors[k] || '#ccc', { unique: true }));
    this.char.weapon = buildWeapon(f.weapon, J, ch, mats.black);
    this.wclass = weaponClass(f.weapon);
    this.moves = releaseMoveset(MOVESETS[this.wclass], this.race, this.release, this.wclass);
    if (this.release > 0) this.styleWeaponForRelease();
    if (announce) { this.style.freshForm = true; }
  }
  styleWeaponForRelease() {
    const g = this.char.weapon.group; const s = this.release === 2 ? 1.25 : 1.1;
    g.scale.setScalar(s);
    g.traverse((o) => { if (o.isMesh && !o.userData.isOutline) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(this.custom.colors.glow); o.material.emissiveIntensity = this.release === 2 ? 0.9 : 0.4; } });
  }
  dirRel() {
    if (!G.lock || G.lock.dead) return 'none';
    const mv = this.moveWorld(); if (mv.lengthSq() < 0.2) return 'none';
    const toT = yawTo(this.pos, G.lock.pos); const my = Math.atan2(mv.x, mv.z);
    const d = Math.abs(angleDiff(my, toT));
    return d < Math.PI / 4 ? 'fwd' : d > Math.PI * 3 / 4 ? 'back' : 'side';
  }
  moveWorld(out = new THREE.Vector3()) {
    const cy = G.cam.yaw; const f = Input.move.y, s = Input.move.x;
    // camera looks along -forward; forward vector in world = (sin(yaw+PI), cos(yaw+PI))
    out.set(-Math.sin(cy) * f - Math.cos(cy) * s, 0, -Math.cos(cy) * f + Math.sin(cy) * s);
    return out;
  }
  // ---------------- per-frame (60 Hz) ----------------
  readInputs() {
    const F = G.frame;
    // buffer inputs
    for (const a of ['light', 'heavy', 'special', 'jump', 'dash', 'taunt', 'formL', 'formR']) if (consume(a)) this.buf.push(a, F, this.dirRel());
    if (Input.pressed.guard) { this.guardPressF = F; }
    for (let i = 0; i < 4; i++) if (consume('w' + i)) this.buf.push('w' + i, F);
    // wheel: while held, face buttons pick slots
    this.wheelOpen = Input.held.wheel && this.state !== 'release';
    if (this.wheelOpen) {
      const map = { light: 'w0', heavy: 'w1', special: 'w2', jump: 'w3' };
      for (const e of this.buf.q) if (map[e.action]) e.action = map[e.action];
    }
    if (consume('lock')) this.toggleLock();
    if (consume('assist1')) emit('assist', 0);
    if (consume('assist2')) emit('assist', 1);
    if (consume('assistAny')) emit('assist', this.assistCd[0] <= 0 ? 0 : 1);
    // touch: soft auto-lock onto the nearest enemy (no lock button)
    if (Input.touchOn && (!G.lock || G.lock.dead || G.lock.pos.distanceTo(this.pos) > 28)) {
      let best = null, bd = 22; for (const e of G.enemies) { if (e.dead) continue; const d = e.pos.distanceTo(this.pos); if (d < bd) { bd = d; best = e; } }
      G.lock = best;
    }
    if (consume('release')) this.tryRelease();
    if (consume('fly')) { this.flying = !this.flying && this.canFly();  }
    if (consume('garganta')) emit('portal');
  }
  tick() {
    const F = G.frame;
    this.readInputs();
    this.buf.prune(F);
    this.regen();
    this.updateStatus();
    if (this.counterUntil > 0 && F > this.counterUntil) this.counterUntil = -1;
    if (F % 6 === 0) this.pickSoft();
    if (this.char.root.visible === false && this.state !== 'dash' && this.state !== 'finisher') this.char.root.visible = true;
    if (this.invuln > 0) this.invuln--;
    if (this.hitstun > 0) { this.hitstun--; this.physics(0.25); this.poseHit(); if (this.hitstun === 0) this.state = this.onGround ? 'neutral' : 'air'; return; }
    switch (this.state) {
      case 'attack': this.tickAttack(); break;
      case 'dash': this.tickDash(); break;
      case 'cast': this.tickCast(); break;
      case 'guard': this.tickGuard(); break;
      case 'chant': this.tickChant(); break;
      case 'finisher': break; // driven by the finisher cine
      case 'release': break;
      case 'down': if (--this.mf <= 0) this.state = 'neutral'; applyPose(this.char, POSES.down); this.physics(1); break;
      default: this.tickNeutral();
    }
    // release drain
    if (this.release > 0) {
      this.awaken -= (this.release === 2 ? 3 : 1.4) / 60;
      if (this.awaken <= 0) this.endRelease();
    }
    this.comboT -= 1 / 60; if (this.comboT <= 0 && this.comboHits > 0) this.dropCombo();
    this.syncVisual();
  }
  dropCombo() { G.stats.maxCombo = Math.max(G.stats.maxCombo, this.comboHits); const hits = this.comboHits; this.comboHits = 0; this.comboT = 0; if (hits > 0) emit('comboDrop', { hits }); }
  // soft lock: the most relevant nearby enemy (distance, in front of the stick / camera, currently attacking)
  pickSoft() {
    const mv = this.moveWorld(tmpV2); const has = mv.lengthSq() > 0.1;
    const fy = has ? Math.atan2(mv.x, mv.z) : G.cam.yaw + Math.PI;
    let best = null, bs = 1e9;
    for (const e of G.enemies) {
      if (e.dead) continue; const d = e.pos.distanceTo(this.pos); if (d > 16) continue;
      const a = Math.abs(angleDiff(yawTo(this.pos, e.pos), fy));
      const s = d + a * 3.5 - (e.attacking ? 2 : 0) - (G.soft === e ? 1.5 : 0);
      if (s < bs) { bs = s; best = e; }
    }
    G.soft = best;
  }
  // skill-tree gates (progression.js fills profile.moves; missing = everything allowed)
  can(k) { const m = this.profile.moves; return !Array.isArray(m) || m.includes(k); }
  aimTarget() { return G.lock && !G.lock.dead ? G.lock : G.soft && !G.soft.dead && G.soft.pos.distanceTo(this.pos) < 9 ? G.soft : null; }
  canFly() { return this.race === 'quincy' || this.release === 2 || this.race === 'hollow' || this.profile.level >= 2; }
  regen() {
    const b = this.style.buff();
    const inCombat = G.combatT > 0;
    if (this.race === 'hollow') {
      if (!inCombat) this.res = Math.max(20, this.res - 1 / 60); else this.res = Math.min(this.maxRes, this.res + 0.5 * b.regen / 60);
    } else {
      const base = this.race === 'quincy' ? (World.realm === 'karakura' ? 3 : 7) : 4;
      this.res = Math.min(this.maxRes, this.res + base * b.regen / 60);
    }
    if (this.flying && !this.onGround) this.res = Math.max(0, this.res - (this.race === 'quincy' || this.release === 2 ? 1 : 2.5) / 60);
    if (this.flying && this.res <= 0) this.flying = false;
    this.stamina = Math.min(100, this.stamina + 30 / 60);
    for (const k in this.cooldowns) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - 1 / 60);
    for (const k in this.buffs) { this.buffs[k].t -= 1 / 60; if (this.buffs[k].t <= 0) { this.buffs[k].fx && (this.buffs[k].fx.dead = true); delete this.buffs[k]; } }
    this.assistCd = this.assistCd.map((c) => Math.max(0, c - 1 / 60));
    if (this.instability > 0) this.instability = Math.max(0, this.instability - (inCombat ? 1 : 3) / 60);
  }
  updateStatus() {
    for (const [k, t] of Object.entries(this.status)) { this.status[k] = t - 1 / 60; if (this.status[k] <= 0) delete this.status[k]; }
    if (this.status.burn && G.frame % 30 === 0) this.takeRaw(this.maxHp * 0.01);
    if (this.status.poison && G.frame % 30 === 0) this.takeRaw(this.maxHp * 0.008);
  }
  dmgMult() {
    let m = this.style.buff().dmg;
    if (this.release === 1) m *= 1.25; if (this.release === 2) m *= 1.55;
    if (this.buffs.blut_arterie) m *= 1.3; if (this.buffs.shunko) m *= 1.35; if (this.buffs.burst) m *= 1.2;
    if (this.race === 'hollow') m *= 1 + this.res / 400;
    for (const v of this.profile.vows || []) m *= ({ blade_only: 1.25, no_guard: 1.3, glass_soul: 1.4, lone_wolf: 1.2 }[v] || 1);
    if (this.counterUntil > 0) m *= 1.5;
    if (this.instability >= 40) m *= this.instability >= 90 ? 1.45 : this.instability >= 70 ? 1.3 : 1.15;
    return Math.min(m, 4);
  }
  // ---------------- neutral / movement ----------------
  tickNeutral() {
    const F = G.frame;
    if (this.tryActions(true)) return;
    if (Input.held.guard && !this.flying && !(this.profile.vows || []).includes('no_guard')) { this.state = 'guard'; return; }
    const mv = this.moveWorld(tmpV2);
    const ml = mv.length();
    // hold the step button after a flash step to keep running at flash-step speed (stamina drain)
    this.sprinting = this.sprintOK && Input.held.dash && ml > 0.3 && !this.flying && this.stamina > 1;
    if (!Input.held.dash || ml < 0.3) this.sprintOK = false;
    if (this.sprinting) { this.stamina -= 9 / 60; if (G.frame % 9 === 0 && this.onGround) afterimage(this.char, this.custom.colors.glow, 0.14); }
    const speed = (this.flying ? 16 : this.sprinting ? 17 : 9) * (this.release === 2 ? 1.2 : this.release === 1 ? 1.1 : 1) * (this.status.slow ? 0.6 : 1) * (this.status.freeze || this.status.bind ? 0 : 1);
    if (ml > 0.1) {
      const ty = Math.atan2(mv.x, mv.z);
      if (G.lock && !G.lock.dead) this.yaw = yawTo(this.pos, G.lock.pos);
      else this.yaw += angleDiff(ty, this.yaw) * 0.3;
    } else if (G.lock && !G.lock.dead) this.yaw += angleDiff(yawTo(this.pos, G.lock.pos), this.yaw) * 0.2;
    const k = this.onGround ? 0.35 : 0.12;
    this.vel.x += (mv.x * speed - this.vel.x) * k; this.vel.z += (mv.z * speed - this.vel.z) * k;
    if (this.flying) {
      const up = (Input.held.jump ? 1 : 0) - (Input.held.guard ? 1 : 0);
      this.vel.y += (up * 10 - this.vel.y) * 0.2;
      this.physics(0);
      this.animate(ml > 0.1 ? 'fly' : 'hover');
      return;
    }
    // reishi standing in mid air (all races in Bleach can stand on spirit particles)
    if (this.reishiStand) {
      this.vel.y = 0; this.physics(0);
      this.animate(ml > 0.1 ? 'run' : 'idle');
      return;
    }
    this.physics(this.moves.hover && !this.onGround && this.vel.y < 0 && Input.held.jump ? 0.12 : 1);
    this.animate(!this.onGround ? (this.vel.y > 0 ? 'air' : 'fall') : ml > 0.1 ? (this.sprinting ? 'sprint' : 'run') : 'idle');
    FX.speedTarget = this.sprinting ? 0.22 : FX.speedTarget > 0.3 ? FX.speedTarget : 0;
  }
  tryActions(neutral) {
    const F = G.frame, b = this.buf;
    // movement first (dash)
    let e = b.take(['dash'], F, BUFFER.move); if (e) { this.startDash(); return true; }
    e = b.take(['jump'], F, BUFFER.move);
    if (e) {
      if (this.onGround || this.flying) { this.jump(); return true; }
      // enemy step
      const near = G.enemies.find((en) => !en.dead && en.pos.distanceTo(this.pos) < 1.8 + en.radius && F - en.lastEnemyStep > 30);
      if (near) { near.lastEnemyStep = F; this.jump(0.95); this.airJumps = 1; this.airDash = 1; this.style.bonus('enemyStep'); emit('style'); ring(this.pos.clone(), '#ffffff', 1.5, 0.25, false); sfxPlay('step'); return true; }
      if (this.airJumps > 0) { this.airJumps--; this.jump(0.9); afterimage(this.char, this.custom.colors.glow, 0.25); return true; }
      if (!this.reishiStand) { this.reishiStand = true; this.vel.y = 0; ring(this.pos.clone(), this.custom.colors.glow, 1.2, 0.4); return true; }
      this.reishiStand = false; return true;
    }
    // perfect-guard / perfect-dodge counter: light inside the window → shunpo strike behind the attacker
    if (this.counterUntil > 0 && b.peek(['light', 'heavy'], F) && this.moves.counter) { b.take(['light', 'heavy'], F); this.counterStrike(); return true; }
    // finisher on a broken, nearly dead enemy
    if (G.finishable && !G.finishable.dead && b.peek(['heavy'], F)) { b.take(['heavy'], F); this.finisher(G.finishable); return true; }
    for (let i = 0; i < 4; i++) { e = b.take(['w' + i], F); if (e) { if (this.castSlot(i)) return true; } }
    e = b.take(['formL', 'formR'], F); if (e) { this.formIdx = (this.formIdx + (e.action === 'formR' ? 1 : this.forms.length - 1)) % this.forms.length; this.applyForm(); return false; }
    e = b.take(['light'], F);
    if (e) { this.startLight(e.dir); return true; }
    e = b.take(['heavy'], F);
    if (e) { this.startHeavy(e.dir); return true; }
    e = b.take(['special'], F);
    if (e) { this.special(); return true; }
    e = b.take(['taunt'], F);
    if (e && this.onGround) { const v = this.style.bonus('taunt', G.time); if (v) { this.awaken = Math.min(100, this.awaken + 5); emit('style'); } this.startMove({ id: 'taunt', name: 'Taunt', track: [[0, 'taunt'], [40, 'taunt']], s: 1, a: 0, r: 40, cancelA: 30, cancelS: 10, dmg: 0, taunt: true }); setFace(this.char, 'shout'); return true; }
    return false;
  }
  jump(k = 1) { this.jumpF = G.frame; this.vel.y = JUMP_V * k; this.onGround = false; this.reishiStand = false; this.state = 'neutral'; sfxPlay('jump'); }
  toggleLock() {
    const alive = G.enemies.filter((e) => !e.dead && e.pos.distanceTo(this.pos) < 45).sort((a, b) => a.pos.distanceTo(this.pos) - b.pos.distanceTo(this.pos));
    if (!alive.length) { G.lock = null; return; }
    if (!G.lock || G.lock.dead) { G.lock = alive[0]; return; }
    const i = alive.indexOf(G.lock);
    if (alive.length === 1 || i === alive.length - 1) G.lock = i === alive.length - 1 && alive.length > 1 ? alive[0] : null; else G.lock = alive[i + 1];
  }
  // ---------------- dash (Shunpo / Hirenkyaku / Sonído) ----------------
  startDash() {
    const F = G.frame;
    this.steps = this.steps.filter((f) => F - f < 60);
    let cost = this.steps.length >= 3 ? 24 : 12; cost += this.style.buff().stepCost || 0;
    if (!this.onGround && this.airDash <= 0 && !this.flying) return;
    if (this.stamina >= cost) this.stamina -= cost; else if (this.res >= 8) this.res -= 8; else return;
    if (!this.onGround) this.airDash--;
    this.steps.push(F); this.lastDashF = F;
    const mv = this.moveWorld(tmpV2);
    if (mv.lengthSq() < 0.05) mv.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); // backstep
    this.dashDir.copy(mv.normalize());
    const dist = (this.race === 'quincy' ? 9 : this.race === 'hollow' ? 6.5 : 7.5) * (1 + 0.15 * this.release);
    this.dashSpeed = dist / (6 / 60);
    // generous i-frames (~150 ms) so the perfect-dodge window is readable at 60 Hz
    this.state = 'dash'; this.mf = 0; this.invuln = 9; this.reishiStand = false; this.sprintOK = false;
    this.style.freshForm = true;
    const col = this.race === 'hollow' ? '#ff6a8a' : this.custom.colors.glow;
    afterimage(this.char, col, this.race === 'hollow' ? 0.8 : 0.35);
    const c0 = this.center(new THREE.Vector3());
    if (this.race === 'soul_reaper') { burst(c0, '#ffffff', 8, 5, 0.25, 0.06); } // shunpo: vanish in a flicker
    else if (this.race === 'hollow') { burst(c0, '#0b0a10', 10, 6, 0.3, 0.08); burst(c0, col, 6, 4, 0.25, 0.05); emit('decoy', this.pos.clone()); } // sonído: static crackle
    else { ring(this.pos.clone().setY(this.pos.y + 0.05), col, 1.3, 0.3, true, 0.08); } // hirenkyaku: reishi platform
    sfxPlay(this.race === 'hollow' ? 'sonido' : 'step');
    FX.speedTarget = 0.55; FX.focus = null; FX.radial = 0.7;
    this.move = null; this.dashHit = new Set(); emit('flashstep', { race: this.race });
    // perfect dodge: dodging INTO an attack that is about to land (or already active) triggers Reiraku
    const threat = this.can('perfect_dodge') && this.threatNow(); if (threat) this.perfectDodge(threat);
  }
  // an enemy attack that would hit within ~0.22 s (melee in reach and facing us, a cero aimed at us,
  // or an enemy projectile closing in)
  threatNow() {
    const p = this;
    for (const e of G.enemies) {
      const a = e.atk; if (e.dead || !a) continue;
      const soon = (a.phase === 'wind' && a.wind - a.t < 0.24) || a.phase === 'active';
      if (!soon) continue;
      const d = e.pos.distanceTo(p.pos) - p.radius;
      if (a.ranged === 'cero') { if (d < 32 && Math.abs(angleDiff(yawTo(e.pos, p.pos), e.yaw)) < 0.5) return e; continue; }
      if (a.ranged) continue;
      const reach = (a.reach || 2.5) + (a.lunge ? Math.min(a.lunge * 0.25, 4) : 0) + 1.2;
      if (d < reach && (a.arc >= 360 || Math.abs(angleDiff(yawTo(e.pos, p.pos), e.yaw)) < (a.arc || 120) * Math.PI / 360 + 0.5)) return e;
    }
    for (const pr of projectiles) {
      if (!pr.enemy) continue; const to = tmpV.subVectors(this.center(tmpV2), pr.mesh.position);
      if (to.length() < 4.5 && to.normalize().dot(pr.dir) > 0.6) return pr.owner || G.enemies[0];
    }
    return null;
  }
  perfectDodge(src) {
    if (this._pdT && G.time - this._pdT < 0.9) return;
    this._pdT = G.time;
    this.style.bonus('perfectDodge'); emit('style');
    witchTime(WITCH.perfect);
    this.counterUntil = G.frame + Math.round(WITCH.perfect * 60); this.counterSrc = src; this.invuln = Math.max(this.invuln, 16);
    emit('perfectDodge', { src }); emit('styleEvent', { kind: 'perfectDodge', move: 'dodge', variety: 1, label: 'REIRAKU' });
    sfxPlay('justBlock'); fovPunch(3);
    afterimage(this.char, '#cfe8ff', 0.6); ring(this.pos.clone().setY(this.pos.y + 0.1), '#e6f4ff', 3.2, 0.45, false, 0.06);
  }
  tickDash() {
    this.mf++;
    const sp = this.mf <= 6 ? this.dashSpeed : 0;
    this.vel.x = this.dashDir.x * sp; this.vel.z = this.dashDir.z * sp; this.vel.y = this.race === 'quincy' || !this.onGround ? 0 : this.vel.y;
    this.physics(this.race === 'quincy' ? 0 : this.onGround ? 1 : 0);
    if (this.mf <= 6) this.yaw = Math.atan2(this.dashDir.x, this.dashDir.z);
    applyPose(this.char, POSES.dash);
    if (this.moves.dashCut && this.mf <= 7) for (const e of G.enemies) {
      if (e.dead || this.dashHit.has(e) || e.pos.distanceTo(this.pos) > e.radius + 1.6) continue;
      this.dashHit.add(e); this.applyHit(e, { id: 'DC', name: 'Senbon Cut', dmg: 55, hitstop: 2, style: 9, push: 0.6, kind: 'special' }, 0);
    }
    // shunpo / sonído: the body is simply gone mid-step; hirenkyaku glides visibly over reishi
    const hide = this.race !== 'quincy' && this.mf >= 2 && this.mf <= 5;
    this.char.root.visible = !hide;
    if (this.race === 'quincy' && this.mf % 2 === 0 && this.mf <= 6) ring(this.pos.clone().setY(this.pos.y + 0.05), this.custom.colors.glow, 0.9, 0.25, true, 0.06);
    if (this.mf === 6 && this.race !== 'quincy') burst(this.center(new THREE.Vector3()), this.race === 'hollow' ? '#ff6a8a' : '#ffffff', 6, 4, 0.2, 0.05);
    if (this.mf >= 5 && this.tryActions(false)) { this.char.root.visible = true; FX.speedTarget = 0; FX.radial = 0; return; }
    if (this.mf >= 10) { this.state = 'neutral'; FX.speedTarget = 0; FX.radial = 0; this.vel.multiplyScalar(this.race === 'quincy' ? 0.5 : 0.3); this.sprintOK = Input.held.dash; this.char.root.visible = true; }
  }
  // ---------------- guard / just block ----------------
  tickGuard() {
    applyPose(this.char, POSES.guard);
    this.vel.x *= 0.7; this.vel.z *= 0.7; this.physics(1);
    if (G.lock && !G.lock.dead) this.yaw = yawTo(this.pos, G.lock.pos);
    if (!Input.held.guard) { this.state = 'neutral'; return; }
    if (this.buf.peek(['dash'], G.frame)) { this.state = 'neutral'; this.tryActions(true); }
  }
  // called by enemies when their hitbox connects; returns true if the hit was negated
  receiveHit(src, dmg, o = {}) {
    if (this.dead || G.mode === 'cutscene') return true;
    const F = G.frame;
    if (this.invuln > 0) { // perfect dodge (hit landed inside the dodge's i-frames)
      if ((this.state === 'dash' || G.frame - (this.lastDashF || -99) < 14) && this.can('perfect_dodge')) this.perfectDodge(src);
      return true;
    }
    const facing = Math.abs(angleDiff(yawTo(this.pos, src.pos), this.yaw)) < Math.PI * 0.6;
    if ((this.state === 'guard' || F - this.guardPressF <= BUFFER.justBlock) && facing && !o.unblockable) {
      if (F - this.guardPressF <= BUFFER.justBlock) {
        // JUST BLOCK
        this.style.bonus('justBlock'); emit('style'); this.awaken = Math.min(100, this.awaken + 4);
        this.counterUntil = F + 12 + 6; G.hitstop = Math.max(G.hitstop, 6);
        hitSpark(this.center(new THREE.Vector3()).add(new THREE.Vector3(Math.sin(this.yaw) * 0.6, 0.3, Math.cos(this.yaw) * 0.6)), '#ffffff', 1.6, true);
        ring(this.center(new THREE.Vector3()), '#ffffff', 2.2, 0.3, false, 0.08);
        sfxPlay('justBlock'); emit('justBlock'); emit('styleEvent', { kind: 'justBlock', move: 'guard', variety: 1, label: 'JUST GUARD' }); src.hitstun = Math.max(src.hitstun || 0, 24); this.counterSrc = src;
        witchTime(WITCH.justBlock); fovPunch(3); FX.chroma = Math.max(FX.chroma || 0, 2);
        if (this.reflect === undefined) this.reflect = 0; this.reflect = Math.min(3, this.reflect + 1);
        return true;
      }
      this.takeRaw(dmg * 0.15); sfxPlay('guard'); this.style.sp = Math.max(0, this.style.sp - 5);
      this.vel.addScaledVector(tmpV.subVectors(this.pos, src.pos).setY(0).normalize(), 3);
      return true;
    }
    let d = dmg * (this.buffs.blut_vene ? 0.55 : 1) * (this.buffs.hierro ? 0.65 : 1) * (this.race === 'hollow' ? 0.9 : 1) * (this.release ? 0.8 : 1);
    if ((this.profile.vows || []).includes('glass_soul')) d *= 1.25;
    this.takeRaw(d);
    this.style.tookHit(); emit('style'); if (this.comboHits > 0) this.dropCombo();
    this.awaken = Math.min(100, this.awaken + (d / this.maxHp) * 50);
    if (this.state === 'cast' && this.castAbility) this.cooldowns[this.castAbility.id] = 1;
    this.state = 'neutral'; this.move = null;
    this.hitstun = o.heavy ? 30 : 18; this.reishiStand = false;
    this.vel.copy(tmpV.subVectors(this.pos, src.pos).setY(0).normalize().multiplyScalar(o.heavy ? 9 : 4)); if (o.launch) { this.vel.y = 8; this.onGround = false; }
    if (o.status) this.status[o.status] = 2.5;
    sfxPlay('hurt'); shake(o.heavy ? 0.5 : 0.25); emit('hurt', d); setFace(this.char, 'hurt'); this.faceT = 0.6;
    if (this.hp <= 0) emit('defeat');
    return false;
  }
  takeRaw(d) { this.lastHurtT = G.time; this.hp = Math.max(0, this.hp - d); emit('hp'); if (this.hp <= 0 && !this.dead) { this.dead = true; emit('defeat'); } }
  poseHit() { applyPose(this.char, POSES.hit); }
  // ---------------- attacks ----------------
  startLight(dir) {
    const F = G.frame, mv = this.moves;
    if (!this.onGround && !this.flying && !this.reishiStand) {
      const i = this.can('air_combo') ? Math.min(this.combo, mv.air.length - 1) : 0;
      this.startMove(mv.air[i]); this.combo = i + 1 >= mv.air.length ? 0 : i + 1; this.lastLightF = F; return;
    }
    if (dir === 'fwd' && G.lock && this.wclass !== 'bow') { this.startMove(mv.stinger); this.combo = 0; this.lastLightF = F; return; }
    const gap = F - this.lastLightF;
    if (gap > 50) this.combo = 0;
    if (this.combo === 2 && gap >= 24 && gap <= 50 && mv.pauseA) { this.startMove(mv.pauseA); this.combo = 3; this.lastLightF = F; return; }
    if (this.combo === 3 && gap >= 24 && gap <= 50 && mv.pauseB) { this.startMove(mv.pauseB); this.combo = 0; this.lastLightF = F; return; }
    const m = mv.light[this.combo % mv.light.length];
    this.combo = (this.combo + 1) % mv.light.length; this.lastLightF = F;
    this.startMove(m);
  }
  // heavy: tap = heavy cleave; HOLD = launcher (the cleave converts at frame 8 if the button is still
  // held, and the player follows the enemy up while it stays held); jump -> heavy right after take-off
  // = rising launcher; heavy in the air = helm splitter; back + heavy while locked = launcher.
  startHeavy(dir) {
    const mv = this.moves;
    if (!this.onGround && !this.flying) {
      if (mv.launcher && this.can('launcher') && !mv.heavy.arrows && this.vel.y > 2 && G.frame - (this.jumpF ?? -99) < 16) { this.startMove({ ...mv.launcher, rising: true }); return; }
      // too close to the ground for a helm splitter (e.g. jump+heavy without the launcher unlocked): plain heavy
      if (this.pos.y - groundAt(this.pos.x, this.pos.z, this.pos.y) < 1.2) { this.startMove(mv.heavy); this.combo = 0; return; }
      if (mv.helm) this.startMove(mv.helm); return;
    }
    if (dir === 'back' && G.lock && !mv.heavy.arrows && this.can('launcher')) { this.startMove(mv.launcher); return; }
    this.startMove(mv.heavy); this.combo = 0;
  }
  startMove(m) {
    this.state = 'attack'; this.move = m; this.mf = 0; this.followed = false; this.hitSet = new Map(); this.hitLanded = false; this.reishiStand = this.reishiStand && !m.helm;
    this.magnet = 0;
    const at = m.taunt ? null : this.aimTarget();
    if (at) {
      this.yaw = yawTo(this.pos, at.pos);
      // close small gaps during startup so strings connect (arena-fighter "homing" on the first frames)
      const gap = Math.hypot(at.pos.x - this.pos.x, at.pos.z - this.pos.z) - at.radius - 1.3;
      if (gap > 0.2 && gap < 7 && !m.arrows && !m.helm && m.s > 0) this.magnet = Math.min(gap, 6) / (Math.max(m.s, 4) / 60);
      // air strings home vertically onto a juggled target
      if (m.air && !this.onGround && !at.onGround) this.vel.y = THREE.MathUtils.clamp((at.pos.y + 0.1 - this.pos.y) * 5, -5, 5);
    } else { const mv = this.moveWorld(tmpV2); if (mv.lengthSq() > 0.1) this.yaw = Math.atan2(mv.x, mv.z); }
    if (m.dmg > 0) sfxPlay(m.heavy ? 'swingHeavy' : 'swing');
    if (m.helm) { this.vel.set(0, -4, 0); }
    if (m.air && this.vel.y < 0) this.vel.y = Math.max(this.vel.y, 0);
    if (m.rising) { this.vel.y = Math.max(this.vel.y, JUMP_V * 0.85); }
    setFace(this.char, m.heavy ? 'shout' : 'angry'); this.faceT = 0.5;
  }
  tickAttack() {
    const m = this.move; const F = G.frame; this.mf++;
    const f = this.mf;
    // pose
    if (m.clip && this.char.anim) {
      // authored clip, scrubbed so its strike key lands on the move's first active frame
      const cs = (m.clipStrike || m.s) / 60;
      const t = f <= m.s ? (f / Math.max(1, m.s)) * cs : cs + (f - m.s) / 60;
      this.char.anim.play(m.clip, { time: t, fade: 0.07, restart: f === 1 && this.char.anim.curName === m.clip });
      updateCharacter(this.char);
    } else applyPose(this.char, sampleTrack(m.track, f, true));
    // motion
    if (this.magnet && f < m.s) { this.vel.x = Math.sin(this.yaw) * this.magnet; this.vel.z = Math.cos(this.yaw) * this.magnet; }
    else if (m.travel && f >= m.s && f < m.s + m.a) { const sp = m.travel / (m.a / 60); this.vel.x = Math.sin(this.yaw) * sp; this.vel.z = Math.cos(this.yaw) * sp; }
    else { const k = this.onGround ? 0.75 : 0.9; this.vel.x *= k; this.vel.z *= k; }
    if (m.helm) { this.vel.y = Math.min(this.vel.y, -30); }
    // air strings keep homing vertically onto a juggled target until the swing lands
    if (m.air && !this.onGround && f <= m.s) { const at = this.aimTarget(); if (at && !at.onGround) this.vel.y = THREE.MathUtils.clamp((at.pos.y + 0.1 - this.pos.y) * 8, -7, 7); }
    const gscale = m.air ? (f >= m.s && f < m.s + m.a ? 0.15 : 0.4) : 1;
    this.physics(this.reishiStand || this.flying ? 0 : gscale);
    if (m.launcher && f === m.s + 1 && (Input.held.heavy || m.rising) && !this.followed) { this.followed = true; this.vel.y = Math.max(JUMP_V, Math.sqrt(2 * GRAV * (m.lift || 4)) * 0.97); this.onGround = false; this.airJumps = 1; this.airDash = 1; } // follow the launched enemy
    // hold heavy: the cleave turns into the launcher
    if (m === this.moves.heavy && !m.arrows && f === 8 && Input.held.heavy && this.onGround && this.moves.launcher && this.can('launcher')) { this.startMove(this.moves.launcher); this.mf = 3; return; }
    if (f === m.s) this.releaseExtras(m);
    // active
    const active = f >= m.s && f < m.s + m.a;
    this.trail.update(active && m.dmg > 0 && !m.arrows);
    if (active && m.dmg > 0 && !m.arrows) this.pushTrail();
    if (m.arrows && f === m.s) this.fireArrows(m);
    if (m.wave && f === m.s) this.groundWave(m);
    if (active && m.dmg > 0 && !m.arrows) this.resolveHits(m, f);
    if (m.helm && this.onGround) { this.helmImpact(m); return; }
    // cancels
    // dodge offset: flash step out of anything once the swing has started (Bayonetta-style responsiveness)
    const stepOK = f >= Math.min(m.cancelS, m.s + 2);
    const cancelA = this.hitLanded ? m.cancelA - 2 : m.cancelA;
    if (stepOK && this.buf.peek(['dash'], F, BUFFER.move)) { this.buf.take(['dash'], F, BUFFER.move); this.trail.update(false); this.startDash(); return; }
    if (this.hitLanded && f >= cancelA && this.buf.peek(['jump'], F, BUFFER.move)) { this.buf.take(['jump'], F); this.jump(); this.airJumps = 1; this.airDash = 1; this.state = 'neutral'; return; }
    if (f >= cancelA) {
      if (this.buf.peek(['formL', 'formR'], F)) { const e = this.buf.take(['formL', 'formR'], F); this.formIdx = (this.formIdx + (e.action === 'formR' ? 1 : this.forms.length - 1)) % this.forms.length; this.applyForm(); }
      if (this.buf.peek(['light', 'heavy', 'special', 'w0', 'w1', 'w2', 'w3', 'taunt'], F)) { if (this.tryActions(false)) return; }
      if (Input.held.guard && f >= m.cancelS + 4) { this.state = 'guard'; return; }
    }
    if (f >= m.s + m.a + m.r) { this.state = 'neutral'; this.move = null; this.trail.update(false); }
  }
  pushTrail() {
    const w = this.char.weapon; if (!w) return;
    this.char.root.updateMatrixWorld(true);
    const g = w.group; const a = new THREE.Vector3(0, 0, -0.08).applyMatrix4(g.matrixWorld), b = new THREE.Vector3(0, 0, -w.tipLen * (g.scale.x || 1)).applyMatrix4(g.matrixWorld);
    if (w.fists) { const hp = new THREE.Vector3(); this.char.joints['hand.R'].getWorldPosition(hp); a.copy(hp); b.copy(hp).add(new THREE.Vector3(0, 0.2, 0)); }
    this.trail.push(a, b);
  }
  resolveHits(m, f) {
    const arcMul = this.style.buff().arc * (this.release ? 1.15 : 1);
    const range = m.range * (this.release === 2 ? 1.25 : 1) * (this.wclass === 'heavyblade' ? 1 : 1);
    let n = 0;
    const targets = G.enemies.filter((e) => !e.dead && inArc(this, e, range, Math.min(360, m.arc * arcMul), this.yaw));
    for (const e of targets) {
      const last = this.hitSet.get(e);
      if (last !== undefined && (!m.hitInterval || f - last < m.hitInterval)) continue;
      if (last !== undefined && m.hits && this.hitCount(e) >= m.hits) continue;
      this.hitSet.set(e, f); this._hc = this._hc || new Map(); this._hc.set(e, (this._hc.get(e) || 0) + 1);
      n++;
    }
    if (!n) return;
    const hitList = targets.filter((e) => this.hitSet.get(e) === f);
    hitList.forEach((e, i) => this.applyHit(e, m, hitList.length - 1));
  }
  hitCount(e) { return (this._hc && this._hc.get(e)) || 0; }
  applyHit(e, m, extra, o = {}) {
    // clash check: enemy attack active against us, both melee and facing
    if (e.attacking && e.attackActive && e.canClash && !m.arrows && Math.abs(angleDiff(yawTo(e.pos, this.pos), e.yaw)) < 0.9 && (m.clash || 1) === (e.clashWeight || 1) && !G.clash && e.pos.distanceTo(this.pos) < 4) {
      startClash(e); return;
    }
    const stat = this.profile.stats?.str || 10;
    const { dmg, crit } = computeDamage(m.dmg, { stat, form: 1, style: this.dmgMult(), def: e.def, crit: 0.08 });
    const airT = !e.onGround, airS = !this.onGround;
    const fresh = this.style.hit(m.id, m.style || 6, { airTarget: airT, airSelf: airS, extra });
    const kind = m.kind || (m.id === 'CT' ? 'counter' : m.finisher ? 'finisher' : m.launcher ? 'launcher' : m.air || airS ? 'air' : m.heavy ? 'heavy' : 'light');
    damageEnemy(e, dmg, { crit, heavy: m.heavy, launch: m.lift, push: m.push, spike: m.spike, wallbounce: m.wallbounce, dir: this.yaw, poise: m.poise || (m.heavy ? 25 : 8), from: this, stun: m.heavy ? 34 : 22, kind });
    this.hitLanded = true;
    // impact, tuned to the "between subtle and strong" setting: light ~50 ms, heavy ~100 ms, finisher ~117 ms
    // of hitstop; small shake; manga impact frames only on finishers (and big specials in abilities.js)
    const hs = (m.hitstop || 3) + (this.style.buff().hitstop || 0);
    G.hitstop = Math.max(G.hitstop, hs);
    if (m.finisher) { impactFrame(3); shake(0.42); fovPunch(4); }
    else if (m.heavy || m.launcher) { shake(0.26); fovPunch(2); }
    else shake(0.12);
    e.hitShake = hs;
    if (m.lifesteal) { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * m.lifesteal * 0.5); emit('hp'); }
    if (m.launcher && !e.onGround) emit('styleEvent', { kind: 'launch', move: m.id, variety: fresh, label: 'LAUNCH' });
    if (m.launcher && Input.held.heavy) { /* follow handled in tickAttack */ }
    if (this.race === 'hollow') this.res = Math.min(this.maxRes, this.res + 2);
    this.awaken = Math.min(100, this.awaken + dmg / 150);
    if (this.release > 0) this.awaken = Math.min(100, this.awaken + 0.6);
    this.comboHits++; this.comboT = 2.2; emit('combo', this.comboHits);
    emit('hit', { target: e, pos: e.center(new THREE.Vector3()), dmg, kind, heavy: !!m.heavy, finisher: !!m.finisher, launcher: !!m.launcher, air: airT, combo: this.comboHits });
    emit('styleEvent', { kind: 'hit', move: m.id, variety: fresh, label: m.name });
    emit('style');
  }
  // release-moveset properties fired on the first active frame (see releaseMoveset in combat.js)
  releaseExtras(m) {
    const col = this.custom.colors.glow, fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const origin = this.center(new THREE.Vector3()).addScaledVector(fwd, 0.8);
    const aim = () => { const t = this.aimTarget(); return t ? t.center(new THREE.Vector3()).sub(origin).normalize() : fwd.clone(); };
    const k = this.dmgMult();
    if (m.slashProj) spawnProjectile({ owner: this, pos: origin.clone(), dir: aim(), speed: 42, range: 13, radius: 1.1, dmg: m.dmg * 0.55 * k, color: col, color2: '#ffffff', shape: 'crescent', size: 0.45, moveId: 'RS', style: 4, pierce: true, flat: true });
    if (m.bala) { spawnProjectile({ owner: this, pos: origin.clone(), dir: aim(), speed: 60, range: 28, radius: 0.7, dmg: 90 * k, color: col, color2: '#ffffff', shape: 'orb', size: 0.6, moveId: 'BA', style: 8 }); sfxPlay('fire'); }
    if (m.ceroMini) castAbility(this, { id: 'cero_mini', name: 'Cero', silent: true, gameplay: { type: 'beam', damage: 150, range: 24, radius: 1.1, duration: 0.35, hits: 2 }, vfx: { color: col, color2: '#ffffff', shape: 'beam' } });
    if (m.arrowsBurst) { for (let i = 0; i < m.arrowsBurst; i++) spawnProjectile({ owner: this, pos: origin.clone(), dir: aim().applyAxisAngle(new THREE.Vector3(0, 1, 0), (i - (m.arrowsBurst - 1) / 2) * 0.12), speed: 75, range: 40, radius: 0.5, dmg: 34 * k, color: col, color2: '#ffffff', shape: 'arrows', size: 1, moveId: 'AB', style: 5, homing: 3 }); sfxPlay('arrow'); }
    if (m.rain) castAbility(this, { id: 'licht_regen_mini', name: 'Licht Regen', silent: true, gameplay: { type: 'aoe', damage: 160, hits: 6, radius: 5, range: 20 }, vfx: { color: col, shape: 'arrows' } });
  }
  fireArrows(m) {
    const n = (m.arrows || 1) * (this.release === 2 ? 3 : this.release === 1 ? 2 : 1);
    const origin = this.center(new THREE.Vector3()).add(new THREE.Vector3(Math.sin(this.yaw) * 0.6, 0.2, Math.cos(this.yaw) * 0.6));
    for (let i = 0; i < n; i++) {
      const spread = (i - (n - 1) / 2) * 0.09;
      let dir;
      if (G.lock && !G.lock.dead) dir = G.lock.center(new THREE.Vector3()).sub(origin).normalize(); else dir = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
      spawnProjectile({ owner: this, pos: origin.clone(), dir, speed: m.big ? 60 : 75, range: 50, radius: m.big ? 1.2 : 0.5, dmg: m.dmg, color: this.custom.colors.glow, color2: '#ffffff', shape: 'arrows', size: m.big ? 2 : 1, moveId: m.id, style: m.style, homing: (G.lock || m.homing) && !m.big ? 4 : 0, pierce: !!m.big, launch: m.big ? 2 : 0 });
    }
    sfxPlay('arrow');
  }
  groundWave(m) {
    const origin = this.pos.clone().add(new THREE.Vector3(Math.sin(this.yaw) * 1.2, 0.8, Math.cos(this.yaw) * 1.2));
    const ws = m.waveSize || 1; spawnProjectile({ owner: this, pos: origin, dir: new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), speed: 28, range: 14 + 6 * (ws - 1), radius: 1.8 * ws, dmg: m.dmg * (this.release ? 0.8 * this.dmgMult() : 1), color: this.custom.colors.glow, color2: '#ffffff', shape: 'crescent', size: 0.8 * ws, moveId: m.id + 'W', style: m.style, pierce: true, flat: true });
    sfxPlay('getsuga');
  }
  helmImpact(m) {
    impactFrame(3); shake(0.5); sfxPlay('hitHeavy');
    ring(this.pos.clone().setY(0.1), '#ffffff', 5, 0.35); crater(this.pos.clone(), 2.2);
    const targets = G.enemies.filter((e) => !e.dead && e.pos.distanceTo(this.pos) < 3.5 + e.radius);
    for (const e of targets) this.applyHit(e, { ...m, id: 'HS', lift: 2.5 }, targets.length - 1);
    this.move = { ...m, track: [[0, 'land'], [18, 'idle']], s: 0, a: 0, r: 18, cancelA: 12, cancelS: 10, helm: false, dmg: 0 }; this.mf = 0;
  }
  // ---------------- special & abilities ----------------
  special() {
    const p = this.custom.power || {};
    const rel = this.release;
    if (this.race === 'soul_reaper') {
      if (rel === 2) return this.castInline(bankaiSpecial(p, this));
      if (rel === 1) return this.castInline(shikaiSpecial(p, this));
      return this.castInline({ id: 'sr_crescent_wave', name: 'Crescent Wave', kanji: '月牙', cost: 14, cd: 0.9, type: 'projectile', dmg: 110, color: this.custom.colors.glow, shape: 'crescent', speed: 34, range: 26, radius: 1.6, size: 0.75, hits: 2, pose: 's4b' });
    }
    if (this.race === 'quincy') {
      if (rel === 2) return this.castInline({ id: 'q_licht_regen', name: 'Licht Regen', kanji: '光の雨', cost: 25, cd: 3, type: 'aoe', dmg: 320, hits: 10, radius: 9, range: 25, color: this.custom.colors.glow, shape: 'arrows', pose: 'bowLoose' });
      if (rel === 1) return this.castInline({ id: 'q_arrow_rain', name: 'Heilig Pfeil: Regen', kanji: '神聖滅矢', cost: 18, cd: 1.6, type: 'aoe', dmg: 220, hits: 8, radius: 6.5, range: 22, color: this.custom.colors.glow, shape: 'arrows', pose: 'bowLoose' });
      return this.castInline({ id: 'q_arrow_storm', name: 'Heilig Pfeil: Sturm', kanji: '神聖滅矢', cost: 12, cd: 0.8, type: 'projectile', dmg: 170, count: 7, color: this.custom.colors.glow, shape: 'arrows', speed: 85, range: 50, pose: 'bowLoose' });
    }
    // hollow
    if (rel === 2) return this.castInline({ id: 'h_lanza', name: 'Lanza del Relámpago', kanji: '雷霆の槍', cost: 30, cd: 3, type: 'projectile', dmg: 420, color: this.custom.colors.glow, shape: 'bolt', speed: 70, range: 60, radius: 1.6, size: 2.2, explode: 6, pose: 'launchB' });
    if (rel === 1) return this.castInline({ id: 'h_gran_rey', name: 'Gran Rey Cero', kanji: '王虚の閃光', cost: 30, cd: 3, type: 'beam', dmg: 380, color: this.custom.colors.glow, color2: '#ffffff', range: 45, radius: 2.4, pose: 'release', castTime: 0.3 });
    if (this.res >= 25) return this.castInline({ id: 'h_cero', name: 'Cero', kanji: '虚閃', cost: 18, cd: 1.4, type: 'beam', dmg: 190, color: this.custom.colors.glow, color2: '#ffffff', range: 38, radius: 1.4, pose: 'release', castTime: 0.28 });
    return this.castInline({ id: 'h_bala', name: 'Bala', kanji: '虚弾', cost: 0, cd: 0.3, type: 'projectile', dmg: 40, color: this.custom.colors.glow, shape: 'orb', speed: 60, range: 30, radius: 0.6, size: 0.6, pose: 'punchB' });
  }
  castSlot(i) {
    const id = this.profile.equipped[i]; if (!id) return false;
    const a = byId[id]; if (!a) return false;
    this._slot = i;
    const ok = this.castData(a);
    // kidō: keep holding the key to recite the full incantation (stronger); a tap is eishōhaki
    if (ok && isKido(a) && Input.held['w' + i] && this.onGround) { this.state = 'chant'; this.mf = 0; this.chantA = a; emit('chant', { a, lines: chantLines(a), k: 0, start: true }); }
    this._slot = -1;
    return ok;
  }
  castData(a) {
    if ((this.cooldowns[a.id] || 0) > 0) { return false; }
    const cost = Math.min(a.cost?.amount || 0, this.maxRes * 0.6);
    if (a.cost?.resource === 'hp') { if (this.hp <= cost) return false; this.hp -= cost; }
    else if (this.race === 'hollow' ? this.res < cost * 0.6 : this.res < cost) { sfxPlay('ui'); return false; }
    else this.res -= this.race === 'hollow' ? cost * 0.6 : cost;
    this.cooldowns[a.id] = Math.max(0.3, a.cooldown || 1);
    this.state = 'cast'; this.mf = 0; this.castAbility = a; this.castFired = false;
    this.castFrames = Math.round(Math.min(1.2, Math.max(0.15, a.gameplay?.castTime ?? 0.3)) * 60);
    if (G.lock && !G.lock.dead) this.yaw = yawTo(this.pos, G.lock.pos);
    emit('cast', a);
    return true;
  }
  castInline(o) {
    // inline race specials share the data executor with a synthetic ability record
    const a = { id: o.id, name: o.name, kanji: o.kanji || '', cost: { resource: 'reiatsu', amount: o.cost }, cooldown: o.cd, gameplay: { type: o.type, damage: o.dmg, speed: o.speed, range: o.range, radius: o.radius, duration: o.duration, hits: o.hits || 1, element: o.element || 'spirit', status: o.status || 'none', castTime: o.castTime ?? 0.18 }, vfx: { color: o.color, color2: o.color2 || '#ffffff', shape: o.shape || 'orb' }, inline: o };
    return this.castData(a);
  }
  tickCast() {
    const a = this.castAbility; this.mf++;
    const pose = a.inline?.pose || (a.gameplay.type === 'melee' ? 's4b' : a.gameplay.type === 'buff' || a.gameplay.type === 'heal' ? 'charge' : this.wclass === 'bow' ? 'bowLoose' : 'cast');
    applyPose(this.char, this.mf < this.castFrames ? lerpPose(POSES.charge, POSES[pose], Math.min(1, this.mf / this.castFrames)) : POSES[pose]);
    this.vel.x *= 0.8; this.vel.z *= 0.8; this.physics(this.onGround ? 1 : 0.2);
    if (!this.castFired && this.mf >= this.castFrames) { this.castFired = true; castAbility(this, a); }
    if (this.castFired && this.mf >= this.castFrames + 3 && this.buf.peek(['dash'], G.frame, BUFFER.move)) { this.buf.take(['dash'], G.frame, BUFFER.move); this.startDash(); return; }
    if (this.castFired && this.mf >= this.castFrames + 8 && this.tryActions(false)) return;
    if (this.mf >= this.castFrames + 22) this.state = 'neutral';
  }
  tickChant() {
    const a = this.chantA; this.mf++;
    const k = Math.min(1, this.mf / CHANT_F);
    applyPose(this.char, lerpPose(POSES.charge, POSES.cast, Math.min(1, this.mf / 20)));
    this.vel.x *= 0.7; this.vel.z *= 0.7; this.physics(1);
    const t = this.aimTarget(); if (t) this.yaw += angleDiff(yawTo(this.pos, t.pos), this.yaw) * 0.2;
    if (this.mf % 12 === 0) ring(this.pos.clone().setY(this.pos.y + 0.05), a.vfx?.color || this.custom.colors.glow, 1.2 + k * 1.2, 0.4, true, 0.05);
    emit('chant', { a, k });
    const slot = this.profile.equipped.indexOf(a.id);
    const held = slot >= 0 && (Input.held['w' + slot] || (Input.held.wheel && Input.held[['light', 'heavy', 'special', 'jump'][slot]]));
    if (!held || this.mf >= CHANT_F) {
      const full = this.mf >= CHANT_F, pow = this.mf < 14 ? 1 : 1 + 0.6 * k;
      const g = { ...a.gameplay, damage: (a.gameplay?.damage || 60) * pow, radius: (a.gameplay?.radius || 0) ? a.gameplay.radius * (1 + 0.25 * (pow - 1)) : a.gameplay?.radius, duration: (a.gameplay?.duration || 0) * pow || a.gameplay?.duration };
      const a2 = { ...a, gameplay: g, inline: { ...(a.inline || {}), size: full ? 1.6 : undefined } };
      emit('chant', { a, k, done: true, full, abandoned: this.mf < 14 });
      if (full) { slowmo(0.5, 0.25); fovPunch(4); this.style.bonus('counter'); emit('style'); }
      this.state = 'cast'; this.castAbility = a2; this.castFrames = 1; this.mf = 0; this.castFired = false;
    }
  }
  // ---------------- counters & finishers ----------------
  counterStrike() {
    const t = this.counterSrc && !this.counterSrc.dead && this.counterSrc.pos.distanceTo(this.pos) < 12 ? this.counterSrc : this.aimTarget();
    this.counterUntil = -1;
    if (t) {
      afterimage(this.char, this.custom.colors.glow, 0.35);
      const back = new THREE.Vector3(Math.sin(t.yaw), 0, Math.cos(t.yaw)).multiplyScalar(-(t.radius + 1.1));
      this.pos.copy(t.pos).add(back); this.pos.y = Math.max(this.pos.y, groundAt(this.pos.x, this.pos.z, this.pos.y + 1)); collide(this.pos, this.radius);
      sfxPlay(this.race === 'hollow' ? 'sonido' : 'step');
    }
    this.startMove(this.moves.counter); this.invuln = 20;
    this.style.bonus('counter'); emit('style'); emit('styleEvent', { kind: 'counter', move: 'CT', variety: 1, label: 'COUNTER' });
    if (G.witchT <= 0) slowmo(0.45, 0.4);
  }
  finisher(e) {
    G.finishable = null; G.finishing = e;
    const p = this; const col = this.custom.colors.glow;
    G.mode = 'cutscene'; this.state = 'finisher'; e.hitstun = 999; e.attacking = false; e.attackActive = false; e.releaseToken && e.releaseToken();
    const dir = new THREE.Vector3().subVectors(e.pos, this.pos).setY(0).normalize();
    const side = new THREE.Vector3(dir.z, 0, -dir.x);
    const start = this.pos.clone(), through = e.pos.clone().addScaledVector(dir, e.radius + 2.2);
    through.y = groundAt(through.x, through.z, e.pos.y + 1);
    this.yaw = Math.atan2(dir.x, dir.z);
    const name = this.race === 'soul_reaper' ? 'Senka' : this.race === 'quincy' ? 'Heilig Pfeil: Zerstörung' : 'Garra de la Pantera';
    emit('finisherCard', { name, color: col });
    letterboxFX(true);
    cine([
      { dur: 0.5, fov: [34, 30], ease: 'out', dof: { focus: 2.4, aperture: 0.7 },
        pose: (k) => ({ pos: start.clone().addScaledVector(side, 2.3 - k * 0.3).addScaledVector(dir, 0.6).setY(start.y + 1.35), look: start.clone().setY(start.y + 1.3).addScaledVector(dir, 0.4) }),
        onStart: () => { applyPose(p.char, POSES.guard); setFace(p.char, 'angry'); p.syncVisual(); sfxPlay('charge'); FX.monoTarget = 0.35; },
        onTick: (t, k) => { applyPose(p.char, lerpPose(POSES.guard, POSES.s4a, Math.min(1, k * 1.4))); } },
      { dur: 0.22, fov: 58, ease: 'linear',
        pose: (k) => ({ pos: e.pos.clone().addScaledVector(dir, -1.5 - e.radius).addScaledVector(side, -3.2).setY(e.pos.y + 0.6), look: e.pos.clone().setY(e.pos.y + 1).addScaledVector(dir, k * 2) }),
        onStart: () => {
          afterimage(p.char, col, 0.5); p.pos.copy(through); p.syncVisual(); applyPose(p.char, POSES.s4b);
          impactFrame(3); sfxPlay('swingHeavy'); FX.speedTarget = 0.9;
          slashLine(e.center(new THREE.Vector3()), dir, col);
        } },
      { dur: 0.95, fov: [40, 46], ease: 'out', roll: [0.05, 0],
        pose: (k) => { const o = e.pos.clone().lerp(through, 0.5); const a = Math.atan2(side.x, side.z) + 0.6 - k * 0.7; return { pos: new THREE.Vector3(o.x + Math.sin(a) * (4.8 + k), o.y + 1.1 + k * 0.4, o.z + Math.cos(a) * (4.8 + k)), look: o.clone().setY(o.y + 1.1) }; },
        onStart: () => { FX.speedTarget = 0; FX.monoTarget = 0; this.yaw = Math.atan2(dir.x, dir.z); p.syncVisual(); },
        onTick: (t) => { if (t > 0.28 && !e.dead) { G.finishing = null; damageEnemy(e, e.hp + 1, { heavy: true, finisher: true, dir: p.yaw, push: 1 }); impactFrame(5); shake(0.9); sfxPlay('hitHeavy'); } } },
    ], { onDone: () => {
      G.finishing = null; if (!e.dead) damageEnemy(e, e.hp + 1, { heavy: true, finisher: true, dir: p.yaw });
      G.mode = 'play'; this.state = 'neutral'; this.invuln = 30; letterboxFX(false); FX.monoTarget = 0; FX.speedTarget = 0;
      this.style.bonus('finisher'); emit('style'); this.awaken = Math.min(100, this.awaken + 12);
    } });
  }
  // ---------------- release ----------------
  tryRelease() {
    if (this.release > 0) { // second press while released: release ultimate
      if (this.awaken >= 35 && this.state !== 'release') { this.awaken -= 35; this.ultimate(); }
      return;
    }
    if (this.awaken < 100 || G.mode !== 'play') { return; }
    const lvl = this.profile.level;
    const cap = this.profile.releaseMax ?? 2; // progression.js gates release stages through the skill tree
    const tier = Math.min(cap, lvl >= RELEASE_LEVEL[1] ? 2 : lvl >= RELEASE_LEVEL[0] ? 1 : 0);
    this.releaseCine(tier);
  }
  // Release presentation: a skippable cinematic cut-in, <= 2.2 s total. The transformation itself
  // happens at the cut (shot 2 onStart) and always runs, even when the player skips.
  releaseCine(tier) {
    const p = this, pw = this.custom.power || {}, info = RACE_INFO[this.race], col = this.custom.colors.glow;
    const card = releaseCard(this, tier);
    G.mode = 'cutscene'; this.state = 'release'; this.move = null; this.vel.set(0, 0, 0); endWitch();
    emit('releaseStart', { tier, player: this, ...card });
    const c = () => this.pos;
    const fwd = () => new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    letterboxFX(true); setMusic({ release: true });
    const shots = [
      // 1. close-up: hand / face, low angle, push in, the call
      { dur: tier ? 0.62 : 0.45, fov: [30, 25], ease: 'out', dof: { focus: 1.3, aperture: 0.8 },
        pose: (k) => { const f = fwd(), sd = new THREE.Vector3(f.z, 0, -f.x); const o = c(); return { pos: o.clone().addScaledVector(f, 2.5 - k * 0.5).addScaledVector(sd, 0.9).setY(o.y + 1.15 + k * 0.1), look: o.clone().setY(o.y + 1.45).addScaledVector(sd, -0.35) }; },
        onStart: () => { applyPose(p.char, POSES.charge); setFace(p.char, 'shout'); p.syncVisual(); FX.monoTarget = 0.75; sfxPlay('charge'); emit('releaseCard', card); aura(p, col, 0.8, 1.2); },
        onTick: (t, k) => applyPose(p.char, lerpPose(POSES.charge, POSES.release, k)) },
      // 2. the release: white-out cut, reiatsu pillar, transformation
      { dur: 0.48, fov: [62, 56], ease: 'expoOut', roll: [-0.12, -0.04],
        pose: (k) => { const f = fwd(); const o = c(); return { pos: o.clone().addScaledVector(f, 2.4 + k * 3.2).setY(o.y + 0.35), look: o.clone().setY(o.y + 2.2 + k * 0.4) }; },
        onStart: () => {
          FX.monoTarget = 0; impactFrame(4); shake(1); sfxPlay('choirHit'); FX.chroma = 3;
          p.beginRelease(tier);
          pillar(p.pos.clone(), col, 1.1, 40, 0.6); ring(p.pos.clone().setY(p.pos.y + 0.2), col, 14, 0.8);
          burst(p.center(new THREE.Vector3()), col, 46, 16, 1.0, 0.2); burst(p.center(new THREE.Vector3()), '#ffffff', 20, 12, 0.6, 0.12);
          for (const e of G.enemies) if (!e.dead && e.pos.distanceTo(p.pos) < 10) { e.vel.add(e.pos.clone().sub(p.pos).setY(0).normalize().multiplyScalar(14 / (e.mass || 1))); e.hitstun = Math.max(e.hitstun, 40); }
          applyPose(p.char, POSES.release); setFace(p.char, 'release'); p.syncVisual();
        } },
      // 3. reveal: slow orbit pull-out on the transformed fighter
      { dur: tier ? 0.95 : 0.55, fov: [44, 52], ease: 'inOut',
        pose: (k) => { const o = c(); const a = p.yaw + 0.9 - k * 1.3, r = 3.2 + k * 1.6; return { pos: new THREE.Vector3(o.x + Math.sin(a) * r, o.y + 1.2 + k * 0.6, o.z + Math.cos(a) * r), look: o.clone().setY(o.y + 1.3) }; },
        onStart: () => { applyPose(p.char, POSES.taunt); p.syncVisual(); },
        onTick: (t, k) => { applyPose(p.char, lerpPose(POSES.release, POSES.taunt, Math.min(1, k * 1.5))); p.syncVisual(); } },
    ];
    cine(shots, { onDone: () => {
      G.mode = 'play'; this.state = 'neutral'; letterboxFX(false); FX.monoTarget = 0; setMusic({ release: false });
      const moveset = (RELEASE_DESC[this.race] || [])[tier] || [];
      emit('releaseEnd', { tier, moveset });
      if (moveset.length) emit('toast', { text: moveset.join(' · '), small: true });
    } });
  }
  beginRelease(tier) {
    if (tier === 0) { this.buffs.burst = { t: 15, fx: aura(this, this.custom.colors.glow, 15) }; this.awaken = 0; emit('toast', { text: 'Reiatsu Burst' }); return; }
    this.release = tier; this.awaken = 100;
    setRim(this.char, this.custom.colors.glow, tier === 2 ? 2.5 : 1.4);
    this.releaseAura = aura(this, this.custom.colors.glow, 9999, tier === 2 ? 1.4 : 1.1);
    this.applyReleaseLook(tier);
    this.applyForm(false);
    this.maxHpBefore = this.maxHp; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.25);
    if (tier === 2) {
      const p = this.custom.power || {};
      // domain: world-state overwrite around the player
      const col = this.custom.colors.glow;
      this.domain = dome(this.pos.clone(), col, 25, 20, 0.12);
      FX.grade.set(col); FX.gradeTarget = 0.35;
      ring(this.pos.clone(), col, 25, 1.2);
    }
    setMusic({ intensity: 6 });
    emit('hp'); emit('style');
  }
  applyReleaseLook(tier) {
    const J = this.char.joints; const glowM = toonMat(this.custom.colors.glow, { emissive: this.custom.colors.glow, emissiveIntensity: 1.5, unique: true });
    const add = (parent, mesh) => { mesh.userData.releasePart = true; parent.add(mesh); };
    const p = this.custom.power || {};
    if (this.race === 'quincy') {
      // Heiligenschein halo + wings of light
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 24), glowM); halo.position.set(0, 0.42, -0.05); halo.rotation.x = Math.PI / 2.4; add(J.head, halo);
      if (tier === 2) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.4 - k * 0.3), toonMat(this.custom.colors.glow, { emissive: this.custom.colors.glow, emissiveIntensity: 1.2, transparent: true, opacity: 0.75, side: THREE.DoubleSide, unique: true })); w.position.set(s * (0.45 + k * 0.25), 0.25 - k * 0.15, -0.25); w.rotation.set(0.2, s * 0.6, s * (0.5 + k * 0.25)); add(J.chest, w); }
    } else if (this.race === 'hollow') {
      // resurrección: mask regrows into horns, bone armour, tail
      const mb = this.char.mats.mask_bone || toonMat(this.custom.colors.mask_bone);
      for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.04, tier === 2 ? 0.5 : 0.32, 6), mb); h.position.set(0.09 * s, 0.3, 0); h.rotation.z = -0.5 * s; add(J.head, h); }
      for (const s of ['L', 'R']) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.28, 6), mb); arm.position.y = -0.13; add(J['forearm.' + s], arm); }
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 1.2, 6), mb); tail.position.set(0, -0.2, -0.3); tail.rotation.x = -2.2; add(J.hips, tail);
      if (tier === 2) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.8), toonMat('#0b0a10', { side: THREE.DoubleSide, unique: true })); w.position.set(s * 0.7, 0.3, -0.3); w.rotation.set(0.3, s * 0.4, s * 0.7); add(J.chest, w); }
    } else {
      if (tier === 2) {
        // Bankai coat flare (black, red lining) and shoulder reiatsu flames
        const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.45, 1.1, 12, 1, true), toonMat('#0e0d12', { side: THREE.DoubleSide, unique: true })); coat.position.y = -0.3; coat.scale.z = 0.8; add(J.chest, coat);
        const lin = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.44, 1.08, 12, 1, true), toonMat('#a3121b', { side: THREE.BackSide, unique: true })); lin.position.y = -0.3; lin.scale.z = 0.79; add(J.chest, lin);
      }
      const tassel = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.35, 0.02), glowM); tassel.position.set(0, 0.0, 0.08); add(J.weapon, tassel);
    }
  }
  endRelease() {
    this.release = 0; this.awaken = 0;
    if (this.releaseAura) this.releaseAura.dead = true;
    if (this.domain) { this.domain.dead = true; this.domain = null; }
    setRim(this.char, '#000000', 0);
    this.char.root.traverse((o) => { if (o.userData.releasePart) o.parent && (o.userData.kill = true); });
    const kill = []; this.char.root.traverse((o) => { if (o.userData.kill) kill.push(o); }); kill.forEach((o) => o.parent.remove(o));
    this.applyForm(false);
    FX.gradeTarget = World.realm === 'hell' ? 0.1 : World.realm === 'hueco' ? 0.2 : 0; FX.grade.set(World.realm === 'hell' ? '#ff8a7a' : World.realm === 'hueco' ? '#e8eaff' : '#ffffff');
    emit('style');
  }
  ultimate() {
    const pw = this.custom.power || {};
    const name = this.race === 'soul_reaper' ? (this.release === 2 ? (pw.bankaiName || 'Bankai') + ': ' + (pw.ultName || 'Final Getsuga') : 'Getsuga Tenshō') : this.race === 'quincy' ? (this.release === 2 ? 'Sklaverei: Heilig Pfeil Storm' : 'Licht Regen') : (this.release === 2 ? 'Cero Oscuras' : 'Gran Rey Cero');
    emit('ultimateStart', { name, player: this });
    const p = this, col = this.custom.colors.glow;
    G.mode = 'cutscene'; letterboxFX(true);
    const tgt = this.aimTarget(); if (tgt) this.yaw = yawTo(this.pos, tgt.pos);
    const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), sd = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const fire = () => {
      G.mode = 'play'; letterboxFX(false); slowmo(0.35, 0.9);
      const col = this.custom.colors.glow;
      const dmg = this.release === 2 ? 900 : 520;
      if (this.race === 'quincy') castAbility(this, { id: 'ult', name, gameplay: { type: 'aoe', damage: dmg / 8, hits: 8, radius: 10, range: 30 }, vfx: { color: col, shape: 'arrows' } });
      else if (this.race === 'hollow') castAbility(this, { id: 'ult', name, gameplay: { type: 'beam', damage: dmg, range: 60, radius: 4 }, vfx: { color: this.release === 2 ? '#1a0f24' : col, color2: col, shape: 'beam' } });
      else castAbility(this, { id: 'ult', name, gameplay: { type: 'projectile', damage: dmg, speed: 40, range: 60, radius: 4, hits: 4 }, vfx: { color: this.release === 2 ? '#0b0a10' : col, color2: this.release === 2 ? '#c8102e' : '#ffffff', shape: 'crescent' }, inline: { size: 2.6, pierce: true } });
      impactFrame(5); shake(0.8);
    };
    cine([
      { dur: 0.55, fov: [28, 24], ease: 'out', dof: { focus: 1.2, aperture: 0.8 },
        pose: (k) => { const o = p.pos; return { pos: o.clone().addScaledVector(fwd, 1.5 - k * 0.3).addScaledVector(sd, -0.5).setY(o.y + 1.6), look: o.clone().setY(o.y + 1.55) }; },
        onStart: () => { applyPose(p.char, POSES.charge); setFace(p.char, 'shout'); p.syncVisual(); sfxPlay('taiko'); emit('ultimateCard', { name, color: col }); FX.monoTarget = 0.5; } },
      { dur: 1.0, fov: [56, 64], ease: 'out',
        pose: (k) => { const o = p.pos; return { pos: o.clone().addScaledVector(fwd, -3.6 - k * 1.5).addScaledVector(sd, 1.6).setY(o.y + 1.8 + k * 0.6), look: o.clone().addScaledVector(fwd, 8).setY(o.y + 1.2) }; },
        onStart: () => { FX.monoTarget = 0; fire(); } },
    ], { onDone: (skipped) => { if (G.mode === 'cutscene') { G.mode = 'play'; letterboxFX(false); } } });
  }
  // ---------------- physics & visuals ----------------
  physics(gscale) {
    const dt = 1 / 60;
    if (!this.onGround) this.vel.y -= GRAV * gscale * dt;
    this.pos.addScaledVector(this.vel, dt);
    const g = groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (this.pos.y <= g) {
      if (!this.onGround && this.vel.y < -6) sfxPlay('land');
      this.pos.y = g; if (this.vel.y < 0) this.vel.y = 0;
      if (!this.onGround) { this.onGround = true; this.airJumps = 1; this.airDash = 1; this.reishiStand = false; if (this.flying) this.flying = false; }
    } else if (this.pos.y > g + 0.05) this.onGround = false;
    if (this.pos.y > 120) this.pos.y = 120;
    collide(this.pos, this.radius);
  }
  animate(kind) {
    this.animF++;
    if (kind === 'sprint') { this.locoPhase += 0.36; applyPose(this.char, lerpPose(POSES.dash, lerpPose(POSES.run1, POSES.run2, (Math.sin(this.locoPhase) + 1) / 2), 0.45)); }
    else if (kind === 'run') { this.locoPhase += 0.22 * Math.min(1.4, Math.hypot(this.vel.x, this.vel.z) / 7); applyPose(this.char, lerpPose(POSES.run1, POSES.run2, (Math.sin(this.locoPhase) + 1) / 2)); }
    else if (kind === 'fly') applyPose(this.char, POSES.dash);
    else if (kind === 'hover') applyPose(this.char, lerpPose(POSES.air, POSES.idle, 0.5 + 0.2 * Math.sin(this.animF * 0.05)));
    else if (kind === 'air') applyPose(this.char, POSES.air);
    else if (kind === 'fall') applyPose(this.char, POSES.fall);
    else { const t = (Math.sin(this.animF * 0.05) + 1) / 2; applyPose(this.char, lerpPose(POSES.idle, G.combatT > 0 ? POSES.guard : POSES.idle, G.combatT > 0 ? 0.45 + t * 0.1 : t * 0.05)); }
  }
  syncVisual() {
    const r = this.char.root; r.position.copy(this.pos); r.rotation.y = this.yaw;
    if (this.faceT > 0) { this.faceT -= 1 / 60; if (this.faceT <= 0) setFace(this.char, this.release ? 'release' : this.hp < this.maxHp * 0.25 ? 'hurt' : 'neutral'); }
    r.traverse((o) => { if (o.userData.sway) o.rotation.x = Math.sin(G.time * 6 + o.id) * 0.08 + Math.min(0.6, Math.hypot(this.vel.x, this.vel.z) * 0.05); });
    if (this.domain) this.domain.obj.position.copy(this.pos);
  }
}

// ---------------- kidō incantations ----------------
// Hold a kidō's key to recite the full incantation (≈1.3 s, up to +60% power); tap to fire it
// without one (eishōhaki). The chant text is ORIGINAL writing in the style of Bleach incantations.
export const CHANT_F = 78;
export function isKido(a) { return !!a && (a.category === 'hado' || a.category === 'bakudo' || /^(hado|bakudo)_/.test(a.id || '')); }
const CH_HADO = ['Ash of the sixfold altar, gather in my palm', 'Thunder asleep in the iron bell, wake', 'O mask of blood and bone, remember your hunger', 'Wheel of the southern star, turn on the guilty', 'Let the cracked sky drink the tide of embers', 'Scatter, crows of the thousand gates', 'The pale moon bleeds; its light becomes a blade', 'Sever the silence, bind the roar of the dead'];
const CH_BAKU = ['Iron chain of the northern well, coil and hold', 'Six hands of the quiet shrine, close upon the sinner', 'Seal the river, seal the wind, seal the breath', 'Ring of white rope, tighten with the turning hour', 'Stone of the empty heavens, fall and pin', 'Shadow of the lantern, nail the wanderer to the earth'];
export function chantLines(a) {
  const pool = a.category === 'bakudo' || /^bakudo/.test(a.id) ? CH_BAKU : CH_HADO;
  let h = 0; for (const c of a.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const L = []; for (let i = 0; i < 3; i++) L.push(pool[(h + i * 3) % pool.length]);
  return [...L, a.name + '!'];
}

// ---------------- presentation helpers ----------------
export function letterboxFX(on) { FX.letterbox = on ? 1 : 0; document.body.classList.toggle('cine', !!on); emit('letterbox', !!on); }
const REL_KANJI = { soul_reaper: ['霊圧', '始解', '卍解'], quincy: ['霊圧', '最終形態', '完聖体'], hollow: ['霊圧', '帰刃', '刀剣解放 第二階層'] };
const REL_WORD = { soul_reaper: ['REIATSU BURST', 'SHIKAI', 'BANKAI'], quincy: ['REIATSU BURST', 'LETZT STIL', 'VOLLSTÄNDIG'], hollow: ['REIATSU BURST', 'RESURRECCIÓN', 'SEGUNDA ETAPA'] };
export function releaseCard(p, tier) {
  const pw = p.custom.power || {};
  const name = tier === 0 ? '' : tier === 1 ? (pw.spiritName || pw.shikaiName || '') : (pw.bankaiName || pw.vollName || pw.spiritName || '');
  const call = tier === 0 ? '' : tier === 1 ? (p.race === 'quincy' ? 'Letzt Stil.' : pw.releaseLine || (p.race === 'hollow' ? 'Kiss, ' + (pw.spiritName || 'Gula') + '.' : '')) : p.race === 'soul_reaper' ? 'Bankai.' : p.race === 'quincy' ? 'Vollständig.' : 'Segunda Etapa.';
  return { tier, race: p.race, kanji: REL_KANJI[p.race][tier], word: REL_WORD[p.race][tier], name, call, color: pw.color || p.custom.colors.glow };
}
// a long ink-and-light slash plane through a point (finishers)
export function slashLine(c, dir, col) {
  const g = new THREE.Group();
  const mk = (w, color, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(9, w), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.userData.noOutline = true; g.add(m); return m; };
  const a = mk(0.5, col, 0.7), b = mk(0.12, '#ffffff', 1);
  g.position.copy(c); g.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI / 2; g.rotation.z = 0.35;
  addFx(g, 0.6, (k) => { g.scale.set(0.2 + Math.min(1, k * 6) * 0.8, 1 - k * 0.9, 1); a.material.opacity = 0.7 * (1 - k); b.material.opacity = 1 - k; });
}

// ---------------- shared hit application on enemies ----------------
export function damageEnemy(e, dmg, o = {}) {
  if (e.dead) return;
  if (e.negacion) return;
  e.hp -= dmg; G.stats.dmg += dmg; G.combatT = 6;
  e.lastHitT = G.time; e.flash = 4;
  const c = e.center(new THREE.Vector3());
  hitSpark(c, o.color || '#ffffff', o.heavy ? 1.4 : 1, !!o.heavy);
  sfxPlay(o.heavy ? 'hitHeavy' : 'hit');
  emit('damage', { pos: c.clone(), dmg, crit: o.crit });
  if (!o.kind && o.stun !== 0) emit('hit', { target: e, pos: c.clone(), dmg, kind: 'special', heavy: !!o.heavy, finisher: !!o.finisher, launcher: false, air: !e.onGround, combo: G.player ? G.player.comboHits : 0 });
  if (e.maxPoise > 0) { e.poise -= o.poise || 8; if (e.poise <= 0 && !e.staggered) { e.staggered = true; e.hitstun = 90; e.poise = e.maxPoise; impactFrame(4); } }
  const armored = e.maxPoise > 0 && !e.staggered && e.hitstun <= 0 && !o.heavy;
  if (!armored && !e.immovable) {
    e.hitstun = Math.max(e.hitstun, hitstun(o.stun || 22, G.player ? G.player.comboHits : 0));
    e.attacking = false; e.attackActive = false;
    const dir = new THREE.Vector3(Math.sin(o.dir ?? 0), 0, Math.cos(o.dir ?? 0));
    if (o.launch && e.mass < 3) {
      const decay = Math.max(0.2, 1 - e.juggle * 0.06);
      e.vel.y = Math.sqrt(2 * GRAV * Math.max(0.5, o.launch)) * decay * (e.onGround ? 1 : 0.55) + (e.onGround ? 0 : 1.5);
      e.onGround = false; e.launched = true;
    } else if (!e.onGround && e.mass < 3) {
      e.vel.y = Math.max(e.vel.y, 1.8 * Math.max(0.2, 1 - e.juggle * 0.06)); // keep them floating during air combos
    }
    if (!e.onGround) { e.juggle++; if (e.juggle > 40) e.vel.y = -10; }
    if (o.spike && !e.onGround) e.vel.y = -22;
    e.vel.x = dir.x * (o.push || 1.5) / Math.max(1, e.mass); e.vel.z = dir.z * (o.push || 1.5) / Math.max(1, e.mass);
    if (o.wallbounce) { e.vel.multiplyScalar(2.5); e.wallbounce = true; }
  }
  if (o.status && o.status !== 'none') { e.status[o.status] = (o.statusT || 2.5); if (o.status === 'bind' || o.status === 'freeze') chains(e, o.status === 'freeze' ? '#bfe9ff' : '#ffd36a', o.statusT || 2.5); }
  if (e.hp <= 0) killEnemy(e, o);
}
export function killEnemy(e, o = {}) {
  e.dead = true; e.hp = 0; G.stats.kills++;
  const p = G.player;
  if (p) { p.style.bonus(e.onGround ? 'kill' : 'airKill'); emit('style'); emit('styleEvent', { kind: e.onGround ? 'kill' : 'airKill', move: 'kill', variety: 1, label: e.onGround ? 'PURIFIED' : 'AIR KILL' }); p.awaken = Math.min(100, p.awaken + 6); if (p.race === 'hollow') { p.res = Math.min(p.maxRes, p.res + 15); p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.03); emit('hp'); } }
  hitSpark(e.center(new THREE.Vector3()), '#ffffff', 1.6, true);
  if (G.lock === e) G.lock = null;
  if (G.soft === e) G.soft = null;
  // kill-cam: the last enemy nearby, or anything boss-sized, gets slow motion + an orbit shot
  const others = G.enemies.some((o) => o !== e && !o.dead && p && o.pos.distanceTo(p.pos) < 35);
  const big = e.T && (e.T.boss || e.bossBar || e.type === 'menos' || e.type === 'brute' || e.type === 'espada');
  if (!o.finisher && p && G.mode === 'play' && (big || !others) && !cineActive()) killCam(e, big);
  e.dissolve && e.dissolve(o);
  emit('kill', e);
}

export function killCam(e, big) {
  const p = G.player; const c = e.center(new THREE.Vector3());
  slowmo(big ? 0.15 : 0.25, big ? 1.1 : 0.7); impactFrame(big ? 4 : 2); shake(big ? 0.8 : 0.4);
  const dir = new THREE.Vector3().subVectors(e.pos, p.pos).setY(0).normalize();
  const a0 = Math.atan2(dir.z, -dir.x);
  const mid = p.pos.clone().lerp(e.pos, 0.6);
  const r = Math.max(4.5, (e.height || 2) * (big ? 1.4 : 1.6));
  // the shot runs in real time while the simulation keeps going in slow motion
  cine([orbitShot(mid, { r0: r, r1: r * 1.12, h0: Math.min(6, (e.height || 2) * 0.55), h1: Math.min(7, (e.height || 2) * 0.7), a0, a1: a0 + 0.5, lookY: Math.min((e.height || 2) * 0.5, 6), dur: big ? 1.3 : 0.75, fov: 44, ease: 'out', dof: { focus: r, aperture: 0.35 } })], { blendOut: 0.5 });
}

// ---------------- clash minigame ----------------
export function startClash(e) {
  const p = G.player;
  G.clash = { e, t: 0, bar: 0.5, rate: e.clashRate || 6, ringT: 0.6, rings: 0, lastRing: -1 };
  G.mode = 'clash'; p.state = 'neutral'; p.move = null; e.attacking = false; e.attackActive = false;
  sfxPlay('clang'); impactFrame(3); setMusic({ intensity: Math.max(2, G.player.style.rank) });
  emit('clash', G.clash);
}
export function tickClash(dt) {
  const c = G.clash; const p = G.player, e = c.e;
  c.t += dt;
  if (consume('light') || consume('heavy')) { c.bar += 0.04; sfxPlay('clang', 0.3); shake(0.06); }
  c.bar -= c.rate * 0.04 * dt;
  // timing rings every 0.8 s; pressing special on the ring adds 15%
  const ringPhase = (c.t % 0.8) / 0.8; c.ringOn = ringPhase > 0.8;
  if (consume('special')) { if (c.ringOn && c.lastRing !== Math.floor(c.t / 0.8)) { c.bar += 0.15; c.lastRing = Math.floor(c.t / 0.8); sfxPlay('justBlock'); } }
  // pose: blades locked
  const mid = p.pos.clone().add(e.pos).multiplyScalar(0.5);
  p.yaw = yawTo(p.pos, e.pos); applyPose(p.char, lerpPose(POSES.guard, POSES.lunge, 0.4 + Math.sin(c.t * 30) * 0.05)); p.syncVisual();
  e.yaw = yawTo(e.pos, p.pos); if (e.sync) e.sync();
  if ((c.sparkT = (c.sparkT || 0) - dt) <= 0) { c.sparkT = 0.09; hitSpark(mid.clone().setY(mid.y + 1.35), Math.random() < 0.5 ? '#ffffff' : p.custom.colors.glow, 0.6 + Math.random() * 0.4, false); shake(0.12); }
  if (c.bar >= 1 || c.bar <= 0 || c.t >= 2.5) {
    G.mode = 'play'; G.clash = null;
    if (c.bar >= 0.5) {
      p.style.bonus('clash'); emit('style'); e.hitstun = 120; e.staggered = true; e.attacking = false; e.vel.set(Math.sin(p.yaw) * 6, 0, Math.cos(p.yaw) * 6);
      emit('toast', { text: 'CLASH WON' }); impactFrame(4); shake(0.6); sfxPlay('hitHeavy');
      damageEnemy(e, 60 * p.dmgMult(), { heavy: true, dir: p.yaw, push: 4 });
    } else {
      
      p.hitstun = 40; p.vel.set(-Math.sin(p.yaw) * 8, 3, -Math.cos(p.yaw) * 8); p.onGround = false;
      emit('toast', { text: 'CLASH LOST', small: true });
    }
    snapCamera();
    emit('clashEnd');
  }
  emit('clashTick', c);
}

// ---------------- the fixed-step loop ----------------
let acc = 0;
export function stepGame(dt) {
  if (G.paused) return;
  G.time += dt;
  if (G.slowT > 0) { G.slowT -= dt; if (G.slowT <= 0) G.timeScale = 1; }
  if (G.witchT > 0 && G.mode === 'play') { G.witchT -= dt; if (G.witchT <= 0) endWitch(); }
  else if (G.witchT > 0 && G.mode !== 'play' && G.mode !== 'clash') endWitch();
  const p = G.player;
  tickCheckpoints(dt);
  if (G.mode === 'clash') { tickClash(dt); return; }
  if (G.mode === 'cutscene') return;
  let sdt = dt * G.timeScale * (p && p.wheelOpen ? 0.2 : 1);
  acc += sdt;
  let steps = 0;
  while (acc >= 1 / 60 && steps < 5) {
    acc -= 1 / 60; steps++;
    if (G.hitstop > 0) { G.hitstop--; if (p && !p.dead) p.readInputs(); hitJitter(); continue; }
    G.frame++;
    if (p && !p.dead) p.tick();
    const ws = G.witchT > 0 ? WITCH.scale : 1; // Reiraku: the world slows, the player does not
    updateEnemies(ws / 60);
    updateProjectiles(1 / 60, ws);
    if (G.combatT > 0) G.combatT -= 1 / 60;
    if (G.frame % 4 === 0) findFinishable();
    p && p.style.update(1 / 60);
  }
  G.ticked = steps > 0;
  if (p) {
    const evs = p.style.events.splice(0); for (const ev of evs) { emit('rank', ev); if (ev.type === 'up') sfxPlay('rankup'); }
    setMusic({ inCombat: G.combatT > 0, intensity: Math.max(0, p.style.rank + 1 + p.style.fill * 0.5) + (p.release ? 1 : 0) });
  }
}

// victims shudder in place during hitstop (sells the weight of the frozen frame)
function hitJitter() {
  for (const e of G.enemies) {
    if (!e.hitShake || e.dead) continue; e.hitShake--;
    const r = e.vis && e.vis.root; if (!r) continue;
    const a = 0.06 * Math.min(1, (e.radius || 0.5)) * (e.hitShake % 2 ? 1 : -1);
    r.position.set(e.pos.x + a, e.pos.y, e.pos.z - a * 0.5);
    if (!e.hitShake) r.position.copy(e.pos);
  }
}
// a broken (staggered / juggled), nearly dead enemy close to the player can be finished
function findFinishable() {
  const p = G.player; G.finishable = null; if (!p || p.dead || p.state === 'finisher') return;
  let best = null, bd = 7;
  for (const e of G.enemies) {
    if (e.dead || e.noFinisher) continue;
    const lowF = e.T && (e.T.boss || e.bossBar) ? 0.08 : 0.22;
    if (e.hp / e.maxHp > lowF) continue;
    if (!(e.staggered || e.hitstun > 0 || e.T?.boss && e.hp / e.maxHp < 0.04)) continue;
    const d = e.pos.distanceTo(p.pos); if (d < bd) { bd = d; best = e; }
  }
  G.finishable = best;
}

// ---------------- XP / level ----------------
export function grantXP(n) {
  const pr = G.profile; pr.xp += n; let up = false;
  while (pr.xp >= xpForLevel(pr.level)) { pr.xp -= xpForLevel(pr.level); pr.level++; pr.points += 2; up = true; }
  if (up) {
    const p = G.player; p.maxHp = 1000 + (pr.level - 1) * 60; p.hp = p.maxHp; p.maxRes = 100 + (pr.level - 1) * 5; pr.stats.str += 1; pr.stats.rei += 1;
    emit('levelup', pr.level);
    if (pr.level === RELEASE_LEVEL[0]) emit('toast', { text: RACE_INFO[p.race].releases[0] + ' unlocked!' });
    if (pr.level === RELEASE_LEVEL[1]) emit('toast', { text: RACE_INFO[p.race].releases[1] + ' unlocked!' });
  }
  writeSave(pr);
}

// ---------------- Shikai / Bankai specials from the player's power build ----------------
const EL_COL = { fire: '#ff5a2a', ice: '#9fe6ff', lightning: '#ffe34a', wind: '#b8ffd8', earth: '#c49a6c', gravity: '#8a5cff', space: '#7a7aff', illusion: '#ff9af0', shadow: '#3a2a5a', poison: '#9aff5a', sound: '#ffd0a0', time: '#e0e0ff' };
export function shikaiSpecial(p, pl) {
  const el = p.element || 'spirit', col = EL_COL[el] || pl.custom.colors.glow;
  const base = { cost: 16, cd: 1.4, color: col, element: el, pose: 's4b' };
  switch (el) {
    case 'fire': return { ...base, id: 'shikai_fire', name: 'Blazing Crescent', type: 'projectile', dmg: 160, shape: 'crescent', speed: 30, range: 30, radius: 2, size: 0.9, status: 'burn' };
    case 'ice': return { ...base, id: 'shikai_ice', name: 'Frozen Bloom', type: 'aoe', dmg: 140, radius: 6, range: 10, shape: 'pillar', status: 'freeze', duration: 2.5 };
    case 'lightning': return { ...base, id: 'shikai_bolt', name: 'Thunder Fang', type: 'beam', dmg: 150, range: 30, radius: 1, status: 'stun' };
    case 'wind': return { ...base, id: 'shikai_wind', name: 'Gale Crescent', type: 'projectile', dmg: 120, shape: 'crescent', speed: 40, range: 35, radius: 2.4, hits: 3, size: 1.1 };
    case 'earth': return { ...base, id: 'shikai_earth', name: 'Stone Pillars', type: 'aoe', dmg: 170, radius: 5, range: 12, shape: 'pillar', launch: 4 };
    case 'gravity': return { ...base, id: 'shikai_grav', name: 'Crushing Weight', type: 'aoe', dmg: 150, radius: 7, range: 14, shape: 'ring', status: 'slow' };
    case 'space': return { ...base, id: 'shikai_space', name: 'Folded Edge', type: 'movement', dmg: 170, range: 14 };
    case 'illusion': return { ...base, id: 'shikai_illu', name: 'Mirror Petals', type: 'debuff', dmg: 90, radius: 8, range: 12, status: 'blind' };
    case 'shadow': return { ...base, id: 'shikai_shadow', name: 'Shadow Fang', type: 'movement', dmg: 160, range: 12 };
    case 'poison': return { ...base, id: 'shikai_poison', name: 'Venom Mist', type: 'aoe', dmg: 80, radius: 6, range: 10, shape: 'mist', status: 'poison' };
    case 'sound': return { ...base, id: 'shikai_sound', name: 'Resonance', type: 'aoe', dmg: 130, radius: 7, range: 0, shape: 'ring', status: 'stun' };
    case 'time': return { ...base, id: 'shikai_time', name: 'Still Moment', type: 'debuff', dmg: 60, radius: 9, range: 0, status: 'slow' };
    default: return { ...base, id: 'shikai_getsuga', name: 'Getsuga Tenshō', kanji: '月牙天衝', type: 'projectile', dmg: 200, shape: 'crescent', speed: 34, range: 40, radius: 2.4, hits: 2, size: 1.2 };
  }
}
export function bankaiSpecial(p, pl) {
  const s = shikaiSpecial(p, pl);
  return { ...s, id: s.id + '_bk', name: (p.bankaiName ? p.bankaiName + ': ' : 'Bankai: ') + s.name, dmg: Math.round(s.dmg * 2), radius: (s.radius || 2) * 1.6, size: (s.size || 1) * 1.6, cd: 1.2, cost: 22 };
}

// checkpoint retry (snapshot before fights, Retry / Return to safe point on defeat)
initCheckpoints();
