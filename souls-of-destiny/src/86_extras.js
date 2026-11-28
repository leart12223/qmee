// ================= EXTRAS: resume, heat pacts, daily challenge, rivals, run summary =================

let RUN_SUMMARY_PENDING = false;
// ----- Heat pacts (unlocked after your first full win) -----
const HEAT = {
  horde: { n: 'Horde', d: '+35% more enemies in every wave', h: 1 },
  fury: { n: 'Fury', d: 'Enemies deal +30% damage', h: 2 },
  iron: { n: 'Iron Flesh', d: 'Enemies have +35% HP', h: 2 },
  haste: { n: 'Haste', d: 'Enemies move 20% faster', h: 1 },
  frail: { n: 'Frailty', d: 'You have 25% less max HP', h: 1 },
  famine: { n: 'Famine', d: 'All healing is 40% weaker', h: 1 },
  heavy: { n: 'Heavy Feet', d: 'One fewer dash charge', h: 2 },
  tyrant: { n: 'Tyrants', d: 'Bosses have +40% HP and move faster', h: 2 },
};
const heatOn = k => !!(R && R.heat && R.heat.includes(k));
const heatTotal = list => (list || []).reduce((a, k) => a + (HEAT[k] ? HEAT[k].h : 0), 0);
{ const mw = makeWaves; makeWaves = function (act, elite) { const w = mw(act, elite); if (heatOn('horde')) for (const l of w) { const n = Math.ceil(l.length * 0.35); for (let i = 0; i < n; i++) l.push({ t: pick(l).t }); } return w; }; }
{ const se = spawnEnemy; spawnEnemy = function (t, o) { const e = se(t, o); if (R && R.heat) { if (heatOn('iron')) { e.maxHp *= 1.35; e.hp = e.maxHp; } if (heatOn('fury')) e.dmg *= 1.3; if (heatOn('haste')) e.spd *= 1.2; } return e; }; }
{ const sb = spawnBoss; spawnBoss = function (id, extra) { const n0 = E.bosses.length; sb(id, extra); const rv = BOSSES[id].rival ? 1 + Math.min(6, (P.rival && P.rival.lvl) || 0) * 0.15 : 1;
  for (const b of E.bosses.slice(n0)) { let k = rv; if (heatOn('tyrant')) { k *= 1.4; b.spd *= 1.15; } b.maxHp *= k; b.hp = b.maxHp; if (heatOn('fury')) b.dmg *= 1.3; } }; }
{ const cs = calcStats; calcStats = function () { const s = cs(); if (heatOn('frail')) s.maxHp = Math.round(s.maxHp * 0.75); return s; }; }
{ const mm = mergedMods; mergedMods = function () { const m = mm(); if (heatOn('heavy')) m.dodgeCharges = (m.dodgeCharges || 0) - 1; return m; }; }
{ const hl = heal; heal = function (n) { return hl(heatOn('famine') ? n * 0.6 : n); }; }

// ----- Rivals: one rival per race who comes back stronger every time you beat them -----
const RIVALS = {
  blade: { id: 'rival_blade', n: 'Kaito Varn', t: 'Your Rival · Bladebound', kind: 'sword', col: '#1e1e2a', col2: '#e8e8f0', r: 19, spd: 150, phases: [['dash', 'afterimage', 'spin'], ['dash3', 'cuts', 'afterimage'], ['cuts', 'dash3', 'bladestorm', 'afterimage']] },
  mask: { id: 'rival_mask', n: 'Hask', t: 'Your Rival · Maskborn', kind: 'beast', col: '#d8d2c0', col2: '#a01e2a', r: 24, spd: 145, phases: [['dash', 'pack', 'slam'], ['burrow', 'dash3', 'pack'], ['burrow', 'dash3', 'beam', 'pack']] },
  light: { id: 'rival_light', n: 'Celeste Arrowind', t: 'Your Rival · Lightwright', kind: 'archer', col: '#f4f6ff', col2: '#4aa8ff', r: 18, spd: 135, phases: [['fan', 'teleport', 'rain'], ['arrowwall', 'teleport', 'fan', 'rain'], ['arrowwall', 'spiral', 'gale', 'teleport']] },
  relic: { id: 'rival_relic', n: 'Dex Holloway', t: 'Your Rival · Relickin', kind: 'collector', col: '#3a3a4a', col2: '#ffb347', r: 20, spd: 125, phases: [['throw', 'magnet', 'dash'], ['throw', 'boxin', 'mirror'], ['magnet', 'throw', 'boxin', 'spiral']] },
};
const RIVAL_TALK = [
  'So you are the one everyone keeps talking about. Show me.',
  'Again? Good. I have been training since last time.',
  'I will not lose to you a third time.',
  'You keep getting stronger. So do I.',
  'Every scar you gave me, I kept. Come on!',
  'This is the last time. One of us stops here.',
];
for (const race in RIVALS) { const v = RIVALS[race]; BOSSES[v.id] = { n: v.n, t: v.t, q: RIVAL_TALK[0], area: 'threshold', hp: 1100, r: v.r, spd: v.spd, col: v.col, col2: v.col2, kind: v.kind, phases: v.phases, rival: true, sig: 'Your rival copies your race\'s style and gets stronger every time you win.' };
  BOSS_LINES[v.id] = ['Is that all you have?', 'Fine. Everything I have, then!', 'Next time... I will win.']; BOSS_FINAL[v.id] = 'lines'; }
NODE.rival = ['⚔', 'Rival', '#ff6fd0'];
{ const gm = genMap; genMap = function (act) { const M = gm(act); if ((act === 1 || act === 3) && R && !R.daily) { const row = M.rows[act === 1 ? 2 : 4], nd = row.find(n => n.type === 'combat' || n.type === 'elite') || row[row.length - 1]; if (nd && nd.type !== 'trial') nd.type = 'rival'; } return M; }; }
function rivalFight() {
  P.rival = P.rival || { lvl: 0, wins: 0 }; const v = RIVALS[P.race], B = BOSSES[v.id]; B.q = RIVAL_TALK[Math.min(RIVAL_TALK.length - 1, P.rival.lvl)];
  const area = R.acts[R.act];
  bossIntro(v.id, () => { hideScreens(); startBattle({ area, room: 'boss', boss: v.id, label: 'Rival · ' + v.n, onEnd: res => {
    R.hp = res.hp; R.carryUlt = res.ult; if (!res.won) return runOver(false);
    P.rival.lvl++; P.rival.wins++; R.rooms++; R.shards += 30 + P.rival.lvl * 10; P.coins += 60 + P.rival.lvl * 20;
    if (P.rival.wins >= 3 && !P.items.includes('rival_token')) { P.items.push('rival_token'); toast('Rival trophy: ' + ITEMS.find(i => i.id === 'rival_token').n); }
    save(); offerUpgrades(1, () => showMap(), `${v.n} beaten (${P.rival.wins})`);
  } }); });
}
ITEMS.push({ id: 'rival_token', n: 'Rival\'s Broken Token', slot: 'charm', r: 'l', d: '+15% damage, +1 dash charge (beat your rival 3 times)', m: { dmg: 0.15, dodgeCharges: 1 }, secret: true });
{ const en = enterNode; enterNode = function (nd) { if (nd.type === 'rival') { SFX.click(); R.at = nd.id; nd.done = true; save(); return rivalFight(); } return en(nd); }; }

// ----- damage-by-source and damage-taken tracking -----
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) { const d = he(e, base, kind, o); if (d && R && E && E.cfg.room !== 'practice' && E.cfg.room !== 'hub') { const p = E.p;
  const src = o.src || (p.form && (kind === 'melee' || kind === 'ranged') ? 'Transformed attacks' : { melee: P.race === 'light' ? 'Light saber / melee' : 'Melee attacks', ranged: 'Shots & thrown objects', spirit: 'Abilities & effects' }[kind] || 'Other');
  R.dmgBy = R.dmgBy || {}; R.dmgBy[src] = (R.dmgBy[src] || 0) + d; } return d; }; }
{ const hp = hurtPlayer; hurtPlayer = function (d, src, srcPos, o) { const p = E && E.p, before = p ? p.hp : 0; const r = hp(d, src, srcPos, o); if (p && R && E.cfg.room !== 'practice') { const lost = before - p.hp; if (lost > 0) { const n = src ? (src.boss ? BOSSES[src.bid].n : src.name || 'Area attacks & hazards') : 'Area attacks & hazards'; R.hurtBy = R.hurtBy || {}; R.hurtBy[n] = (R.hurtBy[n] || 0) + lost; } } return r; }; }

// ----- resume an expedition after closing the game -----
{ const sm = showMap; showMap = function () { if (R && !R.endless) { try { P.run = JSON.stringify(R); save(); } catch (e) {} } return sm(); }; }
{ const sr = startRun; startRun = function (rank) { delete P.run; sr(rank); if (R && !R.heat) { R.heat = (P.stats.wins > 0 ? (P.heat || []) : []).slice(); R.hp = calcStats().maxHp; } }; }
{ const ro = runOver; runOver = function (won) {
  const last = R ? { dmgBy: R.dmgBy || {}, hurtBy: R.hurtBy || {}, heat: R.heat || [], daily: R.daily } : null; delete P.run;
  const c0 = P.coins, s0 = P.shards; window.__lastRun = last; RUN_SUMMARY_PENDING = !!last; ro(won);
  if (last) { const ht = heatTotal(last.heat); if (ht) { const bc = Math.round((P.coins - c0) * ht * 0.12), bs = Math.round((P.shards - s0) * ht * 0.12); P.coins += bc; P.shards += bs; last.heatBonus = { bc, bs, ht }; }
    if (last.daily) { P.daily = P.daily || {}; if (won && P.daily.won !== last.daily) { P.daily.won = last.daily; P.coins += 300; P.chests = (P.chests || 0) + 1; last.dailyReward = true; } P.daily.last = last.daily; }
    if (won && ht >= 6) unlockAch('heat6'); save();
    const extra = `${last.heatBonus ? `<p class="heatline">Heat ${last.heatBonus.ht}: +${last.heatBonus.bc} coins, +${last.heatBonus.bs} shards</p>` : ''}${last.dailyReward ? '<p class="heatline">Daily challenge complete: +300 coins, +1 Spirit Chest</p>' : ''}`;
    const sg = document.querySelector('#app .statgrid'); if (sg && extra) sg.insertAdjacentHTML('afterend', extra); }
}; }
{ const se = showRunEnd; showRunEnd = function (s) { se(s); const L = window.__lastRun; if (!L || !RUN_SUMMARY_PENDING) return; RUN_SUMMARY_PENDING = false;
  const bars = (obj, col) => { const ent = Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 6), tot = ent.reduce((a, q) => a + q[1], 0) || 1; return ent.length ? ent.map(([k, v]) => `<div class="dbar"><span>${esc(k)}</span><i style="width:${Math.max(3, v / tot * 100)}%;background:${col}"></i><b>${Math.round(v)} · ${Math.round(v / tot * 100)}%</b></div>`).join('') : '<p class="muted">Nothing recorded.</p>'; };
  const html = `<h3 class="h3">Damage dealt</h3>${bars(L.dmgBy, '#ff3b5c')}<h3 class="h3">Damage taken from</h3>${bars(L.hurtBy, '#79b6ff')}`;
  const btnEl = document.getElementById('reHub'); if (btnEl) btnEl.insertAdjacentHTML('beforebegin', html); }; }

// ----- daily challenge -----
const todayKey = () => new Date().toISOString().slice(0, 10);
function dailySpec() { const rng = seedRng('daily' + todayKey()), keys = Object.keys(HEAT).slice(); const pacts = []; while (pacts.length < 3) { const k = keys.splice(Math.floor(rng() * keys.length), 1)[0]; pacts.push(k); }
  const bl = UPGRADES.filter(u => !u.race && !u.q && (u.r === 'e' || u.r === 'l')); return { pacts, blessing: bl[Math.floor(rng() * bl.length)].id }; }
function startDaily() { const D = dailySpec(); $('#scr').hidden = true; leaveHubWorld(); startRun(0); R.heat = D.pacts.slice(); R.daily = todayKey(); R.hp = calcStats().maxHp; const u = UPGRADES.find(x => x.id === D.blessing); if (u) { applyUpgrade(u); R.hp = calcStats().maxHp; } }

// ----- gate UI additions -----
{ const hh = hubHome; hubHome = function (b) { hh(b); const acts = b.querySelector('.actions'); if (!acts) return;
  let pre = '';
  if (P.run) { let r0 = null; try { r0 = JSON.parse(P.run); } catch (e) {} if (r0) pre += `<button class="act act-main resume" id="hResume"><b>Resume Expedition</b><span>Act ${r0.act + 1} · ${esc(AREAS[r0.acts[r0.act]] ? AREAS[r0.acts[r0.act]].n : '')} · ${r0.ups.length} Echoes · ${Math.round(r0.hp)} HP</span></button>`; }
  acts.insertAdjacentHTML('afterbegin', pre);
  const D = dailySpec(), done = P.daily && P.daily.won === todayKey();
  let post = `<button class="act daily" id="hDaily"><b>Daily Challenge ${done ? '✓' : ''}</b><span>${D.pacts.map(k => HEAT[k].n).join(' · ')} · Blessing: ${esc(UPGRADES.find(u => u.id === D.blessing).n)}${done ? ' · done today' : ' · first win: 300 coins + chest'}</span></button>`;
  if (P.stats.wins > 0) { const ht = heatTotal(P.heat); post += `<div class="opt heat"><label>Heat pacts · Heat ${ht} · +${ht * 12}% rewards</label><div class="chips">${Object.keys(HEAT).map(k => `<button class="chip ${(P.heat || []).includes(k) ? 'on' : ''}" data-heat="${k}" title="${esc(HEAT[k].d)}">${esc(HEAT[k].n)} +${HEAT[k].h}</button>`).join('')}</div><p class="fine">${(P.heat || []).length ? (P.heat || []).map(k => esc(HEAT[k].d)).join('. ') + '.' : 'Make expeditions harder for bigger rewards. Tap a pact to turn it on.'}</p></div>`; }
  else post += `<p class="fine">Heat pacts unlock after your first full expedition win.</p>`;
  const rv = P.rival && P.rival.wins ? `<p class="fine">Rival ${esc(RIVALS[P.race].n)}: beaten ${P.rival.wins} time${P.rival.wins > 1 ? 's' : ''}. They appear in acts 2 and 4.</p>` : `<p class="fine">A rival waits in acts 2 and 4 of every expedition.</p>`;
  const main = document.getElementById('hRun'); if (main) main.insertAdjacentHTML('afterend', post + rv);
  if (P.run) { const hr = document.getElementById('hRun'); if (hr) { hr.querySelector('b').textContent = 'New Expedition'; hr.classList.remove('act-main'); let armed = false; hr.onclick = () => { if (!armed) { armed = true; hr.querySelector('span').textContent = 'Tap again: this abandons your saved expedition'; return; } SFX.click(); $('#scr').hidden = true; leaveHubWorld(); startRun(P.rank || 0); }; } }
  on('hResume', () => { R = JSON.parse(P.run); $('#scr').hidden = true; leaveHubWorld(); showMap(); });
  on('hDaily', () => startDaily());
  onAll('[data-heat]', e => { const k = e.dataset.heat; P.heat = P.heat || []; P.heat = P.heat.includes(k) ? P.heat.filter(q => q !== k) : P.heat.concat(k); save(); openStation('gate'); });
}; }
ACHIEVEMENTS.push({ id: 'heat6', n: 'Into the Fire', d: 'Win an expedition at Heat 6 or more', sh: 150 });
