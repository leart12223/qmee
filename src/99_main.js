// ---------- save, title, new career, boot ----------
const SAVE_KEY = 'a2l-career-v1';
function save() {
  if (!G || !G.me) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); }
  catch (e) { try { G.feed.forEach(p => (p.img = null)); localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (_) {} }
}
function load() { try { const s = localStorage.getItem(SAVE_KEY); if (!s) return false; const g = JSON.parse(s); if (!g || !g.me) return false; G = g; P = G.me; return true; } catch (e) { return false; } }
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
function wipeSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} G = null; P = null; }

function renderTitle() {
  const has = hasSave();
  setScreen(`<div class="title">
    <svg class="title-pitch" viewBox="0 0 320 170" aria-hidden="true"><rect x="0" y="0" width="320" height="170" rx="14" fill="var(--grass)"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${i * 40}" y="0" width="20" height="170" fill="var(--grass2)"/>`).join('')}
      <g fill="none" stroke="rgba(255,255,255,.85)" stroke-width="2"><rect x="10" y="10" width="300" height="150" rx="2"/><line x1="160" y1="10" x2="160" y2="160"/><circle cx="160" cy="85" r="24"/><rect x="10" y="45" width="40" height="80"/><rect x="270" y="45" width="40" height="80"/></g>
      <path d="M60 130 Q150 30 286 72" fill="none" stroke="var(--sun)" stroke-width="3" stroke-dasharray="6 6"/><circle cx="286" cy="72" r="6" fill="#fff" stroke="#111"/></svg>
    <h1 class="logo">Academy<br><span>to</span> Legend</h1>
    <p class="lede">A football career that starts at 16 in the U21s and ends with a testimonial. Swipe-to-shoot highlights, real transfer windows, and every season on record.</p>
    ${has ? '<button class="btn btn-sun wide" id="tCont">Continue career</button>' : ''}
    <button class="btn wide ${has ? '' : 'btn-sun'}" id="tNew">New career</button>
    <p class="fine tc">All clubs, players, brands and awards are fictional.</p></div>`);
  if (has) $('#tCont').onclick = () => { SFX.init(); if (load()) renderHub(); else renderNewCareer(); };
  $('#tNew').onclick = () => { SFX.init(); renderNewCareer(); };
}
function renderNewCareer() {
  genWorld(); P = null;
  const st = { first: pick(COUNTRIES.ENG.first), last: pick(COUNTRIES.ENG.last), nat: 'ENG', pos: 'ST', club: null, mode: 'natural', boot: '#111111', hl: 'full' };
  const draw = () => {
    const clubs = Object.values(G.clubs).filter(c => c.cc === st.nat).sort((a, b) => a.tier - b.tier || b.base - a.base);
    if (!st.club || G.clubs[st.club].cc !== st.nat) st.club = clubs.filter(c => c.tier === 2)[0].id;
    const clubRow = c => `<button class="club-pick ${st.club === c.id ? 'on' : ''}" data-club="${c.id}">${crest(teamOfClub(c.id), 30)}<span><b>${esc(c.name)}</b><small>${esc(c.stad.name)} · ${c.stad.cap.toLocaleString()}</small></span><em>${c.base}</em></button>`;
    setScreen(`<div class="newc"><div class="eyebrow">New career</div><h1 class="h1">Who are you?</h1>
      <div class="row2"><div><label for="ncF">First name</label><input id="ncF" value="${esc(st.first)}" maxlength="16" autocomplete="off"></div><div><label for="ncL">Last name</label><input id="ncL" value="${esc(st.last)}" maxlength="18" autocomplete="off"></div></div>
      <label>Nationality</label><div class="chips">${Object.keys(COUNTRIES).map(cc => `<button class="chip-btn ${st.nat === cc ? 'on' : ''}" data-nat="${cc}">${COUNTRIES[cc].name}</button>`).join('')}</div>
      <label>Position</label><div class="chips">${Object.keys(POS_W).map(p => `<button class="chip-btn ${st.pos === p ? 'on' : ''}" data-pos="${p}">${p} · ${POS_NAME[p]}</button>`).join('')}</div>
      <label>Boyhood club</label><p class="fine">Start in the second tier to climb the pyramid, or join a giant's academy and fight for minutes. Number = club strength.</p>
      <div class="club-list"><div class="cl-h">${esc(COUNTRIES[st.nat].lg[0])}</div>${clubs.filter(c => c.tier === 1).map(clubRow).join('')}<div class="cl-h">${esc(COUNTRIES[st.nat].lg[1])}</div>${clubs.filter(c => c.tier === 2).map(clubRow).join('')}</div>
      <label>Progression</label><div class="chips"><button class="chip-btn ${st.mode === 'natural' ? 'on' : ''}" data-mode="natural">Natural match growth</button><button class="chip-btn ${st.mode === 'tree' ? 'on' : ''}" data-mode="tree">Skill tree</button></div>
      <p class="fine">${st.mode === 'natural' ? 'Attributes improve from what you actually do in matches and training.' : 'Earn skill points from ratings, goals and assists, then spend them yourself.'}</p>
      <label>Highlights per match</label><div class="chips"><button class="chip-btn ${st.hl === 'full' ? 'on' : ''}" data-hl="full">Full · 7–10</button><button class="chip-btn ${st.hl === 'short' ? 'on' : ''}" data-hl="short">Short · 3–5</button></div>
      <label>Boots</label><div class="sw">${BOOT_COLORS.slice(0, 6).map(c => `<button class="swatch ${st.boot === c ? 'on' : ''}" style="background:${c}" data-boot="${c}" aria-label="Boot colour ${c}"></button>`).join('')}</div>
      <button class="btn btn-sun wide" id="ncGo">Sign your scholarship</button><button class="btn btn-ghost wide" id="ncBack">Back</button></div>`);
    $('#ncF').oninput = e => (st.first = e.target.value.trim() || 'Alex');
    $('#ncL').oninput = e => (st.last = e.target.value.trim() || 'Rowan');
    const bind = (attr, key) => document.querySelectorAll(`[data-${attr}]`).forEach(b => (b.onclick = () => { st[key] = b.dataset[attr]; if (attr === 'nat') { st.first = pick(COUNTRIES[st.nat].first); st.last = pick(COUNTRIES[st.nat].last); } const y = window.scrollY; draw(); window.scrollTo(0, y); }));
    bind('nat', 'nat'); bind('pos', 'pos'); bind('club', 'club'); bind('mode', 'mode'); bind('hl', 'hl'); bind('boot', 'boot');
    $('#ncGo').onclick = () => startCareer(st);
    $('#ncBack').onclick = () => { G = null; renderTitle(); };
  };
  draw();
}
function startCareer(st) {
  createPlayer({ first: st.first, last: st.last, nat: st.nat, pos: st.pos, clubId: st.club, mode: st.mode, boot: st.boot });
  G.settings.hl = st.hl;
  const c = G.clubs[st.club], same = Object.values(G.clubs).filter(x => x.cc === c.cc && x.id !== c.id && x.tier === c.tier);
  const derby = same.sort((a, b) => Math.abs(a.base - c.base) - Math.abs(b.base - c.base))[randi(0, 2)];
  G.rival[derby.id] = 55;
  setupCups(); setupConts();
  G.season = { events: buildSeasonEvents(true), idx: 0 };
  post('news', 'PitchsideNews', `${c.name} vs ${derby.name}: the derby that splits the region. Tickets already sold out. 🔥`);
  post('club', c.short + 'Official', `✍️ ${P.name}, 16, signs an academy scholarship. Welcome to ${c.name}!`);
  save(); renderHub();
  announce({ kind: 'academy', club: c.id, title: 'Signs academy scholarship', sub: 'U21 / Reserves', years: 3 });
}
function boot(data) {
  if (data && data.G && data.G.me) { G = data.G; P = G.me; renderHub(); return; }
  renderTitle();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
try { if (window.claude && window.claude.hot && typeof window.claude.hot.snapshot === 'function') window.claude.hot.snapshot(() => ({ G })); } catch (e) {}
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(boot); else boot((window.claude && window.claude.hot && window.claude.hot.data) || {});
