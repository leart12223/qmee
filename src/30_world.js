// ---------- world generation & AI simulation ----------
let G = null, P = null;
const SQUAD_T = [['GK', 1], ['FB', 2], ['FB', 3], ['CB', 4], ['CB', 5], ['CDM', 6], ['W', 7], ['CM', 8], ['ST', 9], ['CAM', 10], ['W', 11],
  ['GK', 13], ['CM', 14], ['CB', 15], ['W', 17], ['ST', 19], ['FB', 22], ['CM', 23]];
const nid = p => p + (G.nid++);
function fullName(cc) { const C = COUNTRIES[cc] || COUNTRIES[pick(Object.keys(COUNTRIES))]; return pick(C.first) + ' ' + pick(C.last); }
function shortName(n) { const parts = n.split(' '); return parts.length > 1 ? parts[0][0] + '. ' + parts.slice(1).join(' ') : n; }
function genAI(cc, pos, num, ovr, age) {
  const nat = chance(0.78) ? cc : pick(Object.keys(COUNTRIES));
  return { id: nid('a'), n: fullName(nat), nat, pos, ovr: clamp(Math.round(ovr), 40, 93), age, num, s: { g: 0, a: 0, ap: 0, cs: 0 }, tg: 0, ta: 0, tap: 0 };
}
function mkShort(city, used) {
  const s = stripAcc(city).toUpperCase().replace(/[^A-Z]/g, '');
  const c = [s.slice(0, 3), s[0] + s[1] + (s[3] || 'X'), s[0] + s[2] + (s[3] || 'Y'), s[0] + (s[4] || 'Z') + (s[5] || 'Q')];
  for (const x of c) if (!used.has(x)) { used.add(x); return x; }
  return s.slice(0, 2) + randi(1, 9);
}
function makeKit(col) { return { pat: pick(PATS), p: col[0], s: col[1], sp: pick(SPONSORS), cl: pick(['crew', 'v', 'polo']), y: G ? G.year : 2026 }; }
function seedClubRec(cc, t) {
  const n = () => fullName(cc);
  return { goals: { n: n(), v: t === 1 ? randi(140, 250) : randi(90, 170) }, apps: { n: n(), v: randi(400, 620) }, assists: { n: n(), v: randi(80, 160) }, cs: { n: n(), v: randi(110, 230) } };
}
function seedLeagueRec(cc, t) {
  const n = () => fullName(cc);
  return { goals: { n: n(), v: t === 1 ? randi(200, 270) : randi(140, 200) }, sGoals: { n: n(), v: randi(30, 37), y: randi(1968, 2024) },
    sAssists: { n: n(), v: randi(17, 23), y: randi(1975, 2024) }, apps: { n: n(), v: randi(520, 640) } };
}
function genClub(cc, tier, city, base, usedN, usedS) {
  const C = COUNTRIES[cc]; let name, tries = 0;
  do { name = pick(C.fmt).replace('{c}', city); tries++; } while (usedN.has(name) && tries < 30);
  usedN.add(name);
  const id = nid('c');
  const col = pick(CLUB_COLS).slice();
  const cap = tier === 1 ? 18000 + (base - 60) * 2200 + rand(-4000, 9000) : 6000 + (base - 48) * 700 + rand(-2000, 4000);
  const club = { id, name, city, short: mkShort(city, usedS), cc, tier, base, str: base, col, kit: makeKit(col),
    stad: { name: pick(C.stad).replace('{c}', city).replace('{s}', pick(C.last)), cap: Math.max(4000, Math.round(cap / 500) * 500), exp: [] }, squad: [], rec: seedClubRec(cc, tier) };
  club.squad = SQUAD_T.map(([pos, num], i) => genAI(cc, pos, num, base + (i < 11 ? randi(-4, 4) : randi(-10, -2)), randi(18, 33)));
  club.str = clubStr(club);
  G.clubs[id] = club;
  return club;
}
function lineup(c) {
  const gk = c.squad.filter(p => p.pos === 'GK').sort((a, b) => b.ovr - a.ovr)[0];
  const of = c.squad.filter(p => p.pos !== 'GK').sort((a, b) => b.ovr - a.ovr).slice(0, 10);
  return [gk, ...of].filter(Boolean);
}
function clubStr(c) { const xi = lineup(c); return Math.round(avg(xi, p => p.ovr)); }
function makeFixtures(ids) {
  const n = ids.length, a = ids.slice(), rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const pr = []; for (let i = 0; i < n / 2; i++) { const h = a[i], w = a[n - 1 - i]; pr.push(r % 2 ? [w, h] : [h, w]); }
    rounds.push(pr); a.splice(1, 0, a.pop());
  }
  const second = rounds.map(r => r.map(([h, w]) => [w, h]));
  return rounds.concat(second);
}
function genWorld() {
  G = { v: 1, nid: 1, year: 2026, clubs: {}, leagues: {}, cups: {}, conts: {}, feed: [], rival: {}, mood: { conf: 55, focus: 55, unity: 55, eager: 55 },
    settings: { hl: 'full', speed: 1, sound: true }, season: { events: [], idx: 0 }, natQual: { pts: 0, pl: 0 }, tourn: null, lastTab: {}, awards: [],
    pressIdx: -10, offers: null, press: null, wins: {}, tournHist: [], over: false };
  for (const cc in COUNTRIES) {
    const C = COUNTRIES[cc], cities = shuffle(C.cities.slice()), usedN = new Set(), usedS = new Set();
    for (let t = 1; t <= 2; t++) {
      const lid = cc + t;
      const lg = { id: lid, cc, tier: t, name: C.lg[t - 1], clubs: [], tab: {}, fx: [], champs: [], rec: seedLeagueRec(cc, t) };
      for (let i = 0; i < 10; i++) {
        const city = cities[(t - 1) * 10 + i];
        const base = t === 1 ? 84 - i * 2.2 + C.q + rand(-2, 2) : 65 - i * 1.6 + C.q * 0.5 + rand(-2, 2);
        lg.clubs.push(genClub(cc, t, city, Math.round(base), usedN, usedS).id);
      }
      lg.fx = makeFixtures(shuffle(lg.clubs.slice()));
      for (let y = 2021; y < 2026; y++) lg.champs.push({ y, club: wpick(lg.clubs, id => Math.pow(Math.max(1, G.clubs[id].base - 40), 3)) });
      G.leagues[lid] = lg;
    }
  }
}
// --- results ---
function simScore(hs, as, neutral) {
  const d = hs - as + (neutral ? 0 : 2.5);
  return [poisson(clamp(1.4 * Math.exp(d / 22), 0.15, 4.5)), poisson(clamp(1.15 * Math.exp(-d / 22), 0.15, 4.5))];
}
function tabRow(lg, id) { return lg.tab[id] || (lg.tab[id] = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, f: '' }); }
function recordLeague(lg, h, a, gh, ga) {
  const H = tabRow(lg, h), A = tabRow(lg, a);
  H.p++; A.p++; H.gf += gh; H.ga += ga; A.gf += ga; A.ga += gh;
  if (gh > ga) { H.w++; H.pts += 3; A.l++; H.f = (H.f + 'W').slice(-5); A.f = (A.f + 'L').slice(-5); }
  else if (gh < ga) { A.w++; A.pts += 3; H.l++; H.f = (H.f + 'L').slice(-5); A.f = (A.f + 'W').slice(-5); }
  else { H.d++; A.d++; H.pts++; A.pts++; H.f = (H.f + 'D').slice(-5); A.f = (A.f + 'D').slice(-5); }
}
function sortedTable(lg) {
  return lg.clubs.map(id => Object.assign({ id }, tabRow(lg, id))).sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf);
}
const SCW = { ST: 6, W: 3.5, CAM: 3, CM: 1.4, CDM: 0.6, FB: 0.4, WB: 0.6, CB: 0.5, GK: 0 };
const ASW = { ST: 1.5, W: 3, CAM: 3.5, CM: 2.4, CDM: 1, FB: 1.4, WB: 1.8, CB: 0.4, GK: 0.05 };
// credits AI goals to AI players; returns scorer names for ticker
function creditAI(c, goals, conceded, isLeague) {
  const xi = lineup(c), names = [];
  if (isLeague) xi.forEach(p => { p.s.ap++; p.tap++; });
  for (let i = 0; i < goals; i++) {
    const sc = wpick(xi, p => SCW[p.pos] * Math.pow(p.ovr / 70, 3));
    names.push(sc);
    if (isLeague) { sc.s.g++; sc.tg++; }
    if (chance(0.75)) { const as = wpick(xi.filter(p => p !== sc), p => ASW[p.pos]); if (isLeague && as) { as.s.a++; as.ta++; } }
  }
  if (isLeague && conceded === 0) xi.forEach(p => { if (['GK', 'CB', 'FB', 'WB'].includes(p.pos)) p.s.cs++; });
  return names;
}
function simLeagueFixture(lg, h, a) {
  const H = G.clubs[h], A = G.clubs[a];
  const [gh, ga] = simScore(H.str, A.str);
  recordLeague(lg, h, a, gh, ga); creditAI(H, gh, ga, true); creditAI(A, ga, gh, true);
  return [gh, ga];
}
function koWinner(hId, aId, gh, ga, hs, as) {
  if (gh > ga) return hId; if (ga > gh) return aId;
  return chance(0.5 + (hs - as) / 100) ? hId : aId;
}
// --- AI ageing, retirement & squad turnover each summer ---
function ageWorld() {
  for (const id in G.clubs) {
    const c = G.clubs[id];
    c.squad.forEach((p, i) => {
      p.age++;
      p.ovr += p.age < 23 ? randi(0, 4) : p.age <= 28 ? randi(-1, 2) : p.age <= 31 ? randi(-2, 1) : randi(-4, 0);
      if ((p.age >= 35 && chance(0.5)) || p.age >= 38) c.squad[i] = genAI(c.cc, p.pos, p.num, c.base - 9 + randi(-3, 4), randi(17, 19));
    });
    const diff = c.base - clubStr(c);
    c.squad.forEach(p => { p.ovr = clamp(Math.round(p.ovr + diff * 0.6 + rand(-1, 1)), 40, 93); p.s = { g: 0, a: 0, ap: 0, cs: 0 }; });
    c.str = clubStr(c);
  }
  // squad turnover: swap similar players between clubs
  const ids = Object.keys(G.clubs);
  for (let k = 0; k < 60; k++) {
    const a = G.clubs[pick(ids)], b = G.clubs[pick(ids)];
    if (a === b || Math.abs(a.str - b.str) > 8) continue;
    const i = randi(0, a.squad.length - 1), pa = a.squad[i];
    const j = b.squad.findIndex(p => p.pos === pa.pos); if (j < 0) continue;
    const pb = b.squad[j]; const na = pa.num, nb = pb.num;
    a.squad[i] = pb; b.squad[j] = pa; pb.num = na; pa.num = nb;
  }
}
function kitRefresh() {
  for (const id in G.clubs) {
    const k = G.clubs[id].kit;
    const fam = { plain: ['plain', 'pinstripes', 'chevron'], stripes: ['stripes', 'pinstripes', 'halves'], hoops: ['hoops', 'plain', 'chevron'], sash: ['sash', 'plain', 'chevron'],
      halves: ['halves', 'quarters', 'stripes'], pinstripes: ['pinstripes', 'plain', 'stripes'], chevron: ['chevron', 'plain', 'hoops'], quarters: ['quarters', 'halves', 'plain'] };
    if (chance(0.45)) k.pat = pick(fam[k.pat] || PATS);
    if (chance(0.3)) k.sp = pick(SPONSORS);
    if (chance(0.4)) k.cl = pick(['crew', 'v', 'polo']);
    const base = G.clubs[id].col[0]; k.p = shade(base, rand(-0.12, 0.1));
    k.y = G.year;
  }
}
