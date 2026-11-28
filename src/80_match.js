// ---------- match flow: pre-match, live ticker, highlights, full time ----------
let M = null;
const HL_XP = { shot1v1: { sho: 2, dri: 1, pac: 1 }, longshot: { sho: 2, com: 1 }, header: { phy: 2, sho: 1 }, freekick: { sho: 1, com: 2 }, penalty: { com: 2, sho: 1 },
  shootout: { com: 2 }, throughball: { pas: 2, com: 1 }, cross: { pas: 2, dri: 1 }, block: { def: 2, phy: 1, pac: 1 } };

function startMatchEvent() {
  const ev = curEv(); const fx = userFixture(ev);
  if (!fx) { simEventAll(ev, null); quietWeek(ev); return; }
  const sel = selection(ev, fx);
  if (sel.role === 'youth') { simEventAll(ev, fx); const [gh, ga] = simUserClubFixture(fx); toast(`First team: ${fx.home.short} ${gh}–${ga} ${fx.away.short}`); openPrematch(youthFixture(fx), { role: 'start' }); return; }
  if (sel.role === 'none') {
    simEventAll(ev, fx); const [gh, ga] = simUserClubFixture(fx);
    toast(`Not in the squad · ${fx.home.short} ${gh}–${ga} ${fx.away.short}`);
    if (roleIdx(P.status) >= 2) post('fan', pick(['Faithful', 'Terrace']) + myClub().short, `Why was ${P.last} left out?? Baffling team selection.`);
    nextIdx(); return;
  }
  simEventAll(ev, fx); openPrematch(fx, sel);
}
function simUserClubFixture(fx) {
  const [gh, ga] = simScore(fx.home.str, fx.away.str, fx.neutral);
  const pen = fx.ko && gh === ga ? chance(0.5 + (fx.home.str - fx.away.str) / 100) : null;
  fx.userG = 0; compResult(fx, gh, ga, pen, false);
  if (fx.cat !== 'friendly' && fx.cat !== 'intl') updateMood(fx.mine === 'h' ? gh : ga, fx.mine === 'h' ? ga : gh);
  return [gh, ga];
}
function compResult(fx, gh, ga, penHome, userPlayed) {
  if (fx.cat === 'league') {
    const lg = G.leagues[fx.lid]; recordLeague(lg, fx.hId, fx.aId, gh, ga);
    creditAI(G.clubs[fx.hId], Math.max(0, gh - (fx.mine === 'h' ? fx.userG || 0 : 0)), ga, true);
    creditAI(G.clubs[fx.aId], Math.max(0, ga - (fx.mine === 'a' ? fx.userG || 0 : 0)), gh, true);
  } else if (fx.cat === 'cup' || fx.cat === 'cont') {
    const comp = compRef(fx.compKind, fx.key); if (!comp.next) playKORound(comp, fx.tie);
    const w = gh > ga ? fx.hId : ga > gh ? fx.aId : penHome ? fx.hId : fx.aId;
    comp.next[fx.tie] = w; if (fx.final && userPlayed) comp.userPlayedFinal = true;
    finishKORound(comp); fx.won = w === P.clubId;
  } else if (fx.cat === 'intl' && fx.qual) {
    const my = fx.mine === 'h' ? gh : ga, op = fx.mine === 'h' ? ga : gh; G.natQual.pl++; G.natQual.pts += my > op ? 3 : my === op ? 1 : 0;
  }
}
function quietWeek(ev) {
  const msg = { intl: 'International break — not called up this time', cont: 'No continental fixture for your club', cup: 'Your club is out of the cup', league: 'Rest week' }[ev.k] || 'Quiet week';
  if (ev.k === 'intl' && pOvr() >= NATIONS[P.nat].s - 10) post('fan', 'Nat' + P.nat + 'Fans', `How is ${P.name} not in the ${NATIONS[P.nat].n} squad? Criminal.`);
  toast(msg); nextIdx();
}
function updateMood(gf, ga) {
  const m = G.mood;
  if (gf > ga) { m.conf += 5; m.eager += 2; m.unity += 1; } else if (gf < ga) { m.conf -= 6; m.focus += 3; m.unity -= 1; m.eager -= 1; } else m.focus += 1;
  for (const k in m) m[k] = clamp(Math.round(m[k]), 10, 95);
}
function pickHL(fx, taken) {
  const w = Object.assign({}, HL_W[P.playPos]);
  if (taken.penalty || (roleIdx(P.status) < 3 && P.attrs.sho < 66 && !fx.u21)) delete w.penalty;
  if (roleIdx(P.status) < 3 && P.attrs.sho < 62 && !fx.u21) delete w.freekick;
  if (fx.testimonial) { delete w.block; w.shot1v1 = (w.shot1v1 || 0) + 2; w.freekick = 1; }
  if (fx.rivalry >= 50 && w.block) w.block *= 1.3;
  const keys = Object.keys(w); const k = wpick(keys, x => w[x]); if (k === 'penalty') taken.penalty = true; return k;
}
// ----- pre-match -----
function openPrematch(fx, sel) {
  const pressDue = !fx.u21 && fx.cat !== 'friendly' && (fx.derby || fx.big || G.season.idx - G.pressIdx >= 8);
  fx.pressDue = pressDue;
  const role = sel.role === 'start' ? 'Starting XI' : sel.debut ? 'On the bench — debut chance late on' : sel.role === 'sub' ? `On the bench — expect minutes around ${sel.start}'` : 'Starting';
  const wx = { clear: fx.night ? 'Clear night · floodlights' : 'Clear skies', rain: 'Rain · puddles on the pitch', snow: 'Snow · orange ball out' }[fx.weather];
  const chips = [`<span class="chip">${esc(wx)}</span>`, `<span class="chip">${fx.cap.toLocaleString()} capacity</span>`];
  if (fx.derby) chips.push('<span class="chip chip-hot">🔥 Rivalry match</span>');
  if (fx.hostile) chips.push('<span class="chip chip-hot">Hostile away crowd</span>');
  if (fx.big) chips.push('<span class="chip chip-sun">Big night</span>');
  if (P.captain && !fx.u21 && fx.cat !== 'intl') chips.push('<span class="chip chip-sun">Ⓒ Captain</span>');
  if (P.adapt < 100 && fx.cat !== 'intl') chips.push(`<span class="chip">Adapting ${Math.round(P.adapt)}%</span>`);
  const fs = formState(); if (fs !== 'normal') chips.push(`<span class="chip ${fs === 'hot' ? 'chip-sun' : ''}">${fs === 'hot' ? '🔥 Hot streak' : '🧊 Goal drought'}</span>`);
  setScreen(`<div class="pm">
    <div class="eyebrow">${esc(fx.label)} · ${esc(fx.sub || '')}</div>
    <div class="pm-teams">${teamBlock(fx.home, fx.mine === 'h')}<div class="pm-vs">VS<small>${fx.neutral ? 'Neutral' : fx.mine === 'h' ? 'Home' : 'Away'}</small></div>${teamBlock(fx.away, fx.mine === 'a')}</div>
    <div class="chips">${chips.join('')}</div>
    <div class="atm"><span>Atmosphere</span><div class="bar"><i style="width:${fx.atm}%"></i></div><b>${fx.atm}</b></div>
    <div class="pm-role"><b>You:</b> ${esc(role)} · ${esc(POS_NAME[P.playPos])} · #${P.num}</div>
    ${pressDue ? `<button class="btn btn-ghost" id="pmPress">🎙 Face the press first</button>` : ''}
    <div class="row2"><button class="btn btn-sun" id="pmPlay">Play match</button><button class="btn" id="pmSim">Quick sim</button></div>
    <p class="fine">Highlights: ${G.settings.hl === 'full' ? '7–10' : '3–5'} per full match. Change this in Settings.</p></div>`);
  $('#pmPlay').onclick = () => { SFX.init(); runMatch(fx, sel, false); };
  $('#pmSim').onclick = () => { SFX.init(); runMatch(fx, sel, true); };
  if (pressDue) $('#pmPress').onclick = () => openPress(fx, () => { $('#pmPress').disabled = true; $('#pmPress').textContent = '🎙 Press conference done'; });
}
function teamBlock(t, mine) { return `<div class="tb ${mine ? 'tb-me' : ''}">${crest(t, 64)}<div class="tb-n">${esc(t.name)}</div><div class="tb-s">STR ${Math.round(t.str)}</div></div>`; }
// ----- live match -----
function runMatch(fx, sel, quick) {
  const on = sel.role === 'sub' ? sel.start : 0;
  let n = G.settings.hl === 'full' ? randi(7, 10) : randi(3, 5);
  n = Math.max(sel.role === 'sub' ? 1 : 2, Math.round(n * (90 - on) / 90)); if (on >= 84) n = 1;
  const off = sel.role === 'start' && !fx.testimonial && chance(0.2) ? randi(72, 86) : 99;
  const mins = []; let guard = 0;
  while (mins.length < n && guard++ < 400) { const m = randi(on + 1, Math.min(89, off - 1)); if (!mins.includes(m)) mins.push(m); }
  mins.sort((a, b) => a - b);
  const taken = {};
  const myS = fx.my.str + (sel.role === 'start' ? (pOvr() - fx.my.str) / 11 : 0);
  const d = myS - fx.opp.str + (fx.neutral ? 0 : fx.mine === 'h' ? 2.5 : -2.5);
  let lf = 1.35 * Math.exp(d / 22) * 0.66, la = 1.12 * Math.exp(-d / 22) * 0.8;
  if (!fx.u21 && fx.cat !== 'intl') { lf *= 1 + (G.mood.conf - 50) / 250 + (G.mood.eager - 50) / 400; la *= 1 - (G.mood.focus - 50) / 250; }
  // your highlights create goals directly, so the simulated team share shrinks by your expected contribution
  const GP = { shot1v1: 0.3, longshot: 0.1, header: 0.2, freekick: 0.08, penalty: 0.75, throughball: 0.22, cross: 0.18, block: 0 };
  const hw = HL_W[P.playPos], wsum = sum(Object.values(hw)), myE = n * sum(Object.keys(hw), k => hw[k] * (GP[k] || 0)) / wsum, blk = n * (hw.block || 0) / wsum;
  lf = Math.max(lf * 0.3, lf - myE * 0.85); la = Math.max(la * 0.4, la - blk * 0.17);
  if (fx.testimonial) { lf = 2.2; la = 1.2; }
  M = { fx, sel, on, off, min: 0, stop: randi(2, 5), hg: 0, ag: 0, hl: mins.map(m => ({ m, type: pickHL(fx, taken) })), lf, la, myG: 0, myA: 0, ratingAdd: 0, results: [],
    shouts: P.captain && !fx.u21 && fx.cat !== 'intl' ? (hasPerk('leader') ? 3 : 2) : 0, shout: null, calm: 0, yellow: 0, red: false, ff: quick, onPitch: false, snaps: [], speed: G.settings.speed, paused: false };
  SFX.crowd(fx.atm / 100, fx.hostile);
  if (quick) { while (M && !M.over) { if (M.paused) break; tick(true); } return; }
  renderTicker(); SFX.whistle(1); schedule();
}
function renderTicker() {
  const fx = M.fx;
  setScreen(`<div class="tk">
    <div class="sb">${crest(fx.home, 40)}<div class="sb-mid"><div class="sb-score" id="tkScore">0 – 0</div><div class="sb-min" id="tkMin">0'</div></div>${crest(fx.away, 40)}</div>
    <div class="sb-names"><span>${esc(fx.home.name)}</span><span>${esc(fx.away.name)}</span></div>
    <div class="eyebrow tc">${esc(fx.label)} · ${esc(fx.sub || '')}${fx.derby ? ' · 🔥 RIVALRY' : ''}</div>
    <div class="tk-list" id="tkList"></div>
    <div class="tk-ctrl"><button class="btn btn-small" id="tkSpeed">Speed ${M.speed}×</button><button class="btn btn-small btn-sun" id="tkShout" ${M.shouts ? '' : 'hidden'}>📣 Shout (${M.shouts})</button><button class="btn btn-small" id="tkFF">Sim to end</button></div>
    <div class="shouts" id="tkShouts" hidden><button class="btn btn-small" data-s="tight">Keep it tight!</button><button class="btn btn-small" data-s="push">Push forward!</button><button class="btn btn-small" data-s="calm">Stay calm</button></div></div>`);
  $('#tkSpeed').onclick = () => { M.speed = M.speed === 1 ? 3 : M.speed === 3 ? 6 : 1; G.settings.speed = M.speed; $('#tkSpeed').textContent = `Speed ${M.speed}×`; };
  $('#tkFF').onclick = () => { M.ff = true; $('#tkFF').disabled = true; };
  $('#tkShout').onclick = () => { if (M.onPitch) $('#tkShouts').hidden = !$('#tkShouts').hidden; else toast('You need to be on the pitch'); };
  document.querySelectorAll('#tkShouts [data-s]').forEach(b => (b.onclick = () => doShout(b.dataset.s)));
  line(`${fx.my.name} ${fx.mine === 'h' ? 'host' : 'visit'} ${fx.opp.name}. ${fx.weather === 'rain' ? 'Rain is hammering down.' : fx.weather === 'snow' ? 'Snow on the pitch — the orange ball is out.' : fx.night ? 'Under the floodlights.' : ''}`, 'ev-info');
  if (M.sel.role === 'start') line(`You start as ${POS_NAME[P.playPos]}, #${P.num}${P.captain && M.shouts ? ', wearing the armband' : ''}.`, 'ev-info');
  else line('You start on the bench.', 'ev-info');
}
function line(t, cls) { if (!M) return; const l = $('#tkList'); if (!l) return; const d = document.createElement('div'); d.className = 'ev ' + (cls || ''); d.innerHTML = t; l.prepend(d); }
function schedule() { if (!M) return; M.timer = setTimeout(() => tick(false), M.ff ? 0 : 240 / M.speed); }
function doShout(k) {
  if (!M.shouts || !M.onPitch) return; M.shouts--;
  const len = hasPerk('leader') ? 22 : 15;
  if (k === 'tight') M.shout = { f: 0.85, a: 0.55, until: M.min + len };
  if (k === 'push') M.shout = { f: 1.45, a: 1.15, until: M.min + len };
  if (k === 'calm') { M.calm = 2; M.shout = { f: 1.05, a: 0.9, until: M.min + len }; }
  SFX.roar(0.4); line(`📣 <b>${M.min}'</b> Captain's shout: ${{ tight: 'Keep it tight!', push: 'Push forward!', calm: 'Stay calm' }[k]}`, 'ev-sun');
  $('#tkShouts').hidden = true; const b = $('#tkShout'); b.textContent = `📣 Shout (${M.shouts})`; if (!M.shouts) b.hidden = true;
}
function scoreUI() { const s = $('#tkScore'); if (s) s.textContent = `${M.hg} – ${M.ag}`; const m = $('#tkMin'); if (m) m.textContent = M.min > 90 ? `90+${M.min - 90}'` : M.min + "'"; }
function teamScorer(t) {
  if (t.club) return shortName(wpick(lineup(t.club), p => SCW[p.pos] * Math.pow(p.ovr / 70, 3)).n);
  return shortName(fullName(COUNTRIES[t.nat] ? t.nat : pick(Object.keys(COUNTRIES))));
}
function goalFor(mine, who, how) {
  const fx = M.fx; const homeScored = (fx.mine === 'h') === mine;
  if (homeScored) M.hg++; else M.ag++;
  const t = mine ? fx.my : fx.opp;
  line(`⚽ <b>${M.min}'</b> GOAL — ${esc(who)} (${esc(t.short)})${how ? ' · ' + how : ''}`, mine ? 'ev-goal' : 'ev-bad');
  if (!M.ff) { if (homeScored) SFX.roar(1); else if (!fx.neutral) { SFX.groan(); SFX.burst(1.4, 900, 0.6, 0.12); } else SFX.roar(0.7); }
  scoreUI();
}
function tick(sync) {
  if (!M || M.paused) return;
  M.min++; const m = M.min, fx = M.fx;
  if (m === 1 && M.sel.role === 'start') M.onPitch = true;
  if (M.sel.role === 'sub' && m === M.on) { M.onPitch = true; line(`🔁 <b>${m}'</b> You come on${M.sel.debut ? ' — senior debut!' : ''}.`, 'ev-sun'); if (!M.ff) SFX.roar(0.35); }
  if (m === M.off && M.onPitch) { M.onPitch = false; line(`🔁 <b>${m}'</b> You make way to applause.`, 'ev-info'); }
  const sh = M.shout && m <= M.shout.until ? M.shout : null;
  if (chance(M.lf / 90 * (sh ? sh.f : 1))) { const who = teamScorer(fx.my); goalFor(true, who); if (M.onPitch && chance(0.12) && ['W', 'CAM', 'CM', 'ST'].includes(P.playPos)) { M.myA++; M.ratingAdd += 0.35; line('🅰 Your pass started it.', 'ev-sun'); } }
  else if (chance(M.la / 90 * (sh ? sh.a : 1))) goalFor(false, teamScorer(fx.opp));
  else if (!M.ff && chance(0.07)) flavour();
  if (m === 45) { line('⏸ Half-time.', 'ev-info'); if (!M.ff) SFX.whistle(2); }
  scoreUI();
  const h = M.hl.find(x => x.m === m && !x.done);
  if (h && M.onPitch && !M.red) {
    h.done = true; M.paused = true;
    line(`⚡ <b>${m}'</b> ${esc(HL_NAME[h.type])}`, 'ev-hl');
    if (M.ff) { applyHL(h, { out: autoResolve(h.type) }); M.paused = false; }
    else { setTimeout(() => openHighlight(h.type, M, res => { applyHL(h, res); M.paused = false; scoreUI(); if (m >= 90 + M.stop) endMatch(); else schedule(); }), 600); return; }
  }
  if (m >= 90 + M.stop) { endMatch(); return; }
  if (!sync) schedule();
}
function flavour() {
  const fx = M.fx, t = chance(0.5) ? fx.my : fx.opp, opp = t === fx.my ? fx.opp : fx.my;
  const card = chance(fx.derby ? 0.4 : 0.15);
  const opts = card ? [`🟨 <b>${M.min}'</b> Booking — ${esc(teamScorer(t))} (${esc(t.short)})${fx.derby ? ', tempers flaring' : ''}`]
    : [`<b>${M.min}'</b> Corner to ${esc(t.short)}.`, `<b>${M.min}'</b> ${esc(teamScorer(t))} fires wide for ${esc(t.short)}.`, `<b>${M.min}'</b> Big save at the ${esc(opp.short)} end!`,
      `<b>${M.min}'</b> ${esc(t.short)} keeping the ball nicely.`,
      fx.weather === 'rain' ? `<b>${M.min}'</b> The ball holds up in a puddle — chaos in the box.` : fx.weather === 'snow' ? `<b>${M.min}'</b> Players slipping all over in the snow.` : `<b>${M.min}'</b> The ${esc(fx.home.short)} crowd is rocking.`,
      fx.hostile ? `<b>${M.min}'</b> Boos every time you touch the ball.` : `<b>${M.min}'</b> Chants of your name from the stands.`];
  line(pick(opts), card ? 'ev-card' : '');
}
function applyHL(h, res) {
  const o = res.out, info = OUT[o] || OUT.miss; M.ratingAdd += info.r; M.results.push({ m: h.m, type: h.type, out: o });
  if (M.calm > 0) M.calm--;
  const fx = M.fx;
  if (o === 'goal') { M.myG++; goalFor(true, P.first[0] + '. ' + P.last, { shot1v1: 'one-on-one finish', longshot: 'from distance!', header: 'header', freekick: 'free-kick!', penalty: 'penalty' }[h.type] || ''); if (res.snap) M.snaps.push({ img: res.snap, m: h.m }); }
  else if (o === 'assist') { M.myA++; const p = partner('strike'); goalFor(true, p ? shortName(p.n) : 'Teammate', 'assist: you'); if (res.snap) M.snaps.push({ img: res.snap, m: h.m, a: true }); }
  else if (o === 'conceded') goalFor(false, teamScorer(fx.opp), 'you were beaten');
  else if (o === 'pen') { line(`<b>${h.m}'</b> Penalty conceded…`, 'ev-bad'); if (chance(0.75)) goalFor(false, teamScorer(fx.opp), 'penalty'); else line('…saved! Huge let-off.', 'ev-sun'); cardRoll(0.6); }
  else if (o === 'foul') { line(`<b>${h.m}'</b> Free-kick given against you.`, 'ev-card'); cardRoll(0.4); if (chance(0.12)) goalFor(false, teamScorer(fx.opp), 'free-kick'); }
  else line(`<b>${h.m}'</b> ${info.t.charAt(0) + info.t.slice(1).toLowerCase()}`, info.r > 0 ? 'ev-sun' : '');
  if (fx.derby && (o === 'tackled' || o === 'outjumped') && chance(0.35)) line(`🟨 <b>${h.m}'</b> Opponent booked for a cynical challenge.`, 'ev-card');
}
function cardRoll(p) {
  if (!chance(p)) return; M.yellow++;
  if (M.yellow >= 2) { M.red = true; M.onPitch = false; M.redMin = M.min; M.ratingAdd -= 1.2; line(`🟥 <b>${M.min}'</b> Second yellow — you're sent off!`, 'ev-bad'); }
  else line(`🟨 <b>${M.min}'</b> You're booked.`, 'ev-card');
}
function endMatch() {
  if (!M || M.over) return; const fx = M.fx;
  if (fx.ko && M.hg === M.ag && !M.pens) {
    line('Full-time level. Penalties!', 'ev-info');
    const finish = userOut => { M.pens = shootoutSim(userOut); line(`Shoot-out: ${M.pens.h}–${M.pens.a}`, 'ev-sun'); M.paused = false; endMatch(); };
    if (M.onPitch && !M.ff) { M.paused = true; setTimeout(() => openHighlight('shootout', M, res => finish(res.out === 'goal')), 500); }
    else finish(M.onPitch ? autoResolve('shootout') === 'goal' : null);
    return;
  }
  M.over = true; clearTimeout(M.timer); SFX.whistle(3); setTimeout(() => SFX.hush(), 2600);
  const sum_ = finishUserMatch();
  if (M.ff && !$('#tkList')) { /* quick sim straight to report */ }
  postMatch(sum_);
}
function shootoutSim(userScored) {
  const fx = M.fx; let my = 0, op = 0, i = 0; const ui = randi(0, 4);
  for (; i < 5; i++) { my += (i === ui && userScored !== null ? userScored : chance(0.76)) ? 1 : 0; op += chance(0.76) ? 1 : 0; }
  while (my === op) { my += chance(0.72) ? 1 : 0; op += chance(0.72) ? 1 : 0; }
  return fx.mine === 'h' ? { h: my, a: op, my, op } : { h: op, a: my, my, op };
}
function finishUserMatch() {
  const fx = M.fx, mine = fx.mine, gf = mine === 'h' ? M.hg : M.ag, ga = mine === 'h' ? M.ag : M.hg, cat = fx.cat;
  const endMin = Math.min(90, M.redMin || M.off || 90), mins = M.sel.role === 'start' ? endMin : Math.max(1, endMin - M.on);
  const defPos = ['CB', 'FB', 'WB', 'CDM'].includes(P.playPos);
  let r = 6.0 + M.ratingAdd + (gf > ga ? 0.3 : gf < ga ? -0.3 : 0) + (defPos && ga === 0 && mins >= 60 ? 0.5 : 0);
  r = clamp(Math.round(r * 10) / 10, 3, 10);
  const motm = r >= 7.8 && (gf >= ga || r >= 8.8) && (r >= 8.3 || chance(0.55));
  const cs = ga === 0 && mins >= 60 && (defPos || P.playPos === 'CM');
  const penMyWin = M.pens ? M.pens.my > M.pens.op : null;
  const won = gf > ga || (gf === ga && penMyWin);
  fx.userG = M.myG;
  if (cat !== 'youth') compResult(fx, M.hg, M.ag, M.pens ? M.pens.h > M.pens.a : null, true);
  addStat(cat, { started: M.sel.role === 'start', mins, g: M.myG, a: M.myA, cs, rating: r, motm });
  if (cat === 'youth') { P.youthForm.push(r); if (P.youthForm.length > 8) P.youthForm.shift(); }
  else if (cat !== 'friendly') { P.form.push({ r, g: M.myG }); if (P.form.length > 8) P.form.shift(); }
  const notes = [];
  if (['league', 'cup', 'cont'].includes(cat)) {
    const ct = clubTot(P.clubId); ct.ap++; ct.g += M.myG; ct.a += M.myA; if (cs) ct.cs++;
    notes.push(...checkClubRecords());
    if (cat === 'league') { const lt = lgTot(fx.lid); lt.ap++; lt.g += M.myG; lt.a += M.myA; notes.push(...checkLeagueRecords(fx.lid)); }
    milestoneCheck(notes);
  }
  if (cat === 'intl') {
    if (fx.u21) { P.intl.u21++; P.intl.u21g += M.myG; }
    else { P.intl.caps++; P.intl.g += M.myG; P.intl.a += M.myA; if (!P.intl.debutY) { P.intl.debutY = G.year; notes.push(`First senior cap for ${NATIONS[P.nat].n}!`); post('news', 'PitchsideNews', `${P.name} wins a first senior cap for ${NATIONS[P.nat].n}. 🧢`); } }
  }
  if (!P.debut && ['league', 'cup', 'cont'].includes(cat)) { P.debut = true; notes.push('Senior debut!'); post('club', myClub().short + 'Official', `Congratulations to academy graduate ${P.name} on a senior debut! 🎉`); }
  if (P.adapt < 100 && cat !== 'intl') P.adapt = Math.min(100, P.adapt + (cat === 'youth' ? 4 : 7));
  if (['league', 'cup', 'cont', 'friendly'].includes(cat) && !fx.testimonial) lineup(myClub()).forEach(p => (P.chem[p.id] = (P.chem[p.id] || 0) + 0.035));
  if (!['intl', 'youth', 'friendly'].includes(cat)) updateMood(gf, ga);
  const lvl = { youth: 0.25, friendly: 0.2, league: myClub().tier === 1 ? 1 : 0.6, cup: 0.8, cont: 1.3, intl: fx.u21 ? 0.5 : 1.3 }[cat] || 1;
  P.rep = clamp(P.rep + clamp((r - 6.6) * 0.3 + M.myG * 0.35 + M.myA * 0.2, -0.6, 2.5) * lvl, 0, 100);
  let bonus = 0;
  if (P.sponsor && cat !== 'friendly' && cat !== 'youth') { bonus = M.myG * P.sponsor.goal + M.myA * P.sponsor.assist; P.money += bonus; P.earnings += bonus; }
  const xp = applyXP(r, M.results, M.myG, M.myA);
  if (fx.ko && fx.opp.id && !fx.u21) bumpRival(fx.opp.id, won ? 5 : 9, 'Knockout heartbreak lingers.');
  if (fx.derby && won && fx.opp.id) bumpRival(fx.opp.id, 3);
  let trophy = null;
  if (fx.final && won && (cat === 'cup' || cat === 'cont')) { const comp = compRef(fx.compKind, fx.key); addTrophy({ t: cat, n: comp.name }); trophy = comp.name; }
  if (fx.tourn) { const T = G.tourn; T.rs.push(r); T.myG += M.myG; T.myA += M.myA; tournAfterMatch(T, gf, ga, penMyWin); }
  matchPosts(r, gf, ga, won);
  return { r, gf, ga, mins, motm, cs, won, bonus, xp, notes, trophy, pens: M.pens };
}
function applyXP(r, results, g, a) {
  const log = {}, norm = 8 / Math.max(6, results.length);
  if (P.mode === 'natural') {
    results.forEach(x => { const t = HL_XP[x.type] || {}; const good = (OUT[x.out] || OUT.miss).r > 0 ? 1.4 : 0.8; for (const k in t) addXP(k, t[k] * good * 0.26 * Math.min(norm, 1.6), log); });
    const keys = Object.keys(POS_W[P.playPos]), bonus = Math.max(0, (r - 6) * 2.2);
    keys.forEach(k => addXP(k, (bonus / keys.length) * 1.6, log));
  } else addSP(Math.max(0, r - 5.8) * 0.55 + g * 0.4 + a * 0.3 + results.length * 0.04);
  return log;
}
function checkClubRecords() {
  const c = myClub(), t = clubTot(c.id), out = [];
  [['goals', 'g', 'all-time top scorer'], ['apps', 'ap', 'appearance record'], ['assists', 'a', 'assist record'], ['cs', 'cs', 'clean-sheet record']].forEach(([k, f, lbl]) => {
    const rec = c.rec[k];
    if (rec.me) rec.v = t[f];
    else if (t[f] > rec.v && t[f] > 0) { const old = rec.n; c.rec[k] = { n: P.name, v: t[f], me: true }; out.push(`New ${c.name} ${lbl}! (passing ${old})`); post('club', c.short + 'Official', `📈 HISTORY. ${P.name} breaks ${old}'s club ${lbl}.`); }
  });
  return out;
}
function checkLeagueRecords(lid) {
  const lg = G.leagues[lid], t = lgTot(lid), out = [];
  [['goals', 'g', 'all-time scoring record'], ['apps', 'ap', 'appearance record']].forEach(([k, f, lbl]) => {
    const rec = lg.rec[k];
    if (rec.me) rec.v = t[f];
    else if (t[f] > rec.v) { const old = rec.n; lg.rec[k] = { n: P.name, v: t[f], me: true }; out.push(`New ${lg.name} ${lbl}! (passing ${old})`); post('news', 'StatsCentral', `📊 ${P.name} now holds the ${lg.name} ${lbl}.`); }
  });
  return out;
}
function milestoneCheck(notes) {
  const t = careerTotals(['league', 'cup', 'cont', 'intl']);
  [[1, 'First senior goal!'], [50, '50 career goals'], [100, '100 career goals!'], [200, '200 career goals!!'], [300, '300 career goals — all-time great']].forEach(([n, txt]) => {
    if (t.g >= n && !P.milestones['g' + n]) { P.milestones['g' + n] = true; notes.push(txt); post('news', 'StatsCentral', `🎯 ${P.name}: ${txt.toLowerCase()}.`); }
  });
  [[100, '100 senior appearances'], [300, '300 senior appearances'], [500, '500 senior appearances!']].forEach(([n, txt]) => {
    if (t.ap >= n && !P.milestones['a' + n]) { P.milestones['a' + n] = true; notes.push(txt); }
  });
}
function matchPosts(r, gf, ga, won) {
  const fx = M.fx, c = fx.my, fan = () => pick(['Terrace', 'Ultras', 'Faithful', 'Since88', 'Yellow', 'North']) + (c.short || '');
  if (fx.u21) { if (r >= 8) post('fan', 'AcademyWatch', `${P.name} dominated the U21s again. Give them a first-team chance. 👀`); return; }
  if (M.snaps.length) { const s = M.snaps[0]; post('hl', c.short ? c.short + 'Official' : 'PitchsideNews', `${s.a ? '🅰 Assist' : '⚽ Goal'} — ${s.m}' vs ${fx.opp.name}${fx.weather === 'snow' ? ' in the snow' : fx.weather === 'rain' ? ' in the rain' : ''}.`, s.img); }
  if (r >= 8.2) post('fan', fan(), pick([`${P.last} is UNREAL. ${M.myG ? M.myG + ' goal' + (M.myG > 1 ? 's' : '') + ', ' : ''}${r} rating. Pay them whatever they want.`, `Someone tell the national team about ${P.last}. 🔥`, `That's a ${P.last} masterclass.`]));
  else if (r <= 5.6) post('fan', fan(), pick([`${P.last} looked lost out there.`, `Bench ${P.last}. Not good enough today.`, `Rough one for ${P.last}. Bounce back.`]));
  if (fx.derby && won) post('fan', fan(), `${fx.opp.short} — YOU'RE NOT SINGING ANYMORE 🎶 Derby day is ours.`);
  if (fx.derby && !won && gf < ga) post('fan', 'Ultras' + (fx.opp.short || ''), `Enjoy the bus home, ${c.short}. 😂`);
  if (chance(0.15) && P.rep > 30) rumourPost();
}
function rumourPost() {
  const big = pick(Object.values(G.clubs).filter(x => x.str > myClub().str && x.id !== P.clubId));
  if (!big) return;
  post('rumor', pick(['TransferInsider', 'WindowWire', 'GoalLineGossip']), pick([`🚨 ${big.name} scouts watched ${P.name} again this weekend.`, `${big.name} are preparing an approach for ${P.name}. Talks expected in the next window.`, `Hearing ${P.name}'s camp would welcome a move to ${COUNTRIES[big.cc].name}. 👀`]));
}
// ----- full time -----
function postMatch(s) {
  const fx = M.fx, fs = formState();
  const xpTxt = P.mode === 'natural' ? Object.entries(s.xp).map(([k, v]) => `${ATTR_NAME[k]} +${v}`).join(' · ') || 'Progress building' : `Skill points: ${P.sp} to spend`;
  const moments = M.results.map(x => `<li><b>${x.m}'</b> ${esc(HL_NAME[x.type])} <span style="color:${(OUT[x.out] || OUT.miss).c}">${esc((OUT[x.out] || OUT.miss).t)}</span></li>`).join('') || '<li>No key moments came your way.</li>';
  setScreen(`<div class="ft">
    <div class="eyebrow tc">Full time · ${esc(fx.label)}</div>
    <div class="sb">${crest(fx.home, 44)}<div class="sb-mid"><div class="sb-score">${M.hg} – ${M.ag}</div>${s.pens ? `<div class="sb-min">pens ${s.pens.h}–${s.pens.a}</div>` : ''}</div>${crest(fx.away, 44)}</div>
    <div class="sb-names"><span>${esc(fx.home.name)}</span><span>${esc(fx.away.name)}</span></div>
    <div class="ft-rate"><div class="ft-big ${s.r >= 7.5 ? 'good' : s.r < 6 ? 'bad' : ''}">${fmt1(s.r)}</div><div><b>Match rating</b><br>${s.mins}' · ⚽ ${M.myG} · 🅰 ${M.myA}${s.cs ? ' · clean sheet' : ''}${s.motm ? '<br><span class="chip chip-sun">Player of the Match</span>' : ''}</div></div>
    ${s.trophy ? `<div class="ft-trophy">🏆 ${esc(s.trophy)} winners!${P.captain ? ' As captain, you lift it first.' : ''}</div>` : ''}
    ${s.notes.map(n => `<div class="ft-note">★ ${esc(n)}</div>`).join('')}
    <h3 class="h3">Your moments</h3><ul class="moments">${moments}</ul>
    <div class="ft-meta"><div><span>Development</span><b>${esc(xpTxt)}</b></div><div><span>Form</span><b>${fs === 'hot' ? '🔥 Hot streak' : fs === 'cold' ? '🧊 Drought' : 'Steady'}</b></div>${s.bonus ? `<div><span>Boot bonus</span><b>${money(s.bonus)}</b></div>` : ''}</div>
    <button class="btn btn-sun" id="ftGo">Continue</button></div>`);
  if (s.trophy) { celebrate(s.trophy); }
  $('#ftGo').onclick = () => { const wasT = fx.tourn, wasTest = fx.testimonial; M = null; if (wasTest) { careerOver(); return; } if (wasT) { renderHub(); return; } nextIdx(); };
}
