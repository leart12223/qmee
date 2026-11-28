// ---------- calendar, competitions, transfer windows, season end ----------
const KO_NAME = { 16: 'Round of 16', 8: 'Quarter-final', 4: 'Semi-final', 2: 'Final' };
function buildSeasonEvents(first) {
  const E = [];
  if (!first) { E.push({ k: 'summer' }); if (G.year % 4 === 2 || G.year % 4 === 0) E.push({ k: 'tourn' }); E.push({ k: 'window', w: 'summer' }); }
  E.push({ k: 'pre', n: 0 }, { k: 'pre', n: 1 });
  let r = 0, c = 0, k = 0, i = 0;
  for (const o of 'LLILCLKLLILCLLWLKLLCLILKLLLCLK') {
    if (o === 'L') E.push({ k: 'league', r: r++ });
    else if (o === 'C') E.push({ k: 'cup', r: c++ });
    else if (o === 'K') E.push({ k: 'cont', r: k++ });
    else if (o === 'I') E.push({ k: 'intl', n: i++ });
    else E.push({ k: 'window', w: 'jan' });
  }
  E.push({ k: 'end' });
  return E;
}
const curEv = () => G.season.events[G.season.idx];
function setupCups() {
  for (const cc in COUNTRIES) {
    const t1 = G.leagues[cc + '1'].clubs.slice(), t2 = shuffle(G.leagues[cc + '2'].clubs.slice()).slice(0, 6);
    const mc = P && myClub();
    if (mc && mc.cc === cc && mc.tier === 2 && !t2.includes(mc.id)) t2[0] = mc.id;
    G.cups[cc] = { kind: 'cup', key: cc, name: COUNTRIES[cc].cup, alive: shuffle(t1.concat(t2)), winner: null, next: null };
  }
}
function setupConts() {
  const top = (lid, n) => (G.lastTab[lid] || G.leagues[lid].clubs.slice().sort((a, b) => G.clubs[b].base - G.clubs[a].base)).slice(0, n);
  const mk = (reg, ids) => ({ kind: 'cont', key: reg, name: CONT_CUPS[reg], alive: shuffle(ids), winner: null, next: null });
  G.conts = { EU: mk('EU', [].concat(top('ENG1', 4), top('ESP1', 4), top('GER1', 4), top('ITA1', 4))),
    SA: mk('SA', top('BRA1', 6).concat(top('BRA2', 2))), AS: mk('AS', top('JPN1', 6).concat(top('JPN2', 2))) };
}
const compRef = (kind, key) => (kind === 'cup' ? G.cups[key] : G.conts[key]);
function playKORound(comp, skip) {
  const a = comp.alive, next = [];
  for (let i = 0; i < a.length; i += 2) {
    if (skip === i / 2) { next.push(null); continue; }
    const h = G.clubs[a[i]], w = G.clubs[a[i + 1]];
    const [gh, ga] = simScore(h.str, w.str, a.length === 2);
    next.push(koWinner(h.id, w.id, gh, ga, h.str, w.str));
  }
  comp.next = next;
  if (skip == null) finishKORound(comp);
}
function finishKORound(comp) {
  comp.alive = comp.next; comp.next = null;
  if (comp.alive.length === 1) {
    comp.winner = comp.alive[0]; const w = G.clubs[comp.winner];
    w.base = Math.min(88, w.base + (comp.kind === 'cont' ? 2 : 1));
    (G.wins[G.year] = G.wins[G.year] || {})[comp.kind + comp.key] = comp.winner;
    post('news', 'PitchsideNews', `🏆 ${w.name} win the ${comp.name}!`);
    if (comp.winner === P.clubId && !comp.userPlayedFinal) {
      const r = curRow(); if (r.cats[comp.kind] && r.cats[comp.kind].ap > 0) { addTrophy({ t: comp.kind, n: comp.name }); toast(`🏆 ${comp.name} won — you're in the squad`); }
    }
  }
}
function simEventAll(ev, fx) {
  if (ev.simmed) return; ev.simmed = true;
  if (ev.k === 'league') {
    for (const lid in G.leagues) {
      const lg = G.leagues[lid];
      for (const [h, a] of lg.fx[ev.r]) { if (fx && fx.cat === 'league' && fx.lid === lid && h === fx.hId && a === fx.aId) continue; simLeagueFixture(lg, h, a); }
    }
  } else if (ev.k === 'cup' || ev.k === 'cont') {
    const size = 16 >> ev.r, set = ev.k === 'cup' ? G.cups : G.conts;
    for (const key in set) {
      const comp = set[key]; if (comp.alive.length !== size) continue;
      const skip = fx && fx.compKind === ev.k && fx.key === key ? fx.tie : null;
      playKORound(comp, skip);
    }
  } else if (ev.k === 'intl') { if (!fx || fx.u21) simNatQual(); }
}
// --- fixtures for the user ---
function teamOfClub(id, u21) {
  const c = G.clubs[id];
  return { id, name: c.name + (u21 ? ' U21' : ''), short: c.short, col: c.col, kit: c.kit, str: u21 ? c.str - 14 : c.str, club: c, stad: c.stad, city: c.city };
}
function teamOfNation(code, u21) {
  const n = NATIONS[code], col = natColor(code);
  return { nat: code, name: n.n + (u21 ? ' U21' : ''), short: code, col, kit: { pat: 'plain', p: col[0], s: col[1], sp: '', cl: 'v' }, str: u21 ? n.s - 18 : n.s, city: n.n };
}
function rollWeather(cc, idx, summer) {
  if (summer) return { w: chance(0.12) ? 'rain' : 'clear', night: chance(0.6) };
  const winter = idx >= 12 && idx <= 26, r = R();
  const wet = { ENG: 0.35, GER: 0.25, ITA: 0.15, ESP: 0.1, BRA: 0.25, JPN: 0.25 }[cc] || 0.2;
  const snow = winter ? ({ ENG: 0.08, GER: 0.16, JPN: 0.1, ITA: 0.04 }[cc] || 0) : 0;
  return { w: r < snow ? 'snow' : r < snow + wet ? 'rain' : 'clear', night: chance(0.5) };
}
function mkFx(o) {
  const fx = Object.assign({ ko: false, neutral: false, big: false }, o);
  if (o.hNat) { fx.home = teamOfNation(o.hNat, o.u21); fx.away = teamOfNation(o.aNat, o.u21); fx.mine = o.hNat === P.nat ? 'h' : 'a'; }
  else { fx.home = teamOfClub(o.h, o.u21); fx.away = teamOfClub(o.a, o.u21); fx.hId = o.h; fx.aId = o.a; fx.mine = o.h === P.clubId ? 'h' : 'a'; }
  fx.my = fx.mine === 'h' ? fx.home : fx.away; fx.opp = fx.mine === 'h' ? fx.away : fx.home;
  const oid = fx.opp.id; fx.rivalry = oid ? G.rival[oid] || 0 : 0; fx.derby = fx.rivalry >= 50 && !o.u21;
  const ev = curEv() || {};
  const wx = rollWeather(fx.home.club ? fx.home.club.cc : 'ENG', G.season.idx, ev.k === 'tourn' || ev.k === 'pre');
  fx.weather = wx.w; fx.night = wx.night;
  fx.cap = o.u21 ? 2500 : fx.home.stad ? fx.home.stad.cap : 60000;
  fx.atm = clamp(Math.round(35 + fx.cap / 1600 + (fx.big ? 15 : 0) + (fx.derby ? 18 : 0) + (o.cat === 'friendly' ? -15 : 0) + (o.u21 ? -25 : 0) + (o.testimonial ? 40 : 0)), 12, 100);
  fx.hostile = fx.mine === 'a' && !fx.neutral && (fx.derby || fx.atm > 72);
  return fx;
}
function nextTournKind() { const y = G.year + 1; return y % 4 === 2 ? 'wc' : y % 4 === 0 ? 'cc' : null; }
function qualLabel() { const k = nextTournKind(), n = NATIONS[P.nat]; return k === 'wc' ? 'World Cup Qualifier' : k === 'cc' ? INTL_CHAMPS[n.r] + ' Qualifier' : 'International Friendly'; }
function intlCall() {
  const n = NATIONS[P.nat], o = pOvr();
  if (o >= n.s - 7 || (P.rep >= 70 && o >= n.s - 11)) return { senior: true, start: o >= n.s - 2 || chance(0.3) };
  if (P.age <= 21 && o >= n.s - 26) return { senior: false, start: o >= n.s - 22 || chance(0.6) };
  return null;
}
function simNatQual() {
  if (!nextTournKind()) return;
  const n = NATIONS[P.nat], opp = NATIONS[pick(Object.keys(NATIONS).filter(k => k !== P.nat))];
  const [a, b] = simScore(n.s, opp.s, false); G.natQual.pl++; G.natQual.pts += a > b ? 3 : a === b ? 1 : 0;
}
function userFixture(ev) {
  const c = myClub();
  if (ev.k === 'pre') {
    const pool = Object.values(G.clubs).filter(x => x.cc !== c.cc && Math.abs(x.str - c.str) < 9);
    const opp = pool.length ? pick(pool) : pick(Object.values(G.clubs).filter(x => x.id !== c.id));
    return mkFx({ cat: 'friendly', label: 'Pre-Season Friendly', sub: ev.n === 0 ? 'Summer Tour' : 'Pre-Season Cup', h: ev.n === 0 ? c.id : opp.id, a: ev.n === 0 ? opp.id : c.id });
  }
  if (ev.k === 'league') {
    const lg = myLeague(), pr = lg.fx[ev.r].find(p => p.includes(c.id)); if (!pr) return null;
    return mkFx({ cat: 'league', label: lg.name, sub: 'Matchday ' + (ev.r + 1), h: pr[0], a: pr[1], lid: lg.id });
  }
  if (ev.k === 'cup' || ev.k === 'cont') {
    const key = ev.k === 'cup' ? c.cc : COUNTRIES[c.cc].region, comp = compRef(ev.k, key), size = 16 >> ev.r;
    if (!comp || comp.alive.length !== size) return null;
    const i = comp.alive.indexOf(c.id); if (i < 0) return null;
    const t = Math.floor(i / 2);
    return mkFx({ cat: ev.k, label: comp.name, sub: KO_NAME[size], h: comp.alive[t * 2], a: comp.alive[t * 2 + 1], compKind: ev.k, key, tie: t, ko: true, neutral: size === 2, big: size <= (ev.k === 'cont' ? 8 : 4), final: size === 2 });
  }
  if (ev.k === 'intl') {
    const call = intlCall(); if (!call) return null;
    const n = NATIONS[P.nat];
    const opp = pick(Object.keys(NATIONS).filter(k => k !== P.nat && (NATIONS[k].r === n.r || chance(0.2))));
    const home = chance(0.5), lbl = qualLabel();
    const fx = mkFx({ cat: 'intl', label: call.senior ? lbl : 'U21 International', sub: call.senior ? NATIONS[P.nat].n + ' senior squad' : 'U21 squad', hNat: home ? P.nat : opp, aNat: home ? opp : P.nat, u21: !call.senior, qual: call.senior && !!nextTournKind() });
    fx.sel = call.start ? { role: 'start' } : { role: 'sub', start: randi(58, 80) };
    return fx;
  }
  return null;
}
function selection(ev, fx) {
  if (fx.sel) return fx.sel;
  const st = P.status;
  if (ev.k === 'pre') return st === 'Academy' ? { role: 'sub', start: randi(46, 66) } : chance(0.7) ? { role: 'start' } : { role: 'sub', start: randi(46, 62) };
  if (st === 'Academy') {
    if (ev.k === 'league') return P.debut && youthAvg() >= 7.2 && chance(0.25) ? { role: 'sub', start: randi(72, 86) } : { role: 'youth' };
    if (ev.k === 'cup' && !P.debut && debutReady()) return { role: 'sub', start: randi(70, 84), debut: true };
    if (ev.k === 'cup' && P.debut && chance(0.5)) return { role: 'sub', start: randi(65, 82) };
    return { role: 'none' };
  }
  const T = { Bench: [0.08, 0.6], Rotation: [0.45, 0.4], Starter: [0.86, 0.12], 'Key Player': [0.96, 0.04] }[st];
  let ps = T[0] + (formAvg() - 6.7) * 0.08;
  if (ev.k === 'cup' && roleIdx(st) <= 2 && !fx.big) ps += 0.3;
  if (P.loan) ps = Math.max(ps, 0.9);
  const r = R();
  if (r < ps) return { role: 'start' };
  if (r < ps + T[1]) return { role: 'sub', start: randi(55, 82) };
  return { role: 'none' };
}
function youthFixture(fx) {
  const y = mkFx({ cat: 'youth', label: myLeague().name + ' U21', sub: 'Reserve fixture', h: fx.hId, a: fx.aId, u21: true });
  y.youthOf = fx; return y;
}
// --- tournaments (summer) ---
function initTourn() {
  const kind = G.year % 4 === 2 ? 'wc' : 'cc', n = NATIONS[P.nat];
  const q = G.natQual.pl ? G.natQual.pts / (G.natQual.pl * 3) : 0.5;
  const qualified = n.s >= 82 || q >= 0.5 || (n.s >= 74 && q >= 0.34);
  const call = intlCall(), called = !!(call && call.senior);
  const pool = Object.keys(NATIONS).filter(k => k !== P.nat && (kind === 'wc' || NATIONS[k].r === n.r || (n.r === 'SA' && NATIONS[k].r === 'NA') || (n.r === 'AS' && k === 'AUS')));
  const stages = kind === 'wc' ? ['Group Match 1', 'Group Match 2', 'Group Match 3', 'Round of 16', 'Quarter-final', 'Semi-final', 'Final'] : ['Group Match 1', 'Group Match 2', 'Group Match 3', 'Quarter-final', 'Semi-final', 'Final'];
  G.tourn = { kind, name: kind === 'wc' ? 'World Cup' : INTL_CHAMPS[n.r], y: G.year, qualified, called, start: !!(call && call.start), stage: 0, stages, opps: shuffle(pool.slice()).slice(0, 3), pool,
    pts: 0, gf: 0, ga: 0, done: false, out: '', myG: 0, myA: 0, rs: [], won: false, cur: null };
  return G.tourn;
}
function tournOpp(T) {
  if (T.stage < 3) return T.opps[T.stage];
  const rest = T.pool.filter(k => !T.opps.includes(k));
  return wpick(rest, k => Math.pow(Math.max(1, NATIONS[k].s - 55), 2 + T.stage * 0.4));
}
function simTournament(T) {
  const n = NATIONS[P.nat];
  if (!T.qualified) { T.out = 'Did not qualify'; T.done = true; return; }
  if (!chance(clamp((n.s - 60) / 30, 0.2, 0.92))) { T.out = 'Group stage'; T.done = true; return; }
  for (let s = 3; s < T.stages.length; s++) {
    if (!chance(clamp(0.5 + (n.s - 79) / 40, 0.15, 0.75))) { T.out = T.stages[s]; T.done = true; return; }
  }
  T.won = true; T.out = 'Champions'; T.done = true;
}
function tournAfterMatch(T, gf, ga, penWin) {
  const st = T.stage; T.gf += gf; T.ga += ga; T.cur = null;
  if (st < 3) {
    T.pts += gf > ga ? 3 : gf === ga ? 1 : 0;
    if (st === 2) { const adv = T.pts >= 4 || (T.pts === 3 && T.gf - T.ga >= 0 && chance(0.6)); if (!adv) { T.out = 'Group stage'; T.done = true; return; } }
    T.stage++; return;
  }
  const won = gf > ga || (gf === ga && penWin);
  if (!won) { T.out = T.stages[st]; T.done = true; return; }
  if (st === T.stages.length - 1) { T.won = true; T.out = 'Champions'; T.done = true; return; }
  T.stage++;
}
function tournFinish(T) {
  G.tournHist.push({ y: T.y, name: T.name, out: T.out, called: T.called, g: T.myG, a: T.myA, ap: T.rs.length });
  const items = [];
  if (T.won && T.called) { addTrophy({ t: T.kind, n: T.name + ' winner', intl: true }); items.push('🏆 ' + T.name + ' champions!'); }
  if (T.called && T.rs.length >= 4 && avg(T.rs) >= 7.2) { addTrophy({ t: 'tott', n: T.name + ' Team of the Tournament', intl: true }); items.push('⭐ Team of the Tournament'); }
  if (T.called && T.myG >= 5) { addTrophy({ t: 'tboot', n: T.name + ' Golden Boot', intl: true }); items.push('👟 Tournament Golden Boot'); }
  P.rep = clamp(P.rep + (T.won ? 8 : 0) + T.myG * 0.5, 0, 100);
  post('news', 'PitchsideNews', T.won ? `🏆 ${NATIONS[P.nat].n} are ${T.name} champions!` : `${NATIONS[P.nat].n} at the ${T.name}: ${T.out}.`);
  return items;
}
// --- trophies ---
function addTrophy(t) { P.trophies.push({ t: t.t, n: t.n, y: G.year, club: t.intl ? null : P.clubId, cap: P.captain && !t.intl }); }
// --- season end ---
function seasonEnd() {
  const S_ = { y: G.year, items: [], promos: [] };
  for (const cc in COUNTRIES) {
    const l1 = G.leagues[cc + '1'], l2 = G.leagues[cc + '2'];
    const t1 = sortedTable(l1).map(r => r.id), t2 = sortedTable(l2).map(r => r.id);
    G.lastTab[l1.id] = t1; G.lastTab[l2.id] = t2;
    l1.champs.push({ y: G.year, club: t1[0] }); l2.champs.push({ y: G.year, club: t2[0] });
    G.clubs[t1[0]].base = Math.min(88, G.clubs[t1[0]].base + 1);
    S_.promos.push({ cc, down: t1.slice(-2), up: t2.slice(0, 2) });
    // AI season records
    [l1, l2].forEach(lg => {
      const ais = lg.clubs.flatMap(id => G.clubs[id].squad);
      const tg = ais.reduce((b, p) => (p.s.g > b.s.g ? p : b), ais[0]), ta = ais.reduce((b, p) => (p.s.a > b.s.a ? p : b), ais[0]);
      if (tg.s.g > lg.rec.sGoals.v) lg.rec.sGoals = { n: tg.n, v: tg.s.g, y: G.year };
      if (ta.s.a > lg.rec.sAssists.v) lg.rec.sAssists = { n: ta.n, v: ta.s.a, y: G.year };
    });
  }
  G.pendingPromos = S_.promos;
  const c = myClub(), lg = myLeague(), tab = G.lastTab[lg.id], pos = tab.indexOf(c.id) + 1;
  S_.pos = pos; S_.lid = lg.id;
  const my = { g: 0, a: 0, ap: 0, rs: 0, cs: 0 };
  P.hist.filter(r => r.y === G.year && lg.clubs.includes(r.club) && r.cats.league).forEach(r => { const s = r.cats.league; my.g += s.g; my.a += s.a; my.ap += s.ap; my.rs += s.rs; my.cs += s.cs; });
  const lgAvg = my.ap ? my.rs / my.ap : 0;
  if (pos === 1 && my.ap >= 5) { addTrophy({ t: lg.tier === 1 ? 'league' : 'div2', n: lg.name + ' champions' }); S_.items.push({ ic: 'league', t: `${lg.name} champions!`, cap: P.captain }); }
  else if (lg.tier === 2 && pos === 2 && my.ap >= 5) { addTrophy({ t: 'promo', n: 'Promoted from ' + lg.name }); S_.items.push({ ic: 'promo', t: 'Promoted to the top flight!' }); }
  // golden boot & season records
  const ais = lg.clubs.flatMap(id => G.clubs[id].squad);
  const topAI = ais.reduce((b, p) => (p.s.g > b.s.g ? p : b), ais[0]);
  S_.boot = my.g >= topAI.s.g && my.g >= 6 ? { n: P.name, v: my.g, me: true } : { n: topAI.n, v: topAI.s.g };
  if (S_.boot.me) { addTrophy({ t: 'boot', n: lg.name + ' Golden Boot' }); S_.items.push({ ic: 'boot', t: `${lg.name} Golden Boot — ${my.g} goals` }); }
  if (my.g > lg.rec.sGoals.v) { lg.rec.sGoals = { n: P.name, v: my.g, y: G.year }; S_.items.push({ ic: 'rec', t: `New ${lg.name} single-season scoring record: ${my.g}` }); }
  if (my.a > lg.rec.sAssists.v) { lg.rec.sAssists = { n: P.name, v: my.a, y: G.year }; S_.items.push({ ic: 'rec', t: `New ${lg.name} single-season assist record: ${my.a}` }); }
  // team of the season
  const grp = { CB: 'D', FB: 'D', WB: 'D', CDM: 'M', CM: 'M', CAM: 'M', W: 'A', ST: 'A' }[P.playPos], slots = { D: 4, M: 3, A: 3 }[grp];
  const sc = p => p.ovr + p.s.g * 0.6 + p.s.a * 0.4 + p.s.cs * 0.15;
  const rivals = ais.filter(p => ({ CB: 'D', FB: 'D', WB: 'D', CDM: 'M', CM: 'M', CAM: 'M', W: 'A', ST: 'A' }[p.pos]) === grp && p.s.ap >= 10).map(sc).sort((a, b) => b - a);
  const meSc = pOvr() + my.g * 0.6 + my.a * 0.4 + my.cs * 0.15 + (lgAvg - 6.8) * 6;
  if (my.ap >= 12 && rivals.filter(v => v > meSc).length < slots) { addTrophy({ t: 'tots', n: lg.name + ' Team of the Season' }); S_.items.push({ ic: 'tots', t: `${lg.name} Team of the Season` }); }
  // club player of the season & young player
  const allT = seasonTotals(G.year, ['league', 'cup', 'cont']), allAvg = allT.ap ? allT.rs / allT.ap : 0;
  if (allT.ap >= 15 && allAvg >= 7.15) { addTrophy({ t: 'pots', n: c.name + ' Player of the Season' }); S_.items.push({ ic: 'pots', t: `${c.name} Player of the Season` }); }
  if (P.age <= 21 && my.ap >= 10 && lgAvg >= 7.0 && lg.tier === 1) { addTrophy({ t: 'ypy', n: lg.name + ' Young Player of the Year' }); S_.items.push({ ic: 'ypy', t: 'Young Player of the Year' }); }
  // golden ball
  S_.gb = goldenBall(allT, allAvg);
  if (S_.gb.won) { addTrophy({ t: 'ball', n: 'Golden Ball' }); S_.items.push({ ic: 'ball', t: 'GOLDEN BALL WINNER — best player on the planet' }); }
  if (S_.gb.nom && P.sponsor) { P.money += P.sponsor.gb; P.earnings += P.sponsor.gb; S_.items.push({ ic: 'money', t: `${P.sponsor.brand} Golden Ball nomination bonus: ${money(P.sponsor.gb)}` }); }
  // rep from season
  P.rep = clamp(Math.max(P.rep, (pOvr() - 55) * 1.6) + S_.items.length * 1.5 + (S_.gb.nom ? 3 : 0) + (c.tier === 1 ? 2 : 0), 0, 100);
  // seasons at club, chemistry, leadership
  const clubsThisYear = [...new Set(P.hist.filter(r => r.y === G.year).map(r => r.club))];
  clubsThisYear.forEach(id => { const r = P.hist.filter(x => x.y === G.year && x.club === id); const ap = sum(r, x => sum(Object.values(x.cats), s => s.ap)); if (ap >= 3) clubTot(id).seasons++; });
  c.squad.forEach(p => (P.chem[p.id] = (P.chem[p.id] || 0) + 1));
  P.leadership = clamp(P.leadership + 3 + (hasPerk('leader') ? 4 : 0) + (clubTot(c.id).seasons >= 2 ? 2 : 0) + (P.age >= 27 ? 2 : 0), 0, 100);
  // sponsor base pay & wages
  if (P.sponsor) { P.money += P.sponsor.base; P.earnings += P.sponsor.base; P.sponsor.left--; if (P.sponsor.left <= 0) { S_.items.push({ ic: 'money', t: `${P.sponsor.brand} boot deal has ended` }); P.sponsor = null; } }
  G.awards.push({ y: G.year, gb: S_.gb.winner, gbMe: S_.gb.rank, boot: S_.boot });
  return S_;
}
function goldenBall(allT, allAvg) {
  const cand = [];
  const winners = G.wins[G.year] || {};
  for (const cc in COUNTRIES) {
    const lg = G.leagues[cc + '1'], champ = sortedTable(lg)[0].id;
    lg.clubs.forEach(id => {
      const c = G.clubs[id]; let b = id === champ ? 6 : 0;
      for (const k in winners) if (winners[k] === id) b += k.startsWith('cont') ? 8 : 2;
      c.squad.forEach(p => { if (p.s.ap >= 10 && p.pos !== 'GK') cand.push({ n: p.n, c: c.name, v: p.ovr + p.s.g * 0.7 + p.s.a * 0.4 + b + rand(0, 3) }); });
    });
  }
  cand.sort((a, b) => b.v - a.v);
  let tb = 0; P.trophies.filter(t => t.y === G.year).forEach(t => { tb += { league: 6, cont: 8, cup: 2, wc: 10, cc: 7 }[t.t] || 0; });
  const reg = COUNTRIES[myClub().cc].region;
  const me = pOvr() + allT.g * 0.45 + allT.a * 0.25 + (allAvg - 7) * 8 + tb + (myClub().tier === 2 ? -14 : 0) + (myClub().str - 78) * 0.5 + (reg === 'SA' ? -5 : reg === 'AS' ? -9 : 0);
  const rank = cand.filter(x => x.v > me).length + 1;
  const nom = rank <= 30 && allT.ap >= 15;
  return { rank, nom, won: nom && rank === 1, winner: rank === 1 && nom ? { n: P.name, c: myClub().name } : cand[0], top: cand.slice(0, 5) };
}
// --- summer rollover ---
function rollover() {
  const sum_ = { stadium: [], captain: false, loanBack: false, kitOld: Object.assign({}, contractClub().kit), news: [] };
  for (const pr of G.pendingPromos || []) {
    const l1 = G.leagues[pr.cc + '1'], l2 = G.leagues[pr.cc + '2'];
    pr.down.forEach(id => { l1.clubs.splice(l1.clubs.indexOf(id), 1); l2.clubs.push(id); const c = G.clubs[id]; c.tier = 2; c.base = Math.max(48, c.base - 4); });
    pr.up.forEach(id => {
      l2.clubs.splice(l2.clubs.indexOf(id), 1); l1.clubs.push(id); const c = G.clubs[id]; c.tier = 1; c.base = Math.min(80, c.base + 5);
      const old = c.stad.cap; c.stad.cap = Math.max(old + 3000, Math.round((old * rand(1.22, 1.45)) / 500) * 500);
      const stand = pick(['North Stand', 'East Stand', 'South Terrace', 'West Stand', 'Family Stand']);
      c.stad.exp.push({ y: G.year + 1, stand, from: old, to: c.stad.cap });
      if (id === P.clubId || id === P.contract.club) sum_.stadium.push({ club: c.name, stand, from: old, to: c.stad.cap, stad: c.stad.name });
    });
  }
  // title winners with small grounds grow too
  for (const lid in G.leagues) { const lg = G.leagues[lid]; if (lg.tier !== 1) continue; const ch = G.clubs[G.lastTab[lid][0]];
    if (ch.stad.cap < 52000) { const old = ch.stad.cap; ch.stad.cap = Math.round((old * 1.08) / 500) * 500; ch.stad.exp.push({ y: G.year + 1, stand: 'Corner infill', from: old, to: ch.stad.cap });
      if (ch.id === P.clubId) sum_.stadium.push({ club: ch.name, stand: 'Corner infill', from: old, to: ch.stad.cap, stad: ch.stad.name }); } }
  G.pendingPromos = null;
  ageWorld(); G.year++; kitRefresh();
  for (const lid in G.leagues) { const lg = G.leagues[lid]; lg.tab = {}; lg.fx = makeFixtures(shuffle(lg.clubs.slice())); }
  for (const id in G.rival) G.rival[id] = Math.round(G.rival[id] * 0.85);
  if (P.loan) { P.clubId = P.loan.from; P.num = P.parentNum || freeNumber(myClub()); P.loan = null; sum_.loanBack = true; P.status = P.contract.role === 'Academy' ? 'Bench' : P.contract.role; P.adapt = myClub().cc === P.nat ? 100 : Math.max(P.adapt, 70); }
  P.contract.years--;
  if (P.status === 'Academy' && P.age >= 18) promoteToFirstTeam();
  const ct = clubTot(P.clubId).seasons;
  if (!P.loan && !P.captain && roleIdx(P.status) >= 3 && (ct >= 3 || (ct >= 2 && P.age >= 27)) && P.leadership >= (hasPerk('leader') ? 42 : 52) && P.age >= 21) { P.captain = true; sum_.captain = true; }
  setupCups(); setupConts();
  if (G.year % 2 === 1) G.natQual = { pts: 0, pl: 0 };
  G.tourn = null; G.mood = { conf: 55, focus: 55, unity: clamp(G.mood.unity, 45, 70), eager: 60 };
  G.season = { events: buildSeasonEvents(false), idx: 0 };
  sum_.kitNew = Object.assign({}, myClub().kit);
  G.summary = sum_;
}
// --- transfer market ---
function parentAccepts(fee, val) {
  if (P.contract.years <= 0) return { ok: true, why: 'Free agent' };
  if (P.contract.clause && fee >= P.contract.clause) return { ok: true, why: 'Release clause met' };
  if (P.transferReq) return { ok: true, why: 'Transfer request in' };
  if (roleIdx(P.status) <= 1) return { ok: true, why: 'Surplus to requirements' };
  return chance(0.35 + (fee / val - 1)) ? { ok: true, why: 'Bid accepted' } : { ok: false, why: 'Your club rejected the bid' };
}
function makeOffer(c, type, win) {
  const o = pOvr(), d = o - c.str, val = valueOf(o, P.age);
  const role = type === 'loan' ? 'Starter' : d >= 4 ? 'Key Player' : d >= -1 ? 'Starter' : d >= -4 ? 'Rotation' : 'Bench';
  let fee = 0; if (type === 'perm' && P.contract.years > 0) fee = Math.round((val * rand(0.85, 1.35)) / 50000) * 50000;
  if (type === 'perm' && P.contract.clause && fee < P.contract.clause && chance(0.25 + P.rep / 200)) fee = P.contract.clause;
  const wage = Math.round((wageFor(o, c) * rand(0.92, 1.22)) / 50) * 50;
  const years = type === 'loan' ? (win === 'jan' ? 0.5 : 1) : type === 'ext' ? randi(2, 4) : P.age >= 31 ? randi(1, 2) : randi(2, 5);
  const acc = type === 'perm' ? parentAccepts(fee, val) : { ok: true, why: type === 'loan' ? 'Loan approved' : 'Your club' };
  return { id: 'o' + G.nid++, type, club: c.id, role, fee, wage, years, ok: acc.ok, why: acc.why, home: c.id === P.homeClub };
}
function genOffers(win) {
  const offers = [], o = pOvr(), cur = contractClub();
  const all = shuffle(Object.values(G.clubs).filter(c => c.id !== cur.id && c.id !== P.clubId)).slice(0, 70);
  const free = P.contract.years <= 0;
  for (const c of all) {
    if (o - c.str < -7) continue;
    if (c.str < cur.str - 10 && roleIdx(P.status) >= 2 && P.age < 31 && !free) continue;
    let p = 0.04 + P.rep / 320 + (P.transferReq ? 0.12 : 0) + (formAvg() - 6.6) * 0.05 + (free ? 0.12 : 0);
    if (c.id === P.homeClub && P.age >= 29) p += 0.45;
    if (chance(p)) offers.push(makeOffer(c, 'perm', win));
    if (offers.length >= 4) break;
  }
  if (!P.loan && P.age <= 22 && roleIdx(P.status) <= 1 && !free) {
    const lc = shuffle(Object.values(G.clubs).filter(c => c.str <= o + 5 && c.str >= o - 9 && c.id !== cur.id)).slice(0, randi(1, 2));
    lc.forEach(c => offers.push(makeOffer(c, 'loan', win)));
  }
  if (!P.loan && P.contract.years <= 2 && roleIdx(P.status) >= 2 && chance(free ? 0.85 : 0.7)) offers.unshift(makeOffer(cur, 'ext', win));
  if (free && offers.filter(x => x.type !== 'loan').length < 2) {
    const fb = Object.values(G.clubs).filter(c => c.str <= o + 2 && c.id !== cur.id).sort((a, b) => b.str - a.str).slice(0, 6);
    shuffle(fb).slice(0, 2).forEach(c => offers.push(makeOffer(c, 'perm', win)));
  }
  return offers;
}
function genSponsorOffers() {
  const out = [];
  BRANDS.filter(b => P.rep >= b.rep - 8 && (!P.sponsor || BRANDS.findIndex(x => x.n === P.sponsor.brand) < BRANDS.indexOf(b))).forEach(b => {
    if (!chance(0.55)) return;
    const k = 0.6 + BRANDS.indexOf(b) * 0.15;
    out.push({ id: 'b' + G.nid++, brand: b.n, color: b.c, base: Math.round(((P.rep * P.rep * 14 + 6000) * k) / 1000) * 1000, goal: Math.round((P.rep * 70 * k) / 50) * 50,
      assist: Math.round((P.rep * 42 * k) / 50) * 50, gb: Math.round((P.rep * 2200 * k) / 1000) * 1000, years: randi(2, 4) });
  });
  return out.slice(-2);
}
function applyMove(of, terms) {
  const c = G.clubs[of.club], oldClub = myClub(), crossCountry = c.cc !== oldClub.cc;
  if (of.type === 'loan') {
    P.loan = { from: P.clubId, to: c.id, win: curEv().w };
    P.parentNum = P.num; P.clubId = c.id; P.num = freeNumber(c); P.status = 'Starter';
  } else if (of.type === 'ext') {
    P.contract.years = terms.years; P.contract.wage = terms.wage; P.contract.clause = terms.clause; P.contract.role = of.role;
    if (roleIdx(of.role) > roleIdx(P.status)) P.status = of.role;
  } else {
    if (P.loan) P.loan = null;
    P.clubId = c.id; P.contract = { club: c.id, years: terms.years, wage: terms.wage, clause: terms.clause, role: of.role };
    P.status = of.role; P.captain = false; P.transferReq = false; P.num = freeNumber(c);
    if (oldClub.id !== c.id && G.rival[c.id] >= 50) post('fan', 'Ultras' + oldClub.short, `Joining ${c.name} of all clubs. Never forget this, ${P.last}. 🐍`);
  }
  if (terms && terms.num && canClaim(c, terms.num)) claimNumber(c, terms.num);
  if (crossCountry && of.type !== 'ext') { P.adapt = c.cc === P.nat ? 100 : COUNTRIES[c.cc].lang === COUNTRIES[oldClub.cc].lang ? 75 : 35; if (P.adapt < 100) toast(`New country: ${COUNTRIES[c.cc].lang} lessons start now`); }
  if (of.type !== 'ext') { G.mood = { conf: 55, focus: 55, unity: 50, eager: 62 }; if (!G.rival[c.id]) {} }
  const titles = { loan: 'Joins on loan', ext: 'Signs a new contract', perm: of.home ? 'Comes home' : 'Signs for the club' };
  announce({ kind: of.type, club: c.id, title: titles[of.type], sub: 'Squad role: ' + (of.type === 'loan' ? 'Starter (guaranteed minutes)' : of.role),
    years: of.type === 'loan' ? (of.years === 0.5 ? '6-month loan' : 'Season-long loan') : terms.years, fee: of.fee });
  const ins = pick(['TransferInsider', 'WindowWire', 'GoalLineGossip']);
  if (of.type === 'perm') post('rumor', ins, `🚨 HERE WE GO — ${P.name} to ${c.name}, ${of.fee ? money(of.fee) : 'free transfer'}. ${terms.years}-year deal, #${P.num}.`);
  if (of.type === 'loan') post('rumor', ins, `${P.name} joins ${c.name} on loan with guaranteed minutes. Big chance to develop. ✈️`);
  if (of.type === 'ext') post('club', c.short + 'Official', `✍️ ${P.name} commits their future to the club until ${G.year + terms.years}.`);
}
// rivalry growth from title races, knockouts and press remarks
function bumpRival(id, v, why) {
  if (!id || id === P.clubId) return;
  const before = G.rival[id] || 0; G.rival[id] = clamp(before + v, 0, 100);
  if (before < 50 && G.rival[id] >= 50) { const c = G.clubs[id]; toast(`🔥 New rivalry: ${c.name}`); post('news', 'PitchsideNews', `A new rivalry is born: ${myClub().name} vs ${c.name}. ${why || ''}`); }
}
function titleRaceCheck() {
  const ev = curEv(); if (!ev || ev.k !== 'league' || ev.r < 12) return;
  const lg = myLeague(), t = sortedTable(lg), i = t.findIndex(r => r.id === P.clubId);
  if (i < 0 || i > 2) return;
  t.slice(0, 3).forEach(r => { if (r.id !== P.clubId && Math.abs(r.pts - t[i].pts) <= 4) bumpRival(r.id, 4, 'The title race is getting nasty.'); });
}
