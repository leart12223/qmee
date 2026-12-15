// Unified input: keyboard+mouse, gamepad (standard mapping), and touch.
// Produces per-frame "pressed" edges and "held" states for named actions,
// plus a move vector. Edges are buffered by the combat layer (input buffer).
export const ACTIONS = ['light', 'heavy', 'special', 'jump', 'dash', 'guard', 'lock', 'wheel', 'formL', 'formR', 'assist1', 'assist2', 'release', 'taunt', 'pause', 'skills', 'w0', 'w1', 'w2', 'w3', 'fly', 'garganta', 'confirm', 'back'];

const KEYMAP = {
  KeyJ: 'light', KeyK: 'heavy', KeyL: 'special', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyI: 'guard', KeyQ: 'guard', Tab: 'lock', KeyF: 'lock',
  KeyR: 'wheel', KeyZ: 'formL', KeyC: 'formR', KeyT: 'assist1', KeyG: 'assist2', KeyV: 'release', KeyX: 'taunt', Escape: 'pause', KeyP: 'pause', KeyO: 'skills',
  Digit1: 'w0', Digit2: 'w1', Digit3: 'w2', Digit4: 'w3', KeyE: 'fly', KeyB: 'garganta', Enter: 'confirm', Backspace: 'back',
};
// Standard gamepad: 0 A,1 B,2 X,3 Y,4 LB,5 RB,6 LT,7 RT,8 Back,9 Start,10 L3,11 R3,12 Up,13 Down,14 Left,15 Right
const PADMAP = { 2: 'light', 3: 'heavy', 1: 'special', 0: 'jump', 7: 'dash', 6: 'guard', 5: 'lock', 4: 'wheel', 14: 'formL', 15: 'formR', 12: 'assist1', 13: 'assist2', 11: 'taunt', 9: 'pause', 8: 'skills' };

export const Input = {
  held: {}, pressed: {}, released: {}, move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, mode: 'kb', touchOn: false,
  _down: {}, _prevPad: {}, _mouseDX: 0, _mouseDY: 0, _touchMove: { x: 0, y: 0 }, _touchHeld: {},
};

function keyDown(a) { if (!Input._down[a]) { Input.pressed[a] = true; } Input._down[a] = true; }
function keyUp(a) { if (Input._down[a]) Input.released[a] = true; Input._down[a] = false; }

export function initInput(canvas) {
  addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const a = KEYMAP[e.code]; Input.mode = 'kb';
    if (a) { keyDown(a); if (e.code === 'Tab' || e.code === 'Space') e.preventDefault(); }
    Input._down['k_' + e.code] = true;
  });
  addEventListener('keyup', (e) => { const a = KEYMAP[e.code]; if (a) keyUp(a); Input._down['k_' + e.code] = false; });
  canvas.addEventListener('mousedown', (e) => {
    Input.mode = 'kb';
    if (e.button === 0) keyDown('light'); if (e.button === 2) keyDown('heavy'); if (e.button === 1) keyDown('lock');
    if (!Input.touchOn && document.pointerLockElement !== canvas && Input.wantLock) canvas.requestPointerLock?.();
  });
  canvas.addEventListener('mouseup', (e) => { if (e.button === 0) keyUp('light'); if (e.button === 2) keyUp('heavy'); if (e.button === 1) keyUp('lock'); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) { Input._mouseDX += e.movementX; Input._mouseDY += e.movementY; } });
  addEventListener('wheel', (e) => { Input._wheel = (Input._wheel || 0) + Math.sign(e.deltaY); });
  const goTouch = () => { if (!Input.touchOn) { Input.touchOn = true; Input.mode = 'touch'; document.body.classList.add('touch'); document.getElementById('touch')?.classList.add('on'); } };
  addEventListener('touchstart', goTouch, { passive: true });
  if (matchMedia('(pointer: coarse)').matches) goTouch();
}

export function buildTouch(root) {
  const t = document.createElement('div'); t.id = 'touch'; if (Input.touchOn) t.classList.add('on');
  t.innerHTML = `<div class="stick"><div class="nub"></div></div><div class="btns"></div>`;
  root.appendChild(t);
  const stick = t.querySelector('.stick'), nub = t.querySelector('.nub');
  let sid = null, cx = 0, cy = 0;
  stick.addEventListener('touchstart', (e) => { const tt = e.changedTouches[0]; sid = tt.identifier; const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; e.preventDefault(); }, { passive: false });
  const mv = (e) => { for (const tt of e.changedTouches) if (tt.identifier === sid) { let dx = (tt.clientX - cx) / 55, dy = (tt.clientY - cy) / 55; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } Input._touchMove = { x: dx, y: -dy }; nub.style.transform = `translate(${dx * 40}px,${dy * 40}px)`; } };
  stick.addEventListener('touchmove', mv, { passive: true });
  const end = (e) => { for (const tt of e.changedTouches) if (tt.identifier === sid) { sid = null; Input._touchMove = { x: 0, y: 0 }; nub.style.transform = ''; } };
  stick.addEventListener('touchend', end); stick.addEventListener('touchcancel', end);
  // camera swipe on the right half
  let lid = null, lx = 0, ly = 0;
  root.addEventListener('touchstart', (e) => { for (const tt of e.changedTouches) if (tt.clientX > innerWidth * 0.45 && lid === null && !(e.target.closest && e.target.closest('.tb'))) { lid = tt.identifier; lx = tt.clientX; ly = tt.clientY; } }, { passive: true });
  root.addEventListener('touchmove', (e) => { for (const tt of e.changedTouches) if (tt.identifier === lid) { Input._mouseDX += (tt.clientX - lx) * 1.6; Input._mouseDY += (tt.clientY - ly) * 1.6; lx = tt.clientX; ly = tt.clientY; } }, { passive: true });
  root.addEventListener('touchend', (e) => { for (const tt of e.changedTouches) if (tt.identifier === lid) lid = null; }, { passive: true });
  const btns = t.querySelector('.btns');
  const top = document.createElement('div'); top.className = 'toprow'; t.appendChild(top);
  // [action, label, sub, cx, cy, radius] — cluster in a 260x260 box anchored bottom-right
  const layout = [
    ['light', '斬', '', 200, 200, 46], ['heavy', '重', '', 108, 220, 32], ['special', '技', '', 214, 106, 32],
    ['jump', '跳', '', 128, 142, 28], ['dash', '瞬', '', 44, 226, 26], ['guard', '防', '', 58, 160, 24],
    ['w0', '', '', 64, 84, 21], ['w1', '', '', 112, 60, 21], ['w2', '', '', 164, 46, 21], ['w3', '', '', 220, 40, 21],
    ['lock', '◎', '', 22, 104, 18],
  ];
  const bind = (b, a) => {
    b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); keyDown(a); b.classList.add('on'); }, { passive: false });
    const up = (e) => { e.preventDefault(); keyUp(a); b.classList.remove('on'); };
    b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false });
  };
  for (const [a, k, sub, x, y, r] of layout) {
    const b = document.createElement('div'); b.className = 'tb' + (a === 'light' ? ' main' : '') + (a[0] === 'w' ? ' skill' : ''); b.dataset.a = a;
    b.innerHTML = `<i>${k}</i>${sub ? `<small>${sub}</small>` : ''}`;
    Object.assign(b.style, { left: x - r + 'px', top: y - r + 'px', width: r * 2 + 'px', height: r * 2 + 'px' });
    bind(b, a); btns.appendChild(b);
  }
  for (const [a, label] of [['pause', '❚❚']]) {
    const b = document.createElement('div'); b.className = 'tt'; b.dataset.a = a; b.textContent = label; bind(b, a); top.appendChild(b);
  }
  // release: only shown (glowing) when the awakening gauge is full
  const rel = document.createElement('div'); rel.className = 'rel'; rel.dataset.a = 'release'; rel.innerHTML = '<i>解</i>'; bind(rel, 'release'); t.appendChild(rel);
  const asr = document.createElement('div'); asr.className = 'asr'; t.appendChild(asr);
  for (const a of ['assist1', 'assist2']) { const b = document.createElement('div'); b.className = 'as'; b.dataset.a = a; bind(b, a); asr.appendChild(b); }
  return t;
}

export function pollInput() {
  // gamepad
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let pad = null; for (const p of pads) if (p && p.connected) { pad = p; break; }
  let mx = 0, my = 0, lx = 0, ly = 0;
  const K = (c) => Input._down['k_' + c];
  if (K('KeyW') || K('ArrowUp')) my += 1; if (K('KeyS') || K('ArrowDown')) my -= 1;
  if (K('KeyA') || K('ArrowLeft')) mx -= 1; if (K('KeyD') || K('ArrowRight')) mx += 1;
  mx += Input._touchMove.x; my += Input._touchMove.y;
  if (pad) {
    const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
    const ax = dz(pad.axes[0] || 0), ay = dz(pad.axes[1] || 0);
    if (ax || ay) { mx = ax; my = -ay; Input.mode = 'pad'; }
    lx = dz(pad.axes[2] || 0) * 14; ly = dz(pad.axes[3] || 0) * 10;
    for (const [i, a] of Object.entries(PADMAP)) {
      const v = pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.4);
      if (v && !Input._prevPad[i]) { keyDown(a); Input.mode = 'pad'; }
      if (!v && Input._prevPad[i]) keyUp(a);
      Input._prevPad[i] = v;
    }
    // L3+R3 = release
    const l3 = pad.buttons[10]?.pressed, r3 = pad.buttons[11]?.pressed;
    if (l3 && r3 && !Input._prevPad.rel) { keyDown('release'); Input._prevPad.rel = true; } else if (!(l3 && r3) && Input._prevPad.rel) { keyUp('release'); Input._prevPad.rel = false; }
  }
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  Input.move.x = mx; Input.move.y = my;
  Input.look.x = Input._mouseDX * 0.12 + lx; Input.look.y = Input._mouseDY * 0.12 + ly;
  Input._mouseDX = 0; Input._mouseDY = 0;
  for (const a of ACTIONS) Input.held[a] = !!Input._down[a];
}
export function endFrame() { Input.pressed = {}; Input.released = {}; }
export function consume(a) { const v = Input.pressed[a]; Input.pressed[a] = false; return v; }
