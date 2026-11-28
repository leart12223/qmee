// ---------- UI: graphics, hub, panels, modals ----------
let SVGN = 0, QUEUE = [];
function setScreen(html) { const a = $('#app'); a.innerHTML = html; window.scrollTo(0, 0); }
function toast(msg) { const box = $('#toasts'); while (box.children.length >= 3) box.firstChild.remove(); const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; $('#toasts').appendChild(t); setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3100); }
function post(k, h, t, img) {
  if (!G) return; G.feed.unshift({ k, h, t, img: img || null, y: G.year, i: G.season.idx });
  if (G.feed.length > 70) G.feed.length = 70;
  let n = 0; G.feed.forEach(p => { if (p.img && ++n > 8) p.img = null; });
}
// --- svg art ---
function patternSVG(pat, s, clip) {
  const g = (inner) => `<g clip-path="url(#${clip})" fill="${s}">${inner}</g>`;
  switch (pat) {
    case 'stripes': return g([0, 1, 2, 3, 4, 5].map(i => `<rect x="${14 + i * 14}" y="0" width="7" height="120"/>`).join(''));
    case 'pinstripes': return g([...Array(16)].map((_, i) => `<rect x="${6 + i * 6}" y="0" width="1.4" height="120" opacity=".8"/>`).join(''));
    case 'hoops': return g([0, 1, 2, 3, 4, 5].map(i => `<rect x="0" y="${16 + i * 15}" width="100" height="7.5"/>`).join(''));
    case 'sash': return g('<polygon points="18,6 36,6 86,110 66,110"/>');
    case 'halves': return g('<rect x="50" y="0" width="50" height="120"/>');
    case 'quarters': return g('<rect x="50" y="0" width="50" height="52"/><rect x="0" y="52" width="50" height="68"/>');
    case 'chevron': return `<g clip-path="url(#${clip})"><polyline points="16,36 50,58 84,36" fill="none" stroke="${s}" stroke-width="9"/></g>`;
    default: return '';
  }
}
function kitSVG(kit, o = {}) {
  const id = 'k' + (SVGN++), w = o.w || 80, p = kit.p, s = kit.s;
  const path = 'M30 10 L40 5 Q50 12 60 5 L70 10 L93 25 L84 42 L74 36 L74 94 L26 94 L26 36 L16 42 L7 25 Z';
  const numCol = Math.abs(lum(p) - lum(s)) > 0.35 ? s : inkOn(p);
  const outl = lum(numCol) > 0.5 ? 'rgba(10,12,24,.85)' : 'rgba(255,255,255,.85)';
  const collar = kit.cl === 'v' ? `<polyline points="40,5 50,19 60,5" fill="none" stroke="${s}" stroke-width="3"/>` : kit.cl === 'polo' ? `<path d="M40 5 L50 14 L60 5 L57 2 L43 2 Z" fill="${s}"/>` : `<path d="M40 5 Q50 15 60 5" fill="none" stroke="${s}" stroke-width="3"/>`;
  const txt = o.back
    ? `<text x="50" y="33" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="9" fill="${numCol}" stroke="${outl}" stroke-width="1.6" paint-order="stroke" letter-spacing=".5">${esc((o.name || '').toUpperCase().slice(0, 14))}</text><text x="50" y="76" text-anchor="middle" font-family="Bungee, Impact, sans-serif" font-size="34" fill="${numCol}" stroke="${outl}" stroke-width="2.2" paint-order="stroke">${esc(o.num != null ? o.num : '')}</text>`
    : `<text x="50" y="56" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="7.5" fill="${numCol}">${esc((kit.sp || '').toUpperCase())}</text>${o.num != null ? `<text x="66" y="30" text-anchor="middle" font-family="Bungee, sans-serif" font-size="8" fill="${numCol}">${esc(o.num)}</text>` : ''}`;
  return `<svg class="kit" viewBox="0 0 100 100" width="${w}" height="${w}" role="img" aria-label="Kit"><defs><clipPath id="${id}"><path d="${path}"/></clipPath></defs><path d="${path}" fill="${p}"/>${patternSVG(kit.pat, s, id)}${o.back ? '' : collar}<path d="${path}" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="1.6"/>${txt}</svg>`;
}
function crest(t, size = 48) {
  const id = 'c' + (SVGN++), kit = t.kit || { pat: 'plain', p: t.col[0], s: t.col[1] }, p = t.col[0], s = t.col[1];
  const path = 'M50 4 L92 16 L92 58 Q92 96 50 116 Q8 96 8 58 L8 16 Z';
  const pat = kit.pat === 'plain' || kit.pat === 'pinstripes' ? 'chevron' : kit.pat;
  return `<svg class="crest" viewBox="0 0 100 120" width="${size}" height="${size * 1.2}" role="img" aria-label="${esc(t.name)} crest"><defs><clipPath id="${id}"><path d="${path}"/></clipPath></defs><path d="${path}" fill="${p}"/>${patternSVG(pat, s, id)}<path d="${path}" fill="none" stroke="${s}" stroke-width="6"/><rect x="14" y="46" width="72" height="26" rx="4" fill="rgba(0,0,0,.55)"/><text x="50" y="66" text-anchor="middle" font-family="Bungee, Impact, sans-serif" font-size="19" fill="#fff">${esc((t.short || '').slice(0, 3))}</text></svg>`;
}
function bootSVG(b, w = 120) {
  const sock = b.style === 'Sock Collar' ? `<path d="M30 18 L52 14 L56 34 L30 36 Z" fill="${b.accent}"/>` : '';
  const stripe = b.style === 'Speed Knit' ? `<path d="M40 44 L86 34" stroke="${b.accent}" stroke-width="4"/><path d="M44 52 L94 42" stroke="${b.accent}" stroke-width="2"/>` : b.style === 'Control Grip' ? [0, 1, 2, 3, 4].map(i => `<circle cx="${50 + i * 9}" cy="${42 - i * 1.4}" r="2" fill="${b.accent}"/>`).join('') : `<path d="M46 40 Q62 30 78 36" stroke="${b.accent}" stroke-width="3" fill="none"/>`;
  return `<svg viewBox="0 0 120 70" width="${w}" height="${w * 0.58}" role="img" aria-label="Boot preview"><path d="M28 34 L56 32 Q80 26 104 40 Q114 46 108 54 L30 56 Q22 46 28 34 Z" fill="${b.color}" stroke="rgba(0,0,0,.6)" stroke-width="2"/>${sock}${stripe}<rect x="34" y="56" width="70" height="4" rx="2" fill="#2b2b2b"/>${[0, 1, 2, 3, 4].map(i => `<rect x="${40 + i * 14}" y="60" width="5" height="5" rx="1" fill="#555"/>`).join('')}</svg>`;
}
const TROPHY_COL = { gold: '#ffcf3f', silver: '#d8dce8', bronze: '#d9965b' };
function trophySVG(t, w = 56) {
  const G_ = TROPHY_COL.gold, S_ = TROPHY_COL.silver, base = `<rect x="20" y="54" width="24" height="6" rx="1" fill="#5b3a1e"/>`;
  const shapes = {
    league: `<path d="M18 10 H46 V22 Q46 38 32 40 Q18 38 18 22 Z" fill="${G_}"/><path d="M18 14 Q8 14 10 24 Q12 30 19 30" fill="none" stroke="${G_}" stroke-width="3"/><path d="M46 14 Q56 14 54 24 Q52 30 45 30" fill="none" stroke="${G_}" stroke-width="3"/><rect x="29" y="40" width="6" height="8" fill="${G_}"/><rect x="22" y="48" width="20" height="6" fill="${G_}"/>${base}`,
    div2: `<circle cx="32" cy="30" r="20" fill="${S_}"/><circle cx="32" cy="30" r="14" fill="none" stroke="#8a90a6" stroke-width="2"/><text x="32" y="35" text-anchor="middle" font-family="Bungee" font-size="12" fill="#5d6378">2</text>${base}`,
    promo: `<path d="M32 6 L54 18 V34 Q54 50 32 56 Q10 50 10 34 V18 Z" fill="${S_}"/><path d="M32 16 L44 30 H36 V44 H28 V30 H20 Z" fill="#29b866"/>`,
    cup: `<path d="M22 8 H42 L40 30 Q38 40 32 42 Q26 40 24 30 Z" fill="${S_}"/><path d="M22 12 Q12 16 18 28" fill="none" stroke="${S_}" stroke-width="3"/><path d="M42 12 Q52 16 46 28" fill="none" stroke="${S_}" stroke-width="3"/><rect x="29" y="42" width="6" height="7" fill="${S_}"/><rect x="23" y="49" width="18" height="5" fill="${S_}"/>${base}`,
    cont: `<path d="M22 8 H42 V26 Q42 38 32 40 Q22 38 22 26 Z" fill="${S_}"/><path d="M22 10 Q2 6 6 26 Q10 38 24 32" fill="none" stroke="${S_}" stroke-width="4"/><path d="M42 10 Q62 6 58 26 Q54 38 40 32" fill="none" stroke="${S_}" stroke-width="4"/><rect x="29" y="40" width="6" height="8" fill="${S_}"/><rect x="22" y="48" width="20" height="6" fill="${S_}"/>${base}`,
    wc: `<circle cx="32" cy="18" r="11" fill="${G_}"/><path d="M25 26 Q20 36 26 44 L38 44 Q44 36 39 26" fill="${G_}"/><path d="M24 14 Q32 20 40 14 M22 20 H42" stroke="#b38b1d" stroke-width="1.5" fill="none"/><rect x="24" y="44" width="16" height="4" fill="#0a7d3b"/><rect x="22" y="48" width="20" height="6" fill="${G_}"/>${base}`,
    cc: `<path d="M20 12 H44 L42 30 Q40 40 32 42 Q24 40 22 30 Z" fill="${G_}"/><polygon points="32,15 34.5,21 41,21 36,25 38,31 32,27.5 26,31 28,25 23,21 29.5,21" fill="#fff6d0"/><rect x="29" y="42" width="6" height="6" fill="${G_}"/><rect x="22" y="48" width="20" height="6" fill="${G_}"/>${base}`,
    ball: `<circle cx="32" cy="28" r="20" fill="${G_}"/><polygon points="32,20 39,25 36,33 28,33 25,25" fill="#b38b1d"/><path d="M32 20 V9 M39 25 L50 21 M36 33 L42 44 M28 33 L22 44 M25 25 L14 21" stroke="#b38b1d" stroke-width="1.6"/>${base}`,
    boot: `<path d="M14 24 L32 22 Q44 18 54 30 Q58 36 54 40 L16 42 Q10 34 14 24 Z" fill="${G_}"/><path d="M14 24 L16 8 L30 8 L32 22" fill="${G_}"/><rect x="16" y="42" width="38" height="3" fill="#b38b1d"/>${base}`,
    tboot: `<path d="M14 24 L32 22 Q44 18 54 30 Q58 36 54 40 L16 42 Q10 34 14 24 Z" fill="${S_}"/><path d="M14 24 L16 8 L30 8 L32 22" fill="${S_}"/>${base}`,
    tots: `<polygon points="32,6 38,22 55,22 41,32 46,49 32,39 18,49 23,32 9,22 26,22" fill="${G_}"/><text x="32" y="31" text-anchor="middle" font-family="Bungee" font-size="8" fill="#6b4f05">XI</text>`,
    tott: `<polygon points="32,6 38,22 55,22 41,32 46,49 32,39 18,49 23,32 9,22 26,22" fill="${S_}"/><text x="32" y="31" text-anchor="middle" font-family="Bungee" font-size="8" fill="#4a4f60">XI</text>`,
    pots: `<path d="M24 4 L32 20 L40 4 Z" fill="#ff5b3a"/><circle cx="32" cy="34" r="15" fill="${G_}"/><text x="32" y="39" text-anchor="middle" font-family="Bungee" font-size="11" fill="#6b4f05">★</text>`,
    ypy: `<path d="M24 4 L32 20 L40 4 Z" fill="#3fc1ff"/><circle cx="32" cy="34" r="15" fill="${S_}"/><text x="32" y="39" text-anchor="middle" font-family="Bungee" font-size="12" fill="#4a4f60">Y</text>`,
  };
  return `<svg viewBox="0 0 64 64" width="${w}" height="${w}" role="img" aria-label="Trophy">${shapes[t] || shapes.cup}</svg>`;
}
function bar(v, max = 100, cls = '') { return `<div class="bar ${cls}"><i style="width:${clamp((v / max) * 100, 0, 100)}%"></i></div>`; }
function attrCls(v) { return v >= 80 ? 'b-sun' : v >= 70 ? 'b-grass' : v >= 60 ? 'b-sky' : 'b-mute'; }
// --- modals & sheets ---
function openSheet(title, html, mount) {
  const s = $('#sheet'); s.hidden = false;
  s.innerHTML = `<div class="sheet-in"><div class="sheet-h"><button class="btn btn-small" id="shBack">‹ Back</button><h2>${esc(title)}</h2></div><div class="sheet-b">${html}</div></div>`;
  $('#shBack').onclick = closeSheet; s.scrollTop = 0; if (mount) mount(s);
}
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; if (!M && !S) renderHub(); }
function modal(html, btns, cls) {
  const m = $('#modal'); m.hidden = false;
  m.innerHTML = `<div class="modal-in ${cls || ''}">${html}<div class="modal-b">${btns.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.t)}</button>`).join('')}</div></div>`;
  m.querySelectorAll('[data-i]').forEach(el => (el.onclick = () => { const b = btns[+el.dataset.i]; if (!b.keep) { m.hidden = true; m.innerHTML = ''; } if (b.f) b.f(); if (!b.keep) setTimeout(flushQueue, 50); }));
}
function announce(o) { QUEUE.push(o); flushQueue(); }
function flushQueue() {
  if (!QUEUE.length || M || S || !$('#modal').hidden) return;
  const o = QUEUE.shift(), c = G.clubs[o.club], col = c.col;
  SFX.roar(0.5);
  modal(`<div class="sign" style="--sp:${col[0]};--ss:${col[1]};--si:${inkOn(col[0])}">
    <div class="sign-top"><span>OFFICIAL</span><span>${esc(c.short)} · ${seasonLabel(G.year)}</span></div>
    <div class="sign-art">${crest(teamOfClub(c.id), 52)}${kitSVG(c.kit, { back: true, name: P.last, num: P.num, w: 150 })}</div>
    <div class="sign-title">${esc(o.title)}</div><div class="sign-name">${esc(P.name)}</div>
    <div class="sign-meta"><span>#${P.num}</span><span>${esc(o.sub || '')}</span>${o.years ? `<span>${typeof o.years === 'number' ? 'Contract: ' + o.years + (o.years === 1 ? ' year' : ' years') : esc(o.years)}</span>` : ''}${o.fee ? `<span>Fee ${money(o.fee)}</span>` : ''}</div>
    <div class="sign-foot">${esc(c.name)} · ${esc(c.stad.name)}</div></div>`, [{ t: 'Continue', cls: 'btn-sun' }], 'modal-sign');
}
function celebrate(name) { SFX.roar(1.4); const c = document.createElement('div'); c.className = 'confetti'; for (let i = 0; i < 60; i++) { const s = document.createElement('i'); s.style.left = rand(0, 100) + '%'; s.style.background = pick(['#ffd23f', '#ff5b3a', '#3fc1ff', '#29b866', '#fff']); s.style.animationDelay = rand(0, 0.8) + 's'; s.style.animationDuration = rand(1.6, 2.8) + 's'; c.appendChild(s); } document.body.appendChild(c); setTimeout(() => c.remove(), 3800); }
// --- hub ---
function nextIdx() { weekTick(); G.season.idx++; save(); renderHub(); }
function weekTick() {
  P.money += Math.round(P.contract.wage * 1.3); P.earnings += Math.round(P.contract.wage * 1.3);
  if (P.train.retrain) { P.train.prog += 8 + (P.age <= 24 ? 2 : 0); if (P.train.prog >= 100) { P.pos2.push(P.train.retrain); toast(`Retraining done: ${POS_NAME[P.train.retrain]} unlocked`); post('news', 'TacticsBoard', `${P.name} has been retrained as a ${POS_NAME[P.train.retrain]}. New options for the manager.`); P.train.retrain = null; P.train.prog = 0; } }
  else if (P.mode === 'natural' && P.train.focus) addXP(P.train.focus, 1.6);
  if (P.adapt < 100) P.adapt = Math.min(100, P.adapt + 1.5);
  for (const k in G.mood) G.mood[k] = Math.round(G.mood[k] + (55 - G.mood[k]) * 0.06);
  checkPerks().forEach(n => toast('New trait unlocked: ' + n));
  titleRaceCheck();
  const ev = curEv(); if (ev && ['league', 'cup', 'cont'].includes(ev.k) && G.season.idx % 3 === 0) evalStatus();
  if (chance(0.06)) rumourPost();
}
function nextPreview(ev) {
  const c = myClub();
  switch (ev.k) {
    case 'summer': return { t: 'Summer break', s: 'Kit launch, stadium news and squad updates' };
    case 'window': return { t: ev.w === 'jan' ? 'January transfer window' : 'Summer transfer window', s: 'Offers, loans, contracts and boot deals' };
    case 'tourn': { const T = G.tourn; return { t: (T ? T.name : G.year % 4 === 2 ? 'World Cup' : INTL_CHAMPS[NATIONS[P.nat].r]) + ' ' + G.year, s: T && T.called && !T.done ? T.stages[T.stage] : 'International tournament summer' }; }
    case 'end': return { t: 'Season finale', s: 'Final table, awards and your development' };
    case 'pre': return { t: 'Pre-season friendly', s: ev.n === 0 ? 'Summer tour' : 'Pre-season cup' };
    case 'league': {
      const lg = myLeague(), pr = lg.fx[ev.r].find(p => p.includes(c.id)); if (!pr) return { t: 'League round', s: lg.name };
      const opp = G.clubs[pr[0] === c.id ? pr[1] : pr[0]];
      return { t: `${pr[0] === c.id ? 'vs' : 'at'} ${opp.name}`, s: `${lg.name} · Matchday ${ev.r + 1}${P.status === 'Academy' ? ' · U21 fixture for you' : ''}`, opp, derby: (G.rival[opp.id] || 0) >= 50 };
    }
    case 'cup': case 'cont': {
      const key = ev.k === 'cup' ? c.cc : COUNTRIES[c.cc].region, comp = compRef(ev.k, key), size = 16 >> ev.r;
      if (!comp || comp.alive.length !== size) return { t: ev.k === 'cup' ? 'Cup round' : 'Continental night', s: comp ? comp.name + ' · not this round' : 'No fixture' };
      const i = comp.alive.indexOf(c.id); if (i < 0) return { t: comp.name, s: KO_NAME[size] + ' · your club is not involved' };
      const t = Math.floor(i / 2), opp = G.clubs[comp.alive[t * 2] === c.id ? comp.alive[t * 2 + 1] : comp.alive[t * 2]];
      return { t: `${comp.name}: vs ${opp.name}`, s: KO_NAME[size], opp, derby: (G.rival[opp.id] || 0) >= 50 };
    }
    case 'intl': { const n = NATIONS[P.nat], o = pOvr(); const sr = o >= n.s - 7 || (P.rep >= 70 && o >= n.s - 11); const u = !sr && P.age <= 21 && o >= n.s - 26;
      return { t: 'International break', s: sr ? `Senior call-up · ${qualLabel()}` : u ? 'U21 call-up' : `Not selected yet — senior squad needs about OVR ${n.s - 7}` }; }
  }
  return { t: 'Next', s: '' };
}
function renderHub() {
  if (!G || !P) { renderTitle(); return; }
  if (G.over) { careerOver(); return; }
  const c = myClub(), ev = curEv(), nx = nextPreview(ev), lg = myLeague(), tab = sortedTable(lg), pos = tab.findIndex(r => r.id === c.id) + 1;
  const fs = formState(), last = G.feed[0], tr = P.trophies.length, ct = careerTotals(['league', 'cup', 'cont', 'intl']);
  const tile = (id, cls, label, val, sub) => `<button class="tile ${cls}" data-p="${id}"><span class="tl">${label}</span><span class="tv">${val}</span><span class="ts">${sub}</span></button>`;
  setScreen(`<header class="hub-h">${crest(teamOfClub(c.id), 46)}<div class="hub-id"><div class="hub-name">${esc(P.name)}${P.captain ? ' <span class="cap">C</span>' : ''}</div><div class="hub-sub">${esc(c.name)} · #${P.num} · ${esc(P.status)}${P.loan ? ' · on loan' : ''}</div></div><div class="hub-ovr"><b>${pOvr()}</b><span>${P.playPos}</span></div></header>
    <div class="hub-meta"><span>${seasonLabel(G.year)}</span><span>Week ${G.season.idx + 1}/${G.season.events.length}</span><span>Age ${P.age}</span><span>Rep ${Math.round(P.rep)}</span><span>${money(P.money)}</span></div>
    <button class="tile tile-next" id="goNext"><span class="tl">Next up</span><span class="nx">${nx.opp ? crest(teamOfClub(nx.opp.id), 40) : ''}<span><span class="tv">${esc(nx.t)}</span><span class="ts">${esc(nx.s)}${nx.derby ? ' · 🔥 Rivalry' : ''}</span></span></span><span class="go">Continue ›</span></button>
    <div class="grid">
      ${tile('player', 't-sun', 'Player', pOvr() + ' OVR', `${POS_NAME[P.playPos]} · ${fs === 'hot' ? '🔥 hot' : fs === 'cold' ? '🧊 cold' : 'form steady'}`)}
      ${tile('dev', 't-sky', 'Development', P.mode === 'tree' ? P.sp + ' SP' : ATTR_NAME[P.train.focus] || 'Training', P.train.retrain ? `Retraining → ${P.train.retrain} ${Math.round(P.train.prog)}%` : P.mode === 'tree' ? 'Skill tree' : 'Natural growth')}
      ${tile('club', 't-grass', 'Club', ord(pos || 1) + ' place', `${esc(lg.name)}`)}
      ${tile('contract', 't-plum', 'Contract', P.contract.years + (P.contract.years === 1 ? ' yr' : ' yrs'), `${money(P.contract.wage)}/wk${P.transferReq ? ' · transfer listed' : ''}`)}
      ${tile('sponsor', 't-rose', 'Boots', P.sponsor ? esc(P.sponsor.brand) : 'No deal', P.sponsor ? `${money(P.sponsor.goal)} per goal` : 'Build your reputation')}
      ${tile('press', '', 'Press room', G.season.idx - G.pressIdx >= 4 ? 'Media day' : 'Quiet', `Conf ${G.mood.conf} · Unity ${G.mood.unity}`)}
      ${tile('feed', '', 'Pitchside feed', G.feed.length + ' posts', last ? '@' + esc(last.h) + ': ' + esc(last.t.slice(0, 48)) + (last.t.length > 48 ? '…' : '') : 'Nothing yet')}
      ${tile('history', '', 'Career history', ct.ap + ' apps', `${ct.g} goals · ${ct.a} assists`)}
      ${tile('records', '', 'Record book', 'Records', 'Club and league all-time')}
      ${tile('leagues', '', 'World leagues', '12 leagues', 'Tables, scorers, champions')}
      ${tile('trophies', 't-sun', 'Trophy cabinet', tr + (tr === 1 ? ' trophy' : ' trophies'), tr ? esc(P.trophies[tr - 1].n) : 'Shelf is empty… for now')}
      ${tile('intl', 't-sky', 'National team', NATIONS[P.nat].n, `${P.intl.caps} caps · ${P.intl.g} goals · U21 ${P.intl.u21}`)}
    </div>
    <button class="btn btn-ghost wide" data-p="settings">Settings · How to play</button>`);
  $('#goNext').onclick = () => { SFX.init(); SFX.click(); onNext(); };
  document.querySelectorAll('[data-p]').forEach(b => (b.onclick = () => { SFX.init(); SFX.click(); PANELS[b.dataset.p](); }));
  flushQueue();
}
function onNext() {
  const ev = curEv(); if (!ev) return;
  if (ev.k === 'summer') showSummer();
  else if (ev.k === 'window') openWindow(ev);
  else if (ev.k === 'tourn') tournStep();
  else if (ev.k === 'end') seasonEndFlow();
  else startMatchEvent();
}
// --- panels ---
const PANELS = {
  player() {
    const a = P.attrs, c = myClub(), sp = partner('strike'), mp = partner('mid'), f = P.form.slice(-5);
    openSheet('Player', `<div class="pl-top">${kitSVG(c.kit, { back: true, name: P.last, num: P.num, w: 130 })}<div class="pl-info">
      <div class="big-name">${esc(P.name)}</div><div class="muted">${esc(NATIONS[P.nat].n)} · Age ${P.age} · ${esc(POS_NAME[P.playPos])}</div>
      <div class="kv"><span>Overall</span><b>${pOvr()}</b></div><div class="kv"><span>Potential</span><b>${'★'.repeat(clamp(Math.round((P.pot - 70) / 5), 1, 5))}</b></div>
      <div class="kv"><span>Value</span><b>${money(valueOf(pOvr(), P.age))}</b></div><div class="kv"><span>Reputation</span><b>${Math.round(P.rep)}/100</b></div>
      <div class="kv"><span>Positions</span><b>${[P.pos, ...P.pos2].join(' · ')}</b></div></div></div>
      <h3 class="h3">Attributes</h3><div class="attrs">${ATTRS.map(k => `<div class="attr"><span>${ATTR_NAME[k]}</span>${bar(a[k], 99, attrCls(a[k]))}<b>${a[k]}</b></div>`).join('')}</div>
      <p class="fine">Physical peak is 25–29. From 30, pace drops a little every summer — move deeper or into a poacher's role to keep going.</p>
      <h3 class="h3">Traits</h3><div class="chips">${P.perks.length ? P.perks.map(id => `<span class="chip chip-sun" title="${esc(PERKS[id].d)}">${esc(PERKS[id].n)}</span>`).join('') : '<span class="muted">None yet.</span>'}</div>
      <h3 class="h3">Form &amp; adaptation</h3><div class="chips">${f.length ? f.map(x => `<span class="chip ${x.r >= 7.5 ? 'chip-sun' : x.r < 6 ? 'chip-hot' : ''}">${fmt1(x.r)}${x.g ? ' ⚽' + x.g : ''}</span>`).join('') : '<span class="muted">No senior matches yet.</span>'}</div>
      <p>${formState() === 'hot' ? '🔥 Hot streak: composure up, your aim wobbles less.' : formState() === 'cold' ? '🧊 Drought: your aiming margin is tighter until you break it.' : 'Form is steady.'}</p>
      <div class="attr"><span>Language &amp; tactics</span>${bar(P.adapt, 100, P.adapt < 100 ? 'b-sky' : 'b-grass')}<b>${Math.round(P.adapt)}%</b></div>
      <h3 class="h3">On-pitch chemistry</h3>
      ${sp ? `<div class="attr"><span>Strike: ${esc(shortName(sp.n))}</span>${bar(chemWith(sp), 100, 'b-sun')}<b>${chemWith(sp)}</b></div>` : ''}
      ${mp ? `<div class="attr"><span>Midfield: ${esc(shortName(mp.n))}</span>${bar(chemWith(mp), 100, 'b-sky')}<b>${chemWith(mp)}</b></div>` : ''}
      <p class="fine">Chemistry grows with every match and season alongside the same teammates. Higher chemistry means sharper runs and better finishing from your passes.</p>`);
  },
  dev() {
    const tree = P.mode === 'tree';
    const pos = [P.pos, ...P.pos2], opts = RETRAIN[P.pos].concat(...P.pos2.map(p => RETRAIN[p] || [])).filter((x, i, arr) => !pos.includes(x) && arr.indexOf(x) === i);
    let html = `<p class="muted">Progression: <b>${tree ? 'Skill tree' : 'Natural match growth'}</b>. ${tree ? 'Earn skill points from match ratings, goals and assists.' : 'Attributes grow from what you do in highlights, your ratings and weekly training.'}</p>
      <h3 class="h3">Playing position</h3><div class="chips">${pos.map(p => `<button class="chip-btn ${p === P.playPos ? 'on' : ''}" data-pp="${p}">${p} · ${POS_NAME[p]}</button>`).join('')}</div>
      <h3 class="h3">Position retraining</h3>${P.train.retrain ? `<div class="attr"><span>${POS_NAME[P.train.retrain]}</span>${bar(P.train.prog, 100, 'b-sky')}<b>${Math.round(P.train.prog)}%</b></div><button class="btn btn-small" data-rt="">Stop retraining</button>`
        : opts.length ? `<div class="chips">${opts.map(p => `<button class="chip-btn" data-rt="${p}">Learn ${POS_NAME[p]}</button>`).join('')}</div><p class="fine">Takes about 10 weeks and uses your training slot.</p>` : '<p class="muted">No further positions to learn.</p>'}`;
    if (!tree) html += `<h3 class="h3">Training focus</h3><div class="chips">${ATTRS.map(k => `<button class="chip-btn ${P.train.focus === k ? 'on' : ''}" data-tf="${k}">${ATTR_NAME[k]} ${P.attrs[k]}</button>`).join('')}</div>`;
    else html += `<h3 class="h3">Skill tree · ${P.sp} SP</h3><div class="attrs">${ATTRS.map(k => `<div class="attr"><span>${ATTR_NAME[k]}</span>${bar(P.attrs[k], 99, attrCls(P.attrs[k]))}<b>${P.attrs[k]}</b><button class="btn btn-small" data-up="${k}" ${P.sp < attrCost(k) || P.attrs[k] >= 99 ? 'disabled' : ''}>+1 (${attrCost(k)})</button></div>`).join('')}</div>`;
    html += `<h3 class="h3">Traits</h3><div class="perks">${Object.entries(PERKS).map(([id, p]) => { const have = P.perks.includes(id), ok = p.req(P.attrs);
      return `<div class="perk ${have ? 'have' : ''}"><b>${esc(p.n)}</b><span>${esc(p.d)}</span><small>Needs ${esc(p.rq)}${tree ? ` · ${p.cost} SP` : ' · unlocks automatically'}</small>${tree && !have ? `<button class="btn btn-small" data-pk="${id}" ${!ok || P.sp < p.cost ? 'disabled' : ''}>Unlock</button>` : have ? '<em>Unlocked</em>' : ''}</div>`; }).join('')}</div>`;
    openSheet('Development', html, s => {
      s.querySelectorAll('[data-pp]').forEach(b => (b.onclick = () => { P.playPos = b.dataset.pp; save(); PANELS.dev(); }));
      s.querySelectorAll('[data-rt]').forEach(b => (b.onclick = () => { P.train.retrain = b.dataset.rt || null; P.train.prog = 0; save(); PANELS.dev(); }));
      s.querySelectorAll('[data-tf]').forEach(b => (b.onclick = () => { P.train.focus = b.dataset.tf; save(); PANELS.dev(); }));
      s.querySelectorAll('[data-up]').forEach(b => (b.onclick = () => { const k = b.dataset.up, cst = attrCost(k); if (P.sp >= cst) { P.sp -= cst; P.attrs[k]++; save(); PANELS.dev(); } }));
      s.querySelectorAll('[data-pk]').forEach(b => (b.onclick = () => { const id = b.dataset.pk; if (P.sp >= PERKS[id].cost) { P.sp -= PERKS[id].cost; P.perks.push(id); save(); PANELS.dev(); } }));
    });
  },
  club() {
    const c = myClub(), lg = myLeague(), tab = sortedTable(lg), m = G.mood, ct = clubTot(c.id);
    const kits = P.hist.filter((r, i, arr) => arr.findIndex(x => x.y === r.y && x.club === r.club) === i).slice(-8);
    const riv = Object.entries(G.rival).filter(([id, v]) => v >= 15 && G.clubs[id]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const mates = c.squad.slice().sort((a, b) => chemWith(b) - chemWith(a)).slice(0, 5);
    const capNeed = hasPerk('leader') ? 42 : 52;
    openSheet(c.name, `<div class="club-top">${crest(teamOfClub(c.id), 70)}<div><div class="big-name">${esc(c.name)}</div><div class="muted">${esc(lg.name)} · ${ord(tab.findIndex(r => r.id === c.id) + 1)} · Strength ${c.str}</div>
      <div class="kv"><span>Stadium</span><b>${esc(c.stad.name)}</b></div><div class="kv"><span>Capacity</span><b>${c.stad.cap.toLocaleString()}</b></div></div></div>
      ${c.stad.exp.length ? `<div class="note">🏗 ${c.stad.exp.map(e => `${e.y}: ${esc(e.stand)} (${e.from.toLocaleString()} → ${e.to.toLocaleString()})`).join('<br>')}</div>` : '<p class="fine">Win promotion and the club will expand the ground.</p>'}
      <h3 class="h3">Table</h3>${tableHTML(lg, 10)}
      <h3 class="h3">${seasonLabel(G.year)} kit · ${esc(c.kit.sp)}</h3><div class="kits">${kitSVG(c.kit, { num: P.num, w: 110 })}${kitSVG(c.kit, { back: true, name: P.last, num: P.num, w: 110 })}</div>
      <h3 class="h3">Shirts you've worn</h3><div class="kits sm">${kits.map(r => `<figure>${kitSVG(r.kit, { back: true, name: P.last, num: r.num, w: 64 })}<figcaption>${seasonLabel(r.y)}<br>${esc(G.clubs[r.club] ? G.clubs[r.club].short : '')}</figcaption></figure>`).join('')}</div>
      <h3 class="h3">Dressing room</h3>${[['Confidence', m.conf], ['Focus', m.focus], ['Unity', m.unity], ['Eagerness', m.eager]].map(([k, v]) => `<div class="attr"><span>${k}</span>${bar(v, 100, v >= 65 ? 'b-grass' : v <= 40 ? 'b-hot' : 'b-sky')}<b>${v}</b></div>`).join('')}
      <h3 class="h3">Captaincy</h3><p>${P.captain ? '<b>You wear the armband.</b> You lift trophies first and can shout instructions during matches.' : `Leadership ${Math.round(P.leadership)}/${capNeed} · ${ct.seasons} season${ct.seasons === 1 ? '' : 's'} at the club (3 needed) · role ${esc(P.status)} (Starter needed).`}</p>
      <h3 class="h3">Chemistry</h3>${mates.map(p => `<div class="attr"><span>${esc(shortName(p.n))} · ${p.pos}</span>${bar(chemWith(p), 100, 'b-sun')}<b>${chemWith(p)}</b></div>`).join('')}
      <h3 class="h3">Rivalries</h3>${riv.length ? riv.map(([id, v]) => `<div class="attr"><span>${esc(G.clubs[id].name)}${v >= 50 ? ' 🔥' : ''}</span>${bar(v, 100, 'b-hot')}<b>${v}</b></div>`).join('') : '<p class="muted">No rivalries yet. Title races, knockouts and press remarks create them.</p>'}`);
  },
  contract() {
    const c = contractClub(), ev = curEv(), inWin = ev && ev.k === 'window';
    openSheet('Contract', `<div class="card"><div class="kv"><span>Club</span><b>${esc(c.name)}</b></div><div class="kv"><span>Years left</span><b>${P.contract.years}</b></div>
      <div class="kv"><span>Wage</span><b>${money(P.contract.wage)} / week</b></div><div class="kv"><span>Release clause</span><b>${P.contract.clause ? money(P.contract.clause) : 'None'}</b></div>
      <div class="kv"><span>Promised role</span><b>${esc(P.contract.role)}</b></div><div class="kv"><span>Current role</span><b>${esc(P.status)}</b></div>
      ${P.loan ? `<div class="kv"><span>On loan at</span><b>${esc(myClub().name)}</b></div>` : ''}<div class="kv"><span>Market value</span><b>${money(valueOf(pOvr(), P.age))}</b></div></div>
      <p>${inWin ? 'The transfer window is open now.' : 'Transfer windows open in summer and January. Offers, loans and extensions arrive then.'}</p>
      ${inWin ? '<button class="btn btn-sun" id="ctWin">Go to the transfer window</button>' : ''}
      <button class="btn ${P.transferReq ? 'btn-hot' : ''}" id="ctReq">${P.transferReq ? 'Withdraw transfer request' : 'Hand in a transfer request'}</button>
      <p class="fine">A transfer request makes your club accept bids, but it hurts dressing-room unity.</p>`, s => {
      if (inWin) $('#ctWin').onclick = () => { closeSheet(); openWindow(ev); };
      $('#ctReq').onclick = () => { P.transferReq = !P.transferReq; if (P.transferReq) { G.mood.unity = clamp(G.mood.unity - 10, 10, 95); post('rumor', 'TransferInsider', `🚨 ${P.name} has handed in a transfer request at ${c.name}.`); post('fan', 'Faithful' + c.short, `Can't believe ${P.last} wants out. After everything.`); } save(); PANELS.contract(); };
    });
  },
  sponsor() {
    const sp = P.sponsor, b = P.boots;
    openSheet('Boots & sponsor', `${sp ? `<div class="card" style="border-color:${sp.color}"><div class="big-name" style="color:${sp.color}">${esc(sp.brand)}</div><div class="kv"><span>Per season</span><b>${money(sp.base)}</b></div><div class="kv"><span>Per goal</span><b>${money(sp.goal)}</b></div><div class="kv"><span>Per assist</span><b>${money(sp.assist)}</b></div><div class="kv"><span>Golden Ball nomination</span><b>${money(sp.gb)}</b></div><div class="kv"><span>Seasons left</span><b>${sp.left}</b></div></div>`
      : `<p>No boot deal yet. Brands start calling at around reputation ${BRANDS[0].rep - 8}. Yours is ${Math.round(P.rep)}. Offers arrive in transfer windows.</p>`}
      <div class="boot-prev">${bootSVG(b, 200)}</div>
      ${sp ? `<h3 class="h3">Style</h3><div class="chips">${BOOT_STYLES.map(s => `<button class="chip-btn ${b.style === s ? 'on' : ''}" data-bs="${s}">${s}</button>`).join('')}</div>
      <h3 class="h3">Colour</h3><div class="sw">${BOOT_COLORS.map(c => `<button class="swatch ${b.color === c ? 'on' : ''}" style="background:${c}" data-bc="${c}" aria-label="Boot colour ${c}"></button>`).join('')}</div>
      <h3 class="h3">Accent</h3><div class="sw">${BOOT_COLORS.map(c => `<button class="swatch ${b.accent === c ? 'on' : ''}" style="background:${c}" data-ba="${c}" aria-label="Accent colour ${c}"></button>`).join('')}</div>` : '<p class="fine">Custom styles and colours unlock with a boot deal.</p>'}
      <p class="muted">Lifetime earnings: ${money(P.earnings)}</p>`, s => {
      s.querySelectorAll('[data-bs]').forEach(x => (x.onclick = () => { b.style = x.dataset.bs; save(); PANELS.sponsor(); }));
      s.querySelectorAll('[data-bc]').forEach(x => (x.onclick = () => { b.color = x.dataset.bc; save(); PANELS.sponsor(); }));
      s.querySelectorAll('[data-ba]').forEach(x => (x.onclick = () => { b.accent = x.dataset.ba; save(); PANELS.sponsor(); }));
    });
  },
  press() {
    const ready = G.season.idx - G.pressIdx >= 4, m = G.mood;
    openSheet('Press room', `<p>Your answers move the dressing room. Confidence and eagerness lift your attack; focus tightens the defence; unity helps teammates finish your chances.</p>
      ${[['Confidence', m.conf], ['Focus', m.focus], ['Unity', m.unity], ['Eagerness', m.eager]].map(([k, v]) => `<div class="attr"><span>${k}</span>${bar(v, 100, 'b-sky')}<b>${v}</b></div>`).join('')}
      ${ready ? '<button class="btn btn-sun" id="prGo">Hold media day</button>' : `<p class="muted">Next media day in ${4 - (G.season.idx - G.pressIdx)} week(s). Big matches and rivalry games also bring a press conference.</p>`}`, () => {
      if (ready) $('#prGo').onclick = () => openPress(null, () => PANELS.press());
    });
  },
  feed() {
    const kinds = { rumor: '🚨', fan: '💬', club: '📢', news: '📰', hl: '🎥' };
    openSheet('Pitchside feed', G.feed.length ? `<div class="feed">${G.feed.map(p => `<article class="post p-${p.k}"><div class="ph"><b>@${esc(p.h)}</b><span>${kinds[p.k] || ''} ${seasonLabel(p.y)} · wk ${p.i + 1}</span></div><p>${esc(p.t)}</p>${p.img ? `<img src="${p.img}" alt="Matchday highlight snapshot">` : ''}</article>`).join('')}</div>` : '<p class="muted">Nothing yet.</p>');
  },
  history(filter = 'comp') {
    const F = { comp: ['league', 'cup', 'cont', 'intl'], league: ['league'], cup: ['cup'], cont: ['cont'], intl: ['intl'], friendly: ['friendly'], youth: ['youth'] };
    const cats = F[filter];
    const rows = P.hist.map(r => { const t = { ap: 0, g: 0, a: 0, rs: 0, cs: 0, motm: 0 }; for (const c of cats) if (r.cats[c]) for (const k in t) t[k] += r.cats[c][k]; return { r, t }; });
    const tot = careerTotals(cats);
    const chip = (k, l) => `<button class="chip-btn ${filter === k ? 'on' : ''}" data-hf="${k}">${l}</button>`;
    openSheet('Career history', `<div class="chips">${chip('comp', 'All competitive')}${chip('league', 'League')}${chip('cup', 'Domestic cup')}${chip('cont', 'Continental')}${chip('intl', 'International')}${chip('friendly', 'Pre-season')}${chip('youth', 'U21')}</div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Season</th><th class="l">Club</th><th>Age</th><th>No.</th><th>Apps</th><th>G</th><th>A</th><th>CS</th><th>Avg</th></tr></thead><tbody>
      ${rows.map(({ r, t }) => `<tr><td>${seasonLabel(r.y)}</td><td class="l"><span class="mini-kit">${kitSVG(r.kit, { w: 22 })}</span>${esc(r.cn)}${r.loan ? ' (L)' : ''}<small>${esc(r.lg)}</small></td><td>${r.age}</td><td>${r.num}</td><td>${t.ap}</td><td>${t.g}</td><td>${t.a}</td><td>${t.cs}</td><td>${t.ap ? fmt1(t.rs / t.ap) : '–'}</td></tr>`).join('')}
      <tr class="tot"><td colspan="4">Career</td><td>${tot.ap}</td><td>${tot.g}</td><td>${tot.a}</td><td>${tot.cs}</td><td>${tot.ap ? fmt1(tot.rs / tot.ap) : '–'}</td></tr></tbody></table></div>
      <h3 class="h3">By competition</h3><div class="statgrid">${CATS.map(c => { const t = careerTotals([c]); return `<div><span>${CAT_NAME[c]}</span><b>${t.ap}</b><small>${t.g} G · ${t.a} A · ${t.motm} MOTM</small></div>`; }).join('')}</div>
      <h3 class="h3">International</h3><p>${P.intl.caps} senior caps, ${P.intl.g} goals · U21: ${P.intl.u21} caps, ${P.intl.u21g} goals${P.intl.debutY ? ` · debut ${P.intl.debutY}` : ''}</p>
      ${G.tournHist.length ? `<div class="tbl-wrap"><table class="tbl"><tbody>${G.tournHist.map(t => `<tr><td>${t.y}</td><td class="l">${esc(t.name)}</td><td class="l">${esc(t.out)}</td><td>${t.called ? `${t.ap} apps · ${t.g} G` : 'Not selected'}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <h3 class="h3">Golden Ball</h3>${G.awards.length ? `<div class="tbl-wrap"><table class="tbl"><tbody>${G.awards.map(a => `<tr><td>${seasonLabel(a.y)}</td><td class="l">${esc(a.gb ? a.gb.n : '')}<small>${esc(a.gb ? a.gb.c : '')}</small></td><td>You: ${a.gbMe <= 30 ? ord(a.gbMe) : 'not ranked'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">The first ceremony is at the end of this season.</p>'}`,
      s => s.querySelectorAll('[data-hf]').forEach(b => (b.onclick = () => PANELS.history(b.dataset.hf))));
  },
  records() {
    const clubs = Object.keys(P.clubTot).filter(id => G.clubs[id]);
    const lgs = Object.keys(P.lgTot).filter(id => G.leagues[id]);
    if (!lgs.includes(myLeague().id)) lgs.push(myLeague().id);
    if (!clubs.includes(P.clubId)) clubs.push(P.clubId);
    const rr = (lbl, rec, mine) => `<tr><td class="l">${lbl}</td><td class="l">${esc(rec.n)}${rec.me ? ' ⭐' : ''}${rec.y ? `<small>${rec.y}</small>` : ''}</td><td>${rec.v}</td><td>${mine != null ? mine : '–'}</td></tr>`;
    openSheet('Record book', `${clubs.map(id => { const c = G.clubs[id], t = clubTot(id); return `<h3 class="h3">${esc(c.name)}</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th class="l">Record</th><th class="l">Holder</th><th>Best</th><th>You</th></tr></thead><tbody>
      ${rr('Goals', c.rec.goals, t.g)}${rr('Appearances', c.rec.apps, t.ap)}${rr('Assists', c.rec.assists, t.a)}${rr('Clean sheets', c.rec.cs, t.cs)}</tbody></table></div>`; }).join('')}
      ${lgs.map(id => { const lg = G.leagues[id], t = lgTot(id); return `<h3 class="h3">${esc(lg.name)} (${COUNTRIES[lg.cc].name})</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th class="l">Record</th><th class="l">Holder</th><th>Best</th><th>You</th></tr></thead><tbody>
      ${rr('All-time goals', lg.rec.goals, t.g)}${rr('All-time appearances', lg.rec.apps, t.ap)}${rr('Goals in a season', lg.rec.sGoals, null)}${rr('Assists in a season', lg.rec.sAssists, null)}</tbody></table></div>`; }).join('')}
      <p class="fine">⭐ marks a record you hold. Records only count competitive club matches.</p>`);
  },
  leagues(lid) {
    lid = lid || myLeague().id; const lg = G.leagues[lid];
    const ais = lg.clubs.flatMap(id => G.clubs[id].squad.map(p => ({ n: p.n, c: G.clubs[id].short, g: p.s.g, a: p.s.a })));
    if (lg.clubs.includes(P.clubId)) { const r = P.hist.filter(x => x.y === G.year && lg.clubs.includes(x.club) && x.cats.league); ais.push({ n: P.name + ' (you)', c: myClub().short, g: sum(r, x => x.cats.league.g), a: sum(r, x => x.cats.league.a), me: true }); }
    const sc = ais.slice().sort((a, b) => b.g - a.g).slice(0, 8), as = ais.slice().sort((a, b) => b.a - a.a).slice(0, 5);
    openSheet('World leagues', `<div class="chips">${Object.values(G.leagues).map(l => `<button class="chip-btn ${l.id === lid ? 'on' : ''}" data-lg="${l.id}">${COUNTRIES[l.cc].name} ${l.tier}</button>`).join('')}</div>
      <h3 class="h3">${esc(lg.name)} · ${seasonLabel(G.year)}</h3>${tableHTML(lg, 10)}
      <h3 class="h3">Top scorers</h3><div class="tbl-wrap"><table class="tbl"><tbody>${sc.map((p, i) => `<tr class="${p.me ? 'me' : ''}"><td>${i + 1}</td><td class="l">${esc(p.n)}<small>${esc(p.c)}</small></td><td>${p.g}</td></tr>`).join('')}</tbody></table></div>
      <h3 class="h3">Top assists</h3><div class="tbl-wrap"><table class="tbl"><tbody>${as.map((p, i) => `<tr class="${p.me ? 'me' : ''}"><td>${i + 1}</td><td class="l">${esc(p.n)}<small>${esc(p.c)}</small></td><td>${p.a}</td></tr>`).join('')}</tbody></table></div>
      <h3 class="h3">Champions</h3><div class="chips">${lg.champs.slice(-8).reverse().map(ch => `<span class="chip">${ch.y}: ${esc(G.clubs[ch.club] ? G.clubs[ch.club].name : '?')}</span>`).join('')}</div>`,
      s => s.querySelectorAll('[data-lg]').forEach(b => (b.onclick = () => PANELS.leagues(b.dataset.lg))));
  },
  trophies() {
    const groups = {}; P.trophies.forEach(t => { (groups[t.n] = groups[t.n] || { t: t.t, n: t.n, list: [] }).list.push(t); });
    const gs = Object.values(groups);
    openSheet('Trophy cabinet', gs.length ? `<div class="cabinet">${gs.map((g, i) => `<button class="trophy" data-tr="${i}">${trophySVG(g.t, 60)}<b>${esc(g.n)}</b><span>×${g.list.length}</span></button>`).join('')}</div><p class="fine">Tap a trophy for the seasons you won it.</p>`
      : `<div class="cabinet empty">${['league', 'cup', 'cont', 'ball', 'wc'].map(t => `<div class="trophy ghost">${trophySVG(t, 60)}<b>Not yet</b></div>`).join('')}</div><p class="muted">Win titles, cups and awards to fill the shelves.</p>`,
      s => s.querySelectorAll('[data-tr]').forEach(b => (b.onclick = () => { const g = gs[+b.dataset.tr]; modal(`<div class="tc">${trophySVG(g.t, 90)}<h2>${esc(g.n)}</h2>${g.list.map(t => `<p>${seasonLabel(t.y)}${t.club && G.clubs[t.club] ? ' · ' + esc(G.clubs[t.club].name) : ''}${t.cap ? ' · lifted as captain' : ''}</p>`).join('')}</div>`, [{ t: 'Close' }]); })));
  },
  intl() {
    const n = NATIONS[P.nat], k = nextTournKind(), o = pOvr();
    openSheet('National team', `<div class="card"><div class="big-name">${esc(n.n)}</div><div class="kv"><span>Team strength</span><b>${n.s}</b></div>
      <div class="kv"><span>Senior call-up</span><b>${o >= n.s - 7 ? 'In the squad' : `OVR ${n.s - 7} needed (you: ${o})`}</b></div>
      <div class="kv"><span>U21 eligibility</span><b>${P.age <= 21 ? (o >= n.s - 26 ? 'Eligible' : `OVR ${n.s - 26} needed`) : 'Too old'}</b></div>
      <div class="kv"><span>Senior caps</span><b>${P.intl.caps} (${P.intl.g} G, ${P.intl.a} A)</b></div><div class="kv"><span>U21 caps</span><b>${P.intl.u21} (${P.intl.u21g} G)</b></div></div>
      <p>${k ? `Next summer: <b>${k === 'wc' ? 'World Cup' : INTL_CHAMPS[n.r]} ${G.year + 1}</b>. Qualifying: ${G.natQual.pts} pts from ${G.natQual.pl} games.` : 'No tournament next summer — friendlies only.'}</p>
      <p class="fine">World Cups are every four years, with the continental championship in between.</p>`);
  },
  settings() {
    openSheet('Settings', `<h3 class="h3">Highlights per match</h3><div class="chips"><button class="chip-btn ${G.settings.hl === 'full' ? 'on' : ''}" data-hl="full">Full · 7–10</button><button class="chip-btn ${G.settings.hl === 'short' ? 'on' : ''}" data-hl="short">Short · 3–5</button></div>
      <h3 class="h3">Sound</h3><div class="chips"><button class="chip-btn ${G.settings.sound ? 'on' : ''}" data-snd="1">On</button><button class="chip-btn ${!G.settings.sound ? 'on' : ''}" data-snd="0">Off</button></div>
      <h3 class="h3">How to play</h3><div class="howto">
      <p><b>Shooting:</b> swipe from anywhere toward the goal. Swipe length sets power. Curve the swipe to bend the ball. A quick flick dips, a slow swipe chips.</p>
      <p><b>Passing and crosses:</b> swipe into the path of the runner. Through-balls released after the runner crosses the defensive line are offside.</p>
      <p><b>Headers:</b> wait until the ring turns gold, then swipe toward goal.</p>
      <p><b>Defending:</b> drag to move. Flick fast to slide-tackle. Hit the man before the ball and it's a foul. Stand in the shooting lane to block.</p>
      <p><b>Career:</b> impress in the U21s to make your debut. Earn a starting role, retrain positions, sign boot deals, and win the armband after three seasons at a club.</p></div>
      <h3 class="h3">Career</h3><button class="btn btn-hot" id="stNew">Start a new career</button><p class="fine" id="stNote">Your progress saves automatically on this device.</p>`, s => {
      s.querySelectorAll('[data-hl]').forEach(b => (b.onclick = () => { G.settings.hl = b.dataset.hl; save(); PANELS.settings(); }));
      s.querySelectorAll('[data-snd]').forEach(b => (b.onclick = () => { G.settings.sound = b.dataset.snd === '1'; if (!G.settings.sound) SFX.hush(); save(); PANELS.settings(); }));
      let armed = false; $('#stNew').onclick = () => { if (!armed) { armed = true; $('#stNew').textContent = 'Tap again to delete this career'; return; } wipeSave(); $('#sheet').hidden = true; renderNewCareer(); };
    });
  },
};
function tableHTML(lg, n) {
  const t = sortedTable(lg).slice(0, n), last = lg.clubs.length;
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th class="l">Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>${t.map((r, i) => {
    const c = G.clubs[r.id], zone = lg.tier === 1 ? (i >= last - 2 ? 'rel' : i < (lg.cc === 'BRA' || lg.cc === 'JPN' ? 6 : 4) ? 'ucl' : '') : i < 2 ? 'pro' : '';
    return `<tr class="${r.id === P.clubId ? 'me' : ''} ${zone}"><td>${i + 1}</td><td class="l"><i class="dot" style="background:${c.col[0]};border-color:${c.col[1]}"></i>${esc(c.name)}${(G.rival[c.id] || 0) >= 50 ? ' 🔥' : ''}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`; }).join('')}</tbody></table></div>`;
}
// --- press conferences ---
function pressQuestions(fx) {
  const qs = [], opp = fx ? fx.opp : null;
  if (fx && fx.derby) qs.push({ q: `${opp.name} fans say you're overrated. Your response?`, a: [{ t: "I'll let my boots do the talking.", e: { eager: 6, focus: 3, rep: 1 } }, { t: `${opp.short}? They should worry about themselves.`, e: { conf: 7, unity: -2, rep: 2, rival: 16 } }, { t: 'Every opponent deserves respect.', e: { focus: 7, rival: -5 } }] });
  if (fx && fx.big) qs.push({ q: `A huge ${fx.sub} is coming. How's the dressing room?`, a: [{ t: "We're ready. We want this badly.", e: { eager: 8, conf: 4, focus: -2 } }, { t: 'Calm. We stick to the plan.', e: { focus: 8, unity: 2 } }, { t: "Nervous, honestly — that's normal.", e: { unity: 5, conf: -4, focus: 3 } }] });
  if (fx && !fx.derby && !fx.big) qs.push({ q: `What do you expect from ${opp.name}?`, a: [{ t: 'A tough game. We need to be sharp.', e: { focus: 6 } }, { t: 'If we play our game, we win.', e: { conf: 6, eager: 3 } }, { t: "They're beatable. We'll go for it.", e: { eager: 6, conf: 3, focus: -3, rival: 6 } }] });
  const fs = formState();
  if (fs === 'hot') qs.push({ q: "You're on fire lately. What's changed?", a: [{ t: 'Credit to the lads around me.', e: { unity: 7 } }, { t: "I've worked hard for this. More to come.", e: { conf: 5, rep: 1 } }, { t: 'Just focusing on the next game.', e: { focus: 5 } }] });
  else if (fs === 'cold') qs.push({ q: "It's been a rough run for you. Worried?", a: [{ t: 'No. Goals will come — I trust myself.', e: { conf: 4, focus: 2 } }, { t: 'I need to be better. No excuses.', e: { focus: 6, unity: 3 } }, { t: "I'm not getting the service, honestly.", e: { unity: -8, eager: 2, rep: -1 } }] });
  const big = Object.values(G.clubs).filter(c => c.str > myClub().str + 2 && c.id !== P.clubId);
  if (P.rep > 25 && big.length) { const b = pick(big); qs.push({ q: `Reports link you with ${b.name}. Are you staying?`, a: [{ t: "I'm fully committed here.", e: { unity: 8 } }, { t: 'Never say never in football.', e: { unity: -6, rep: 2 } }, { t: 'My agent handles that. I play football.', e: { focus: 4 } }] }); }
  if (roleIdx(P.status) >= 1 && roleIdx(P.status) <= 2) qs.push({ q: 'Are you happy with your minutes?', a: [{ t: "I'll keep working for my chance.", e: { focus: 4, unity: 4 } }, { t: 'I deserve to start more.', e: { eager: 5, unity: -5 } }, { t: 'The manager knows what I can do.', e: { conf: 3 } }] });
  if (P.captain) qs.push({ q: 'What do you tell the dressing room as captain?', a: [{ t: 'Stick together, whatever happens.', e: { unity: 9, lead: 2 } }, { t: 'Standards. Nobody coasts.', e: { focus: 8, lead: 2 } }, { t: 'Enjoy it. Play with freedom.', e: { eager: 6, conf: 4, lead: 1 } }] });
  const p = partner('strike'); if (p) qs.push({ q: `How's the understanding with ${shortName(p.n)}?`, a: [{ t: 'We read each other perfectly.', e: { unity: 6 } }, { t: 'Still building it — give it time.', e: { focus: 3, unity: 2 } }, { t: 'I prefer a different type of partner.', e: { unity: -6 } }] });
  if (qs.length < 3) qs.push({ q: 'What are your goals for the season?', a: [{ t: 'Silverware. Nothing less.', e: { eager: 7, conf: 3 } }, { t: 'Keep improving every week.', e: { focus: 5 } }, { t: 'Help the team however I can.', e: { unity: 6 } }] });
  return (fx ? qs.slice(0, 1).concat(shuffle(qs.slice(1))) : shuffle(qs)).slice(0, 3);
}
function openPress(fx, cb) {
  const qs = pressQuestions(fx); let i = 0; const tot = {};
  const show = () => {
    if (i >= qs.length) {
      G.pressIdx = G.season.idx; save();
      const d = Object.entries(tot).filter(([k]) => ['conf', 'focus', 'unity', 'eager'].includes(k)).map(([k, v]) => `${{ conf: 'Confidence', focus: 'Focus', unity: 'Unity', eager: 'Eagerness' }[k]} ${v >= 0 ? '+' : ''}${v}`).join(' · ');
      modal(`<div class="press"><div class="eyebrow">Press conference</div><h2>That's a wrap</h2><p>${esc(d || 'No real change in the dressing room.')}</p>${tot.rival > 0 ? '<p>🔥 Your words will be pinned on their dressing-room wall.</p>' : ''}</div>`, [{ t: 'Done', cls: 'btn-sun', f: cb }]);
      return;
    }
    const q = qs[i];
    modal(`<div class="press"><div class="eyebrow">Press conference · ${i + 1}/${qs.length}</div><h2>“${esc(q.q)}”</h2></div>`, q.a.map(a => ({ t: a.t, f: () => {
      for (const k in a.e) { tot[k] = (tot[k] || 0) + a.e[k]; if (G.mood[k] != null) G.mood[k] = clamp(G.mood[k] + a.e[k], 10, 95); }
      if (a.e.rep) P.rep = clamp(P.rep + a.e.rep, 0, 100);
      if (a.e.lead) P.leadership = clamp(P.leadership + a.e.lead, 0, 100);
      if (a.e.rival && fx && fx.opp.id) { if (a.e.rival > 0) bumpRival(fx.opp.id, a.e.rival, 'Press-conference comments added fuel.'); else G.rival[fx.opp.id] = clamp((G.rival[fx.opp.id] || 0) + a.e.rival, 0, 100); if (a.e.rival > 10) post('news', 'PitchsideNews', `🗣 ${P.name}: "${a.t}" — ${fx.opp.name} won't forget that.`); }
      i++; setTimeout(show, 30);
    } })));
  };
  show();
}
// --- transfer window ---
function openWindow(ev) {
  if (!ev.offers) { ev.offers = genOffers(ev.w); ev.sponsors = genSponsorOffers(); if (ev.offers.some(o => o.type === 'perm')) post('rumor', 'TransferInsider', `🚨 ${ev.offers.filter(o => o.type === 'perm').length} club(s) have made contact over ${P.name}.`); save(); }
  const free = P.contract.years <= 0, c = contractClub(), cur = myClub();
  const iconic = [7, 9, 10].filter(n => canClaim(cur, n));
  const offerHTML = ev.offers.length ? ev.offers.map(o => { const oc = G.clubs[o.club], lg = G.leagues[oc.cc + oc.tier];
    return `<div class="offer"><div class="of-h">${crest(teamOfClub(oc.id), 36)}<div><b>${esc(oc.name)}</b><small>${esc(lg.name)} · ${COUNTRIES[oc.cc].name} · STR ${oc.str}</small></div><span class="chip ${o.type === 'loan' ? 'chip-sky' : o.type === 'ext' ? 'chip-sun' : ''}">${o.type === 'loan' ? 'Loan' : o.type === 'ext' ? 'New contract' : o.home ? '🏠 Boyhood club' : 'Transfer'}</span></div>
      <div class="of-m"><span>Role <b>${esc(o.type === 'loan' ? 'Starter (guaranteed)' : o.role)}</b></span><span>Wage <b>${money(o.wage)}/wk</b></span><span>${o.type === 'loan' ? (o.years === 0.5 ? '6 months' : '1 season') : o.years + ' yrs'}</span>${o.fee ? `<span>Fee <b>${money(o.fee)}</b></span>` : ''}</div>
      <div class="of-s ${o.ok ? 'ok' : 'no'}">${esc(o.why)}</div>
      <div class="row2"><button class="btn btn-small btn-sun" data-neg="${o.id}" ${o.ok || P.transferReq ? '' : 'disabled'}>${o.type === 'loan' ? 'Accept loan' : 'Negotiate'}</button><button class="btn btn-small" data-dec="${o.id}">Decline</button></div></div>`; }).join('')
    : '<p class="muted">No offers this window. Keep performing — scouts are watching.</p>';
  const spHTML = (ev.sponsors || []).map(s => `<div class="offer" style="border-color:${s.color}"><div class="of-h"><b style="color:${s.color}">${esc(s.brand)}</b><span class="chip">Boot deal</span></div><div class="of-m"><span>${money(s.base)}/season</span><span>${money(s.goal)}/goal</span><span>${money(s.assist)}/assist</span><span>${s.years} seasons</span></div><div class="row2"><button class="btn btn-small btn-sun" data-sp="${s.id}">Sign</button></div></div>`).join('');
  setScreen(`<div class="win"><div class="eyebrow">${ev.w === 'jan' ? 'January' : 'Summer'} transfer window · ${seasonLabel(G.year)}</div><h1 class="h1">Transfer window</h1>
    <div class="card"><div class="kv"><span>Contract</span><b>${esc(c.name)} · ${P.contract.years} yr${P.contract.years === 1 ? '' : 's'} left</b></div><div class="kv"><span>Wage</span><b>${money(P.contract.wage)}/wk</b></div><div class="kv"><span>Role</span><b>${esc(P.status)}</b></div><div class="kv"><span>Value</span><b>${money(valueOf(pOvr(), P.age))}</b></div></div>
    ${free ? '<div class="note hot">Your contract has run out. Sign with a club before the window closes.</div>' : ''}
    <h3 class="h3">Offers</h3>${offerHTML}
    ${spHTML ? `<h3 class="h3">Boot brands</h3>${spHTML}` : ''}
    ${!free && iconic.length ? `<h3 class="h3">Shirt number</h3><div class="chips">${iconic.map(n => `<button class="chip-btn" data-num="${n}">Take #${n}</button>`).join('')}</div>` : ''}
    <div class="row2"><button class="btn ${P.transferReq ? 'btn-hot' : ''}" id="wReq">${P.transferReq ? 'Withdraw request' : 'Request transfer'}</button><button class="btn btn-sun" id="wClose" ${free ? 'disabled' : ''}>Close window</button></div></div>`);
  document.querySelectorAll('[data-neg]').forEach(b => (b.onclick = () => negotiate(ev, ev.offers.find(o => o.id === b.dataset.neg))));
  document.querySelectorAll('[data-dec]').forEach(b => (b.onclick = () => { ev.offers = ev.offers.filter(o => o.id !== b.dataset.dec); save(); openWindow(ev); }));
  document.querySelectorAll('[data-sp]').forEach(b => (b.onclick = () => { const s = ev.sponsors.find(x => x.id === b.dataset.sp); P.sponsor = { brand: s.brand, color: s.color, base: s.base, goal: s.goal, assist: s.assist, gb: s.gb, left: s.years }; P.boots.color = s.color; P.money += Math.round(s.base / 2); P.earnings += Math.round(s.base / 2);
    ev.sponsors = []; post('club', s.brand + 'Football', `Welcome to the family, ${P.name}. 👟 New boots drop this week.`); toast(`Signed with ${s.brand}`); save(); PANELS.sponsor(); }));
  document.querySelectorAll('[data-num]').forEach(b => (b.onclick = () => { claimNumber(cur, +b.dataset.num); announce({ kind: 'num', club: cur.id, title: `Takes the #${P.num} shirt`, sub: 'Squad role: ' + P.status }); post('club', cur.short + 'Official', `🔟 ${P.name} will wear #${P.num} from now on.`); save(); openWindow(ev); }));
  $('#wReq').onclick = () => { P.transferReq = !P.transferReq; if (P.transferReq) { G.mood.unity = clamp(G.mood.unity - 10, 10, 95); ev.offers = ev.offers.concat(genOffers(ev.w).filter(o => o.type === 'perm').slice(0, 2)); ev.offers.forEach(o => { if (o.type === 'perm') { o.ok = true; o.why = 'Transfer request in'; } }); } save(); openWindow(ev); };
  $('#wClose').onclick = () => { if (P.contract.years <= 0) return; nextIdx(); };
}
function negotiate(ev, of) {
  if (!of) return;
  if (of.type === 'loan') { applyMove(of, { years: 1, wage: P.contract.wage, clause: P.contract.clause }); ev.offers = []; save(); openWindow(ev); return; }
  const c = G.clubs[of.club], val = valueOf(pOvr(), P.age);
  const t = { years: Math.min(5, Math.max(1, Math.round(of.years))), wm: 1, cm: 0, num: null };
  const nums = [7, 9, 10].filter(n => !numberHolder(c, n) || (pOvr() > numberHolder(c, n).ovr + 1 && P.rep >= 45 && roleIdx(of.role) >= 3));
  const chanceOf = () => clamp(0.92 - Math.max(0, t.wm - 1) * 1.6 + (t.wm < 1 ? (1 - t.wm) * 0.6 : 0) - (t.cm === 0 ? 0.1 : t.cm === 2 ? 0.03 : 0) + (P.rep - 40) / 300 - (P.age >= 31 && t.years > 2 ? 0.25 : 0) - (t.num ? 0.06 : 0), 0.03, 0.98);
  const draw = () => {
    const p = Math.round(chanceOf() * 100);
    modal(`<div class="nego"><div class="eyebrow">${of.type === 'ext' ? 'New contract' : 'Transfer talks'} · ${esc(c.name)}</div><h2>Your terms</h2>
      <label>Length</label><div class="chips">${[1, 2, 3, 4, 5].map(y => `<button class="chip-btn ${t.years === y ? 'on' : ''}" data-y="${y}">${y} yr${y > 1 ? 's' : ''}</button>`).join('')}</div>
      <label for="ngW">Wage: <b id="ngWl">${money(Math.round(of.wage * t.wm / 50) * 50)}/wk</b></label><input type="range" id="ngW" min="80" max="150" value="${Math.round(t.wm * 100)}">
      <label>Release clause</label><div class="chips">${[[0, 'None'], [2, '2× value'], [3, '3× value'], [5, '5× value']].map(([m, l]) => `<button class="chip-btn ${t.cm === m ? 'on' : ''}" data-c="${m}">${l}</button>`).join('')}</div>
      ${nums.length ? `<label>Shirt number</label><div class="chips"><button class="chip-btn ${!t.num ? 'on' : ''}" data-n="0">Any</button>${nums.map(n => `<button class="chip-btn ${t.num === n ? 'on' : ''}" data-n="${n}">#${n}</button>`).join('')}</div>` : ''}
      <div class="odds" id="ngOdds">${oddsHTML(p)}</div></div>`,
      [{ t: 'Submit offer', cls: 'btn-sun', keep: true, f: submit }, { t: 'Walk away', f: () => openWindow(ev) }]);
    document.querySelectorAll('#modal [data-y]').forEach(b => (b.onclick = () => { t.years = +b.dataset.y; draw(); }));
    document.querySelectorAll('#modal [data-c]').forEach(b => (b.onclick = () => { t.cm = +b.dataset.c; draw(); }));
    document.querySelectorAll('#modal [data-n]').forEach(b => (b.onclick = () => { t.num = +b.dataset.n || null; draw(); }));
    $('#ngW').oninput = e => { t.wm = +e.target.value / 100; $('#ngWl').textContent = money(Math.round(of.wage * t.wm / 50) * 50) + '/wk'; $('#ngOdds').innerHTML = oddsHTML(Math.round(chanceOf() * 100)); };
  };
  const oddsHTML = p => `<span>Agent's read</span>${bar(p, 100, p >= 70 ? 'b-grass' : p >= 40 ? 'b-sun' : 'b-hot')}<b>${p}%</b>`;
  const submit = () => {
    const ok = chance(chanceOf()); $('#modal').hidden = true; $('#modal').innerHTML = '';
    if (ok) {
      applyMove(of, { years: t.years, wage: Math.round(of.wage * t.wm / 50) * 50, clause: t.cm ? Math.round(val * t.cm / 100000) * 100000 : 0, num: t.num });
      if (of.type !== 'ext') ev.offers = []; else ev.offers = ev.offers.filter(o => o.id !== of.id);
      save(); openWindow(ev);
    } else if (chance(0.4)) { ev.offers = ev.offers.filter(o => o.id !== of.id); toast(`${c.name} walked away from talks`); save(); openWindow(ev); }
    else { toast(`${c.name} rejected those terms — try again`); draw(); }
  };
  draw();
}
// --- summer, tournaments, season end, retirement ---
function showSummer() {
  const s = G.summary || {}, c = myClub();
  const items = [];
  if (s.loanBack) items.push(`<p>✈️ Your loan is over. Back at ${esc(c.name)} as <b>${esc(P.status)}</b>.</p>`);
  (s.stadium || []).forEach(x => items.push(`<p>🏗 ${esc(x.club)} open a new ${esc(x.stand)} at ${esc(x.stad)}: ${x.from.toLocaleString()} → <b>${x.to.toLocaleString()}</b> seats.</p>`));
  if (s.captain) items.push(`<p>Ⓒ <b>You've been named club captain.</b> You'll lift any trophy first and can shout instructions in matches.</p>`);
  if (P.contract.years <= 0) items.push('<p class="note hot">Your contract has expired. Find a new club in the summer window.</p>');
  else if (P.contract.years === 1) items.push('<p>⏳ One year left on your contract. Expect extension talks.</p>');
  setScreen(`<div class="summer"><div class="eyebrow">Summer ${G.year}</div><h1 class="h1">${seasonLabel(G.year)} begins</h1>
    <h3 class="h3">New ${esc(c.name)} kit · sponsor ${esc(c.kit.sp)}</h3><div class="kits">${s.kitOld && contractClub().id === c.id ? `<figure>${kitSVG(s.kitOld, { back: true, name: P.last, num: P.num, w: 110 })}<figcaption>Last season</figcaption></figure>` : ''}<figure>${kitSVG(c.kit, { back: true, name: P.last, num: P.num, w: 130 })}<figcaption>${seasonLabel(G.year)}</figcaption></figure></div>
    ${items.join('')}<p class="muted">Age ${P.age} · OVR ${pOvr()} · ${esc(P.status)}</p><button class="btn btn-sun" id="smGo">Continue</button></div>`);
  if (s.captain) announce({ kind: 'cap', club: c.id, title: 'Named club captain', sub: 'Armband holder' });
  $('#smGo').onclick = () => nextIdx();
}
function tournStep() {
  let T = G.tourn || initTourn();
  if (!T.qualified || !T.called) {
    if (!T.done) simTournament(T);
    if (!T.finished) { T.finished = true; tournFinish(T); }
    modal(`<div class="tc"><div class="eyebrow">${esc(T.name)} ${T.y}</div><h2>${!T.qualified ? `${esc(NATIONS[P.nat].n)} didn't qualify` : 'Not selected'}</h2><p>${T.qualified ? `${esc(NATIONS[P.nat].n)} result: <b>${esc(T.out)}</b>. Keep improving to make the next squad.` : 'The nation watches from home this summer.'}</p></div>`, [{ t: 'Continue', cls: 'btn-sun', f: () => nextIdx() }]);
    save(); return;
  }
  if (T.done) {
    const items = T.finished ? [] : tournFinish(T); T.finished = true;
    if (T.won) celebrate(T.name);
    modal(`<div class="tc">${trophySVG(T.kind, 80)}<div class="eyebrow">${esc(T.name)} ${T.y}</div><h2>${T.won ? 'CHAMPIONS!' : 'Out: ' + esc(T.out)}</h2><p>${T.rs.length} apps · ${T.myG} goals · ${T.myA} assists · avg ${fmt1(avg(T.rs))}</p>${items.map(i => `<p>${esc(i)}</p>`).join('')}</div>`, [{ t: 'Continue', cls: 'btn-sun', f: () => nextIdx() }]);
    save(); return;
  }
  T.cur = T.cur || tournOpp(T);
  const last = T.stage === T.stages.length - 1;
  const fx = mkFx({ cat: 'intl', label: T.name + ' ' + T.y, sub: T.stages[T.stage], hNat: P.nat, aNat: T.cur, neutral: true, ko: T.stage >= 3, final: last, big: T.stage >= 3 });
  fx.tourn = true; fx.cap = 70000; fx.atm = clamp(fx.atm + 20, 0, 100);
  const sel = T.start ? { role: 'start' } : { role: 'sub', start: randi(55, 75) };
  openPrematch(fx, sel);
}
function seasonEndFlow() {
  if (!G.endSum) { G.endSum = seasonEnd(); save(); }
  const s = G.endSum, lg = G.leagues[s.lid];
  const items = s.items.map(i => `<div class="aw">${trophySVG({ league: 'league', promo: 'promo', boot: 'boot', tots: 'tots', pots: 'pots', ypy: 'ypy', ball: 'ball' }[i.ic] || 'cup', 40)}<span>${esc(i.t)}${i.cap ? ' — lifted first as captain' : ''}</span></div>`).join('');
  const t = seasonTotals(G.year, ['league', 'cup', 'cont', 'intl']);
  const tab = G.lastTab[lg.id], z = (id, i) => (lg.tier === 1 && i >= tab.length - 2 ? 'rel' : lg.tier === 2 && i < 2 ? 'pro' : '');
  if (s.items.some(i => i.ic === 'league' || i.ic === 'ball')) celebrate('season');
  setScreen(`<div class="end"><div class="eyebrow">${seasonLabel(s.y)} review</div><h1 class="h1">${ord(s.pos)} in the ${esc(lg.name)}</h1>
    <div class="statgrid"><div><span>Apps</span><b>${t.ap}</b></div><div><span>Goals</span><b>${t.g}</b></div><div><span>Assists</span><b>${t.a}</b></div><div><span>Avg rating</span><b>${t.ap ? fmt1(t.rs / t.ap) : '–'}</b></div></div>
    <h3 class="h3">Final table</h3><div class="tbl-wrap"><table class="tbl"><tbody>${tab.map((id, i) => { const r = lg.tab[id] || { pts: 0, gf: 0, ga: 0 }; return `<tr class="${id === P.clubId ? 'me' : ''} ${z(id, i)}"><td>${i + 1}</td><td class="l">${esc(G.clubs[id].name)}</td><td>${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`; }).join('')}</tbody></table></div>
    <h3 class="h3">Awards &amp; honours</h3>${items || '<p class="muted">No individual honours this season.</p>'}
    <div class="card"><div class="kv"><span>Golden Boot</span><b>${esc(s.boot.n)} · ${s.boot.v}</b></div><div class="kv"><span>Golden Ball</span><b>${esc(s.gb.winner ? s.gb.winner.n : '')}</b></div><div class="kv"><span>Your Golden Ball ranking</span><b>${s.gb.nom ? ord(s.gb.rank) : 'Not nominated'}</b></div></div>
    <button class="btn btn-sun" id="enGo">Continue to development</button></div>`);
  $('#enGo').onclick = devFlow;
}
function devFlow() {
  if (!G.endDev) { G.endDev = seasonDevelopment(); save(); }
  const d = G.endDev, canRetire = P.age >= 34, forced = P.age >= 40;
  const diffs = Object.entries(d.diff).map(([k, v]) => `<span class="chip ${v > 0 ? 'chip-sun' : 'chip-hot'}">${ATTR_NAME[k]} ${v > 0 ? '+' : ''}${v}</span>`).join('');
  const phase = P.age <= 24 ? 'Still growing physically.' : P.age <= 29 ? 'Physical peak.' : P.age <= 32 ? 'Pace starting to fade — think about a deeper role.' : 'Veteran years. Composure and passing still improve; pace and power fall.';
  setScreen(`<div class="end"><div class="eyebrow">Summer · birthday</div><h1 class="h1">You're ${P.age}</h1><p>${phase}</p>
    <div class="statgrid"><div><span>OVR before</span><b>${d.o0}</b></div><div><span>OVR now</span><b>${d.o1}</b></div><div><span>Seasons at club</span><b>${clubTot(P.clubId).seasons}</b></div><div><span>Contract left</span><b>${Math.max(0, P.contract.years - 1)} yrs</b></div></div>
    <h3 class="h3">Ageing changes</h3><div class="chips">${diffs || '<span class="muted">No physical changes this summer.</span>'}</div>
    ${canRetire ? `<div class="note">${forced ? 'At 40, it is time to hang up the boots.' : 'You can announce your retirement now, or keep going another season.'}${Object.values(P.clubTot).some(t => t.seasons >= 10) ? ' You have earned a testimonial match.' : ''}</div>` : ''}
    <div class="row2">${!forced ? '<button class="btn btn-sun" id="dvGo">Start the summer</button>' : ''}${canRetire ? '<button class="btn btn-hot" id="dvRet">Retire</button>' : ''}</div></div>`);
  if (!forced) $('#dvGo').onclick = () => { rollover(); G.endSum = G.endDev = null; save(); renderHub(); };
  if (canRetire) $('#dvRet').onclick = retire;
}
function retire() {
  P.retired = true; G.endSum = G.endDev = null;
  const best = Object.entries(P.clubTot).filter(([id]) => G.clubs[id]).sort((a, b) => b[1].seasons - a[1].seasons)[0];
  if (best && best[1].seasons >= 10) {
    const cid = best[0]; P.clubId = cid;
    const fx = mkFx({ cat: 'friendly', label: 'Testimonial match', sub: 'A night for ' + P.name, h: cid, a: Object.keys(G.clubs).find(id => id !== cid), testimonial: true });
    fx.away = fx.opp = { name: 'All-Star XI', short: 'ASX', col: ['#141414', '#ffd23f'], kit: { pat: 'sash', p: '#141414', s: '#ffd23f', sp: '', cl: 'v' }, str: 78, city: 'World' };
    fx.testimonial = true; fx.atm = 100; fx.derby = false; fx.rivalry = 0; fx.hostile = false;
    save(); openPrematch(fx, { role: 'start' }); return;
  }
  careerOver();
}
function careerOver() {
  G.over = true; save();
  const t = careerTotals(['league', 'cup', 'cont', 'intl']), clubs = [...new Set(P.hist.map(r => r.cn))];
  const held = []; Object.values(G.clubs).forEach(c => Object.entries(c.rec).forEach(([k, r]) => { if (r.me) held.push(`${c.name} ${k}`); })); Object.values(G.leagues).forEach(l => Object.entries(l.rec).forEach(([k, r]) => { if (r.n === P.name) held.push(`${l.name} ${k}`); }));
  const balls = P.trophies.filter(x => x.t === 'ball').length;
  setScreen(`<div class="end"><div class="eyebrow">Career complete</div><h1 class="h1">${esc(P.name)}</h1><p>${G.year - 2026 + 1} season${G.year === 2026 ? '' : 's'} · ${clubs.map(esc).join(' → ')}</p>
    <div class="statgrid"><div><span>Apps</span><b>${t.ap}</b></div><div><span>Goals</span><b>${t.g}</b></div><div><span>Assists</span><b>${t.a}</b></div><div><span>Caps</span><b>${P.intl.caps}</b></div><div><span>Trophies</span><b>${P.trophies.length}</b></div><div><span>Golden Balls</span><b>${balls}</b></div></div>
    <h3 class="h3">Records you hold</h3><p>${held.length ? held.map(esc).join(' · ') : 'None'}</p>
    <div class="cabinet">${P.trophies.slice(-12).map(x => `<div class="trophy">${trophySVG(x.t, 44)}<b>${esc(x.n)}</b><span>${x.y}</span></div>`).join('')}</div>
    <div class="row2"><button class="btn" data-p="history">Career history</button><button class="btn btn-sun" id="coNew">New career</button></div></div>`);
  document.querySelectorAll('[data-p]').forEach(b => (b.onclick = () => PANELS[b.dataset.p]()));
  $('#coNew').onclick = () => { wipeSave(); renderNewCareer(); };
}
