// ================= COMBAT OVERHAUL =================
// 1) Flash step: only the start of a dash is untouchable. Dash right as a hit lands and you flash-step behind the
//    attacker (time slows, the screen cuts to an inverted manga panel, your next hits crit). Late dashes get hit.
// 2) Commitment: you move slower while swinging, so you cannot attack and kite at full speed.
// 3) Bosses: hit hard, keep pressure on, chain melee strings, read dashes, and blast you away if you stand in their
//    face holding attack. Openings are short and earned. Every boss also gets a kind-specific string of its own.
// 4) Spiritual pressure: a boss's arrival weighs on the screen and drops lesser enemies to their knees (visual).
// 5) Impact frames: inverted panels with speed lines on flash steps, phase changes, boss and elite kills, ultimates.

const FLASH_WIN = 0.2;
// ---------- dash: early window only ----------
{ const dg = dodge; dodge = function () { const p = E && E.p; const had = p && p.dodgeCh; dg(); if (p && p.dodgeT > 0 && had !== p.dodgeCh) { p.iframe = Math.min(p.iframe, 0.02); p.dashSeen = (p.dashSeen || []).filter(t => E.t - t < 1.6); p.dashSeen.push(E.t); } }; }
{ const hp = hurtPlayer; hurtPlayer = function (d, src, srcPos, o = {}) { const p = E && E.p; if (!p) return hp(d, src, srcPos, o);
  if (p.dodgeT > 0 && p.dodgeStart != null && E.t - p.dodgeStart >= FLASH_WIN + (E.m.parryWindow || 0)) { const keep = p.dodgeT; p.dodgeT = 0; const r = hp(d, src, srcPos, o); if (E && E.p) E.p.dodgeT = keep; return r; }
  return hp(d, src, srcPos, o); }; }
// perfect dash -> flash step behind the attacker
{ const pd = perfectDodge; perfectDodge = function (src, o) { const p = E.p, refund = !p.lastFlashT || E.t - p.lastFlashT > 1.2; const ch = p.dodgeCh; pd(src, o); if (!refund) p.dodgeCh = ch; p.lastFlashT = E.t;
  const sx = p.x, sy = p.y;
  if (src && src.hp > 0 && !(o && o.proj) && dist(src, p) < 320) { const a = Math.atan2(src.y - p.y, src.x - p.x); p.x = clamp(src.x + Math.cos(a) * (src.r + 24), 30, WW - 30); p.y = clamp(src.y + Math.sin(a) * (src.r + 24), 30, WH - 30); collideCircle(p, p.r); p.face = a + Math.PI; p.dodgeT = 0; }
  for (let i = 0; i <= 6; i++) (p.ghosts = p.ghosts || []).push({ x: lerp(sx, p.x, i / 6), y: lerp(sy, p.y, i / 6), t: 0.3 + i * 0.03, face: p.face });
  fxLine(sx, sy, p.x, p.y, '#e8fbff', 3, 0.22); fxText(p.x, p.y - 40, 'FLASH STEP', '#bff4ff', true);
  impactFrame(p.x, p.y, '#bff4ff', 0.14); E.hitStop = Math.max(E.hitStop, 0.08); }; }

// ---------- impact frames (manga panel) ----------
function impactFrame(x, y, col, dur = 0.16) { if (!E || reduced() || (E.impact && E.impact.t > 0.05) || (E.lastImpact && E.t - E.lastImpact < 0.5)) return; E.lastImpact = E.t; E.impact = { x, y, col, t: dur, max: dur, seed: Math.random() * 6 }; }
function drawImpact(x, vw, vh) { const I = E.impact; if (!I) return; I.t -= Math.min(0.05, E.lastDt || 0.016) * (E.hitStop > 0 ? 0.6 : 1); if (I.t <= 0) { E.impact = null; return; }
  const k = I.t / I.max, zs = E.scale * (1 + (E.zoomP || 0)) / E.dpr, px = (I.x - E.cam.x) * zs + vw / 2, py = (I.y - E.cam.y) * zs + vh / 2;
  x.save(); x.globalCompositeOperation = 'difference'; x.fillStyle = `rgba(255,255,255,${k > 0.35 ? 1 : k / 0.35})`; x.fillRect(0, 0, vw, vh); x.globalCompositeOperation = 'source-over';
  // speed lines toward the focus
  x.fillStyle = `rgba(0,0,0,${0.85 * k})`; const R = Math.hypot(vw, vh);
  for (let i = 0; i < 46; i++) { const a = I.seed + i * 0.1366 + Math.sin(i * 7.1) * 0.05, w = 0.008 + (i % 3) * 0.006, r0 = 70 + (i * 37 % 60); x.beginPath(); x.moveTo(px + Math.cos(a) * r0, py + Math.sin(a) * r0); x.lineTo(px + Math.cos(a - w) * R, py + Math.sin(a - w) * R); x.lineTo(px + Math.cos(a + w) * R, py + Math.sin(a + w) * R); x.closePath(); x.fill(); }
  // panel border cut
  x.strokeStyle = `rgba(0,0,0,${k})`; x.lineWidth = 7; x.beginPath(); x.moveTo(-10, vh * 0.18); x.lineTo(vw + 10, vh * 0.1); x.moveTo(-10, vh * 0.86); x.lineTo(vw + 10, vh * 0.94); x.stroke();
  x.restore(); }
{ const df = drawForeground; drawForeground = function (x, E, vw, vh) { df(x, E, vw, vh); if (E && E.cfg.room !== 'hub') { drawPressure(x, vw, vh); drawImpact(x, vw, vh); } }; }
{ const pc = bossPhaseChange; bossPhaseChange = function (b) { pc(b); impactFrame(b.x, b.y, b.col2, 0.22); }; }
{ const od = onBossDown; onBossDown = function (b) { od(b); impactFrame(b.x, b.y, '#ffffff', 0.26); E.hitStop = Math.max(E.hitStop, 0.18); }; }
{ const ke = killEnemy; killEnemy = function (e) { ke(e); if (e && e.elite && !e.boss && E) { impactFrame(e.x, e.y, '#ffffff', 0.12); E.hitStop = Math.max(E.hitStop, 0.07); } }; }
{ const ul = ultimate; ultimate = function () { const p = E && E.p, before = p && p.ult; ul(); if (p && before >= 100 && p.ult < 100) { impactFrame(p.x, p.y, '#ffffff', 0.2); E.hitStop = Math.max(E.hitStop, 0.12); } }; }
// heavier hits: finishers and crits stop time a little longer and shove harder
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) { const d = he(e, base, kind, o); if (d && E && !o.dot && kind === 'melee') { const fin = E.p.combo === 0 && E.p.swing >= 1.4; if (fin || E._crit) { E.hitStop = Math.max(E.hitStop, fin ? 0.07 : 0.05); if (!e.boss) { const a = Math.atan2(e.y - E.p.y, e.x - E.p.x); e.x += Math.cos(a) * (fin ? 14 : 8); e.y += Math.sin(a) * (fin ? 14 : 8); } } } return d; }; }

// ---------- spiritual pressure (visual) ----------
{ const sb = spawnBoss; spawnBoss = function (id, extra) { const r = sb(id, extra); if (E) { E.pressure = { t: 0, col: BOSSES[id].col2 === '#111111' ? '#ffffff' : BOSSES[id].col2 };
    for (const e of E.enemies) if (!e.boss && e.hp > 0) { e.st.slow = 2.5; fxText(e.x, e.y - e.r - 10, '…', '#ffffff'); } setTimeout(() => E && E.boss && impactFrame(E.boss.x, E.boss.y, E.pressure ? E.pressure.col : '#fff', 0.2), 400); } return r; }; }
function drawPressure(x, vw, vh) { const P2 = E.pressure; if (!P2 || !E.boss || E.boss.hp <= 0) return; P2.t += E.lastDt || 0.016;
  const b = E.boss, rage = b.phase === 2 ? 1.6 : b.phase === 1 ? 1.25 : 1, beat = (Math.sin(P2.t * 2.2) * 0.5 + 0.5), a = (0.1 + beat * 0.08) * rage * (b.state === 'wind' ? 1.4 : 1);
  const g = x.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.25, vw / 2, vh / 2, Math.max(vw, vh) * 0.7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, hexA(P2.col, Math.min(0.4, a))); x.fillStyle = g; x.fillRect(0, 0, vw, vh);
  // heavy motes pressed downward
  x.fillStyle = hexA(P2.col, 0.35); for (let i = 0; i < 18; i++) { const sx = (i * 97.3 + Math.sin(i) * 40) % vw, sy = (P2.t * (90 + i * 9) * rage + i * 61) % vh; x.fillRect(sx, sy, 1.5, 7 + rage * 3); } }

// ---------- commitment: slower while swinging ----------
// (applied in the engine's movement step through E.p.swingSlow)
{ const st = step; step = function (dt) { if (E && E.p) E.p.swingSlow = E.p.swingT > 0 || (E.btn && E.btn.atk && E.p.atkCd > 0) ? 0.6 : 1; return st(dt); }; }

// ---------- bosses ----------
// harder-hitting, more aggressive, shorter openings
const BOSS_DMG2 = [24, 30, 36, 44, 54];
// per-boss trims from bot runs (skilled bot should win often, the dash-and-hold bot never)
const BOSS_TUNE2 = { iren: { dmg: 0.72 }, gorgath: { dmg: 0.58 }, ilse: { dmg: 0.56 }, kael: { dmg: 0.8, hp: 0.55 }, sen: { dmg: 1.15 }, madame: { dmg: 0.95 }, gnash: { dmg: 1.1 }, marrowmaw: { dmg: 1.0 } };
{ const bt = bossTarget; bossTarget = function (id) { const T = bt(id), a = bossAct(id), t2 = BOSS_TUNE2[id] || {}; T.dmg = T.dmg / BOSS_DMG[a] * BOSS_DMG2[a] * (t2.dmg || 1); T.hp *= t2.hp || 1; return T; }; }
for (const k in PUNISH) PUNISH[k] *= 0.6;
// kind-specific melee strings: short tells, tracking between hits, so they cannot be dashed through blindly
const STRINGS = {
  sword: [{ k: 'cut', w: 0.32, len: 150, wd: 46 }, { k: 'cut', w: 0.22, len: 150, wd: 46, turn: 0.6 }, { k: 'thrust', w: 0.45, len: 260, wd: 30 }],
  beast: [{ k: 'pounce', w: 0.38, r: 70 }, { k: 'pounce', w: 0.28, r: 70 }, { k: 'pounce', w: 0.5, r: 95 }],
  giant: [{ k: 'stomp', w: 0.55, r: 120 }, { k: 'stomp', w: 0.45, r: 150, delay2: true }],
  caster: [{ k: 'burst', w: 0.5, r: 60, n: 3 }, { k: 'burst', w: 0.4, r: 60, n: 4, lead: true }],
  archer: [{ k: 'volley', w: 0.4, n: 5 }, { k: 'snipe', w: 0.6 }],
  collector: [{ k: 'cut', w: 0.35, len: 130, wd: 60 }, { k: 'stomp', w: 0.45, r: 110 }],
};
function bossString(b, i) { const S = STRINGS[b.kind] || STRINGS.sword, s = S[i]; if (!s) return 0; const p = E.p, T = tele(), dmg = b.dmg, col = '#ff3b5c';
  // lead the target a little on later hits, and aim where a fresh dash ended
  const dashRead = p.dashSeen && p.dashSeen.length && E.t - p.dashSeen[p.dashSeen.length - 1] < 0.6;
  const tx = p.x + (s.lead || dashRead ? (p.dodgeDir ? p.dodgeDir.x * 60 : 0) : 0), ty = p.y + (s.lead || dashRead ? (p.dodgeDir ? p.dodgeDir.y * 60 : 0) : 0), a = Math.atan2(ty - b.y, tx - b.x);
  const w = s.w * T * (b.enraged ? 0.85 : 1);
  switch (s.k) {
    case 'cut': { const d = Math.min(70, Math.max(0, dist(p, b) - 60)); b.x += Math.cos(a) * d; b.y += Math.sin(a) * d; E.zones.push({ kind: 'line', x: b.x, y: b.y, ang: a + (s.turn ? rand(-0.15, 0.15) : 0), len: s.len, w: s.wd, delay: w, d0: w, dmg, from: 'e', col, src: b }); break; }
    case 'thrust': E.zones.push({ kind: 'line', x: b.x, y: b.y, ang: a, len: s.len, w: s.wd, delay: w, d0: w, dmg: dmg * 1.3, from: 'e', col, src: b }); setTimeout(() => { if (!E || b.hp <= 0) return; b.x = clamp(b.x + Math.cos(a) * s.len * 0.8, 40, WW - 40); b.y = clamp(b.y + Math.sin(a) * s.len * 0.8, 40, WH - 40); }, w * 1000); break;
    case 'pounce': { const L = Math.min(240, dist({ x: tx, y: ty }, b)); setTimeout(() => { if (!E || b.hp <= 0) return; b.x = clamp(b.x + Math.cos(a) * L, 40, WW - 40); b.y = clamp(b.y + Math.sin(a) * L, 40, WH - 40); }, w * 1000); E.zones.push({ kind: 'circle', x: clamp(b.x + Math.cos(a) * L, 40, WW - 40), y: clamp(b.y + Math.sin(a) * L, 40, WH - 40), r: s.r, delay: w, d0: w, dmg, from: 'e', col, src: b }); break; }
    case 'stomp': E.zones.push({ kind: 'circle', x: b.x, y: b.y, r: s.r, delay: w, d0: w, dmg: dmg * 1.2, from: 'e', col, src: b }); if (s.delay2) E.zones.push({ kind: 'circle', x: b.x, y: b.y, r: s.r * 1.8, delay: w + 0.35, d0: w + 0.35, dmg: dmg * 0.8, from: 'e', col, src: b }); break;
    case 'burst': for (let j = 0; j < s.n; j++) { const rr = j === 0 ? 0 : rand(40, 110), aa = rand(0, 6.28), dl = w + j * 0.12; E.zones.push({ kind: 'circle', x: clamp(tx + Math.cos(aa) * rr, 40, WW - 40), y: clamp(ty + Math.sin(aa) * rr, 40, WH - 40), r: s.r, delay: dl, d0: dl, dmg: dmg * 0.9, from: 'e', col, src: b }); } break;
    case 'volley': setTimeout(() => E && b.hp > 0 && bossFan(b, s.n, 0.7, 330), w * 1000); E.fx.push({ ring: true, x: b.x, y: b.y, r0: b.r, r: b.r + 16, col, life: w, max: w, w: 3 }); break;
    case 'snipe': E.zones.push({ kind: 'line', x: b.x, y: b.y, ang: a, len: 900, w: 16, delay: w, d0: w, dmg: dmg * 1.4, from: 'e', col, src: b }); break;
  }
  return w + 0.12; }
// the string runs as its own move between the boss's signature moves
{ const sm = startMove; startMove = function (b, mv) { if (mv !== 'string') return sm(b, mv); b.lastWasChain = false; b.state = 'move'; let i = 0, t = 0.05; b.mt = 99;
    b.mtick = dt => { t -= dt; if (t > 0) return; const n = (STRINGS[b.kind] || STRINGS.sword).length + (b.phase >= 1 ? 0 : -1); if (i >= Math.max(2, n)) { b.mt = 0; return; } t = bossString(b, i % (STRINGS[b.kind] || STRINGS.sword).length); i++; }; }; }
// interleave the string with the signature moves and keep up the pressure
{ const nm = bossNextMove; bossNextMove = function (b) { b.sinceStr = (b.sinceStr || 0) + 1; if (b.sinceStr >= (b.phase === 0 ? 2 : 1) && BOSSES[b.bid].kind !== 'caster' || b.sinceStr >= 3) { b.sinceStr = 0; return 'string'; } return nm(b); }; }
MOVE_N.string = ''; PUNISH.string = 0.45;
// a dash read: right after a dash, an idle boss punishes where you landed
// a pressure burst: stand in its face and keep hitting, and it blasts you away
{ const bs = bossStep; bossStep = function (b, dt, spdMul) { const p = E.p;
  b.hitLog = (b.hitLog || []).filter(t => E.t - t < 1.6);
  if (b.state === 'idle' || b.state === 'move') {
    if (!b.burstCd || E.t > b.burstCd) { if (b.hitLog.length >= 7 && dist(p, b) < b.r + 90) { b.burstCd = E.t + 4; b.hitLog = []; const T = tele(), w = 0.32 * T; E.zones.push({ kind: 'circle', x: b.x, y: b.y, r: b.r + 95, delay: w, d0: w, dmg: b.dmg * 1.1, from: 'e', col: '#ffffff', src: b, follow: b, burst: true }); fxText(b.x, b.y - b.r * 1.7, 'PRESSURE!', '#ffffff', true); } }
    if (b.state === 'idle' && p.dashSeen && p.dashSeen.length >= 2 && E.t - p.dashSeen[p.dashSeen.length - 1] < 0.25 && (!b.readCd || E.t > b.readCd)) { b.readCd = E.t + 2.6 - b.phase * 0.5; const T = tele(), w = 0.42 * T; E.zones.push({ kind: 'circle', x: p.x + (p.dodgeDir ? p.dodgeDir.x * 50 : 0), y: p.y + (p.dodgeDir ? p.dodgeDir.y * 50 : 0), r: 72, delay: w, d0: w, dmg: b.dmg, from: 'e', col: '#ff3b5c', src: b }); }
  }
  const r = bs(b, dt, spdMul);
  // stay close: idle bosses press in instead of hovering at range (archers and casters keep some distance)
  if (b.state === 'idle') { const far = b.kind === 'archer' || b.kind === 'caster' ? 190 : 70, d = dist(p, b); if (d > far) { const a = Math.atan2(p.y - b.y, p.x - b.x), sp = b.spd * spdMul * (b.enraged ? 1.3 : 1.05); b.x += Math.cos(a) * sp * 0.5 * dt; b.y += Math.sin(a) * sp * 0.5 * dt; } b.stT = Math.min(b.stT, 0.55 - b.phase * 0.12); }
  return r; }; }
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) { const d = he(e, base, kind, o); if (d && e && e.boss && !o.dot && E) (e.hitLog = e.hitLog || []).push(E.t); return d; }; }

// ---------- controls hint bar: only in the first tutorial room unless switched on ----------
{ const kb = buildKbBar; buildKbBar = function () { kb(); const show = (E && E.cfg && E.cfg.room === 'intro') || SV.settings.showKeys; const b = document.getElementById('kbBar'); if (b && !show) b.remove(); document.body.classList.toggle('nohints', !show); }; }
{ const hs = hubSettings; hubSettings = function (b) { hs(b); const S = SV.settings; const div = document.createElement('div'); div.className = 'opt';
  div.innerHTML = `<label>Controls hints</label><div class="chips"><button class="chip ${!S.showKeys ? 'on' : ''}" data-sk="0">Hidden</button><button class="chip ${S.showKeys ? 'on' : ''}" data-sk="1">Shown</button></div>`;
  const first = b.querySelector('.opt'); if (first) first.after(div); else b.prepend(div);
  div.querySelectorAll('[data-sk]').forEach(c => c.onclick = () => { S.showKeys = c.dataset.sk === '1'; save(); openStation('settings'); }); }; }
