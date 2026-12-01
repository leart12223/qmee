// ================= LIVING TITLE SCREEN =================
// A painted, moving scene behind the menu: a night sky over the Veil, the Shattered Throne floating in the distance
// on broken chains, drifting lanterns and petals, rolling fog, and your character on a cliff edge with the wind in
// their cape. Parallax follows the pointer. Music starts on the first tap.
function titleScene(cv) {
  const x = cv.getContext('2d'); let t = 0, mx = 0, my = 0, tmx = 0, tmy = 0;
  const lan = Array.from({ length: 22 }, (_, i) => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.8, sp: 0.01 + Math.random() * 0.02, ph: Math.random() * 6 }));
  const pet = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 6, sp: 0.03 + Math.random() * 0.05, sw: Math.random() * 6 }));
  const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random() * 0.6, r: Math.random() * 1.3, tw: Math.random() * 6 }));
  const hero = SV && SV.chars.length ? (P || SV.chars[0]) : demoChar();
  const move = e => { const p = e.touches ? e.touches[0] : e; tmx = (p.clientX / innerWidth - 0.5) * 2; tmy = (p.clientY / innerHeight - 0.5) * 2; };
  addEventListener('pointermove', move);
  const fit = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; x.setTransform(d, 0, 0, d, 0, 0); };
  fit(); addEventListener('resize', fit);
  const frame = () => {
    if (!cv.isConnected) { removeEventListener('pointermove', move); removeEventListener('resize', fit); return; }
    const W = innerWidth, H = innerHeight; t += 1 / 60; mx += (tmx - mx) * 0.03; my += (tmy - my) * 0.03;
    // sky
    const sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#0b0816'); sky.addColorStop(0.45, '#241638'); sky.addColorStop(0.75, '#3a1d3a'); sky.addColorStop(1, '#0a0710'); x.fillStyle = sky; x.fillRect(0, 0, W, H);
    for (const s of stars) { x.fillStyle = `rgba(255,255,255,${0.35 + Math.sin(t * 2 + s.tw) * 0.3})`; x.fillRect(s.x * W - mx * 4, s.y * H - my * 3, s.r, s.r); }
    // moon and its light
    const mxp = W * 0.7 - mx * 10, myp = H * 0.2 - my * 6; const mg = x.createRadialGradient(mxp, myp, 8, mxp, myp, H * 0.5); mg.addColorStop(0, 'rgba(255,220,240,.45)'); mg.addColorStop(0.2, 'rgba(255,120,170,.12)'); mg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = mg; x.fillRect(0, 0, W, H);
    x.fillStyle = '#fdeef4'; x.beginPath(); x.arc(mxp, myp, Math.min(W, H) * 0.075, 0, 7); x.fill(); x.fillStyle = 'rgba(200,170,190,.35)'; x.beginPath(); x.arc(mxp - 10, myp - 6, Math.min(W, H) * 0.02, 0, 7); x.arc(mxp + 12, myp + 10, Math.min(W, H) * 0.014, 0, 7); x.fill();
    // light rays
    x.save(); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const a = 1.9 + i * 0.12 + Math.sin(t * 0.3 + i) * 0.03; x.fillStyle = `rgba(255,180,210,${0.025 + i % 2 * 0.01})`; x.beginPath(); x.moveTo(mxp, myp); x.lineTo(mxp + Math.cos(a) * H * 1.4, myp + Math.sin(a) * H * 1.4); x.lineTo(mxp + Math.cos(a + 0.06) * H * 1.4, myp + Math.sin(a + 0.06) * H * 1.4); x.fill(); } x.restore();
    if (typeof inkTitleLayer === 'function') inkTitleLayer(x, W, H, mx, my, t);
    // the floating throne on chains
    const tx = W * 0.32 - mx * 14, ty = H * 0.3 + Math.sin(t * 0.6) * 6 - my * 8;
    x.strokeStyle = 'rgba(30,20,40,.9)'; x.lineWidth = 2; for (const [cx, cy] of [[-60, -140], [60, -150], [-20, 120], [40, 110]]) { x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(tx + cx * 0.5, ty + cy * 0.3 + 20, tx + cx * 1.6, ty + cy); x.stroke(); }
    x.fillStyle = '#140d1e'; x.beginPath(); x.moveTo(tx - 46, ty + 16); x.lineTo(tx + 46, ty + 16); x.lineTo(tx + 26, ty + 46); x.lineTo(tx - 26, ty + 46); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(tx - 22, ty + 16); x.lineTo(tx - 22, ty - 34); x.lineTo(tx - 12, ty - 48); x.lineTo(tx, ty - 38); x.lineTo(tx + 12, ty - 48); x.lineTo(tx + 22, ty - 34); x.lineTo(tx + 22, ty + 16); x.closePath(); x.fill();
    x.fillStyle = `rgba(160,123,255,${0.5 + Math.sin(t * 2) * 0.2})`; x.beginPath(); x.arc(tx, ty - 20, 4, 0, 7); x.fill();
    // far spires and mid cliffs
    const layer = (y0, col, amp, seed, sp) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 16; i++) { const px = i / 16 * W - mx * sp, h = (Math.sin(i * 1.7 + seed) * 0.5 + 0.5) * amp + (i % 4 === 1 ? amp * 0.6 : 0); x.lineTo(px, y0 - h); if (i % 4 === 1) x.lineTo(px + W / 64, y0 - h - amp * 0.4); } x.lineTo(W, H); x.closePath(); x.fill(); };
    layer(H * 0.66, '#1d1229', H * 0.16, 1, 8); layer(H * 0.74, '#150d1f', H * 0.12, 4, 16);
    // lanterns rising
    for (const l of lan) { l.y -= l.sp / 60; if (l.y < -0.1) { l.y = 1.05; l.x = Math.random(); } const px = l.x * W + Math.sin(t + l.ph) * 10 - mx * 20 * l.s, py = l.y * H - my * 10 * l.s; const g = x.createRadialGradient(px, py, 1, px, py, 14 * l.s); g.addColorStop(0, 'rgba(255,190,110,.9)'); g.addColorStop(1, 'rgba(255,120,60,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, 14 * l.s, 0, 7); x.fill(); x.fillStyle = '#ffcf8a'; x.fillRect(px - 2.5 * l.s, py - 3.5 * l.s, 5 * l.s, 7 * l.s); }
    // the cliff and the hero
    const wide = W > H, cx0 = W * (wide ? 0.8 : 0.76) - mx * 26, cy0 = H * (wide ? 0.72 : 0.33) - my * 12; x.fillStyle = '#0c0812'; x.beginPath(); x.moveTo(cx0 - W * 0.4, H); x.lineTo(cx0 - W * 0.2, cy0 + 6); x.lineTo(cx0 + 20, cy0); x.lineTo(cx0 + 60, cy0 + 14); x.lineTo(cx0 + W * 0.5, H); x.closePath(); x.fill();
    x.save(); const hs = Math.min(W, H) / (wide ? 150 : 190); { const ho = { ch: hero, face: -2.6 + Math.sin(t * 0.4) * 0.1, t, aura: hero.race ? RACES[hero.race].col : '#79b6ff' }; if (typeof ART2 !== 'undefined' && ART2.on()) { heroAura(x, cx0 + 10, cy0 - 2, hs, ho); ho.noAura = true; inkStamp(x, cx0 + 10, cy0 - 2, 92 * hs, g => drawHero(g, cx0 + 10, cy0 - 2, hs, ho), '#5ff4ff', 1.6 * hs / 1.35); } else drawHero(x, cx0 + 10, cy0 - 2, hs, ho); } x.restore();
    // wind streaks across the cape line
    x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 1; for (let i = 0; i < 6; i++) { const yy = cy0 - 40 + i * 9, off = (t * 140 + i * 90) % (W + 200) - 100; x.beginPath(); x.moveTo(W - off, yy); x.lineTo(W - off - 60, yy + 2); x.stroke(); }
    // petals and fog
    for (const p of pet) { p.x += p.sp / 60; p.y += p.sp / 120; if (p.x > 1.05) { p.x = -0.05; p.y = Math.random() * 0.8; } const px = p.x * W + Math.sin(t * 2 + p.sw) * 8, py = p.y * H; x.save(); x.translate(px, py); x.rotate(t * 2 + p.r); x.fillStyle = 'rgba(255,170,200,.75)'; x.beginPath(); x.ellipse(0, 0, 3, 1.6, 0, 0, 7); x.fill(); x.restore(); }
    for (let i = 0; i < 3; i++) { const fy = H * (0.78 + i * 0.07), off = (t * (8 + i * 5)) % W; const fg = x.createLinearGradient(0, fy - 40, 0, fy + 40); fg.addColorStop(0, 'rgba(40,20,50,0)'); fg.addColorStop(0.5, `rgba(60,30,70,${0.25 - i * 0.05})`); fg.addColorStop(1, 'rgba(40,20,50,0)'); x.fillStyle = fg; x.fillRect(-off, fy - 40, W * 2, 80); }
    const vg = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)'); x.fillStyle = vg; x.fillRect(0, 0, W, H);
    requestAnimationFrame(frame);
  };
  frame();
}
{ const st = showTitle; showTitle = function () { st(); const a = $('#app .title'); if (!a) return; a.classList.add('title-live'); const art = a.querySelector('.title-art'); if (art) art.remove();
  let cv = document.getElementById('titleBg'); if (!cv) { cv = document.createElement('canvas'); cv.id = 'titleBg'; document.body.prepend(cv); titleScene(cv); }
  const lede = a.querySelector('.lede'); if (lede) lede.textContent = 'The crown is broken. The Veil is bleeding. Choose who you become, and what you do when you reach the throne.';
  const startMusic = () => { SFX.init(); if (SFX.play) SFX.play('throne', 0); removeEventListener('pointerdown', startMusic); }; addEventListener('pointerdown', startMusic, { once: true }); }; }
{ const sa = setApp; setApp = function (html) { sa(html); if (!$('#app .title')) { const c = document.getElementById('titleBg'); if (c) { c.classList.add('tb-out'); setTimeout(() => c.remove(), 400); } } }; }
{ const sh = showHub; showHub = function (tab) { const c = document.getElementById('titleBg'); if (c) c.remove(); return sh(tab); }; }
