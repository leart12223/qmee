// Anime face: painted procedurally on a canvas atlas (one cell per expression) and shown on a
// decal shell cut from the front of the kit head. Big glossy eyes with two highlights, lash
// line with an outer flick, brows, mouth and marks — all driven by the creator options.
import * as THREE from 'three';

// face projection window in kit rest space (metres): x in [-HW, HW], y in [Y0, Y0 + 2*HW]
const HW = 0.075, Y0 = 1.565, CELL = 400, COLS = 3, ROWS = 2;
export const EXPR = { neutral: 0, blink: 1, angry: 2, hurt: 3, talk: 4, shock: 5 };
const texCache = new Map();

// decal geometry (kit rest space, before shape bake): front-facing head triangles with planar UVs
export function faceDecalGeometry(headGeo) {
  const P = headGeo.attributes.position, N = headGeo.attributes.normal, idx = headGeo.index.array;
  const keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    let cx = 0, cy = 0, cz = 0, nz = 0;
    for (let k = 0; k < 3; k++) { cx += P.getX(idx[i + k]); cy += P.getY(idx[i + k]); cz += P.getZ(idx[i + k]); nz += N.getZ(idx[i + k]); }
    cx /= 3; cy /= 3; cz /= 3; nz /= 3;
    if (cz > 0.02 && nz > 0.15 && Math.abs(cx) < HW && cy > Y0 - 0.004 && cy < Y0 + 2 * HW) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  const g = headGeo.clone();
  const uv = g.attributes.uv, pos = g.attributes.position, nrm = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    uv.setXY(i, (x + HW) / (2 * HW), (y - Y0) / (2 * HW));
    pos.setXYZ(i, x + nrm.getX(i) * 0.0009, y + nrm.getY(i) * 0.0009, pos.getZ(i) + nrm.getZ(i) * 0.0009);
  }
  g.setIndex(keep);
  return g;
}

const EYES = { // [width, height, tilt(rad, outer corner up), lid weight, iris scale]
  round: [1.0, 1.08, 0.02, 1, 1], sharp: [1.12, 0.72, 0.2, 1.25, 0.92], narrow: [1.15, 0.5, 0.08, 1.2, 0.82],
  droopy: [1.04, 0.92, -0.16, 1, 1], fierce: [1.1, 0.62, 0.3, 1.5, 0.85], wide: [1.08, 1.22, 0.04, 0.9, 1.05],
};

export function faceTexture(o) {
  const key = JSON.stringify(o);
  if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement('canvas'); cv.width = CELL * COLS; cv.height = CELL * ROWS;
  const ctx = cv.getContext('2d');
  const names = Object.keys(EXPR);
  names.forEach((ex, i) => { ctx.save(); ctx.translate((i % COLS) * CELL, Math.floor(i / COLS) * CELL); ctx.beginPath(); ctx.rect(0, 0, CELL, CELL); ctx.clip(); paint(ctx, o, ex); ctx.restore(); });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(1 / COLS, 1 / ROWS);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  texCache.set(key, t);
  if (texCache.size > 40) texCache.delete(texCache.keys().next().value);
  return t;
}
export function setExpression(tex, ex) {
  const i = EXPR[ex] ?? 0;
  tex.offset.set((i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / ROWS);
}

// metres (kit space) -> cell pixels
const PX = (x) => ((x + HW) / (2 * HW)) * CELL;
const PY = (y) => (1 - (y - Y0) / (2 * HW)) * CELL;
const S = CELL / (2 * HW); // px per metre

function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }
function lighten(hex, k) { const c = new THREE.Color(hex); c.lerp(new THREE.Color('#ffffff'), k); return '#' + c.getHexString(); }

function paint(ctx, o, ex) {
  const fem = o.fem, F = o.face;
  const E = EYES[F.eyes] || EYES.round, es = (F.eyeSize || 1) * (fem ? 1.06 : 1);
  const line = '#1a1014', hairD = shade(o.hair, 0.6);
  const ang = ex === 'angry', hurt = ex === 'hurt', shock = ex === 'shock', blink = ex === 'blink';
  for (const s of [-1, 1]) {
    const cx = PX(0.031 * s), cy = PY(1.652);
    const w = 0.0225 * E[0] * es * S, hgt = 0.0215 * E[1] * es * S * (fem ? 1.1 : 1);
    let tilt = E[2] + (ang ? 0.16 : 0) + (hurt ? -0.12 : 0);
    let open = blink ? 0 : ang ? 0.72 : hurt ? 0.55 : shock ? 1.12 : 1;
    // eye shape: upper lid arc + flatter lower lid, outer corner raised by tilt (s = side, +x screen = character's left)
    const inner = [cx - s * w * 1.0, cy + hgt * 0.1], outer = [cx + s * w * 1.0, cy - Math.sin(tilt) * w * 1.1];
    const topY = cy - hgt * open, botY = cy + hgt * 0.92 * Math.max(0.6, open);
    const shape = () => { ctx.beginPath(); ctx.moveTo(...inner); ctx.bezierCurveTo(inner[0] + s * w * 0.15, topY, outer[0] - s * w * 0.5, topY - hgt * 0.05, ...outer); ctx.bezierCurveTo(outer[0] - s * w * 0.2, botY, inner[0] + s * w * 0.4, botY, ...inner); ctx.closePath(); };
    if (open > 0.05) {
      ctx.save(); shape(); ctx.fillStyle = '#fbf8f6'; ctx.fill(); ctx.clip();
      // lid shadow on the sclera
      ctx.fillStyle = 'rgba(150,140,190,0.45)'; ctx.fillRect(cx - w * 1.2, topY - 4, w * 2.4, hgt * 0.38);
      // iris
      const ir = w * 0.6 * E[4] * (shock ? 0.6 : 1), irh = hgt * 0.98 * E[4] * (shock ? 0.62 : 1) * (fem ? 1.05 : 1);
      const ix = cx + s * w * 0.04 + (ang ? -s * w * 0.06 : 0), iy = cy + hgt * 0.06;
      const gr = ctx.createLinearGradient(0, iy - irh, 0, iy + irh);
      gr.addColorStop(0, shade(o.eye, 0.35)); gr.addColorStop(0.45, shade(o.eye, 0.85)); gr.addColorStop(1, lighten(o.eye, 0.45));
      ctx.beginPath(); ctx.ellipse(ix, iy, ir, irh, 0, 0, Math.PI * 2); ctx.fillStyle = gr; ctx.fill();
      ctx.lineWidth = Math.max(2, ir * 0.09); ctx.strokeStyle = shade(o.eye, 0.25); ctx.stroke();
      // pupil
      ctx.beginPath(); ctx.ellipse(ix, iy + irh * 0.02, ir * 0.42, irh * 0.48, 0, 0, Math.PI * 2); ctx.fillStyle = shade(o.eye, 0.18); ctx.fill();
      // lower glow crescent
      ctx.beginPath(); ctx.ellipse(ix, iy + irh * 0.5, ir * 0.62, irh * 0.32, 0, 0, Math.PI); ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill();
      // highlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(ix - ir * 0.35, iy - irh * 0.4, ir * 0.34, irh * 0.24, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ix + ir * 0.4, iy + irh * 0.38, ir * 0.13, irh * 0.1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // upper lash line: heavy, thickest toward the outer corner, with a flick
      const lw = (fem ? 7.5 : 6.2) * E[3];
      ctx.beginPath(); ctx.moveTo(inner[0] - s * 2, inner[1] + 1); ctx.bezierCurveTo(inner[0] + s * w * 0.15, topY - lw * 0.3, outer[0] - s * w * 0.5, topY - hgt * 0.05 - lw * 0.3, outer[0] + s * lw * 0.9, outer[1] - lw * 0.6);
      ctx.lineTo(outer[0] + s * lw * (fem ? 1.8 : 1.1), outer[1] - lw * (fem ? 1.6 : 0.9));
      ctx.lineTo(outer[0] - s * w * 0.1, outer[1] + lw * 0.45);
      ctx.bezierCurveTo(outer[0] - s * w * 0.5, topY - hgt * 0.05 + lw * 0.55, inner[0] + s * w * 0.15, topY + lw * 0.55, inner[0], inner[1] + 2);
      ctx.closePath(); ctx.fillStyle = line; ctx.fill();
      if (fem) for (let k = 0; k < 2; k++) { ctx.beginPath(); const bx = outer[0] - s * w * (0.15 + k * 0.22), by = topY + hgt * 0.05 * k - 2; ctx.moveTo(bx, by); ctx.lineTo(bx + s * lw * 1.4, by - lw * 1.5); ctx.lineTo(bx - s * lw * 0.2, by + 2); ctx.fill(); }
      // lower lid: short stroke at the outer half
      ctx.beginPath(); ctx.moveTo(outer[0] - s * 1, outer[1] + 2); ctx.quadraticCurveTo(cx + s * w * 0.4, botY + 1, cx - s * w * 0.1, botY - 1);
      ctx.lineWidth = 2.4; ctx.strokeStyle = shade(line, 1.6); ctx.stroke();
      // double-lid crease
      ctx.beginPath(); ctx.moveTo(cx - s * w * 0.4, topY - hgt * 0.32); ctx.quadraticCurveTo(cx + s * w * 0.3, topY - hgt * 0.45, outer[0] - s * w * 0.05, outer[1] - hgt * 0.42);
      ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(80,40,40,0.55)'; ctx.stroke();
    } else {
      // closed: a downward lash arc
      ctx.beginPath(); ctx.moveTo(...inner); ctx.quadraticCurveTo(cx, cy + hgt * 0.45, outer[0] + s * 4, outer[1] - 2);
      ctx.lineWidth = 5.5; ctx.lineCap = 'round'; ctx.strokeStyle = line; ctx.stroke(); ctx.lineCap = 'butt';
    }
    // brows
    if (F.brows !== 'none') {
      const BW = { normal: [1, 4.5, 0.06], thin: [0.95, 2.6, 0.04], thick: [1.05, 8, 0.05], angled: [1.05, 5.5, -0.3], raised: [0.95, 4, 0.3] }[F.brows] || [1, 4.5, 0.06];
      let by = PY(1.684) - (F.brows === 'raised' ? 6 : 0) - (shock ? 9 : 0), bt = BW[2] + (ang ? -0.42 : 0) + (hurt ? 0.38 : 0) + (shock ? 0.1 : 0);
      const bl = w * 2.0 * BW[0], bx0 = cx - s * w * 0.95, bx1 = bx0 + s * bl;
      const y0 = by + Math.sin(-bt) * bl * 0.3 * -1 + (ang ? 5 : 0), y1 = by - Math.sin(bt) * bl * 0.6 * -1 - (hurt ? 0 : 0);
      ctx.beginPath(); ctx.moveTo(bx0, y0 + BW[1] * 0.5); ctx.quadraticCurveTo((bx0 + bx1) / 2, Math.min(y0, y1) - 5 - BW[1] * 0.3, bx1, y1 - 1);
      ctx.quadraticCurveTo((bx0 + bx1) / 2, Math.min(y0, y1) - 5 + BW[1] * 0.7, bx0, y0 + BW[1] * 1.4); ctx.closePath();
      ctx.fillStyle = hairD; ctx.fill();
    }
  }
  // nose: a small shadow wedge + tip
  ctx.fillStyle = 'rgba(170,95,85,0.55)';
  ctx.beginPath(); ctx.moveTo(PX(0.002), PY(1.635)); ctx.lineTo(PX(0.007), PY(1.617)); ctx.lineTo(PX(0.0), PY(1.615)); ctx.closePath(); ctx.fill();
  // mouth
  const my = PY(1.595), mx = PX(0.0);
  ctx.lineCap = 'round';
  const mouthOpen = (wd, ht, teeth) => {
    ctx.beginPath(); ctx.moveTo(mx - wd, my); ctx.quadraticCurveTo(mx, my - ht * 0.25, mx + wd, my); ctx.quadraticCurveTo(mx, my + ht * 1.5, mx - wd, my); ctx.closePath();
    ctx.fillStyle = '#5a1720'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#2a0a10'; ctx.stroke();
    if (teeth) { ctx.save(); ctx.clip(); ctx.fillStyle = '#ffffff'; ctx.fillRect(mx - wd, my - ht * 0.3, wd * 2, ht * 0.42); ctx.restore(); }
    ctx.beginPath(); ctx.ellipse(mx, my + ht * 0.9, wd * 0.45, ht * 0.28, 0, 0, Math.PI * 2); ctx.fillStyle = '#c4505a'; ctx.fill();
  };
  if (ex === 'angry') mouthOpen(24, 22, true);
  else if (ex === 'shock') mouthOpen(12, 20, false);
  else if (ex === 'talk') mouthOpen(13, 11, false);
  else if (ex === 'hurt') { mouthOpen(20, 10, true); }
  else {
    ctx.lineWidth = 3; ctx.strokeStyle = '#4a2224';
    const m = F.mouth;
    ctx.beginPath();
    if (m === 'smirk') { ctx.moveTo(mx - 14, my + 1); ctx.quadraticCurveTo(mx + 4, my + 4, mx + 17, my - 5); }
    else if (m === 'grin') { ctx.moveTo(mx - 20, my - 3); ctx.quadraticCurveTo(mx, my + 14, mx + 20, my - 3); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); }
    else if (m === 'frown') { ctx.moveTo(mx - 15, my + 4); ctx.quadraticCurveTo(mx, my - 4, mx + 15, my + 4); }
    else if (m === 'fang') { ctx.moveTo(mx - 16, my); ctx.quadraticCurveTo(mx, my + 5, mx + 16, my); }
    else { ctx.moveTo(mx - 12, my); ctx.quadraticCurveTo(mx, my + 2.5, mx + 12, my); }
    ctx.stroke();
    if (m === 'fang') { ctx.beginPath(); ctx.moveTo(mx + 5, my + 2); ctx.lineTo(mx + 9, my + 11); ctx.lineTo(mx + 12, my + 1.5); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke(); }
  }
  ctx.lineCap = 'butt';
  if (o.fem && ex === 'neutral' || ex === 'hurt') { // soft blush hatching
    ctx.strokeStyle = 'rgba(230,110,110,0.35)'; ctx.lineWidth = 2;
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(PX(0.05 * s) - 9 + k * 7, PY(1.625) + 5); ctx.lineTo(PX(0.05 * s) - 4 + k * 7, PY(1.625) - 5); ctx.stroke(); }
  }
  // marks
  const mk = F.marks; const glow = o.glow, scar = '#a85a50';
  const strokeLine = (pts, wd, col) => { ctx.beginPath(); ctx.moveTo(PX(pts[0][0]), PY(pts[0][1])); for (const p of pts.slice(1)) ctx.lineTo(PX(p[0]), PY(p[1])); ctx.lineWidth = wd; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt'; };
  if (mk === 'scar_eye') strokeLine([[0.025, 1.69], [0.035, 1.62]], 4, scar);
  if (mk === 'scar_cheek') strokeLine([[-0.058, 1.615], [-0.035, 1.6]], 4, scar);
  if (mk === 'scar_x') { strokeLine([[0.04, 1.625], [0.062, 1.6]], 4, scar); strokeLine([[0.04, 1.6], [0.062, 1.625]], 4, scar); }
  if (mk === 'tattoo_brow') for (const s of [-1, 1]) for (let k = 0; k < 3; k++) strokeLine([[0.02 * s, 1.7 + k * 0.006], [0.045 * s, 1.705 + k * 0.006]], 3, '#14101a');
  if (mk === 'tattoo_cheek') for (const s of [-1, 1]) for (let k = 0; k < 2; k++) strokeLine([[0.045 * s, 1.625 - k * 0.008], [0.068 * s, 1.628 - k * 0.008]], 4, o.accent);
  if (mk === 'tear_lines') for (const s of [-1, 1]) strokeLine([[0.034 * s, 1.638], [0.036 * s, 1.6], [0.04 * s, 1.585]], 4.5, glow);
  if (mk === 'face_paint') for (const s of [-1, 1]) { ctx.fillStyle = '#c01830'; ctx.beginPath(); ctx.moveTo(PX(0.03 * s), PY(1.64)); ctx.lineTo(PX(0.065 * s), PY(1.645)); ctx.lineTo(PX(0.06 * s), PY(1.615)); ctx.closePath(); ctx.fill(); }
  if (mk === 'bandage') { ctx.fillStyle = '#f4f0e6'; ctx.save(); ctx.translate(PX(-0.05), PY(1.615)); ctx.rotate(0.25); ctx.fillRect(-16, -8, 32, 16); ctx.strokeStyle = '#c8c0b0'; ctx.lineWidth = 1.5; ctx.strokeRect(-16, -8, 32, 16); ctx.restore(); }
  if (mk === 'freckles') { ctx.fillStyle = 'rgba(160,100,70,0.8)'; for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(PX(s * (0.035 + (k % 3) * 0.007)), PY(1.627 - Math.floor(k / 3) * 0.006), 2, 0, 7); ctx.fill(); } }
  if (mk === 'mole') { ctx.fillStyle = '#3a2420'; ctx.beginPath(); ctx.arc(PX(0.018), PY(1.588), 2.6, 0, 7); ctx.fill(); }
}
