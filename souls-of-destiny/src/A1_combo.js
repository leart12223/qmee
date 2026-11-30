// ================= COMBINATORICS: triggers, effects, rule-benders, elemental reactions =================
// Echoes in this file don't add numbers. Each one wires a TRIGGER (something you do) to an EFFECT (something that
// happens). Rule-benders change how every trigger behaves. Statuses react with each other. Stack them and builds snowball
// in ways no single Echo explains on its own.
const TRIG = { hit: 'When you hit', crit: 'When you crit', kill: 'When you kill', dash: 'When you dash', pdodge: 'On a perfect dodge', special: 'When you use your special', ult: 'When you transform', hurt: 'When you are hit', status: 'When you apply a status', room: 'At the start of each fight', tick: 'Every 3 seconds', nth: 'Every 6th hit' };
const COMBOS = [];
function CE(id, n, r, trig, eff, p, desc, icd) { const c = { id, n, r, trig, eff, p: p || {}, icd: icd == null ? 0.25 : icd }; COMBOS.push(c); U(id, n, `${TRIG[trig]}: ${desc}`, r, {}, { t: 'combo:' + trig, combo: c }); }
const RULES = {};
function RB(id, n, r, desc, extra) { RULES[id] = 1; U(id, n, desc, r, {}, Object.assign({ t: 'rule', max: 1 }, extra || {})); }
// ----- effects -----
const CFX = {
  wave(ctx, p, k) { const a = ctx.ang != null ? ctx.ang : E.p.face; fireShot(a, { dmg: (p.dmg || 10) * k * cMul(), spd: 480, r: 10 * cBig(), kind: 'crescent', col: p.col || '#e8f0ff', life: 0.5, pierce: 5, kindDmg: 'spirit', elem: cElem(p.elem) }); const q = E.projs[E.projs.length - 1]; if (q) q.combo = true; },
  nova(ctx, p, k) { const r = (p.r || 70) * cBig(); fxRing(ctx.x, ctx.y, r, p.col || '#ffd36b', 0.3, 4); for (const e of E.enemies.slice()) if (e.hp > 0 && e.spawnT <= 0 && dist(e, ctx) < r + e.r) cHit(e, (p.dmg || 12) * k, cElem(p.elem)); },
  seekers(ctx, p, k) { for (let i = 0; i < (p.n || 3); i++) { const a = rand(0, 6.28); E.projs.push({ x: ctx.x, y: ctx.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, r: 5 * cBig(), dmg: (p.dmg || 6) * k * cMul(), from: 'p', pierce: 0, life: 1.6, col: p.col || '#bfe8ff', kind: 'orb', hit: new Set(), homing: true, kindDmg: 'spirit', elem: cElem(p.elem), combo: true, sx: ctx.x, sy: ctx.y }); } },
  chain(ctx, p, k) { let from = ctx.e || nearestEnemy(ctx.x, ctx.y, 200); if (!from) return; const seen = new Set([from]); cHit(from, (p.dmg || 8) * k, cElem(p.elem || 'shock')); for (let i = 0; i < (p.n || 3); i++) { const n = nearestEnemy(from.x, from.y, 170 * cBig(), q => !seen.has(q)); if (!n) break; seen.add(n); fxLine(from.x, from.y, n.x, n.y, p.col || '#fff36b', 2, 0.16); cHit(n, (p.dmg || 8) * k, cElem(p.elem || 'shock')); from = n; } },
  status(ctx, p) { const r = (p.r || 0) * cBig(); const tg = r ? E.enemies.filter(e => e.hp > 0 && dist(e, ctx) < r + e.r) : ctx.e ? [ctx.e] : []; for (const e of tg) applySt(e, cElem(p.elem)); if (r) fxRing(ctx.x, ctx.y, r, ELCOL[cElem(p.elem)] || '#fff', 0.25, 2); },
  shield(ctx, p) { E.p.shieldHp = Math.min(120, (E.p.shieldHp || 0) + (p.amt || 8)); },
  heal(ctx, p) { heal(p.amt || 3); },
  wisp(ctx, p, k) { if ((E.allies || []).filter(a => a.wisp).length >= (p.max || 5)) return; addAlly({ kind: 'petal', wisp: true, x: E.p.x, y: E.p.y, dmg: (p.dmg || 6) * k, rate: 0.45, spd: 260, col: p.col || '#bfe8ff', life: (p.life || 8) * (cRule('cr_summon') ? 2 : 1) }); },
  mark(ctx, p) { if (ctx.e) { ctx.e.markT = 5; fxText(ctx.e.x, ctx.e.y - ctx.e.r - 10, 'MARKED', '#ff6fd0'); } },
  meteor(ctx, p, k) { const t = ctx.e || nearestEnemy(E.p.x, E.p.y, 380); if (!t) return; E.zones.push({ kind: 'circle', x: t.x, y: t.y, r: 58 * cBig(), delay: 0.5, d0: 0.5, dmg: (p.dmg || 26) * k * cMul(), from: 'p', col: p.col || '#ff9b5a', meteor: true, kindDmg: 'spirit', elem: cElem(p.elem), combo: true }); },
  ult(ctx, p) { if (!E.p.form) E.p.ult = Math.min(100, E.p.ult + (p.amt || 3)); },
  res(ctx, p) { E.p.res = Math.min(E.p.resMax, E.p.res + (p.amt || 6)); },
  haste(ctx, p) { E.p.momT = Math.max(E.p.momT || 0, p.t || 2); },
  blades(ctx, p, k) { E.orbs.push({ t: p.t || 4, a: rand(0, 6), r: 44, dmg: (p.dmg || 7) * k, col: p.col || '#dfe8ff', blade: true }); },
  dashreset() { const p = E.p; p.dodgeCh = Math.min(p.dodgeMax, p.dodgeCh + 1); },
  vuln(ctx) { if (ctx.e) { ctx.e.vulnT = 4; fxText(ctx.e.x, ctx.e.y - ctx.e.r - 10, 'EXPOSED', '#9fe8ff'); } },
};
const ELCOL = { burn: '#ff7a2e', chill: '#9fe8ff', shock: '#fff36b', bleed: '#ff3b5c' };
const cRule = id => hasUp(id);
const cBig = () => (cRule('cr_big') ? 1.5 : 1);
const cMul = () => (cRule('cr_power') ? 1.35 : 1);
function cElem(e) { if (cRule('cr_attune') && R && R.affinity) return R.affinity; return e || null; }
function cHit(e, dmg, elem) { if (!e || e.hp <= 0) return; const d = hitEnemy(e, dmg * cMul(), 'spirit', { sfx: false, noGain: true, combo: true, src: 'Echo effects', elem, crit: cRule('cr_crit') && chance(0.25) }); if (d && cRule('cr_leech')) heal(d * 0.08); return d; }
// ----- event bus -----
let CDEPTH = 0;
function cEmit(trig, ctx) {
  if (!R || !E || !E.p || E.done || E.cfg.room === 'hub' || CDEPTH > 1) return;
  const owned = R.ups.filter(u => u.id && (COMBO_BY[u.id] || null)); if (!owned.length) return;
  R.comboCd = R.comboCd || {}; CDEPTH++;
  try { for (const u of owned) { const c = COMBO_BY[u.id]; if (c.trig !== trig) continue; const cd = c.icd * (cRule('cr_swift') ? 0.5 : 1); if (R.comboCd[c.id] && E.t - R.comboCd[c.id] < cd) continue; if (c.p.chance && !chance(c.p.chance)) continue; R.comboCd[c.id] = E.t;
      const k = 1 + (u.lvl - 1) * 0.5; CFX[c.eff](ctx, c.p, k); if (cRule('cr_twin') && chance(0.5)) CFX[c.eff](ctx, c.p, k * 0.6); E.comboFired = (E.comboFired || 0) + 1; } }
  finally { CDEPTH--; }
}
const COMBO_BY = {};
const ctxOf = (e) => ({ x: e ? e.x : E.p.x, y: e ? e.y : E.p.y, e, ang: e ? Math.atan2(e.y - E.p.y, e.x - E.p.x) : E.p.face });
// ----- elemental reactions -----
function react(e, a, b) {
  const has = s => s === 'burn' ? e.st.burn : s === 'bleed' ? e.st.bleed : s === 'chill' ? (e.st.chill > 0 || e.st.frozen > 0) : s === 'shock' ? e.st.shock > 0 : false;
  const pair = (x, y) => (a === x && has(y)) || (a === y && has(x));
  const amp = cRule('cr_react') ? 2 : 1, act = 1 + ((R && R.act) || 0) * 0.5, say = (t, c) => { fxText(e.x, e.y - e.r - 14, t, c, true); };
  if (e.reactT != null && E.t - e.reactT < 0.6) return; const prevT = e.reactT; e.reactT = E.t; let did = true;
  if (pair('burn', 'chill')) { say('STEAM', '#e8f0ff'); for (const q of E.enemies) if (q.hp > 0 && dist(q, e) < 80) hitEnemy(q, 18 * act * amp, 'spirit', { sfx: false, noStatus: true, src: 'Reactions' }); fxRing(e.x, e.y, 80, '#e8f0ff', 0.35, 5); e.st.burn = null; e.st.chill = 0; }
  else if (pair('burn', 'shock')) { say('OVERLOAD', '#ffb347'); blast(e.x, e.y, 85, 16 * act * amp, '#ffb347'); }
  else if (pair('chill', 'shock')) { say('SUPERCONDUCT', '#9fe8ff'); e.vulnT = 5 * amp; }
  else if (pair('bleed', 'burn')) { say('CAUTERIZE', '#ff6b3c'); hitEnemy(e, (e.st.bleed ? e.st.bleed.stk : 2) * 7 * act * amp, 'spirit', { noStatus: true, src: 'Reactions' }); e.st.bleed = null; }
  else if (pair('shock', 'bleed')) { say('HEMOSURGE', '#ff3b5c'); for (const q of E.enemies.filter(q => q !== e && q.hp > 0 && dist(q, e) < 170).slice(0, 3 * amp)) { fxLine(e.x, e.y, q.x, q.y, '#ff3b5c', 2, 0.2); applySt(q, 'bleed'); applySt(q, 'bleed'); } }
  else if (pair('chill', 'bleed')) { say('SHATTERBLOOD', '#cff6ff'); e.st.frozen = e.boss ? 0.8 : 2; hitEnemy(e, 10 * act * amp, 'spirit', { noStatus: true, src: 'Reactions' }); }
  else { did = false; e.reactT = prevT; }
  if (did) { E.reactions = (E.reactions || 0) + 1; if (R && R.ups.some(u => u.id === 'cr_reactheal')) heal(2); }
}
{ const as = applySt; applySt = function (e, s, pow) { if (E && e && e.st && ['burn', 'chill', 'shock', 'bleed'].includes(s) && e.hp > 0) { react(e, s); if (R && !R.affinity) R.affinity = s; } const r = as(e, s, pow); if (E && e && ['burn', 'chill', 'shock', 'bleed'].includes(s)) cEmit('status', ctxOf(e)); return r; }; }
// exposed / marked enemies take more damage; every hit feeds the bus
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) {
  if (E && e && !o.dot) { if (e.vulnT > 0 && E.t) base *= 1.3; if (e.markT > 0) base *= 1.25; }
  const d = he(e, base, kind, o);
  if (d && E && !o.combo && !o.dot && !o.echo && !o.noGain && R) { const crit = E._crit; const ctx = ctxOf(e); cEmit('hit', ctx); if (crit) { cEmit('crit', ctx); if (cRule('cr_crit')) cEmit('crit', ctx); } E.p.nthC = (E.p.nthC || 0) + 1; if (E.p.nthC % 6 === 0) cEmit('nth', ctx); }
  return d; }; }
{ const ke = killEnemy; killEnemy = function (e) { ke(e); if (!E || !R) return; cEmit('kill', ctxOf(e)); if (cRule('cr_spread')) { const sts = ['burn', 'chill', 'shock', 'bleed'].filter(s => s === 'burn' ? e.st.burn : s === 'bleed' ? e.st.bleed : e.st[s] > 0); for (const q of E.enemies) if (q.hp > 0 && dist(q, e) < 120) sts.forEach(s => applySt(q, s)); } }; }
{ const ad = afterDodge; afterDodge = function (sx, sy) { ad(sx, sy); cEmit('dash', { x: sx, y: sy, ang: E.p.face }); }; }
{ const pd = perfectDodge; perfectDodge = function (src, o) { const r = pd(src, o); cEmit('pdodge', ctxOf(null)); if (cRule('cr_perfect')) { cEmit('dash', ctxOf(null)); cEmit('crit', ctxOf(nearestEnemy(E.p.x, E.p.y, 300))); } return r; }; }
{ const sp = special; special = function () { const before = E && E.p ? E.p.spCd : 0; sp(); if (E && E.p && E.p.spCd > before + 0.05) { cEmit('special', ctxOf(nearestEnemy(E.p.x, E.p.y, 400))); if (cRule('cr_overflow')) cEmit('dash', ctxOf(null)); } }; }
{ const ul = ultimate; ultimate = function () { const had = E && E.p && E.p.form; ul(); if (E && E.p && E.p.form && !had) cEmit('ult', ctxOf(null)); }; }
{ const hp = hurtPlayer; hurtPlayer = function (d, src, srcPos, o) { const h0 = E && E.p ? E.p.hp : 0; const r = hp(d, src, srcPos, o); if (E && E.p && E.p.hp < h0) cEmit('hurt', ctxOf(src && src.hp > 0 ? src : null)); return r; }; }
{ const sb = startBattle; startBattle = function (cfg) { sb(cfg); if (E && R && cfg.room !== 'hub') { E.cTick = 3; setTimeout(() => E && cEmit('room', ctxOf(null)), 600); } }; }
{ const st = step; step = function (dt) { st(dt); if (!E || !E.p || E.done || !R || E.cfg.room === 'hub') return; E.cTick = (E.cTick || 3) - dt; if (E.cTick <= 0) { E.cTick = 3; cEmit('tick', ctxOf(nearestEnemy(E.p.x, E.p.y, 360))); } for (const e of E.enemies) { if (e.vulnT > 0) e.vulnT -= dt; if (e.markT > 0) e.markT -= dt; } }; }

// ----- the Echoes -----
// waves / novas / seekers / chains on every trigger
CE('ce_critwave', 'Crescent Crit', 'r', 'crit', 'wave', { dmg: 12 }, 'fire a cutting crescent forward', 0.3);
CE('ce_critnova', 'Starburst', 'r', 'crit', 'nova', { dmg: 12, r: 60, col: '#ffd36b' }, 'the target bursts for area damage', 0.3);
CE('ce_critseek', 'Spark Swarm', 'e', 'crit', 'seekers', { n: 3, dmg: 6 }, 'release 3 seeking sparks', 0.4);
CE('ce_critvuln', 'Find the Gap', 'r', 'crit', 'vuln', {}, 'the target is Exposed (+30% damage taken) for 4s', 1.5);
CE('ce_killnova', 'Soul Pop', 'c', 'kill', 'nova', { dmg: 14, r: 75, col: '#c9cfe8' }, 'the body explodes', 0.1);
CE('ce_killseek', 'Restless Spirits', 'r', 'kill', 'seekers', { n: 2, dmg: 7 }, 'its spirit splits into 2 seekers', 0.1);
CE('ce_killwisp', 'Grave Wisp', 'r', 'kill', 'wisp', { dmg: 6, life: 8 }, 'a wisp rises and fights for you (max 5)', 0.2);
CE('ce_killchain', 'Death Arc', 'r', 'kill', 'chain', { dmg: 9, n: 3 }, 'lightning jumps from the body to 3 enemies', 0.15);
CE('ce_killdash', 'Momentum Thief', 'e', 'kill', 'dashreset', {}, 'gain a dash charge', 1.2);
CE('ce_killmeteor', 'Falling Judgement', 'e', 'kill', 'meteor', { dmg: 26 }, 'a meteor strikes the nearest enemy', 0.8);
CE('ce_dashwave', 'Wake Slash', 'c', 'dash', 'wave', { dmg: 10 }, 'fire a crescent in the dash direction', 0.2);
CE('ce_dashnova', 'Shock Step', 'c', 'dash', 'nova', { dmg: 10, r: 70, elem: 'shock', col: '#fff36b' }, 'shock everything where you started', 0.2);
CE('ce_dashseek', 'Afterglow', 'r', 'dash', 'seekers', { n: 2, dmg: 6 }, 'leave 2 seeking sparks behind', 0.2);
CE('ce_dashblades', 'Wind Blades', 'r', 'dash', 'blades', { dmg: 7, t: 4 }, 'a blade orbits you for 4s', 0.6);
CE('ce_dashshield', 'Guarded Step', 'c', 'dash', 'shield', { amt: 6 }, 'gain a 6 damage shield', 0.6);
CE('ce_pdnova', 'Perfect Storm', 'r', 'pdodge', 'nova', { dmg: 26, r: 110, col: '#bfe8ff' }, 'a huge burst of force around you', 0.5);
CE('ce_pdmeteor', 'Riposte from Above', 'e', 'pdodge', 'meteor', { dmg: 40 }, 'a meteor falls on your attacker', 0.5);
CE('ce_pdult', 'Read the Moment', 'r', 'pdodge', 'ult', { amt: 12 }, 'gain 12% ultimate', 0.5);
CE('ce_spseek', 'Spell Echo', 'r', 'special', 'seekers', { n: 4, dmg: 6 }, 'release 4 seekers', 0.5);
CE('ce_spnova', 'Resonant Cast', 'c', 'special', 'nova', { dmg: 14, r: 90, col: '#79b6ff' }, 'a pulse of force around you', 0.5);
CE('ce_spres', 'Feedback Loop', 'r', 'special', 'res', { amt: 10 }, 'refund 10 resource', 0.5);
CE('ce_spwisp', 'Familiar', 'e', 'special', 'wisp', { dmg: 8, life: 10 }, 'summon a wisp (max 5)', 0.5);
CE('ce_ultblades', 'Crown of Blades', 'e', 'ult', 'blades', { dmg: 10, t: 12 }, 'three blades orbit you for 12s', 0);
CE('ce_ultmeteor', 'Heavens Answer', 'l', 'ult', 'meteor', { dmg: 60 }, 'a great meteor falls', 0);
CE('ce_hurtnova', 'Spite Burst', 'c', 'hurt', 'nova', { dmg: 16, r: 90, col: '#ff3b5c' }, 'blast everything near you', 0.8);
CE('ce_hurtshield', 'Scar Tissue', 'r', 'hurt', 'shield', { amt: 12 }, 'gain a 12 damage shield', 2);
CE('ce_hurtchain', 'Retribution', 'r', 'hurt', 'chain', { dmg: 12, n: 4 }, 'lightning lashes your attacker and 4 others', 0.8);
CE('ce_statseek', 'Plague Carrier', 'r', 'status', 'seekers', { n: 1, dmg: 5 }, 'release a seeker that carries no element', 0.5);
CE('ce_statnova', 'Contagion', 'e', 'status', 'nova', { dmg: 6, r: 55 }, 'a small burst spreads damage around the target', 0.4);
CE('ce_statvuln', 'Weakened Flesh', 'r', 'status', 'vuln', {}, 'the target is Exposed for 4s', 2);
CE('ce_roomblades', 'Battle Ready', 'c', 'room', 'blades', { dmg: 8, t: 10 }, 'a blade orbits you for 10s', 0);
CE('ce_roomshield', 'Opening Guard', 'c', 'room', 'shield', { amt: 30 }, 'gain a 30 damage shield', 0);
CE('ce_tickseek', 'Spirit Engine', 'r', 'tick', 'seekers', { n: 2, dmg: 7 }, 'release 2 seekers at the nearest enemy', 0);
CE('ce_tickmeteor', 'Orbital Strike', 'e', 'tick', 'meteor', { dmg: 30 }, 'a meteor falls on the nearest enemy', 0);
CE('ce_tickheal', 'Second Pulse', 'c', 'tick', 'heal', { amt: 3 }, 'heal 3 HP', 0);
CE('ce_nthwave', 'Rhythm Slash', 'c', 'nth', 'wave', { dmg: 14 }, 'fire a crescent forward', 0);
CE('ce_nthchain', 'Thunder Count', 'r', 'nth', 'chain', { dmg: 10, n: 4 }, 'chain lightning to 4 enemies', 0);
CE('ce_nthmark', 'Hunter\'s Count', 'r', 'nth', 'mark', {}, 'Mark the target (+25% damage taken for 5s)', 0);
// elemental appliers (feed the reactions)
CE('ce_hitburn', 'Ember Touch', 'c', 'hit', 'status', { elem: 'burn', chance: 0.18 }, '18% chance to burn', 0.1);
CE('ce_hitchill', 'Frost Touch', 'c', 'hit', 'status', { elem: 'chill', chance: 0.18 }, '18% chance to chill', 0.1);
CE('ce_hitshock', 'Spark Touch', 'c', 'hit', 'status', { elem: 'shock', chance: 0.15 }, '15% chance to shock', 0.1);
CE('ce_hitbleed', 'Razor Touch', 'c', 'hit', 'status', { elem: 'bleed', chance: 0.2 }, '20% chance to bleed', 0.1);
CE('ce_dashfrost', 'Frost Wake', 'c', 'dash', 'status', { elem: 'chill', r: 90 }, 'chill everything near where you started', 0.2);
CE('ce_dashember', 'Ember Wake', 'c', 'dash', 'status', { elem: 'burn', r: 90 }, 'burn everything near where you started', 0.2);
CE('ce_critshock', 'Arc Crit', 'c', 'crit', 'status', { elem: 'shock', r: 60 }, 'shock everything around the target', 0.3);
CE('ce_killbleed', 'Blood Spray', 'c', 'kill', 'status', { elem: 'bleed', r: 90 }, 'make everything nearby bleed', 0.1);
for (const c of COMBOS) COMBO_BY[c.id] = c;
// rule-benders: change how every trigger works
RB('cr_twin', 'Echo Chamber', 'l', 'Every Echo effect has a 50% chance to fire a second time at 60% strength');
RB('cr_attune', 'Attunement', 'e', 'Echo effects carry your Affinity: the first element you applied this expedition');
RB('cr_crit', 'Critical Resonance', 'e', 'Echo effects can crit (25%), and your crits trigger crit Echoes twice');
RB('cr_big', 'Amplifier', 'r', 'Echo effects are 50% bigger: wider bursts, longer chains, larger seekers');
RB('cr_swift', 'Hair Trigger', 'e', 'Echo cooldowns are halved');
RB('cr_leech', 'Siphon Echoes', 'r', 'Damage from Echo effects heals you for 8% of it');
RB('cr_spread', 'Epidemic', 'e', 'When an enemy dies, its statuses spread to everything nearby');
RB('cr_react', 'Catalyst', 'l', 'Elemental reactions are twice as strong (Steam, Overload, Superconduct, Cauterize, Hemosurge, Shatterblood)');
RB('cr_reactheal', 'Alchemist', 'r', 'Every elemental reaction heals you for 2');
RB('cr_overflow', 'Overflow', 'e', 'Using your special also triggers all your dash Echoes');
RB('cr_perfect', 'Perfect Form', 'l', 'A perfect dodge also triggers all your dash Echoes and crit Echoes');
RB('cr_power', 'Resonant Core', 'r', 'Echo effects deal 35% more damage');
RB('cr_summon', 'Gravekeeper', 'r', 'Wisps and summoned allies from Echoes last twice as long');
// offers favour Echoes that combine with what you already own
{ const ru = rollUpgrades; rollUpgrades = function (n, boost) { const out = ru(n, boost); if (!R || !R.ups.some(u => COMBO_BY[u.id]) || out.some(u => u.combo || u.t === 'rule') || !chance(0.6)) return out;
  const trigs = new Set(R.ups.map(u => COMBO_BY[u.id]).filter(Boolean).map(c => c.trig)); const pool = upgradePool().filter(u => (u.combo && trigs.has(u.combo.trig)) || u.t === 'rule'); const add = pool.length ? pick(pool) : null; if (add && !out.includes(add)) out[out.length - 1] = add; return out; }; }
// Echo cards say when they combine with what you own
{ const ou = offerUpgrades; offerUpgrades = function (boost, cb, title, inBattle) { ou(boost, cb, title, inBattle); if (!R) return; const trigs = new Set(R.ups.map(u => COMBO_BY[u.id]).filter(Boolean).map(c => c.trig)); const hasCombo = trigs.size > 0;
  document.querySelectorAll('[data-up]').forEach(card => { const b = card.querySelector('b'); const u = b && UPGRADES.find(x => x.n === b.textContent); if (!u) return; const syn = (u.combo && trigs.has(u.combo.trig)) || (u.t === 'rule' && hasCombo) || (u.combo && R.ups.some(x => x.id && RULES[x.id])); if (syn) { const s = card.querySelector('small'); if (s) s.insertAdjacentHTML('beforeend', ' · <span class="syn">Synergy</span>'); card.classList.add('has-syn'); } }); }; }
