// Combat core: 60 Hz frame data, input buffer, cancel windows, style rank,
// damage model, hit resolution. Numbers follow the design bible (Module 2).
import * as THREE from 'three';

export const FPS = 60;
export const BUFFER = { attack: 10, move: 8, justBlock: 6 }; // JB 4f in the spec; +2f leniency for browser input latency

// --------- moves ---------
// track: [[frame, pose]]; startup/active/recovery in frames; cancelA = attack-cancel frame, cancelS = step-cancel frame
const M = (o) => ({ hits: 1, hitstop: 3, style: 6, lift: 0, push: 1.5, range: 2.6, arc: 120, clash: 1, travel: 0, ...o });
export const MOVESETS = {
  blade: {
    light: [
      M({ id: 'L1', name: 'Slash', track: [[0, 'guard'], [3, 's1a'], [5, 's1b'], [18, 'guard']], s: 5, a: 3, r: 14, cancelA: 10, cancelS: 9, dmg: 42, clip: 'light1', clipStrike: 5 }),
      M({ id: 'L2', name: 'Return Cut', track: [[0, 's1b'], [3, 's2a'], [5, 's2b'], [19, 'guard']], s: 5, a: 3, r: 15, cancelA: 10, cancelS: 9, dmg: 46, clip: 'light2', clipStrike: 5 }),
      M({ id: 'L3', name: 'Overhead', track: [[0, 's2b'], [4, 's3a'], [7, 's3b'], [24, 'guard']], s: 7, a: 4, r: 18, cancelA: 13, cancelS: 11, dmg: 58, hitstop: 4, style: 7, clip: 'light3', clipStrike: 7 }),
      M({ id: 'L4', name: 'Crescent Finisher', track: [[0, 's3b'], [6, 's4a'], [10, 's4b'], [38, 'guard']], s: 10, a: 6, r: 28, cancelA: 22, cancelS: 18, dmg: 110, hitstop: 7, style: 22, push: 7, wallbounce: true, heavy: true, finisher: true, arc: 200, range: 3.2, clip: 'light4', clipStrike: 10 }),
    ],
    pauseA: M({ id: 'PA', name: 'Flurry', track: [[0, 's1a'], [3, 's1b'], [6, 's2b'], [9, 's1b'], [12, 's2b'], [15, 's1b'], [18, 's2b'], [30, 'guard']], s: 9, a: 12, r: 22, cancelA: 18, cancelS: 16, dmg: 22, hits: 6, hitInterval: 2, hitstop: 2, style: 5, push: 0.2 }),
    pauseB: M({ id: 'PB', name: 'Ground Wave', track: [[0, 'heavyA'], [10, 'heavyB'], [36, 'guard']], s: 12, a: 5, r: 30, cancelA: 24, cancelS: 20, dmg: 140, hitstop: 6, style: 18, wave: true, heavy: true }),
    heavy: M({ id: 'H', name: 'Heavy Cleave', track: [[0, 'guard'], [6, 'heavyA'], [12, 'heavyB'], [36, 'guard']], s: 12, a: 5, r: 24, cancelA: 18, cancelS: 15, dmg: 120, hitstop: 6, style: 12, heavy: true, clash: 2, push: 4, poise: 40, clip: 'heavy', clipStrike: 14 }),
    stinger: M({ id: 'ST', name: 'Stinger', track: [[0, 'guard'], [4, 'lunge'], [24, 'guard']], s: 8, a: 10, r: 20, cancelA: 16, cancelS: 14, dmg: 95, hitstop: 5, style: 14, travel: 9, push: 5, range: 2.2, arc: 90 }),
    launcher: M({ id: 'LA', name: 'High Time', track: [[0, 'launchA'], [8, 'launchB'], [26, 'guard']], s: 9, a: 4, r: 18, cancelA: 12, cancelS: 12, dmg: 70, hitstop: 5, style: 14, lift: 4.2, launcher: true, push: 0.3, range: 2.9, arc: 150 }),
    air: [
      M({ id: 'A1', name: 'Air Slash', track: [[0, 'air'], [2, 's1a'], [4, 's1b'], [14, 'air']], s: 4, a: 3, r: 12, cancelA: 8, cancelS: 7, dmg: 38, air: true, lift: 0.6, push: 0.4 }),
      M({ id: 'A2', name: 'Air Return', track: [[0, 's1b'], [2, 's2a'], [4, 's2b'], [14, 'air']], s: 4, a: 3, r: 12, cancelA: 8, cancelS: 7, dmg: 38, air: true, lift: 0.6, push: 0.4 }),
      M({ id: 'A3', name: 'Air Spin', track: [[0, 's2b'], [2, 'rave'], [6, 's4b'], [14, 'air']], s: 4, a: 3, r: 12, cancelA: 8, cancelS: 7, dmg: 40, air: true, lift: 0.6, push: 0.4 }),
      M({ id: 'A4', name: 'Rave', track: [[0, 'rave'], [3, 's4a'], [6, 's4b'], [9, 'rave'], [12, 's4a'], [15, 's4b'], [28, 'air']], s: 8, a: 8, r: 20, cancelA: 16, cancelS: 12, dmg: 18, hits: 6, hitInterval: 2, air: true, style: 22, spike: true, hitstop: 2 }),
    ],
    // perfect-guard / perfect-dodge counter (shunpo behind the attacker, wide draw cut)
    counter: M({ id: 'CT', name: 'Senka', track: [[0, 's4a'], [3, 's4b'], [26, 'guard']], s: 3, a: 4, r: 20, cancelA: 12, cancelS: 10, dmg: 150, hitstop: 7, style: 28, heavy: true, finisher: true, push: 5, arc: 220, range: 3.2, poise: 60, lift: 1.5 }),
    helm: M({ id: 'HS', name: 'Helm Splitter', track: [[0, 'heavyA'], [6, 'plunge']], s: 6, a: 999, r: 18, cancelA: 12, cancelS: 12, dmg: 160, hitstop: 7, style: 16, helm: true, heavy: true, finisher: true, arc: 360, range: 3 }),
  },
};
// derive other weapon classes from blade with timing/reach modifiers
function derive(base, f) { const o = {}; for (const [k, v] of Object.entries(base)) o[k] = Array.isArray(v) ? v.map(f) : v && typeof v === 'object' ? f(v) : v; return o; }
MOVESETS.heavyblade = derive(MOVESETS.blade, (m) => ({ ...m, s: m.s + 3, r: m.r + 2, dmg: Math.round(m.dmg * 1.35), range: m.range * 1.35, arc: Math.min(360, m.arc * 1.3), hitstop: m.hitstop + 1 }));
MOVESETS.dual = derive(MOVESETS.blade, (m) => ({ ...m, s: Math.max(3, m.s - 2), r: Math.max(8, m.r - 3), cancelA: Math.max(5, m.cancelA - 3), cancelS: Math.max(4, m.cancelS - 3), dmg: Math.round(m.dmg * 0.75), hits: m.hits === 1 ? 2 : m.hits, hitInterval: m.hitInterval || 2, range: m.range * 0.85 }));
MOVESETS.spear = derive(MOVESETS.blade, (m) => ({ ...m, s: m.s + 1, range: m.range * 1.45, arc: Math.max(60, m.arc * 0.7) }));
MOVESETS.fists = derive(MOVESETS.blade, (m) => ({ ...m, clip: undefined, s: Math.max(3, m.s - 1), dmg: Math.round(m.dmg * 0.9), range: m.range * 0.65,
  track: m.track.map(([f, p]) => [f, p.startsWith('s1') ? (p.endsWith('a') ? 'punchA' : 'punchB') : p.startsWith('s2') ? (p.endsWith('a') ? 'punchB' : 'punchA') : p.startsWith('s3') || p.startsWith('s4') ? 'kick' : p]) }));
MOVESETS.bow = derive(MOVESETS.blade, (m) => ({ ...m }));
// Quincy bow: lights are arrows, heavy is a charged shot; melee via Seele Schneider uses blade grammar
MOVESETS.bow.light = [1, 2, 3, 4].map((i) => M({ id: 'B' + i, name: i === 4 ? 'Arrow Volley' : 'Heilig Pfeil', track: [[0, 'bowDraw'], [5, 'bowLoose'], [16, 'bowDraw']], s: 6, a: 1, r: i === 4 ? 18 : 10, cancelA: 8, cancelS: 7, dmg: i === 4 ? 30 : 34, arrows: i === 4 ? 5 : 1, style: 6, range: 0 }));
MOVESETS.bow.air = MOVESETS.bow.light.map((m) => ({ ...m, air: true, track: [[0, 'air'], [4, 'bowLoose'], [12, 'air']] }));
MOVESETS.bow.heavy = M({ id: 'BH', name: 'Charged Pfeil', track: [[0, 'bowDraw'], [16, 'bowLoose'], [32, 'bowDraw']], s: 16, a: 1, r: 18, cancelA: 20, cancelS: 16, dmg: 160, arrows: 1, big: true, style: 12, heavy: true, range: 0 });

// ---------- releases: a real moveset change, not just a damage multiplier ----------
// Every release speeds the whole kit up (shorter startup / recovery, earlier cancels, more reach) and
// adds race-specific properties the player controller reads at the first active frame:
//   wave (crescent projectile), slashProj (small reiatsu slash per swing), bala / ceroMini (hollow shots
//   from the heavy), arrowsBurst / rain (quincy volleys), lifesteal (hollow hunger), plus kit flags
//   (dashCut: Bankai flash steps cut what they pass through, hover: Quincy wings slow the fall).
export const RELEASE_DESC = {
  soul_reaper: [[], ['Faster strings', 'Crescent finisher + heavy wave'], ['Much faster strings', 'Every swing throws a reiatsu slash', 'Flash steps cut through enemies', 'Huge crescent heavy']],
  quincy: [[], ['Faster draws', 'More arrows per shot', 'Hover: hold Space while falling'], ['Rapid homing volleys', 'Heavy calls Licht Regen', 'Hover: hold Space while falling']],
  hollow: [[], ['Faster, longer claws', 'Hits feed your hunger (lifesteal)', 'Heavy fires a Bala'], ['Twin-hit claws', 'Stronger lifesteal', 'Heavy fires a Cero']],
};
export function releaseMoveset(base, race, tier, wclass) {
  if (!tier) return base;
  const sp = tier === 2 ? 2 : 1, rk = tier === 2 ? 0.75 : 0.88;
  const o = derive(base, (m) => ({ ...m, s: Math.max(2, m.s - sp), r: Math.max(6, Math.round(m.r * rk)), cancelA: Math.max(4, m.cancelA - sp - (tier === 2 ? 1 : 0)), cancelS: Math.max(3, m.cancelS - sp), range: m.range ? m.range + 0.35 * tier : m.range }));
  const n = o.light.length - 1;
  if (race === 'soul_reaper' && wclass !== 'fists') {
    o.light[n] = { ...o.light[n], wave: true, name: tier === 2 ? 'Bankai Crescent' : 'Shikai Crescent' };
    o.heavy = { ...o.heavy, wave: true, waveSize: tier === 2 ? 1.6 : 1 };
    if (tier === 2) { o.light = o.light.map((m) => ({ ...m, slashProj: true })); o.air = o.air.map((m) => ({ ...m, slashProj: true })); o.dashCut = true; }
  } else if (race === 'quincy') {
    if (wclass === 'bow') { o.light = o.light.map((m) => ({ ...m, homing: true })); if (tier === 2) o.heavy = { ...o.heavy, rain: true }; }
    else o.light[n] = { ...o.light[n], arrowsBurst: 3 * tier };
    o.hover = true;
  } else if (race === 'hollow') {
    o.light = o.light.map((m) => ({ ...m, lifesteal: 0.012 * tier, hits: tier === 2 && m.hits === 1 ? 2 : m.hits, hitInterval: m.hitInterval || 3 }));
    o.heavy = { ...o.heavy, bala: tier === 1, ceroMini: tier === 2 };
  }
  o.tier = tier;
  return o;
}

export function weaponClass(wid) {
  if (wid === 'wpn_quincy_bow') return 'bow';
  if (wid === 'wpn_zangetsu_cleaver' || wid === 'wpn_nodachi') return 'heavyblade';
  if (wid === 'wpn_dual_blades') return 'dual';
  if (wid === 'wpn_spear') return 'spear';
  if (wid === 'wpn_gauntlets' || wid === 'wpn_arrancar_claws') return 'fists';
  return 'blade';
}

// --------- input buffer ---------
export class InputBuffer {
  constructor() { this.q = []; }
  push(action, frame, dir) { this.q.push({ action, frame, dir }); if (this.q.length > 16) this.q.shift(); }
  // take the oldest still-valid entry of any of `actions`
  take(actions, frame, window = BUFFER.attack) {
    for (let i = 0; i < this.q.length; i++) {
      const e = this.q[i];
      if (frame - e.frame > window) continue;
      if (actions.includes(e.action)) { this.q.splice(i, 1); return e; }
    }
    return null;
  }
  peek(actions, frame, window = BUFFER.attack) { return this.q.find((e) => frame - e.frame <= window && actions.includes(e.action)) || null; }
  prune(frame) { this.q = this.q.filter((e) => frame - e.frame <= 14); }
  clear() { this.q = []; }
}

// --------- style rank ---------
export const RANKS = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
export const RANK_WORDS = ['Dull', 'Clean', 'Bold', 'Awakened', 'Sensational', 'Shinigami-grade', 'Soul King'];
const THRESH = [100, 150, 220, 300, 400, 520, 650];
const RANK_MULT = [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7];
export const RANK_BUFF = [
  { regen: 1, dmg: 1, arc: 1 }, { regen: 1, dmg: 1, arc: 1 }, { regen: 1.15, dmg: 1.03, arc: 1 }, { regen: 1.3, dmg: 1.06, arc: 1, stepCost: -2 },
  { regen: 1.5, dmg: 1.1, arc: 1.15 }, { regen: 1.75, dmg: 1.15, arc: 1.15, hitstop: 1 }, { regen: 2, dmg: 1.2, arc: 1.25, hitstop: 1 },
];
export class StyleRank {
  constructor() { this.rank = -1; this.sp = 0; this.recent = []; this.idle = 0; this.freshForm = false; this.events = []; this.lastTaunt = -99; }
  get letter() { return this.rank < 0 ? '' : RANKS[this.rank]; }
  get fill() { return this.rank < 0 ? this.sp / THRESH[0] : this.sp / THRESH[Math.min(this.rank + 1, 6)]; }
  buff() { return RANK_BUFF[Math.max(0, this.rank)]; }
  _gain(v) {
    this.sp += v; this.idle = 0;
    while (true) {
      const next = Math.min(this.rank + 1, 6);
      const th = THRESH[next];
      if (this.sp >= th && this.rank < 6) { this.sp -= th; this.rank++; this.sp = Math.max(this.sp, THRESH[Math.min(this.rank + 1, 6)] * 0.35); this.events.push({ type: 'up', rank: this.rank }); }
      else { if (this.rank === 6) this.sp = Math.min(this.sp, THRESH[6]); break; }
    }
  }
  hit(moveId, base, { airTarget = false, airSelf = false, extra = 0 } = {}) {
    const uses = this.recent.filter((m) => m === moveId).length;
    const fresh = [1, 0.7, 0.4, 0.1][Math.min(uses, 3)];
    this.recent.push(moveId); if (this.recent.length > 8) this.recent.shift();
    const air = airTarget ? (airSelf ? 1.5 : 1.3) : 1;
    const multi = Math.min(2, 1 + 0.25 * extra);
    const form = this.freshForm ? 1.2 : 1; this.freshForm = false;
    this._gain(base * fresh * air * multi * form * RANK_MULT[Math.max(0, this.rank)]);
    return fresh;
  }
  bonus(kind, t) {
    const v = { finisher: 80, counter: 45, justBlock: 40, jbCounter: 30, enemyStep: 10, perfectDodge: 25, kill: 20, airKill: 35, taunt: 15, clash: 60, envKill: 30 }[kind] || 0;
    if (kind === 'taunt') { if (t - this.lastTaunt < 5) return 0; this.lastTaunt = t; }
    this._gain(v * RANK_MULT[Math.max(0, this.rank)] + v * 0.3); return v;
  }
  tookHit() {
    if (this.rank < 0) { this.sp = 0; return; }
    this.sp *= 0.4;
    if (this.rank >= 4) { this.rank--; this.events.push({ type: 'down', rank: this.rank }); }
  }
  update(dt) {
    this.idle += dt;
    if (this.idle > 2 && (this.rank >= 0 || this.sp > 0)) {
      this.sp -= (this.rank >= 3 ? 26 : 18) * dt;
      if (this.sp < 0) { if (this.rank >= 0) { this.rank--; this.sp = this.rank >= 0 ? THRESH[Math.min(this.rank + 1, 6)] * 0.6 : 0; this.events.push({ type: 'down', rank: this.rank }); } else this.sp = 0; }
    }
  }
  reset() { this.rank = -1; this.sp = 0; this.recent = []; }
}

// --------- damage ---------
export function computeDamage(base, { stat = 10, form = 1, style = 1, vow = 1, def = 40, crit = 0 } = {}) {
  let d = base * (1 + 0.04 * stat) * form * style * Math.min(2.2, vow) * (1 - def / (def + 400));
  const isCrit = Math.random() < crit; if (isCrit) d *= 1.5;
  return { dmg: Math.max(1, Math.round(d)), crit: isCrit };
}
export function hitstun(baseStun, comboHits) { return Math.max(10, Math.round(baseStun * (1 - 0.03 * comboHits))); }

// --------- geometry helpers ---------
const tmp = new THREE.Vector3();
export function inArc(attacker, target, range, arcDeg, yaw) {
  tmp.subVectors(target.pos, attacker.pos);
  const dy = tmp.y; tmp.y = 0;
  const d = tmp.length() - target.radius;
  if (d > range) return false;
  if (Math.abs(dy) > Math.max(2.2, target.height)) return false;
  if (arcDeg >= 360 || d < 0.4) return true;
  const ang = Math.atan2(tmp.x, tmp.z);
  let diff = Math.abs(((ang - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return diff <= THREE.MathUtils.degToRad(arcDeg / 2);
}
export function yawTo(a, b) { return Math.atan2(b.x - a.x, b.z - a.z); }
export function angleDiff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
