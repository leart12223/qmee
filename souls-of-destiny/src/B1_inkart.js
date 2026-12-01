// ================= INK ART v2: Hades-style ink, neon rim light, spirit dust, edge fog, painted slashes =================
// Purely visual. Nothing here touches damage, timing, hitboxes or AI: it only changes how things are drawn.
// Settings → "Art style" switches between Ink (this layer) and Classic (the original look), so both stay available.
const ART2 = {
  img: {}, tint: new Map(), cv: [], dust: [], fog: [], flash: 0, sw: 0, lastHit: 0,
  on() { return !(SV && SV.settings && SV.settings.art2 === false); },
  heavy() { return this.on() && !this.slow && !(SV.settings.lowfx) && !(typeof ART !== 'undefined' && ART.auto); },
  ready(n) { const i = this.img[n]; return i && i.complete && i.naturalWidth > 0; },
  // a white mask image recoloured once and cached
  tinted(n, col, mode) { const k = n + col + (mode || ''); let c = this.tint.get(k); if (c) return c; const i = this.img[n]; if (!this.ready(n)) return null;
    c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d');
    if (mode === 'multiply') { g.drawImage(i, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); }
    else { g.drawImage(i, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); }
    this.tint.set(k, c); return c; },
  layer(i, w, h) { let c = this.cv[i]; if (!c) { c = document.createElement('canvas'); this.cv[i] = c; } if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); } return c; },
};
for (const k in ART2_SRC) { const i = new Image(); i.src = ART2_SRC[k]; ART2.img[k] = i; }
const INK = 'rgba(4,2,8,.96)';
const RIM = { player: '#5ff4ff', foe: '#ff3b5c', elite: '#c06bff', boss: '#c06bff' };

// ---------- the stamp: draw a figure offscreen, add a neon rim on the lit edge, then a thick ink outline ----------
// cx,cy is the figure's feet; S is the box size in world units; fn(ctx) draws it in world coordinates.
var inkStamp = function(x, cx, cy, S, fn, rimCol, ow) {
  const q = 1.7, w = Math.ceil(S * q), h = Math.ceil(S * 1.15 * q), offX = S / 2, offY = S * 0.72;
  const a = ART2.layer(0, w, h), o = ART2.layer(1, w, h), r = ART2.layer(2, w, h), ax = a.getContext('2d'), ox = o.getContext('2d'), rx = r.getContext('2d');
  for (const g of [ax, ox, rx]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h); }
  ax.setTransform(q, 0, 0, q, (offX - cx) * q, (offY - cy) * q); fn(ax); ax.setTransform(1, 0, 0, 1, 0, 0);
  // moody shading: cool shadow from below, so colours sit in the dark
  ax.globalCompositeOperation = 'source-atop'; const sg = ax.createLinearGradient(0, 0, 0, h); sg.addColorStop(0, 'rgba(255,240,230,.10)'); sg.addColorStop(0.55, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(14,4,30,.5)'); ax.fillStyle = sg; ax.fillRect(0, 0, w, h);
  // rim: silhouette minus itself shifted away from the light gives a thin bright edge on the upper right
  const d = 1.6 * q; rx.drawImage(a, 0, 0); rx.globalCompositeOperation = 'source-in'; rx.fillStyle = rimCol; rx.fillRect(0, 0, w, h); rx.globalCompositeOperation = 'destination-out'; rx.drawImage(a, -d, d);
  ax.globalCompositeOperation = 'lighter'; ax.drawImage(r, 0, 0); ax.drawImage(r, 0, 0); ax.globalAlpha = 1; ax.globalCompositeOperation = 'source-over';
  // ink outline
  ox.drawImage(a, 0, 0); ox.globalCompositeOperation = 'source-in'; ox.fillStyle = INK; ox.fillRect(0, 0, w, h); ox.globalCompositeOperation = 'source-over';
  const dx = cx - offX, dy = cy - offY, k = 1 / q;
  // faint neon glow beyond the ink, then the ink, then the figure
  for (const [ux, uy] of [[-ow, 0], [ow, 0], [0, -ow], [0, ow], [-ow * 0.7, -ow * 0.7], [ow * 0.7, ow * 0.7], [ow * 0.7, -ow * 0.7], [-ow * 0.7, ow * 0.7]]) x.drawImage(o, 0, 0, w, h, dx + ux, dy + uy, w * k, h * k);
  x.drawImage(a, 0, 0, w, h, dx, dy, w * k, h * k);
}
// deep ink pool under a unit
function inkShadow(x, X, Y, r) { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(0.6, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(X, Y, r, r * 0.42, 0, 0, 7); x.fill(); }

// enemies: replace the classic lit stamp with the ink stamp
{ const de = drawEnemy; drawEnemy = function (x, e, t) {
  if (!ART2.heavy() || !E || e.hidden || x.canvas !== ($('#bcv') || {}) || (!e.boss && !e.elite && E.enemies.length > 18)) return de(x, e, t);
  inkShadow(x, e.x, e.y + e.r * 0.55, e.r * (e.boss ? 1.3 : 1.05));
  const raw = (typeof ART !== 'undefined' && ART.raw) || de;
  inkStamp(x, e.x, e.y, e.r * (e.boss ? 7 : 6.4), g => raw(g, e, t), e.boss ? RIM.boss : e.elite ? RIM.elite : RIM.foe, e.boss ? 1.6 : 1.1);
}; }
// the soft aura glow is drawn outside the ink pass, so it never gets an outline
function heroAura(x, X, Y, s, o) { const ch = o.ch || P, cos = ch.cos || {}, ca = cos.aura && cosById(cos.aura), col = o.aura || (o.form ? formColor(ch, o.form) : ca ? ca.col : null); if (!col) return;
  x.save(); x.translate(X, Y); x.scale(s, s); const g = x.createRadialGradient(0, -6, 4, 0, -6, 34); g.addColorStop(0, hexA(col, 0.55)); g.addColorStop(1, hexA(col, 0)); x.fillStyle = g; x.beginPath(); x.arc(0, -6, 34 + Math.sin((o.t || 0) * 6) * 2, 0, 7); x.fill(); x.restore(); }
// the player: ink outline + cyan rim on the main figure (afterimages stay ghostly)
{ const dp = drawPlayer, dh = drawHero; let inP = false;
  drawPlayer = function (x) { if (!ART2.heavy() || !E) return dp(x); const p = E.p; inkShadow(x, p.x, p.y + 6, 20); inP = true; try { dp(x); } finally { inP = false; } };
  drawHero = function (x, X, Y, s, o = {}) { if (!inP || o.aura === '#ffffff' || x.globalAlpha < 0.6 || !E || X !== E.p.x || Y !== E.p.y) return dh(x, X, Y, s, o);
    heroAura(x, X, Y, s, o); const o2 = Object.assign({}, o, { noAura: true }); inkStamp(x, X, Y, 92 * (s || 1), g => dh(g, X, Y, s, o2), (o.form && P.race && RACES[P.race]) ? RACES[P.race].col : RIM.player, 1.2); }; }

// ---------- painted spirit-energy slashes (CC0 sprites, tinted per attack colour) ----------
function inkSlash(x, f, k) {
  const big = f.a > 2.6 || f.range > 110, n = big ? 'slash_sweep' : (f.v ? 'slash_moon' : 'slash_crescent'), col = /^#?f{3,6}$|^#fff/i.test(f.col || '') || !f.col ? '#6ff2ff' : f.col; if (!ART2.ready(n)) return;
  const i = ART2.img[n], age = 1 - k, grow = 0.82 + Math.min(1, age * 5) * 0.26, R = f.range;
  const span = Math.min(R * 1.5, 1.6 * R * Math.sin(Math.min(f.a / 2, 1.45)) + R * 0.2) * grow * (n === 'slash_crescent' ? 0.8 : 1), wdt = span * i.naturalWidth / i.naturalHeight * (big ? 0.6 : 0.8);
  x.save(); x.translate(f.x + Math.cos(f.ang) * R * (0.5 + age * 0.15), f.y + Math.sin(f.ang) * R * (0.5 + age * 0.15)); x.rotate(f.ang + (big ? -0.25 : 0));
  const al = Math.min(1, k * 1.8), dr = (img, s, a) => { x.globalAlpha = a; x.drawImage(img, -wdt * s / 2, -span * s / 2, wdt * s, span * s); };
  x.globalCompositeOperation = 'source-over'; const ink = ART2.tinted(n, '#05020a'); if (ink) { x.save(); x.translate(-2, 3); dr(ink, 1.04, al * 0.6); x.restore(); }
  x.globalCompositeOperation = 'lighter'; const c = ART2.tinted(n, col); if (c) { dr(c, 1.14, al * 0.5); dr(c, 1.0, al); dr(c, 0.92, al * 0.6); } dr(i, 0.62, al * 0.55);
  x.restore(); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
}
{ const fa = fxArc; fxArc = function (x0, y0, ang, arc, range, col, life = 0.22) { if (!ART2.on() || !E) return fa(x0, y0, ang, arc, range, col, life);
  ART2.sw ^= 1; E.fx.push({ draw: inkSlash, x: x0, y: y0, ang, a: arc, range: range * 1.1, col, life: life * 1.15, max: life * 1.15, v: ART2.sw }); trailFx(x0 + Math.cos(ang) * range * 0.7, y0 + Math.sin(ang) * range * 0.7); }; }

// ---------- sword-hit punch: a short ink cut across the target, a tiny shake, a brief flash ----------
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) { const d = he(e, base, kind, o);
  if (d && ART2.on() && E && !o.dot && (kind === 'melee' || kind === 'ranged') && E.t - ART2.lastHit > 0.045) { ART2.lastHit = E.t;
    const a = (o.ang != null ? o.ang : Math.atan2(e.y - E.p.y, e.x - E.p.x)) + 1.57 + rand(-0.4, 0.4), L = e.r * 1.9, col = (E._crit ? '#ffe08a' : (P.race === 'light' ? P.light.col : P.race === 'mask' ? P.mask.auraCol : '#9ff6ff'));
    E.fx.push({ draw: inkCut, x: e.x, y: e.y - e.r * 0.3, ang: a, L, col, life: 0.16, max: 0.16 });
    if (!reduced()) { E.shake = Math.min(12, E.shake + (e.boss ? 1.2 : 2)); ART2.flash = Math.max(ART2.flash, E._crit ? 0.14 : 0.07); } }
  return d; }; }
function inkCut(x, f, k) { x.save(); x.translate(f.x, f.y); x.rotate(f.ang); const L = f.L * (0.6 + (1 - k) * 0.6), w = 5 * k + 1;
  x.globalAlpha = k; x.fillStyle = '#030106'; x.beginPath(); x.moveTo(-L, 0); x.quadraticCurveTo(0, -w * 1.6, L, 0); x.quadraticCurveTo(0, w * 1.6, -L, 0); x.fill();
  x.globalCompositeOperation = 'lighter'; x.fillStyle = f.col; x.beginPath(); x.moveTo(-L * 0.9, 0); x.quadraticCurveTo(0, -w * 0.8, L * 0.9, 0); x.quadraticCurveTo(0, w * 0.8, -L * 0.9, 0); x.fill();
  x.fillStyle = '#ffffff'; x.fillRect(-L * 0.6, -0.6, L * 1.2, 1.2); x.restore(); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }

// ---------- world mood: darker, colder floor so lit figures and energy pop; drifting fog texture on the ground ----------
{ const dl = drawLightsLive; drawLightsLive = function (x, E) { if (ART2.on() && E && E.scene) { x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = 'rgba(4,12,20,.14)'; x.fillRect(0, 0, x.canvas.width, x.canvas.height);
    if (ART2.ready('fog')) { const W = x.canvas.width, H = x.canvas.height, D = 6, lw = Math.ceil(W / D), lh = Math.ceil(H / D), lc = ART2.layer(5, lw, lh), lg = lc.getContext('2d');
      if (!ART2.fogPat) { const fg = ART2.tinted('fog', '#1c3440'), c = document.createElement('canvas'); c.width = c.height = 128; c.getContext('2d').drawImage(fg, 0, 0, 128, 128); ART2.fogPat = lg.createPattern(c, 'repeat'); }
      const ox = (E.t * 9 - E.cam.x * E.scale * 0.6) / D, oy = (E.t * 4 - E.cam.y * E.scale * 0.6) / D; lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, lw, lh); lg.translate(((ox % 128) + 128) % 128 - 128, ((oy % 128) + 128) % 128 - 128); lg.fillStyle = ART2.fogPat; lg.fillRect(0, 0, lw + 256, lh + 256);
      x.globalAlpha = 0.16; x.imageSmoothingEnabled = true; x.drawImage(lc, 0, 0, lw, lh, 0, 0, lw * D, lh * D); x.globalAlpha = 1; }
    x.restore(); } return dl(x, E); }; }

// ---------- screen space: floating spirit dust, dark edge fog, hit flash ----------
function dustSprite(col) { const k = 'd' + col; let c = ART2.tint.get(k); if (c) return c; c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); ART2.tint.set(k, c); return c; }
var inkScreen = function (x, vw, vh, dt, t, camx, camy) {
  // HD-2D finish: a small copy of the frame gives a depth-of-field blur at the top and bottom edges and a soft bloom,
  // then a teal-shadow / warm-light grade (cheap: everything works on a 1/8-size copy)
  if (!SV.settings.lowfx) { const cv = x.canvas, W = cv.width, H = cv.height, D = 8, lw = Math.max(8, Math.ceil(W / D)), lh = Math.max(8, Math.ceil(H / D));
    const L = ART2.layer(7, lw, lh), lg = L.getContext('2d'), T = ART2.layer(8, lw, lh), tg = T.getContext('2d');
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'copy'; lg.imageSmoothingEnabled = true; lg.drawImage(cv, 0, 0, W, H, 0, 0, lw, lh); lg.globalCompositeOperation = 'source-over';
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'copy'; tg.drawImage(L, 0, 0, lw, lh, 0, 0, lw, lh); tg.globalCompositeOperation = 'destination-in';
    const m = tg.createLinearGradient(0, 0, 0, lh); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.2, 'rgba(0,0,0,.85)'); m.addColorStop(0.36, 'rgba(0,0,0,0)'); m.addColorStop(0.7, 'rgba(0,0,0,0)'); m.addColorStop(0.88, 'rgba(0,0,0,.85)'); m.addColorStop(1, 'rgba(0,0,0,1)'); tg.fillStyle = m; tg.fillRect(0, 0, lw, lh); tg.globalCompositeOperation = 'source-over';
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(T, 0, 0, lw, lh, 0, 0, W, H);
    x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.07; x.drawImage(L, 0, 0, lw, lh, 0, 0, W, H); x.globalAlpha = 1;
    x.globalCompositeOperation = 'soft-light'; const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(10,70,85,.5)'); gr.addColorStop(0.55, 'rgba(20,24,40,.25)'); gr.addColorStop(1, 'rgba(190,100,40,.35)'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.restore(); }
  if (!ART2.dust.length) for (let i = 0; i < 46; i++) ART2.dust.push({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 0.9, ph: Math.random() * 6, c: i % 3 });
  if (!ART2.fog.length) for (let i = 0; i < 14; i++) ART2.fog.push({ e: i % 4, u: Math.random(), s: 0.7 + Math.random() * 0.8, sp: 0.004 + Math.random() * 0.01, n: 'smoke' + (1 + i % 3), r: Math.random() * 6 });
  // spirit dust: cyan, violet and a few red motes rising slowly with a soft glow
  x.save(); x.globalCompositeOperation = 'lighter';
  for (const d of ART2.dust) { d.y -= dt * 0.018 * d.z; d.x += Math.sin(t * 0.6 + d.ph) * dt * 0.006; if (d.y < -0.02) { d.y = 1.02; d.x = Math.random(); }
    const px = ((d.x * vw - camx * 0.15 * d.z) % vw + vw) % vw, py = ((d.y * vh - camy * 0.15 * d.z) % vh + vh) % vh, tw = 0.5 + Math.sin(t * 2.4 + d.ph) * 0.5, col = d.c === 0 ? '95,244,255' : d.c === 1 ? '192,107,255' : '255,80,110', r = 1 + d.z * 1.4;
    x.globalAlpha = 0.5 * tw; x.drawImage(dustSprite(col), px - r * 5, py - r * 5, r * 10, r * 10); x.globalAlpha = 1;
    x.fillStyle = `rgba(255,255,255,${0.7 * tw})`; x.fillRect(px - 0.6, py - 0.6, 1.2, 1.2); }
  x.restore();
  // dark fog rolling along the screen edges (CC0 smoke puffs tinted near-black violet) + an inky vignette,
  // painted at low resolution every other frame (it is soft anyway) and stretched over the screen
  const D = 3, lw = Math.ceil(vw / D), lh = Math.ceil(vh / D), lc = ART2.layer(6, lw, lh), lg = lc.getContext('2d');
  if ((ART2.fr = (ART2.fr || 0) + 1) % 2 || ART2.lw !== lw || ART2.lh !== lh) { ART2.lw = lw; ART2.lh = lh; lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'source-over'; lg.globalAlpha = 1; lg.clearRect(0, 0, lc.width, lc.height); lg.setTransform(1 / D, 0, 0, 1 / D, 0, 0);
    for (const f of ART2.fog) { if (!ART2.ready(f.n)) continue; f.u = (f.u + dt * 2 * f.sp) % 1; const img = ART2.tinted(f.n, '#03070b'), S = Math.min(vw, vh) * 0.55 * f.s, wob = Math.sin(t * 0.4 + f.r) * 10;
      let px, py; if (f.e === 0) { px = f.u * vw; py = -S * 0.35 + wob; } else if (f.e === 1) { px = (1 - f.u) * vw; py = vh - S * 0.55 + wob; } else if (f.e === 2) { px = -S * 0.4 + wob; py = f.u * vh; } else { px = vw - S * 0.6 + wob; py = (1 - f.u) * vh; }
      lg.save(); lg.globalAlpha = 0.45; lg.translate(px + S / 2, py + S / 2); lg.rotate(f.r + t * 0.03); lg.drawImage(img, -S / 2, -S / 2, S, S); lg.restore(); }
    const vg = lg.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.28, vw / 2, vh / 2, Math.max(vw, vh) * 0.72); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.75, 'rgba(6,2,14,.35)'); vg.addColorStop(1, 'rgba(2,0,6,.8)'); lg.fillStyle = vg; lg.fillRect(0, 0, vw, vh); }
  x.drawImage(lc, 0, 0, lw, lh, 0, 0, lw * D, lh * D);
  if (ART2.flash > 0) { x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgba(220,245,255,${Math.min(0.22, ART2.flash * 1.4)})`; x.fillRect(0, 0, vw, vh); x.restore(); ART2.flash = Math.max(0, ART2.flash - dt); }
}
{ const df = drawForeground; drawForeground = function (x, E, vw, vh) { df(x, E, vw, vh); if (ART2.on() && E) inkScreen(x, vw, vh, Math.min(0.05, E.lastDt || 0.016), E.t, E.cam.x, E.cam.y); }; }

// ---------- title screen: painted misty ruins behind the spires ----------
function inkTitleLayer(x, W, H, mx, my, t) { if (!ART2.on() || !ART2.ready('ruins_bg')) return; const img = ART2.tinted('ruins_bg', '#6a4890', 'multiply'), w = Math.max(W * 1.15, H * 1.9), h = w * img.height / img.width;
  x.save(); x.globalAlpha = 0.5; x.drawImage(img, (W - w) / 2 - mx * 6, H * 0.7 - h * 0.85 - my * 4, w, h); x.globalCompositeOperation = 'screen'; x.globalAlpha = 0.35; x.drawImage(img, (W - w) / 2 - mx * 6, H * 0.7 - h * 0.85 - my * 4, w, h); x.restore();
  for (let i = 0; i < 3; i++) { const n = 'smoke' + (i + 1); if (!ART2.ready(n)) continue; const im = ART2.tinted(n, '#3a2050'), S = W * 0.7, px = ((t * (6 + i * 4) + i * W * 0.4) % (W + S)) - S; x.save(); x.globalAlpha = 0.35; x.drawImage(im, px, H * (0.55 + i * 0.08), S, S * 0.5); x.restore(); } }

// ---------- Settings: Art style toggle (Ink / Classic) ----------
{ const hs = hubSettings; hubSettings = function (b) { hs(b); const S = SV.settings, on = S.art2 !== false; const div = document.createElement('div'); div.className = 'opt';
  div.innerHTML = `<label>Art style</label><div class="chips"><button class="chip ${on ? 'on' : ''}" data-a2="1">Ink (new)</button><button class="chip ${!on ? 'on' : ''}" data-a2="0">Classic</button></div>`;
  const first = b.querySelector('.opt'); if (first) first.before(div); else b.prepend(div);
  div.querySelectorAll('[data-a2]').forEach(c => c.onclick = () => { S.art2 = c.dataset.a2 === '1'; save(); openStation('settings'); }); }; }

// safety net: if real frame times stay slow with ink outlines on (older phones), drop just the outline pass for this
// session. Mood, dust, fog and slashes stay. Settings → Creature shading → Full brings it back.
{ const rd = render; let last = 0, avg = 16, slowFor = 0; render = function () { const now = performance.now(); if (last && E && !E.paused) { const d = Math.min(100, now - last); avg = avg * 0.92 + d * 0.08;
    if (ART2.heavy() && avg > 28) { slowFor += d; if (slowFor > 2500) ART2.slow = true; } else slowFor = 0; } last = now; return rd(); }; }
{ const hs2 = hubSettings; hubSettings = function (b) { hs2(b); b.querySelectorAll('[data-lf="0"]').forEach(c => { const o = c.onclick; c.onclick = () => { ART2.slow = false; o && o(); }; }); }; }
