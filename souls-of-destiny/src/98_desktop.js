// ================= LAPTOP / DESKTOP SUPPORT =================
// The camera fits whichever screen side is tighter, so wide screens show more of the arena instead of zooming in.
// Keyboard: WASD/arrows move · J or left-click attack · K special · Space/Shift dash · U ultimate · H surge · Q consumable · E/Enter use (hub) · Esc pause
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
{ const su = setupBattleUI; setupBattleUI = function () { su(); if (!E) return;
  const cv = $('#bcv'); removeEventListener('resize', E.fit);
  const fit = () => { const dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; E.dpr = dpr; E.scale = Math.min(innerWidth / 340, innerHeight / 600) * dpr; };
  fit(); E.fit = fit; addEventListener('resize', fit);
  removeEventListener('keydown', E.kd); removeEventListener('keyup', E.ku); const kd0 = E.kd, ku0 = E.ku;
  E.kd = e => { const k = e.key.toLowerCase(); if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); if (e.repeat && k !== 'j') return;
    if (E.cfg.room === 'hub') { E.keys[k] = true; if (k === 'e' || k === 'enter' || k === 'j') useStation(); if (k === ' ' || k === 'shift') dodge(); if (k === 'escape') openStation('settings'); return; }
    kd0(e); if (k === 'shift') dodge(); if (k === 'q') useCons && useCons(); if (k === 'escape' || k === 'p') openPause(); };
  E.ku = e => ku0(e); addEventListener('keydown', E.kd); addEventListener('keyup', E.ku);
  if (!IS_TOUCH) {
    // mouse: left button on the right side of the screen attacks
    const pd = cv.onpointerdown; cv.onpointerdown = e => { if (e.pointerType === 'mouse') { if (E.cfg.room !== 'hub') E.btn.atk = true; return; } pd && pd(e); };
    const pu = cv.onpointerup; cv.onpointerup = e => { if (e.pointerType === 'mouse') { E.btn.atk = false; return; } pu && pu(e); };
    const hints = E.cfg.room === 'hub' ? { cbAtk: 'E', cbDg: 'Space' } : { cbAtk: 'J', cbDg: 'Space', cbSp: 'K', cbUlt: 'U', cbHyb: 'H', cbItem: 'Q' };
    for (const id in hints) { const b = document.getElementById(id); if (b) b.insertAdjacentHTML('beforeend', `<kbd class="kh">${hints[id]}</kbd>`); }
    document.body.classList.add('desk');
  } }; }
{ const ui = typeof updConsBtn === 'function' ? updConsBtn : null; if (ui) updConsBtn = function () { ui(); const b = document.getElementById('cbItem'); if (b && !IS_TOUCH && !b.querySelector('.kh')) b.insertAdjacentHTML('beforeend', '<kbd class="kh">Q</kbd>'); }; }
// the joystick hint is hidden on keyboard machines, and the controls card mentions keys
{ const isn = introScene; introScene = function () { isn(); if (IS_TOUCH) return; const c = document.querySelector('#app .card'); if (c) c.insertAdjacentHTML('afterbegin', '<p><b>Keyboard:</b> WASD or arrows to move · J or left-click to attack · K special · Space dash · U ultimate · Q consumable · Esc pause. In the hub, E uses a station.</p>'); }; }
