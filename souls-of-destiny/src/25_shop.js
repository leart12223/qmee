// ================= TRAINING TRACKS, EMPORIUM, CHESTS =================
// Mentor training is three general tracks; each level raises two underlying attributes.
const TRACKS = {
  power: { n: 'Power', d: 'Hit harder with every attack and land more critical hits.', a: ['str', 'tec'], col: '#ff3b5c', icon: '⚔' },
  vitality: { n: 'Vitality', d: 'More health, tougher defence, quicker on your feet.', a: ['end', 'spd'], col: '#5fe08a', icon: '✚' },
  spirit: { n: 'Spirit', d: 'Stronger abilities, a bigger resource pool and faster cooldowns.', a: ['rei', 'ctl'], col: '#79b6ff', icon: '✦' },
};
const trackCost = lvl => Math.round(50 + lvl * 38 + Math.pow(Math.max(0, lvl - 8), 1.6) * 22);

// Cosmetics: pure looks, no stats.
const COSMETICS = [
  { id: 'hat_band', n: 'Red Bandana', slot: 'hat', style: 'bandana', col: '#c43030', r: 'c', price: 90 },
  { id: 'hat_wide', n: 'Wanderer Hat', slot: 'hat', style: 'wide', col: '#3a2a1e', r: 'c', price: 140 },
  { id: 'hat_hood', n: 'Shadow Hood', slot: 'hat', style: 'hood', col: '#1a1a24', r: 'c', price: 140 },
  { id: 'hat_kasa', n: 'Reed Kasa', slot: 'hat', style: 'kasa', col: '#c8a86a', r: 'r', price: 240 },
  { id: 'hat_circ', n: 'Silver Circlet', slot: 'hat', style: 'circlet', col: '#d8dde6', r: 'r', price: 260 },
  { id: 'hat_fox', n: 'Festival Fox Mask', slot: 'hat', style: 'fox', col: '#f4f1e8', r: 'e', price: 480 },
  { id: 'hat_horn', n: 'Horned Helm', slot: 'hat', style: 'horns', col: '#5a5a6e', r: 'e', price: 520 },
  { id: 'hat_crown', n: 'Spirit Crown', slot: 'hat', style: 'crown', col: '#ffc24a', r: 'l', price: 1200 },
  { id: 'cape_short', n: 'Short Cape', slot: 'cape', style: 'short', col: '#2b3f73', r: 'c', price: 150 },
  { id: 'cape_white', n: 'White Mantle', slot: 'cape', style: 'long', col: '#f2f2f2', r: 'r', price: 320 },
  { id: 'cape_tatter', n: 'Tattered Cloak', slot: 'cape', style: 'tatter', col: '#3a2a3a', r: 'r', price: 320 },
  { id: 'cape_crimson', n: 'Crimson Mantle', slot: 'cape', style: 'long', col: '#a01e2a', r: 'e', price: 600 },
  { id: 'cape_void', n: 'Void Shroud', slot: 'cape', style: 'tatter', col: '#120f1a', glow: '#ff6fd0', r: 'l', price: 1400 },
  { id: 'tr_ember', n: 'Ember Trail', slot: 'trail', style: 'ember', col: '#ff7a2e', r: 'c', price: 160 },
  { id: 'tr_petal', n: 'Petal Trail', slot: 'trail', style: 'petal', col: '#ffb0c8', r: 'r', price: 340 },
  { id: 'tr_ink', n: 'Ink Trail', slot: 'trail', style: 'ink', col: '#111111', r: 'r', price: 340 },
  { id: 'tr_volt', n: 'Volt Trail', slot: 'trail', style: 'spark', col: '#fff36b', r: 'e', price: 650 },
  { id: 'tr_star', n: 'Starfall Trail', slot: 'trail', style: 'star', col: '#bfe8ff', r: 'l', price: 1300 },
  { id: 'au_frost', n: 'Frost Aura', slot: 'aura', col: '#9fe8ff', r: 'r', price: 300 },
  { id: 'au_blood', n: 'Crimson Aura', slot: 'aura', col: '#ff3b5c', r: 'r', price: 300 },
  { id: 'au_void', n: 'Void Aura', slot: 'aura', col: '#a07bff', r: 'e', price: 620 },
  { id: 'au_gold', n: 'Golden Aura', slot: 'aura', col: '#ffc24a', r: 'l', price: 1300 },
  { id: 'au_black', n: 'Black Pressure', slot: 'aura', col: '#0a0a10', r: 'l', price: 1500 },
];
// Armour and extra charms join the equipment list (they carry stats).
ITEMS.push(
  { id: 'ar_robe', n: 'Padded Robe', slot: 'armor', d: '+18 max HP', m: { maxHp: 18 }, r: 'c', price: 160, col: '#6a5a4a' },
  { id: 'ar_hunter', n: 'Hunter Leathers', slot: 'armor', d: '+8% move speed, +10 max HP', m: { moveSpd: 0.08, maxHp: 10 }, r: 'c', price: 210, col: '#5a3a22' },
  { id: 'ar_scale', n: 'Spirit Scale Vest', slot: 'armor', d: '-8% damage taken', m: { armor: 0.08 }, r: 'r', price: 380, col: '#3a6a8a' },
  { id: 'ar_warden', n: 'Warden Plate', slot: 'armor', d: '-14% damage taken, -5% move speed', m: { armor: 0.14, moveSpd: -0.05 }, r: 'r', price: 440, col: '#8a8f9a' },
  { id: 'ar_shadow', n: 'Shadowweave', slot: 'armor', d: '+1 dodge charge, +5% move speed', m: { dodgeCharges: 1, moveSpd: 0.05 }, r: 'e', price: 720, col: '#2a2240' },
  { id: 'ar_ember', n: 'Ember Mail', slot: 'armor', d: '+10% damage, attackers take 8 and may burn', m: { dmg: 0.1, thorns: 8, burn: 0.06 }, r: 'e', price: 760, col: '#a0401e' },
  { id: 'ar_phantom', n: 'Phantom Shroud', slot: 'armor', d: '+10% crit chance, +30% crit damage', m: { crit: 0.1, critDmg: 0.3 }, r: 'l', price: 1500, col: '#1a1a2a' },
  { id: 'ar_regalia', n: 'Sovereign Regalia', slot: 'armor', d: '+15% damage, +30 max HP, -8% damage taken', m: { dmg: 0.15, maxHp: 30, armor: 0.08 }, r: 'l', price: 1700, col: '#c9a24a' },
  { id: 'ch_focus', n: 'Focus Bead', slot: 'charm', d: '+25% resource gain, -10% cooldowns', m: { resGain: 0.25, specialCdr: 0.1 }, r: 'r', price: 360 },
  { id: 'ch_fang', n: 'Vampire Fang', slot: 'charm', d: 'Heal 3% of damage dealt', m: { lifesteal: 0.03 }, r: 'e', price: 680 },
  { id: 'ch_star', n: 'Fallen Star', slot: 'charm', d: 'Ultimate fills 35% faster', m: { ultGain: 0.35 }, r: 'e', price: 700 },
  { id: 'ch_heart', n: 'Second Heart', slot: 'charm', d: '+35 max HP, regenerate 0.5 HP per second', m: { maxHp: 35, regen: 0.5 }, r: 'l', price: 1400 },
);
const RAR_DEFAULT = { oak: 'c', cord: 'c', lens: 'c', coin: 'c', heart: 'r', feather: 'r', hourglass: 'r', thorn: 'c', crownbit: 'l', duelbell: 'l' };
const itemRar = it => it.r || RAR_DEFAULT[it.id] || (it.race ? 'r' : 'c');
const itemPrice = it => it.price || { c: 180, r: 380, e: 700, l: 1400 }[itemRar(it)];
const CHESTS = {
  basic: { n: 'Spirit Chest', price: 150, col: '#79b6ff', w: { c: 68, r: 25, e: 6, l: 1 }, d: 'Mostly common finds, a small legendary chance.' },
  ornate: { n: 'Ornate Chest', price: 420, col: '#b07bff', w: { c: 30, r: 42, e: 22, l: 6 }, d: 'Better odds for rare and epic pieces.' },
  mythic: { n: 'Mythic Reliquary', price: 1000, col: '#ffc24a', w: { c: 0, r: 35, e: 45, l: 20 }, d: 'Never common. One in five is legendary.' },
};
const DUPE_SHARDS = { c: 15, r: 40, e: 100, l: 250 };
function lootPool() {
  const pool = [];
  COSMETICS.forEach(c => pool.push({ kind: 'cos', id: c.id, n: c.n, r: c.r, slot: c.slot }));
  ITEMS.filter(i => (!i.race || i.race === P.race) && !i.secret).forEach(i => pool.push({ kind: 'item', id: i.id, n: i.n, r: itemRar(i), slot: i.slot }));
  ['c', 'r', 'e', 'l'].forEach(r => { pool.push({ kind: 'coins', n: 'Coin Pouch', r, amt: { c: 80, r: 200, e: 450, l: 1000 }[r] }); pool.push({ kind: 'shards', n: 'Shard Cluster', r, amt: { c: 30, r: 80, e: 180, l: 400 }[r] }); });
  return pool;
}
function rollChest(type) {
  const C = CHESTS[type], r = wpick(['c', 'r', 'e', 'l'], k => C.w[k]);
  const cand = lootPool().filter(x => x.r === r);
  const it = pick(cand);
  const res = Object.assign({}, it);
  if (it.kind === 'cos') { if (P.cos.owned.includes(it.id)) { res.dupe = DUPE_SHARDS[r]; P.shards += res.dupe; } else P.cos.owned.push(it.id); }
  else if (it.kind === 'item') { if (P.items.includes(it.id)) { res.dupe = DUPE_SHARDS[r]; P.shards += res.dupe; } else P.items.push(it.id); }
  else if (it.kind === 'coins') P.coins += it.amt;
  else P.shards += it.amt;
  return res;
}
function migrateChar(c) {
  if (c.coins == null) c.coins = 150;
  if (!c.track) c.track = { power: 0, vitality: 0, spirit: 0 };
  if (!c.cos) c.cos = { owned: [], hat: null, cape: null, trail: null, aura: null };
  if (c.chests == null) c.chests = 1;
  if (c.equip && !('armor' in c.equip)) c.equip.armor = null;
  if (!c.actsCleared) { c.actsCleared = []; for (const id in c.defeated) for (const k in RACE_ACTS) { const i = RACE_ACTS[k].findIndex(a => ACT_BOSS[a] === id || (ACT_BOSSES[a] || []).includes(id)); if (i >= 0) c.actsCleared[i] = true; } }
}
