// ================= BOSS RELEASES =================
// In the final phase every boss calls out its release command, the screen cuts to an impact frame, and it unleashes a
// signature attack built for that boss alone. It returns to that attack throughout the final phase.
// Patterns are enemy telegraph zones, so they stay readable: every one has a gap or a safe moment to find.
const RZ = {
  // n blade lines out from the boss, fired one after another around the circle
  star(b, o) { const n = o.n || 8, a0 = Math.atan2(E.p.y - b.y, E.p.x - b.x) + (o.off || 0); for (let i = 0; i < n; i++) { const dl = (o.w || 0.7) + i * (o.step || 0.08); E.zones.push({ kind: 'line', x: b.x, y: b.y, ang: a0 + i * 6.283 / n * (o.dir || 1), len: o.len || 700, w: o.wd || 26, delay: dl, d0: dl, dmg: b.dmg * (o.m || 0.9), from: 'e', col: o.col || b.col2, src: b }); } return (o.w || 0.7) + n * (o.step || 0.08); },
  // circles that spiral in on the player
  spiral(b, o) { const n = o.n || 10, p = E.p; for (let i = 0; i < n; i++) { const a = i * 0.9 + (o.off || 0), r = (o.r0 || 260) * (1 - i / n), dl = (o.w || 0.6) + i * (o.step || 0.11); E.zones.push({ kind: 'circle', x: clamp(p.x + Math.cos(a) * r, 40, WW - 40), y: clamp(p.y + Math.sin(a) * r, 40, WH - 40), r: o.r || 56, delay: dl, d0: dl, dmg: b.dmg * (o.m || 0.8), from: 'e', col: o.col || b.col2, src: b }); } return (o.w || 0.6) + n * (o.step || 0.11); },
  // jaws: two bands snap shut over the player, then the middle
  bite(b, o) { const p = E.p, a = Math.atan2(p.y - b.y, p.x - b.x), nx = -Math.sin(a), ny = Math.cos(a), w = o.w || 0.8;
    for (const s of [-1, 1]) E.zones.push({ kind: 'line', x: p.x - Math.cos(a) * 300 + nx * s * 70, y: p.y - Math.sin(a) * 300 + ny * s * 70, ang: a, len: 600, w: 60, delay: w, d0: w, dmg: b.dmg, from: 'e', col: o.col || b.col2, src: b });
    E.zones.push({ kind: 'line', x: p.x - Math.cos(a) * 300, y: p.y - Math.sin(a) * 300, ang: a, len: 600, w: 70, delay: w + 0.45, d0: w + 0.45, dmg: b.dmg * 1.2, from: 'e', col: o.col || b.col2, src: b }); return w + 0.6; },
  // parallel lines across the arena with one gap
  grid(b, o) { const vert = o.axis === 'v', N = o.n || 9, span = vert ? WW : WH, gap = randi(1, N - 2), w = o.w || 0.9; for (let i = 0; i < N; i++) { if (i === gap) continue; const c = (i + 0.5) / N * span; E.zones.push(vert ? { kind: 'line', x: c, y: -20, ang: Math.PI / 2, len: WH + 40, w: span / N * 0.8, delay: w, d0: w, dmg: b.dmg * (o.m || 0.9), from: 'e', col: o.col || b.col2, src: b } : { kind: 'line', x: -20, y: c, ang: 0, len: WW + 40, w: span / N * 0.8, delay: w, d0: w, dmg: b.dmg * (o.m || 0.9), from: 'e', col: o.col || b.col2, src: b }); } return w + 0.2; },
  // a cage of strikes around the player with one opening, then the centre
  cage(b, o) { const p = E.p, n = o.n || 10, R = o.R || 120, gap = randi(0, n - 1), w = o.w || 0.75; for (let i = 0; i < n; i++) { if (i === gap) continue; const a = i * 6.283 / n; E.zones.push({ kind: 'circle', x: clamp(p.x + Math.cos(a) * R, 40, WW - 40), y: clamp(p.y + Math.sin(a) * R, 40, WH - 40), r: o.r || 44, delay: w, d0: w, dmg: b.dmg * 0.8, from: 'e', col: o.col || b.col2, src: b }); }
    E.zones.push({ kind: 'circle', x: p.x, y: p.y, r: R * 0.85, delay: w + 0.5, d0: w + 0.5, dmg: b.dmg * 1.3, from: 'e', col: o.col || b.col2, src: b }); return w + 0.6; },
  // strikes that land where the player is, one after another
  chase(b, o) { const n = o.n || 5; for (let i = 0; i < n; i++) setTimeout(() => { if (!E || b.hp <= 0) return; const w = o.w || 0.45; E.zones.push({ kind: 'circle', x: E.p.x, y: E.p.y, r: o.r || 62, delay: w, d0: w, dmg: b.dmg * (o.m || 0.85), from: 'e', col: o.col || b.col2, src: b }); }, i * (o.step || 380)); return n * (o.step || 380) / 1000 + 0.5; },
  // a plus, then an X, centred on the player
  cross(b, o) { const p = E.p, w = o.w || 0.7; for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) { const a = i * Math.PI / 2 + k * Math.PI / 4, dl = w + k * 0.55; E.zones.push({ kind: 'line', x: p.x - Math.cos(a) * 700, y: p.y - Math.sin(a) * 700, ang: a, len: 1400, w: o.wd || 40, delay: dl, d0: dl, dmg: b.dmg, from: 'e', col: o.col || b.col2, src: b }); } return w + 0.8; },
  // expanding rings with a beat between them
  rings(b, o) { const n = o.n || 3; for (let i = 0; i < n; i++) setTimeout(() => { if (!E || b.hp <= 0) return; E.zones.push({ kind: 'wave', x: b.x, y: b.y, rad: b.r, spd: o.spd || 240, w: 16, max: 700, dmg: b.dmg * 0.8, from: 'e', col: o.col || b.col2, hitDone: false }); }, i * (o.step || 650)); return n * (o.step || 650) / 1000 + 0.6; },
  // a storm of strikes scattered around the player
  storm(b, o) { const n = o.n || 12, p = E.p; for (let i = 0; i < n; i++) { const dl = (o.w || 0.7) + i * (o.step || 0.07), a = rand(0, 6.28), r = rand(0, o.R || 220); E.zones.push({ kind: 'circle', x: clamp(p.x + Math.cos(a) * r, 40, WW - 40), y: clamp(p.y + Math.sin(a) * r, 40, WH - 40), r: o.r || 46, delay: dl, d0: dl, dmg: b.dmg * 0.75, from: 'e', col: o.col || b.col2, src: b, meteor: true }); } return (o.w || 0.7) + n * (o.step || 0.07) + 0.3; },
  // the boss blinks next to the player and cuts, several times
  blink(b, o) { const n = o.n || 4; for (let i = 0; i < n; i++) setTimeout(() => { if (!E || b.hp <= 0) return; const p = E.p, a = rand(0, 6.28); b.x = clamp(p.x + Math.cos(a) * 120, 40, WW - 40); b.y = clamp(p.y + Math.sin(a) * 120, 40, WH - 40); fxBurst(b.x, b.y, b.col2, 10); const aa = Math.atan2(p.y - b.y, p.x - b.x), w = o.w || 0.38; E.zones.push({ kind: 'line', x: b.x, y: b.y, ang: aa, len: 300, w: 44, delay: w, d0: w, dmg: b.dmg, from: 'e', col: o.col || b.col2, src: b }); }, i * (o.step || 620)); return n * (o.step || 620) / 1000 + 0.5; },
};
// release command, release name, and the sequence of patterns [pattern, options, start time]
const RELEASES = {
  gorrow: { cmd: 'Howl, Kurogane.', n: 'Hundred-Fang Ring', seq: [['star', { n: 10, step: 0.07 }, 0], ['star', { n: 10, step: 0.07, off: 0.31, dir: -1 }, 1.3], ['blink', { n: 3 }, 2.6]] },
  iren: { cmd: 'Burn low, Hyakutōrō.', n: 'Hundred Lanterns', seq: [['spiral', { n: 12, r: 50 }, 0], ['spiral', { n: 12, r: 50, off: 3.1 }, 1.6], ['storm', { n: 8, R: 160 }, 3.0]] },
  sen: { cmd: 'Scatter, Senbon.', n: 'Thousand Petal Storm', seq: [['chase', { n: 7, step: 300, r: 54 }, 0], ['star', { n: 12, step: 0.05, wd: 18 }, 2.3]] },
  gnash: { cmd: '*a howl that splits the sand*', n: 'The Great Jaw', seq: [['bite', {}, 0], ['bite', { w: 0.6 }, 1.5], ['chase', { n: 3, r: 80, m: 1 }, 3.0]] },
  gorgath: { cmd: '*the whole desert drops away*', n: 'Sinking Sea', seq: [['rings', { n: 3, spd: 200 }, 0], ['chase', { n: 4, r: 90, step: 500, m: 1.1 }, 1.0]] },
  marrowmaw: { cmd: '*the ribs creak wide open*', n: 'Bone Cage', seq: [['cage', { n: 12, R: 130 }, 0], ['cage', { n: 10, R: 100, w: 0.6 }, 1.6]] },
  ilse: { cmd: 'Draw, Tenkyū.', n: 'Heaven-Bow Volley', seq: [['grid', { axis: 'v', n: 9 }, 0], ['grid', { axis: 'h', n: 13 }, 1.4], ['star', { n: 6, wd: 16, step: 0.12 }, 2.7]] },
  kael: { cmd: 'Melt, Shakunetsu.', n: 'Molten Forge', seq: [['rings', { n: 4, spd: 220, step: 520 }, 0], ['storm', { n: 10, R: 200 }, 1.6]] },
  vex: { cmd: 'Mine. All of it.', n: 'Grand Collection', seq: [['cage', { n: 14, R: 150, r: 40 }, 0], ['storm', { n: 14, R: 260, step: 0.05 }, 1.5]] },
  madame: { cmd: 'Close the shutters, Yomise.', n: 'Closing Time', seq: [['cross', { wd: 46 }, 0], ['chase', { n: 4, step: 420 }, 1.6]] },
  saye: { cmd: 'Freeze, Hyōmon.', n: 'Frozen Gate', seq: [['grid', { axis: 'h', n: 11, col: '#bfefff' }, 0], ['cage', { n: 12, R: 120, col: '#bfefff' }, 1.4]] },
  seraphine: { cmd: 'Dance, Ayatsuri.', n: 'String Theatre', seq: [['cross', { wd: 30 }, 0], ['cross', { wd: 30 }, 1.5], ['spiral', { n: 8 }, 3.0]] },
  morrow: { cmd: 'Seal, Fūin-sho.', n: 'Forbidden Index', seq: [['grid', { axis: 'v', n: 11 }, 0], ['spiral', { n: 14, r: 44 }, 1.3]] },
  elder: { cmd: '...FALL...', n: 'Canopy Collapse', seq: [['storm', { n: 18, R: 300, r: 60, step: 0.06 }, 0], ['rings', { n: 2 }, 1.8]] },
  vesper: { cmd: 'Eclipse, Tsukikage.', n: 'Moonless Waltz', seq: [['blink', { n: 5, step: 520 }, 0], ['star', { n: 12, step: 0.05 }, 3.0]] },
  twins: { cmd: 'Crossfire!', n: 'Twin Crossfire', seq: [['grid', { axis: 'v', n: 9 }, 0], ['grid', { axis: 'h', n: 13 }, 0.8], ['cross', {}, 2.0]] },
  auren: { cmd: 'Judge them, Kōrin.', n: 'Radiant Judgement', seq: [['cross', { wd: 50, col: '#fff4c4' }, 0], ['storm', { n: 12, col: '#fff4c4' }, 1.6]] },
  choir: { cmd: '...', n: 'Choir of Silence', seq: [['star', { n: 4, step: 0, wd: 40, col: '#ffffff' }, 0], ['star', { n: 4, step: 0, wd: 40, off: 0.785, col: '#ffffff' }, 1.0], ['rings', { n: 3, col: '#ffffff' }, 2.0]] },
  tallow: { cmd: 'Wind down, Tokeiza.', n: 'Final Hour', seq: [['star', { n: 12, step: 0.18, wd: 22, len: 800 }, 0], ['chase', { n: 4 }, 2.6]] },
  ratchet: { cmd: 'MAXIMUM OUTPUT!', n: 'Scrap Avalanche', seq: [['storm', { n: 16, R: 280 }, 0], ['bite', {}, 1.8]] },
  crane: { cmd: 'Build, Sekitō.', n: 'Stone Tower', seq: [['cage', { n: 14, R: 140 }, 0], ['grid', { axis: 'h', n: 11 }, 1.6]] },
};
// default for any boss without a bespoke entry: a pattern pair chosen by its kind
const KIND_REL = { sword: [['star', { n: 8 }, 0], ['blink', { n: 3 }, 1.4]], beast: [['bite', {}, 0], ['chase', { n: 4 }, 1.4]], giant: [['rings', { n: 3 }, 0], ['storm', { n: 12 }, 1.4]], caster: [['spiral', { n: 10 }, 0], ['cross', {}, 1.6]], archer: [['grid', { axis: 'v', n: 9 }, 0], ['star', { n: 6 }, 1.4]], collector: [['cage', { n: 12 }, 0], ['storm', { n: 10 }, 1.5]] };
function bossRelease(b) {
  const R0 = RELEASES[b.bid], seq = R0 ? R0.seq : (KIND_REL[b.kind] || KIND_REL.sword), name = R0 ? R0.n : 'Release';
  b.state = 'move'; b.curMv = 'release'; b.mtick = null; let end = 0;
  for (const [k, o, at] of seq) { if (at === 0) end = Math.max(end, RZ[k](b, o)); else setTimeout(() => { if (E && b.hp > 0) RZ[k](b, o); }, at * 1000), end = Math.max(end, at + 1.6); }
  b.mt = end + 0.3; b.callout = { t: 2.2, n: name };
  if (!b.released) { b.released = true; const p = E.p; impactFrame(b.x, b.y, b.col2, 0.24); E.hitStop = Math.max(E.hitStop, 0.14); fxText(b.x, b.y - b.r * 2.2, R0 ? R0.cmd : '', '#ffffff', true); }
}
PUNISH.release = 1.0; MOVE_N.release = '';
// in the final phase: release right away, then again every 13 seconds
{ const bs = bossStep; bossStep = function (b, dt, spdMul) { if (b.phase === 2 && b.state === 'idle' && b.hp > 0 && (!b.relAt || E.t > b.relAt)) { b.relAt = E.t + 13 - (b.enraged ? 2 : 0); bossRelease(b); return; } return bs(b, dt, spdMul); }; }
// the phase-change cinematic speaks the release command
{ const pc = bossPhaseChange; bossPhaseChange = function (b) { pc(b); const R0 = RELEASES[b.bid]; if (b.phase === 2 && R0 && E.cine) { E.cine.line = R0.cmd; E.cine.sub = 'RELEASE · ' + R0.n.toUpperCase(); } b.relAt = E.t + 2.4; }; }
