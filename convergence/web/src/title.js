// Animated anime-style title: the player's character on a Karakura rooftop at dusk, a cinematic
// camera sequence, the logo slams in, "PRESS ANY KEY", then the ink menu
// (Continue / New Game / Settings / Credits).
//
// runTitle({ renderer, scene, save, onNew, onContinue, onHelp, skipIntro, footer }) -> { dispose, tick }
//   save        the saved profile (or null) — its custom drives the rooftop character
//   onNew()     called after the ink wipe has covered the screen (title already disposed)
//   onContinue(save) same, for Continue
// The title drives R.camera on its own rAF loop; the host keeps calling renderFrame as usual.
import * as THREE from 'three';
import { R, toonMat, setDOF } from './render.js';
import { buildCharacter, defaultCustom, playClip, updateCharacter, charactersReady } from './character.js';
import { World, buildKarakura } from './world.js';
import { initAudio, sfxPlay, music } from './audio.js';
import { Input } from './input.js';
import { initInk, inkWipe, inkSplash } from './ui/ink.js';
import { creditsScreen, menuKeys, setUiSfx } from './ui/screens.js';
import { settingsScreen } from './ui/settings_ui.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const RACE_TAG = { soul_reaper: ['死神', 'Soul Reaper'], quincy: ['滅却師', 'Quincy'], hollow: ['破面', 'Arrancar'] };

// rooftop on the south bank, looking north over the river at downtown and the setting sun
const ROOF = V(10, 17, -33), FACE = Math.PI; // character faces -z (north)

function buildRoof() {
  const g = new THREE.Group(); g.position.copy(ROOF); g.userData.noOutline = false;
  const m = (c) => toonMat(c);
  const box = (c, x, y, z, w, h, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m(c)); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  box('#4a4458', 0, -17.2, 4, 16, 17, 14); // building body
  box('#9c98a2', 0, -0.25, 4, 16.4, 0.25, 14.4); // roof slab
  box('#6e687c', 0, 0, -2.85, 16.4, 0.45, 0.35); box('#6e687c', -8.05, 0, 4, 0.35, 0.9, 14.4); box('#6e687c', 8.05, 0, 4, 0.35, 0.9, 14.4); // parapet
  // chain-link fence posts + rails along the sides (the front edge stays open for the hero shot)
  for (let i = 0; i <= 7; i++) { box('#2a2632', -8.05, 0.9, -2.6 + i * 2, 0.08, 1.9, 0.08); box('#2a2632', 8.05, 0.9, -2.6 + i * 2, 0.08, 1.9, 0.08); }
  box('#2a2632', -8.05, 2.7, 4.4, 0.06, 0.06, 14); box('#2a2632', 8.05, 2.7, 4.4, 0.06, 0.06, 14);
  // water tank on legs, stairwell hut, AC units, antenna
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.2, 20), m('#c9c2b4')); tank.position.set(-5, 2.6, 8); g.add(tank);
  for (const [x, z] of [[-5.9, 7.1], [-4.1, 7.1], [-5.9, 8.9], [-4.1, 8.9]]) box('#2a2632', x, 0, z, 0.15, 1.5, 0.15);
  box('#7a7486', 4.5, 0, 8.5, 4, 2.8, 3); box('#3a3644', 4.5, 0, 6.95, 1.1, 2.1, 0.1);
  box('#d8d4cc', 2.2, 0, 2, 1.2, 0.8, 0.8); box('#d8d4cc', 0.7, 0, 2, 1.2, 0.8, 0.8);
  box('#2a2632', 6.6, 2.8, 9.6, 0.08, 4.5, 0.08); box('#2a2632', 6.6, 6.2, 9.6, 1.6, 0.05, 0.05);
  return g;
}
// drifting reishi motes / petals around the rooftop
function motes() {
  const N = 70, geo = new THREE.BufferGeometry(), p = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) p.set([(Math.random() - 0.5) * 22, Math.random() * 9 - 1, (Math.random() - 0.5) * 22 - 4], i * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffe2c8', size: 0.08, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.position.copy(ROOF); pts.userData.noOutline = true; return pts;
}

// camera shots, in rooftop-local coords (character at origin, facing -z). [t0, t1, camFrom, camTo, lookFrom, lookTo, fovFrom, fovTo, roll]
const SHOTS = [
  [0.0, 2.6, V(0.9, 0.5, 5.2), V(0.6, 0.8, 3.6), V(0, 1.6, -8), V(0, 1.7, -8), 44, 40, 0.04], // low behind: silhouette against the skyline
  [2.6, 4.3, V(0.95, 1.62, -1.25), V(0.7, 1.6, -1.0), V(0, 1.5, 0), V(0, 1.52, 0), 30, 26, -0.05], // 3/4 face close-up, push in
  [4.3, 6.0, V(-0.3, 0.75, -1.3), V(-0.8, 0.85, -1.7), V(0, 1.3, 0), V(0, 1.4, 0), 56, 62, 0.08], // low front, heroic
  [6.0, 9.5, V(-3.2, 2.2, 4.2), V(-5.5, 5.5, 7.5), V(0, 1.4, -2), V(0.5, 1.2, -14), 42, 48, 0], // crane up & back: logo
];
const HOLD = { pos: V(1.45, 1.95, 6.1), look: V(2.0, 2.3, -8), fov: 44 }; // menu: hero on the left third, city beyond, menu panel on the right

export function runTitle(opts = {}) {
  initInk(); setUiSfx((n) => { try { sfxPlay(n); } catch {} });
  const save = opts.save !== undefined ? opts.save : null;
  const ui = document.getElementById('ui');
  if (World.realm !== 'karakura' || !World.group) { try { buildKarakura({}); } catch (e) { console.error(e); } }
  const scene = opts.scene || R.scene, cam = R.camera;
  const root = new THREE.Group(); scene.add(root);
  const roof = buildRoof(); root.add(roof); const mo = motes(); root.add(mo);
  let char = null;
  const custom = save && save.custom ? save.custom : defaultCustom('soul_reaper');
  const spawnChar = () => {
    if (char) roof.remove(char.root);
    try { char = buildCharacter(custom); } catch (e) { console.error(e); char = null; return; }
    char.root.position.set(0, 0, -2.4); char.root.rotation.y = FACE; roof.add(char.root);
    playClip(char, 'idle', { loop: true });
  };
  spawnChar();
  charactersReady && charactersReady().then(() => { if (alive) spawnChar(); });

  // ---------- DOM ----------
  const t = document.createElement('div'); t.id = 'title'; t.className = 'screen ink-title stage-intro';
  const tag = RACE_TAG[custom.race] || RACE_TAG.soul_reaper;
  t.innerHTML = `<div class="bars"><i></i><i></i></div>
    <div class="cap"><i>空座町</i><span>KARAKURA TOWN · DUSK</span></div>
    <div class="flash"></div>
    <div class="logo"><div class="splat"></div><div class="kj">深淵</div><div class="word">BLEACH</div><div class="sub"><span>CONVERGENCE OF THE ABYSS</span></div></div>
    <div class="press">PRESS ANY KEY</div>
    <div class="menu"></div>
    <div class="ver">${opts.footer ? esc(opts.footer) + ' — ' : ''}private fan project · non-commercial</div>`;
  ui.appendChild(t);
  const $ = (q) => t.querySelector(q);
  let alive = true, T = 0, stage = 'intro', last = performance.now(), keys = null, sub = null, logoAt = 6.15;
  try { music.set('menu'); } catch {}

  const slam = () => {
    if (t.classList.contains('logo-in')) return;
    t.classList.add('logo-in'); try { sfxPlay('choirHit'); } catch {}
    const f = $('.flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
    inkSplash(innerWidth * 0.5, innerHeight * 0.4, { size: Math.min(innerWidth, 900), ms: 1600, cls: 'title-splat' });
  };
  const toPress = () => { if (stage !== 'intro') return; stage = 'press'; slam(); t.classList.remove('stage-intro'); t.classList.add('stage-press'); if (T < 6) T = 6.0; };
  const menuItems = () => [
    save ? ['continue', 'Continue', `${esc(save.custom?.name || 'Nameless')} · ${esc((RACE_TAG[save.custom?.race] || tag)[1])} · Lv ${esc(save.level ?? 1)}`] : null,
    ['new', 'New Game', save ? 'Begin a new soul (overwrites your save)' : 'Create your soul'],
    ['settings', 'Settings', 'Graphics, controls, audio'],
    ['credits', 'Credits', 'Free-licensed assets & thanks'],
  ].filter(Boolean);
  const KJ = { continue: '続', new: '新', settings: '設', credits: '謝' };
  const showMenu = () => {
    stage = 'menu'; t.classList.remove('stage-press', 'stage-intro'); t.classList.add('stage-menu');
    const m = $('.menu');
    m.innerHTML = `<div class="mi">${menuItems().map(([k, l, s], i) => `<button class="tbtn" data-a="${k}" style="--i:${i}"><i>${KJ[k]}</i><b>${l}</b><small>${s}</small></button>`).join('')}</div>`;
    const bs = [...m.querySelectorAll('.tbtn')];
    bs.forEach((b) => (b.onclick = () => act(b.dataset.a, b)));
    keys = menuKeys(t, bs);
  };
  const leave = (fn) => {
    if (!alive) return; if (keys) keys.dispose(); try { sfxPlay('uiOk'); } catch {}
    inkWipe(() => { dispose(); fn && fn(); });
  };
  const act = (a, b) => {
    try { sfxPlay('ui'); } catch {}
    if (a === 'continue') return leave(() => opts.onContinue && opts.onContinue(save));
    if (a === 'new') {
      if (save && !b.classList.contains('confirm')) { b.classList.add('confirm'); b.querySelector('small').textContent = 'Press again to overwrite ' + (save.custom?.name || 'your save'); return; }
      return leave(() => opts.onNew && opts.onNew());
    }
    if (a === 'settings' || a === 'credits') {
      keys.dispose(); t.classList.add('sub');
      const back = () => { sub = null; t.classList.remove('sub'); keys = menuKeys(t, [...t.querySelectorAll('.tbtn')]); };
      sub = a === 'settings' ? settingsScreen(back) : creditsScreen(back);
    }
  };
  const anyKey = (e) => {
    if (!alive) return;
    if (e.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    try { initAudio(); } catch {}
    if (stage === 'intro') { toPress(); e.preventDefault?.(); return; }
    if (stage === 'press') { e.preventDefault?.(); try { sfxPlay('uiOk'); } catch {} inkSplashAtPress(); showMenu(); }
  };
  const inkSplashAtPress = () => { const r = $('.press').getBoundingClientRect(); inkSplash(r.left + r.width / 2, r.top + r.height / 2, { size: 260, ms: 600 }); };
  addEventListener('keydown', anyKey, true); t.addEventListener('pointerdown', anyKey);

  // gamepad: any button skips / presses start; stick + A/B drive the menu
  let padPrev = {}, padMoveT = 0;
  const padNav = () => {
    if (Input.mode !== 'pad' || sub) { padPrev = {}; return; }
    const a = !!(Input.held.jump || Input.held.confirm || Input.held.pause), any = a || !!(Input.held.light || Input.held.special || Input.held.heavy);
    if (any && !padPrev.any && (stage === 'intro' || stage === 'press')) anyKey({ type: 'pad' });
    else if (stage === 'menu') {
      const bs = [...t.querySelectorAll('.tbtn')], my = Input.move.y, now = performance.now();
      if (Math.abs(my) > 0.6 && now - padMoveT > 220) { padMoveT = now; const i = bs.findIndex((b) => b.classList.contains('focus')); const j = (i + (my > 0 ? -1 : 1) + bs.length) % bs.length; bs.forEach((b, k) => b.classList.toggle('focus', k === j)); try { sfxPlay('ui'); } catch {} }
      if (a && !padPrev.a) { const b = t.querySelector('.tbtn.focus'); if (b) b.click(); }
    }
    padPrev = { a, any };
  };
  // ---------- camera + animation loop ----------
  const local = (v) => v.clone().add(ROOF).add(V(0, 0, -2.4));
  const tmpP = new THREE.Vector3(), tmpL = new THREE.Vector3();
  const loop = (now) => {
    if (!alive) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now; T += dt;
    if (char) { try { updateCharacter(char, dt); } catch {} }
    const a = mo.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) + dt * (0.3 + (i % 4) * 0.12), x = a.getX(i) - dt * 0.6; if (y > 8) y = -1; if (x < -11) x = 11; a.setY(i, y); a.setX(i, x); } a.needsUpdate = true;
    let pos, look, fov, roll = 0;
    if (stage === 'intro' && T >= logoAt) toPress();
    padNav();
    if (stage === 'menu') {
      const k = Math.sin(T * 0.12);
      pos = local(HOLD.pos).add(V(k * 0.6, Math.sin(T * 0.2) * 0.15, 0)); look = local(HOLD.look); fov = HOLD.fov;
    } else {
      const tt = stage === 'press' ? Math.max(T, 6) : T;
      let s = SHOTS.find((x) => tt < x[1]) || SHOTS[SHOTS.length - 1];
      const k = ease(Math.min(1, (tt - s[0]) / (s[1] - s[0])));
      if (tt >= SHOTS[SHOTS.length - 1][1]) { // hold on the wide with a slow drift
        const d = tt - SHOTS[SHOTS.length - 1][1]; pos = local(s[3]).add(V(Math.sin(d * 0.15) * 1.2, 0, 0)); look = local(s[5]); fov = s[7];
      } else { pos = tmpP.copy(local(s[2])).lerp(local(s[3]), k).clone(); look = tmpL.copy(local(s[4])).lerp(local(s[5]), k).clone(); fov = s[6] + (s[7] - s[6]) * k; roll = s[8] * (1 - k * 0.5); }
    }
    cam.position.copy(pos); cam.lookAt(look); if (roll) cam.rotateZ(roll);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  if (opts.skipIntro) { toPress(); }

  function dispose() {
    if (!alive) return; alive = false;
    removeEventListener('keydown', anyKey, true); if (keys) keys.dispose(); if (sub) sub.el?.remove();
    scene.remove(root); t.remove();
    try { setDOF(false); } catch {}
  }
  if (typeof window !== 'undefined') window.__title = { get stage() { return stage; }, toPress, showMenu, dispose, get T() { return T; } };
  return { dispose, tick: () => {}, el: t };
}
