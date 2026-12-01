// ================= WORLD MAP & EXPEDITION TYPES =================
// The Veil as a map: the Throne at the centre, each act a ring further out. From the map you launch Forays (one region,
// one boss), and from the Gate: Boss Hunts (back-to-back bosses) and Faction Contracts (3 acts with a twist).
const REGION_FAC = { lantern: 'oath', bamboo: 'oath', citadel: 'oath', archive: 'covenant', spire: 'covenant', palace: 'choir', mirror: 'unbound', frost: 'oath', ember: 'choir', sky: 'unbound', drowned: 'choir', throne: null,
  bone: 'choir', ribs: 'choir', underwood: 'unbound', abyss: 'choir', port: 'unbound', shard: 'covenant', foundry: 'covenant', bastion: 'covenant', sanctum: 'covenant', observatory: 'covenant', downtown: 'unbound', market: 'unbound', rooftops: 'unbound', subway: 'unbound', tower: 'covenant' };
function regionPos(g, W, H) { if (g.act === 4) return { x: W / 2, y: H / 2, i: 1 }; const vis = REGIONS.filter(q => q.act < 4 && mapOk(q)).map(q => { const same = REGIONS.filter(r => r.act === q.act && mapOk(r)); return { q, f: (same.indexOf(q) + 0.5) / same.length + q.act * 0.017 }; }).sort((a, b) => a.f - b.f);
  const k = vis.findIndex(v => v.q === g), n = vis.length, ang = -Math.PI / 2 + (k + 0.5) / n * Math.PI * 2, ring = [0.95, 0.73, 0.52, 0.32][g.act]; return { x: W / 2 + Math.cos(ang) * W * 0.44 * ring, y: H / 2 + Math.sin(ang) * H * 0.44 * ring, i: k }; }
const mapOk = g => g.races === 'all' || g.races.includes(P.race);
function drawWorldMap(cv, sel, t) {
  const x = cv.getContext('2d'), d = cv._d || 1, W = cv.width / d, H = cv.height / d; x.setTransform(d, 0, 0, d, 0, 0);
  const g = x.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * 0.7); g.addColorStop(0, '#2a1d3a'); g.addColorStop(0.6, '#140f1e'); g.addColorStop(1, '#07060b'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // rings for the acts
  for (let a = 0; a < 4; a++) { const rr = [0.95, 0.73, 0.52, 0.32][a], r = W * 0.44 * rr, ry = H * 0.44 * rr; x.strokeStyle = `rgba(255,255,255,${0.05 + (P.actsCleared && P.actsCleared[a] ? 0.07 : 0)})`; x.setLineDash([3, 6]); x.beginPath(); x.ellipse(W / 2, H / 2, r, ry, 0, 0, 7); x.stroke(); x.setLineDash([]); x.fillStyle = 'rgba(255,255,255,.28)'; x.font = '600 9px "Grenze"'; x.textAlign = 'left'; x.fillText(`ACT ${a + 1}`, W / 2 - r * 0.71 + 4, H / 2 + ry * 0.71 + 12); x.textAlign = 'center'; }
  // swirling veil at the centre
  for (let i = 0; i < 3; i++) { x.strokeStyle = `rgba(160,123,255,${0.18 - i * 0.04})`; x.lineWidth = 2; x.beginPath(); x.ellipse(W / 2, H / 2, 30 + i * 12 + Math.sin(t + i) * 3, (30 + i * 12) * 0.8, t * 0.2 + i, 0, 5); x.stroke(); }
  x.textAlign = 'center';
  const out = [];
  for (const g2 of REGIONS) { if (!mapOk(g2)) continue; const p = regionPos(g2, W, H), ok = regionOk(g2), seen = P.seen && P.seen[g2.a], A = AREAS[g2.a], T = THEME[g2.a] || {}, col = (T.lights && T.lights[0]) || '#fff', fac = REGION_FAC[g2.a];
    if (fac) { x.fillStyle = hexA(FACTIONS[fac].col, 0.12); x.beginPath(); x.arc(p.x, p.y, 22, 0, 7); x.fill(); }
    const pulse = ok ? 1 + Math.sin(t * 2.5 + p.x) * 0.08 : 1; x.fillStyle = ok ? hexA(col, 0.9) : '#3a3445'; x.shadowColor = col; x.shadowBlur = ok ? 14 : 0; x.beginPath(); x.arc(p.x, p.y, (sel === g2.a ? 10 : 7) * pulse, 0, 7); x.fill(); x.shadowBlur = 0;
    if (sel === g2.a) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(p.x, p.y, 15, 0, 7); x.stroke(); }
    x.fillStyle = ok ? (seen ? '#eceaf6' : '#cfc9e6') : '#6a6480'; x.font = `${sel === g2.a ? 700 : 600} 9.5px "Alegreya Sans", sans-serif`; x.fillText(ok ? A.n : '???', p.x, p.y > H / 2 ? p.y + 19 : p.y - 13);
    out.push({ a: g2.a, x: p.x, y: p.y }); }
  cv._hits = out;
}
let MAP_SEL = null;
function openWorldMap() {
  setScr(`<div class="ph" style="--rc:${RACES[P.race].col}"><button class="btn btn-sm btn-ghost" id="wmBack">‹ Back</button><h2>The Veil</h2><div class="wallet"><b>${REGIONS.filter(g => mapOk(g) && regionOk(g)).length}</b><span>realms open</span></div></div>
    <canvas id="wmCv" class="wmap"></canvas><div id="wmInfo" class="card wminfo"><p class="muted">Tap a realm. Glowing realms are open; the Throne waits at the centre. Halos show which faction holds a realm.</p></div>`);
  const cv = $('#wmCv'), d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth || 340, h = Math.min(640, Math.round(w * 1.4)); cv._d = d; cv.width = w * d; cv.height = h * d; cv.style.height = h + 'px';
  let t = 0; const loop = () => { if (!cv.isConnected) return; t += 1 / 60; drawWorldMap(cv, MAP_SEL, t); requestAnimationFrame(loop); }; loop();
  cv.onclick = e => { const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; const hit = (cv._hits || []).sort((a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my))[0]; if (hit && Math.hypot(hit.x - mx, hit.y - my) < 30) { MAP_SEL = hit.a; SFX.click(); showRegionInfo(hit.a); } };
  on('wmBack', () => openStation('gate'));
  if (MAP_SEL) showRegionInfo(MAP_SEL);
}
function showRegionInfo(k) {
  const g = REGIONS.find(q => q.a === k), A = AREAS[k], ok = regionOk(g), bosses = (ACT_BOSSES[k] || [ACT_BOSS[k]]).filter(Boolean), fac = REGION_FAC[k], beaten = bosses.filter(b => P.defeated[b]);
  $('#wmInfo').innerHTML = `<div class="eyebrow">Act ${g.act + 1}${fac ? ` · held by <span style="color:${FACTIONS[fac].col}">${esc(FACTIONS[fac].n)}</span>` : ''}</div><h3>${ok ? esc(A.n) : '???'}</h3>
    <p class="lore-p small">${ok ? esc(REGION_LORE[k] || '') : esc(reqText(g))}</p>${ok ? `<p class="fine">Boss: ${bosses.map(b => esc(BOSSES[b].n) + (P.defeated[b] ? ' ✓' : '')).join(' or ')}</p>` : ''}
    ${ok ? `<div class="row2">${btn('wmForay', 'Foray here', 'btn-pri')}${beaten.length ? btn('wmHunt', 'Rematch boss', '') : ''}</div><p class="fine">Forays are short: one act in this realm, then its boss. Good for chasing a boss drop, a story choice or a quick session.</p>` : ''}`;
  on('wmForay', () => { $('#scr').hidden = true; leaveHubWorld(); startForay(k); });
  on('wmHunt', () => { $('#scr').hidden = true; leaveHubWorld(); startHunt([pick(beaten)], 'Rematch'); });
}
// ----- Foray: one act in a chosen region -----
function startForay(k) { const g = REGIONS.find(q => q.a === k); startRun(P.rank || 0); R.foray = k; R.act = g.act; R.acts = []; R.acts[g.act] = k; R.endAct = g.act; R.map = genMap(g.act); R.at = null; R.seenAct = { [g.act]: 1 }; R.hp = calcStats().maxHp; showMap(); }
// ----- Faction Contract: three acts in your faction's realms, with a twist -----
const CONTRACTS = {
  oath: { n: 'Lanterns in the Dark', d: 'Escort duty. You heal 40% more, but enemies hit 20% harder. The Oath wants every boss spared.', mods: { heal: 1.4, edmg: 1.2 }, want: 'spare' },
  choir: { n: 'The Feast', d: 'A hunting ground. Twice as many enemies, each kill heals 2. The Choir wants every boss destroyed.', mods: { horde: 1, killHeal: 2 }, want: 'slay' },
  covenant: { n: 'Seal the Breach', d: 'Every room is an elite room. Rewards are doubled. The Covenant wants every boss destroyed.', mods: { allElite: 1 }, want: 'slay' },
  unbound: { n: 'Jailbreak', d: 'Move 25% faster, but you start with half the Echo choices. The Unbound want every boss spared.', mods: { fast: 1 }, want: 'spare' },
};
function startContract() { const f = P.faction, C = CONTRACTS[f]; const regs = REGIONS.filter(g => mapOk(g) && regionOk(g) && g.act <= 2); startRun(P.rank || 0); R.contract = f; R.endAct = 2;
  for (let a = 0; a <= 2; a++) { const opts = regs.filter(g => g.act === a); const pref = opts.filter(g => REGION_FAC[g.a] === f); R.acts[a] = (pref.length ? pick(pref) : pick(opts)).a; }
  R.map = genMap(0); R.at = null; R.hp = calcStats().maxHp; toast(`Contract: ${C.n}`); showMap(); }
// contract effects
{ const he = heal; heal = function (n) { return he(R && R.contract === 'oath' ? n * 1.4 : n); }; }
{ const se = spawnEnemy; spawnEnemy = function (t, o) { const e = se(t, o); if (R && R.contract === 'oath') e.dmg *= 1.2; return e; }; }
{ const mw = makeWaves; makeWaves = function (act, elite) { const w = mw(act, elite || (R && R.contract === 'covenant')); if (R && R.contract === 'choir') for (const l of w) { const n = l.length; for (let i = 0; i < n; i++) l.push({ t: l[i].t }); } return w; }; }
{ const ke = killEnemy; killEnemy = function (e) { ke(e); if (R && R.contract === 'choir' && E && E.p && !e.boss) E.p.hp = Math.min(E.p.maxHp, E.p.hp + 2); }; }
{ const mm = mergedMods; mergedMods = function () { const m = mm(); if (R && R.contract === 'unbound') m.moveSpd = (m.moveSpd || 0) + 0.25; return m; }; }
{ const ru = rollUpgrades; rollUpgrades = function (n, b) { if (R && R.contract === 'unbound' && n > 2) n = 2; return ru(n, b); }; }
// ----- Boss Hunt: bosses back to back -----
function startHunt(ids, label) {
  startRun(P.rank || 0); R.hunt = ids.slice(); R.huntIdx = 0; R.huntLabel = label || 'Boss Hunt'; R.acts = ids.map(id => BOSSES[id].area); R.hp = calcStats().maxHp;
  const next = () => { const id = R.hunt[R.huntIdx]; R.act = Math.min(4, REGIONS.find(g => (ACT_BOSSES[g.a] || [ACT_BOSS[g.a]]).includes(id)) ? REGIONS.find(g => (ACT_BOSSES[g.a] || [ACT_BOSS[g.a]]).includes(id)).act : 1);
    bossIntro(id, () => { hideScreens(); startBattle({ area: BOSSES[id].area, room: 'boss', boss: id, label: `${R.huntLabel} · ${R.huntIdx + 1}/${R.hunt.length}`, onEnd: res => { R.hp = res.hp; if (!res.won) return runOver(false); P.defeated[id] = true; R.rooms++; R.shards += 30; R.coinsBoss = (R.coinsBoss || 0) + 60; R.huntIdx++;
      if (R.huntIdx >= R.hunt.length) { P.chests = (P.chests || 0) + R.hunt.length; toast(`+${R.hunt.length} Spirit Chests`); return offerUpgrades(1, () => runOver(true), 'Hunt complete'); }
      R.hp = Math.min(calcStats().maxHp, R.hp + calcStats().maxHp * 0.35); offerUpgrades(2, next, 'Boss down'); } }); }); };
  // a few Echoes to start so the first boss isn't fought naked
  for (let i = 0; i < 3 + ids.length; i++) { const u = pick(upgradePool()); if (u) applyUpgrade(u); }
  next();
}
function huntPool() { return Object.keys(P.defeated || {}).filter(id => BOSSES[id] && !BOSSES[id].trial && !BOSSES[id].rival && !/^h_/.test(id)); }
// forays and contracts end after their last act's boss (the rest of the boss flow, story choices included, still runs)
{ const ou = offerUpgrades; offerUpgrades = function (boost, cb, title, inBattle) { if (R && (R.foray || R.contract) && title === 'Boss defeated' && R.act >= R.endAct) { const won = () => { if (R.contract) { addRep(R.contract, 12); P.coins += 200; toast(`Contract fulfilled: +200 coins, +12 ${FACTIONS[R.contract].n}`); } runOver(true); }; return ou(boost, won, R.contract ? 'Contract fulfilled' : 'Foray complete', inBattle); } return ou(boost, cb, title, inBattle); }; }
// forays/contracts/hunts are not full wins: no ending, smaller run-win bonus handled by the act number
{ const ro = runOver; runOver = function (won) { if (R && (R.foray || R.contract || R.hunt) && won) { R.sideRun = true; const k = R.acts[R.act] || (R.acts || []).filter(Boolean).pop(); R.act = Math.min(R.act, 3); if (!R.acts[R.act]) R.acts[R.act] = k; } return ro(won); }; }
// contracts have their realms chosen in advance
{ const cr = chooseRegion; chooseRegion = function (act, cb) { if (R && R.contract && R.acts[act]) return cb(); return cr(act, cb); }; }
// ----- Gate: the expedition menu -----
{ const hh = hubHome; hubHome = function (b) { hh(b); const daily = document.getElementById('hDaily'); const anchor = daily || document.getElementById('hRun'); if (!anchor) return; const hp = huntPool();
  anchor.insertAdjacentHTML('afterend', `<button class="act" id="hMap"><b>World Map · Forays</b><span>Pick any open realm for a quick one-act run and its boss</span></button>
    <button class="act" id="hHunt" ${hp.length >= 3 ? '' : 'disabled'}><b>Boss Hunt</b><span>${hp.length >= 3 ? 'Three bosses you have beaten, back to back · +3 chests' : 'Defeat 3 different bosses to unlock'}</span></button>
    <button class="act" id="hContract" ${P.faction ? '' : 'disabled'} ${P.faction ? `style="border-left:3px solid ${FACTIONS[P.faction].col}"` : ''}><b>Faction Contract</b><span>${P.faction ? esc(CONTRACTS[P.faction].n) + ' · ' + esc(CONTRACTS[P.faction].d) : 'Join a faction at the Faction Hall to take contracts'}</span></button>`);
  on('hMap', () => openWorldMap()); on('hHunt', () => { $('#scr').hidden = true; leaveHubWorld(); startHunt(shuffle(hp).slice(0, 3)); }); on('hContract', () => { $('#scr').hidden = true; leaveHubWorld(); startContract(); }); }; }
