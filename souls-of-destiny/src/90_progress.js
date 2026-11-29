// ================= PROGRESSION: Soul Level, Echo unlocks, Forge, consumables, more gear =================

// ----- Soul Level (per character) -----
const LV_MAX = 40;
const xpNeed = l => Math.round(120 + l * 70 + Math.pow(l, 1.6) * 18);
// what each level gives; unlock levels are shown in the Records station and on level-up
const LV_UNLOCKS = {
  2: 'Rare Echoes can appear', 3: 'Race-specific Echo sets (elements, Marks, objects, weapons)', 4: 'Epic Echoes can appear', 5: 'The Forge opens: upgrade your gear',
  6: 'Duo Echoes can appear', 7: 'Legendary Echoes can appear', 8: 'Carry a third consumable', 10: 'Legendary gear can drop from chests and treasure',
  12: 'Shops offer a fourth Echo', 15: 'Start every expedition with a free Echo', 20: 'Forge limit raised to +7', 25: 'Start every expedition with a consumable', 30: 'Cosmetic: Soulfire Aura', 40: 'Cosmetic: Crown of Destiny',
};
function migrateLevel() { if (P.lvl == null) { P.lvl = Math.max(1, Math.min(12, 1 + Math.floor((P.stats.runs || 0) * 0.7) + (P.stats.wins || 0) * 2)); P.xp = 0; } if (!P.itemLv) P.itemLv = {}; }
function lvlReward(l) { const r = { coins: 60 + l * 15, chest: l % 2 === 0 ? 1 : 0, shards: l % 5 === 0 ? 60 + l * 4 : 0, unlock: LV_UNLOCKS[l] || null }; return r; }
function gainXp(n, why) {
  if (!P || n <= 0) return; migrateLevel(); if (P.lvl >= LV_MAX) return;
  P.xp += Math.round(n); if (R) R.xpGain = (R.xpGain || 0) + Math.round(n);
  while (P.lvl < LV_MAX && P.xp >= xpNeed(P.lvl)) {
    P.xp -= xpNeed(P.lvl); P.lvl++; const rw = lvlReward(P.lvl); P.coins += rw.coins; P.chests = (P.chests || 0) + rw.chest; P.shards += rw.shards;
    if (P.lvl === 30 && !P.cos.owned.includes('au_soul')) P.cos.owned.push('au_soul'); if (P.lvl === 40 && !P.cos.owned.includes('hat_destiny')) P.cos.owned.push('hat_destiny');
    if (R) (R.lvlUps = R.lvlUps || []).push(P.lvl);
    setTimeout(() => toast(`Soul Level ${P.lvl}! +${rw.coins} coins${rw.chest ? ', +1 chest' : ''}${rw.unlock ? ' · ' + rw.unlock : ''}`), 300);
    if (SFX.win) SFX.win();
  }
  save();
}
COSMETICS.push({ id: 'au_soul', n: 'Soulfire Aura', slot: 'aura', col: '#ff7a2e', r: 'l', price: 99999, locked: true }, { id: 'hat_destiny', n: 'Crown of Destiny', slot: 'hat', style: 'crown', col: '#ff3b5c', r: 'l', price: 99999, locked: true });
// xp sources
{ const ke = killEnemy; killEnemy = function (e) { ke(e); if (R && E && E.cfg.room !== 'practice' && e.t !== 'dummy' && e.t !== 'clone') gainXp(e.boss ? 0 : e.elite ? 6 : 1.5); }; }
{ const ar = afterRoom; afterRoom = function (res, elite) { if (res.won) gainXp(elite ? 30 : 14); return ar(res, elite); }; }
{ const ab = afterBoss; afterBoss = function (res, id) { if (res.won) gainXp(90 + R.act * 60); return ab(res, id); }; }
{ const ro = runOver; runOver = function (won) { if (R && !R.endless) gainXp(won ? 500 : 40 + R.act * 40); window.__xpRun = R ? R.xpGain || 0 : 0; window.__lvlRun = R ? (R.lvlUps || []).slice() : []; return ro(won); }; }
// level line on the run summary
{ const se = showRunEnd; showRunEnd = function (s) { const gain = window.__xpRun || 0, ups = window.__lvlRun || []; se(s); migrateLevel();
  const el = document.querySelector('#app .statgrid'); if (!el) return;
  el.insertAdjacentHTML('afterend', `<div class="lvbox"><div class="lvh"><b>Soul Level ${P.lvl}</b><span>+${gain} XP</span></div><div class="lvbar"><i style="width:${P.lvl >= LV_MAX ? 100 : Math.round(P.xp / xpNeed(P.lvl) * 100)}%"></i></div>${ups.map(l => `<p class="lvup">Level ${l}: +${lvlReward(l).coins} coins${lvlReward(l).chest ? ', +1 chest' : ''}${LV_UNLOCKS[l] ? ' · <b>' + esc(LV_UNLOCKS[l]) + '</b>' : ''}</p>`).join('')}${nextUnlockLine()}</div>`); }; }
function nextUnlockLine() { const n = Object.keys(LV_UNLOCKS).map(Number).find(l => l > P.lvl); return n ? `<p class="fine">Next unlock at level ${n}: ${esc(LV_UNLOCKS[n])}</p>` : ''; }

// ----- Echo unlocks by Soul Level -----
function echoLevel(u) { if (u.t === 'duo') return 6; if (/^(el_|mk_|ro_|lw_)/.test(u.id)) return 3; return { c: 1, r: 2, e: 4, l: 7 }[u.r] || 1; }
{ const up = upgradePool; upgradePool = function () { migrateLevel(); const pool = up().filter(u => echoLevel(u) <= P.lvl); return pool; }; }
// shops show a 4th Echo at level 12; a free Echo at level 15; a free consumable at level 25
{ const sr = startRun; startRun = function (rank) { sr(rank); migrateLevel(); if (!R) return; R.cons = []; if (P.lvl >= 25) R.cons.push(pick(CONS_COMMON)); if (P.lvl >= 15) { const u = pick(upgradePool().filter(u => u.r === 'r' || u.r === 'c')); if (u) { applyUpgrade(u); setTimeout(() => toast('Soul Level bonus Echo: ' + u.n), 900); } } }; }

// ----- gear drops gated by level, rarer legendaries -----
{ const gi = grantItem; grantItem = function (forceAny) { migrateLevel(); const pool = ITEMS.filter(i => !i.secret && !P.items.includes(i.id) && (!i.race || i.race === P.race) && (itemRar(i) !== 'l' || P.lvl >= 10));
  if (!pool.length) { if (R) R.gold += 60; toast('+60 gold'); return null; }
  const w = { c: 50, r: 32, e: 14, l: 4 }; const it = wpick(pool, i => w[itemRar(i)] * (R && R.act >= 3 && itemRar(i) !== 'c' ? 1.6 : 1)); P.items.push(it.id); save(); toast(`New gear: ${it.n}`); return it; }; }

// ----- Forge: upgrade gear +1 to +5 (+7 at level 20); each level adds 15% of the item's stats -----
const forgeMax = () => (P.lvl >= 20 ? 7 : 5);
function forgeCost(it, lv) { const k = { c: 1, r: 1.6, e: 2.4, l: 3.5 }[itemRar(it)]; return { coins: Math.round(90 * (lv + 1) * k), shards: Math.round(25 * (lv + 1) * k) }; }
{ const pm = permMods; permMods = function () { const m = pm(); if (!P.itemLv) return m; for (const slot of ['weapon', 'charm', 'relic', 'armor']) { const it = ITEMS.find(i => i.id === P.equip[slot]); const lv = it && P.itemLv[it.id]; if (lv) for (const k in it.m) m[k] = (m[k] || 0) + it.m[k] * 0.15 * lv; } return m; }; }
STATIONS.push({ id: 'forge', label: 'The Forge', art: 'anvil', x: 120, y: 480, r: 28, h: 50, col: '#ff7a2e' }, { id: 'codex', label: 'Lore Stone', art: 'tome', x: 645, y: 460, r: 22, h: 70, col: '#9fe8ff' });
STATION_TITLES.forge = 'The Forge'; STATION_TITLES.codex = 'Lore Stone';
{ const ds = drawStation; drawStation = function (x, s, t) {
  if (s.art === 'anvil') { const glow = 0.6 + Math.sin(t * 3) * 0.3; x.save(); x.translate(s.x, s.y); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(0, 4, 34, 10, 0, 0, 7); x.fill();
    x.fillStyle = '#3a3a44'; x.fillRect(-10, -26, 20, 26); x.fillStyle = '#55556a'; x.beginPath(); x.moveTo(-30, -26); x.lineTo(26, -26); x.lineTo(34, -38); x.lineTo(-22, -38); x.closePath(); x.fill(); x.fillStyle = '#6a6a80'; x.fillRect(-22, -42, 48, 5);
    x.fillStyle = '#2a1a12'; x.fillRect(16, -20, 30, 20); const g = x.createRadialGradient(31, -14, 2, 31, -14, 22); g.addColorStop(0, hexA('#ffd36b', glow)); g.addColorStop(1, 'rgba(255,90,30,0)'); x.fillStyle = g; x.beginPath(); x.arc(31, -14, 22, 0, 7); x.fill();
    for (let i = 0; i < 3; i++) { x.fillStyle = hexA('#ffb36b', 0.8); x.beginPath(); x.arc(26 + i * 5, -24 - ((t * 30 + i * 9) % 26), 1.6, 0, 7); x.fill(); } x.restore(); if (E && E.near === s) { /* label drawn by the hub */ } return; }
  if (s.art === 'tome') { const glow = 0.6 + Math.sin(t * 2) * 0.3; x.save(); x.translate(s.x, s.y); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(0, 4, 26, 9, 0, 0, 7); x.fill();
    x.fillStyle = '#4a4e5e'; x.beginPath(); x.moveTo(-16, 0); x.lineTo(-12, -54); x.lineTo(12, -54); x.lineTo(16, 0); x.fill(); x.fillStyle = '#5c6274'; x.fillRect(-18, -60, 36, 8);
    x.strokeStyle = hexA(s.col, glow); x.lineWidth = 1.5; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-8, -46 + i * 10); x.lineTo(8, -46 + i * 10); x.stroke(); }
    x.fillStyle = hexA(s.col, glow * 0.8); x.shadowColor = s.col; x.shadowBlur = 14; x.beginPath(); x.arc(0, -72 + Math.sin(t * 2) * 3, 5, 0, 7); x.fill(); x.shadowBlur = 0; x.restore(); return; }
  return ds(x, s, t); }; }
{ const os = openStation; openStation = function (id) { if (id !== 'forge' && id !== 'codex') return os(id); os('records'); const body = $('#hubBody'); const h = document.querySelector('#scr .ph h2'); if (h) h.textContent = STATION_TITLES[id]; HUB_TAB = id; body.innerHTML = ''; (id === 'forge' ? hubForge : hubCodex)(body); }; }
function hubForge(b) {
  migrateLevel();
  if (P.lvl < 5) { b.innerHTML = `<p class="quote" style="--rc:#ff7a2e">"Come back when you've got some miles on you." The forge is cold until Soul Level 5.</p><p class="muted">You are level ${P.lvl}.</p>`; return; }
  const own = ITEMS.filter(i => P.items.includes(i.id)).sort((a, c) => (Object.values(P.equip).includes(c.id) ? 1 : 0) - (Object.values(P.equip).includes(a.id) ? 1 : 0) || 'lerc'.indexOf(itemRar(a)) - 'lerc'.indexOf(itemRar(c)));
  b.innerHTML = `<p class="quote" style="--rc:#ff7a2e">"Every blade can be sharper. Every coat can be thicker. It just costs." Each forge level adds 15% of the item's stats (max +${forgeMax()}).</p>
    <div class="gear">${own.map(it => { const lv = P.itemLv[it.id] || 0, c = forgeCost(it, lv), eq = Object.values(P.equip).includes(it.id), can = lv < forgeMax() && P.coins >= c.coins && P.shards >= c.shards;
      return `<div class="gitem fg ${eq ? 'on' : ''}" style="--rr:${RAR[itemRar(it)].col}"><b>${esc(it.n)} ${lv ? `<em class="plus">+${lv}</em>` : ''}</b><span>${esc(it.d)}</span>${eq ? '<small class="fine">Equipped</small>' : ''}
      ${lv >= forgeMax() ? '<small class="fine">Fully forged</small>' : `<button class="btn btn-sm ${can ? 'btn-pri' : ''}" data-forge="${it.id}" ${can ? '' : 'disabled'}>Forge +${lv + 1} · ${c.coins}c ${c.shards}s</button>`}</div>`; }).join('') || '<p class="muted">You own no gear yet.</p>'}</div>`;
  onAll('[data-forge]', e => { const it = ITEMS.find(i => i.id === e.dataset.forge), lv = P.itemLv[it.id] || 0, c = forgeCost(it, lv); if (P.coins < c.coins || P.shards < c.shards) return; P.coins -= c.coins; P.shards -= c.shards; P.itemLv[it.id] = lv + 1; SFX.confirm(); save(); toast(`${it.n} is now +${lv + 1}`); openStation('forge'); });
}

// ----- consumables (carried during an expedition, used from the battle button) -----
const CONS = {
  draught: { n: 'Healing Draught', d: 'Heal 35% of your max HP', ic: '✚', col: '#5fe08a', r: 'c', price: 45 },
  tonic: { n: 'Spirit Tonic', d: 'Fill half your ultimate', ic: '✦', col: '#79b6ff', r: 'c', price: 50 },
  smoke: { n: 'Smoke Bomb', d: '2.5s untouchable; stuns enemies near you', ic: '☁', col: '#c9cfe8', r: 'c', price: 40 },
  fury: { n: 'Fury Pill', d: '+30% damage for 10s', ic: '⚔', col: '#ff3b5c', r: 'r', price: 60 },
  iron: { n: 'Iron Tonic', d: 'Take 50% less damage for 10s', ic: '⛨', col: '#cfd6e0', r: 'r', price: 60 },
  thunder: { n: 'Thunder Scroll', d: 'Lightning hits up to 6 enemies hard', ic: 'ϟ', col: '#fff36b', r: 'r', price: 70 },
  frost: { n: 'Frost Scroll', d: 'Freeze every enemy for 3s', ic: '❄', col: '#9fe8ff', r: 'r', price: 70 },
  firebomb: { n: 'Fire Bomb', d: 'Huge explosion around you that burns', ic: '✹', col: '#ff7a2e', r: 'c', price: 55 },
  swift: { n: 'Swift Charm', d: 'Refill dashes; +30% speed for 8s', ic: '➶', col: '#7fe0a0', r: 'c', price: 40 },
  ward: { n: 'Mirror Ward', d: 'A shield that absorbs 60 damage', ic: '◈', col: '#a0dcff', r: 'r', price: 65 },
  elixir: { n: 'Grand Elixir', d: 'Full heal and fill your ultimate', ic: '♛', col: '#ffc24a', r: 'e', price: 140 },
  hourglass: { n: 'Stopped Hourglass', d: 'Everything but you slows to a crawl for 4s', ic: '⧗', col: '#b07bff', r: 'e', price: 120 },
};
const CONS_COMMON = Object.keys(CONS).filter(k => CONS[k].r !== 'e');
const consMax = () => (P.lvl >= 8 ? 3 : 2);
function giveCons(k) { if (!R) return false; R.cons = R.cons || []; if (R.cons.length >= consMax()) { toast('Your pouch is full'); return false; } R.cons.push(k); toast('Got ' + CONS[k].n); return true; }
function useCons() {
  if (!E || !E.p || E.done || !R || !R.cons || !R.cons.length) { toast('No consumables'); return; }
  const k = R.cons.shift(), p = E.p, sc = 1 + (R.act || 0) * 0.6; SFX.confirm(); fxText(p.x, p.y - 40, CONS[k].n, CONS[k].col, true);
  switch (k) {
    case 'draught': heal(p.maxHp * 0.35); break;
    case 'tonic': p.ult = Math.min(100, p.ult + 50); break;
    case 'smoke': p.iframe = Math.max(p.iframe, 2.5); for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < 160) e.st.stun = 1.5; fxRing(p.x, p.y, 160, '#c9cfe8', 0.6, 6); break;
    case 'fury': p.buffT = Math.max(p.buffT || 0, 10); break;
    case 'iron': p.ironT = 10; break;
    case 'thunder': E.enemies.filter(e => e.hp > 0 && e.t !== 'decoy').sort((a, b) => dist(a, p) - dist(b, p)).slice(0, 6).forEach(e => { fxLine(e.x, e.y - 300, e.x, e.y, '#fff36b', 4, 0.25); hitEnemy(e, 70 * sc, 'spirit', { sfx: false, noGain: true, src: 'Consumables' }); applySt(e, 'shock'); }); break;
    case 'frost': for (const e of E.enemies) if (e.hp > 0) { e.st.frozen = 3; } fxRing(p.x, p.y, 400, '#9fe8ff', 0.6, 6); break;
    case 'firebomb': for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < 170) { hitEnemy(e, 55 * sc, 'spirit', { sfx: false, noGain: true, src: 'Consumables' }); applySt(e, 'burn'); } fxRing(p.x, p.y, 170, '#ff7a2e', 0.5, 8); E.shake = 8; break;
    case 'swift': p.dodgeCh = p.dodgeMax; p.momT = 8; break;
    case 'ward': p.shieldHp = (p.shieldHp || 0) + 60; break;
    case 'elixir': p.hp = p.maxHp; p.ult = 100; break;
    case 'hourglass': p.timeT = 4; break;
  }
  updConsBtn();
}
function updConsBtn() { const b = document.getElementById('cbItem'); if (!b) return; const k = R && R.cons && R.cons[0]; b.innerHTML = k ? `<span>${CONS[k].ic}</span><small>${R.cons.length}</small>` : '<span>·</span>'; b.style.borderColor = k ? CONS[k].col : 'rgba(255,255,255,.2)'; b.classList.toggle('empty', !k); }
{ const su = setupBattleUI; setupBattleUI = function () { su(); if (!E || E.cfg.room === 'hub' || !R) return; const bb = $('#bBtns'); bb.insertAdjacentHTML('beforeend', '<button class="cb cb-item" id="cbItem" aria-label="Use consumable"></button>'); const b = $('#cbItem'); b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); useCons(); }; updConsBtn(); }; }
{ const hp = hurtPlayer; hurtPlayer = function (d, src, srcPos, o) { if (E && E.p && E.p.ironT > 0) d *= 0.5; return hp(d, src, srcPos, o); }; }
{ const st = step; step = function (dt) { if (E && E.p && E.p.timeT > 0) { E.p.timeT -= dt; const realDt = dt; // slow everything except the player: run enemies at 25%
    const save_ = E.enemies.map(e => e.spd); for (const e of E.enemies) e.spd *= 0.25; const ps = E.projs.filter(q => q.from === 'e'); ps.forEach(q => { q.vx *= 0.25; q.vy *= 0.25; }); st(realDt); E && E.enemies.forEach((e, i) => { if (save_[i] != null) e.spd = save_[i]; }); ps.forEach(q => { q.vx *= 4; q.vy *= 4; }); if (E && E.p && E.p.ironT > 0) E.p.ironT -= dt; return; }
  st(dt); if (E && E.p && E.p.ironT > 0) E.p.ironT -= dt; }; }
// where consumables come from: shops sell two, treasure and elites can drop them
{ const ss = showShop; showShop = function () { ss(); if (!R) return; R.shopCons = R.shopCons && R.shopCons.at === R.at ? R.shopCons : { at: R.at, list: shuffle(Object.keys(CONS)).slice(0, 2).map(k => ({ k, sold: false })) }; injectConsShop(); }; }
function injectConsShop() { const app = $('#app'), leave = document.getElementById('shLeave'); if (!leave || document.getElementById('consShop')) return;
  leave.insertAdjacentHTML('beforebegin', `<div id="consShop"><h3 class="h3">Consumables · ${R.cons.length}/${consMax()} carried</h3><div class="cards">${R.shopCons.list.map((c, i) => c.sold ? '<div class="ucard sold"><b>Sold</b></div>' : `<button class="ucard" data-cons="${i}" style="--rr:${CONS[c.k].col}" ${R.gold < CONS[c.k].price ? 'disabled' : ''}><small>${CONS[c.k].ic} Consumable</small><b>${esc(CONS[c.k].n)}</b><span>${esc(CONS[c.k].d)}</span><em>${CONS[c.k].price} gold</em></button>`).join('')}</div></div>`);
  onAll('[data-cons]', e => { const c = R.shopCons.list[+e.dataset.cons]; if (R.gold < CONS[c.k].price) return; if (!giveCons(c.k)) return; R.gold -= CONS[c.k].price; c.sold = true; showShop(); }); }
{ const tr = showTreasure; showTreasure = function () { tr(); if (R && chance(0.6)) { const k = pick(CONS_COMMON); if (giveCons(k)) { const b = document.getElementById('trGo'); if (b) b.insertAdjacentHTML('beforebegin', `<p>Also found: <b>${esc(CONS[k].n)}</b> (${esc(CONS[k].d)})</p>`); } } }; }
{ const ar = afterRoom; afterRoom = function (res, elite) { if (res.won && R && (elite ? chance(0.5) : chance(0.12))) giveCons(pick(elite ? Object.keys(CONS) : CONS_COMMON)); return ar(res, elite); }; }
{ const sm = showMap; showMap = function () { sm(); if (!R || !R.cons) return; const h = document.querySelector('.map-h'); if (h && R.cons.length) h.insertAdjacentHTML('afterend', `<p class="fine conslist">Pouch: ${R.cons.map(k => CONS[k].ic + ' ' + esc(CONS[k].n)).join(' · ')}</p>`); }; }
// shops: a 4th Echo at level 12
{ const ru = rollUpgrades; rollUpgrades = function (n, boost) { if (n === 3 && boost === 0.6 && P.lvl >= 12) n = 4; return ru(n, boost); }; }

// ----- more gear -----
ITEMS.push(
  { id: 'x_bloodoath', n: 'Blood Oath Band', slot: 'charm', r: 'e', d: '+30% damage under 40% HP, heal 3% of damage', m: { lowHpDmg: 0.3, lifesteal: 0.03 } },
  { id: 'x_pilgrim', n: 'Pilgrim\'s Bell', slot: 'charm', r: 'r', d: 'Heal 12 after every room', m: { roomHeal: 12 } },
  { id: 'x_sharp', n: 'Sharpening Stone', slot: 'charm', r: 'c', d: '+6% damage, +4% crit', m: { dmg: 0.06, crit: 0.04 } },
  { id: 'x_runner', n: 'Courier\'s Anklet', slot: 'charm', r: 'c', d: '+8% speed, dash 15% farther', m: { moveSpd: 0.08, dodgeDist: 0.15 } },
  { id: 'x_trophy', n: 'Hunter\'s Trophy', slot: 'relic', r: 'r', d: '+20% damage to elites, +20% gold', m: { eliteDmg: 0.2, gold: 0.2 } },
  { id: 'x_lantern', n: 'Paper Lantern', slot: 'relic', r: 'c', d: 'Kills restore 5 resource', m: { killRes: 5 } },
  { id: 'x_comet', n: 'Comet Shard', slot: 'relic', r: 'e', d: 'Crits burst for 14, +5% crit', m: { critBoom: 14, crit: 0.05 } },
  { id: 'x_tide', n: 'Tidal Pearl', slot: 'relic', r: 'r', d: '+0.8 HP/s, +15 max HP', m: { regen: 0.8, maxHp: 15 } },
  { id: 'x_gambler', n: 'Gambler\'s Dice', slot: 'relic', r: 'e', d: '+12% crit, +40% crit damage, -10% max HP', m: { crit: 0.12, critDmg: 0.4, maxHpPct: -0.1 } },
  { id: 'x_scale', n: 'Dragonscale Vest', slot: 'armor', r: 'e', d: '-12% damage taken, burn immunity feel: attackers burn', m: { armor: 0.12, burn: 0.08, thorns: 8 } },
  { id: 'x_silk', n: 'Night Silk', slot: 'armor', r: 'r', d: '+10% speed, take 25% less right after dashing', m: { moveSpd: 0.1, dashGuard: 0.25 } },
  { id: 'x_plate', n: 'Bastion Plate', slot: 'armor', r: 'r', d: '+35 max HP, -6% speed', m: { maxHp: 35, moveSpd: -0.06 } },
  { id: 'x_rags', n: 'Wanderer\'s Rags', slot: 'armor', r: 'c', d: '+12 max HP, +5% gold', m: { maxHp: 12, gold: 0.05 } },
  { id: 'lg_eclipse', n: 'Eclipse Mantle', slot: 'armor', r: 'l', d: '+25% damage while transformed, ultimate fills 30% faster', m: { formDmg: 0.25, ultGain: 0.3 } },
  { id: 'lg_hydra', n: 'Hydra Fang', slot: 'charm', r: 'l', d: 'Every 3rd hit repeats; +8% attack speed', m: { echoStrike: 3, atkSpd: 0.08 } },
  { id: 'lg_frostq', n: 'Heart of Winter', slot: 'relic', r: 'l', d: 'Chill +25%, frozen enemies shatter for 50, -8% damage taken', m: { chill: 0.25, frostNova: 50, armor: 0.08 } },
  { id: 'lg_reaper', n: 'Reaper\'s Lantern', slot: 'relic', r: 'l', d: 'Kills heal 4, fill 4% ultimate and restore 8 resource', m: { killHeal: 4, killUlt: 4, killRes: 8 } },
  { id: 'lg_wind', n: 'Windwalker Boots', slot: 'armor', r: 'l', d: '+1 dash, +12% speed, dashes shock and burn', m: { dodgeCharges: 1, moveSpd: 0.12, dashShock: 1, dashBurn: 1 } },
);
// Soul Level card at the gate
{ const hh = hubHome; hubHome = function (b) { hh(b); migrateLevel(); const n = Object.keys(LV_UNLOCKS).map(Number).find(l => l > P.lvl);
  b.insertAdjacentHTML('beforeend', `<div class="card lvcard"><h3>Soul Level ${P.lvl}${P.lvl >= LV_MAX ? ' (max)' : ''}</h3><div class="lvbar"><i style="width:${P.lvl >= LV_MAX ? 100 : Math.round(P.xp / xpNeed(P.lvl) * 100)}%"></i></div><p class="fine">${P.lvl >= LV_MAX ? 'Everything unlocked.' : `${P.xp} / ${xpNeed(P.lvl)} XP. Earn XP from every room, boss and expedition, even ones you lose.`}</p>${n ? `<p>Next: <b>level ${n}</b> · ${esc(LV_UNLOCKS[n])}</p>` : ''}<details><summary>All unlocks</summary>${Object.entries(LV_UNLOCKS).map(([l, t]) => `<p class="${+l <= P.lvl ? 'ok' : 'muted'}">${+l <= P.lvl ? '✓' : '○'} Lv ${l} · ${esc(t)}</p>`).join('')}</details></div>`); }; }
