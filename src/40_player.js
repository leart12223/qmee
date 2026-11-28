// ---------- the player: attributes, growth, form, chemistry, stats ----------
function ovrFor(a, pos) { let s = 0; for (const k in POS_W[pos]) s += a[k] * POS_W[pos][k]; return Math.round(s); }
const pOvr = () => ovrFor(P.attrs, P.playPos);
const myClub = () => G.clubs[P.clubId];
const contractClub = () => G.clubs[P.contract.club];
const myLeague = () => { const c = myClub(); return G.leagues[c.cc + c.tier]; };
const roleIdx = r => ROLES.indexOf(r);

function createPlayer(o) {
  const a = {}; ATTRS.forEach(k => (a[k] = randi(36, 45)));
  for (const k in POS_W[o.pos]) a[k] += Math.round(POS_W[o.pos][k] * 42) + randi(0, 3);
  const club = G.clubs[o.clubId];
  P = G.me = {
    first: o.first, last: o.last, name: o.first + ' ' + o.last, nat: o.nat, age: 16, pos: o.pos, pos2: [], playPos: o.pos, attrs: a, pot: randi(86, 94), mode: o.mode,
    xp: {}, sp: 0, spFrac: 0, perks: [], rep: 3, form: [], youthForm: [], adapt: 100, money: 0, earnings: 0,
    boots: { style: 'Classic Leather', color: o.boot || '#111111', accent: '#f4f4f4' }, sponsor: null,
    clubId: club.id, loan: null, num: randi(31, 48), parentNum: null,
    contract: { club: club.id, years: 3, wage: 250, clause: 0, role: 'Academy' }, status: 'Academy', captain: false, leadership: 18, debut: false,
    chem: {}, intl: { u21: 0, u21g: 0, caps: 0, g: 0, a: 0, debutY: null }, hist: [], clubTot: {}, lgTot: {}, trophies: [],
    train: { focus: Object.keys(POS_W[o.pos])[0], retrain: null, prog: 0 }, homeClub: club.id, transferReq: false, yellow: 0, retired: false, milestones: {},
  };
  return P;
}
// --- natural growth (xp) ---
function needXP(k) {
  const v = P.attrs[k]; let n = 8 + Math.max(0, v - 40) * 0.45; const o = pOvr();
  if (o > P.pot - 6) n *= 1 + (o - (P.pot - 6)) * 0.35;
  if (P.age <= 20) n *= 0.8; else if (P.age >= 30) n *= 1.5;
  return n;
}
function addXP(k, amt, log) {
  if (P.mode !== 'natural' || amt <= 0) return 0;
  P.xp[k] = (P.xp[k] || 0) + amt; let ups = 0;
  while (P.xp[k] >= needXP(k) && P.attrs[k] < 99) { P.xp[k] -= needXP(k); P.attrs[k]++; ups++; }
  if (ups && log) log[k] = (log[k] || 0) + ups;
  return ups;
}
function addSP(v) { if (P.mode !== 'tree') return; P.spFrac += v; const w = Math.floor(P.spFrac); P.sp += w; P.spFrac -= w; }
function attrCost(k) { return 1 + Math.floor(Math.max(0, P.attrs[k] - 45) / 9) + (pOvr() > P.pot - 4 ? 1 : 0); }
function checkPerks() {
  if (P.mode !== 'natural') return [];
  const got = [];
  for (const id in PERKS) if (!P.perks.includes(id) && PERKS[id].req(P.attrs)) { P.perks.push(id); got.push(PERKS[id].n); }
  return got;
}
const hasPerk = id => P.perks.includes(id);
// --- season-end ageing curve: grow to 25, peak 25-29, decline through the 30s ---
function seasonDevelopment() {
  const a = P.attrs, before = Object.assign({}, a), o0 = pOvr(), age = P.age;
  if (age <= 21) { a.pac += randi(0, 2); a.phy += randi(1, 3); }
  else if (age <= 24) { a.phy += randi(0, 1); a.pac += chance(0.3) ? 1 : 0; }
  else if (age >= 30) {
    const eng = hasPerk('engine') ? 0.5 : 1;
    a.pac -= Math.round((age <= 32 ? randi(1, 3) : randi(2, 4)) * eng);
    a.phy -= age <= 32 ? randi(0, 1) : randi(1, 3);
    if (age >= 33) { a.dri -= randi(0, 1); a.def -= randi(0, 1); a.sho -= randi(0, 1); }
    a.com += randi(0, 1); a.pas += chance(0.5) ? 1 : 0;
  }
  ATTRS.forEach(k => (a[k] = clamp(a[k], 20, 99)));
  P.age++;
  const diff = {}; ATTRS.forEach(k => { if (a[k] !== before[k]) diff[k] = a[k] - before[k]; });
  return { diff, o0, o1: pOvr() };
}
// --- value & wages ---
function valueOf(ovr, age) {
  const base = Math.pow(1.13, ovr - 50) * 120000;
  const af = age <= 20 ? 1.5 : age <= 24 ? 1.35 : age <= 28 ? 1.1 : age <= 30 ? 0.8 : age <= 32 ? 0.5 : 0.25;
  return Math.max(25000, Math.round((base * af) / 25000) * 25000);
}
function wageFor(ovr, c) { return Math.max(150, Math.round((Math.pow(1.13, ovr - 50) * 450 * (0.6 + (c.str - 50) / 50)) / 50) * 50); }
// --- form, adaptation, chemistry ---
function formAvg(n = 5) { const f = P.form.slice(-n); return f.length ? avg(f, x => x.r) : 6.6; }
function youthAvg() { const f = P.youthForm.slice(-5); return f.length ? avg(f) : 6.4; }
function formState() {
  const f = P.form.slice(-5); if (f.length < 3) return 'normal';
  const a = formAvg(), g = sum(f, x => x.g), att = ['ST', 'W', 'CAM'].includes(P.playPos);
  if (a >= 7.4 || (att && g >= 4)) return 'hot';
  if (a <= 6.2 || (att && f.length >= 5 && g === 0)) return 'cold';
  return 'normal';
}
// hot streaks tighten your aim, droughts and a new language widen it
function aimMult() { const s = formState(); let m = s === 'hot' ? 0.72 : s === 'cold' ? 1.35 : 1; return m * (1 + (100 - P.adapt) / 220); }
function chemWith(ai) { return clamp(Math.round((P.chem[ai.id] || 0) * 22 + 14 - (100 - P.adapt) * 0.25), 0, 100); }
function partner(kind) {
  const c = myClub(); if (!c) return null;
  const pos = kind === 'strike' ? ['ST', 'W', 'CAM'] : ['CM', 'CDM', 'CAM'];
  const pool = c.squad.filter(p => pos.includes(p.pos)).sort((a, b) => chemWith(b) - chemWith(a) || b.ovr - a.ovr);
  return pool[0] || null;
}
function chemScore(kind) { const p = partner(kind); return p ? chemWith(p) : 20; }
// --- stats rows (PS2-style career history: one row per season per club) ---
function newRow() {
  const c = myClub();
  return { y: G.year, age: P.age, club: c.id, cn: c.name, lg: G.leagues[c.cc + c.tier].name, tier: c.tier, loan: !!P.loan, num: P.num, ovr: pOvr(), pos: P.playPos, kit: Object.assign({}, c.kit), col: c.col.slice(), cats: {} };
}
function curRow() {
  let r = null;
  for (let i = P.hist.length - 1; i >= 0; i--) { if (P.hist[i].y === G.year && P.hist[i].club === P.clubId) { r = P.hist[i]; break; } if (P.hist[i].y < G.year) break; }
  if (!r) { r = newRow(); P.hist.push(r); }
  return r;
}
function addStat(cat, m) {
  const r = curRow(); r.num = P.num; r.ovr = pOvr(); r.pos = P.playPos;
  const s = r.cats[cat] || (r.cats[cat] = { ap: 0, st: 0, min: 0, g: 0, a: 0, cs: 0, rs: 0, motm: 0 });
  s.ap++; if (m.started) s.st++; s.min += m.mins; s.g += m.g; s.a += m.a; s.cs += m.cs ? 1 : 0; s.rs += m.rating; s.motm += m.motm ? 1 : 0;
}
function seasonTotals(y, cats) {
  const t = { ap: 0, g: 0, a: 0, cs: 0, rs: 0, motm: 0, st: 0, min: 0 };
  P.hist.filter(r => r.y === y).forEach(r => { for (const c in r.cats) if (!cats || cats.includes(c)) for (const k in t) t[k] += r.cats[c][k]; });
  return t;
}
function careerTotals(cats) {
  const t = { ap: 0, g: 0, a: 0, cs: 0, rs: 0, motm: 0, st: 0, min: 0 };
  P.hist.forEach(r => { for (const c in r.cats) if (!cats || cats.includes(c)) for (const k in t) t[k] += r.cats[c][k]; });
  return t;
}
function clubTot(id) { return P.clubTot[id] || (P.clubTot[id] = { ap: 0, g: 0, a: 0, cs: 0, seasons: 0 }); }
function lgTot(id) { return P.lgTot[id] || (P.lgTot[id] = { ap: 0, g: 0, a: 0 }); }
// --- squad status ---
function debutReady() { const r = curRow(); const y = r.cats.youth; return (y && y.ap >= 3 && youthAvg() >= 6.7) || P.age >= 17; }
function freeNumber(c, avoid = [7, 9, 10]) {
  const used = new Set(c.squad.map(p => p.num));
  for (let n = 12; n < 50; n++) if (!used.has(n) && !avoid.includes(n)) return n;
  return 33;
}
function promoteToFirstTeam() {
  const c = myClub();
  P.status = 'Bench'; P.contract.role = 'Bench'; P.num = freeNumber(c);
  P.contract.wage = Math.max(P.contract.wage, wageFor(pOvr(), c) * 0.6 | 0);
  announce({ kind: 'promo', club: c.id, title: 'Promoted to the First Team', sub: 'Squad role: Bench', years: P.contract.years });
  post('club', c.short + 'Official', `${P.name} steps up from the U21s and joins the first-team squad wearing #${P.num}. 👏`);
}
function evalStatus() {
  const c = myClub(); if (!c) return;
  const d = pOvr() - c.str, fa = formAvg();
  if (P.status === 'Academy') {
    if ((P.debut && d >= -12 && (youthAvg() >= 6.8 || P.age >= 18)) || P.age >= 19) promoteToFirstTeam();
    return;
  }
  const target = d >= 4 && fa >= 7 ? 4 : d >= -1 ? 3 : d >= -5 ? 2 : 1;
  let cur = roleIdx(P.status);
  if (target > cur && fa >= 6.4) cur++;
  else if (target < cur - 1 || (target < cur && fa < 6.5)) cur--;
  if (P.loan) cur = Math.max(cur, 3);
  cur = clamp(cur, 1, 4);
  if (ROLES[cur] !== P.status) {
    const up = cur > roleIdx(P.status); P.status = ROLES[cur];
    toast(up ? `⬆ Squad role: ${P.status}` : `⬇ Squad role: ${P.status}`);
    if (up && cur >= 3) post('fan', pick(['Terrace', 'Ultras', 'Faithful']) + c.short, `${P.last} is a proper ${P.status === 'Key Player' ? 'main man' : 'starter'} now. Build the team around them.`);
  }
  if (P.captain && cur < 2) { P.captain = false; toast('You lost the armband'); }
}
// --- shirt number claims ---
function numberHolder(c, n) { return c.squad.find(p => p.num === n); }
function canClaim(c, n) {
  if (n === P.num) return false;
  const h = numberHolder(c, n);
  if ([7, 9, 10].includes(n)) { if (P.rep < 35 || roleIdx(P.status) < 3) return false; if (!h) return true; return pOvr() > h.ovr + 1 && P.rep >= 45; }
  return !h;
}
function claimNumber(c, n) {
  const h = numberHolder(c, n); if (h) h.num = freeNumber(c, [7, 9, 10, n, P.num]);
  P.num = n;
}
