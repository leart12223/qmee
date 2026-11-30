// ================= BALANCE: one power curve for the whole game =================
// 1) Bonuses from Echoes, gear, the skill tree and training are added up and then softened, so the first few
//    picks feel big and stacking twenty of the same stat stops snowballing.
// 2) Training tracks give attributes on a falling curve and stop at level 20.
// 3) Enemy strength follows act AND depth inside the act. Every boss's health and damage come from its act
//    (not from hand-typed numbers), with a small per-boss correction measured in test fights.
// melee races stand in harm's way, so they get innate toughness
const RACE_ARMOR = { blade: 0.2, mask: 0, light: 0, relic: 0.18 };
function softCap(x, cap) { return x > 0 ? cap * (1 - Math.exp(-x / cap)) : x; }
const TRACK_MAX = 20;
function trackAttr(lv) { return Math.min(lv, 10) * 0.5 + Math.max(0, Math.min(lv, TRACK_MAX) - 10) * 0.25; }
function trackBonus(k) { let n = 0; for (const t in TRACKS) if (TRACKS[t].a.includes(k)) n += trackAttr(P.track ? P.track[t] : 0); return n; }
function calcStats() {
  const m = mergedMods(), a = k => attrVal(k, R);
  const dmgM = softCap(m.dmg + m.meleeDmg, 1.2), dmgR = softCap(m.dmg + m.rangedDmg, 1.2), dmgS = softCap(m.dmg + m.spiritDmg + m.specialDmg, 1.4);
  return { m,
    maxHp: Math.round((80 + a('end') * 8 + softCap(m.maxHp, 260)) * (1 + m.maxHpPct)),
    spd: (150 + a('spd') * 5) * (1 + softCap(m.moveSpd, 0.55)),
    melee: (1 + (a('str') - 5) * 0.055) * (1 + dmgM), ranged: (1 + (a('tec') - 5) * 0.045) * (1 + dmgR), spirit: (1 + (a('rei') - 5) * 0.055) * (1 + dmgS),
    crit: Math.min(0.55, 0.05 + a('tec') * 0.004 + softCap(m.crit, 0.3)), critDmg: 1.5 + softCap(m.critDmg - 0.5, 0.9),
    atkSpd: (1 + (a('spd') - 5) * 0.025) * (1 + softCap(m.atkSpd, 0.45)), resMax: 100 + a('rei') * 4, resRegen: 1 + (a('ctl') - 5) * 0.07 + softCap(m.resRegen, 1),
    cdr: clamp(a('ctl') * 0.01 + softCap(m.specialCdr, 0.45), 0, 0.5), armor: clamp(softCap(m.armor + (a('end') - 5) * 0.008, 0.6) + (RACE_ARMOR[P.race] || 0), 0, 0.65) };
}
// lifesteal and regen are softened inside the battle copy of the mods
{ const sb = startBattle; startBattle = function (cfg) { sb(cfg); if (!E || !E.p) return; const m = E.m; m.lifesteal = softCap(m.lifesteal, 0.07); m.regen = softCap(m.regen, 3); m.ultGain = softCap(m.ultGain, 1.2); m.thorns = softCap(m.thorns, 40);
  const p = E.p; p.dodgeMax = clamp(p.dodgeMax, 1, 4); p.dodgeCh = p.dodgeMax; }; }
// enemies: act + depth in the act + danger rank + endless wave
function actScale() {
  const a = R ? R.act : 0, rank = R ? R.rank || 0 : 0, w = E && E.cfg.endlessWave || 0;
  let row = 0; try { if (R && R.map && R.at) row = nodeById(R.at).row; } catch (e) {}
  return { hp: (1 + a * 0.62 + row * 0.07 + rank * 0.3) * (1 + w * 0.1), dmg: (1 + a * 0.32 + row * 0.035 + rank * 0.18) * (1 + w * 0.045) };
}
// bosses: health and damage by act
const BOSS_HP = [4400, 6900, 9000, 15000, 24000], BOSS_DMG = [8, 11, 14, 18, 22];
const KIND_HP = { giant: 1.15, beast: 1.0, sword: 0.95, caster: 0.9, archer: 0.9, collector: 1.0 };
// per-boss corrections measured in bot fights (see test/tune.js); 1 = untouched
const BOSS_TUNE = {iren: {hp: 0.95, dmg: 1.21}, sen: {hp: 0.92, dmg: 1.35}, gnash: {hp: 0.92, dmg: 1.07}, gorgath: {hp: 1.29, dmg: 0.69}, marrowmaw: {hp: 0.98, dmg: 1.07}, ilse: {hp: 1.23, dmg: 0.79}, kael: {hp: 1.1, dmg: 0.83}, madame: {hp: 0.82, dmg: 1.32}, saye: {hp: 0.86, dmg: 1.35}, seraphine: {hp: 1.29, dmg: 0.82}, librarian: {hp: 1.12, dmg: 0.9}, elder: {hp: 1.06, dmg: 1.07}, tide: {hp: 0.92, dmg: 1.07}, twins: {hp: 1.19, dmg: 0.81}, astra: {hp: 1.18, dmg: 0.95}, tallow: {hp: 0.85, dmg: 1.25}, ratchet: {hp: 0.85, dmg: 1.08}, kite: {hp: 0.78, dmg: 1.35}, brine: {hp: 1.31, dmg: 0.7}, morrow: {hp: 0.93, dmg: 1.19}, vesper: {hp: 1.29, dmg: 0.87}, auren: {hp: 0.7, dmg: 1.07}, choir: {hp: 1.4, dmg: 0.68}, crane: {hp: 1.02, dmg: 1.29}, marshal: {hp: 1.09, dmg: 1.07}, reflection: {hp: 1.1, dmg: 1.22}, pyre: {hp: 1.17, dmg: 0.91}, zephyra: {hp: 0.82, dmg: 1.11}, bell: {hp: 1.09, dmg: 1.01}};
function bossAct(id) {
  const B = BOSSES[id];
  if (R && R.endless) return Math.min(4, Math.floor((E.cfg.endlessWave || 0) / 10));
  if (R && R.acts && !B.trial) return R.act;
  if (B.trial) { // trials sit at the act their requirement needs, or where you are now
    const need = { spirit: 0, molt: 0, hollowself: 0, examiner: 1, bondkeeper: 1, spirit2: 2, seraph: 2, oneheart: 2, pale: 3 }[id]; return Math.max(need != null ? need : 1, R && R.acts ? R.act : 0);
  }
  return Math.min(4, (P.actsCleared || []).filter(Boolean).length);
}
function bossTarget(id) {
  const B = BOSSES[id], a = bossAct(id), t = BOSS_TUNE[id] || {}, rank = R ? R.rank || 0 : 0, w = E && E.cfg.endlessWave ? 1 + E.cfg.endlessWave * 0.04 : 1;
  const hp = BOSS_HP[a] * (KIND_HP[B.kind] || 1) * (B.trial ? 0.85 : B.rare ? 1.2 : 1) * (t.hp || 1);
  const dmg = BOSS_DMG[a] * (B.trial || B.rare ? 1.15 : 1) * (t.dmg || 1) * (1 + rank * 0.15) * w;
  // trials started from the Altar happen outside an expedition, with no Echoes
  if (!R && B.trial) return { hp: hp * 0.42, dmg: dmg * 0.8, act: a };
  return { hp, dmg, act: a };
}
// all player damage is scaled down once here so ordinary enemies stop melting
const PLAYER_DMG = 0.6, RACE_DMG = { blade: 1.12, mask: 0.85, light: 1.05, relic: 1.3 };
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) { return he(e, o.echo || o.raw ? base : base * PLAYER_DMG * (RACE_DMG[P.race] || 1), kind, o); }; }
// race passives for sustain: melee races without devour or motes heal a little on every kill
const RACE_KILLHEAL = { blade: 0.03, relic: 0.025 };
{ const ke = killEnemy; killEnemy = function (e) { ke(e); if (E && E.p && RACE_KILLHEAL[P.race] && !e.boss && e.t !== 'clone' && e.t !== 'dummy' && E.cfg.room !== 'hub') { const p = E.p; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * RACE_KILLHEAL[P.race] * (heatOn && heatOn('famine') ? 0.6 : 1)); } }; }
// first-act elites are a lesson, not a wall
{ const se = spawnEnemy; spawnEnemy = function (t, o) { const e = se(t, o); if (e.elite && R && !R.endless && (R.act || 0) === 0) { e.maxHp *= 0.72; e.hp = e.maxHp; e.dmg *= 0.85; } return e; }; }
// training stops at level 20: the screen says so, and levels bought past it before this fix are refunded
function trackRefund() { if (!P || !P.track) return; let back = 0; for (const k in P.track) { while (P.track[k] > TRACK_MAX) { P.track[k]--; back += trackCost(P.track[k]); } } if (back) { P.shards += back; save(); setTimeout(() => toast(`Training is capped at level ${TRACK_MAX}. Refunded ${back.toLocaleString()} shards for levels past it.`), 600); } }
{ const hs = hubStatus; hubStatus = function (b) { trackRefund(); hs(b);
  b.querySelectorAll('[data-tr]').forEach(btn => { const k = btn.dataset.tr; if (P.track[k] >= TRACK_MAX) { btn.disabled = true; btn.textContent = 'MAX'; btn.classList.remove('btn-pri'); } });
  b.querySelectorAll('.track').forEach((el, i) => { const k = Object.keys(TRACKS)[i], lv = P.track[k]; const s = el.querySelector('b span'); if (s) s.textContent = `Lv ${lv} / ${TRACK_MAX}`; });
  const f = b.querySelector('.fine'); if (f) f.textContent = `Training costs Spirit Shards and is permanent. Each track tops out at level ${TRACK_MAX}; levels give less as they climb.`;
  onAll('[data-tr]', e => { const k = e.dataset.tr, c = trackCost(P.track[k]); if (P.track[k] >= TRACK_MAX) return; if (P.shards >= c) { P.shards -= c; P.track[k]++; SFX.confirm(); save(); showHub('status'); } }); }; }
{ const sh = showHub; showHub = function (tab) { trackRefund(); return sh(tab); }; }
