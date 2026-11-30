// ================= POLISH: transitions, cinematic battle entry/exit, combat feedback =================
// Design rules:
//  - Screens still swap instantly (all game code keeps working on the new DOM straight away). Only the visuals animate:
//    the outgoing screen becomes an inert "ghost" copy (no ids, no clicks) that animates out while the new one animates in.
//  - Direction carries meaning: forward slides in from the right, back from the left, room-to-room zooms, results rise.
//  - Re-rendering the same screen (buying in a shop, toggling a chip) does not replay the entrance.
//  - Nothing blocks input or delays gameplay. Reduced-motion users get simple, short fades.
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => RM.matches;
let NAV = { dir: 'fwd' };
const BACK_RX = /(^|\b)(back|leave|return|close|cancel|title screen|done)(\b|$)|‹/i;
function navFrom(el) {
  if (!el) return { dir: 'fwd' };
  if (el.closest && el.closest('.map') && el.dataset && el.dataset.node) { const r = el.getBoundingClientRect(); return { dir: 'zoom', ox: r.left + r.width / 2, oy: r.top + r.height / 2 }; }
  const t = ((el.id || '') + ' ' + (el.textContent || '')).trim();
  if (/^(stClose|bkBack|shLeave|trGo|reHub|toTitle)$/.test(el.id) || BACK_RX.test(t)) return { dir: 'back' };
  return { dir: 'fwd' };
}
// one place where every click passes: remember its direction, give instant feedback
on = function (id, f) { const e = document.getElementById(id); if (e) e.onclick = () => { NAV = navFrom(e); SFX.init(); SFX.click(); f(); }; };
onAll = function (sel, f) { document.querySelectorAll(sel).forEach(e => (e.onclick = () => { NAV = navFrom(e); SFX.init(); SFX.click(); f(e); })); };

const sigOf = el => { if (!el || el.hidden) return ''; const f = el.querySelector(':scope > *'), h = el.querySelector('.h1, h1, h2'); return (f ? f.className : '') + '|' + (h ? h.textContent.trim() : ''); };
function clearGhosts() { document.querySelectorAll('.ghost').forEach(g => g.remove()); }
// copy a screen into an inert overlay that can animate away
function makeGhost(el, z) {
  if (!el || el.hidden || !el.firstElementChild || reduced()) return null;
  const r = el.getBoundingClientRect(); if (r.height < 4) return null;
  const g = el.cloneNode(true); g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
  g.querySelectorAll('[data-up],[data-node],[data-buy],[data-rg]').forEach(n => { for (const k in n.dataset) delete n.dataset[k]; });
  const src = el.querySelectorAll('canvas'), dst = g.querySelectorAll('canvas'); dst.forEach((c, i) => { try { c.getContext('2d').drawImage(src[i], 0, 0); } catch (e) {} });
  g.querySelectorAll('.stg').forEach(n => n.classList.remove('stg')); g.querySelectorAll('[class*="enter-"]').forEach(n => n.classList.remove('enter-fwd', 'enter-back', 'enter-zoom', 'enter-rise', 'enter-fade'));
  g.className = (el.className || '').replace(/\benter-\w+|\bscr-opening\b/g, '') + ' ghost'; g.hidden = false; g.setAttribute('aria-hidden', 'true'); g.inert = true;
  Object.assign(g.style, { position: 'fixed', top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: el.id === 'scr' ? r.height + 'px' : 'auto', margin: '0', zIndex: z || 45, pointerEvents: 'none', overflow: 'hidden' });
  document.body.appendChild(g); return g;
}
function ghostOut(g, kind, nav) {
  if (!g) return; const cls = kind === 'zoom' ? 'g-zoom' : kind === 'back' ? 'g-back' : kind === 'drop' ? 'g-drop' : kind === 'fade' ? 'g-fade' : 'g-fwd';
  if (kind === 'zoom' && nav && nav.ox != null) g.style.transformOrigin = `${nav.ox - parseFloat(g.style.left)}px ${nav.oy - parseFloat(g.style.top)}px`;
  g.classList.add(cls); const kill = () => g.remove(); g.addEventListener('animationend', kill, { once: true }); setTimeout(kill, 700);
}
// staggered entrance for the parts of a screen
const STAGGER = ':scope > * > .eyebrow, :scope > * > .h1, :scope > * > h1, .ucard, .act, .card, .region, .gitem, .node, .track, .pstep, .race, .charc, .statgrid > div, .mrow, .ware, .lorecard, .dbar, .branch, .chestc, .actions > *, .cards > *';
function staggerIn(root) {
  if (reduced() || !root) return;
  const seen = new Set(); let i = 0;
  root.querySelectorAll(STAGGER).forEach(el => { if (i >= 16 || seen.has(el) || el.closest('.ghost')) return; for (const s of seen) if (s.contains(el)) return; seen.add(el); el.style.setProperty('--i', i++); el.classList.remove('stg'); void el.offsetWidth; el.classList.add('stg'); });
}
function enterAnim(el, dir) { const cls = 'enter-' + dir; el.classList.remove('enter-fwd', 'enter-back', 'enter-zoom', 'enter-rise', 'enter-fade'); void el.offsetWidth; el.classList.add(cls); }

{ const sa = setApp; setApp = function (html) {
  const a = $('#app'), oldSig = sigOf(a), nav = NAV; NAV = { dir: 'fwd' };
  clearGhosts(); const g = !a.hidden ? makeGhost(a, 45) : null;
  sa(html);
  if (g && oldSig && oldSig === sigOf(a)) { g.remove(); return; } // same screen redrawn: no entrance
  const dir = nav.dir === 'zoom' ? 'zoom' : nav.dir === 'rise' ? 'rise' : nav.dir === 'back' ? 'back' : 'fwd';
  ghostOut(g, dir === 'rise' ? 'fade' : dir, nav);
  enterAnim(a, dir); Promise.resolve().then(() => staggerIn(a)); }; }
{ const ss = setScr; setScr = function (html) {
  const s = $('#scr'), open = !s.hidden && s.firstElementChild, oldSig = sigOf(s), nav = NAV; NAV = { dir: 'fwd' };
  ss(html);
  if (open && oldSig === sigOf(s)) return;
  if (!open) { if (!reduced()) { s.classList.remove('scr-opening'); void s.offsetWidth; s.classList.add('scr-opening'); clearTimeout(s._ot); s._ot = setTimeout(() => s.classList.remove('scr-opening'), 500); } }
  else enterAnim(s.firstElementChild, nav.dir === 'back' ? 'back' : 'fwd');
  Promise.resolve().then(() => staggerIn(s)); }; }
{ const cs = closeStation; closeStation = function () { const s = $('#scr'); clearGhosts(); const g = makeGhost(s, 41); cs(); ghostOut(g, 'drop'); }; }
{ const hs = hideScreens; hideScreens = function () { const a = $('#app'), nav = NAV; NAV = { dir: 'fwd' }; clearGhosts(); const g = !a.hidden ? makeGhost(a, 35) : null; hs(); ghostOut(g, nav.dir === 'zoom' ? 'zoom' : 'fade', nav); }; }

// ----- battle entry: a short cinematic that never blocks input -----
function roomLabel(cfg) {
  const A = AREAS[cfg.area] || {}, B = cfg.boss && BOSSES[cfg.boss];
  if (cfg.room === 'hub') return null;
  if (B) return { eye: B.trial ? 'Trial' : B.rival ? 'Rival' : cfg.room === 'boss' ? 'Boss' : 'Duel', main: B.n, sub: B.t, boss: true, col: B.col2 === '#111111' ? '#ffffff' : B.col2 };
  const m = { combat: 'Battle', elite: 'Elite Battle', endless: 'The Rift', practice: 'Practice', intro: 'First Steps', trial: 'Trial' };
  return { eye: m[cfg.room] || 'Battle', main: A.n || cfg.label || '', sub: R && R.acts && !R.endless ? `Act ${R.act + 1} · ${ACT_NAMES[R.act] || ''}` : '', col: cfg.room === 'elite' ? '#ffc24a' : '#ff5470' };
}
function battleFx(cls, html, ms) { const B = $('#battle'); if (!B) return null; B.querySelectorAll('.' + cls.split(' ')[0]).forEach(n => n.remove()); const d = document.createElement('div'); d.className = cls; d.innerHTML = html || ''; B.appendChild(d); setTimeout(() => d.remove(), ms); return d; }
function screenFlash(col, strength = 0.6, ms = 260) { if (!E || reduced()) return; const d = battleFx('bflash', '', ms + 50); if (d) { d.style.setProperty('--fc', col); d.style.setProperty('--fa', strength); d.style.animationDuration = ms + 'ms'; } }
{ const sb = startBattle; startBattle = function (cfg) {
  sb(cfg); if (!E) return;
  const bc = $('#bcv'); if (bc) bc.classList.remove('defeat');
  if (cfg.room === 'hub') { battleFx('bfade', '', 500); return; }
  const L = roomLabel(cfg); if (!L) return;
  if (reduced()) { battleFx('bfade quick', '', 260); return; }
  E.zoomP = Math.max(E.zoomP || 0, L.boss ? 0.26 : 0.18);
  battleFx('bintro' + (L.boss ? ' boss' : ''), `<div class="bi-bar t"></div><div class="bi-bar b"></div><div class="bi-iris"></div><div class="bi-title" style="--lc:${L.col}"><small>${esc(L.eye)}</small><b>${esc(L.main)}</b>${L.sub ? `<em>${esc(L.sub)}</em>` : ''}</div>`, L.boss ? 1900 : 1500);
}; }
// ----- battle exit: victory slows time and fades to the next screen; defeat drains the colour -----
{ const eb = endBattle; endBattle = function (won) {
  if (!E || E.done) return eb(won); const room = E.cfg.room;
  if (room !== 'hub') {
    NAV = { dir: 'rise' };
    if (!reduced()) {
      if (won) { E.slowT = Math.max(E.slowT || 0, 0.45); const bossRoom = !!E.cfg.boss; if (!bossRoom && room !== 'practice') battleFx('bresult win', `<b>${room === 'endless' ? 'Survived' : room === 'elite' ? 'Elite defeated' : 'Room cleared'}</b>`, 1400); battleFx('bfadeout', '', 1300); }
      else { const bc = $('#bcv'); if (bc) bc.classList.add('defeat'); battleFx('bresult lose', '', 1700); battleFx('bfadeout slow', '', 1600); }
    }
  }
  return eb(won); }; }
// ----- combat feedback -----
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) { const d = he(e, base, kind, o); if (d && E && E._crit && !o.dot && !reduced()) { if (!E._critFx || E.t - E._critFx > 0.07) { E._critFx = E.t; fxRing(e.x, e.y, e.r + 14, '#ffe08a', 0.16, 2.5); E.shake = Math.min(12, E.shake + 1.2); } } return d; }; }
{ const ke = killEnemy; killEnemy = function (e) { const wasBoss = e.boss && e.bid; ke(e); if (!E || reduced()) return;
  if (!wasBoss) { fxRing(e.x, e.y, e.r + 10, 'rgba(255,255,255,.85)', 0.2, 2); }
  else if (E.bosses.every(q => q.hp <= 0)) { E.slowT = Math.max(E.slowT || 0, 0.9); E.shake = 12; E.zoomP = Math.max(E.zoomP || 0, 0.16); screenFlash('#ffffff', 0.75, 420); fxRing(e.x, e.y, 260, e.col2 || '#fff', 0.8, 10); } }; }
{ const pd = perfectDodge; perfectDodge = function (src, o) { const r = pd(src, o); if (E && !reduced()) { E.pdFx = 0.55; screenFlash('#bfe8ff', 0.28, 220); } return r; }; }
{ const ul = ultimate; ultimate = function () { const had = E && E.p && E.p.form; ul(); if (E && E.p && E.p.form && !had && !reduced()) { E.zoomP = Math.max(E.zoomP || 0, 0.12); const c = E.flare ? E.flare.col : '#ffffff'; screenFlash(c, 0.45, 380); fxRing(E.p.x, E.p.y, 200, c, 0.6, 8); } }; }
{ const bp = bossPhaseChange; bossPhaseChange = function (b) { bp(b); if (!reduced()) { screenFlash(b.phase === 2 ? (b.col2 === '#111111' ? '#ff3b5c' : b.col2) : '#ffffff', b.phase === 2 ? 0.55 : 0.35, 480); E.zoomP = Math.max(E.zoomP || 0, 0.1); } }; }
// perfect-dodge vignette (screen space, cheap)
{ const dh = drawHUD; drawHUD = function (x) { if (E && E.pdFx > 0 && E.cfg.room !== 'hub') { E.pdFx -= 1 / 60; const W = innerWidth, H = innerHeight, k = Math.max(0, E.pdFx / 0.55); const g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75); g.addColorStop(0, 'rgba(190,232,255,0)'); g.addColorStop(1, `rgba(190,232,255,${0.32 * k})`); x.fillStyle = g; x.fillRect(0, 0, W, H); } dh(x); }; }
// banner text (showCry) gets a cleaner in/out
{ const sc = showCry; showCry = function (t) { sc(t); const el = $('#bCry'); if (!el) return; el.classList.remove('cry-anim'); void el.offsetWidth; el.classList.add('cry-anim'); }; }
// toasts slide in
{ const to = toast; toast = function (msg) { to(msg); const box = $('#toasts'); const t = box && box.lastElementChild; if (t && !reduced()) t.classList.add('toast-in'); }; }

// ----- results screens -----
function countUp(el, to, ms) { if (reduced() || !isFinite(to) || to <= 0) return; const t0 = performance.now(), suffix = el.textContent.replace(/^[\d,]+/, ''); const tick = now => { if (!el.isConnected) return; const k = Math.min(1, (now - t0) / ms), v = Math.round(to * (1 - Math.pow(1 - k, 3))); el.textContent = v + suffix; if (k < 1) requestAnimationFrame(tick); }; el.textContent = '0' + suffix; requestAnimationFrame(tick); }
{ const se = showRunEnd; showRunEnd = function (s) { se(s); const end = document.querySelector('#app .end'); if (!end) return; end.classList.add(s.won ? 'end-win' : s.endless ? 'end-rift' : 'end-lose');
  document.querySelectorAll('#app .statgrid b').forEach((b, i) => { const n = parseInt(b.textContent.replace(/,/g, ''), 10); setTimeout(() => countUp(b, n, 700), 250 + i * 70); });
  document.querySelectorAll('#app .dbar i, #app .lvbar i').forEach(i => { const w = i.style.width; if (reduced()) return; i.style.width = '0%'; requestAnimationFrame(() => requestAnimationFrame(() => { i.style.transition = 'width .9s cubic-bezier(.2,.8,.2,1) .35s'; i.style.width = w; })); }); }; }
{ const ce = celebrate; celebrate = function (t, cb) { ce(t, cb); const c = document.querySelector('#app .celebrate'); if (c) c.classList.add('cel-anim'); }; }
// the hub world fades back when a station sheet closes, and dims while one is open
{ const os = openStation; openStation = function (id) { os(id); const b = $('#bcv'); if (b && E && E.cfg.room === 'hub') b.classList.add('dim'); }; }
{ const cl = closeStation; closeStation = function () { cl(); const b = $('#bcv'); if (b) b.classList.remove('dim'); }; }
{ const op = openPause; openPause = function () { op(); const b = $('#bcv'); if (b) b.classList.add('dim'); }; }
{ const eu = endBattleUI; endBattleUI = function () { const b = $('#bcv'); if (b) b.classList.remove('dim', 'defeat'); return eu(); }; }
// un-dim when the pause sheet closes and play resumes
{ const st = step; step = function (dt) { st(dt); if (E && $('#scr').hidden) { const b = $('#bcv'); if (b && b.classList.contains('dim')) b.classList.remove('dim'); } }; }
document.documentElement.classList.add('js-anim');
