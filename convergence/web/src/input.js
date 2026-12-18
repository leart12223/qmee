// Unified input: keyboard+mouse, gamepad (standard mapping), and touch.
// Produces per-frame "pressed" edges and "held" states for named actions,
// plus a move vector. Edges are buffered by the combat layer (input buffer).
export const ACTIONS = ['light', 'heavy', 'special', 'jump', 'dash', 'guard', 'lock', 'wheel', 'formL', 'formR', 'assist1', 'assist2', 'release', 'taunt', 'pause', 'skills', 'w0', 'w1', 'w2', 'w3', 'fly', 'garganta', 'confirm', 'back', 'assistAny'];

// Keyboard + mouse first (DMC / Bayonetta on PC): WASD move, mouse look, LMB light, RMB heavy
// (hold = launcher), Shift dodge / flash step (hold = sprint), Space jump, Q signature special,
// E/R/F/G technique slots (hold a kidō to chant), C guard, Tab hard lock, V release.
// The old J/K/L/I/1-4 bindings stay as aliases.
const KEYMAP = {
  KeyJ: 'light', KeyK: 'heavy', KeyL: 'special', KeyQ: 'special', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyC: 'guard', KeyI: 'guard', Tab: 'lock',
  KeyE: 'w0', KeyR: 'w1', KeyF: 'w2', KeyG: 'w3', KeyZ: 'formR', KeyT: 'assistAny', KeyV: 'release', KeyX: 'taunt', Escape: 'pause', KeyP: 'pause', KeyO: 'skills',
  Digit1: 'w0', Digit2: 'w1', Digit3: 'w2', Digit4: 'w3', KeyY: 'fly', KeyB: 'garganta', Enter: 'confirm', Backspace: 'back',
};
// labels for HUD glyphs / hints (hud.js can read these instead of hardcoding)
export const KEY_LABELS = { light: 'LMB', heavy: 'RMB', launcher: 'Hold RMB', special: 'Q', jump: 'Space', dash: 'Shift', guard: 'C', lock: 'Tab', release: 'V', w: ['E', 'R', 'F', 'G'], assist: 'T', assistAny: 'T', taunt: 'X', formR: 'Z', fly: 'Y', pause: 'Esc', skills: 'O', garganta: 'B' };
// Standard gamepad: 0 A,1 B,2 X,3 Y,4 LB,5 RB,6 LT,7 RT,8 Back,9 Start,10 L3,11 R3,12 Up,13 Down,14 Left,15 Right
// Arena-fighter layout: face = jump/special/light/heavy, RT = flash step (hold to sprint), LT = guard,
// LB + face = technique wheel, RB = assist, R3 = lock-on, L3 = release, d-pad = assists / form switch.
export const PADMAP = { 2: 'light', 3: 'heavy', 1: 'special', 0: 'jump', 7: 'dash', 6: 'guard', 11: 'lock', 4: 'wheel', 5: 'assistAny', 14: 'formL', 15: 'formR', 12: 'assist1', 13: 'assist2', 10: 'release', 9: 'pause', 8: 'skills' };

export const Input = {
  held: {}, pressed: {}, released: {}, move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, lookStick: { x: 0, y: 0 }, mouse: { x: 0, y: 0 }, mode: 'kb', padKind: 'xb', touchOn: false,
  onLockLost: null, // hud sets this: pointer lock lost while playing → open the pause menu
  _down: {}, _prevPad: {}, _mouseDX: 0, _mouseDY: 0, _touchMove: { x: 0, y: 0 }, _touchHeld: {},
};

function keyDown(a) { if (!Input._down[a]) { Input.pressed[a] = true; } Input._down[a] = true; }
function keyUp(a) { if (Input._down[a]) Input.released[a] = true; Input._down[a] = false; }

export function initInput(canvas) {
  addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const a = KEYMAP[e.code]; Input.mode = 'kb';
    if (a) { keyDown(a); if (e.code === 'Tab' || e.code === 'Space' || (Input.locked && /^Key[QEFRG]$/.test(e.code))) e.preventDefault(); }
    Input._down['k_' + e.code] = true;
  });
  addEventListener('keyup', (e) => { const a = KEYMAP[e.code]; if (a) keyUp(a); Input._down['k_' + e.code] = false; });
  canvas.addEventListener('mousedown', (e) => {
    Input.mode = 'kb';
    if (e.button === 0) keyDown('light'); if (e.button === 2) keyDown('heavy'); if (e.button === 1) { keyDown('lock'); e.preventDefault(); } if (e.button === 3 || e.button === 4) { keyDown('guard'); e.preventDefault(); }
    if (!Input.touchOn && document.pointerLockElement !== canvas && Input.wantLock) canvas.requestPointerLock?.();
  });
  canvas.addEventListener('mouseup', (e) => { if (e.button === 0) keyUp('light'); if (e.button === 2) keyUp('heavy'); if (e.button === 1) keyUp('lock'); if (e.button === 3 || e.button === 4) { keyUp('guard'); e.preventDefault(); } });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) { Input._mouseDX += e.movementX; Input._mouseDY += e.movementY; } });
  addEventListener('wheel', (e) => { Input._wheel = (Input._wheel || 0) + Math.sign(e.deltaY); });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) { Input.locked = true; return; }
    if (Input.locked) { Input.locked = false; Input.onLockLost && Input.onLockLost(); }
  });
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
  // Minimal Storm-style cluster: one big ATTACK (hold = heavy), JUMP, DASH (hold = guard),
  // SPECIAL, and two technique slots. Lock-on is automatic on touch.
  const IC = {
    light: '<svg viewBox="0 0 24 24"><path d="M4 20 L17 7 L19 3 L15 5 L2 18 Z M14 14 l4 4 M17 17 l-2 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    jump: '<svg viewBox="0 0 24 24"><path d="M5 15 L12 7 L19 15 M5 20 L12 12 L19 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>',
    dash: '<svg viewBox="0 0 24 24"><path d="M4 5 L11 12 L4 19 M12 5 L19 12 L12 19" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>',
    special: '<svg viewBox="0 0 24 24"><path d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z" fill="currentColor"/></svg>',
  };
  const layout = [
    ['light', IC.light, 196, 196, 50], ['jump', IC.jump, 214, 96, 32], ['dash', IC.dash, 98, 220, 32],
    ['special', IC.special, 118, 128, 30], ['w0', '', 36, 168, 25], ['w1', '', 150, 50, 25],
  ];
  const bind = (b, a) => {
    b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); keyDown(a); b.classList.add('on'); }, { passive: false });
    const up = (e) => { e.preventDefault(); keyUp(a); b.classList.remove('on'); };
    b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false });
  };
  // tap = `tap` action on release; holding past `ms` starts `hold` (held until release)
  const bindHold = (b, tap, hold, ms, tapOnDown) => {
    let timer = null, held = false;
    b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); held = false; if (tapOnDown) keyDown(tap);
      timer = setTimeout(() => { held = true; keyDown(hold); }, ms); }, { passive: false });
    const up = (e) => { e.preventDefault(); clearTimeout(timer); b.classList.remove('on');
      if (held) keyUp(hold); else if (!tapOnDown) { keyDown(tap); setTimeout(() => keyUp(tap), 30); }
      if (tapOnDown) keyUp(tap); };
    b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false });
  };
  for (const [a, k, x, y, r] of layout) {
    const b = document.createElement('div'); b.className = 'tb' + (a === 'light' ? ' main' : '') + (a[0] === 'w' ? ' skill' : ''); b.dataset.a = a;
    b.innerHTML = `<i>${k}</i>`;
    Object.assign(b.style, { left: x - r + 'px', top: y - r + 'px', width: r * 2 + 'px', height: r * 2 + 'px' });
    if (a === 'light') bindHold(b, 'light', 'heavy', 260, true);
    else if (a === 'dash') bindHold(b, 'dash', 'guard', 170, false);
    else bind(b, a);
    btns.appendChild(b);
  }
  for (const [a, label] of [['pause', '❚❚']]) {
    const b = document.createElement('div'); b.className = 'tt'; b.dataset.a = a; b.textContent = label; bind(b, a); top.appendChild(b);
  }
  // release: only shown (glowing) when the awakening gauge is full
  const rel = document.createElement('div'); rel.className = 'rel'; rel.dataset.a = 'release'; rel.innerHTML = '<i>RELEASE</i>'; bind(rel, 'release'); t.appendChild(rel);
  // single assist button: calls whichever ally is ready
  const asr = document.createElement('div'); asr.className = 'asr'; t.appendChild(asr);
  const as = document.createElement('div'); as.className = 'as'; as.dataset.a = 'assist'; bind(as, 'assistAny'); asr.appendChild(as);
  return t;
}

export function pollInput() {
  // gamepad
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let pad = null; for (const p of pads) if (p && p.connected) { pad = p; break; }
  if (pad && pad.id !== Input._padId) { Input._padId = pad.id; Input.padKind = /054c|playstation|dualshock|dualsense|wireless controller/i.test(pad.id) ? 'ps' : 'xb'; }
  let mx = 0, my = 0, lx = 0, ly = 0;
  const K = (c) => Input._down['k_' + c];
  if (K('KeyW') || K('ArrowUp')) my += 1; if (K('KeyS') || K('ArrowDown')) my -= 1;
  if (K('KeyA') || K('ArrowLeft')) mx -= 1; if (K('KeyD') || K('ArrowRight')) mx += 1;
  mx += Input._touchMove.x; my += Input._touchMove.y;
  if (pad) {
    const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
    const ax = dz(pad.axes[0] || 0), ay = dz(pad.axes[1] || 0);
    if (ax || ay) { mx = ax; my = -ay; Input.mode = 'pad'; }
    // right stick: radial deadzone + cubic-ish response curve (fine aim near centre, fast turns at the rim)
    const rx = pad.axes[2] || 0, ry = pad.axes[3] || 0, rl = Math.hypot(rx, ry);
    if (rl > 0.15) { const k = (rl - 0.15) / 0.85, c = (0.35 * k + 0.65 * k * k * k) / rl; lx = rx * c; ly = ry * c; Input.mode = 'pad'; }
    for (const [i, a] of Object.entries(PADMAP)) {
      const v = pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.4);
      if (v && !Input._prevPad[i]) { keyDown(a); Input.mode = 'pad'; }
      if (!v && Input._prevPad[i]) keyUp(a);
      Input._prevPad[i] = v;
    }
  }
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  Input.move.x = mx; Input.move.y = my;
  // look = raw mouse pixels this frame; lookStick = stick deflection (-1..1, rate-based, scaled by dt in the camera)
  Input.mouse.x = Input._mouseDX; Input.mouse.y = Input._mouseDY;
  Input.lookStick.x = lx; Input.lookStick.y = ly;
  Input.look.x = Input._mouseDX * 0.12 + lx * 14; Input.look.y = Input._mouseDY * 0.12 + ly * 10; // legacy combined value
  Input._mouseDX = 0; Input._mouseDY = 0;
  for (const a of ACTIONS) Input.held[a] = !!Input._down[a];
}
export function endFrame() { Input.pressed = {}; Input.released = {}; }
export function consume(a) { const v = Input.pressed[a]; Input.pressed[a] = false; return v; }
