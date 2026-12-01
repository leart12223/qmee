// ================= EXPEDITIONS =================
const NODE = { trial: ['⚡', 'Trial', '#ffc24a'], combat: ['⚔', 'Battle', '#c9cfe8'], elite: ['☠', 'Elite', '#ffc24a'], boss: ['♛', 'Boss', '#ff3b5c'], shop: ['$', 'Shop', '#7fe0a0'], rest: ['✚', 'Rest', '#79b6ff'],
  train: ['▲', 'Training', '#b07bff'], treasure: ['◆', 'Treasure', '#ffd36b'], event: ['?', 'Event', '#ff8ad8'], rare: ['★', 'Rare', '#ffffff'] };
function actBoss(area) { R.bossPick = R.bossPick || {}; if (!R.bossPick[area]) R.bossPick[area] = ACT_BOSSES[area] ? pick(ACT_BOSSES[area]) : ACT_BOSS[area]; return R.bossPick[area]; }
function startRun(rank = 0) {
  const acts = [];
  R = { act: 0, rank, acts, map: null, at: null, hp: null, gold: 0, mods: runMods(), ups: [], attr: {}, kills: 0, essence: 0, rooms: 0, start: Date.now(), revived: false, riftUsed: false, carryUlt: 0, shards: 0, bossTimes: [], curse: 0 };
  P.stats.runs++; save();
  R.hp = calcStats().maxHp;
  chooseRegion(0, () => { R.map = genMap(0); showMap(); });
}
function genMap(act) {
  const rows = [];
  for (let r = 0; r < 7; r++) {
    const n = r === 0 || r === 6 ? 1 : randi(2, 3), cols = shuffle([0, 1, 2, 3]).slice(0, n).sort();
    rows.push(cols.map(c => ({ id: r + '-' + c, row: r, col: r === 0 || r === 6 ? 1.5 : c, type: 'combat', next: [] })));
  }
  for (let r = 1; r < 6; r++) for (const nd of rows[r]) {
    nd.type = wpick(['combat', 'elite', 'event', 'shop', 'rest', 'treasure', 'train'], t => ({ combat: 38, elite: r >= 2 ? 14 : 0, event: 15, shop: r >= 2 ? 9 : 3, rest: r >= 3 ? 10 : 2, treasure: 7, train: 7 }[t]));
    if (nd.type === 'event' && chance(0.09 + (P.stats.runs > 3 ? 0.03 : 0))) nd.type = 'rare';
  }
  if (!rows[4].some(n => n.type === 'rest' || n.type === 'shop')) rows[4][0].type = chance(0.5) ? 'rest' : 'shop';
  const aw = P && nextAwakening(); if (aw && aw.ready && R && !R.trialDone) rows[3][0].type = 'trial';
  rows[6][0].type = 'boss';
  for (let r = 0; r < 6; r++) {
    for (const nd of rows[r]) { const nx = rows[r + 1].filter(m => Math.abs(m.col - nd.col) <= 1.6); (nx.length ? nx : [rows[r + 1].reduce((a, b) => (Math.abs(a.col - nd.col) < Math.abs(b.col - nd.col) ? a : b))]).forEach(m => nd.next.push(m.id)); }
    for (const m of rows[r + 1]) if (!rows[r].some(n => n.next.includes(m.id))) { const nd = rows[r].reduce((a, b) => (Math.abs(a.col - m.col) < Math.abs(b.col - m.col) ? a : b)); nd.next.push(m.id); }
  }
  return { rows, act, area: R ? R.acts[act] : null };
}
const nodeById = id => R.map.rows.flat().find(n => n.id === id);
function availableNodes() { if (!R.at) return R.map.rows[0]; const cur = nodeById(R.at); return cur.next.map(nodeById); }
function enterNode(nd) {
  SFX.click(); R.at = nd.id; nd.done = true; save();
  const area = R.acts[R.act];
  switch (nd.type) {
    case 'combat': return battleRoom(area, false);
    case 'elite': return battleRoom(area, true);
    case 'boss': return bossIntro(actBoss(area), () => bossRoom(area));
    case 'trial': { const s = nextAwakening(); if (!s || !s.ready) return showMap(); return bossIntro(s.trial, () => { hideScreens(); startBattle({ area, room: 'boss', boss: s.trial, label: 'Trial · ' + s.n, onEnd: res => { R.hp = res.hp; if (!res.won) return runOver(false); R.trialDone = true; P.defeated[s.trial] = true; save(); s.win(() => showMap()); save(); } }); }); }
    case 'shop': return showShop();
    case 'rest': return showRest();
    case 'train': return showTraining();
    case 'treasure': return showTreasure();
    case 'event': return showEvent(chance(0.35) ? RACE_EVENTS[P.race] : pick(EVENTS));
    case 'rare': return showEvent(wpick(RARE_EVENTS.filter(e => e.id !== 'apex' || P.race === 'mask' || chance(0.4)), e => e.w), true);
  }
}
function makeWaves(act, elite) {
  const pools = [['grunt', 'runner', 'shooter', 'swarm'], ['grunt', 'runner', 'shooter', 'charger', 'caster', 'swarm'], ['grunt', 'shooter', 'charger', 'caster', 'brute', 'runner']];
  const pool = pools[Math.min(2, act)], n = act === 0 ? 2 : 3, waves = [];
  for (let w = 0; w < n; w++) {
    const cnt = randi(3, 5) + Math.round(act * 1.3) + (R ? R.rank : 0), list = [];
    for (let i = 0; i < cnt; i++) { const t = pick(pool); list.push({ t }); if (t === 'swarm') list.push({ t: 'swarm' }, { t: 'swarm' }); }
    if (act >= 1 && w === n - 1) list.push({ t: 'brute' });
    waves.push(list);
  }
  if (elite) { const k = act >= 2 ? 2 : 1; for (let i = 0; i < k; i++) waves[0].push({ t: pick(['brute', 'charger', 'caster', 'grunt']), elite: true, mods: shuffle(Object.keys(ELITE_MODS)).slice(0, act >= 1 ? 2 : 1) }); }
  return waves;
}
function battleRoom(area, elite) {
  hideScreens();
  startBattle({ area, room: elite ? 'elite' : 'combat', waves: makeWaves(R.act, elite), label: `${AREAS[area].n} · ${elite ? 'Elite' : 'Battle'}`, onEnd: res => afterRoom(res, elite) });
}
function bossRoom(area) {
  hideScreens(); const id = actBoss(area);
  startBattle({ area, room: 'boss', boss: id, label: AREAS[area].n, onEnd: res => afterBoss(res, id) });
}
function afterRoom(res, elite) {
  R.hp = res.hp; R.carryUlt = res.ult;
  if (!res.won) return runOver(false);
  R.rooms++; R.shards += elite ? 8 : 3;
  if (res.dmgTaken === 0) unlockAch('nohit');
  if (R.gold >= 400) unlockAch('rich');
  P.stats.bestRoom = Math.max(P.stats.bestRoom, R.act * 7 + nodeById(R.at).row + 1);
  if (elite && chance(0.35)) grantItem();
  offerUpgrades(elite ? 1 : 0, () => showMap(), elite ? 'Elite defeated' : 'Room cleared');
}
function afterBoss(res, id) {
  R.hp = res.hp; R.carryUlt = 0;
  if (!res.won) return runOver(false);
  P.defeated[id] = true; P.stats.bossKills++; R.shards += 25 * (R.act + 1); unlockAch('boss1');
  P.actsCleared = P.actsCleared || []; const newAct = !P.actsCleared[R.act]; P.actsCleared[R.act] = true;
  if (newAct) { const un = REGIONS.filter(g => g.req && g.req.act === R.act && (g.races === 'all' || g.races.includes(P.race))); if (un.length) setTimeout(() => toast('New region unlocked: ' + un.map(g => AREAS[g.a].n).join(', ')), 600); }
  if (res.bossTime) { const b = P.stats.fastBoss; if (!b[id] || res.bossTime < b[id]) b[id] = Math.round(res.bossTime); }
  if (SV.slots < 2) { SV.slots = 2; toast('A new character slot is open'); }
  if (R.act === 2 || chance(0.5)) grantItem();
  P.chests = (P.chests || 0) + 1; R.coinsBoss = (R.coinsBoss || 0) + 40; toast('+1 Spirit Chest');
  if (P.race === 'blade' && P.blade.stage >= 1) P.blade.bond++;
  save();
  if (R.act === 4) return offerUpgrades(3, () => runOver(true), 'The throne falls');
  offerUpgrades(2, () => { R.act++; R.hp = Math.min(calcStats().maxHp, R.hp + calcStats().maxHp * 0.3); chooseRegion(R.act, () => { R.map = genMap(R.act); R.at = null; showMap(); }); }, 'Boss defeated');
}
function grantItem(forceAny) {
  const pool = ITEMS.filter(i => !i.secret && !P.items.includes(i.id) && (!i.race || i.race === P.race));
  if (!pool.length) { R && (R.gold += 60); toast('+60 gold'); return null; }
  const it = pick(pool); P.items.push(it.id); save(); toast(`New gear: ${it.n}`); return it;
}
// ----- upgrades -----
function upgradePool() { const m = mergedMods(); return UPGRADES.filter(u => (!u.race || u.race === P.race) && (!u.q || u.q(m)) && !(u.max && (R.ups.find(x => x.id === u.id) || {}).lvl >= u.max)); }
function rollUpgrades(n, boost) {
  const pool = upgradePool(), out = [];
  const raceW = u => (u.race ? 1.6 : 1);
  for (let i = 0; i < n && pool.length; i++) {
    const rar = wpick(['c', 'r', 'e', 'l'], r => RAR[r].w * (boost && r !== 'c' ? 1 + boost * 0.9 : 1) * (boost && r === 'c' ? 1 / (1 + boost) : 1));
    let cand = pool.filter(u => u.r === rar && !out.includes(u)); if (!cand.length) cand = pool.filter(u => !out.includes(u)); if (!cand.length) break;
    // synergy bias: prefer things that interact with what you have
    const owned = new Set(R.ups.map(u => UPGRADES.find(x => x.id === u.id)).filter(Boolean).map(u => u.t).filter(Boolean));
    out.push(wpick(cand, u => raceW(u) * (u.t && owned.has(u.t) ? 2 : 1) * (u.q ? 2 : 1)));
  }
  return out;
}
function applyUpgrade(u) {
  const ex = R.ups.find(x => x.id === u.id); if (ex) ex.lvl++; else R.ups.push({ id: u.id, n: u.n, r: u.r, lvl: 1 });
  const before = calcStats().maxHp; u.a(R.mods, true); const after = calcStats().maxHp; if (after > before && !E) R.hp += 0;
  if (u.r === 'l') unlockAch('legend');
}
// ----- end of run -----
function runOver(won) {
  const kept = won ? 1 : 0.75, shards = Math.round((R.shards + R.kills * 0.2 + (won ? 60 * (1 + R.rank * 0.5) : 0)) * kept);
  const coins = Math.round(R.gold * 0.5 + R.rooms * 5 + (R.coinsBoss || 0) + (won ? 150 * (1 + R.rank * 0.5) : 0)); P.coins += coins;
  P.shards += shards;
  if (won) { P.stats.wins++; P.stats.bestBuild = R.ups.slice().sort((a, b) => 'leruc'.indexOf(a.r) - 'leruc'.indexOf(b.r)).slice(0, 6).map(u => u.n); unlockAch('win'); allWinCheck(); if (SV.slots < 3) SV.slots = 3; if (P.stats.wins >= 2 && SV.slots < 4) SV.slots = 4; P.maxRank = Math.max(P.maxRank || 0, Math.min(4, R.rank + 1)); }
  else P.stats.deaths++;
  P.stats.bestAct = Math.max(P.stats.bestAct, R.act + (won ? 1 : 0));
  const summary = { won, act: R.act + 1, rooms: R.rooms, kills: R.kills, gold: R.gold, shards, coins, ups: R.ups.slice(), essence: R.essence, area: (AREAS[R.acts[R.act]] || AREAS[(R.acts || []).filter(Boolean).pop()] || { n: '' }).n, time: Math.round((Date.now() - R.start) / 1000) };
  R = null; save();
  showRunEnd(summary);
}
// ----- endless (The Rift) -----
function startEndless() {
  R = { act: 0, rank: 0, acts: ['rift'], gold: 0, mods: runMods(), ups: [], attr: {}, kills: 0, essence: 0, rooms: 0, start: Date.now(), revived: false, shards: 0, endless: true, bossesKilled: 0, carryUlt: 0, curse: 0 };
  R.hp = calcStats().maxHp;
  hideScreens();
  const modsAt = w => { const pool = Object.keys(ELITE_MODS); return w >= 25 ? shuffle(pool).slice(0, 3) : w >= 15 ? shuffle(pool).slice(0, 2) : [pick(pool)]; };
  startBattle({ area: 'rift', room: 'endless', label: 'The Rift', endlessWave: 0,
    waveGen: w => { const pool = ['grunt', 'runner', 'shooter', 'swarm', 'charger', 'caster', 'brute'].slice(0, Math.min(7, 3 + Math.floor(w / 2))); const list = []; const cnt = 4 + Math.floor(w * 0.9);
      if (w % 10 === 0) return []; for (let i = 0; i < cnt; i++) list.push({ t: pick(pool) }); if (w % 5 === 0) for (let i = 0; i < 1 + Math.floor(w / 10); i++) list.push({ t: pick(['brute', 'charger', 'caster']), elite: true, mods: modsAt(w) }); return list; },
    onWaveStart: w => { E.cfg.endlessWave = w; R.lastWave = w; SFX.wave(); if (w % 10 === 0) { const ids = Object.keys(ACT_BOSS).map(k => ACT_BOSS[k]).concat(['iren', 'seraphine', 'gorgath', 'choir', 'ratchet']); const id = pick(ids); spawnBoss(id); showCry(`Wave ${w}: ${BOSSES[id].n}`); } else showCry(`Wave ${w}`); },
    onWaveClear: (w, cont) => {
      if (w % 10 === 0) { R.bossesKilled++; P.stats.bossKills++; }
      if (w > P.stats.endlessWave) P.stats.endlessWave = w;
      if (w >= 20) unlockAch('wave20');
      R.shards += 2 + Math.floor(w / 3); E.p.hp = Math.min(E.p.maxHp, E.p.hp + E.p.maxHp * 0.08);
      if (w % 2 === 0) { R.hp = E.p.hp; offerUpgrades(w % 10 === 0 ? 2 : w % 5 === 0 ? 1 : 0, () => { $('#scr').hidden = true; const st = calcStats(); E.st = st; E.m = st.m; E.p.maxHp = st.maxHp; E.p.dodgeMax = 1 + st.m.dodgeCharges + (P.race === 'relic' && P.relic.object === 'shoes' ? 1 : 0); cont(); }, `Wave ${w} cleared`, true); }
      else setTimeout(cont, 700);
    },
    onEnd: res => { const w = (E && E.wave) || 0; endlessOver(res); } });
}
function endlessOver(res) {
  const wave = R.lastWave || 0;
  P.stats.endlessKills += R.kills; const shards = Math.round(R.shards + R.kills * 0.2); P.shards += shards; const coins = Math.round(R.kills * 1.5 + (R.lastWave || 0) * 8 + R.gold * 0.5); P.coins += coins;
  const sum_ = { endless: true, kills: R.kills, shards, coins, ups: R.ups.slice(), bosses: R.bossesKilled, best: P.stats.endlessWave };
  R = null; save(); showRunEnd(sum_);
}
// ----- practice -----
function startPractice() {
  R = null; hideScreens();
  const area = RACE_ACTS[P.race][0];
  const pw = () => [{ t: 'dummy' }, { t: 'grunt' }, { t: 'shooter' }, { t: 'runner' }];
  ENEMY_T.dummy = ENEMY_T.dummy || { hp: 400, spd: 0, dmg: 0, r: 14, ai: 'none', wind: 1, cd: 9, gold: 0 };
  startBattle({ area, room: 'practice', waves: [pw()], practiceWave: pw, label: 'Practice · no damage taken', onEnd: () => showHub() });
}
// ----- trials -----
function startTrial(id, onWin) {
  R = null; hideScreens();
  bossIntro(id, () => { hideScreens(); startBattle({ area: BOSSES[id].area, room: 'trial', boss: id, label: BOSSES[id].t, onEnd: res => { if (res.won) { P.defeated[id] = true; onWin(); save(); } else { toast('Trial failed. You can try again any time.'); showHub('power'); } } }); });
}

function chooseRegion(act, cb) {
  const opts = regionsFor(act);
  const open = opts.filter(regionOk);
  if (open.length === 1 && opts.length === 1) { R.acts[act] = open[0].a; return cb(); }
  setApp(`<div class="cre"><div class="eyebrow">Act ${act + 1} of 5 · ${ACT_NAMES[act]}</div><h1 class="h1">Choose your path</h1><p class="muted">Each region has its own enemies and its own boss. Clear deeper acts to unlock more.</p>
    <div class="regions">${opts.map(g => { const A = AREAS[g.a], ok = regionOk(g), bosses = (ACT_BOSSES[g.a] || [ACT_BOSS[g.a]]).map(b => BOSSES[b].n).join(' or '); const T = THEME[g.a] || THEME.rift;
      return `<button class="region ${ok ? '' : 'locked'}" data-rg="${g.a}" ${ok ? '' : 'disabled'} style="--ac:${(T.lights[0] || '#ffffff')};--bg1:${T.st[0]}"><b>${esc(A.n)}</b><small>${g.races === 'all' ? 'Shared realm' : RACES[P.race].n + ' realm'} · Boss: ${esc(ok ? bosses : '???')}</small><span>${ok ? esc(Object.values(A.en).slice(0, 4).map(e => e[0]).join(', ')) : esc(reqText(g))}</span></button>`; }).join('')}</div></div>`);
  onAll('[data-rg]', e => { R.acts[act] = e.dataset.rg; save(); cb(); toast(`Act ${act + 1}: ${AREAS[e.dataset.rg].n}`); });
}
