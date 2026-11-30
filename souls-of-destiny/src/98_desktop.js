// ================= PC / MOBILE MODES =================
// The game picks a control mode by itself and switches live:
//  PC mode    - starts on machines with a mouse and hover; any key press switches to it. Touch buttons are hidden and a
//               slim controls bar along the bottom shows every key, with cooldowns and charges.
//  Touch mode - starts on phones and tablets; touching the screen switches to it. On-screen joystick and buttons.
// The camera fits whichever screen side is tighter, so wide screens show more of the arena instead of zooming in.
let DESK = matchMedia('(hover: hover) and (pointer: fine)').matches;
const IS_TOUCH = false; // kept for older code paths; the live mode is DESK
function setDesk(on) { if (DESK === on && document.body.classList.contains('desk') === on) return; DESK = on; document.body.classList.toggle('desk', on); if (E && E.cfg) buildKbBar(); }
addEventListener('keydown', e => { if (!['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key) && !(e.target && /input|textarea/i.test(e.target.tagName))) setDesk(true); }, true);
addEventListener('touchstart', () => setDesk(false), { capture: true, passive: true });
document.body.classList.toggle('desk', DESK);

{ const su = setupBattleUI; setupBattleUI = function () { su(); if (!E) return;
  const cv = $('#bcv'); removeEventListener('resize', E.fit);
  const fit = () => { const dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; E.dpr = dpr; E.scale = Math.min(innerWidth / 340, innerHeight / 600) * dpr; };
  fit(); E.fit = fit; addEventListener('resize', fit);
  removeEventListener('keydown', E.kd); removeEventListener('keyup', E.ku); const kd0 = E.kd, ku0 = E.ku;
  E.kd = e => { const k = e.key.toLowerCase(); if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); if (e.repeat && k !== 'j') return;
    if (E.cfg.room === 'hub') { E.keys[k] = true; if (k === 'e' || k === 'enter' || k === 'j') useStation(); if (k === ' ' || k === 'shift') dodge(); if (k === 'escape') openStation('settings'); return; }
    kd0(e); if (k === 'shift') dodge(); if (k === 'q' && typeof useCons === 'function') useCons(); if (k === 'escape' || k === 'p') openPause(); };
  E.ku = e => ku0(e); addEventListener('keydown', E.kd); addEventListener('keyup', E.ku);
  // mouse: in PC mode a left click anywhere in the arena attacks
  const pd = cv.onpointerdown, pu = cv.onpointerup;
  cv.onpointerdown = e => { if (e.pointerType === 'mouse' && DESK) { if (E.cfg.room !== 'hub') E.btn.atk = true; return; } pd && pd(e); };
  cv.onpointerup = e => { if (e.pointerType === 'mouse' && DESK) { E.btn.atk = false; return; } pu && pu(e); };
  buildKbBar(); }; }
// the controls bar (PC mode): one chip per key; ability chips fill up as they recharge
function buildKbBar() {
  const old = document.getElementById('kbBar'); if (old) old.remove(); if (!E || !E.cfg) return;
  const hub = E.cfg.room === 'hub';
  const chips = hub ? [['WASD', 'Move'], ['E', 'Use'], ['Space', 'Dash'], ['Esc', 'Settings']]
    : [['WASD', 'Move'], ['J / Click', 'Attack', 'atk'], ['K', specialName(), 'sp'], ['Space', 'Dash', 'dg'], ['U', ultName(), 'ult']]
      .concat(P.hyb && P.hyb.unlocked ? [['H', 'Surge', 'hyb']] : []).concat(R && R.cons ? [['Q', 'Item', 'item']] : []).concat([['Esc', 'Pause']]);
  const el = document.createElement('div'); el.id = 'kbBar'; el.className = 'kbbar';
  el.innerHTML = chips.map(([k, n, id]) => `<span class="kc" ${id ? `data-kc="${id}"` : ''}><i></i><kbd>${esc(k)}</kbd><b>${esc(n)}</b></span>`).join('');
  $('#battle').appendChild(el);
}
{ const dh = drawHUD; drawHUD = function (x) { dh(x); if (!DESK || !E || !E.p || E.tick % 6) return; const bar = document.getElementById('kbBar'); if (!bar) return; const p = E.p;
  const set = (id, frac, ready, label) => { const c = bar.querySelector(`[data-kc="${id}"]`); if (!c) return; c.querySelector('i').style.width = Math.round(clamp(frac, 0, 1) * 100) + '%'; c.classList.toggle('ready', !!ready); if (label != null) c.querySelector('b').textContent = label; };
  if (E.cfg.room === 'hub') return;
  set('sp', p.spCd > 0 ? 1 - p.spCd / 2 : 1, p.spCd <= 0);
  set('ult', p.form ? p.formT / (p.formMax || 1) : p.ult / 100, p.ult >= 100 && !p.form, p.form ? ultName() + ' ' + Math.ceil(p.formT) + 's' : ultName() + ' ' + Math.floor(p.ult) + '%');
  set('dg', p.dodgeCh > 0 ? 1 : 1 - p.dodgeRech / dodgeCd(), p.dodgeCh > 0, 'Dash ×' + p.dodgeCh);
  if (P.hyb && P.hyb.unlocked) set('hyb', p.hybT > 0 ? p.hybT / (p.hybMax || 1) : (p.hyb || 0) / 100, (p.hyb || 0) >= 100 && !(p.hybT > 0), p.hybT > 0 ? 'Surge ' + Math.ceil(p.hybT) + 's' : 'Surge ' + Math.floor(p.hyb || 0) + '%');
  if (R && R.cons) set('item', R.cons.length ? 1 : 0, R.cons.length > 0, R.cons.length ? CONS[R.cons[0]].n + (R.cons.length > 1 ? ' +' + (R.cons.length - 1) : '') : 'No item');
}; }
{ const eb = endBattleUI; endBattleUI = function () { const b = document.getElementById('kbBar'); if (b) b.remove(); return eb(); }; }
// the intro card lists the keys on PC
{ const isn = introScene; introScene = function () { isn(); if (!DESK) return; const c = document.querySelector('#app .card'); if (c) c.insertAdjacentHTML('afterbegin', '<p><b>Keyboard:</b> WASD or arrows to move · J or left-click to attack · K special · Space dash · U ultimate · Q consumable · Esc pause. In the hub, E uses a station. The bar at the bottom of the screen always shows these.</p>'); }; }
