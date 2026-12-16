// Geometry helpers for generated, skinned character parts (garments, hair extras, decals).
import * as THREE from 'three';

// Accumulates skinned triangles. Weights are given by bone NAME; finalize() maps them to the
// character skeleton's bone indices.
export class GeoBuilder {
  constructor() { this.P = []; this.N = []; this.ON = []; this.OW = []; this.W = []; this.UV = []; this.I = []; }
  get count() { return this.P.length / 3; }
  // v: [x,y,z], w: {bone: weight}, n: normal (optional), on: outline normal, ow: outline width
  vert(v, w, n = null, ow = 1, uv = null, on = null) {
    this.P.push(v[0], v[1], v[2]);
    this.N.push(...(n || [0, 1, 0])); this.ON.push(...(on || n || [0, 1, 0])); this.OW.push(ow); this.W.push(w); this.UV.push(...(uv || [0, 0]));
    return this.P.length / 3 - 1;
  }
  tri(a, b, c) { this.I.push(a, b, c); }
  quad(a, b, c, d) { this.I.push(a, b, c, a, c, d); }
  // append another builder
  add(g) { const o = this.count; this.P.push(...g.P); this.N.push(...g.N); this.ON.push(...g.ON); this.OW.push(...g.OW); this.W.push(...g.W); this.UV.push(...g.UV); for (const i of g.I) this.I.push(i + o); return this; }
  finalize(boneIndex, { computeNormals = true, smoothOutline = true } = {}) {
    const n = this.count, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setIndex(this.I);
    if (computeNormals) g.computeVertexNormals(); else g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const e = Object.entries(this.W[i]).filter(([b, x]) => x > 0.001 && boneIndex[b] !== undefined).sort((a, b) => b[1] - a[1]).slice(0, 4);
      let s = 0; for (const [, x] of e) s += x; if (!s) { si[i * 4] = boneIndex.hips ?? 0; sw[i * 4] = 1; continue; }
      e.forEach(([b, x], k) => { si[i * 4 + k] = boneIndex[b]; sw[i * 4 + k] = x / s; });
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.UV, 2));
    g.setAttribute('outlineWidth', new THREE.Float32BufferAttribute(this.OW, 1));
    if (smoothOutline) g.setAttribute('outlineNormal', smoothNormals(g));
    else g.setAttribute('outlineNormal', g.attributes.normal.clone());
    return g;
  }
}

// averaged normals across coincident positions (so hard edges don't split the outline hull)
export function smoothNormals(g) {
  const p = g.attributes.position, nrm = g.attributes.normal, n = p.count, map = new Map(), acc = [];
  const key = (i) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
  const ids = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = key(i); let id = map.get(k); if (id === undefined) { id = acc.length / 3; map.set(k, id); acc.push(0, 0, 0); } ids[i] = id; acc[id * 3] += nrm.getX(i); acc[id * 3 + 1] += nrm.getY(i); acc[id * 3 + 2] += nrm.getZ(i); }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const id = ids[i]; const x = acc[id * 3], y = acc[id * 3 + 1], z = acc[id * 3 + 2], l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l; }
  return new THREE.BufferAttribute(out, 3);
}

// distance from point to segment
export function segDist(p, a, b) {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
  const l2 = abx * abx + aby * aby + abz * abz || 1e-9;
  let t = ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby + (p[2] - a[2]) * abz) / l2; t = Math.max(0, Math.min(1, t));
  const x = a[0] + abx * t - p[0], y = a[1] + aby * t - p[1], z = a[2] + abz * t - p[2];
  return Math.sqrt(x * x + y * y + z * z);
}

// Lofted tube: rings = [{c:[x,y,z], rx, rz, w:{bone:wt}, ow?, prof?(a)->r mult}], each ring is an ellipse in the XZ
// plane (or along `axis` per ring: {u,v} basis). Returns builder.
export function loft(rings, { seg = 16, closeTop = false, closeBottom = false, open = null, flip = false, arc = [0, Math.PI * 2] } = {}) {
  const g = new GeoBuilder();
  const full = Math.abs(arc[1] - arc[0] - Math.PI * 2) < 1e-6;
  const cols = full ? seg : seg + 1;
  const idx = [];
  rings.forEach((r, ri) => {
    const row = [];
    const u = r.u || [1, 0, 0], v = r.v || [0, 0, 1];
    for (let i = 0; i < cols; i++) {
      const a = arc[0] + (arc[1] - arc[0]) * (i / seg);
      const m = r.prof ? r.prof(a, ri) : 1;
      const ca = Math.cos(a) * r.rx * m, sa = Math.sin(a) * r.rz * m;
      const p = [r.c[0] + u[0] * ca + v[0] * sa, r.c[1] + u[1] * ca + v[1] * sa, r.c[2] + u[2] * ca + v[2] * sa];
      const w = typeof r.w === 'function' ? r.w(p, a) : r.w;
      row.push(g.vert(p, w, null, r.ow ?? 1, [i / seg, ri / (rings.length - 1)]));
    }
    idx.push(row);
  });
  for (let ri = 0; ri < rings.length - 1; ri++) for (let i = 0; i < seg; i++) {
    const i2 = full ? (i + 1) % seg : i + 1;
    const a = idx[ri][i], b = idx[ri][i2], c = idx[ri + 1][i2], d = idx[ri + 1][i];
    if (flip) g.quad(a, b, c, d); else g.quad(a, d, c, b);
  }
  const cap = (row, r, up) => {
    const c = g.vert(r.c, typeof r.w === 'function' ? r.w(r.c, 0) : r.w, null, 0);
    for (let i = 0; i < seg; i++) { const i2 = (i + 1) % seg; if (up !== flip) g.tri(c, row[i], row[i2]); else g.tri(c, row[i2], row[i]); }
  };
  if (closeTop && full) cap(idx[idx.length - 1], rings[rings.length - 1], true);
  if (closeBottom && full) cap(idx[0], rings[0], false);
  return g;
}

// Thicken an open sheet builder: duplicates with inward offset and stitches borders (for capes/coats).
export function thicken(g, t = 0.006) {
  const tmp = new THREE.BufferGeometry(); tmp.setAttribute('position', new THREE.Float32BufferAttribute(g.P, 3)); tmp.setIndex(g.I); tmp.computeVertexNormals();
  const nn = tmp.attributes.normal, n = g.count, out = new GeoBuilder();
  for (let i = 0; i < n; i++) out.vert([g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]], g.W[i], null, g.OW[i], [g.UV[i * 2], g.UV[i * 2 + 1]]);
  for (let i = 0; i < n; i++) out.vert([g.P[i * 3] - nn.getX(i) * t, g.P[i * 3 + 1] - nn.getY(i) * t, g.P[i * 3 + 2] - nn.getZ(i) * t], g.W[i], null, g.OW[i], [g.UV[i * 2], g.UV[i * 2 + 1]]);
  for (let i = 0; i < g.I.length; i += 3) { out.tri(g.I[i], g.I[i + 1], g.I[i + 2]); out.tri(g.I[i] + n, g.I[i + 2] + n, g.I[i + 1] + n); }
  // border edges
  const ec = new Map();
  for (let i = 0; i < g.I.length; i += 3) for (let k = 0; k < 3; k++) { const a = g.I[i + k], b = g.I[i + (k + 1) % 3]; const key = a < b ? a + '_' + b : b + '_' + a; ec.set(key, (ec.get(key) || 0) + 1); }
  for (let i = 0; i < g.I.length; i += 3) for (let k = 0; k < 3; k++) { const a = g.I[i + k], b = g.I[i + (k + 1) % 3]; const key = a < b ? a + '_' + b : b + '_' + a; if (ec.get(key) === 1) out.quad(a, a + n, b + n, b); }
  return out;
}
