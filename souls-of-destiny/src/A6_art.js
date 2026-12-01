// ================= ART PASS: lit, outlined creatures; proper swarm designs =================
// Every enemy and boss is drawn to a small offscreen layer, lit from the upper left (highlight up top, shade and
// occlusion underneath), then stamped onto the battlefield with a dark ink outline, so creatures read clearly against
// busy floors. Swarm enemies get faces and wings instead of being plain shapes.
for (const st in CREATURES) { const s = CREATURES[st].swarm; if (!s) continue; if (s[1] === 'none') s[1] = 'eye'; if (['flame', 'drone', 'shard', 'coin'].includes(s[0]) && !s[2].includes('wings')) s[2].push('wings'); }
// wings behind small flyers
{ const dc = drawCreature; drawCreature = function (x, e, t, fr) { const style = (E && E.area && E.area.style) || 'spirit', spec = (CREATURES[style] || CREATURES.spirit)[e.t];
  if (spec && spec[2].includes('wings')) { const r = e.r, flap = Math.sin(t * 22 + e.id * 50) * 0.6, col = hexA(shade(e.col, 0.35), 0.7); x.save(); x.fillStyle = col; x.strokeStyle = shade(e.col, -0.4); x.lineWidth = 0.8;
    for (const sd of [-1, 1]) { x.save(); x.scale(sd, 1); x.rotate(-0.3 + flap * 0.5); x.beginPath(); x.moveTo(r * 0.3, -r * 0.3); x.quadraticCurveTo(r * 1.6, -r * 1.6, r * 2.1, -r * 0.6); x.quadraticCurveTo(r * 1.4, -r * 0.5, r * 1.5, -r * 0.1); x.quadraticCurveTo(r * 0.9, -r * 0.2, r * 0.3, r * 0.1); x.closePath(); x.fill(); x.stroke(); x.restore(); } x.restore(); }
  return dc(x, e, t, fr); }; }
// offscreen lighting + outline
const ART = { on: true, q: 2.4, pool: [] };
function artCanvas(i, w, h) { let c = ART.pool[i]; if (!c) { c = document.createElement('canvas'); ART.pool[i] = c; } if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); } return c; }
{ const de = drawEnemy; ART.raw = de; drawEnemy = function (x, e, t) {
  if (!ART.on || !E || e.hidden || (SV && SV.settings && SV.settings.lowfx) || ART.auto || (!e.boss && !e.elite && E.enemies.length > 16)) return de(x, e, t);
  const q = ART.q, S = e.r * (e.boss ? 7 : 6.4), w = Math.ceil(S * q), h = Math.ceil(S * 1.15 * q);
  const a = artCanvas(0, w, h), o = artCanvas(1, w, h), ax = a.getContext('2d'), ox = o.getContext('2d');
  ax.setTransform(1, 0, 0, 1, 0, 0); ax.clearRect(0, 0, w, h); ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = 1;
  const offX = S / 2, offY = S * 0.72; ax.setTransform(q, 0, 0, q, (offX - e.x) * q, (offY - e.y) * q); de(ax, e, t);
  // lighting, only on the creature's own pixels
  ax.setTransform(1, 0, 0, 1, 0, 0); ax.globalCompositeOperation = 'source-atop';
  const top = (offY - e.r * 1.9) * q, bot = (offY + e.r * 0.9) * q, lg = ax.createLinearGradient((offX - e.r) * q, top, (offX + e.r * 0.6) * q, bot);
  lg.addColorStop(0, 'rgba(255,248,235,.30)'); lg.addColorStop(0.45, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(10,6,20,.42)'); ax.fillStyle = lg; ax.fillRect(0, 0, w, h);
  const rim = ax.createRadialGradient((offX + e.r * 0.9) * q, (offY - e.r * 1.2) * q, 0, (offX + e.r * 0.9) * q, (offY - e.r * 1.2) * q, e.r * 1.2 * q); rim.addColorStop(0, hexA((E.scene && E.scene.T && E.scene.T.lights && E.scene.T.lights[0]) || '#ffd8a8', 0.28)); rim.addColorStop(1, 'rgba(0,0,0,0)'); ax.fillStyle = rim; ax.fillRect(0, 0, w, h);
  ax.globalCompositeOperation = 'source-over';
  // ink outline from the silhouette
  ox.setTransform(1, 0, 0, 1, 0, 0); ox.clearRect(0, 0, w, h); ox.globalCompositeOperation = 'source-over'; ox.drawImage(a, 0, 0); ox.globalCompositeOperation = 'source-in'; ox.fillStyle = 'rgba(12,8,18,.9)'; ox.fillRect(0, 0, w, h); ox.globalCompositeOperation = 'source-over';
  const dx = e.x - offX, dy = e.y - offY, k = 1 / q, ow = e.boss ? 1.6 : 1.1;
  for (const [ux, uy] of [[-ow, 0], [ow, 0], [0, -ow], [0, ow]]) x.drawImage(o, 0, 0, w, h, dx + ux, dy + uy, w * k, h * k);
  x.drawImage(a, 0, 0, w, h, dx, dy, w * k, h * k);
}; }
// a little bigger, so designs read on a phone
// a Low effects toggle in Settings for older phones
{ const hs = hubSettings; hubSettings = function (b) { hs(b); const S = SV.settings; const div = document.createElement('div'); div.className = 'opt'; div.innerHTML = `<label>Creature shading</label><div class="chips"><button class="chip ${!S.lowfx ? 'on' : ''}" data-lf="0">Full</button><button class="chip ${S.lowfx ? 'on' : ''}" data-lf="1">Low (faster)</button></div>`; const first = b.querySelector('.opt'); if (first) first.after(div); else b.prepend(div);
  div.querySelectorAll('[data-lf]').forEach(c => c.onclick = () => { S.lowfx = c.dataset.lf === '1'; save(); openStation('settings'); }); }; }
// if frames get slow, switch shading off for a while (comes back when things calm down)
{ const rd = render; render = function () { const t0 = performance.now(); rd(); const ms = performance.now() - t0; ART.avg = (ART.avg || 8) * 0.95 + ms * 0.05; if (!ART.auto && ART.avg > 14) { ART.auto = true; ART.offAt = performance.now(); } else if (ART.auto && performance.now() - ART.offAt > 8000 && ART.avg < 6) ART.auto = false; }; }
