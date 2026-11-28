'use strict';
// ---------- small helpers ----------
const RND = Math.random;
const rand = (a, b) => a + RND() * (b - a);
const randi = (a, b) => Math.floor(a + RND() * (b - a + 1));
const pick = a => a[Math.floor(RND() * a.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const chance = p => RND() < p;
const gauss = () => { let u = 0, v = 0; while (!u) u = RND(); while (!v) v = RND(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * v); };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(RND() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function poisson(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= RND(); } while (p > L && k < 20); return k - 1; }
function wpick(arr, wf) {
  let t = 0; const w = arr.map(x => { const v = Math.max(0, wf(x)); t += v; return v; });
  if (t <= 0) return pick(arr);
  let r = RND() * t; for (let i = 0; i < arr.length; i++) { r -= w[i]; if (r <= 0) return arr[i]; }
  return arr[arr.length - 1];
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function money(v) {
  const s = v < 0 ? '−' : ''; v = Math.abs(v);
  if (v >= 1e6) return s + '€' + (v / 1e6).toFixed(v >= 1e8 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (v >= 1e3) return s + '€' + Math.round(v / 1e3) + 'K';
  return s + '€' + Math.round(v);
}
function ord(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
const seasonLabel = y => y + '/' + String((y + 1) % 100).padStart(2, '0');
const $ = s => document.querySelector(s);
const sum = (a, f = x => x) => a.reduce((s, x) => s + f(x), 0);
const avg = (a, f = x => x) => (a.length ? sum(a, f) / a.length : 0);
const stripAcc = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const fmt1 = v => (Math.round(v * 10) / 10).toFixed(1);
function hexToRgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function rgbToHex(r, g, b) { return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
function shade(hex, amt) { const [r, g, b] = hexToRgb(hex); const f = amt >= 0 ? (v => v + (255 - v) * amt) : (v => v * (1 + amt)); return rgbToHex(f(r), f(g), f(b)); }
function lum(hex) { const [r, g, b] = hexToRgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
const inkOn = hex => (lum(hex) > 0.62 ? '#14110a' : '#ffffff');
