// Story layer: in-engine cutscenes (camera moves + Storm-style dialogue band),
// per-race prologue, chapter bridges between realms, and short tutorial hints.
// All dialogue is original writing set in the Bleach world.
import * as THREE from 'three';
import * as RN from './render.js';
import { R, FX, impactFrame } from './render.js';
import { G } from './game.js';
import { buildCharacter, applyPose, lerpPose, POSES, defaultCustom } from './character.js';
import { World } from './world.js';
import { sfxPlay, setMusic } from './audio.js';
import * as HUD from './hud.js';
import { wipe, hudVisible, snapshot, headCam } from './hud.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const V = (a) => new THREE.Vector3(...a);
const ease = (t) => t * t * (3 - 2 * t);

// ---------- set dressing used by scenes ----------
function skyCrack() {
  // a jagged red tear across the dusk sky over Karakura
  const g = new THREE.Group(); const pts = []; let x = -60, y = 0;
  for (let i = 0; i < 16; i++) { const nx = x + 8 + Math.random() * 4, ny = (Math.random() - 0.5) * 10; pts.push([x, y, nx, ny]); x = nx; y = ny; }
  for (const [x0, y0, x1, y1] of pts) for (const [w, c, o] of [[3.2, '#ff2a3a', 0.35], [1.2, '#ffd0d0', 1]]) {
    const len = Math.hypot(x1 - x0, y1 - y0); const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); m.rotation.z = Math.atan2(y1 - y0, x1 - x0); m.userData.noOutline = true; g.add(m);
  }
  g.position.set(20, 95, -200); g.lookAt(0, 20, 0); g.scale.setScalar(0.01);
  World.group.add(g); return g;
}
function gate(kind, pos, yaw) {
  // Senkaimon (white light between shoji frames), Garganta (black tear with blue rim), or Quincy light pillar
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = yaw;
  if (kind === 'senkaimon') {
    const light = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.2), new THREE.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: 0.95, side: THREE.DoubleSide })); light.position.y = 2.1; g.add(light);
    for (const s of [-1, 1]) { const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.4, 0.12), new THREE.MeshBasicMaterial({ color: '#f4ecd8' })); door.position.set(s * 0.65, 2.2, 0.05); door.userData.door = s; g.add(door); }
  } else if (kind === 'garganta') {
    const tear = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.DoubleSide })); tear.scale.set(1.4, 2.4, 1); tear.position.y = 2.2; g.add(tear);
    const rim = new THREE.Mesh(new THREE.RingGeometry(1, 1.12, 24), new THREE.MeshBasicMaterial({ color: '#5ab8ff', side: THREE.DoubleSide, transparent: true, opacity: 0.8 })); rim.scale.copy(tear.scale); rim.position.copy(tear.position); g.add(rim);
  } else {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#bfeaff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); col.position.y = 15; g.add(col);
  }
  g.traverse((o) => (o.userData.noOutline = true)); g.scale.setScalar(0.01); World.group.add(g); return g;
}

// ---------- the cutscene player ----------
let active = null;
export function inScene() { return !!active; }
export function playScene(shots, ctx, onDone) {
  const ui = document.getElementById('ui');
  const root = document.createElement('div'); root.id = 'scene';
  root.innerHTML = `<div class="bars"><i></i><i></i></div><div class="cap"></div><div class="dlg"><div class="pt"><canvas width="220" height="220"></canvas><i></i></div><div class="body"><div class="who"></div><div class="txt"></div></div><div class="next">▼</div></div><button class="skip">SKIP ▸▸</button>`;
  ui.appendChild(root); document.body.classList.add('cutscene'); hudVisible(false);
  G.paused = true; G.camOverride = true; window.__actors = ctx.actors;
  const S = { i: -1, t: 0, line: -1, shown: 0, full: '', done: false, choosing: false };
  window.__scene = { advance: () => advance(), skip: () => skip(), pick: (i) => (root.querySelector(`.choices button[data-i="${i}"]`) || root.querySelectorAll('.ink-choices .ch')[i])?.click(), state: () => ({ shot: S.i, of: shots.length, line: S.line, choosing: S.choosing, who: S.who, text: S.full }) };
  const $ = (s) => root.querySelector(s);
  const finish = () => {
    if (S.done) return; S.done = true; active = null;
    root.classList.add('out'); setTimeout(() => root.remove(), 300);
    for (const a of Object.values(ctx.actors || {})) if (a.temp) R.scene.remove(a.char.root);
    document.body.classList.remove('cutscene'); hudVisible(true); G.paused = false; G.camOverride = false; FX.monoTarget = 0; setDof(false);
    onDone && onDone();
  };
  const nextShot = () => {
    S.i++; if (S.i >= shots.length) return finish();
    const sh = shots[S.i]; S.t = 0; S.line = -1;
    sh.enter && sh.enter(ctx);
    $('.cap').classList.remove('on');
    if (sh.caption) { $('.cap').innerHTML = esc(sh.caption); void $('.cap').offsetWidth; $('.cap').classList.add('on'); }
    nextLine();
  };
  const nextLine = () => {
    const sh = shots[S.i]; S.line++;
    const L = (sh.lines || [])[S.line];
    if (!L) { $('.dlg').classList.remove('on'); if (sh.choice) return askChoice(sh); if (!sh.dur) nextShot(); return; }
    const [who, text] = L; S.who = who; S.lineT = S.t; const c = (ctx.colors || {})[who] || '#ffd24a';
    $('.dlg').classList.add('on'); $('.who').textContent = who; $('.dlg').style.setProperty('--c', c);
    // portrait framing: a live close-up of the speaker, re-rendered for each line
    const sp = (ctx.speakers || {})[who]; $('.dlg').classList.toggle('np', !sp);
    S.portraitT = 0.05; S.speaker = sp;
    $('.dlg').classList.remove('swap'); void $('.dlg').offsetWidth; $('.dlg').classList.add('swap');
    S.full = text; S.shown = 0; $('.txt').textContent = '';
    L[2] && L[2](ctx);
    sfxPlay('ui');
  };
  // ---- branching choices (never skipped). HUD.showChoices if ui2 provides it, else a built-in list
  const askChoice = (sh) => {
    if (S.choosing) return; S.choosing = true; root.classList.add('choosing');
    const pick = (i) => { if (!S.choosing) return; S.choosing = false; root.classList.remove('choosing'); sfxPlay('uiOk'); const more = sh.onPick ? sh.onPick(i) : null; if (more && more.length) { shots.splice(S.i + 1, shots.length, ...more); } nextShot(); };
    const opts = sh.options || [];
    if (HUD.showChoices) { Promise.resolve(HUD.showChoices(opts, { prompt: sh.choice.prompt })).then((i) => { i = i | 0; if (i < 0 || (opts[i] && opts[i].locked)) { S.choosing = false; return askChoice(sh); } pick(i); }); return; }
    const box = document.createElement('div'); box.className = 'choices';
    box.style.cssText = 'position:absolute;right:6vw;top:22vh;display:flex;flex-direction:column;gap:10px;max-width:min(560px,80vw);z-index:3';
    box.innerHTML = (sh.choice.prompt ? `<div style="font:italic 900 20px sans-serif;letter-spacing:.1em;color:#fff;text-shadow:0 2px 8px #000;transform:skewX(-8deg)">${esc(sh.choice.prompt)}</div>` : '') +
      opts.map((o, i) => `<button data-i="${i}" ${o.locked ? 'disabled' : ''} style="text-align:left;cursor:${o.locked ? 'not-allowed' : 'pointer'};padding:10px 18px 10px 14px;background:${o.locked ? 'rgba(20,18,24,.7)' : 'rgba(250,246,236,.95)'};color:${o.locked ? '#77727f' : '#111'};border:0;border-left:6px solid ${({ gotei: '#1a1a1a', quincy: '#2a6fd8', arrancar: '#c8202a' })[o.faction] || '#c8202a'};font:600 16px/1.35 sans-serif;clip-path:polygon(0 0,100% 0,97% 100%,0 100%);box-shadow:4px 4px 0 rgba(0,0,0,.5)">${o.tag ? `<b style="display:block;font:900 12px sans-serif;letter-spacing:.16em;opacity:.7">${esc(o.tag)}${o.locked ? ' · LOCKED' : ''}</b>` : ''}${esc(o.text)}${o.locked && o.hint ? `<small style="display:block;font-size:12px;opacity:.8">${esc(o.hint)}</small>` : ''}</button>`).join('');
    root.appendChild(box);
    box.querySelectorAll('button[data-i]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); box.remove(); pick(+b.dataset.i); }));
    box.addEventListener('pointerdown', (e) => e.stopPropagation());
  };
  // skip: jump to the next choice (running skipped beats silently so the state stays right), or finish
  const skip = () => {
    if (S.done || S.choosing) return;
    ctx.skipping = true;
    let j = S.i; const cur = shots[S.i];
    if (cur && cur.lines) for (let l = Math.max(0, S.line + 1); l < cur.lines.length; l++) cur.lines[l][2] && cur.lines[l][2](ctx);
    while (++j < shots.length && !shots[j].choice) { const s2 = shots[j]; s2.enter && s2.enter(ctx); for (const L2 of s2.lines || []) L2[2] && L2[2](ctx); }
    ctx.skipping = false;
    if (j >= shots.length) return finish();
    S.i = j - 1; S.full = ''; S.shown = 0; nextShot();
  };
  const advance = () => {
    if (S.done || S.choosing) return;
    const sh = shots[S.i];
    if (S.shown < S.full.length) { S.shown = S.full.length; $('.txt').textContent = S.full; return; }
    if (sh.lines && S.line < sh.lines.length) nextLine();
    else if (!sh.dur || S.t >= sh.dur * 0.5) nextShot();
  };
  root.addEventListener('pointerdown', (e) => { if (e.target.closest('.skip')) return; advance(); });
  $('.skip').onclick = (e) => { e.stopPropagation(); skip(); };
  const keyH = (e) => { if (!active) return removeEventListener('keydown', keyH); if (S.choosing) { const n = parseInt(e.key, 10); if (n >= 1 && root.querySelector(`.choices button[data-i="${n - 1}"]:not([disabled])`)) root.querySelector(`.choices button[data-i="${n - 1}"]`).click(); return; } if (['Space', 'Enter', 'KeyJ'].includes(e.code)) { e.preventDefault(); advance(); } if (e.code === 'Escape') skip(); };
  addEventListener('keydown', keyH);
  active = (dt) => {
    if (S.done) return;
    const sh = shots[S.i]; if (!sh) return;
    S.t += dt;
    // camera: interpolate from → to over the shot
    const k = ease(Math.min(1, (sh.perLine ? S.t - (S.lineT || 0) : S.t) / (sh.move || sh.dur || 4)));
    let look;
    if (sh.pose) { const o = sh.pose(ctx, k, S.who, S.line); R.camera.position.copy(o[0]); look = o[1]; }
    else { const cam = sh.cam(ctx, S.who, S.line), to = sh.to ? sh.to(ctx, S.who, S.line) : cam; R.camera.position.lerpVectors(cam[0], to[0], k); look = new THREE.Vector3().lerpVectors(cam[1], to[1], k); }
    R.camera.lookAt(look);
    if (sh.roll) R.camera.rotateZ(Array.isArray(sh.roll) ? sh.roll[0] + (sh.roll[1] - sh.roll[0]) * k : sh.roll);
    const fovT = Array.isArray(sh.fov) ? sh.fov[0] + (sh.fov[1] - sh.fov[0]) * k : sh.fov || 40;
    R.camera.fov += (fovT - R.camera.fov) * Math.min(1, dt * 6); R.camera.updateProjectionMatrix();
    // depth of field / rack focus: dof {focus} or {from, to} in metres (render.js setDOF hook)
    if (sh.dof) { const f = sh.dof.from !== undefined ? sh.dof.from + (sh.dof.to - sh.dof.from) * k : typeof sh.dof.focus === 'function' ? sh.dof.focus(ctx, k) : sh.dof.focus ?? R.camera.position.distanceTo(look); setDof(true, f, sh.dof.aperture ?? 0.6); }
    else setDof(false);
    if (S.speaker && (S.portraitT -= dt) <= 0) { S.portraitT = 0.5; const a = S.speaker; a.char.root.updateMatrixWorld(true); const hc = headCam({ char: a.char, yaw: a.yaw }, 0.8, 0.18); snapshot(null, hc.pos, hc.look, $('.pt canvas'), 24); }
    sh.tick && sh.tick(ctx, S.t, dt); ctx.tickExtra && ctx.tickExtra(dt);
    for (const a of Object.values(ctx.actors || {})) a.tick && a.tick(dt);
    if (S.shown < S.full.length) { S.shown = Math.min(S.full.length, S.shown + dt * 55); $('.txt').textContent = S.full.slice(0, Math.floor(S.shown)); }
    $('.next').style.opacity = S.shown >= S.full.length && S.line >= 0 && S.line < (sh.lines || []).length ? 1 : 0;
    if (!S.choosing && sh.dur && S.t >= sh.dur && (!sh.lines || S.line >= sh.lines.length)) nextShot();
  };
  nextShot();
}
export function updateScene(dt) { if (active) active(dt); }
function setDof(on, f, a) { if (RN.setDOF) RN.setDOF(on, f, a); else if (on) FX.dof = { on: true, focus: f, aperture: a }; else if (FX.dof) FX.dof.on = false; }
// world-space head height of an actor (head bone when the rig has one)
const _hv = new THREE.Vector3();
export function headY(a) { const J = a.char && a.char.joints; if (J && J.head && a.char.root.visible !== undefined) { a.char.root.updateMatrixWorld(true); J.head.getWorldPosition(_hv); if (_hv.y > a.pos.y + 0.6 && _hv.y < a.pos.y + 3) return _hv.y + 0.08; } return a.pos.y + 1.6 * (a.char.custom?.height || 1); }
// camera move helpers for scripts
export const shotKit = {
  // slow push-in on an actor's face (character close-up)
  // the camera sits at eye level, a little above the face, so the face lands in the upper-middle of the frame above the dialogue band
  closeUp: (a, side = 0.3, d0 = 1.5, d1 = 1.2) => (ctx, k) => { const f = new THREE.Vector3(Math.sin(a.yaw), 0, Math.cos(a.yaw)), s = new THREE.Vector3(f.z, 0, -f.x); const d = d0 + (d1 - d0) * k; const h = headY(a); return [a.pos.clone().addScaledVector(f, d).addScaledVector(s, side).setY(h + 0.02), a.pos.clone().setY(h - 0.16).addScaledVector(s, -0.12)]; },
  // orbit around a point
  orbit: (center, r, h, a0, a1, lookY = 1.4) => (ctx, k) => { const c = typeof center === 'function' ? center() : center; const a = a0 + (a1 - a0) * k; return [new THREE.Vector3(c.x + Math.sin(a) * r, c.y + h, c.z + Math.cos(a) * r), c.clone().setY(c.y + lookY)]; },
};

// an actor wrapper: breathing idle, optional walk, facing
function actor(char, pos, yaw, temp = true) {
  const a = { char, pos: pos.clone(), yaw, temp, pose: POSES.idle, t: Math.random() * 5, walkTo: null };
  char.root.position.copy(a.pos); char.root.rotation.y = yaw; if (temp) R.scene.add(char.root);
  a.tick = (dt) => {
    a.t += dt;
    if (a.walkTo) { const d = a.walkTo.clone().sub(a.pos).setY(0); const l = d.length();
      if (l < 0.1) a.walkTo = null; else { a.pos.addScaledVector(d.normalize(), Math.min(l, dt * 2.2)); a.yaw = Math.atan2(d.x, d.z); applyPose(char, lerpPose(POSES.run1, POSES.run2, (Math.sin(a.t * 7) + 1) / 2)); } }
    if (!a.walkTo) applyPose(char, lerpPose(POSES.idle, a.pose, a.pose === POSES.idle ? (Math.sin(a.t * 1.6) + 1) * 0.02 : 1));
    char.root.position.copy(a.pos); char.root.rotation.y = a.yaw;
  };
  return a;
}
const face = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const makeActor = actor;
export { skyCrack };
// a gate opening (Senkaimon / Garganta / Quincy light pillar) that delivers an actor: onArrive fires mid-way
export function gateFx(kind, pos, yaw, onArrive) {
  const door = gate(kind, pos.clone().add(new THREE.Vector3(Math.sin(yaw) * -0.6, 0, Math.cos(yaw) * -0.6)), yaw); sfxPlay(kind === 'garganta' ? 'garganta' : 'senkaimon');
  const t0 = performance.now(); let t = 0, arrived = false; const iv = setInterval(() => { t = (performance.now() - t0) / 1000; door.scale.setScalar(Math.min(1, t * 1.6));
    door.traverse((o) => { if (o.userData.door) o.position.x = o.userData.door * (0.65 + Math.min(1.4, Math.max(0, t - 0.6) * 1.4)); });
    if (t > 1.0 && !arrived) { arrived = true; onArrive && onArrive(); wipe(true); impactFrame(2); }
    if (t > 1.9) door.scale.setScalar(Math.max(0.01, 1 - (t - 1.9) * 2));
    if (t > 2.5) { clearInterval(iv); World.group.remove(door); } }, 50);
}

// ---------- scripts ----------
const ALLY_LINES = {
  soul_reaper: (n) => [
    ['RUKIA', `So you're the one the Thirteenth Division sent. ${n}, right?`],
    [n.toUpperCase(), `Reporting for duty. I was told Karakura has a Hollow problem.`],
    ['RUKIA', `"Problem" is generous. Sightings have tripled in a week — and they aren't only coming from Hueco Mundo.`],
  ],
  quincy: (n) => [
    ['URYŪ', `You're late. I felt your Reishi gathering from across the river.`],
    [n.toUpperCase(), `${n}. So you've noticed it too — the Hollows.`],
    ['URYŪ', `Hard not to. They're crossing over faster than the Soul Reapers can purify them. And when the Soul Reapers fall behind, people die.`],
  ],
  hollow: (n) => [
    ['GRIMMJOW', `Tch. So you're the new Arrancar everyone keeps whispering about.`],
    [n.toUpperCase(), `${n}. Who sent you to babysit me?`],
    ['GRIMMJOW', `Nobody sends me anywhere. Something is dragging Hollows out of Hueco Mundo by the hundreds. I want to know who has the nerve.`],
  ],
};
const ALLY_LINES2 = {
  soul_reaper: (n) => [['RUKIA', `...Do you feel that? Something beneath this world is pulling at its seams.`], ['RUKIA', `Here they come. Show me what the Academy taught you, ${n}.`]],
  quincy: (n) => [['URYŪ', `That tear in the sky... that is no Garganta.`], ['URYŪ', `Draw your bow. We'll find answers once the town is safe.`]],
  hollow: (n) => [['GRIMMJOW', `Heh. Look at that sky. Whatever's on the other side is hungry.`], ['GRIMMJOW', `Kill whatever crawls out. Try to keep up.`]],
};

export function prologue(race, allyDef, allyCustom, onDone) {
  const p = G.player, n = p.custom.name || 'Nameless';
  const allyKey = allyDef.short;
  const colors = { [allyKey]: allyDef.custom.colors.glow, [n.toUpperCase()]: p.custom.colors.glow };
  const spot = new THREE.Vector3(0, 0, -24); // on the river road, by the bridge
  const ally = actor(buildCharacter(allyCustom(allyDef)), spot.clone().add(V([1.2, 0, -1])), 0);
  const me = actor(p.char, spot.clone().add(V([-1, 0, 1.6])), Math.PI * 0.85, false);
  ally.yaw = face(ally.pos, me.pos); ally.char.root.visible = false;
  const ctx = { actors: { ally, me }, colors, speakers: { [allyKey]: ally, [n.toUpperCase()]: me } };
  const kind = race === 'soul_reaper' ? 'senkaimon' : race === 'hollow' ? 'garganta' : 'pillar';
  let door = null, crack = null;
  me.char.root.visible = false;
  setMusic({ realm: 'karakura', inCombat: false, intensity: 0 });
  const mid = () => me.pos.clone().lerp(ally.pos, 0.5).setY(1.5);
  // over-the-shoulder: camera behind `from`, framing `to`'s face; k pushes in slightly
  const ots = (from, to, k) => { const d = to.pos.clone().sub(from.pos).setY(0).normalize(); const side = new THREE.Vector3(d.z, 0, -d.x);
    const back = 2.3 - k * 0.3; return [from.pos.clone().addScaledVector(d, -back).addScaledVector(side, 1.05).setY(1.7), to.pos.clone().setY(1.45).addScaledVector(side, -0.25)]; };
  playScene([
    { caption: 'KARAKURA TOWN', dur: 4.5, cam: () => [V([2, 42, -78]), V([0, 0, -10])], to: () => [V([3, 20, -58]), V([-6, 2, -20])] },
    { caption: 'Spiritual pressure runs strangely high here. The living, the dead, and the things that hunt them all cross paths.', dur: 5, cam: () => [V([-30, 3, -36]), V([30, 6, -50])], to: () => [V([-18, 3, -38]), V([30, 9, -60])] },
    { dur: 2.6, cam: () => [me.pos.clone().add(V([4.5, 1.6, -5])), me.pos.clone().setY(1.6)], to: () => [me.pos.clone().add(V([3.5, 1.4, -4])), me.pos.clone().setY(1.5)],
      enter: () => { door = gate(kind, me.pos.clone().add(V([0, 0, 0.6])), 0); sfxPlay(kind === 'garganta' ? 'garganta' : 'senkaimon'); },
      tick: (c, t) => { if (!door) return; door.scale.setScalar(Math.min(1, t * 1.6));
        door.traverse((o) => { if (o.userData.door) o.position.x = o.userData.door * (0.65 + Math.min(1.4, Math.max(0, t - 0.6) * 1.4)); });
        if (t > 1.2 && !me.char.root.visible) { me.char.root.visible = true; wipe(true); impactFrame(2); }
        if (t > 1.9) door.scale.setScalar(Math.max(0.01, 1 - (t - 1.9) * 2)); } },
    // dialogue: alternate over-the-shoulder and close-up framings per line; rack focus onto the speaker
    { pose: (c, k, who, line) => { const sp = who === allyKey ? ally : me, ls = who === allyKey ? me : ally;
        return line % 2 === 0 ? (() => { const a = ots(ls, sp, 0), b = ots(ls, sp, 1); return [a[0].lerp(b[0], k), a[1].lerp(b[1], k)]; })() : shotKit.closeUp(sp, 0.35, 1.7, 1.35)(c, k); },
      move: 5, perLine: true, fov: 36, dof: { from: 1.0, to: 2.2, aperture: 0.55 },
      enter: () => { ally.char.root.visible = true; me.yaw = face(me.pos, ally.pos); if (door) World.group.remove(door); },
      lines: ALLY_LINES[race](n) },
    { dur: 4.2, cam: () => [mid().add(V([-1, 0, 3])), V([20, 60, -200])], to: () => [mid().add(V([-1.5, -0.3, 4])), V([20, 90, -200])], fov: [50, 44], roll: [0, -0.05], dof: { from: 1.5, to: 60, aperture: 0.5 },
      enter: () => { crack = skyCrack(); sfxPlay('roar'); FX.monoTarget = 0.3; ally.pose = POSES.guard; },
      tick: (c, t) => { crack.scale.setScalar(Math.min(1, 0.01 + t * 0.5)); } },
    { pose: (c, k, who, line) => line === 0 ? shotKit.orbit(mid(), 4.2, 0.2, Math.atan2(me.pos.x - ally.pos.x, me.pos.z - ally.pos.z) + 1.2, Math.atan2(me.pos.x - ally.pos.x, me.pos.z - ally.pos.z) + 1.7, 0.1)(c, k) : shotKit.closeUp(ally, -0.3, 1.6, 1.3)(c, k),
      move: 6, perLine: true, fov: 34, dof: { focus: 1.8, aperture: 0.5 },
      enter: () => { FX.monoTarget = 0; }, lines: ALLY_LINES2[race](n) },
  ], ctx, () => {
    R.scene.remove(ally.char.root); me.char.root.visible = true;
    p.pos.copy(me.pos); p.yaw = me.yaw; p.syncVisual(); G.cam.yaw = p.yaw + Math.PI; G.cam.pos.copy(R.camera.position);
    World.crack = crack;
    onDone && onDone();
  });
}

// short captioned bridge scenes between chapters, around the player
export function bridge(lines, captions, onDone, opts = {}) {
  const p = G.player; const me = actor(p.char, p.pos.clone(), p.yaw, false);
  const n = (p.custom.name || 'Nameless').toUpperCase();
  const colors = { ...(opts.colors || {}), [n]: p.custom.colors.glow };
  // captions: slow orbit around the player, alternating direction, with a gentle rack focus
  const shots = captions.map((c, i) => ({ caption: c, dur: 4, fov: [46, 40], dof: { from: 9, to: 6, aperture: 0.35 }, pose: (ctx, k) => shotKit.orbit(p.pos, 7 - k * 1.2, 2.2 + i * 0.6 - k * 0.4, i * 2 + 1, i * 2 + 1 + (i % 2 ? -0.5 : 0.5), 1.45)(ctx, k) }));
  // optional ally standing beside the player for its lines (opts.ally = custom, opts.allyKey = speaker name)
  const actors = { me }, speakers = { [n]: me };
  if (opts.ally && opts.allyKey) {
    const side = V([Math.cos(p.yaw), 0, -Math.sin(p.yaw)]);
    const al = actor(buildCharacter(opts.ally), p.pos.clone().addScaledVector(side, 1.4).add(V([Math.sin(p.yaw) * 0.8, 0, Math.cos(p.yaw) * 0.8])), 0);
    al.yaw = face(al.pos, p.pos); actors.ally = al; speakers[opts.allyKey] = al;
  }
  if (lines && lines.length) {
    const al = actors.ally;
    shots.push(al
      ? { pose: (ctx, k, who) => shotKit.closeUp(who === opts.allyKey ? al : me, who === opts.allyKey ? 0.35 : -0.35, 1.7, 1.35)(ctx, k), perLine: true, move: 5, fov: 36, dof: { from: 1.0, to: 2.0, aperture: 0.5 }, lines }
      : { cam: () => [p.pos.clone().add(V([Math.sin(p.yaw) * 3, 1.6, Math.cos(p.yaw) * 3])), p.pos.clone().setY(1.55)], to: () => [p.pos.clone().add(V([Math.sin(p.yaw + 0.3) * 2.6, 1.6, Math.cos(p.yaw + 0.3) * 2.6])), p.pos.clone().setY(1.55)], move: 8, fov: 34, lines });
  }
  playScene(shots, { actors, colors, speakers }, () => { p.syncVisual(); onDone && onDone(); });
}

// ---------- tutorial hints (one short line, bottom-centre, fades) ----------
let hintEl = null, hintT = 0;
export function hint(text, secs = 5) {
  if (!hintEl) { hintEl = document.createElement('div'); hintEl.id = 'hint'; document.getElementById('ui').appendChild(hintEl); }
  hintEl.innerHTML = text; hintEl.classList.add('on'); hintT = secs;
}
export function updateHints(dt) { if (hintEl) hintEl.style.visibility = document.body.classList.contains('cutscene') ? 'hidden' : ''; if (hintT > 0) { hintT -= dt; if (hintT <= 0 && hintEl) hintEl.classList.remove('on'); } }
// debug handle for automated tests
if (typeof window !== 'undefined') window.__story = { testPrologue() { const d = G.allies[0]; prologue(G.player.race, d, (x) => { const c = defaultCustom(x.custom.race); const col = c.colors; Object.assign(c, x.custom); c.colors = { ...col, ...x.custom.colors }; c.name = x.name; return c; }, () => {}); } };
