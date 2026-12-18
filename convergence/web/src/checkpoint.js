// Checkpoint retry. Before each fight the player's position and state are snapshotted (automatically when
// combat starts, or explicitly by story/missions through setCheckpoint). On defeat an ink-style overlay
// offers RETRY (default: back to the moment before the fight, enemies reset to full strength) or
// RETURN TO SAFE POINT (the open world's respawn, registered with setSafePointHandler).
//
// API
//   setCheckpoint({ id, label, retry(cp), safe() })  explicit checkpoint, taken now. retry() runs after the
//                                                   player has been restored (custom fight reset).
//   setSafePointHandler(fn)                          global "Return to safe point" (main.js: respawn)
//   clearCheckpoint(), getCheckpoint(), retryCheckpoint(), returnToSafePoint()
// Events: 'checkpoint' {id}, 'checkpointRetry' {id}, 'checkpointSafe' {id}
import { G, on, emit, endWitch, slowmo } from './game.js';
import { spawnEnemy } from './enemies.js';
import { clearProjectiles } from './abilities.js';
import { snapCamera } from './camera.js';
import { FX } from './render.js';
import { Input } from './input.js';
import { sfxPlay } from './audio.js';

const CP = { cur: null, safe: null, safeT: 0, safeHandler: null, wasCombat: false, calmT: 0, ui: null };
export function getCheckpoint() { return CP.cur; }
export function clearCheckpoint() { CP.cur = null; }
export function setSafePointHandler(fn) { CP.safeHandler = fn; }

function snapPlayer() {
  const p = G.player;
  return { pos: p.pos.clone(), yaw: p.yaw, hp: p.hp, res: p.res, awaken: p.awaken, stamina: p.stamina, camYaw: G.cam.yaw, camPitch: G.cam.pitch };
}
function enemyRecord(e) {
  const o = { ...((e.spawn && e.spawn.o) || {}) };
  if (e.char && !o.custom) o.custom = e.char.custom;
  return { e, type: e.type, pos: (e.spawn ? e.spawn.pos : e.pos).clone(), o, maxHp: e.maxHp, owEnc: e.owEnc };
}
function snapEnemies() {
  const p = G.player;
  return G.enemies.filter((e) => !e.dead && e.pos.distanceTo(p.pos) < 60).map(enemyRecord);
}

export function setCheckpoint(o = {}) {
  if (!G.player) return null;
  const pl = snapPlayer();
  // auto checkpoints prefer the last calm position (a step back from where the fight broke out)
  if (o.auto && CP.safe && G.time - CP.safeT < 8) { pl.pos.copy(CP.safe.pos); pl.yaw = CP.safe.yaw; }
  CP.cur = { id: o.id || 'auto_' + G.frame, label: o.label || '', retry: o.retry || null, safe: o.safe || null, t: G.time, player: pl, enemies: snapEnemies(), auto: !!o.auto };
  emit('checkpoint', { id: CP.cur.id });
  return CP.cur;
}

function nearThreat() {
  const p = G.player; let threat = false, any = false;
  for (const e of G.enemies) {
    if (e.dead) continue; const d = e.pos.distanceTo(p.pos);
    if (d < 30) any = true;
    if (d < 25 && (e.hasToken || e.atk || d < 14)) threat = true;
  }
  return { threat, any };
}

export function tickCheckpoints(dt) {
  const p = G.player; if (!p || p.dead || G.mode !== 'play') return;
  const { threat, any } = nearThreat();
  const inCombat = G.combatT > 0 || threat;
  // calm: remember a safe spot every second
  if (!inCombat && !any && p.onGround) {
    CP.safeT2 = (CP.safeT2 || 0) + dt;
    if (CP.safeT2 > 1) { CP.safeT2 = 0; CP.safe = snapPlayer(); CP.safeT = G.time; }
  }
  // fight starts → snapshot (unless an explicit checkpoint was just set for it)
  if (inCombat && !CP.wasCombat) {
    if (!CP.cur || CP.cur.done || (CP.cur.auto && G.time - CP.cur.t > 20) || (!CP.cur.auto && G.time - CP.cur.t > 90)) setCheckpoint({ auto: true });
  }
  // waves that arrive shortly after the checkpoint belong to the same fight
  if (CP.cur && !CP.cur.done && !CP.cur.retry && G.time - CP.cur.t < 8) {
    for (const e of G.enemies) if (!e.dead && !CP.cur.enemies.some((r) => r.e === e) && e.pos.distanceTo(p.pos) < 60) CP.cur.enemies.push(enemyRecord(e));
  }
  // fight over (calm for 4 s) → the checkpoint is spent; the next fight takes a new one
  CP.calmT = inCombat || any ? 0 : CP.calmT + dt;
  if (CP.cur && CP.calmT > 4 && G.time - CP.cur.t > 3) CP.cur.done = true;
  CP.wasCombat = inCombat;
}

// ---------------- restore ----------------
function restorePlayer(cp) {
  const p = G.player;
  p.dead = false; p.hitstun = 0; p.state = 'neutral'; p.move = null; p.invuln = 90; p.flying = false; p.reishiStand = false;
  if (p.release && p.endRelease) p.endRelease();
  if (cp) {
    const s = cp.player;
    p.pos.copy(s.pos); p.yaw = s.yaw;
    p.hp = Math.max(s.hp, p.maxHp * 0.6); p.res = Math.max(s.res, p.maxRes * 0.5); p.awaken = Math.min(s.awaken, 99);
    G.cam.yaw = s.camYaw; G.cam.pitch = s.camPitch;
  } else p.hp = p.maxHp;
  p.stamina = 100; p.vel.set(0, 0, 0); p.status = {}; p.counterUntil = -1;
  p.comboHits = 0; p.comboT = 0; p.style.reset && p.style.reset();
  if (p.char) p.char.root.visible = true;
  p.syncVisual && p.syncVisual();
}
function resetEnemy(e, rec) {
  e.hp = e.maxHp; e.pos.copy(rec.pos); e.vel.set(0, 0, 0); e.hitstun = 0; e.atk = null; e.attacking = false; e.attackActive = false;
  e.status = {}; e.poise = e.maxPoise; e.staggered = false; e.launched = false; e.juggle = 0; e.cd = 1.2 + Math.random();
  e.releaseToken && e.releaseToken(); e.sync && e.sync();
}
function respawnFrom(rec) {
  const e = spawnEnemy(rec.type, rec.pos.clone(), { ...rec.o, intro: false });
  e.maxHp = e.hp = rec.maxHp; e.cd = 1.5;
  if (rec.owEnc) { e.owEnc = rec.owEnc; if (rec.owEnc.enemies) rec.owEnc.enemies.push(e); }
  rec.e = e; return e;
}
function resetEnemies(cp) {
  const listed = new Set(cp.enemies.map((r) => r.e));
  for (const rec of cp.enemies) {
    const e = rec.e, alive = !e.dead && G.enemies.includes(e);
    if (alive && (e.phase || 1) <= 1) { resetEnemy(e, rec); continue; }
    if (alive) { // a boss already in phase 2+: rebuild it fresh
      e.destroy(); const i = G.enemies.indexOf(e); if (i >= 0) G.enemies.splice(i, 1);
      if (rec.owEnc && rec.owEnc.enemies) { const j = rec.owEnc.enemies.indexOf(e); if (j >= 0) rec.owEnc.enemies.splice(j, 1); }
    }
    respawnFrom(rec);
  }
  // later arrivals that were not part of the snapshot: back to full health, attacks cancelled
  for (const e of G.enemies) if (!e.dead && !listed.has(e) && !cp.enemies.some((r) => r.e === e)) { e.hp = e.maxHp; e.hitstun = 0; e.atk = null; e.attacking = false; e.attackActive = false; e.releaseToken && e.releaseToken(); e.cd = 1.5; }
}
function resume() {
  clearProjectiles(); endWitch();
  G.lock = null; G.soft = null; G.mode = 'play'; G.timeScale = 1; G.slowT = 0; G.hitstop = 0; G.combatT = 0; G.finishable = null;
  FX.monoTarget = 0; FX.letterbox = 0; document.body.classList.remove('cine');
  CP.wasCombat = false;
  try { snapCamera(); } catch (e) { /* ignore */ }
  if (Input.wantLock && !Input.touchOn) { try { document.querySelector('canvas')?.requestPointerLock?.(); } catch (e) { /* ignore */ } }
  emit('hp'); emit('style');
}

export function retryCheckpoint() {
  hideDefeat();
  const cp = CP.cur;
  restorePlayer(cp);
  if (cp && cp.retry) { try { cp.retry(cp); } catch (e) { console.error('checkpoint retry', e); } }
  else if (cp) resetEnemies(cp);
  resume();
  if (cp) { cp.t = G.time; cp.done = false; }
  sfxPlay('uiOk');
  emit('checkpointRetry', { id: cp ? cp.id : null });
}

export function returnToSafePoint() {
  hideDefeat();
  const cp = CP.cur; CP.cur = null;
  const p = G.player; p.dead = false;
  const h = (cp && cp.safe) || CP.safeHandler;
  if (h) { try { h(); } catch (e) { console.error('safe point', e); } }
  else { // fallback: the last calm spot, enemies dispersed
    for (const e of G.enemies) e.destroy && e.destroy(); G.enemies.length = 0;
    restorePlayer(CP.safe ? { player: CP.safe } : null); p.hp = p.maxHp;
  }
  if (p.release && p.endRelease) p.endRelease();
  p.hp = p.maxHp; p.state = 'neutral'; p.hitstun = 0; p.invuln = 60;
  resume();
  sfxPlay('uiOk');
  emit('checkpointSafe', { id: cp ? cp.id : null });
}

// ---------------- defeat overlay (Bleach manga ink) ----------------
const CSS = `
#cp-defeat{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;
  background:radial-gradient(ellipse at center,rgba(0,0,0,.55),rgba(0,0,0,.92));color:#f4f1ea;font-family:inherit;animation:cpIn .5s ease-out}
#cp-defeat .cp-k{font-size:96px;line-height:1;font-weight:900;letter-spacing:.05em;color:#fff;text-shadow:0 0 2px #000,6px 6px 0 #a3121b;transform:rotate(-4deg)}
#cp-defeat .cp-t{font-size:20px;letter-spacing:.6em;text-indent:.6em;opacity:.85}
#cp-defeat .cp-row{display:flex;gap:22px}
#cp-defeat button{font:inherit;font-size:18px;letter-spacing:.2em;padding:14px 34px;border:0;cursor:pointer;color:#111;background:#f4f1ea;
  clip-path:polygon(4% 0,100% 0,96% 100%,0 100%);transition:transform .08s}
#cp-defeat button.cp-sel{background:#fff;color:#a3121b;transform:scale(1.08);box-shadow:0 0 0 3px #000 inset}
#cp-defeat button:not(.cp-sel){opacity:.7}
#cp-defeat .cp-h{font-size:12px;opacity:.55;letter-spacing:.15em}
@keyframes cpIn{from{opacity:0;transform:scale(1.06)}to{opacity:1;transform:none}}`;
function showDefeat() {
  if (CP.ui) return;
  if (document.pointerLockElement) { Input.locked = false; try { document.exitPointerLock(); } catch (e) { /* ignore */ } }
  // prefer the HUD's ink defeat screen (ui/screens.js via window.__UI); fall back to our own overlay
  const UI = typeof window !== 'undefined' && window.__UI;
  if (UI && UI.defeatScreen) {
    const st = G.stats || {}, p = G.player;
    const tips = ['Dodge (Shift) right as an attack lands to trigger Reiraku slow motion.', 'Tap guard (C) as a hit connects for a Just Guard.', 'Hold RMB to launch, then keep pressing LMB for an air combo.', 'Red flashes are unblockable: flash step through them.', 'Fill the gauge and press V to release your power.'];
    try {
      const h = UI.defeatScreen({ stats: [['Enemies purified', st.kills || 0], ['Max combo', Math.max(st.maxCombo || 0, p ? p.comboHits : 0)]], tip: tips[Math.floor(Math.random() * tips.length)],
        onRetry: () => { CP.ui = null; retryCheckpoint(); }, onSafe: () => { CP.ui = null; returnToSafePoint(); } });
      CP.ui = { ext: h }; return;
    } catch (e) { console.error('defeatScreen', e); }
  }
  if (!document.getElementById('cp-style')) { const st = document.createElement('style'); st.id = 'cp-style'; st.textContent = CSS; document.head.appendChild(st); }
  if (document.pointerLockElement) { Input.locked = false; try { document.exitPointerLock(); } catch (e) { /* ignore */ } }
  const d = document.createElement('div'); d.id = 'cp-defeat';
  d.innerHTML = `<div class="cp-k">敗北</div><div class="cp-t">DEFEATED</div><div class="cp-row"><button class="cp-sel" data-a="retry">RETRY</button><button data-a="safe">RETURN TO SAFE POINT</button></div><div class="cp-h">Enter / LMB · confirm &nbsp;&nbsp; ← → · choose</div>`;
  (document.getElementById('ui') || document.body).appendChild(d);
  const btns = [...d.querySelectorAll('button')]; let sel = 0;
  const pick = (i) => { sel = i; btns.forEach((b, k) => b.classList.toggle('cp-sel', k === i)); };
  const go = () => (sel === 0 ? retryCheckpoint() : returnToSafePoint());
  btns.forEach((b, i) => { b.onmouseenter = () => pick(i); b.onclick = (e) => { e.stopPropagation(); pick(i); go(); }; });
  const key = (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowUp') pick(0);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'ArrowDown' || e.code === 'Tab') { e.preventDefault(); pick(1); }
    else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyJ') { e.preventDefault(); go(); }
  };
  addEventListener('keydown', key);
  // gamepad: stick / d-pad chooses, A confirms, B = safe point
  const prev = { jump: true, special: true, x: 0 };
  const poll = () => {
    if (!CP.ui) return;
    const mx = Input.move.x, j = Input.held.jump || Input.held.confirm, b = Input.held.special || Input.held.back;
    if (Input.mode === 'pad') {
      if (mx < -0.5 && prev.x >= -0.5) pick(0); if (mx > 0.5 && prev.x <= 0.5) pick(1);
      if (j && !prev.jump) { go(); return; }
      if (b && !prev.special) { pick(1); go(); return; }
    }
    prev.jump = j; prev.special = b; prev.x = mx;
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
  CP.ui = { d, key };
  sfxPlay('ui');
}
function hideDefeat() { if (!CP.ui) return; if (CP.ui.ext) { try { CP.ui.ext.close(); } catch (e) { /* ignore */ } CP.ui = null; return; } removeEventListener('keydown', CP.ui.key); CP.ui.d.remove(); CP.ui = null; }

export function initCheckpoints() {
  G.checkpoint = { setCheckpoint, setSafePointHandler, clearCheckpoint, retryCheckpoint, returnToSafePoint, getCheckpoint };
  // registered from game.js, so it runs before main.js's own 'defeat' listener (which bails on mode 'over')
  on('defeat', () => {
    if (G.mode === 'over' || CP.ui) return;
    G.mode = 'over'; endWitch(); FX.monoTarget = 1; slowmo(0.3, 1.5);
    setTimeout(showDefeat, 1100);
  });
  on('storyFight', (d) => { if (!CP.cur || CP.cur.done || G.time - CP.cur.t > 3) setCheckpoint({ id: d && d.id, label: 'story' }); });
}
if (typeof window !== 'undefined') window.__CP = { CP, setCheckpoint, retryCheckpoint, returnToSafePoint, getCheckpoint };
