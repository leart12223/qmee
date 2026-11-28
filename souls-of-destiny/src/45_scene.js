// ================= 2.5D SCENE PAINTER =================
// Each arena is painted once into an offscreen canvas (floor, backdrop wall, decals, baked light),
// tall objects are drawn per frame in depth order, and ambient particles + foreground drift on top.
const SC_OX = 70, SC_OY = 200, SC_S = 1.4;
const THEME = {
  lantern: { tile: 'flag', st: ['#3b3142', '#352c3c', '#41364b', '#30283a'], gap: '#17121d', back: 'town', ob: 'shrinepost', lights: ['#ffb36b', '#ff9b5a'], amb: 'ember', fg: 'lanterns', tint: 'rgba(60,20,40,.18)' },
  citadel: { tile: 'flag', st: ['#34404d', '#2f3a46', '#384553', '#2a3540'], gap: '#141b22', back: 'wall', ob: 'pillar', lights: ['#a8c8ff', '#ffd36b'], amb: 'dust', fg: 'chains', tint: 'rgba(20,40,70,.2)' },
  spire: { tile: 'marble', st: ['#4a2a2e', '#432629', '#522f33'], vein: '#7a3a40', back: 'redwall', ob: 'pillar', lights: ['#ff7a5a', '#ffb36b'], amb: 'ash', fg: 'banners', tint: 'rgba(80,10,20,.2)' },
  bone: { tile: 'sand', st: ['#d9d1bb', '#cfc6ad', '#e2dbc8'], back: 'dunes', ob: 'bone', lights: [], amb: 'sand', fg: null, tint: 'rgba(30,20,50,.12)', night: true },
  underwood: { tile: 'moss', st: ['#1f281e', '#222c20', '#1b2419'], back: 'roots', ob: 'tree', lights: ['#9aff6b', '#d6ff7a'], amb: 'spore', fg: 'vines', tint: 'rgba(10,40,20,.25)' },
  palace: { tile: 'marble', st: ['#e9e7e1', '#e1ded6', '#f1efea'], vein: '#c9c4b6', back: 'colonnade', ob: 'column', lights: ['#c8c8ff'], amb: 'dust', fg: 'drapes', tint: 'rgba(40,30,80,.14)' },
  shard: { tile: 'crystal', st: ['#1d2638', '#1a2232', '#212b40'], back: 'crystals', ob: 'crystal', lights: ['#7ff0ff', '#b7a0ff'], amb: 'mote', fg: null, tint: 'rgba(20,60,90,.2)' },
  bastion: { tile: 'marble', st: ['#dfe6f0', '#d5deea', '#e8eef6'], vein: '#b8c6da', back: 'battlement', ob: 'crystal', lights: ['#bcd6ff'], amb: 'mote', fg: 'banners', tint: 'rgba(30,50,110,.12)' },
  sanctum: { tile: 'gold', st: ['#3a3320', '#342e1c', '#40392a'], back: 'cathedral', ob: 'pillar', lights: ['#ffe27a', '#fff0b0'], amb: 'mote', fg: 'chains', tint: 'rgba(80,60,10,.18)' },
  downtown: { tile: 'asphalt', st: ['#25292e', '#2a2f35', '#22262b'], back: 'city', ob: 'ruin', lights: ['#ff6fd0', '#7ff0ff', '#ffc24a'], amb: 'rain', fg: 'wires', tint: 'rgba(30,20,60,.22)' },
  subway: { tile: 'metal', st: ['#2a2823', '#25231f', '#2f2c26'], back: 'tunnel', ob: 'ruin', lights: ['#ff8a2e', '#ffd36b'], amb: 'dust', fg: 'pipes', tint: 'rgba(60,30,10,.2)' },
  tower: { tile: 'wood', st: ['#2a2234', '#251e2e', '#30283a'], back: 'shelves', ob: 'pillar', lights: ['#a07bff', '#ffd36b'], amb: 'paper', fg: 'chains', tint: 'rgba(40,20,80,.2)' },
  rift: { tile: 'void', st: ['#16131f', '#1a1626', '#120f1a'], back: 'void', ob: 'crystal', lights: ['#ff6fd0', '#7ff0ff'], amb: 'void', fg: null, tint: 'rgba(60,10,60,.22)' },
  threshold: { tile: 'flag', st: ['#3a3a4a', '#343444', '#40404f', '#2f2f3d'], gap: '#1a1a24', back: 'sky', ob: 'pillar', lights: ['#ffd36b', '#79b6ff'], amb: 'petal', fg: null, tint: 'rgba(20,20,60,.12)' },
};
function seeded(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function buildScene(E, key) {
  const T = THEME[key] || THEME.rift, A = AREAS[key] || AREAS.rift;
  const W = WW + SC_OX * 2, H = WH + SC_OY + 70;
  const c = document.createElement('canvas'); c.width = Math.round(W * SC_S); c.height = Math.round(H * SC_S);
  const x = c.getContext('2d'); x.scale(SC_S, SC_S); x.translate(SC_OX, SC_OY);
  const rnd = seeded(key.length * 977 + Math.floor(Math.random() * 1e6));
  const rr = (a, b) => a + rnd() * (b - a), pk = arr => arr[Math.floor(rnd() * arr.length)];
  // ---- outer void / side walls ----
  x.fillStyle = '#05050a'; x.fillRect(-SC_OX, -SC_OY, W, H);
  // ---- floor ----
  paintFloor(x, T, A, rr, pk, rnd);
  // ---- decals ----
  paintDecals(x, T, A, rr, pk);
  // baked contact shadows for obstacles and hazards rims
  for (const o of E.obst) { const g = x.createRadialGradient(o.x + 8, o.y + 10, o.r * 0.3, o.x + 8, o.y + 10, o.r * 1.9); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(o.x + 8, o.y + 10, o.r * 1.9, o.r * 1.2, 0, 0, 7); x.fill(); }
  // ---- side walls ----
  const wallC = shade(T.st[0], -0.45);
  for (const sx of [-SC_OX, WW]) { const g = x.createLinearGradient(sx, 0, sx + SC_OX, 0); g.addColorStop(sx < 0 ? 0 : 1, '#030306'); g.addColorStop(sx < 0 ? 1 : 0, wallC); x.fillStyle = g; x.fillRect(sx, -SC_OY + 120, SC_OX, H); }
  x.fillStyle = shade(T.st[0], 0.08); x.fillRect(-6, -10, 6, WH + 10); x.fillRect(WW, -10, 6, WH + 10);
  x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, WH - 2, WW, 70);
  // ---- backdrop (the back wall behind the arena) ----
  paintBackdrop(x, T, A, rr, pk, rnd);
  // ---- baked light pools ----
  E.lights = [];
  const nL = T.lights.length ? 5 + Math.floor(rnd() * 4) : 0;
  for (let i = 0; i < nL; i++) E.lights.push({ x: rr(40, WW - 40), y: rr(40, WH - 40), r: rr(110, 190), col: pk(T.lights), ph: rnd() * 6 });
  x.globalCompositeOperation = 'lighter';
  for (const L of E.lights) { const g = x.createRadialGradient(L.x, L.y, 4, L.x, L.y, L.r); g.addColorStop(0, hexA(L.col, 0.16)); g.addColorStop(1, hexA(L.col, 0)); x.fillStyle = g; x.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2); }
  x.globalCompositeOperation = 'source-over';
  // tint & vignette
  x.fillStyle = T.tint; x.fillRect(-SC_OX, -SC_OY, W, H);
  E.scene = { c, T, key, amb: makeAmbient(T) };
}
function paintFloor(x, T, A, rr, pk, rnd) {
  const st = T.st;
  x.fillStyle = st[0]; x.fillRect(0, 0, WW, WH);
  if (T.tile === 'flag') {
    const s = 46; x.fillStyle = T.gap; x.fillRect(0, 0, WW, WH);
    for (let gy = 0; gy < WH; gy += s * 0.8) { const off = (Math.round(gy / (s * 0.8)) % 2) * s / 2; for (let gx = -s; gx < WW + s; gx += s) {
      const px = gx + off + rr(-3, 3), py = gy + rr(-2, 2), w = s - rr(3, 6), h = s * 0.8 - rr(3, 6);
      x.fillStyle = pk(st); x.beginPath(); x.moveTo(px + rr(0, 4), py); x.lineTo(px + w - rr(0, 4), py + rr(0, 3)); x.lineTo(px + w, py + h - rr(0, 4)); x.lineTo(px + rr(0, 4), py + h); x.closePath(); x.fill();
      x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(px + 3, py + 2, w - 8, 2); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(px + 2, py + h - 3, w - 4, 3); } }
  } else if (T.tile === 'marble' || T.tile === 'gold') {
    const s = 92;
    for (let gy = 0; gy < WH; gy += s) for (let gx = 0; gx < WW; gx += s) { x.fillStyle = pk(st); x.fillRect(gx, gy, s, s); x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(gx, gy, s, 3); x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 1; x.strokeRect(gx + 0.5, gy + 0.5, s, s); }
    x.strokeStyle = T.vein || (T.tile === 'gold' ? '#7a6a30' : '#999'); x.globalAlpha = 0.35; x.lineWidth = 1;
    for (let i = 0; i < 40; i++) { let px = rr(0, WW), py = rr(0, WH); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += rr(-30, 30); py += rr(-10, 30); x.lineTo(px, py); } x.stroke(); }
    x.globalAlpha = 1;
    if (T.tile === 'gold') { x.strokeStyle = 'rgba(255,226,122,.25)'; x.lineWidth = 2; for (let gy = 0; gy < WH; gy += s * 2) { x.beginPath(); x.arc(WW / 2, gy + s, 40, 0, 7); x.stroke(); } }
  } else if (T.tile === 'sand') {
    const g = x.createLinearGradient(0, 0, 0, WH); g.addColorStop(0, st[1]); g.addColorStop(1, st[2]); x.fillStyle = g; x.fillRect(0, 0, WW, WH);
    x.strokeStyle = 'rgba(120,100,70,.18)'; x.lineWidth = 2;
    for (let i = 0; i < 70; i++) { const py = rr(0, WH), px = rr(-60, WW); x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + 40, py - 8, px + 80, py + 8, px + 140, py); x.stroke(); }
    for (let i = 0; i < 1500; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.18)' : 'rgba(90,70,40,.15)'; x.fillRect(rr(0, WW), rr(0, WH), 1.5, 1.5); }
  } else if (T.tile === 'moss') {
    for (let i = 0; i < 260; i++) { x.fillStyle = hexA(pk(['#2b3a26', '#1a2417', '#334a2b']), 0.7); x.beginPath(); x.ellipse(rr(0, WW), rr(0, WH), rr(10, 40), rr(6, 22), rr(0, 3), 0, 7); x.fill(); }
    for (let i = 0; i < 500; i++) { const px = rr(0, WW), py = rr(0, WH); x.strokeStyle = pk(['#3f5a33', '#4a6a3a', '#2f4426']); x.lineWidth = 1.2; x.beginPath(); for (let k = 0; k < 4; k++) { x.moveTo(px + k * 2, py); x.lineTo(px + k * 2 + rr(-3, 3), py - rr(5, 11)); } x.stroke(); }
  } else if (T.tile === 'crystal' || T.tile === 'void') {
    for (let i = 0; i < 1200; i++) { x.fillStyle = `rgba(255,255,255,${rr(0.01, 0.05)})`; x.fillRect(rr(0, WW), rr(0, WH), rr(1, 3), rr(1, 3)); }
    const glow = T.tile === 'void' ? '#ff6fd0' : '#7ff0ff';
    x.strokeStyle = hexA(glow, 0.45); x.shadowColor = glow; x.shadowBlur = 8; x.lineWidth = 1.6;
    for (let i = 0; i < 26; i++) { let px = rr(0, WW), py = rr(0, WH); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 7; k++) { px += rr(-40, 40); py += rr(-40, 40); x.lineTo(px, py); } x.stroke(); }
    x.shadowBlur = 0;
  } else if (T.tile === 'asphalt') {
    for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(255,255,255,${rr(0.01, 0.05)})`; x.fillRect(rr(0, WW), rr(0, WH), 1.4, 1.4); }
    x.fillStyle = 'rgba(255,214,90,.55)'; for (let gy = 30; gy < WH; gy += 90) x.fillRect(WW / 2 - 4, gy, 8, 46);
    x.fillStyle = 'rgba(240,240,240,.35)'; for (let gx = 40; gx < WW - 40; gx += 34) x.fillRect(gx, WH * 0.62, 18, 60);
    for (let i = 0; i < 9; i++) { const px = rr(40, WW - 40), py = rr(60, WH - 60), w = rr(40, 90); const g = x.createLinearGradient(px, py - 10, px, py + 10); g.addColorStop(0, 'rgba(255,111,208,.25)'); g.addColorStop(1, 'rgba(127,240,255,.18)'); x.fillStyle = g; x.beginPath(); x.ellipse(px, py, w, w * 0.32, 0, 0, 7); x.fill(); }
    for (let i = 0; i < 4; i++) { const px = rr(60, WW - 60), py = rr(60, WH - 60); x.fillStyle = '#1a1d21'; x.beginPath(); x.arc(px, py, 14, 0, 7); x.fill(); x.strokeStyle = '#3a3f46'; x.lineWidth = 2; x.stroke(); for (let k = -10; k <= 10; k += 5) { x.beginPath(); x.moveTo(px - 10, py + k * 0.6); x.lineTo(px + 10, py + k * 0.6); x.stroke(); } }
  } else if (T.tile === 'metal') {
    const s = 60; for (let gy = 0; gy < WH; gy += s) for (let gx = 0; gx < WW; gx += s) { x.fillStyle = pk(st); x.fillRect(gx, gy, s - 2, s - 2); x.fillStyle = 'rgba(255,255,255,.12)'; [[4, 4], [s - 8, 4], [4, s - 8], [s - 8, s - 8]].forEach(([a, b]) => { x.beginPath(); x.arc(gx + a + 1, gy + b + 1, 1.8, 0, 7); x.fill(); }); }
    x.fillStyle = '#4a4036'; for (const rx of [WW * 0.3, WW * 0.7]) { x.fillRect(rx - 20, 0, 5, WH); x.fillRect(rx + 15, 0, 5, WH); x.fillStyle = '#2a241e'; for (let gy = 0; gy < WH; gy += 26) x.fillRect(rx - 26, gy, 52, 8); x.fillStyle = '#4a4036'; }
  } else if (T.tile === 'wood') {
    for (let gy = 0; gy < WH; gy += 22) { let gx = -rr(0, 120); while (gx < WW) { const w = rr(90, 200); x.fillStyle = pk(st); x.fillRect(gx, gy, w - 2, 20); x.strokeStyle = 'rgba(255,255,255,.04)'; x.beginPath(); x.moveTo(gx + 4, gy + 8); x.lineTo(gx + w - 8, gy + 9); x.stroke(); gx += w; } }
    x.fillStyle = 'rgba(160,123,255,.12)'; x.fillRect(WW * 0.2, 0, WW * 0.6, WH);
    x.strokeStyle = 'rgba(255,211,107,.35)'; x.lineWidth = 2; x.strokeRect(WW * 0.2 + 8, 8, WW * 0.6 - 16, WH - 16);
  }
  else if (T.tile === 'water') {
    const s = 50; x.fillStyle = '#0c1a1c'; x.fillRect(0, 0, WW, WH);
    for (let gy = 0; gy < WH; gy += s) for (let gx = (gy / s % 2) * 25; gx < WW; gx += s) { x.fillStyle = pk(st); x.fillRect(gx + 2, gy + 2, s - 4, s - 4); }
    x.fillStyle = 'rgba(80,180,190,.28)'; x.fillRect(0, 0, WW, WH);
    x.strokeStyle = 'rgba(200,255,250,.18)'; x.lineWidth = 1.2; for (let i = 0; i < 80; i++) { const px = rr(0, WW), py = rr(0, WH), w = rr(10, 30); x.beginPath(); x.ellipse(px, py, w, w * 0.3, 0, 0, 7); x.stroke(); }
    for (let i = 0; i < 30; i++) { x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(rr(0, WW), rr(0, WH), rr(20, 60), 2); }
  } else if (T.tile === 'snow') {
    const g = x.createLinearGradient(0, 0, 0, WH); g.addColorStop(0, '#e8eef6'); g.addColorStop(1, '#d4dfea'); x.fillStyle = g; x.fillRect(0, 0, WW, WH);
    for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(150,170,200,${rr(0.08, 0.2)})`; x.beginPath(); x.ellipse(rr(0, WW), rr(0, WH), rr(10, 50), rr(4, 14), rr(0, 3), 0, 7); x.fill(); }
    for (let i = 0; i < 40; i++) { const px = rr(0, WW), py = rr(0, WH); x.fillStyle = 'rgba(120,140,170,.3)'; for (let k = 0; k < 6; k++) { x.beginPath(); x.ellipse(px + k * 8, py + (k % 2) * 6, 2.5, 3.5, 0, 0, 7); x.fill(); } }
    for (let i = 0; i < 14; i++) { const px = rr(0, WW), py = rr(0, WH); x.strokeStyle = '#4a4a4a'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + rr(-10, 10), py - 22); x.stroke(); x.fillStyle = pk(['#8a2a2a', '#2b3f73']); x.fillRect(px + rr(-10, 10), py - 22, 12, 8); }
  } else if (T.tile === 'lava') {
    x.fillStyle = '#1a1210'; x.fillRect(0, 0, WW, WH);
    for (let i = 0; i < 200; i++) { x.fillStyle = pk(['#241914', '#2a1c16', '#1e1410']); x.beginPath(); x.ellipse(rr(0, WW), rr(0, WH), rr(14, 40), rr(10, 30), rr(0, 3), 0, 7); x.fill(); }
    x.strokeStyle = '#ff6a1e'; x.shadowColor = '#ff7a2e'; x.shadowBlur = 10; x.lineWidth = 2.2;
    for (let i = 0; i < 30; i++) { let px = rr(0, WW), py = rr(0, WH); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += rr(-36, 36); py += rr(-36, 36); x.lineTo(px, py); } x.stroke(); }
    x.shadowBlur = 0;
  } else if (T.tile === 'concrete') {
    const s = 80; for (let gy = 0; gy < WH; gy += s) for (let gx = 0; gx < WW; gx += s) { x.fillStyle = pk(st); x.fillRect(gx + 1, gy + 1, s - 2, s - 2); }
    for (let i = 0; i < 10; i++) { const px = rr(40, WW - 80), py = rr(40, WH - 80); x.fillStyle = '#5a6470'; x.fillRect(px, py, 40, 26); x.fillStyle = '#3a4048'; for (let k = 0; k < 5; k++) x.fillRect(px + 4, py + 4 + k * 4, 32, 2); }
    x.strokeStyle = 'rgba(255,214,90,.5)'; x.lineWidth = 3; x.setLineDash([12, 8]); x.strokeRect(30, 30, WW - 60, WH - 60); x.setLineDash([]);
  }
  // soft noise everywhere
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${rr(0.04, 0.12)})`; x.fillRect(rr(0, WW), rr(0, WH), rr(2, 6), rr(2, 6)); }
}
function paintDecals(x, T, A, rr, pk) {
  const key = T;
  // cracks
  x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1.2;
  for (let i = 0; i < 18; i++) { let px = rr(0, WW), py = rr(0, WH); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += rr(-18, 18); py += rr(-18, 18); x.lineTo(px, py); } x.stroke(); }
  const dec = { ember: 'leaves', dust: 'rubble', ash: 'petals', sand: 'bones', spore: 'mushrooms', mote: 'shards', rain: 'litter', paper: 'paper', void: 'runes', petal: 'petals' }[T.amb] || 'rubble';
  for (let i = 0; i < 46; i++) {
    const px = rr(20, WW - 20), py = rr(20, WH - 20);
    if (dec === 'leaves' || dec === 'petals') { x.fillStyle = pk(dec === 'leaves' ? ['#8a4a2a', '#a8642e', '#6a3a22'] : ['#ff9ab0', '#ffd0dc', '#d0233a']); x.beginPath(); x.ellipse(px, py, rr(2, 4), rr(1, 2), rr(0, 3), 0, 7); x.fill(); }
    if (dec === 'rubble') { x.fillStyle = shade(T.st[0], rr(-0.2, 0.25)); x.beginPath(); x.ellipse(px, py, rr(2, 6), rr(2, 4), rr(0, 3), 0, 7); x.fill(); }
    if (dec === 'bones' && i % 3 === 0) { x.strokeStyle = '#f4f1e8'; x.lineWidth = 3; x.lineCap = 'round'; const a = rr(0, 3), l = rr(8, 18); x.beginPath(); x.moveTo(px - Math.cos(a) * l, py - Math.sin(a) * l); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); x.fillStyle = '#f4f1e8'; x.beginPath(); x.arc(px - Math.cos(a) * l, py - Math.sin(a) * l, 3, 0, 7); x.arc(px + Math.cos(a) * l, py + Math.sin(a) * l, 3, 0, 7); x.fill(); }
    if (dec === 'mushrooms' && i % 2 === 0) { x.fillStyle = '#e8e0d0'; x.fillRect(px - 1, py - 4, 2, 5); x.fillStyle = pk(['#9aff6b', '#d6ff7a', '#7fd65f']); x.shadowColor = x.fillStyle; x.shadowBlur = 6; x.beginPath(); x.ellipse(px, py - 4, 4, 2.4, 0, Math.PI, 0); x.fill(); x.shadowBlur = 0; }
    if (dec === 'shards' && i % 2 === 0) { x.fillStyle = hexA(pk(T.lights.length ? T.lights : ['#ffffff']), 0.6); x.beginPath(); x.moveTo(px, py - 7); x.lineTo(px + 3, py); x.lineTo(px - 3, py); x.fill(); }
    if (dec === 'litter' && i % 2 === 0) { x.fillStyle = pk(['#c43030', '#e8e8e8', '#3f7cff']); x.fillRect(px, py, rr(3, 7), rr(2, 4)); }
    if (dec === 'paper' && i % 2 === 0) { x.fillStyle = 'rgba(240,235,220,.6)'; x.save(); x.translate(px, py); x.rotate(rr(0, 3)); x.fillRect(-5, -4, 10, 8); x.restore(); }
    if (dec === 'runes' && i % 3 === 0) { x.strokeStyle = hexA(pk(T.lights), 0.4); x.lineWidth = 1; x.beginPath(); x.arc(px, py, rr(6, 12), 0, 7); x.moveTo(px - 6, py); x.lineTo(px + 6, py); x.stroke(); }
  }
}
function paintBackdrop(x, T, A, rr, pk, rnd) {
  const top = -SC_OY, wallH = SC_OY;
  const base = shade(T.st[0], -0.25), dark = shade(T.st[0], -0.55);
  const g = x.createLinearGradient(0, top, 0, 0); g.addColorStop(0, '#05050a'); g.addColorStop(1, dark); x.fillStyle = g; x.fillRect(-SC_OX, top, WW + SC_OX * 2, wallH);
  const sky = (c1, c2) => { const s = x.createLinearGradient(0, top, 0, -40); s.addColorStop(0, c1); s.addColorStop(1, c2); x.fillStyle = s; x.fillRect(-SC_OX, top, WW + SC_OX * 2, wallH - 40); };
  const moon = (mx, my, r, col) => { x.fillStyle = col; x.shadowColor = col; x.shadowBlur = 30; x.beginPath(); x.arc(mx, my, r, 0, 7); x.fill(); x.shadowBlur = 0; };
  switch (T.back) {
    case 'town': { sky('#120a18', '#3a1a2e'); moon(WW * 0.8, top + 50, 22, '#ffe7c0');
      for (let bx = -40; bx < WW + 40;) { const w = rr(70, 120), h = rr(70, 130), by = -10; x.fillStyle = shade('#2a1f30', rr(-0.2, 0.1)); x.fillRect(bx, by - h, w, h); x.fillStyle = '#1a1220'; x.beginPath(); x.moveTo(bx - 10, by - h); x.lineTo(bx + w / 2, by - h - rr(24, 40)); x.lineTo(bx + w + 10, by - h); x.fill(); x.strokeStyle = '#3a2840'; x.lineWidth = 2; x.stroke();
        for (let wy = by - h + 16; wy < by - 20; wy += 22) for (let wx = bx + 10; wx < bx + w - 12; wx += 22) { if (rnd() < 0.55) { x.fillStyle = hexA('#ffb36b', rr(0.4, 0.9)); x.shadowColor = '#ffb36b'; x.shadowBlur = 8; x.fillRect(wx, wy, 9, 11); x.shadowBlur = 0; } }
        bx += w + rr(4, 18); }
      x.strokeStyle = '#1a1220'; x.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const y0 = top + 60 + i * 30; x.beginPath(); x.moveTo(-SC_OX, y0); for (let k = 0; k <= 8; k++) x.quadraticCurveTo(-SC_OX + k * 110 + 55, y0 + 26, -SC_OX + (k + 1) * 110, y0); x.stroke(); for (let k = 0; k < 16; k++) { const lx = -SC_OX + k * 58 + 20, ly = y0 + 11; x.fillStyle = pk(['#ff6b4a', '#ffb36b', '#ff9b5a']); x.shadowColor = x.fillStyle; x.shadowBlur = 10; x.beginPath(); x.ellipse(lx, ly, 5, 7, 0, 0, 7); x.fill(); x.shadowBlur = 0; } } break; }
    case 'wall': case 'redwall': case 'battlement': {
      const wc = T.back === 'redwall' ? '#5a2a30' : T.back === 'battlement' ? '#b8c6da' : '#3e4c5c';
      sky(T.back === 'battlement' ? '#7a9ad0' : '#0a0e18', T.back === 'battlement' ? '#cfe0f6' : '#1a2230');
      x.fillStyle = wc; x.fillRect(-SC_OX, -120, WW + SC_OX * 2, 120);
      for (let by = -120; by < 0; by += 20) for (let bx = -SC_OX + ((by / 20) % 2 ? 20 : 0); bx < WW + SC_OX; bx += 40) { x.fillStyle = shade(wc, rr(-0.12, 0.08)); x.fillRect(bx + 1, by + 1, 38, 18); }
      for (let bx = -SC_OX; bx < WW + SC_OX; bx += 40) { x.fillStyle = shade(wc, 0.12); x.fillRect(bx, -140, 24, 22); }
      const gx = WW / 2 - 60; x.fillStyle = '#0a0a10'; x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, -80); x.arc(gx + 60, -80, 60, Math.PI, 0); x.lineTo(gx + 120, 0); x.fill();
      x.strokeStyle = shade(wc, 0.25); x.lineWidth = 4; x.stroke();
      for (let i = 0; i < 4; i++) { const bx = 80 + i * (WW - 160) / 3; x.fillStyle = T.back === 'redwall' ? '#a01e2a' : T.back === 'battlement' ? '#3a6aff' : '#2b3f73'; x.fillRect(bx - 16, -110, 32, 80); x.beginPath(); x.moveTo(bx - 16, -30); x.lineTo(bx, -18); x.lineTo(bx + 16, -30); x.fill(); x.strokeStyle = '#ffd36b'; x.lineWidth = 1.5; x.beginPath(); x.arc(bx, -76, 9, 0, 7); x.stroke(); }
      break; }
    case 'dunes': { sky('#0b0a1e', '#3a2f55'); moon(WW * 0.25, top + 60, 34, '#f8f4e8');
      for (let i = 0; i < 80; i++) { x.fillStyle = `rgba(255,255,255,${rr(0.3, 0.9)})`; x.fillRect(rr(-SC_OX, WW + SC_OX), rr(top, -70), 1.2, 1.2); }
      for (let l = 0; l < 3; l++) { x.fillStyle = shade('#cfc6ad', -0.45 + l * 0.15); x.beginPath(); x.moveTo(-SC_OX, 0); let px = -SC_OX; while (px < WW + SC_OX) { const w = rr(120, 260); x.quadraticCurveTo(px + w / 2, -60 + l * 18 - rr(0, 40), px + w, -30 + l * 14); px += w; } x.lineTo(WW + SC_OX, 0); x.fill(); }
      x.strokeStyle = '#ece6d2'; x.lineWidth = 7; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { const rx = 80 + i * 110; x.beginPath(); x.arc(rx, -10, 60, Math.PI * 1.15, Math.PI * 1.6); x.stroke(); } x.lineCap = 'butt'; break; }
    case 'roots': { sky('#050a06', '#0f1a10');
      for (let i = 0; i < 9; i++) { const tx = -40 + i * 100 + rr(-20, 20), w = rr(40, 70); const tg = x.createLinearGradient(tx, 0, tx + w, 0); tg.addColorStop(0, '#1a1410'); tg.addColorStop(0.5, '#3a2a1e'); tg.addColorStop(1, '#120e0a'); x.fillStyle = tg; x.fillRect(tx, top, w, wallH + 10);
        x.strokeStyle = '#2a1e14'; x.lineWidth = 8; x.beginPath(); x.moveTo(tx + w / 2, -10); x.quadraticCurveTo(tx + w + 40, 10, tx + w + 70, 26); x.stroke(); }
      for (let i = 0; i < 30; i++) { x.fillStyle = hexA('#9aff6b', rr(0.4, 0.9)); x.shadowColor = '#9aff6b'; x.shadowBlur = 8; x.beginPath(); x.arc(rr(-SC_OX, WW + SC_OX), rr(top, 0), rr(1, 2.5), 0, 7); x.fill(); } x.shadowBlur = 0; break; }
    case 'colonnade': { sky('#0d0c18', '#26243a'); moon(WW * 0.5, top + 46, 26, '#ffffff');
      x.fillStyle = '#d8d5cc'; x.fillRect(-SC_OX, -26, WW + SC_OX * 2, 26);
      for (let i = 0; i < 9; i++) { const cx = -30 + i * 100; const cg = x.createLinearGradient(cx - 18, 0, cx + 18, 0); cg.addColorStop(0, '#bcb8ac'); cg.addColorStop(0.5, '#f6f4ee'); cg.addColorStop(1, '#a7a397'); x.fillStyle = cg; x.fillRect(cx - 18, top + 30, 36, wallH - 56); x.fillStyle = '#f6f4ee'; x.fillRect(cx - 26, top + 22, 52, 12); x.fillRect(cx - 24, -34, 48, 10); }
      x.fillStyle = '#7a3a9a'; for (let i = 0; i < 8; i++) { const cx = 20 + i * 100; x.globalAlpha = 0.6; x.beginPath(); x.moveTo(cx, top + 34); x.quadraticCurveTo(cx + 30, top + 90, cx + 60, top + 34); x.lineTo(cx + 60, top + 40); x.quadraticCurveTo(cx + 30, top + 100, cx, top + 40); x.fill(); x.globalAlpha = 1; } break; }
    case 'crystals': case 'void': { const vc = T.back === 'void'; sky(vc ? '#0a0410' : '#060b18', vc ? '#2a0a2e' : '#14264a');
      for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(255,255,255,${rr(0.2, 0.8)})`; x.fillRect(rr(-SC_OX, WW + SC_OX), rr(top, -40), 1.2, 1.2); }
      for (let i = 0; i < 22; i++) { const cx = rr(-SC_OX, WW + SC_OX), h = rr(50, 150), w = rr(14, 34), col = pk(T.lights); const cg = x.createLinearGradient(cx - w, 0, cx + w, 0); cg.addColorStop(0, hexA(col, 0.25)); cg.addColorStop(0.5, hexA(col, 0.75)); cg.addColorStop(1, hexA(col, 0.15)); x.fillStyle = cg; x.shadowColor = col; x.shadowBlur = 16; x.beginPath(); x.moveTo(cx - w, 0); x.lineTo(cx - w * 0.2, -h); x.lineTo(cx + w, 0); x.fill(); }
      x.shadowBlur = 0; break; }
    case 'cathedral': { sky('#1a1408', '#3a3018');
      for (let i = 0; i < 5; i++) { const wx = 60 + i * (WW - 120) / 4; x.fillStyle = '#2a2414'; x.fillRect(wx - 36, top + 20, 72, wallH - 30); const wg = x.createLinearGradient(0, top + 30, 0, -30); wg.addColorStop(0, '#fff0b0'); wg.addColorStop(1, '#ff9b5a'); x.fillStyle = wg; x.globalAlpha = 0.75; x.beginPath(); x.moveTo(wx - 22, -30); x.lineTo(wx - 22, top + 70); x.arc(wx, top + 70, 22, Math.PI, 0); x.lineTo(wx + 22, -30); x.fill(); x.globalAlpha = 1; x.strokeStyle = '#2a2414'; x.lineWidth = 3; x.beginPath(); x.moveTo(wx, top + 50); x.lineTo(wx, -30); x.moveTo(wx - 22, top + 100); x.lineTo(wx + 22, top + 100); x.stroke(); }
      x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const wx = 60 + i * (WW - 120) / 4; const lg = x.createLinearGradient(wx, -30, wx + 60, 260); lg.addColorStop(0, 'rgba(255,240,176,.18)'); lg.addColorStop(1, 'rgba(255,240,176,0)'); x.fillStyle = lg; x.beginPath(); x.moveTo(wx - 22, -20); x.lineTo(wx + 22, -20); x.lineTo(wx + 120, 300); x.lineTo(wx + 20, 300); x.fill(); } x.globalCompositeOperation = 'source-over'; break; }
    case 'city': { sky('#0a0716', '#2a1440');
      for (let l = 0; l < 2; l++) for (let bx = -SC_OX; bx < WW + SC_OX;) { const w = rr(50, 110), h = rr(90, 170) - l * 40; x.fillStyle = shade('#1c1a2c', l * 0.15); x.fillRect(bx, -h, w, h); for (let wy = -h + 10; wy < -10; wy += 14) for (let wx = bx + 6; wx < bx + w - 6; wx += 12) if (rnd() < 0.35) { x.fillStyle = hexA(pk(['#ffe7a8', '#7ff0ff', '#ff6fd0']), rr(0.3, 0.8)); x.fillRect(wx, wy, 6, 7); } bx += w + rr(2, 10); }
      for (let i = 0; i < 5; i++) { const sx = rr(0, WW), sy = rr(-150, -60), col = pk(['#ff6fd0', '#7ff0ff', '#ffc24a']); x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 14; x.lineWidth = 3; x.strokeRect(sx, sy, rr(40, 80), 18); } x.shadowBlur = 0; break; }
    case 'tunnel': { sky('#050403', '#14110d');
      x.fillStyle = '#2a2620'; x.beginPath(); x.moveTo(-SC_OX, 0); x.lineTo(-SC_OX, -110); x.quadraticCurveTo(WW / 2, -230, WW + SC_OX, -110); x.lineTo(WW + SC_OX, 0); x.fill();
      for (let i = 0; i < 12; i++) { const px = -SC_OX + i * 80; x.strokeStyle = '#3a342a'; x.lineWidth = 6; x.beginPath(); x.moveTo(px, 0); x.lineTo(px, -110); x.stroke(); }
      for (let i = 0; i < 6; i++) { const lx = 40 + i * 140; x.fillStyle = '#ff8a2e'; x.shadowColor = '#ff8a2e'; x.shadowBlur = 16; x.fillRect(lx, -96, 26, 6); } x.shadowBlur = 0;
      x.fillStyle = '#c8b08a'; x.font = '700 18px "Chakra Petch", sans-serif'; x.textAlign = 'center'; x.fillText('LINE 4 · OUT OF SERVICE', WW / 2, -60); break; }
    case 'shelves': { sky('#0a0810', '#1a1426');
      for (let bx = -SC_OX; bx < WW + SC_OX; bx += 120) { x.fillStyle = '#2a1e16'; x.fillRect(bx, top + 10, 112, wallH - 14); for (let sy = top + 24; sy < -8; sy += 26) { x.fillStyle = '#3a2a1e'; x.fillRect(bx, sy + 18, 112, 4); for (let k = bx + 4; k < bx + 108;) { const w = rr(4, 9), h = rr(12, 18); x.fillStyle = pk(['#5a2a2a', '#2a3a5a', '#3a5a3a', '#5a4a2a', '#4a2a5a']); x.fillRect(k, sy + 18 - h, w, h); k += w + 1; } } }
      x.strokeStyle = '#ffd36b'; x.lineWidth = 3; x.beginPath(); x.arc(WW / 2, top + 80, 42, 0, 7); x.stroke(); x.save(); x.translate(WW / 2, top + 80); for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.fillStyle = '#ffd36b'; x.fillRect(36, -1.5, 6, 3); } x.restore(); break; }
    case 'court': { sky('#140a1a', '#4a2a3a'); moon(WW * 0.78, top + 46, 26, '#ffe7c0');
      x.fillStyle = '#2a1a2a'; x.beginPath(); x.moveTo(-SC_OX, -60); for (let px = -SC_OX; px <= WW + SC_OX; px += 70) x.lineTo(px, -110 - Math.sin(px * 0.013) * 40); x.lineTo(WW + SC_OX, -60); x.fill();
      x.fillStyle = '#1e141e'; x.fillRect(WW * 0.15 - 14, -170, 28, 120); for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(WW * 0.15 - 34 + k * 4, -60 - k * 30); x.lineTo(WW * 0.15, -78 - k * 30); x.lineTo(WW * 0.15 + 34 - k * 4, -60 - k * 30); x.fill(); }
      for (let i = 0; i < 4; i++) { const hx = 40 + i * 200, w = 170; x.fillStyle = '#3a2a24'; x.fillRect(hx, -70, w, 64); x.fillStyle = '#f2e6c8'; for (let k = 0; k < 6; k++) { x.globalAlpha = 0.85; x.fillRect(hx + 10 + k * 26, -58, 20, 40); } x.globalAlpha = 1; x.strokeStyle = '#3a2a24'; x.lineWidth = 2; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(hx + 20 + k * 26, -58); x.lineTo(hx + 20 + k * 26, -18); x.stroke(); }
        x.fillStyle = '#2a2a3a'; x.beginPath(); x.moveTo(hx - 24, -66); x.quadraticCurveTo(hx + w / 2, -96, hx + w + 24, -66); x.lineTo(hx + w + 34, -58); x.lineTo(hx + w, -70); x.lineTo(hx, -70); x.lineTo(hx - 34, -58); x.fill(); x.fillStyle = '#a01e2a'; x.fillRect(hx - 4, -70, 8, 64); x.fillRect(hx + w - 4, -70, 8, 64); }
      for (let k = 0; k < 14; k++) { const lx = -SC_OX + k * 62 + 20; x.fillStyle = pick(['#ff6b4a', '#ffb36b']); x.shadowColor = x.fillStyle; x.shadowBlur = 10; x.beginPath(); x.ellipse(lx, -40 + (k % 2) * 6, 5, 7, 0, 0, 7); x.fill(); x.shadowBlur = 0; } break; }
    case 'bamboo': { sky('#0e1a12', '#24402a'); moon(WW * 0.7, top + 50, 26, '#f6f2d8');
      for (let i = 0; i < 46; i++) { const bx = rr(-SC_OX, WW + SC_OX), w = rr(5, 10), col = shade('#4a7a3a', rr(-0.35, 0.15)); x.fillStyle = col; x.fillRect(bx, top, w, wallH); x.fillStyle = shade(col, -0.3); for (let y = top + 20; y < 0; y += rr(26, 40)) x.fillRect(bx - 1, y, w + 2, 3); x.fillStyle = shade(col, 0.2); x.beginPath(); x.ellipse(bx + w + 6, top + rr(20, 160), 8, 2.5, -0.5, 0, 7); x.fill(); }
      x.fillStyle = '#a01e2a'; const gx = WW / 2; x.fillRect(gx - 70, -120, 10, 120); x.fillRect(gx + 60, -120, 10, 120); x.fillRect(gx - 86, -128, 172, 10); x.fillRect(gx - 76, -104, 152, 7); break; }
    case 'canyon': { sky('#2a0e0a', '#7a3a22'); moon(WW * 0.3, top + 44, 30, '#ffd0a0');
      for (let l = 0; l < 3; l++) { x.fillStyle = shade('#7a3a22', -0.5 + l * 0.18); x.beginPath(); x.moveTo(-SC_OX, 0); let px = -SC_OX; while (px < WW + SC_OX) { const w = rr(60, 140); x.lineTo(px + w * 0.3, -60 - l * 10 - rr(0, 80)); x.lineTo(px + w, -40 - l * 10); px += w; } x.lineTo(WW + SC_OX, 0); x.fill(); }
      x.strokeStyle = '#ece6d2'; x.lineWidth = 9; x.lineCap = 'round'; for (let i = 0; i < 7; i++) { const rx = -20 + i * 120; x.beginPath(); x.moveTo(rx, 0); x.quadraticCurveTo(rx + 60, -170, rx + 130, -40); x.stroke(); } x.lineCap = 'butt'; break; }
    case 'foundry': { sky('#120a06', '#3a1e10');
      for (let i = 0; i < 4; i++) { const fx = 60 + i * (WW - 120) / 3; x.fillStyle = '#2a1e16'; x.fillRect(fx - 46, top + 30, 92, wallH - 30); const g2 = x.createRadialGradient(fx, -50, 4, fx, -50, 40); g2.addColorStop(0, '#fff0b0'); g2.addColorStop(0.5, '#ff7a2e'); g2.addColorStop(1, 'rgba(255,90,30,0)'); x.fillStyle = g2; x.beginPath(); x.arc(fx, -50, 34, Math.PI, 0); x.lineTo(fx + 34, -10); x.lineTo(fx - 34, -10); x.fill(); x.fillStyle = '#3a2a1e'; x.fillRect(fx - 16, top + 10, 32, 40); }
      x.strokeStyle = '#3a342a'; x.lineWidth = 3; x.setLineDash([6, 3]); for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(rr(0, WW), top); x.lineTo(rr(0, WW), -60); x.stroke(); } x.setLineDash([]); break; }
    case 'stars': { sky('#04040e', '#141838');
      for (let i = 0; i < 220; i++) { x.fillStyle = `rgba(255,255,255,${rr(0.2, 1)})`; x.fillRect(rr(-SC_OX, WW + SC_OX), rr(top, -30), rr(1, 2), rr(1, 2)); }
      x.strokeStyle = 'rgba(191,232,255,.4)'; x.lineWidth = 1; for (let c = 0; c < 4; c++) { let px = rr(0, WW), py = rr(top + 20, -80); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += rr(-50, 50); py += rr(-20, 20); x.lineTo(px, py); x.fillStyle = '#ffffff'; x.fillRect(px - 1.5, py - 1.5, 3, 3); } x.stroke(); }
      x.fillStyle = '#c9c4b6'; x.beginPath(); x.arc(WW / 2, -10, 90, Math.PI, 0); x.fill(); x.fillStyle = '#0a0a18'; x.fillRect(WW / 2 - 12, -100, 24, 90); x.strokeStyle = '#c9a24a'; x.lineWidth = 8; x.beginPath(); x.moveTo(WW / 2, -60); x.lineTo(WW / 2 + 60, -150); x.stroke(); break; }
    case 'rooftop': { sky('#1a1030', '#ff8a6a');
      for (let bx = -SC_OX; bx < WW + SC_OX;) { const w = rr(40, 90), h = rr(40, 120); x.fillStyle = '#2a2238'; x.fillRect(bx, -h, w, h); bx += w + rr(0, 6); }
      for (let i = 0; i < 4; i++) { const tx = rr(20, WW - 20); x.fillStyle = '#3a3040'; x.fillRect(tx - 18, -150, 36, 46); x.fillRect(tx - 14, -104, 4, 40); x.fillRect(tx + 10, -104, 4, 40); x.beginPath(); x.moveTo(tx - 20, -150); x.lineTo(tx, -166); x.lineTo(tx + 20, -150); x.fill(); }
      x.fillStyle = '#5a6470'; x.fillRect(-SC_OX, -18, WW + SC_OX * 2, 18); for (let bx = -SC_OX; bx < WW + SC_OX; bx += 26) x.fillRect(bx, -40, 3, 22); x.fillRect(-SC_OX, -42, WW + SC_OX * 2, 3); break; }
    case 'port': { sky('#0e141c', '#3a4a5a');
      for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(200,210,230,.1)'; x.beginPath(); x.ellipse(rr(0, WW), rr(top + 20, -100), rr(80, 160), rr(14, 30), 0, 0, 7); x.fill(); }
      x.fillStyle = '#1a2a3a'; x.fillRect(-SC_OX, -70, WW + SC_OX * 2, 70); x.strokeStyle = 'rgba(200,230,255,.3)'; for (let i = 0; i < 20; i++) { const wy = -70 + rr(0, 60); x.beginPath(); x.moveTo(rr(-SC_OX, WW), wy); x.lineTo(rr(-SC_OX, WW + SC_OX), wy + 2); x.stroke(); }
      for (let i = 0; i < 3; i++) { const mx = 80 + i * 260; x.fillStyle = '#2a1e16'; x.beginPath(); x.moveTo(mx - 80, -60); x.lineTo(mx + 80, -60); x.lineTo(mx + 60, -30); x.lineTo(mx - 60, -30); x.fill(); x.fillRect(mx - 3, top + 10, 6, 140); x.fillStyle = 'rgba(220,210,190,.6)'; x.beginPath(); x.moveTo(mx + 4, top + 20); x.quadraticCurveTo(mx + 60, top + 60, mx + 4, -70); x.fill(); } break; }
    case 'frost': { sky('#8ea8c8', '#dfe8f2');
      for (let l = 0; l < 2; l++) { x.fillStyle = l ? '#b8c8dc' : '#9fb4cc'; x.beginPath(); x.moveTo(-SC_OX, 0); let px = -SC_OX; while (px < WW + SC_OX) { const w = rr(100, 200); x.lineTo(px + w / 2, -120 + l * 40 - rr(0, 40)); x.lineTo(px + w, -30); px += w; } x.lineTo(WW + SC_OX, 0); x.fill(); }
      for (let i = 0; i < 6; i++) { const bx = rr(0, WW); x.strokeStyle = '#3a3a3a'; x.lineWidth = 3; x.beginPath(); x.moveTo(bx, 0); x.lineTo(bx + rr(-10, 10), -70); x.stroke(); x.fillStyle = pk(['#8a2a2a', '#2b3f73', '#3a5a3a']); x.beginPath(); x.moveTo(bx, -70); x.lineTo(bx + 30, -62); x.lineTo(bx + 22, -48); x.lineTo(bx, -50); x.fill(); } break; }
    case 'throne': { sky('#08040e', '#2a1040'); moon(WW / 2, top + 60, 40, '#e8d8ff'); x.strokeStyle = '#08040e'; x.lineWidth = 3; x.beginPath(); x.moveTo(WW / 2 - 30, top + 30); x.lineTo(WW / 2 + 5, top + 62); x.lineTo(WW / 2 - 10, top + 96); x.stroke();
      x.fillStyle = '#1a1024'; x.beginPath(); x.moveTo(WW / 2 - 110, 0); x.lineTo(WW / 2 - 90, -150); x.lineTo(WW / 2 - 60, -110); x.lineTo(WW / 2 - 30, -175); x.lineTo(WW / 2, -120); x.lineTo(WW / 2 + 35, -170); x.lineTo(WW / 2 + 60, -105); x.lineTo(WW / 2 + 90, -150); x.lineTo(WW / 2 + 110, 0); x.fill();
      x.fillStyle = 'rgba(160,123,255,.5)'; x.shadowColor = '#a07bff'; x.shadowBlur = 20; x.fillRect(WW / 2 - 40, -70, 80, 50); x.shadowBlur = 0;
      for (let i = 0; i < 12; i++) { x.fillStyle = '#2a1a38'; x.save(); x.translate(rr(-SC_OX, WW + SC_OX), rr(top + 40, -20)); x.rotate(rr(0, 6)); x.fillRect(-10, -6, 20, 12); x.restore(); } break; }
    case 'archive': { sky('#06101a', '#102a3a');
      for (let bx = -SC_OX; bx < WW + SC_OX; bx += 120) { x.fillStyle = '#1e2a30'; x.fillRect(bx, top + 10, 112, wallH - 14); for (let sy = top + 24; sy < -8; sy += 26) { x.fillStyle = '#2a3a40'; x.fillRect(bx, sy + 18, 112, 4); for (let k = bx + 4; k < bx + 108;) { const w = rr(4, 9), h = rr(12, 18); x.fillStyle = pk(['#2a4a5a', '#3a3a5a', '#4a5a4a', '#5a4a3a']); x.fillRect(k, sy + 18 - h, w, h); k += w + 1; } } }
      x.fillStyle = 'rgba(80,180,190,.35)'; x.fillRect(-SC_OX, -60, WW + SC_OX * 2, 60); x.strokeStyle = 'rgba(200,255,250,.4)'; x.beginPath(); for (let px = -SC_OX; px < WW + SC_OX; px += 16) x.lineTo(px, -60 + Math.sin(px * 0.08) * 3); x.stroke(); break; }
    case 'sky': { sky('#0a1430', '#3a4a7a'); moon(WW * 0.75, top + 50, 24, '#fff6e0');
      for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(255,255,255,.08)'; x.beginPath(); x.ellipse(rr(0, WW), rr(top + 30, -60), rr(60, 120), rr(10, 22), 0, 0, 7); x.fill(); }
      x.fillStyle = '#2a2a38'; x.beginPath(); x.moveTo(-SC_OX, 0); x.lineTo(-SC_OX, -40); for (let px = -SC_OX; px <= WW + SC_OX; px += 40) x.lineTo(px, -40 - (px / 40 % 2 ? 10 : 0)); x.lineTo(WW + SC_OX, 0); x.fill(); break; }
  }
  // wall base edge
  x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(-SC_OX, -4, WW + SC_OX * 2, 14);
  x.fillStyle = shade(T.st[0], 0.15); x.fillRect(-SC_OX, -6, WW + SC_OX * 2, 3);
}
// ---------- tall objects (drawn depth-sorted) ----------
function drawObstacle(x, o, T, t) {
  const kind = T.ob, r = o.r;
  if (o.station) return drawStation(x, o, t);
  switch (kind) {
    case 'pillar': case 'shrinepost': case 'column': {
      const h = r * (kind === 'column' ? 3.4 : 2.6), c0 = kind === 'column' ? '#e9e7e1' : shade(T.st[0], 0.35);
      const g = x.createLinearGradient(o.x - r, 0, o.x + r, 0); g.addColorStop(0, shade(c0, -0.45)); g.addColorStop(0.45, shade(c0, 0.15)); g.addColorStop(1, shade(c0, -0.6)); x.fillStyle = g;
      x.fillRect(o.x - r, o.y - h, r * 2, h); x.beginPath(); x.ellipse(o.x, o.y, r, r * 0.45, 0, 0, Math.PI); x.fill();
      x.fillStyle = shade(c0, 0.25); x.beginPath(); x.ellipse(o.x, o.y - h, r, r * 0.45, 0, 0, 7); x.fill();
      x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 1; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(o.x - r + i * r / 2, o.y - h + 4); x.lineTo(o.x - r + i * r / 2, o.y - 2); x.stroke(); }
      if (kind === 'shrinepost') { x.fillStyle = '#c43030'; x.fillRect(o.x - r - 3, o.y - h - 6, r * 2 + 6, 6); const ly = o.y - h * 0.55; x.fillStyle = '#ffb36b'; x.shadowColor = '#ffb36b'; x.shadowBlur = 12 + Math.sin(t * 6 + o.x) * 3; x.beginPath(); x.ellipse(o.x, ly, r * 0.45, r * 0.6, 0, 0, 7); x.fill(); x.shadowBlur = 0; }
      if (T.lights.length && kind !== 'shrinepost' && o.x % 3 < 1) { x.fillStyle = hexA(T.lights[0], 0.9); x.shadowColor = T.lights[0]; x.shadowBlur = 14; x.beginPath(); x.arc(o.x, o.y - h - 8, 4, 0, 7); x.fill(); x.shadowBlur = 0; }
      break; }
    case 'crystal': {
      const col = T.lights[o.x % 2 < 1 ? 0 : T.lights.length - 1] || '#7ff0ff';
      for (let i = 0; i < 4; i++) { const ox = o.x + (i - 1.5) * r * 0.5, h = r * (1.4 + ((i * 7 + o.y) % 5) / 3), w = r * 0.45; const g = x.createLinearGradient(ox - w, 0, ox + w, 0); g.addColorStop(0, hexA(col, 0.35)); g.addColorStop(0.5, hexA('#ffffff', 0.85)); g.addColorStop(1, hexA(col, 0.5)); x.fillStyle = g; x.shadowColor = col; x.shadowBlur = 12; x.beginPath(); x.moveTo(ox - w, o.y); x.lineTo(ox - w * 0.2, o.y - h); x.lineTo(ox + w * 0.4, o.y - h * 0.85); x.lineTo(ox + w, o.y); x.closePath(); x.fill(); }
      x.shadowBlur = 0; break; }
    case 'tree': {
      const g = x.createLinearGradient(o.x - r * 0.6, 0, o.x + r * 0.6, 0); g.addColorStop(0, '#1a120c'); g.addColorStop(0.5, '#4a3424'); g.addColorStop(1, '#120c08'); x.fillStyle = g;
      x.beginPath(); x.moveTo(o.x - r * 0.9, o.y); x.quadraticCurveTo(o.x - r * 0.5, o.y - r, o.x - r * 0.55, o.y - r * 3); x.lineTo(o.x + r * 0.55, o.y - r * 3); x.quadraticCurveTo(o.x + r * 0.5, o.y - r, o.x + r * 0.9, o.y); x.fill();
      o.canopy = true; break; }
    case 'bone': {
      x.strokeStyle = '#efe9da'; x.lineWidth = r * 0.35; x.lineCap = 'round';
      x.beginPath(); x.moveTo(o.x - r, o.y); x.quadraticCurveTo(o.x - r * 0.3, o.y - r * 3, o.x + r * 0.9, o.y - r * 2.6); x.stroke();
      x.strokeStyle = '#d8d0bc'; x.lineWidth = r * 0.22; x.beginPath(); x.moveTo(o.x + r * 0.2, o.y); x.quadraticCurveTo(o.x + r * 0.5, o.y - r * 1.6, o.x + r * 1.3, o.y - r * 1.8); x.stroke(); x.lineCap = 'butt';
      x.fillStyle = '#efe9da'; x.beginPath(); x.ellipse(o.x - r * 0.4, o.y - 4, r * 0.8, r * 0.55, 0, 0, 7); x.fill(); x.fillStyle = '#1a1a1a'; x.beginPath(); x.arc(o.x - r * 0.6, o.y - 6, r * 0.14, 0, 7); x.arc(o.x - r * 0.2, o.y - 6, r * 0.14, 0, 7); x.fill();
      break; }
    case 'bamboo': { for (let i = 0; i < 5; i++) { const bx = o.x + (i - 2) * r * 0.42, h = r * (2.8 + (i % 3) * 0.6), col = shade('#5a8a4a', (i % 2) * 0.12 - 0.05); x.fillStyle = col; x.fillRect(bx - 3, o.y - h, 6, h); x.fillStyle = shade(col, -0.3); for (let y = o.y - h + 12; y < o.y; y += 16) x.fillRect(bx - 4, y, 8, 2.5); x.fillStyle = '#6aa04a'; x.beginPath(); x.ellipse(bx + 8, o.y - h + 6, 9, 3, -0.5, 0, 7); x.ellipse(bx - 8, o.y - h + 14, 9, 3, 0.5, 0, 7); x.fill(); } break; }
    case 'mast': { x.fillStyle = '#4a3424'; x.fillRect(o.x - 5, o.y - r * 3, 10, r * 3); x.strokeStyle = '#c8b08a'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(o.x, o.y - r * 3); x.lineTo(o.x - r * 1.2, o.y); x.moveTo(o.x, o.y - r * 3); x.lineTo(o.x + r * 1.2, o.y); x.stroke(); x.fillStyle = '#6a5a4a'; for (let k = 0; k < 3; k++) { x.beginPath(); x.ellipse(o.x + (k - 1) * 14, o.y - 4, 8, 5, 0, 0, 7); x.fill(); } break; }
    case 'ruin': {
      const h = r * 1.6, c0 = shade(T.st[0], 0.3);
      x.fillStyle = shade(c0, -0.35); x.beginPath(); x.moveTo(o.x - r, o.y); x.lineTo(o.x - r, o.y - h); x.lineTo(o.x - r * 0.3, o.y - h - r * 0.4); x.lineTo(o.x + r * 0.2, o.y - h + 4); x.lineTo(o.x + r, o.y - h * 0.7); x.lineTo(o.x + r, o.y); x.fill();
      x.fillStyle = shade(c0, 0.1); x.fillRect(o.x - r, o.y - h * 0.4, r * 2, 6);
      x.fillStyle = hexA(pick(T.lights.length ? T.lights : ['#fff']), 0.8); x.fillRect(o.x - r * 0.6, o.y - h * 0.75, r * 0.4, r * 0.25);
      x.strokeStyle = '#1a1a1a'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(o.x + r * 0.4, o.y - h * 0.6); x.lineTo(o.x + r * 0.7, o.y + 2); x.stroke(); break; }
  }
}
function drawCanopies(x, E, t) {
  if (E.scene.T.ob !== 'tree') return;
  for (const o of E.obst) { const under = dist(E.p, { x: o.x, y: o.y - o.r * 3 }) < o.r * 3; x.globalAlpha = under ? 0.45 : 0.92;
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3, cx = o.x + Math.cos(a) * o.r * 1.4, cy = o.y - o.r * 3.3 + Math.sin(a) * o.r * 0.8; x.fillStyle = i % 2 ? '#1f3a1c' : '#2a4a24'; x.beginPath(); x.arc(cx, cy, o.r * 1.4, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(154,255,107,.5)'; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(o.x + Math.cos(t + i * 1.6) * o.r * 1.6, o.y - o.r * 3.3 + Math.sin(t * 1.3 + i) * o.r, 1.8, 0, 7); x.fill(); }
    x.globalAlpha = 1; }
}
function drawProp25(x, q, A, glow) {
  const r = q.r;
  if (glow) { x.strokeStyle = hexA(P.relic.col, 0.8); x.lineWidth = 1.5; x.setLineDash([3, 3]); x.beginPath(); x.ellipse(q.x, q.y, r + 5, (r + 5) * 0.55, 0, 0, 7); x.stroke(); x.setLineDash([]); }
  x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(q.x + 3, q.y + 3, r * 1.1, r * 0.5, 0, 0, 7); x.fill();
  if (q.kind === 'crate' || q.kind === 'shard') { const h = r * 1.4; x.fillStyle = '#6a4e28'; x.fillRect(q.x - r, q.y - h + r * 0.5, r * 2, h); x.fillStyle = '#9a7442'; x.fillRect(q.x - r, q.y - h - r * 0.3, r * 2, r * 0.8); x.strokeStyle = '#3a2810'; x.lineWidth = 1.2; x.strokeRect(q.x - r, q.y - h + r * 0.5, r * 2, h); x.beginPath(); x.moveTo(q.x - r, q.y - h + r * 0.5); x.lineTo(q.x + r, q.y + r * 0.5); x.stroke(); }
  else if (q.kind === 'barrel') { const h = r * 1.8; const g = x.createLinearGradient(q.x - r, 0, q.x + r, 0); g.addColorStop(0, '#3a2418'); g.addColorStop(0.5, '#7a4e32'); g.addColorStop(1, '#2a1a10'); x.fillStyle = g; x.fillRect(q.x - r, q.y - h, r * 2, h); x.fillStyle = '#8a5a3a'; x.beginPath(); x.ellipse(q.x, q.y - h, r, r * 0.45, 0, 0, 7); x.fill(); x.fillStyle = '#2a2a2a'; x.fillRect(q.x - r, q.y - h * 0.75, r * 2, 2); x.fillRect(q.x - r, q.y - h * 0.3, r * 2, 2); }
  else if (q.kind === 'lamp') { x.fillStyle = '#2a2a33'; x.fillRect(q.x - 2, q.y - 50, 4, 50); x.fillRect(q.x - 2, q.y - 50, 12, 3); x.fillStyle = '#ffe27a'; x.shadowColor = '#ffe27a'; x.shadowBlur = 16; x.beginPath(); x.arc(q.x + 10, q.y - 45, 4, 0, 7); x.fill(); x.shadowBlur = 0; }
  else if (q.kind === 'car') { x.fillStyle = '#2f3a46'; x.fillRect(q.x - r * 1.25, q.y - r * 0.9, r * 2.5, r * 1.1); x.fillStyle = '#4a5a6a'; x.beginPath(); x.moveTo(q.x - r * 0.8, q.y - r * 0.9); x.lineTo(q.x - r * 0.5, q.y - r * 1.6); x.lineTo(q.x + r * 0.6, q.y - r * 1.6); x.lineTo(q.x + r * 0.9, q.y - r * 0.9); x.fill(); x.fillStyle = '#9fb7d6'; x.fillRect(q.x - r * 0.45, q.y - r * 1.5, r * 0.45, r * 0.5); x.fillRect(q.x + r * 0.05, q.y - r * 1.5, r * 0.45, r * 0.5); x.fillStyle = '#111'; x.beginPath(); x.arc(q.x - r * 0.8, q.y + 0.2 * r, r * 0.3, 0, 7); x.arc(q.x + r * 0.8, q.y + 0.2 * r, r * 0.3, 0, 7); x.fill(); x.fillStyle = '#ffe27a'; x.fillRect(q.x + r * 1.15, q.y - r * 0.7, 3, 4); }
  else { x.fillStyle = shade(A.obst2, -0.2); x.beginPath(); x.ellipse(q.x, q.y - r * 0.4, r, r * 0.8, 0, 0, 7); x.fill(); x.fillStyle = A.obst2; x.beginPath(); x.ellipse(q.x - r * 0.2, q.y - r * 0.7, r * 0.6, r * 0.4, 0, 0, 7); x.fill(); }
}
// ---------- ambient particles & foreground ----------
function makeAmbient(T) {
  const n = { snow: 90, bubble: 40, leaf: 40, rain: 110, sand: 70, ember: 50, spore: 45, mote: 55, dust: 40, ash: 45, paper: 18, void: 50, petal: 35 }[T.amb] || 30;
  const arr = []; for (let i = 0; i < n; i++) arr.push({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 0.9, ph: Math.random() * 6 });
  return arr;
}
function drawAmbient(x, E, vw, vh, dt) {
  const S = E.scene, T = S.T, t = E.t;
  for (const p of S.amb) {
    switch (T.amb) {
      case 'rain': p.y += dt * 1.6 * p.z; p.x -= dt * 0.25 * p.z; break;
      case 'snow': p.y += dt * 0.12 * p.z; p.x += Math.sin(t + p.ph) * dt * 0.05; break;
      case 'bubble': p.y -= dt * 0.08 * p.z; p.x += Math.sin(t * 2 + p.ph) * dt * 0.02; break;
      case 'leaf': p.y += dt * 0.07 * p.z; p.x += Math.sin(t * 0.9 + p.ph) * dt * 0.08; break;
      case 'sand': p.x += dt * 0.35 * p.z; p.y += Math.sin(t + p.ph) * dt * 0.04; break;
      case 'ember': case 'spore': case 'mote': case 'void': p.y -= dt * 0.05 * p.z; p.x += Math.sin(t * 0.8 + p.ph) * dt * 0.02; break;
      case 'petal': case 'paper': case 'ash': p.y += dt * 0.08 * p.z; p.x += Math.sin(t + p.ph) * dt * 0.06; break;
      default: p.y += dt * 0.01; p.x += Math.sin(t * 0.3 + p.ph) * dt * 0.01;
    }
    p.x = (p.x + 1) % 1; p.y = (p.y + 1) % 1;
    const px = p.x * vw, py = p.y * vh;
    x.globalAlpha = 0.35 + 0.5 * p.z;
    switch (T.amb) {
      case 'snow': x.fillStyle = '#ffffff'; x.beginPath(); x.arc(px, py, 1.8 * p.z, 0, 7); x.fill(); break;
      case 'bubble': x.strokeStyle = 'rgba(200,255,250,.7)'; x.lineWidth = 1; x.beginPath(); x.arc(px, py, 2.5 * p.z, 0, 7); x.stroke(); break;
      case 'leaf': x.fillStyle = p.ph > 3 ? '#7ab84a' : '#a8d06a'; x.beginPath(); x.ellipse(px, py, 4 * p.z, 1.5 * p.z, t * 2 + p.ph, 0, 7); x.fill(); break;
      case 'rain': x.strokeStyle = 'rgba(180,200,255,.5)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 3, py - 12 * p.z); x.stroke(); break;
      case 'sand': x.fillStyle = '#e8dfc8'; x.fillRect(px, py, 2 * p.z, 1); break;
      case 'ember': x.fillStyle = p.ph > 3 ? '#ffb36b' : '#ff6b4a'; x.shadowColor = x.fillStyle; x.shadowBlur = 6; x.beginPath(); x.arc(px, py, 1.4 * p.z, 0, 7); x.fill(); x.shadowBlur = 0; break;
      case 'spore': x.fillStyle = '#d6ff7a'; x.shadowColor = '#9aff6b'; x.shadowBlur = 8; x.beginPath(); x.arc(px, py, 1.6 * p.z, 0, 7); x.fill(); x.shadowBlur = 0; break;
      case 'mote': x.fillStyle = T.lights[0] || '#fff'; x.shadowColor = x.fillStyle; x.shadowBlur = 8; x.beginPath(); x.arc(px, py, 1.4 * p.z, 0, 7); x.fill(); x.shadowBlur = 0; break;
      case 'void': x.fillStyle = p.ph > 3 ? '#ff6fd0' : '#7ff0ff'; x.fillRect(px, py, 2 * p.z, 2 * p.z); break;
      case 'petal': x.fillStyle = '#ffc0d0'; x.beginPath(); x.ellipse(px, py, 3 * p.z, 1.6 * p.z, t + p.ph, 0, 7); x.fill(); break;
      case 'paper': x.fillStyle = '#efe8d4'; x.save(); x.translate(px, py); x.rotate(t + p.ph); x.fillRect(-4, -3, 8, 6); x.restore(); break;
      case 'ash': x.fillStyle = '#7a6a6a'; x.fillRect(px, py, 2, 2); break;
      default: x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(px, py, 1.5, 1.5);
    }
  }
  x.globalAlpha = 1;
}
function drawForeground(x, E, vw, vh) {
  const T = E.scene.T, t = E.t, cx = E.cam.x, cy = E.cam.y;
  // parallax foreground hangs at the top of the screen, moving faster than the world
  const off = -(cx * 1.3) % 180;
  if (T.fg === 'lanterns') { x.strokeStyle = 'rgba(10,6,12,.9)'; x.lineWidth = 2; for (let i = -1; i < vw / 180 + 2; i++) { const bx = off + i * 180; x.beginPath(); x.moveTo(bx, -4); x.quadraticCurveTo(bx + 90, 40, bx + 180, -4); x.stroke(); for (let k = 1; k < 4; k++) { const lx = bx + k * 45, ly = 24 * Math.sin(k / 4 * Math.PI) + Math.sin(t * 2 + k) * 2; x.fillStyle = '#ff7a4a'; x.shadowColor = '#ff9b5a'; x.shadowBlur = 14; x.beginPath(); x.ellipse(lx, ly + 8, 7, 10, 0, 0, 7); x.fill(); x.shadowBlur = 0; } } }
  if (T.fg === 'vines') { x.strokeStyle = 'rgba(14,26,12,.95)'; x.lineWidth = 6; for (let i = -1; i < vw / 120 + 2; i++) { const bx = off * 0.7 + i * 120; x.beginPath(); x.moveTo(bx, -10); x.quadraticCurveTo(bx + 20 + Math.sin(t + i) * 6, 50, bx + 4, 90 + (i % 3) * 30); x.stroke(); } }
  if (T.fg === 'chains') { x.strokeStyle = 'rgba(20,20,26,.9)'; x.lineWidth = 3; for (let i = -1; i < vw / 220 + 2; i++) { const bx = off + i * 220; x.setLineDash([5, 3]); x.beginPath(); x.moveTo(bx, -4); x.quadraticCurveTo(bx + 110, 60 + Math.sin(t + i) * 4, bx + 220, -4); x.stroke(); } x.setLineDash([]); }
  if (T.fg === 'banners' || T.fg === 'drapes') { for (let i = -1; i < vw / 160 + 2; i++) { const bx = off + i * 160; x.fillStyle = T.fg === 'drapes' ? 'rgba(122,58,154,.85)' : 'rgba(160,30,42,.85)'; x.beginPath(); x.moveTo(bx, -4); x.lineTo(bx + 34, -4); x.lineTo(bx + 34 + Math.sin(t + i) * 3, 70); x.lineTo(bx + 17, 58); x.lineTo(bx + Math.sin(t + i) * 3, 70); x.fill(); } }
  if (T.fg === 'wires' || T.fg === 'pipes') { x.strokeStyle = T.fg === 'pipes' ? 'rgba(60,52,40,.95)' : 'rgba(8,8,12,.95)'; x.lineWidth = T.fg === 'pipes' ? 10 : 2; x.beginPath(); x.moveTo(-10, 30); x.quadraticCurveTo(vw / 2, 70 + Math.sin(t) * 3, vw + 10, 24); x.stroke(); if (T.fg === 'wires') { x.beginPath(); x.moveTo(-10, 10); x.quadraticCurveTo(vw / 2, 52, vw + 10, 6); x.stroke(); } }
  // vignette
  const g = x.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.35, vw / 2, vh / 2, Math.max(vw, vh) * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); x.fillStyle = g; x.fillRect(0, 0, vw, vh);
}
function drawLightsLive(x, E) {
  if (!E.lights) return; x.globalCompositeOperation = 'lighter';
  for (const L of E.lights) { const f = 0.08 + Math.sin(E.t * 3 + L.ph) * 0.025; const g = x.createRadialGradient(L.x, L.y, 2, L.x, L.y, L.r * 0.6); g.addColorStop(0, hexA(L.col, f)); g.addColorStop(1, hexA(L.col, 0)); x.fillStyle = g; x.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2); }
  x.globalCompositeOperation = 'source-over';
}
// ---------- hub stations ----------
function drawStation(x, s, t) {
  const glow = 0.6 + Math.sin(t * 2.5 + s.x) * 0.25, near = E && E.near === s;
  x.save(); x.translate(s.x, s.y);
  const c = s.col;
  switch (s.art) {
    case 'gate': { x.fillStyle = '#4a4a5a'; x.fillRect(-46, -110, 14, 110); x.fillRect(32, -110, 14, 110); x.fillStyle = '#5a5a6e'; x.beginPath(); x.arc(0, -110, 46, Math.PI, 0); x.lineWidth = 14; x.strokeStyle = '#5a5a6e'; x.stroke();
      const g = x.createRadialGradient(0, -70, 4, 0, -70, 40); g.addColorStop(0, hexA('#ffffff', 0.9 * glow)); g.addColorStop(0.5, hexA(c, 0.7)); g.addColorStop(1, hexA(c, 0.05)); x.fillStyle = g; x.beginPath(); x.ellipse(0, -66, 32, 62, 0, 0, 7); x.fill();
      x.strokeStyle = hexA('#ffffff', 0.5); x.lineWidth = 1.5; for (let i = 0; i < 3; i++) { x.beginPath(); x.ellipse(0, -66, 10 + i * 8 + Math.sin(t * 3 + i) * 2, 22 + i * 14, t * 0.5 + i, 0, 5); x.stroke(); } break; }
    case 'rift': { x.rotate(-0.2); const g = x.createLinearGradient(-10, -90, 10, 0); g.addColorStop(0, '#ff6fd0'); g.addColorStop(1, '#7ff0ff'); x.fillStyle = g; x.shadowColor = '#ff6fd0'; x.shadowBlur = 24 * glow; x.beginPath(); x.moveTo(0, -100); x.lineTo(10, -60); x.lineTo(4, -55); x.lineTo(14, -10); x.lineTo(-2, -48); x.lineTo(-8, -44); x.closePath(); x.fill(); x.shadowBlur = 0; break; }
    case 'dummy': for (const [dx, dy] of [[-22, 0], [22, 6]]) { x.fillStyle = '#6a4a2a'; x.fillRect(dx - 3, dy - 40, 6, 40); x.fillStyle = '#c8a26a'; x.beginPath(); x.ellipse(dx, dy - 40, 11, 14, 0, 0, 7); x.fill(); x.fillStyle = '#8a6a3a'; x.fillRect(dx - 16, dy - 30, 32, 5); x.strokeStyle = '#c43030'; x.lineWidth = 1.5; x.beginPath(); x.arc(dx, dy - 40, 5, 0, 7); x.stroke(); } break;
    case 'shrine': { x.fillStyle = '#3a3a4a'; x.fillRect(-26, -60, 52, 60); x.fillStyle = '#4a4a5e'; x.fillRect(-32, -66, 64, 8); x.fillStyle = hexA(c, glow); x.shadowColor = c; x.shadowBlur = 16; x.font = '700 22px "Chakra Petch", sans-serif'; x.textAlign = 'center'; x.fillText('✦', 0, -24); x.shadowBlur = 0; break; }
    case 'altar': { x.fillStyle = '#2a2a38'; x.beginPath(); x.ellipse(0, 0, 44, 18, 0, 0, 7); x.fill(); x.fillStyle = '#3a3a4c'; x.beginPath(); x.ellipse(0, -8, 38, 15, 0, 0, 7); x.fill(); x.strokeStyle = hexA(c, glow); x.lineWidth = 2; x.beginPath(); x.ellipse(0, -8, 30, 11, 0, 0, 7); x.stroke();
      x.fillStyle = hexA(c, 0.8); x.shadowColor = c; x.shadowBlur = 20; x.beginPath(); x.arc(0, -40 + Math.sin(t * 2) * 4, 9, 0, 7); x.fill(); x.shadowBlur = 0; break; }
    case 'rack': { x.fillStyle = '#4a3424'; x.fillRect(-36, -50, 6, 50); x.fillRect(30, -50, 6, 50); x.fillRect(-36, -52, 72, 6); x.strokeStyle = '#cfd6e0'; x.lineWidth = 2.5; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-24 + i * 16, -46); x.lineTo(-20 + i * 16, -6); x.stroke(); } break; }
    case 'mirror': { x.fillStyle = '#2a2a38'; x.beginPath(); x.ellipse(0, 0, 36, 14, 0, 0, 7); x.fill(); const g = x.createLinearGradient(0, -14, 0, 14); g.addColorStop(0, '#9fd8ff'); g.addColorStop(1, '#2b3f73'); x.fillStyle = g; x.beginPath(); x.ellipse(0, -2, 30, 11, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.ellipse(-8 + Math.sin(t) * 4, -5, 9, 2, 0, 0, 7); x.fill(); break; }
    case 'obelisk': { x.fillStyle = '#2f2f40'; x.beginPath(); x.moveTo(-14, 0); x.lineTo(-10, -90); x.lineTo(0, -102); x.lineTo(10, -90); x.lineTo(14, 0); x.fill(); x.fillStyle = hexA('#ffc24a', glow); for (let i = 0; i < 5; i++) x.fillRect(-4, -84 + i * 14, 8, 2); break; }
    case 'lectern': { x.fillStyle = '#4a3424'; x.fillRect(-4, -36, 8, 36); x.fillStyle = '#6a4a2a'; x.beginPath(); x.moveTo(-22, -40); x.lineTo(22, -46); x.lineTo(22, -38); x.lineTo(-22, -32); x.fill(); x.fillStyle = '#efe8d4'; x.fillRect(-18, -44, 16, 8); x.fillRect(2, -46, 16, 8); break; }
    case 'stall': { x.fillStyle = '#4a3424'; x.fillRect(-40, -30, 80, 30); x.fillStyle = '#6a4a2a'; x.fillRect(-44, -34, 88, 6); x.fillStyle = '#3a2418'; x.fillRect(-38, -70, 4, 40); x.fillRect(34, -70, 4, 40);
      for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#c43030' : '#f2e6c8'; x.beginPath(); x.moveTo(-46 + i * 15.3, -72); x.lineTo(-46 + (i + 1) * 15.3, -72); x.lineTo(-46 + (i + 0.5) * 15.3, -62); x.fill(); }
      x.fillStyle = '#ffd36b'; x.shadowColor = '#ffd36b'; x.shadowBlur = 8 * glow; x.beginPath(); x.arc(-20, -38, 5, 0, 7); x.arc(0, -40, 5, 0, 7); x.arc(20, -38, 5, 0, 7); x.fill(); x.shadowBlur = 0; break; }
    case 'chest': { const bob = Math.sin(t * 2) * 1.5; x.fillStyle = '#3a2418'; x.fillRect(-24, -26 + bob, 48, 26); x.fillStyle = '#5a3a22'; x.beginPath(); x.moveTo(-26, -26 + bob); x.quadraticCurveTo(0, -46 + bob, 26, -26 + bob); x.fill();
      x.fillStyle = '#ffc24a'; x.fillRect(-26, -27 + bob, 52, 3); x.fillRect(-3, -30 + bob, 6, 12); x.fillStyle = hexA('#b07bff', glow); x.shadowColor = '#b07bff'; x.shadowBlur = 18; x.fillRect(-20, -27 + bob, 40, 2); x.shadowBlur = 0; break; }
    case 'mentor': { x.restore(); drawMentor(x, s, t); x.save(); x.translate(s.x, s.y); break; }
  }
  x.restore();
  // label
  x.font = `700 ${near ? 13 : 11}px "Chakra Petch", sans-serif`; x.textAlign = 'center';
  const ly = s.y - (s.h || 70) - 10; const w = x.measureText(s.label).width + 14;
  x.fillStyle = near ? 'rgba(255,59,92,.92)' : 'rgba(10,9,16,.78)'; x.fillRect(s.x - w / 2, ly - 13, w, 18);
  x.fillStyle = '#fff'; x.fillText(s.label, s.x, ly);
}
function drawMentor(x, s, t) {
  const ch = { look: { gender: 'Male', hair: 'Swept back', hairCol: '#e8e4d8', eyeCol: '#4b3a2a', skin: '#d79f7a', face: 'Stern', outfit: 'Long coat', outfitCol: shade(RACES[P.race].col, -0.5), acc: 'None', build: 'Average' }, race: 'none', blade: P.blade, mask: P.mask, light: P.light, relic: P.relic };
  drawHero(x, s.x, s.y, 1.15, { ch, face: Math.atan2(E.p.y - s.y, E.p.x - s.x), t, human: true });
}
