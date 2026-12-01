// ================= RACE HOMES =================
// Each race has its own hub with its own decorations and townsfolk.
Object.assign(THEME, {
  hub_blade: { tile: 'flag', st: ['#4a4038', '#443a33', '#50453c', '#3e352f'], gap: '#221c18', back: 'court', ob: 'pillar', lights: ['#ffb36b', '#ff9ab0'], amb: 'petal', fg: 'lanterns', tint: 'rgba(40,10,30,.12)' },
  hub_mask: { tile: 'sand', st: ['#cfc6ad', '#c7bfa9', '#d8d0bb'], back: 'dunes', ob: 'bone', lights: ['#ff5470', '#7ff0ff'], amb: 'sand', fg: null, tint: 'rgba(20,10,50,.25)' },
  hub_light: { tile: 'marble', st: ['#e3e9f2', '#d8e0eb', '#ecf1f8'], vein: '#b8c6da', back: 'battlement', ob: 'crystal', lights: ['#7ff0ff', '#bcd6ff'], amb: 'mote', fg: 'banners', tint: 'rgba(20,40,90,.1)' },
  hub_relic: { tile: 'concrete', st: ['#4a4e56', '#454950', '#50545c'], back: 'rooftop', ob: 'ruin', lights: ['#ffc24a', '#ff6fd0', '#7ff0ff'], amb: 'dust', fg: 'wires', tint: 'rgba(50,20,50,.15)' },
});
['hub_blade', 'hub_mask', 'hub_light', 'hub_relic'].forEach(k => (AREAS[k] = { n: 'Home', race: null, hazard: 'seal', motes: 0.4, props: 0, style: 'spirit', obst: '#3a3a4a', obst2: '#5a5a6e', en: {} }));
const HUB_NAMES = { blade: 'The Spirit Court', mask: 'The Bone Hollow', light: 'The Crystal Citadel', relic: 'The Rooftop Den' };
const FOLK_LINES = {
  blade: ['The lanterns are lit early tonight.', 'The training hall floor needs sweeping again.', 'My blade spirit sulks when I skip practice.', 'Mind the koi. They bite.', 'Someone\'s blade spirit sang all night.'],
  mask: ['*sniffs at you*', 'You smell like something bigger ate you.', 'The moon is hungry tonight.', 'Eat well. Evolve.', '*a low rattling purr*'],
  light: ['Keep your stance square.', 'The particles are thick today.', 'Archmaster Selene never misses.', 'Polish your bow, recruit.', 'Light remembers everything.'],
  relic: ['Nice watch. Is it, you know... awake?', 'Pizza later?', 'The neon is flickering again.', 'Tess fixed my phone. Now it talks back.', 'Rooftops are the only quiet place in this city.'],
};
function hubDecor(race) {
  const D = [];
  const add = (kind, x, y, r = 0, o = {}) => D.push(Object.assign({ kind, x, y, r, decor: true }, o));
  if (race === 'blade') {
    add('torii', 380, 150, 0); add('torii', 380, 1040, 0);
    [[90, 200], [670, 200], [90, 620], [670, 640], [140, 1000], [620, 1000]].forEach(([x, y]) => add('sakura', x, y, 20));
    [[250, 330], [510, 330], [250, 620], [510, 620], [300, 800], [460, 800]].forEach(([x, y]) => add('stonelantern', x, y, 10));
    add('koi', 600, 420, 0, { floor: true, w: 110, h: 56 }); add('koi', 150, 880, 0, { floor: true, w: 90, h: 48 });
    [[60, 460], [700, 460]].forEach(([x, y]) => add('banner', x, y, 8, { col: '#a01e2a' }));
  } else if (race === 'mask') {
    [[100, 200], [660, 220], [90, 640], [680, 640], [140, 1010], [620, 1010]].forEach(([x, y]) => add('ribarch', x, y, 16));
    [[250, 330], [510, 330], [300, 800], [460, 800], [250, 620], [510, 620]].forEach(([x, y]) => add('skulltorch', x, y, 9));
    add('bonepile', 600, 420, 18); add('bonepile', 160, 880, 18); add('moonpool', 380, 380, 0, { floor: true, w: 80, h: 30 });
  } else if (race === 'light') {
    [[100, 200], [660, 200], [90, 640], [680, 640], [140, 1010], [620, 1010]].forEach(([x, y]) => add('spire', x, y, 14));
    [[250, 330], [510, 330], [300, 800], [460, 800], [250, 620], [510, 620]].forEach(([x, y]) => add('crystallamp', x, y, 9));
    add('fountain', 600, 420, 30); add('fountain', 160, 880, 26);
    [[60, 460], [700, 460]].forEach(([x, y]) => add('banner', x, y, 8, { col: '#3a6aff' }));
  } else {
    [[100, 200], [660, 220], [100, 1000], [640, 1010]].forEach(([x, y]) => add('watertank', x, y, 24));
    [[250, 330], [510, 330], [300, 800], [460, 800]].forEach(([x, y]) => add('firebarrel', x, y, 11));
    [[90, 640], [680, 640]].forEach(([x, y]) => add('neon', x, y, 10));
    add('couch', 600, 420, 22); add('plants', 160, 880, 16); add('plants', 250, 620, 12); add('plants', 510, 620, 12);
  }
  return D;
}
function drawDecor(x, d, t) {
  const fl = Math.sin(t * 6 + d.x) * 0.15 + 0.85;
  x.save(); x.translate(d.x, d.y);
  switch (d.kind) {
    case 'torii': x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(-70, -2, 140, 8); x.fillStyle = '#b2242e'; x.fillRect(-62, -110, 12, 110); x.fillRect(50, -110, 12, 110); x.fillStyle = '#1a1a1a'; x.fillRect(-84, -126, 168, 12); x.fillStyle = '#b2242e'; x.fillRect(-76, -114, 152, 8); x.fillRect(-70, -96, 140, 7); x.fillStyle = '#1a1a1a'; x.fillRect(-62, -4, 12, 6); x.fillRect(50, -4, 12, 6); break;
    case 'sakura': x.fillStyle = '#3a2418'; x.beginPath(); x.moveTo(-6, 0); x.quadraticCurveTo(-4, -30, -10, -60); x.lineTo(4, -60); x.quadraticCurveTo(2, -30, 6, 0); x.fill(); break;
    case 'stonelantern': x.fillStyle = '#7a776e'; x.fillRect(-4, -26, 8, 26); x.fillRect(-12, -30, 24, 6); x.fillStyle = '#8a877e'; x.fillRect(-9, -46, 18, 16); x.fillStyle = `rgba(255,190,110,${fl})`; x.shadowColor = '#ffb36b'; x.shadowBlur = 14; x.fillRect(-5, -42, 10, 8); x.shadowBlur = 0; x.fillStyle = '#6a675e'; x.beginPath(); x.moveTo(-16, -46); x.lineTo(0, -58); x.lineTo(16, -46); x.fill(); break;
    case 'koi': { x.fillStyle = '#1a3a44'; x.beginPath(); x.ellipse(0, 0, d.w, d.h, 0, 0, 7); x.fill(); x.strokeStyle = '#8a877e'; x.lineWidth = 5; x.stroke(); x.fillStyle = 'rgba(120,220,230,.25)'; x.beginPath(); x.ellipse(0, 0, d.w - 6, d.h - 6, 0, 0, 7); x.fill();
      for (let i = 0; i < 3; i++) { const a = t * 0.6 + i * 2.1; x.save(); x.translate(Math.cos(a) * d.w * 0.55, Math.sin(a) * d.h * 0.5); x.rotate(a + Math.PI / 2); x.fillStyle = i === 1 ? '#f2f2f2' : '#ff7a2e'; x.beginPath(); x.ellipse(0, 0, 3.5, 8, 0, 0, 7); x.fill(); x.fillStyle = '#c43030'; x.beginPath(); x.ellipse(0, -2, 2, 3, 0, 0, 7); x.fill(); x.restore(); }
      x.fillStyle = '#2f6a3a'; x.beginPath(); x.arc(-d.w * 0.4, d.h * 0.2, 8, 0, 6); x.arc(d.w * 0.3, -d.h * 0.3, 7, 0.5, 6.5); x.fill(); break; }
    case 'banner': x.fillStyle = '#3a2a1e'; x.fillRect(-2, -90, 4, 90); x.fillStyle = d.col; x.beginPath(); x.moveTo(2, -86); x.lineTo(30, -86); x.lineTo(30 + Math.sin(t * 2) * 3, -30); x.lineTo(16, -38); x.lineTo(2, -30); x.fill(); x.fillStyle = '#ffd36b'; x.beginPath(); x.arc(16, -66, 6, 0, 7); x.fill(); break;
    case 'ribarch': x.strokeStyle = '#efe9da'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(-26, 0); x.quadraticCurveTo(-30, -70, 10, -90); x.stroke(); x.beginPath(); x.moveTo(26, 0); x.quadraticCurveTo(28, -60, -4, -84); x.stroke(); x.lineCap = 'butt'; break;
    case 'skulltorch': x.fillStyle = '#5a4a3a'; x.fillRect(-3, -40, 6, 40); x.fillStyle = '#efe9da'; x.beginPath(); x.ellipse(0, -44, 9, 8, 0, 0, 7); x.fill(); x.fillStyle = '#111'; x.fillRect(-5, -46, 3, 3); x.fillRect(2, -46, 3, 3); x.fillStyle = `rgba(127,240,255,${fl})`; x.shadowColor = '#7ff0ff'; x.shadowBlur = 16; x.beginPath(); x.moveTo(-6, -52); x.quadraticCurveTo(0, -72 - Math.sin(t * 9) * 4, 6, -52); x.fill(); x.shadowBlur = 0; break;
    case 'bonepile': x.strokeStyle = '#efe9da'; x.lineWidth = 4; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = i * 1.1; x.beginPath(); x.moveTo(Math.cos(a) * 16, -6 + Math.sin(a) * 6); x.lineTo(Math.cos(a + 2) * 16, -10 + Math.sin(a + 2) * 6); x.stroke(); } x.lineCap = 'butt'; x.fillStyle = '#efe9da'; x.beginPath(); x.ellipse(0, -18, 10, 9, 0, 0, 7); x.fill(); x.fillStyle = '#111'; x.fillRect(-6, -20, 4, 4); x.fillRect(2, -20, 4, 4); break;
    case 'moonpool': x.fillStyle = '#0a0a18'; x.beginPath(); x.ellipse(0, 0, d.w, d.h, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(240,240,255,.8)'; x.beginPath(); x.ellipse(Math.sin(t * 0.5) * 6, 0, 14, 6, 0, 0, 7); x.fill(); break;
    case 'spire': { const g = x.createLinearGradient(-12, 0, 12, 0); g.addColorStop(0, '#9fb7d6'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#7a9ac0'); x.fillStyle = g; x.beginPath(); x.moveTo(-12, 0); x.lineTo(-6, -90); x.lineTo(0, -110); x.lineTo(6, -90); x.lineTo(12, 0); x.fill(); x.fillStyle = '#7ff0ff'; x.shadowColor = '#7ff0ff'; x.shadowBlur = 14 * fl; x.beginPath(); x.arc(0, -96, 4, 0, 7); x.fill(); x.shadowBlur = 0; break; }
    case 'crystallamp': x.fillStyle = '#5a7aa8'; x.fillRect(-2, -40, 4, 40); x.fillStyle = `rgba(127,240,255,${fl})`; x.shadowColor = '#7ff0ff'; x.shadowBlur = 16; x.beginPath(); x.moveTo(0, -60); x.lineTo(7, -46); x.lineTo(0, -36); x.lineTo(-7, -46); x.fill(); x.shadowBlur = 0; break;
    case 'fountain': x.fillStyle = '#b8c6da'; x.beginPath(); x.ellipse(0, 0, 30, 14, 0, 0, 7); x.fill(); x.fillStyle = '#5aa8d8'; x.beginPath(); x.ellipse(0, -2, 25, 10, 0, 0, 7); x.fill(); x.fillStyle = '#dfe6f0'; x.fillRect(-4, -34, 8, 32); x.fillStyle = 'rgba(200,240,255,.7)'; for (let i = 0; i < 6; i++) { const a = i * 1.05 + t * 2; x.beginPath(); x.arc(Math.cos(a) * 12, -30 + ((t * 40 + i * 10) % 28), 1.6, 0, 7); x.fill(); } break;
    case 'watertank': x.fillStyle = '#4a4040'; x.fillRect(-20, -30, 4, 30); x.fillRect(16, -30, 4, 30); x.fillStyle = '#6a5a4a'; x.fillRect(-24, -76, 48, 46); x.fillStyle = '#5a4a3a'; for (let i = 0; i < 4; i++) x.fillRect(-24, -70 + i * 11, 48, 2); x.fillStyle = '#3a3030'; x.beginPath(); x.moveTo(-26, -76); x.lineTo(0, -92); x.lineTo(26, -76); x.fill(); break;
    case 'firebarrel': x.fillStyle = '#5a4a3a'; x.fillRect(-10, -24, 20, 24); x.fillStyle = '#3a2a1e'; x.fillRect(-10, -18, 20, 2); x.fillStyle = `rgba(255,140,60,${fl})`; x.shadowColor = '#ff9b5a'; x.shadowBlur = 18; x.beginPath(); x.moveTo(-8, -24); x.quadraticCurveTo(0, -46 - Math.sin(t * 10) * 5, 8, -24); x.fill(); x.shadowBlur = 0; break;
    case 'neon': { x.fillStyle = '#2a2a33'; x.fillRect(-2, -80, 4, 80); const col = Math.floor(t * 2 + d.x) % 4 ? '#ff6fd0' : '#7ff0ff'; x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 16; x.lineWidth = 3; x.strokeRect(-26, -110, 52, 30); x.shadowBlur = 0; x.fillStyle = col; x.font = '700 11px "Grenze"'; x.textAlign = 'center'; x.fillText('DEN', 0, -90); break; }
    case 'couch': x.fillStyle = '#7a2a3a'; x.fillRect(-30, -22, 60, 22); x.fillStyle = '#5a1f2a'; x.fillRect(-30, -34, 60, 12); x.fillRect(-34, -30, 8, 30); x.fillRect(26, -30, 8, 30); break;
    case 'plants': x.fillStyle = '#8a5a3a'; x.fillRect(-10, -16, 20, 16); x.fillStyle = '#3a7a4a'; for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(-8 + i * 4, -24 - (i % 2) * 6, 4, 10, (i - 2) * 0.3, 0, 7); x.fill(); } break;
  }
  x.restore();
}
function drawDecorCanopy(x, d, t) {
  if (d.kind !== 'sakura') return;
  const under = E && dist(E.p, { x: d.x, y: d.y - 60 }) < 50;
  x.globalAlpha = under ? 0.45 : 0.92;
  for (let i = 0; i < 6; i++) { const a = i * 1.05, cx = d.x + Math.cos(a) * 28, cy = d.y - 72 + Math.sin(a) * 16; x.fillStyle = i % 2 ? '#f6b8c8' : '#ffd0dc'; x.beginPath(); x.arc(cx, cy, 24, 0, 7); x.fill(); }
  x.globalAlpha = 1;
}
// ----- townsfolk -----
function makeFolk(race) {
  const F = [], outfits = { blade: ['Robe', 'Wrap top'], mask: ['Wrap top', 'Long coat'], light: ['Uniform', 'Long coat'], relic: ['Hoodie', 'Jacket'] }[race];
  const cols = { blade: ['#1a1a24', '#2b3f73', '#6b1f2b'], mask: ['#2a2a33', '#e8e2d0', '#3a3530'], light: ['#f2f2f2', '#2b3f73', '#dfe6f0'], relic: ['#3a3a44', '#7a2f12', '#0f4c5c'] }[race];
  for (let i = 0; i < 7; i++) {
    const look = { gender: pick(LOOK.gender), hair: pick(LOOK.hair), hairCol: pick(LOOK.hairCol), eyeCol: pick(LOOK.eyeCol), skin: pick(LOOK.skin), face: pick(['Clean', 'Freckles', 'Stern', 'Bright']), outfit: pick(outfits), outfitCol: pick(cols), acc: pick(['None', 'None', 'Headband', 'Scarf', 'Glasses', 'Hairpin']), build: pick(LOOK.build) };
    const ch = { look, race: race === 'mask' && chance(0.6) ? 'mask' : 'none', blade: P.blade, mask: Object.assign({}, P.mask, { stage: 5, mask: pick(MASKS) }), light: P.light, relic: P.relic, cos: {} };
    F.push({ ch, x: rand(150, 610), y: rand(380, 960), tx: 0, ty: 0, t: 0, face: 0, say: null, sayT: rand(3, 12), moving: false });
  }
  return F;
}
function folkStep(dt) {
  for (const f of E.folk || []) {
    f.t -= dt; f.sayT -= dt;
    if (f.t <= 0) { f.tx = clamp(f.x + rand(-160, 160), 80, WW - 80); f.ty = clamp(f.y + rand(-160, 160), 330, WH - 90); f.t = rand(2, 6); }
    const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy); f.moving = d > 4;
    if (f.moving) { f.x += dx / d * 40 * dt; f.y += dy / d * 40 * dt; f.face = Math.atan2(dy, dx); collideCircle(f, 10); }
    if (f.sayT <= 0) { f.say = pick(FOLK_LINES[P.race]); f.sayT = rand(8, 16); f.sayUntil = E.t + 3.2; }
  }
}
function drawFolk(x, f) {
  drawHero(x, f.x, f.y, 1.15, { ch: f.ch, face: f.face, t: E.t + f.x, moving: f.moving, human: true });
  if (f.say && E.t < f.sayUntil) { x.font = '600 10px "Alegreya Sans", sans-serif'; const w = x.measureText(f.say).width + 12; x.fillStyle = 'rgba(255,255,255,.92)'; x.fillRect(f.x - w / 2, f.y - 52, w, 17); x.beginPath(); x.moveTo(f.x - 4, f.y - 35); x.lineTo(f.x + 4, f.y - 35); x.lineTo(f.x, f.y - 30); x.fill(); x.fillStyle = '#14121f'; x.textAlign = 'center'; x.fillText(f.say, f.x, f.y - 40); }
}
