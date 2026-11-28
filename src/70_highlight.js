// ---------- 2D top-down arcade highlight engine ----------
// Logical pitch: 360 x 600, attacking the goal at the top. Ball has ground position (x,y) and height z.
const HW = 360, HH = 600, GY = 72, GH = 50, GCX = 180, BAR = 34, BR = 4.5;
const OUT = {
  goal: { r: 1.0, t: 'GOAL!', c: '#ffd23f' }, saved: { r: 0.05, t: 'SAVED', c: '#3fc1ff' }, post: { r: 0.1, t: 'OFF THE WOODWORK!', c: '#3fc1ff' },
  miss: { r: -0.15, t: 'OFF TARGET', c: '#c9cfe8' }, blocked: { r: -0.05, t: 'BLOCKED', c: '#c9cfe8' }, tackled: { r: -0.2, t: 'DISPOSSESSED', c: '#ff5b3a' },
  mistimed: { r: -0.15, t: 'MISTIMED', c: '#c9cfe8' }, outjumped: { r: -0.1, t: 'OUT-JUMPED', c: '#c9cfe8' },
  assist: { r: 0.75, t: 'ASSIST!', c: '#ffd23f' }, chance: { r: 0.2, t: 'CHANCE CREATED', c: '#3fc1ff' }, intercepted: { r: -0.2, t: 'INTERCEPTED', c: '#ff5b3a' },
  offside: { r: -0.1, t: 'OFFSIDE', c: '#ff5b3a' }, overhit: { r: -0.15, t: 'OVERHIT', c: '#c9cfe8' }, claimed: { r: -0.1, t: 'KEEPER CLAIMS', c: '#c9cfe8' },
  tackle: { r: 0.35, t: 'TACKLE WON!', c: '#29b866' }, block: { r: 0.4, t: 'BLOCKED!', c: '#29b866' }, gksave: { r: 0, t: 'KEEPER SAVES', c: '#3fc1ff' },
  wide: { r: 0.05, t: 'OFF TARGET', c: '#29b866' }, conceded: { r: -0.35, t: 'CONCEDED', c: '#ff5b3a' }, foul: { r: -0.3, t: 'FOUL', c: '#ff5b3a' },
  pen: { r: -0.5, t: 'PENALTY GIVEN', c: '#ff5b3a' } };
let S = null;

function openHighlight(type, M, done) {
  const ov = $('#hl'), cv = $('#hlc'), fx = M.fx;
  ov.hidden = false; SFX.init();
  S = { type, M, fx, done, t: 0, phase: 'aim', out: null, endAt: 0,
    mode: type === 'block' ? 'defend' : type === 'throughball' || type === 'cross' ? 'pass' : 'attack',
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, lat: 0, dip: 0, owner: 'me' }, me: { x: 180, y: 400, r: 10 },
    mates: [], opps: [], blockers: [], trail: [], path: null, fric: fx.weather === 'rain' ? 0.55 : fx.weather === 'snow' ? 1.5 : 0.85, puddles: [], parts: [],
    myCol: fx.my.col, oppCol: fx.opp.col, fierce: fx.rivalry >= 50 ? 1.12 : 1, limit: 99, hint: '', shake: 0, snap: null, celebrate: 0, msg: null, cv, raf: 0 };
  if (fx.weather === 'rain') for (let i = 0; i < 7; i++) S.puddles.push({ x: rand(30, 330), y: rand(110, 560), rx: rand(14, 34), ry: rand(6, 13) });
  const np = fx.weather === 'rain' ? 140 : fx.weather === 'snow' ? 90 : 0;
  for (let i = 0; i < np; i++) S.parts.push({ x: rand(0, HW), y: rand(0, HH), s: fx.weather === 'rain' ? rand(420, 620) : rand(28, 60), w: rand(0, 6.28) });
  setupScene();
  if (colDist(S.myCol[0], S.oppCol[0]) < 110) S.oppCol = colDist(S.myCol[0], S.oppCol[1]) >= 110 ? [S.oppCol[1], S.oppCol[0]] : lum(S.myCol[0]) > 0.5 ? ['#1b1f2e', '#f4f4f4'] : ['#f4f4f4', '#1b1f2e'];
  const fit = () => {
    const vw = window.innerWidth, vh = window.innerHeight - 4, sc = Math.min(vw / HW, vh / HH), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.width = HW * sc + 'px'; cv.style.height = HH * sc + 'px'; cv.width = Math.round(HW * sc * dpr); cv.height = Math.round(HH * sc * dpr);
    S.css = sc; S.sc = sc * dpr; S.cx = cv.getContext('2d'); S.bg = buildBG();
  };
  fit(); S.fit = fit; window.addEventListener('resize', fit);
  $('#hltop').innerHTML = `<span class="hl-min">${M.min}'</span><span class="hl-ty">${esc(HL_NAME[type] || type)}</span><span class="hl-sc">${esc(M.fx.home.short)} ${M.hg}–${M.ag} ${esc(M.fx.away.short)}</span>`;
  $('#hlmsg').textContent = S.hint; $('#hlban').className = 'hlban'; $('#hlban').textContent = '';
  cv.onpointerdown = hlDown; cv.onpointermove = hlMove; cv.onpointerup = hlUp; cv.onpointercancel = hlUp;
  $('#hlskip').onclick = () => { if (!S || S.out) return; S.skipped = true; resolve(autoResolve(S.type, S.M)); };
  let last = performance.now();
  const loop = now => { if (!S) return; const dt = Math.min(1 / 30, (now - last) / 1000); last = now; update(dt); if (!S) return; draw(); S.raf = requestAnimationFrame(loop); };
  S.raf = requestAnimationFrame(loop);
}
function colDist(a, b) { const x = hexToRgb(a), y = hexToRgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }
function mkGK(r) { return { x: GCX, y: GY + 9, hx: GCX, hy: GY + 9, r: 10, rating: r, reach: 12 + r * 0.08, spd: 60 + r * 0.62, react: clamp(0.52 - r * 0.003, 0.24, 0.42), reactAt: 1e9, tx: GCX, ty: GY + 9, dive: 0, da: 0, hold: false, rushT: null }; }
function bestMate(kind) { const p = partner(kind); return p; }
function setupScene() {
  const fx = S.fx, oppS = fx.opp.str, myS = fx.my.str, me = S.me, a = P.attrs;
  S.gk = mkGK(S.mode === 'defend' ? myS : oppS);
  const side = chance(0.5) ? -1 : 1;
  switch (S.type) {
    case 'shot1v1':
      me.x = rand(120, 240); me.y = rand(330, 370);
      S.opps.push({ x: me.x + rand(-30, 30), y: me.y + 72, r: 9, role: 'chaser', spd: (78 + oppS * 0.32) * S.fierce });
      S.runSpd = 50 + a.pac * 0.45; S.limit = 8; S.hint = 'Swipe toward goal to shoot. Curve the swipe to bend it. Slow swipe = chip.'; break;
    case 'longshot': {
      me.x = rand(90, 270); me.y = rand(268, 300);
      const n = randi(2, 3);
      for (let i = 0; i < n; i++) { const t = 0.28 + i * 0.17; const o = { x: lerp(me.x, GCX, t) + (i % 2 ? 1 : -1) * rand(24, 42), y: lerp(me.y, GY + 40, t) + rand(-8, 8), r: 8, role: 'closer', spd: 24 * S.fierce, h: 22 }; S.opps.push(o); S.blockers.push(o); }
      S.limit = 4.5; S.hint = 'Find a gap and strike. Quick flick = dipping drive.'; break; }
    case 'header': {
      me.x = rand(145, 215); me.y = rand(GY + 55, GY + 92);
      S.crosser = { x: GCX + side * 150, y: GY + rand(60, 110), r: 9 }; S.mates.push(S.crosser);
      S.marker = { x: me.x + rand(-14, 14), y: me.y - rand(10, 15), r: 9, role: 'marker' }; S.opps.push(S.marker);
      S.ball.x = S.crosser.x; S.ball.y = S.crosser.y; S.ball.owner = 'crosser'; S.crossAt = 0.8; S.limit = 5;
      S.hint = 'When the ring turns gold, swipe toward goal to head it.'; break; }
    case 'freekick': {
      me.x = rand(95, 265); me.y = rand(GY + 150, GY + 215);
      const ns = Math.sign(me.x - GCX) || 1, aim = { x: GCX + ns * 24, y: GY }, by0 = me.y - 11, ang = Math.atan2(aim.y - by0, aim.x - me.x);
      const wx = me.x + Math.cos(ang) * 64, wy = by0 + Math.sin(ang) * 64, px = -Math.sin(ang), py = Math.cos(ang), n = 3;
      for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 10; const w = { x: wx + px * o, y: wy + py * o, r: 6.5, h: 22, wall: true }; S.blockers.push(w); S.opps.push(w); }
      S.wallJump = chance(0.35); S.gk.x = S.gk.hx = GCX - ns * 13; S.limit = 14; S.hint = 'Bend it round the wall or dip it over.'; break; }
    case 'penalty': case 'shootout':
      me.x = GCX; me.y = GY + 93; S.limit = 14; S.pressure = S.type === 'shootout' || fx.final ? 1.3 : 1.1; S.hint = 'Pick your corner and swipe.'; break;
    case 'throughball': {
      me.x = rand(130, 230); me.y = rand(385, 420);
      const lineY = rand(250, 275); S.lineY = lineY;
      [GCX - 80, GCX, GCX + 80].forEach(x => S.opps.push({ x: x + rand(-12, 12), y: lineY + rand(-4, 4), r: 9, role: 'line', spd: (92 + oppS * 0.22) * S.fierce, react: 0.55 }));
      const m = bestMate('strike'), ch = m ? chemWith(m) : 25, vis = hasPerk('vision');
      S.mates.push({ x: GCX + side * rand(55, 95), y: lineY + rand(16, 30), r: 9, role: 'runner', ai: m, runAt: rand(0.6, 1.4), dir: -side * rand(0.1, 0.35),
        spd: 120 + ch * 0.55 + (vis ? 14 : 0), react: 0.34 - ch * 0.0018 - (vis ? 0.08 : 0) });
      S.limit = 4.6; S.hint = 'Pass into space behind the line. Release too late and it’s offside.'; break; }
    case 'cross': {
      me.x = GCX + side * rand(140, 152); me.y = rand(GY + 40, GY + 105);
      const m1 = bestMate('strike'), c = myClub();
      const m2 = c ? c.squad.filter(p => ['ST', 'W', 'CAM'].includes(p.pos) && p !== m1)[0] : null;
      [[GCX - 28 + rand(-14, 14), GY + 55 + rand(-8, 8), m1], [GCX + 26 + rand(-14, 14), GY + 82 + rand(-8, 8), m2]].forEach(([x, y, ai]) => {
        S.mates.push({ x, y, r: 9, role: 'box', ai, spd: 105 + (ai ? chemWith(ai) * 0.3 : 0), react: 0.15 });
        S.opps.push({ x: x + rand(-8, 8), y: y - rand(10, 15), r: 9, role: 'mark', spd: (80 + oppS * 0.15) * S.fierce, react: 0.38 });
      });
      S.limit = 5; S.hint = 'Swipe a cross onto a teammate. Longer swipe = more height.'; break; }
    case 'block': {
      const at = { x: rand(110, 250), y: rand(385, 420), r: 9.5, spd: (62 + oppS * 0.32) * S.fierce, shootAt: rand(1.7, 2.9), tx: GCX + rand(-30, 30), role: 'att' };
      S.att = at; S.opps.push(at); S.opps.push({ x: at.x > GCX ? at.x - 110 : at.x + 110, y: at.y - 40, r: 9, role: 'support' });
      me.x = clamp(at.x + rand(-70, 70), 40, 320); me.y = rand(238, 278);
      S.mates.push({ x: at.x > GCX ? 95 : 265, y: 205, r: 9, role: 'cover' });
      S.ball.owner = 'att'; S.limit = 9; S.target = null; S.slide = 0; S.recover = 0;
      S.hint = 'Drag to move. Flick fast to slide-tackle. Stand in the shooting lane to block.'; break; }
  }
  if (S.ball.owner === 'me') { S.ball.x = me.x; S.ball.y = me.y - 11; }
}
// ----- input -----
function toLocal(e) { const r = S.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / S.css, y: (e.clientY - r.top) / S.css, t: performance.now() }; }
function hlDown(e) { if (!S || S.out) return; e.preventDefault(); SFX.init(); const p = toLocal(e); S.path = [p]; S.trail = S.path; try { S.cv.setPointerCapture(e.pointerId); } catch (_) {} if (S.mode === 'defend') S.target = p; }
function hlMove(e) { if (!S || !S.path) return; const p = toLocal(e); S.path.push(p); if (S.mode === 'defend') S.target = p; }
function hlUp(e) {
  if (!S || !S.path) return; const path = S.path; S.path = null;
  if (S.out) return;
  if (S.mode === 'defend') {
    const n = path.length; if (n < 2 || S.slide > 0 || S.recover > 0) return;
    const pn = path[n - 1]; let k = n - 1; while (k > 0 && pn.t - path[k].t < 90) k--;
    const q = path[k], dt = Math.max(0.016, (pn.t - q.t) / 1000), vx = (pn.x - q.x) / dt, vy = (pn.y - q.y) / dt, v = Math.hypot(vx, vy);
    if (v > 520) { const sp = 290 + (hasPerk('wall') ? 40 : 0); S.slide = 0.3; S.slideV = { x: vx / v * sp, y: vy / v * sp }; S.target = null; SFX.tackle(); }
    return;
  }
  if (S.phase !== 'aim') return;
  const sw = readSwipe(path); if (!sw) { flashMsg('Swipe a bit longer'); return; }
  if (S.type === 'header' && !S.inWin) { if (S.ball.owner === 'crosser') { flashMsg('Wait for the cross'); return; } S.queued = { sw, t: S.t }; flashMsg('Ready…'); return; }
  if (S.type === 'throughball') { const r = S.mates[0], last = Math.min(...S.opps.map(o => o.y)); S.offside = r.y < last - 4; }
  kick(sw, S.type === 'throughball' ? 'pass' : S.type === 'cross' ? 'cross' : S.type === 'header' ? 'header' : S.type === 'freekick' ? 'fk' : S.type === 'penalty' || S.type === 'shootout' ? 'pen' : 'shot');
}
function flashMsg(t) { S.msg = { t, until: S.t + 1.1 }; }
function readSwipe(path) {
  if (path.length < 2) return null;
  const p0 = path[0], pn = path[path.length - 1], cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
  const tot = cum[cum.length - 1]; if (tot < 20) return null;
  const at = f => { const tg = tot * f; for (let i = 1; i < path.length; i++) if (cum[i] >= tg) { const s = (tg - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]); return { x: lerp(path[i - 1].x, path[i].x, s), y: lerp(path[i - 1].y, path[i].y, s) }; } return pn; };
  const q1 = at(0.3), q2 = at(0.7);
  const a0 = Math.atan2(q1.y - p0.y, q1.x - p0.x), a1 = Math.atan2(pn.y - q2.y, pn.x - q2.x), chord = Math.atan2(pn.y - p0.y, pn.x - p0.x);
  const dur = Math.max(0.02, (pn.t - p0.t) / 1000);
  return { chord, a0, bend: clamp(angDiff(a1, a0), -1.1, 1.1), power: clamp(tot / 230, 0.15, 1.25), dur, dip: clamp((0.26 - dur) / 0.18, 0, 1), loft: clamp((dur - 0.42) / 0.45, 0, 1) };
}
// aiming wobble: base skill, form/drought, language adaptation, perks, pressure, hostile crowds
function kick(sw, kind) {
  const a = P.attrs, b = S.ball;
  const skill = kind === 'pass' || kind === 'cross' ? a.pas : kind === 'header' ? (a.sho + a.phy) / 2 : kind === 'pen' ? (a.sho + a.com * 1.5) / 2.5 : a.sho;
  let noise = (1.5 + (100 - skill) * 0.065 + (kind === 'header' ? 1.5 : 0)) * aimMult();
  if (kind === 'pen') noise *= (1.25 - a.com / 200) * S.pressure * (hasPerk('ice') ? 0.6 : 1);
  if (kind === 'fk') noise *= hasPerk('ice') ? 0.6 : 1.05;
  if ((S.type === 'shot1v1' || kind === 'header') && hasPerk('poacher')) noise *= 0.75;
  if (S.type === 'longshot') noise *= 1.15;
  if (S.M.calm > 0) noise *= 0.7;
  if (S.fx.hostile) noise *= 1.08;
  if (kind === 'header' && S.marked) noise *= 1.5;
  let dir = sw.chord + angDiff(sw.a0, sw.chord) * 0.55 + gauss() * noise * Math.PI / 180;
  let pw = clamp(sw.power * (1 + gauss() * 0.04 * aimMult()), 0.12, 1.3), sp, vz, dip = 0, lat = sw.bend * (hasPerk('finesse') ? 1.3 : 1);
  const lo = sw.loft;
  if (kind === 'pass') { sp = (110 + pw * 270) * (1 - 0.3 * lo); vz = 10 + pw * pw * 40 + lo * 190; lat *= 0.8; }
  else if (kind === 'cross') { sp = (120 + pw * 230) * (1 - 0.15 * lo); const L = 40 + pw * 260, tl = L / sp; vz = 210 * tl * (1 + 0.25 * lo); lat *= 0.9; }
  else if (kind === 'header') { pw = Math.min(pw, 0.8); sp = 200 + pw * 260; const t = Math.max(0.08, (b.y - GY) / Math.max(60, sp * Math.abs(Math.sin(dir)))); vz = (8 + pw * 16 - b.z + 210 * t * t) / t; lat *= 0.15; }
  else if (kind === 'fk') { sp = (220 + pw * 400) * (hasPerk('power') ? 1.1 : 1) * (1 - 0.12 * lo); vz = 35 + pw * pw * 150 - sw.dip * 25 + lo * 200; dip = sw.dip * 260 + lo * 1100; }
  else { sp = (220 + pw * 400) * (hasPerk('power') ? 1.12 : 1) * (1 - 0.32 * lo); vz = (kind === 'pen' ? 18 : 35) + pw * pw * (kind === 'pen' ? 120 : 150) - sw.dip * 25 + lo * 175; dip = sw.dip * 260; }
  b.owner = null; b.vx = Math.cos(dir) * sp; b.vy = Math.sin(dir) * sp; b.vz = vz; b.lat = lat * sp * 1.15; b.dip = dip;
  if (kind !== 'header') b.z = Math.max(b.z, 0.6);
  SFX.kick(pw); S.phase = 'flight'; S.kickT = S.t; S.kickKind = kind;
  if (S.mode === 'attack') prepGK();
  if (kind === 'header') S.gk.reactAt = S.t + S.gk.react * 0.75;
  if (kind === 'cross') { const lz = landingZone(); S.lz = lz; const near = S.mates.slice().sort((a, b) => dist(a, lz) - dist(b, lz)); near.forEach((m, i) => (m.goal = i === 0 ? lz : { x: lz.x + (m.x > lz.x ? 26 : -26), y: lz.y + 14 })); S.opps.forEach((o, i) => (o.goal = near[i] ? { x: lerp(near[i].x, lz.x, 0.55), y: lerp(near[i].y, lz.y, 0.55) - 6 } : lz)); }
}
function landingZone() { const b = Object.assign({}, S.ball); for (let i = 0; i < 300; i++) { stepBall(b, 1 / 120, true); if (b.vz < 0 && b.z < 42) return { x: b.x, y: b.y }; } return { x: b.x, y: b.y }; }
function stepBall(b, dt, pure) {
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > 5 && b.lat) { const nx = -b.vy / sp, ny = b.vx / sp; b.vx += nx * b.lat * dt; b.vy += ny * b.lat * dt; const s2 = Math.hypot(b.vx, b.vy); b.vx *= sp / s2; b.vy *= sp / s2; b.lat *= 1 - 0.5 * dt; }
  const air = b.z > 0.5 || b.vz > 0;
  let fr = air ? 0.1 : S.fric;
  if (!air && S.puddles.length && S.puddles.some(p => ((b.x - p.x) / p.rx) ** 2 + ((b.y - p.y) / p.ry) ** 2 < 1)) fr += 2.4;
  b.vx *= 1 - fr * dt; b.vy *= 1 - fr * dt; b.x += b.vx * dt; b.y += b.vy * dt;
  if (air) { b.vz -= (420 + b.dip) * dt; b.z += b.vz * dt; if (b.z <= 0) { b.z = 0; if (b.vz < -70) { b.vz = -b.vz * 0.42; b.lat *= 0.5; if (!pure) SFX.bounce(); } else { b.vz = 0; b.dip = 0; } } }
}
function predictLine(b0, lineY) {
  const b = Object.assign({}, b0);
  for (let i = 0; i < 300; i++) { stepBall(b, 1 / 120, true); if (b.y <= lineY) return { x: b.x, z: b.z }; if (b.z <= 0 && Math.hypot(b.vx, b.vy) < 8) break; }
  return { x: b.x, z: b.z };
}
function prepGK() {
  const g = S.gk, pr = predictLine(S.ball, g.y);
  const err = gauss() * (9 + Math.abs(S.ball.lat) / 25) * (1.5 - g.rating / 100);
  g.tx = clamp(pr.x + err, GCX - GH - 25, GCX + GH + 25); g.ty = g.y;
  g.reactAt = S.t + g.react * (hasPerk('power') && S.mode === 'attack' ? 1.18 : 1);
  if (S.type === 'penalty' || S.type === 'shootout') {
    const reads = chance(g.rating / 450), sd = reads ? Math.sign(pr.x - GCX) : pick([-1, 0, 1, -1, 1]);
    g.tx = sd === 0 ? GCX : GCX + sd * rand(24, 40); g.reactAt = S.t + 0.1; g.penSpd = 175;
  }
}
// ----- simulation -----
function update(dt) {
  S.t += dt; const b = S.ball, g = S.gk, me = S.me, prevY = b.y;
  for (const p of S.parts) { p.y += p.s * dt; p.x += (S.fx.weather === 'rain' ? -0.18 * p.s : Math.sin(S.t + p.w) * 12) * dt; if (p.y > HH) { p.y = -5; p.x = rand(0, HW + 40); } if (p.x < -10) p.x = HW; }
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 8);
  if (S.phase === 'aim' && !S.out) {
    if (S.t > S.limit) timeout();
    if (S.type === 'shot1v1') {
      if (me.y > GY + 75) { const dx = GCX - me.x, dy = GY + 40 - me.y, d = Math.hypot(dx, dy); me.x += dx / d * S.runSpd * 0.35 * dt; me.y += dy / d * S.runSpd * dt; }
      const ch = S.opps[0]; const d2 = dist(ch, b); ch.x += (b.x - ch.x) / d2 * ch.spd * dt; ch.y += (b.y - ch.y) / d2 * ch.spd * dt;
      if (d2 < 13) resolve('tackled');
    }
    if (S.type === 'longshot') for (const o of S.opps) { const d2 = dist(o, b); o.x += (b.x - o.x) / d2 * o.spd * dt; o.y += (b.y - o.y) / d2 * o.spd * dt; if (d2 < 15) resolve('tackled'); }
    if (S.type === 'throughball') {
      const r = S.mates[0];
      if (S.t >= r.runAt) { if (r.y > GY + 70) { r.y -= r.spd * 0.85 * dt; r.x += r.dir * r.spd * 0.5 * dt; } }
      else r.x += Math.sin(S.t * 3) * 14 * dt;
      S.opps.forEach(o => (o.y += 5 * dt));
    }
    if (S.type === 'header') {
      if (b.owner === 'crosser' && S.t >= S.crossAt) {
        const T = 1.15, tz = 26; b.owner = null; b.vx = (me.x - b.x) / T * 1.06; b.vy = (me.y - b.y) / T * 1.06; b.vz = (tz + 0.5 * 420 * T * T) / T; b.z = 1; b.lat = 0; SFX.kick(0.7);
      }
      if (!b.owner) {
        const d = dist(b, me), inw = d < 34 && b.z < 64;
        if (inw && !S.inWin) { S.inWin = true; S.marked = dist(S.marker, me) < 16; S.outjump = chance(clamp(0.12 + (S.fx.opp.str - P.attrs.phy) / 150, 0.04, 0.3)); S.winT = S.t; }
        if (S.inWin && !inw) S.inWin = false;
        if (S.inWin && S.queued && !S.out) { const q = S.queued; S.queued = null; if (S.t - q.t < 0.5) kick(q.sw, 'header'); }
        if (S.inWin && S.outjump && S.phase === 'aim' && S.t - S.winT > 0.22) { b.vx = rand(-160, 160); b.vy = 220; b.vz = 120; resolve('outjumped'); }
        if (!S.out && S.phase === 'aim' && ((b.z <= 0.5 && S.t > S.crossAt + 0.6) || S.t > S.crossAt + 1.55)) resolve('mistimed');
      }
    }
  }
  if (S.mode === 'defend') defendUpdate(dt);
  // ball
  if (!b.owner) stepBall(b, dt);
  else if (b.owner === 'me') { b.x = me.x; b.y = me.y - 11; }
  else if (b.owner === 'runner' && S.recv) { b.x = S.recv.x; b.y = S.recv.y - 9; }
  else if (b.owner === 'crosser') { b.x = S.crosser.x; b.y = S.crosser.y; }
  // keeper
  gkUpdate(dt);
  // pass-mode movement
  if (S.mode === 'pass' && S.phase === 'flight') passUpdate(dt);
  if (S.phase === 'finish' && S.t >= S.finishAt) finishShot();
  // collisions
  if (!S.out && !b.owner && S.phase !== 'aim') {
    {
      const blk = S.mode === 'defend' ? [{ x: me.x, y: me.y, r: 12 + (hasPerk('wall') ? 4 : 0) + (S.slide > 0 ? 3 : 0), h: 26 }] : S.blockers;
      if (S.phase === 'flight' || S.phase === 'flight2') for (const o of blk) {
        const h = o.wall && S.wallJump && S.t - S.kickT < 0.5 ? 30 : o.h || 22;
        if (Math.hypot(b.x - o.x, b.y - o.y) < o.r + BR && b.z < h) { b.vy = Math.abs(b.vy) * 0.45 + 30; b.vx = rand(-120, 120); b.vz = 50; b.lat = 0; SFX.bounce(); resolve(S.mode === 'defend' ? 'block' : 'blocked'); break; }
      }
      if (!S.out && (S.phase === 'flight' || S.phase === 'flight2')) keeperCheck();
      if (!S.out) lineCross(prevY);
    }
  }
  if (S.netted && b.y < GY - 13) { b.y = GY - 13; b.vy = 0; b.vx *= 0.3; b.lat = 0; b.x = clamp(b.x, GCX - GH + 4, GCX + GH - 4); }
  if (S.out && S.t >= S.endAt) closeHL();
}
function timeout() {
  if (S.type === 'throughball' || S.type === 'cross') resolve('intercepted');
  else if (S.type === 'freekick' || S.type === 'penalty' || S.type === 'shootout') { kick({ chord: -Math.PI / 2 + rand(-0.1, 0.1), a0: -Math.PI / 2, bend: 0, power: 0.7, dur: 0.3, dip: 0, loft: 0 }, S.type === 'freekick' ? 'fk' : 'pen'); }
  else if (S.type === 'header') resolve('mistimed');
  else if (S.mode !== 'defend') resolve('tackled');
}
function gkUpdate(dt) {
  const g = S.gk, b = S.ball; if (!g || g.hold) { if (g && g.hold) { b.x = g.x; b.y = g.y + 4; b.z = 6; b.vx = b.vy = b.vz = 0; } return; }
  const mv = (tx, ty, sp) => { const dx = tx - g.x, dy = ty - g.y, d = Math.hypot(dx, dy); if (d > 0.5) { const m = Math.min(d, sp * dt); g.x += dx / d * m; g.y += dy / d * m; } return d; };
  const shotPhase = S.phase === 'flight' && (S.mode === 'attack' || (S.mode === 'defend' && S.shotTaken)) || S.phase === 'flight2';
  if (S.phase === 'aim' || (S.mode === 'defend' && !S.shotTaken)) {
    const tx = GCX + (b.x - GCX) * 0.32; let ty = g.hy;
    if (S.type === 'shot1v1') { const d = Math.hypot(b.x - GCX, b.y - GY); ty = GY + 9 + clamp((270 - d) * 0.36, 0, 58); }
    mv(clamp(tx, GCX - GH + 6, GCX + GH - 6), ty, 60);
  } else if (shotPhase) {
    if (S.t >= g.reactAt) {
      const d = mv(g.tx, g.ty, g.penSpd || g.spd * (g.dive ? 1.2 : 1));
      if (!g.dive && Math.abs(b.y - g.y) < 95 && Math.abs(g.tx - g.x) > 12) { g.dive = 1; g.da = Math.atan2(g.ty - g.y, g.tx - g.x); }
      if (g.dive && d < 1) g.down = true;
    }
  } else if (S.mode === 'pass' && S.phase === 'flight') {
    const inBox = b.y < GY + 128 && Math.abs(b.x - GCX) < 150 && b.z < 45;
    if (inBox) { if (g.rushT == null) g.rushT = S.t + 0.26; if (S.t >= g.rushT) mv(b.x + b.vx * 0.12, b.y + b.vy * 0.12, g.spd * 0.82); }
  }
}
function keeperCheck() {
  const g = S.gk, b = S.ball; if (!g || g.hold) return;
  const d = Math.hypot(b.x - g.x, b.y - g.y), body = g.r + BR;
  const reach = S.t >= g.reactAt && !g.noSave ? g.reach * (g.dive ? 1.05 : 0.85) : body;
  const zr = g.dive ? 30 : 46;
  if (d < reach && b.z < zr && b.y > GY - 2) {
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < 380 && b.z < 32 && !g.dive) { g.hold = true; } else { b.vx = (b.x - g.x) * 7 + rand(-90, 90); b.vy = Math.abs(b.vy) * 0.35 + 40; b.vz = 70; b.lat = 0; SFX.bounce(); }
    S.shake = 1;
    if (S.mode === 'attack') resolve('saved');
    else if (S.mode === 'defend') resolve('gksave');
    else resolve(S.phase === 'flight2' ? 'chance' : 'claimed');
  }
}
function lineCross(prevY) {
  const b = S.ball; if (!(prevY > GY && b.y <= GY)) return;
  const dx = Math.abs(b.x - GCX);
  let k;
  if (dx < GH - BR * 0.6 && b.z < BAR - 1) { k = 'goal'; S.netted = true; SFX.net(); }
  else if (Math.abs(dx - GH) < BR + 2.5 && b.z < BAR + 2) { b.vy = Math.abs(b.vy) * 0.55; b.vx += (b.x > GCX ? 1 : -1) * (dx < GH ? -70 : 70); b.lat = 0; SFX.post(); k = 'post'; S.shake = 2; }
  else if (dx < GH && Math.abs(b.z - BAR) < 4) { b.vy = Math.abs(b.vy) * 0.5; b.vz = Math.abs(b.vz) * 0.3 + 40; b.lat = 0; SFX.post(); k = 'post'; S.shake = 2; }
  else k = 'miss';
  if (S.mode === 'attack') resolve(k);
  else if (S.mode === 'defend') resolve(k === 'goal' ? 'conceded' : 'wide');
  else if (S.phase === 'flight2') resolve(k === 'goal' ? 'assist' : 'chance');
  else resolve(k === 'goal' ? 'goal' : 'overhit');
}
function passUpdate(dt) {
  const b = S.ball, tSince = S.t - S.kickT;
  for (const m of S.mates) {
    if (m === S.crosser) continue;
    const react = m.react != null ? m.react : 0.3;
    if (tSince > react) { const tg = m.goal && b.z > 12 ? m.goal : { x: b.x + b.vx * 0.22, y: b.y + b.vy * 0.22 }, dx = tg.x - m.x, dy = tg.y - m.y, d = Math.hypot(dx, dy), sp = (m.spd || 110) * 1.08; if (d > 1) { m.x += dx / d * Math.min(d, sp * dt); m.y += dy / d * Math.min(d, sp * dt); } }
  }
  for (const o of S.opps) {
    const react = o.react != null ? o.react : 0.3;
    if (tSince > react) { const tg = o.goal && b.z > 12 ? o.goal : b, dx = tg.x - o.x, dy = tg.y - o.y, d = Math.hypot(dx, dy), sp = o.spd || 100; if (d > 1) { o.x += dx / d * Math.min(d, sp * dt); o.y += dy / d * Math.min(d, sp * dt); } }
  }
  if (S.out) return;
  for (const m of S.mates) { if (m === S.crosser) continue; if (Math.hypot(b.x - m.x, b.y - m.y) < 15 && b.z < (S.type === 'cross' ? 50 : 20)) { if (S.offside) { SFX.whistle(); resolve('offside'); return; } received(m); return; } }
  for (const o of S.opps) { if (Math.hypot(b.x - o.x, b.y - o.y) < 11.5 && b.z < (S.type === 'cross' ? 22 : 16)) { b.vx = rand(-150, 150); b.vy = Math.abs(b.vy) * 0.3 + 120; b.vz = 60; resolve('intercepted'); return; } }
  if (b.x < 4 || b.x > HW - 4 || b.y > HH + 10) { resolve('overhit'); return; }
  if ((b.z === 0 && Math.hypot(b.vx, b.vy) < 12 && tSince > 0.6) || tSince > 3.4) resolve('intercepted');
}
function received(m) {
  const b = S.ball, header = S.type === 'cross' && b.z > 8;
  S.phase = 'finish'; b.owner = 'runner'; S.recv = m; S.finishAt = S.t + (header ? 0.12 : 0.38); S.headerFinish = header;
  const ch = m.ai ? chemWith(m.ai) : 30, ovr = m.ai ? m.ai.ovr : S.fx.my.str;
  const space = Math.min(...S.opps.map(o => Math.hypot(o.x - m.x, o.y - m.y)));
  const pf = (header ? 0.26 : 0.36) + (ovr - 62) / 90 + ch / 450 + Math.min(space, 40) / 160 + (G.mood.unity - 50) / 400 + (S.type === 'throughball' ? 0.08 : 0);
  S.finishOK = chance(clamp(pf, 0.12, 0.85));
  flashMsg(header ? 'HEADER!' : (m.ai ? shortName(m.ai.n) : 'Teammate') + ' is through!');
}
function finishShot() {
  const m = S.recv, b = S.ball, g = S.gk; b.owner = null; b.x = m.x; b.y = m.y - 9; b.z = S.headerFinish ? 24 : 0.6;
  let tx;
  if (S.finishOK) { tx = g.x < GCX ? GCX + GH - 9 : GCX - GH + 9; g.reactAt = S.t + 0.7; g.noSave = true; }
  else { tx = chance(0.6) ? g.x + rand(-3, 3) : GCX + (chance(0.5) ? -1 : 1) * (GH + 16); g.reactAt = S.t + 0.04; g.tx = tx; g.ty = g.y; }
  const dir = Math.atan2(GY - 6 - b.y, tx - b.x), sp = 470;
  b.vx = Math.cos(dir) * sp; b.vy = Math.sin(dir) * sp; b.vz = S.headerFinish ? -20 : 28; b.lat = 0; b.dip = 0;
  if (!S.finishOK) { const pr = predictLine(b, g.y); g.tx = pr.x; }
  S.phase = 'flight2'; SFX.kick(0.8);
}
function defendUpdate(dt) {
  const a = S.att, me = S.me, b = S.ball;
  if (S.slide > 0) { me.x += S.slideV.x * dt; me.y += S.slideV.y * dt; S.slide -= dt; if (S.slide <= 0) S.recover = 0.45; }
  else if (S.recover > 0) S.recover -= dt;
  else if (S.target) { const dx = S.target.x - me.x, dy = S.target.y - me.y, d = Math.hypot(dx, dy), sp = 72 + P.attrs.pac * 0.62; if (d > 2) { const m = Math.min(d, sp * dt); me.x += dx / d * m; me.y += dy / d * m; } }
  me.x = clamp(me.x, 8, HW - 8); me.y = clamp(me.y, GY + 4, HH - 8);
  if (S.out) return;
  if (b.owner === 'att') {
    let tx = a.tx; const ty = GY + 30, dd = Math.hypot(me.x - a.x, me.y - a.y);
    if (dd < 58 && me.y < a.y) tx += (a.x > me.x ? 1 : -1) * 80;
    const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy); a.x += dx / d * a.spd * dt; a.y += dy / d * a.spd * dt;
    b.x = a.x + dx / d * 10; b.y = a.y + dy / d * 10; b.z = 0;
    if (!S.slide && Math.hypot(b.x - me.x, b.y - me.y) < me.r + BR + 1 && chance(dt * (1.4 + P.attrs.def / 40))) { b.owner = null; b.vx = (b.x - a.x) * 8 + rand(-60, 60); b.vy = 140; SFX.tackle(); resolve('tackle'); return; }
    if (S.t >= a.shootAt || a.y < GY + 135 || (dd < 26 && chance(dt * 2))) {
      const tx2 = GCX + pick([-1, 1]) * rand(26, 44), dir = Math.atan2(GY - 4 - b.y, tx2 - b.x), sp = 400 + S.fx.opp.str * 1.6;
      b.owner = null; b.vx = Math.cos(dir) * sp; b.vy = Math.sin(dir) * sp; b.vz = rand(20, 70); b.lat = rand(-60, 60); b.dip = 0;
      S.phase = 'flight'; S.shotTaken = true; S.kickT = S.t; SFX.kick(0.9); prepGK();
    }
  }
  if (S.slide > 0) {
    const rr = 12 + (hasPerk('wall') ? 3 : 0), dB = Math.hypot(b.x - me.x, b.y - me.y), dA = Math.hypot(a.x - me.x, a.y - me.y);
    if (dB < rr + BR && (b.owner === 'att' || b.z < 10)) { b.owner = null; b.vx = S.slideV.x * 0.9 + rand(-60, 60); b.vy = S.slideV.y * 0.9 + 60; b.vz = 40; SFX.tackle(); resolve(S.shotTaken ? 'block' : 'tackle'); }
    else if (dA < rr + a.r - 2 && b.owner === 'att') { const inBox = a.y < GY + 122 && Math.abs(a.x - GCX) < 142; a.down = true; SFX.whistle(); resolve(inBox ? 'pen' : 'foul'); }
  }
}
function resolve(out) {
  if (S.out) return;
  S.out = out; const big = out === 'goal' || out === 'assist' || out === 'conceded';
  S.endAt = S.t + (big ? 2.1 : 1.5);
  const info = OUT[out]; const el = $('#hlban'); el.textContent = info.t; el.style.color = info.c; el.className = 'hlban show';
  if (out === 'goal' || out === 'assist') { S.celebrate = 1; SFX.roar(S.fx.hostile ? 0.6 : 1.2); if (S.fx.hostile) setTimeout(() => SFX.boo(), 700); setTimeout(() => { if (S && !S.snap) S.snap = makeSnap(); }, 260); }
  else if (out === 'conceded') { S.fx.hostile ? SFX.roar(1) : SFX.groan(); }
  else if (out === 'tackle' || out === 'block') SFX.roar(0.55);
  else if (out === 'saved' || out === 'post' || out === 'chance') SFX.ooh();
  else if (out === 'offside' || out === 'foul' || out === 'pen') { if (out !== 'offside') SFX.boo(); }
  else SFX.groan();
}
function makeSnap() {
  try {
    const c = document.createElement('canvas'); c.width = 200; c.height = 160; const x = c.getContext('2d');
    x.drawImage(S.cv, 40 * S.sc, 0, 280 * S.sc, 224 * S.sc, 0, 0, 200, 160);
    return c.toDataURL('image/jpeg', 0.62);
  } catch (e) { return null; }
}
function closeHL() {
  const s = S; cancelAnimationFrame(s.raf); window.removeEventListener('resize', s.fit);
  s.cv.onpointerdown = s.cv.onpointermove = s.cv.onpointerup = s.cv.onpointercancel = null;
  $('#hl').hidden = true; S = null;
  s.done({ type: s.type, out: s.out, snap: s.snap, skipped: !!s.skipped });
}
// ----- drawing -----
function buildBG() {
  const c = document.createElement('canvas'); c.width = Math.round(HW * S.sc); c.height = Math.round(HH * S.sc);
  const x = c.getContext('2d'); x.scale(S.sc, S.sc);
  const fx = S.fx, home = fx.home, away = fx.away, snow = fx.weather === 'snow', rain = fx.weather === 'rain';
  // stands
  const st = x.createLinearGradient(0, 0, 0, 44); st.addColorStop(0, '#070a16'); st.addColorStop(1, '#1b2244'); x.fillStyle = st; x.fillRect(0, 0, HW, 44);
  const dens = clamp(fx.atm / 100, 0.25, 1);
  for (let y = 5; y < 40; y += 5) for (let xx = 2; xx < HW; xx += 4.6) {
    if (!chance(dens)) continue;
    const awayEnd = xx > 292 && !fx.neutral; const col = awayEnd ? away.col : home.col;
    x.fillStyle = chance(0.55) ? col[0] : chance(0.5) ? col[1] : '#d9c7b0';
    x.fillRect(xx + rand(-0.6, 0.6), y + rand(-0.6, 0.6), 2.6, 2.6);
  }
  // banners
  const bn = bannerTexts();
  bn.forEach((t, i) => {
    const w = Math.min(104, 16 + t.t.length * 5.2), bx = 10 + i * 118 + rand(0, 10), by = 6 + (i % 2) * 14;
    const cc = t.side === 'away' ? away.col : home.col;
    x.fillStyle = cc[0]; x.fillRect(bx, by, w, 12); x.strokeStyle = cc[1]; x.lineWidth = 1; x.strokeRect(bx + 0.5, by + 0.5, w - 1, 11);
    x.fillStyle = inkOn(cc[0]); x.font = '700 7.5px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t.t, bx + w / 2, by + 6.5);
  });
  // ad boards
  x.fillStyle = '#0b0f1f'; x.fillRect(0, 44, HW, 12);
  x.font = '700 8px "Barlow Condensed", sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'left';
  let ax = 4; const ads = [home.kit && home.kit.sp, pick(SPONSORS), pick(BRANDS).n, pick(SPONSORS), pick(SPONSORS)].filter(Boolean);
  ads.forEach((t, i) => { x.fillStyle = ['#ffd23f', '#3fc1ff', '#ff6fa8', '#29b866', '#ffffff'][i % 5]; x.fillText(String(t).toUpperCase(), ax, 50.5); ax += x.measureText(String(t).toUpperCase()).width + 18; });
  // grass
  const g1 = snow ? '#d9e4dc' : rain ? '#1f7a43' : '#2a9a52', g2 = snow ? '#cbd8cf' : rain ? '#1b6e3b' : '#258c4a';
  for (let y = 56, i = 0; y < HH; y += 36, i++) { x.fillStyle = i % 2 ? g1 : g2; x.fillRect(0, y, HW, 36); }
  if (snow) for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${rand(0.25, 0.7)})`; x.beginPath(); x.ellipse(rand(0, HW), rand(56, HH), rand(4, 14), rand(2, 6), rand(0, 3), 0, 7); x.fill(); }
  if (rain) S.puddles.forEach(p => { const gr = x.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.rx); gr.addColorStop(0, 'rgba(160,200,230,.45)'); gr.addColorStop(1, 'rgba(60,110,140,.05)'); x.fillStyle = gr; x.beginPath(); x.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, 7); x.fill(); });
  // lines
  x.strokeStyle = snow ? 'rgba(40,60,90,.55)' : 'rgba(255,255,255,.85)'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(0, GY); x.lineTo(HW, GY); x.stroke();
  x.strokeRect(40, GY, 280, 122); x.strokeRect(110, GY, 140, 42);
  x.beginPath(); x.arc(GCX, GY + 82, 1.8, 0, 7); x.fillStyle = x.strokeStyle; x.fill();
  x.beginPath(); x.arc(GCX, GY + 82, 58, 0.2 * Math.PI + 0.05, 0.8 * Math.PI - 0.05); x.stroke();
  x.beginPath(); x.moveTo(0, 470); x.lineTo(HW, 470); x.stroke(); x.beginPath(); x.arc(GCX, 470, 60, Math.PI, 2 * Math.PI); x.stroke();
  // floodlights
  if (fx.night) {
    x.fillStyle = 'rgba(4,8,30,.38)'; x.fillRect(0, 0, HW, HH);
    x.globalCompositeOperation = 'lighter';
    [[0, 56], [HW, 56], [0, HH], [HW, HH]].forEach(([lx, ly]) => { const gr = x.createRadialGradient(lx, ly, 4, lx, ly, 330); gr.addColorStop(0, 'rgba(255,250,215,.30)'); gr.addColorStop(1, 'rgba(255,250,215,0)'); x.fillStyle = gr; x.fillRect(0, 0, HW, HH); });
    x.globalCompositeOperation = 'source-over';
    [[6, 4], [HW - 6, 4]].forEach(([lx, ly]) => { x.fillStyle = '#fffbe0'; x.shadowColor = '#fff6c0'; x.shadowBlur = 14; x.fillRect(lx - 4, ly, 8, 4); x.shadowBlur = 0; });
  }
  return c;
}
function bannerTexts() {
  const fx = S.fx, hc = fx.home, mine = fx.mine === 'h';
  const out = [];
  if (fx.testimonial) return [{ t: 'THANK YOU ' + P.last.toUpperCase() }, { t: 'LEGEND #' + P.num }, { t: 'ONE OF OUR OWN' }];
  out.push({ t: (hc.short || '') + ' TILL I DIE' });
  if (fx.derby) out.push({ t: 'DERBY DAY' });
  else if (mine && P.rep >= 45 && !fx.u21) out.push({ t: '#' + P.num + ' ' + P.last.toUpperCase() });
  else out.push({ t: 'PRIDE OF ' + String(hc.city || hc.name).toUpperCase().slice(0, 14) });
  if (fx.hostile) out.push({ t: 'NO PITY', side: 'home' }); else if (!fx.neutral) out.push({ t: 'AWAY DAYS', side: 'away' }); else out.push({ t: 'WE GO AGAIN' });
  return out;
}
function draw() {
  const x = S.cx; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(S.bg, 0, 0);
  x.setTransform(S.sc, 0, 0, S.sc, 0, 0);
  if (S.shake > 0) x.translate(rand(-1, 1) * S.shake, rand(-1, 1) * S.shake);
  if (S.celebrate) { for (let i = 0; i < 40; i++) { const c = pick(S.fx.my.col); x.fillStyle = c; x.fillRect(rand(0, HW), rand(4, 40) + Math.sin(S.t * 20 + i) * 1.5, 3, 3); } }
  drawGoal(x);
  const b = S.ball, ents = [];
  S.mates.forEach(m => ents.push({ o: m, c: S.myCol }));
  S.opps.forEach(o => ents.push({ o, c: S.oppCol }));
  ents.push({ o: S.me, c: S.myCol, me: true });
  ents.sort((p, q) => p.o.y - q.o.y);
  drawKeeper(x, S.gk, S.mode === 'defend');
  ents.forEach(e => drawMan(x, e.o, e.c, e.me));
  // ball
  x.fillStyle = 'rgba(0,0,0,.32)'; x.beginPath(); x.ellipse(b.x + b.z * 0.3, b.y + b.z * 0.18 + 1, BR, BR * 0.7, 0, 0, 7); x.fill();
  const by = b.y - b.z * 0.6, br = BR * (1 + b.z / 90);
  x.fillStyle = S.fx.weather === 'snow' ? '#ff7a1a' : '#fbfbfb'; x.strokeStyle = '#222'; x.lineWidth = 0.8; x.beginPath(); x.arc(b.x, by, br, 0, 7); x.fill(); x.stroke();
  x.fillStyle = '#222'; x.beginPath(); x.arc(b.x + Math.cos(S.t * 9) * br * 0.35, by + Math.sin(S.t * 9) * br * 0.35, br * 0.32, 0, 7); x.fill();
  // header ring
  if (S.type === 'header' && S.phase === 'aim' && !S.out) { x.strokeStyle = S.inWin ? '#ffd23f' : 'rgba(255,255,255,.45)'; x.lineWidth = S.inWin ? 3 : 1.5; x.beginPath(); x.arc(S.me.x, S.me.y, 34, 0, 7); x.stroke(); }
  // defend target marker
  if (S.mode === 'defend' && S.target && !S.out) { x.strokeStyle = 'rgba(255,210,63,.7)'; x.lineWidth = 1.5; x.beginPath(); x.arc(S.target.x, S.target.y, 6, 0, 7); x.stroke(); }
  // swipe trail
  const tr = S.path || [];
  if (tr.length > 1) { x.lineCap = 'round'; for (let i = 1; i < tr.length; i++) { x.strokeStyle = `rgba(255,210,63,${0.25 + 0.6 * (i / tr.length)})`; x.lineWidth = 2 + 4 * (i / tr.length); x.beginPath(); x.moveTo(tr[i - 1].x, tr[i - 1].y); x.lineTo(tr[i].x, tr[i].y); x.stroke(); } }
  // weather
  if (S.fx.weather === 'rain') { x.strokeStyle = 'rgba(200,220,255,.35)'; x.lineWidth = 1; x.beginPath(); S.parts.forEach(p => { x.moveTo(p.x, p.y); x.lineTo(p.x + 3, p.y - 11); }); x.stroke(); }
  if (S.fx.weather === 'snow') { x.fillStyle = 'rgba(255,255,255,.9)'; S.parts.forEach(p => { x.beginPath(); x.arc(p.x, p.y, 1.6, 0, 7); x.fill(); }); }
  // timer
  if (S.phase === 'aim' && S.limit < 13 && !S.out) { const f = clamp(1 - S.t / S.limit, 0, 1); x.fillStyle = f < 0.3 ? '#ff5b3a' : '#ffd23f'; x.fillRect(0, 56, HW * f, 3); }
  if (S.msg && S.t < S.msg.until) { x.font = '800 16px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 3; x.strokeText(S.msg.t, GCX, 250); x.fillText(S.msg.t, GCX, 250); }
}
function drawGoal(x) {
  x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(GCX - GH, GY - 16, GH * 2, 16);
  x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 0.6; x.beginPath();
  const rip = S.netted ? Math.sin(S.t * 30) * 1.5 : 0;
  for (let i = 0; i <= 20; i++) { const xx = GCX - GH + i * 5; x.moveTo(xx, GY); x.lineTo(xx + rip * 0.3, GY - 16); }
  for (let j = 0; j <= 4; j++) { const yy = GY - j * 4 + (j ? rip : 0); x.moveTo(GCX - GH, yy); x.lineTo(GCX + GH, yy); }
  x.stroke();
  x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.beginPath(); x.moveTo(GCX - GH, GY); x.lineTo(GCX - GH, GY - 16); x.lineTo(GCX + GH, GY - 16); x.lineTo(GCX + GH, GY); x.stroke();
  x.fillStyle = '#fff'; [GCX - GH, GCX + GH].forEach(px => { x.beginPath(); x.arc(px, GY, 2.8, 0, 7); x.fill(); });
}
function drawKeeper(x, g, ours) {
  if (!g) return; const col = ours ? '#3fe0d0' : '#c6ff3d';
  x.save(); x.translate(g.x, g.y);
  x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(2, 3, g.dive ? 17 : 11, 8, g.dive ? g.da : 0, 0, 7); x.fill();
  if (g.dive) { x.rotate(g.da); x.fillStyle = col; x.strokeStyle = '#111'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(0, 0, 16, 8, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#f2f2f2'; x.beginPath(); x.arc(15, 0, 3.4, 0, 7); x.fill(); }
  else { x.fillStyle = col; x.strokeStyle = '#111'; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, g.r, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#f2f2f2'; x.beginPath(); x.arc(-11, -1, 3.2, 0, 7); x.arc(11, -1, 3.2, 0, 7); x.fill(); x.fillStyle = '#c68a5a'; x.beginPath(); x.arc(0, -1, 4.2, 0, 7); x.fill(); }
  x.restore();
}
function drawMan(x, o, col, isMe) {
  x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(o.x + 2, o.y + 3, o.r * 1.05, o.r * 0.75, 0, 0, 7); x.fill();
  if (isMe) { x.strokeStyle = '#ffd23f'; x.lineWidth = 2; x.setLineDash([3, 3]); x.beginPath(); x.arc(o.x, o.y, o.r + 5, 0, 7); x.stroke(); x.setLineDash([]); }
  if (o.down) { x.fillStyle = col[0]; x.beginPath(); x.ellipse(o.x, o.y, o.r * 1.4, o.r * 0.7, 0.4, 0, 7); x.fill(); return; }
  x.fillStyle = col[0]; x.strokeStyle = col[1]; x.lineWidth = 2.2; x.beginPath(); x.arc(o.x, o.y, o.r, 0, 7); x.fill(); x.stroke();
  x.fillStyle = '#b97c4e'; x.beginPath(); x.arc(o.x, o.y - 1, o.r * 0.42, 0, 7); x.fill();
  if (isMe) { x.fillStyle = P.boots.color; x.beginPath(); x.ellipse(o.x - 4, o.y + o.r - 0.5, 2.6, 1.8, 0, 0, 7); x.ellipse(o.x + 4, o.y + o.r - 0.5, 2.6, 1.8, 0, 0, 7); x.fill(); }
}
// ----- odds when a highlight is simulated instead of played -----
function roll(w) { let t = 0; for (const k in w) t += Math.max(0, w[k]); let r = R() * t; for (const k in w) { r -= Math.max(0, w[k]); if (r <= 0) return k; } return Object.keys(w)[0]; }
function autoResolve(type) {
  const a = P.attrs, fs = formState(), k = (fs === 'hot' ? 1.12 : fs === 'cold' ? 0.85 : 1) * (0.8 + P.adapt / 500);
  const ch = chemScore('strike');
  switch (type) {
    case 'shot1v1': return roll({ goal: (0.24 + (a.sho - 55) / 180) * k, saved: 0.32, miss: 0.2, post: 0.05, tackled: 0.12 });
    case 'longshot': return roll({ goal: (0.06 + (a.sho - 55) / 300) * k, saved: 0.3, miss: 0.35, blocked: 0.2, post: 0.04 });
    case 'header': return roll({ goal: (0.14 + (a.phy + a.sho - 110) / 350) * k, saved: 0.25, miss: 0.3, mistimed: 0.15 });
    case 'freekick': return roll({ goal: (0.06 + (a.sho - 55) / 330) * k, saved: 0.25, blocked: 0.3, miss: 0.3, post: 0.04 });
    case 'penalty': case 'shootout': return roll({ goal: (0.72 + (a.com - 60) / 250) * k, saved: 0.18, miss: 0.07, post: 0.03 });
    case 'throughball': return roll({ assist: (0.13 + (a.pas - 55) / 260 + ch / 800) * k, chance: 0.3, intercepted: 0.32, offside: 0.12 });
    case 'cross': return roll({ assist: (0.11 + (a.pas - 55) / 280 + ch / 900) * k, chance: 0.32, intercepted: 0.36, overhit: 0.1 });
    case 'block': return roll({ tackle: 0.25 + (a.def - 55) / 150, block: 0.2, gksave: 0.2, wide: 0.15, conceded: 0.17, foul: 0.06 });
  }
  return 'miss';
}
