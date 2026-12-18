// Bleach manga-ink toolkit: procedurally painted brush textures (no image assets), the SVG
// "rough ink" filter, and full-screen ink-wipe / splash transitions used by every screen.
// initInk() runs once (idempotent) and publishes the textures as CSS custom properties:
//   --ink-stroke  horizontal dry-brush stroke (use as mask-image for bars / panels / highlights)
//   --ink-stroke2 a second, rougher stroke
//   --ink-splat   ink splatter blot          --ink-enso   brush circle (ensō)
//   --ink-paper   tiling paper grain          --ink-slash  diagonal sword-slash stroke
const TAU = Math.PI * 2;
let ready = false;
export const INK = {};

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// Dry-brush stroke along a polyline: many bristles, each with its own offset, ink load and
// break-up, so the ends fray and the body has white streaks the way a real fude stroke does.
export function brushPath(ctx, pts, { width = 40, bristles = 70, seed = 1, color = '#000', dry = 0.55, taperIn = 0.12, taperOut = 0.3, pressure = null } = {}) {
  const r = rng(seed);
  // resample the path
  const P = []; let L = 0; const seg = [];
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
  const N = Math.max(8, Math.ceil(L / 3));
  for (let k = 0; k <= N; k++) {
    let t = (k / N) * L, i = 0; while (i < seg.length - 1 && t > seg[i]) { t -= seg[i]; i++; }
    const u = seg[i] ? t / seg[i] : 0, a = pts[i], b = pts[i + 1];
    const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, nx = -(b[1] - a[1]) / (seg[i] || 1), ny = (b[0] - a[0]) / (seg[i] || 1);
    P.push([x, y, nx, ny, k / N]);
  }
  ctx.save(); ctx.strokeStyle = color; ctx.lineCap = 'round';
  for (let j = 0; j < bristles; j++) {
    const off = (r() - 0.5) * 2, load = 0.5 + r() * 0.5, lw = 0.6 + r() * 2.6;
    const breakAt = 1 - r() * dry * (Math.abs(off) * 0.8 + 0.3); // outer bristles run dry first
    const startAt = r() * taperIn * (Math.abs(off) + 0.2);
    ctx.globalAlpha = 0.35 + load * 0.6; ctx.lineWidth = lw; ctx.beginPath(); let pen = false;
    for (const [x, y, nx, ny, t] of P) {
      if (t < startAt || t > breakAt || (r() < dry * 0.04 * Math.abs(off))) { pen = false; continue; }
      let w = width * 0.5;
      if (t < taperIn) w *= 0.35 + 0.65 * (t / taperIn);
      if (t > 1 - taperOut) w *= 0.25 + 0.75 * ((1 - t) / taperOut);
      if (pressure) w *= pressure(t);
      const ox = x + nx * off * w, oy = y + ny * off * w;
      if (!pen) { ctx.moveTo(ox, oy); pen = true; } else ctx.lineTo(ox, oy);
    }
    ctx.stroke();
  }
  // solid core so the stroke reads as ink, not hair
  ctx.globalAlpha = 0.92;
  for (let k = 1; k < P.length; k++) {
    const t = P[k][4]; if (t < taperIn * 0.6 || t > 1 - taperOut * 0.7) continue;
    let w = width * 0.62; if (pressure) w *= pressure(t);
    ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(P[k - 1][0], P[k - 1][1]); ctx.lineTo(P[k][0], P[k][1]); ctx.stroke();
  }
  ctx.restore();
}
export function splatter(ctx, x, y, R, seed = 3, color = '#000', n = 40) {
  const r = rng(seed); ctx.save(); ctx.fillStyle = color;
  // core blot made of overlapping lumpy discs
  for (let i = 0; i < 14; i++) { const a = r() * TAU, d = r() * R * 0.35; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, R * (0.25 + r() * 0.3), 0, TAU); ctx.fill(); }
  // flung droplets + streaks
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = R * (0.5 + r() * 1.1), s = Math.max(0.8, R * 0.09 * (1 - d / (R * 1.7)) * (0.4 + r()));
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    if (r() < 0.3) { ctx.lineWidth = s * 0.9; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * R * 0.4, y + Math.sin(a) * R * 0.4); ctx.lineTo(px, py); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(px, py, s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function strokeTex(seed, w = 1024, h = 160, opts = {}) {
  const c = cv(w, h), x = c.getContext('2d');
  const wob = rng(seed + 7), m = h * 0.5;
  brushPath(x, [[w * 0.02, m + (wob() - 0.5) * 10], [w * 0.35, m + (wob() - 0.5) * 14], [w * 0.7, m + (wob() - 0.5) * 14], [w * 0.98, m + (wob() - 0.5) * 18]], { width: h * 0.78, bristles: 110, seed, dry: 0.6, taperIn: 0.04, taperOut: 0.18, ...opts });
  return c;
}
function ensoTex(seed = 11, S = 512) {
  const c = cv(S, S), x = c.getContext('2d'); const pts = [], a0 = -2.2, span = TAU * 0.9;
  for (let i = 0; i <= 64; i++) { const a = a0 + (i / 64) * span, rr = S * (0.38 + 0.015 * Math.sin(i * 0.7)); pts.push([S / 2 + Math.cos(a) * rr, S / 2 + Math.sin(a) * rr]); }
  brushPath(x, pts, { width: S * 0.085, bristles: 90, seed, dry: 0.7, taperIn: 0.05, taperOut: 0.35, pressure: (t) => 1.15 - t * 0.5 });
  return c;
}
function slashTex(seed = 21) {
  const c = cv(1024, 256), x = c.getContext('2d');
  brushPath(x, [[20, 230], [400, 120], [1000, 20]], { width: 70, bristles: 90, seed, dry: 0.75, taperIn: 0.02, taperOut: 0.55, pressure: (t) => 0.6 + Math.sin(t * Math.PI) * 0.6 });
  return c;
}
function paperTex(seed = 5, S = 256) {
  const c = cv(S, S), x = c.getContext('2d'), r = rng(seed), img = x.createImageData(S, S);
  for (let i = 0; i < S * S; i++) { const v = 236 + r() * 14 - (r() < 0.02 ? 30 : 0); img.data[i * 4] = v; img.data[i * 4 + 1] = v - 3; img.data[i * 4 + 2] = v - 10; img.data[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0);
  x.globalAlpha = 0.06; x.strokeStyle = '#6a5a40'; for (let i = 0; i < 70; i++) { x.lineWidth = 0.5 + r(); x.beginPath(); const px = r() * S, py = r() * S; x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 40, py + (r() - 0.5) * 12); x.stroke(); }
  return c;
}
function splatTex(seed = 9, S = 512) { const c = cv(S, S), x = c.getContext('2d'); splatter(x, S / 2, S / 2, S * 0.2, seed, '#000', 60); return c; }

const url = (c) => `url(${c.toDataURL('image/png')})`;
export function initInk() {
  if (ready) return INK; ready = true;
  INK.stroke = strokeTex(31); INK.stroke2 = strokeTex(77, 1024, 160, { dry: 0.85 }); INK.enso = ensoTex(); INK.slash = slashTex(); INK.paper = paperTex(); INK.splat = splatTex();
  const root = document.documentElement.style;
  root.setProperty('--ink-stroke', url(INK.stroke)); root.setProperty('--ink-stroke2', url(INK.stroke2));
  root.setProperty('--ink-enso', url(INK.enso)); root.setProperty('--ink-slash', url(INK.slash));
  root.setProperty('--ink-paper', url(INK.paper)); root.setProperty('--ink-splat', url(INK.splat));
  // rough-edge filters: text and panels look brushed instead of vector-clean
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute';
  svg.innerHTML = `<defs>
    <filter id="ink-rough" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>
    <filter id="ink-heavy" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="8"/><feDisplacementMap in="SourceGraphic" scale="12" xChannelSelector="R" yChannelSelector="G"/></filter></defs>`;
  document.body.appendChild(svg);
  return INK;
}

// ---------- full-screen transitions ----------
// inkWipe(cb, {color, ms}) — diagonal brush strokes sweep in until the screen is solid ink, cb()
// runs while covered, then the ink bleeds away. Returns a Promise that resolves when it is gone.
export function inkWipe(cb, { color = '#000', ms = 420, hold = 120, reveal = true } = {}) {
  initInk();
  return new Promise((res) => {
    const W = innerWidth, H = innerHeight, c = cv(Math.ceil(W / 2), Math.ceil(H / 2)); c.className = 'inkwipe';
    const host = document.getElementById('ui') || document.body; host.appendChild(c);
    const x = c.getContext('2d'), w = c.width, h = c.height; x.fillStyle = color;
    const bands = 7, seeds = Array.from({ length: bands }, (_, i) => 100 + i * 13);
    const t0 = performance.now(); let phase = 0, covered = false;
    const D = Math.hypot(w, h), sw = D / bands;
    // brush bands sweep left → right, each a solid body capped by a dry-brush head
    const drawIn = (k) => {
      x.clearRect(0, 0, w, h); x.save(); x.translate(w / 2, h / 2); x.rotate(-0.3);
      for (let i = 0; i < bands; i++) {
        const kk = Math.min(1, Math.max(0, k * 1.45 - ((i * 3) % bands) * 0.06)); if (kk <= 0) continue;
        const y = -D / 2 + (i + 0.5) * sw, xs = -D * 0.6, xe = xs + D * 1.25 * kk, hw = sw * 3.2, hh = sw * 1.5;
        if (xe - hw * 0.55 > xs) x.fillRect(xs, y - sw * 0.6, xe - hw * 0.55 - xs, sw * 1.2);
        x.drawImage(INK.stroke, xe - hw, y - hh / 2, hw, hh);
      }
      x.restore();
      if (k >= 1) x.fillRect(0, 0, w, h);
    };
    const step = (now) => {
      const t = now - t0;
      if (phase === 0) { const k = Math.min(1, t / ms); drawIn(k); if (k >= 1) { phase = 1; x.fillRect(0, 0, w, h); try { cb && cb(); } catch (e) { console.error(e); } covered = true; } }
      else if (phase === 1) { if (t > ms + hold) { phase = 2; if (!reveal) { c.remove(); return res(); } c.classList.add('out'); setTimeout(() => { c.remove(); res(); }, 520); return; } }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    // safety: never leave the screen covered (background tabs throttle rAF)
    setTimeout(() => { if (!covered) { covered = true; phase = 1; try { cb && cb(); } catch (e) { console.error(e); } } }, ms + 1500);
  });
}
// one-shot ink splash (e.g. rank-up, finisher) at screen point; returns the element
export function inkSplash(x, y, { size = 220, color = '#000', ms = 700, cls = '' } = {}) {
  initInk();
  const e = document.createElement('div'); e.className = 'inksplash ' + cls;
  e.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;--c:${color};--ms:${ms}ms;transform:translate(-50%,-50%) rotate(${Math.round(Math.random() * 360)}deg)`;
  (document.getElementById('fx') || document.body).appendChild(e); setTimeout(() => e.remove(), ms + 50); return e;
}
// sword-slash ink mark across a point (finisher impact frames)
export function inkSlash(x, y, { size = 520, angle = -18, ms = 380, color = '#000' } = {}) {
  initInk();
  const e = document.createElement('div'); e.className = 'inkslashmark';
  e.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size / 4}px;--c:${color};--ms:${ms}ms;--a:${angle}deg`;
  (document.getElementById('fx') || document.body).appendChild(e); setTimeout(() => e.remove(), ms + 50); return e;
}
