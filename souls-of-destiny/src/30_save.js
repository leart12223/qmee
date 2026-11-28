// ================= SAVE & CHARACTER =================
const SAVE_KEY = 'souls-of-destiny-v1';
let SV = null;   // whole save
let P = null;    // active character
function defaultSave() { return { v: 1, chars: [], active: 0, slots: 1, ach: {}, settings: { sound: true, shake: true, tips: true } }; }
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SV)); } catch (e) {} }
function load() {
  try { const s = localStorage.getItem(SAVE_KEY); if (s) { SV = Object.assign(defaultSave(), JSON.parse(s)); } } catch (e) { SV = null; }
  if (!SV) SV = defaultSave();
  SV.chars.forEach(migrateChar);
  P = SV.chars[SV.active] || null;
}
function resetSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} SV = defaultSave(); P = null; }

function newCharacter(look, name) {
  return {
    id: 'c' + Date.now().toString(36), name, look, race: null, trained: { str: 0, spd: 0, end: 0, rei: 0, tec: 0, ctl: 0 },
    shards: 0, coins: 150, chests: 1, track: { power: 0, vitality: 0, spirit: 0 }, cos: { owned: [], hat: null, cape: null, trail: null, aura: null }, tree: {}, special: null, equip: { weapon: null, charm: null, relic: null, armor: null }, items: ['oak'],
    blade: { name: 'Hoshikage', cry: 'Wake, and cut the night', element: 'lightning', persona: 'proud', spiritCol: '#79b6ff', hilt: 'Ring guard', bladeCol: '#dfe8ff', shape: 'longblade', ascForm: 'armor', ascCol: '#79b6ff', stage: 0, bond: 0 },
    mask: { mask: 'Skull', marks: 'Stripes', markCol: '#d0233a', horns: 'Ram', claws: 'Long', bodyCol: '#1e1b22', beamCol: '#ff3b5c', auraCol: '#ff5470', stage: 0, path: null, essence: 0, mutations: [], form: 'panther', relName: 'Nightfang', relCry: 'Hunt', bladeCol: '#d8d2c0', eclipse: false },
    light: { weapon: 'bow', col: '#7ff0ff', shape: 'Arrow', fire: 'single', mark: null, stage: 0, wings: 'Feather', halo: 'Ring', auraCol: '#7ff0ff' },
    relic: { object: 'watch', col: '#ffc24a', phrase: 'Tick, and take hold', construct: 'Chrome', stage: 0 },
    stats: { runs: 0, wins: 0, kills: 0, bossKills: 0, bestAct: 0, bestRoom: 0, endlessWave: 0, endlessKills: 0, fastBoss: {}, bestBuild: [], deaths: 0 },
    defeated: {}, intro: false, created: Date.now(),
  };
}
function setRace(ch, race) {
  ch.race = race; ch.special = Object.keys(SPECIALS[race])[0];
  ch.equip.charm = 'oak';
}
function trackBonus(k) { let n = 0; for (const t in TRACKS) if (TRACKS[t].a.includes(k)) n += (P.track ? P.track[t] : 0); return n; }
function attrVal(k, R) { return RACES[P.race].base[k] + P.trained[k] + trackBonus(k) + (R && R.attr ? R.attr[k] || 0 : 0) + (P.race === 'mask' && P.mask.path === 'swift' && k === 'spd' ? 2 : 0); }
function trainCost(k) { return 30 + P.trained[k] * 22 + Math.max(0, P.trained[k] - 5) * 20; }
// permanent modifier bundle: tree + equipment
function permMods() {
  const m = baseMods();
  for (const n of TREES[P.race]) if (P.tree[n.id] && n.m) for (const k in n.m) m[k] = (m[k] || 0) + n.m[k];
  for (const slot of ['weapon', 'charm', 'relic', 'armor']) { const it = ITEMS.find(i => i.id === P.equip[slot]); if (it) for (const k in it.m) m[k] = (m[k] || 0) + it.m[k]; }
  if (P.race === 'mask') { const st = MASK_STAGES[P.mask.stage]; m.maxHp += st.hp; m.dmg += st.dmg; if (P.mask.path === 'brute') m.maxHp += 30; if (P.mask.path === 'mender') m.regen += 1.5; if (P.mask.mutations.includes('longclaw')) m.clawReach = 0.35; if (P.mask.mutations.includes('eye')) m.woundCrit = 0.12; if (P.mask.mutations.includes('shell')) m.armor += 0.15; }
  if (P.race === 'light' && P.light.mark === 'percept') m.maxHpPct = -0.1;
  if (P.race === 'light' && P.light.mark === 'element') m.dmg -= 0.1;
  if (P.race === 'relic' && P.relic.stage >= 3) { m.dmg += 0.1; m.armor += 0.08; }
  if (P.race === 'blade' && P.blade.stage >= 2) m.dmg += 0.08;
  return m;
}
const hasFlag = f => TREES[P.race].some(n => n.flag === f && P.tree[n.id]);
function baseMods() {
  return { dmg: 0, meleeDmg: 0, rangedDmg: 0, spiritDmg: 0, specialDmg: 0, atkSpd: 0, crit: 0, critDmg: 0.5, moveSpd: 0, maxHp: 0, maxHpPct: 0, regen: 0, lifesteal: 0, armor: 0, frail: 0,
    dodgeCharges: 0, dodgeDist: 0, dodgeNova: 0, dodgeDmg: 0, fireTrail: 0, burn: 0, chill: 0, shock: 0, bleed: 0, chain: 1, wildfire: 0, shatter: 0, overload: 0, hemo: 0,
    pierce: 0, projectiles: 0, shotBoom: 0, farDmg: 0, explodeOnKill: 0, killHeal: 0, specialCdr: 0, resGain: 0, resRegen: 0, ultGain: 0, ultDur: 0, blockReflect: 0, parryWindow: 0, parryHeal: 0,
    thorns: 0, gold: 0, revive: 0, execute: 0, momentum: 0, cataclysm: 0, wave3: 0, sigilTwice: 0, riposteMul: 0, aura: 0, sealedElem: 0, relDur: 0, techTwice: 0, domain: 0,
    devourHeal: 0, devourBuff: 0, beamW: 0, beamDmg: 0, fastDevour: 0, devourBlast: 0, ultExtend: 0, formPower: 0, essence: 0, biteHeal: 0, clawReach: 0, woundCrit: 0,
    moteGain: 0, moteHeal: 0, blockShots: 0, wingShots: 0, range: 0, propDmg: 0, propMulti: 0, propExplode: 0, propRange: 0, orbit: 0, killProp: 0, formArmor: 0 };
}
// ----- achievements -----
function unlockAch(id) {
  if (!SV || SV.ach[id]) return; const a = ACHIEVEMENTS.find(x => x.id === id); if (!a) return;
  SV.ach[id] = Date.now(); if (P) P.shards += a.sh; save();
  toast(`🏆 ${a.n} · +${a.sh} shards`);
}
function allWinCheck() { const races = new Set(SV.chars.filter(c => c.stats.wins > 0).map(c => c.race)); if (races.size >= 4) unlockAch('win_all'); }
