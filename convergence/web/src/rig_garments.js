// Outfits for the v2 rig. Each outfit = (a) a per-face material plan for the kit body regions
// (tight cloth is the body surface recoloured, so it deforms perfectly) + (b) loose lofted
// garments fitted to the actual (shaped) body via cylindrical radius maps, skinned to the
// skeleton, with spring-bone chains for haori / coat tails / capes / sash ends.
import * as THREE from 'three';
import { GeoBuilder, loft, segDist } from './rig_geo.js';

// ---------------------------------------------------------------- fitting
// Radius map of a body part around a segment a->b: radius(t, angle). Angle 0 = +X(side) for
// limbs, front (+Z) at PI/2 for the torso (angle measured in the XZ plane: x=cos, z=sin).
class RadMap {
  constructor(pts, a, b, { tb = 24, ab = 24, t0 = -0.2, t1 = 1.2, up = [0, 0, 1] } = {}) {
    this.a = new THREE.Vector3(...a); this.b = new THREE.Vector3(...b); this.tb = tb; this.ab = ab; this.t0 = t0; this.t1 = t1;
    this.ax = this.b.clone().sub(this.a); this.L = this.ax.length(); this.ax.normalize();
    // basis: u ~ side (perpendicular to axis, near world X), v = ax x u
    const ref = Math.abs(this.ax.x) > 0.8 ? new THREE.Vector3(...up) : new THREE.Vector3(1, 0, 0);
    this.u = ref.clone().addScaledVector(this.ax, -ref.dot(this.ax)).normalize();
    this.v = new THREE.Vector3().crossVectors(this.u, this.ax).normalize();
    if (this.v.z < 0 && Math.abs(this.ax.y) > 0.8) this.v.negate();
    this.R = new Float32Array(tb * ab);
    const p = new THREE.Vector3();
    for (let i = 0; i < pts.length; i += 3) {
      p.set(pts[i], pts[i + 1], pts[i + 2]).sub(this.a);
      const t = p.dot(this.ax) / this.L; if (t < t0 || t > t1) continue;
      const x = p.dot(this.u), y = p.dot(this.v), r = Math.hypot(x, y);
      const ti = Math.min(tb - 1, Math.floor(((t - t0) / (t1 - t0)) * tb)), ai = Math.floor(((Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * ab) % ab;
      if (r > this.R[ti * ab + ai]) this.R[ti * ab + ai] = r;
    }
    // fill holes: angular then along t
    for (let ti = 0; ti < tb; ti++) for (let it = 0; it < 3; it++) for (let ai = 0; ai < ab; ai++) { const k = ti * ab + ai; if (!this.R[k]) { const l = this.R[ti * ab + (ai + ab - 1) % ab], r = this.R[ti * ab + (ai + 1) % ab]; this.R[k] = Math.max(l, r) * 0.98; } }
    for (let ai = 0; ai < ab; ai++) for (let ti = 1; ti < tb; ti++) { const k = ti * ab + ai; if (!this.R[k]) this.R[k] = this.R[(ti - 1) * ab + ai]; }
    for (let ai = 0; ai < ab; ai++) for (let ti = tb - 2; ti >= 0; ti--) { const k = ti * ab + ai; if (!this.R[k]) this.R[k] = this.R[(ti + 1) * ab + ai]; }
    // stray points (an arm or hand vertex tagged as torso) would make spikes: clamp each ring to its median
    for (let ti = 0; ti < tb; ti++) {
      const row = Array.from(this.R.subarray(ti * ab, ti * ab + ab)).sort((x, y) => x - y), cap = row[ab >> 1] * 1.6;
      for (let ai = 0; ai < ab; ai++) { const k = ti * ab + ai; if (this.R[k] > cap) this.R[k] = cap; }
    }
  }
  r(t, ang) {
    const ft = Math.max(0, Math.min(this.tb - 1.001, ((t - this.t0) / (this.t1 - this.t0)) * this.tb - 0.5));
    const fa = (((ang / (Math.PI * 2)) * this.ab - 0.5) % this.ab + this.ab) % this.ab;
    const t0 = Math.floor(ft), a0 = Math.floor(fa), dt = ft - t0, da = fa - a0, a1 = (a0 + 1) % this.ab;
    const g = (ti, ai) => this.R[ti * this.ab + ai];
    return (g(t0, a0) * (1 - da) + g(t0, a1) * da) * (1 - dt) + (g(t0 + 1, a0) * (1 - da) + g(t0 + 1, a1) * da) * dt;
  }
  // point at (t, angle, radius offset)
  at(t, ang, off = 0, mul = 1) { const r = this.r(t, ang) * mul + off; return this.a.clone().addScaledVector(this.ax, t * this.L).addScaledVector(this.u, Math.cos(ang) * r).addScaledVector(this.v, Math.sin(ang) * r); }
}

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const arr = (v) => [v.x, v.y, v.z];

// ---------------------------------------------------------------- outfit plans
// region material plans: (meshName, x,y,z) -> material key | null (hidden)
function plan(o) {
  return (x, y, z, name) => {
    const r = name.replace('body_', '');
    const f = o[r]; return typeof f === 'function' ? f(x, y, z) : f;
  };
}

// The context passed to outfit builders
// rig: the Rig (J(), addGeo, addBone, kitBaked), M: material keys
export function buildOutfit(id, rig, c) {
  const fem = c.body === 'f';
  const kit = rig.kitBaked(fem ? 'base_body_f' : 'base_body_m');
  const pts = (names) => { const out = []; for (const m of kit) if (names.includes(m.name)) out.push(...m.geo.attributes.position.array); return out; };
  const J = (b) => rig.J(b);
  const torsoPts = pts(['body_torso', 'body_neck']);
  const hipsY = J('hips').y, chestY = J('chest').y, neckY = J('neck').y;
  const torso = new RadMap(torsoPts, [0, 0.72 * hipsY, 0], [0, J('head').y, 0], { tb: 40, ab: 32, t0: 0, t1: 1 });
  const tOf = (y) => (y - torso.a.y) / torso.L;
  const limb = (s, a, b, names) => new RadMap(pts(names), arr(J(a + '.' + s)), arr(J(b + '.' + s)), { tb: 16, ab: 16, t0: -0.1, t1: 1.1 });
  const W = {}; // weight helpers
  // torso weights by height
  W.torso = (p) => {
    const y = p[1]; const w = {};
    const hy = hipsY, sy = J('spine').y, cy = chestY;
    if (y < hy) { w.hips = 1; } else if (y < sy) { const k = ss(hy, sy, y); w.hips = 1 - k * 0.5; w.spine = k * 0.5; } else if (y < cy) { const k = ss(sy, cy, y); w.spine = 1 - k * 0.6; w.chest = k * 0.6; w.hips = 0; } else { const k = ss(cy, cy + 0.08, y); w.chest = 1; w.spine = (1 - k) * 0.3; }
    if (y > neckY - 0.03) { const k = ss(neckY - 0.03, neckY + 0.05, y); w.neck = k; w.chest = (w.chest || 0) * (1 - k); }
    // shoulders: blend into the upper arms near the armpits
    for (const s of ['L', 'R']) { const d = segDist(p, arr(J('shoulder.' + s)), arr(J('upper_arm.' + s))); if (Math.abs(p[0]) > 0.11 && y > cy + 0.05) { const k = 1 - ss(0.02, 0.09, d); w['shoulder.' + s] = k * 0.6; } }
    return w;
  };
  const M = { prim: 'cloth_primary', sec: 'cloth_secondary', acc: 'cloth_accent', skin: 'skin' };
  const vNeck = (depth = 1.3, width = 0.45) => (x, y, z) => z > 0.02 && y > depth && Math.abs(x) < (y - depth) * width;
  let regions = { torso: M.prim, neck: M.skin, head: M.skin, hands: M.skin, upper_arms: M.prim, forearms: M.prim, thighs: M.prim, shins: M.prim, feet: M.sec };
  const parts = [];
  // make torso-wrapped pieces face away from (or, for linings, toward) the body axis
  const orientTorso = (b, inward) => {
    const P = b.P, I = b.I;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, c1 = I[i + 1] * 3, c2 = I[i + 2] * 3;
      const ux = P[c1] - P[a], uy = P[c1 + 1] - P[a + 1], uz = P[c1 + 2] - P[a + 2], vx = P[c2] - P[a], vy = P[c2 + 1] - P[a + 1], vz = P[c2 + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx;
      const cx = (P[a] + P[c1] + P[c2]) / 3, cz = (P[a + 2] + P[c1 + 2] + P[c2 + 2]) / 3;
      const out = nx * cx + nz * (cz - 0.0) > 0;
      if (out === !!inward) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
    }
  };
  // pieces wrapped around a limb: face away from (toward) the segment a-b
  const orientSeg = (b, inward, A, B) => {
    const P = b.P, I = b.I, ab = B.clone().sub(A), L2 = ab.lengthSq() || 1, c = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, c1 = I[i + 1] * 3, c2 = I[i + 2] * 3;
      const ux = P[c1] - P[a], uy = P[c1 + 1] - P[a + 1], uz = P[c1 + 2] - P[a + 2], vx = P[c2] - P[a], vy = P[c2 + 1] - P[a + 1], vz = P[c2 + 2] - P[a + 2];
      const n = new THREE.Vector3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      c.set((P[a] + P[c1] + P[c2]) / 3, (P[a + 1] + P[c1 + 1] + P[c2 + 1]) / 3, (P[a + 2] + P[c1 + 2] + P[c2 + 2]) / 3);
      const t = Math.max(0, Math.min(1, q.copy(c).sub(A).dot(ab) / L2)); q.copy(A).addScaledVector(ab, t);
      const out = n.dot(c.sub(q)) > 0;
      if (out === !!inward) { const tt = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = tt; }
    }
  };
  const add = (b, mat, o = {}) => { if (o.orient) orientTorso(b, o.orient === 'in'); if (o.seg) orientSeg(b, o.segIn, o.seg[0], o.seg[1]); rig.addGeo(b, mat, o); parts.push(b); };

  // ---------- pieces ----------
  // hakama: two pleated, flared legs + waist band. colour = cloth key
  const hakama = (mat, { flare = 1, len = 1 } = {}) => {
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1;
      const thigh = J('thigh.' + s), knee = J('shin.' + s), ankle = J('foot.' + s);
      const rings = [];
      const N = 9;
      for (let i = 0; i <= N; i++) {
        const t = i / N; // 0 waist -> 1 ankle
        const y = THREE.MathUtils.lerp(hipsY + 0.06, ankle.y - 0.02 + (1 - len) * 0.4, t);
        const cx = THREE.MathUtils.lerp(sg * 0.055, (thigh.x + ankle.x) / 2 + sg * 0.025 * flare, Math.min(1, t * 1.6));
        const rx = (0.13 + 0.07 * t * flare) * (rig.shape.S.hips[0]) * (i === 0 ? 0.9 : 1), rz = (0.125 + 0.06 * t * flare) * rig.shape.S.hips[2];
        const kneeK = ss(0.35, 0.75, t);
        const w = (p) => { const ww = {}; ww.hips = 1 - ss(0.0, 0.45, t); ww['thigh.' + s] = ss(0.0, 0.45, t) * (1 - kneeK * 0.35); ww['shin.' + s] = kneeK * 0.35; return ww; };
        rings.push({ c: [cx, y, 0.005], rx, rz, w, prof: (a) => 1 + 0.06 * Math.max(0, Math.sin(a * 6)) * t + (Math.sin(a) > 0 ? 0.02 : 0), ow: 1 });
      }
      add(loft(rings, { seg: 20, flip: true }), mat);
      // inner lining visible at the hem
      const r0 = rings[N], r1 = { ...rings[N], c: [r0.c[0], r0.c[1] + 0.06, r0.c[2]], rx: r0.rx * 0.93, rz: r0.rz * 0.93 };
      add(loft([r0, r1].map((r) => ({ ...r, rx: r.rx * 0.97, rz: r.rz * 0.97 })), { seg: 20, flip: false }), mat, { noOutline: true });
    }
  };
  // belt/obi band around the waist
  const obi = (mat, y0 = hipsY + 0.03, h = 0.09, off = 0.012) => {
    const rings = [0, 1].map((k) => { const y = y0 + h * k; const t = tOf(y); return { c: [0, y, 0], rx: 1, rz: 1, w: W.torso, prof: (a) => 1 }; });
    const b = new GeoBuilder(); const seg = 28;
    const ids = [];
    for (const [k, y] of [[0, y0], [1, y0 + h]]) { const row = []; for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; const p = torso.at(tOf(y), a, off + 0.006 * (1 - k)); row.push(b.vert(arr(p), W.torso(arr(p)))); } ids.push(row); }
    for (let i = 0; i < seg; i++) { const i2 = (i + 1) % seg; b.quad(ids[0][i], ids[0][i2], ids[1][i2], ids[1][i]); }
    add(b, mat, { orient: 'out' });
  };
  // torso shell (open-front coats etc): from yTop to yBot, angles excluding the front gap
  const shell = (mat, yTop, yBot, { off = 0.012, gap = 0, flare = 0, rows = 10, seg = 28, wFn = null, belowHips = null, outline = 1 } = {}) => {
    const b = new GeoBuilder(); const ids = [];
    const a0 = Math.PI / 2 + gap, a1 = Math.PI / 2 + Math.PI * 2 - gap;
    for (let r = 0; r <= rows; r++) {
      const y = THREE.MathUtils.lerp(yTop, yBot, r / rows); const row = [];
      const below = Math.max(0, hipsY + 0.02 - y);
      for (let i = 0; i <= seg; i++) {
        const a = THREE.MathUtils.lerp(a0, a1, i / seg);
        const yy = Math.max(y, hipsY - 0.02);
        let p = torso.at(tOf(yy), a, off + below * flare * (0.7 + 0.3 * Math.abs(Math.cos(a))));
        p.y = y; if (y < yy) { const k = (yy - y); p.x += Math.cos(a) * k * flare * 0.6; p.z += Math.sin(a) * k * flare * 0.5; }
        const w = wFn ? wFn(arr(p), a, y) : W.torso(arr(p));
        row.push(b.vert(arr(p), w, null, outline, [i / seg, r / rows]));
      }
      ids.push(row);
    }
    for (let r = 0; r < rows; r++) for (let i = 0; i < seg; i++) b.quad(ids[r][i], ids[r + 1][i], ids[r + 1][i + 1], ids[r][i + 1]);
    return b;
  };
  // spring chains for long cloth: returns weight fn that maps (p, angle, y) to chain bones below the hips
  const chainSet = (prefix, yTop, yBot, sides = ['B', 'L', 'R'], n = 3) => {
    const chains = {};
    for (const sd of sides) {
      const a = sd === 'B' ? -Math.PI / 2 : sd === 'L' ? Math.PI * 0.12 : Math.PI * 0.88; // back, left-front, right-front (angle: x=cos, z=sin)
      const pTop = torso.at(tOf(hipsY), a, 0.05);
      const list = [];
      for (let i = 0; i < n; i++) {
        const y0 = THREE.MathUtils.lerp(yTop, yBot, i / n), y1 = THREE.MathUtils.lerp(yTop, yBot, (i + 1) / n);
        const nm = `${prefix}_${sd}${i}`;
        rig.addBone(nm, i === 0 ? 'hips' : `${prefix}_${sd}${i - 1}`, [pTop.x * (1 + i * 0.08), y0, pTop.z * (1 + i * 0.08)], [pTop.x * (1 + (i + 1) * 0.08), y1, pTop.z * (1 + (i + 1) * 0.08)]);
        list.push({ nm, y0, y1 });
      }
      chains[sd] = { a, list };
      rig.springs.push({ bones: list.map((l) => l.nm), stiff: 0.06, damp: 0.86, grav: 0.4, kind: 'cloth', collide: true });
    }
    return (p, ang, y) => {
      if (y > yTop) return W.torso(p);
      const w = {};
      const k0 = ss(yTop, yTop - 0.08, y);
      const base = W.torso([p[0], yTop, p[2]]); for (const [b, x] of Object.entries(base)) w[b] = x * (1 - k0);
      // angular blend between the chains
      const ws = {}; let tot = 0;
      for (const [sd, c] of Object.entries(chains)) { let d = Math.abs(((ang - c.a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI); const x = Math.max(0, 1 - d / 1.9) ** 2; ws[sd] = x; tot += x; }
      for (const [sd, c] of Object.entries(chains)) {
        const x = tot ? ws[sd] / tot : 1 / 3;
        // along the chain
        for (let i = 0; i < c.list.length; i++) {
          const l = c.list[i]; const mid = (l.y0 + l.y1) / 2, span = (l.y0 - l.y1);
          const kk = Math.max(0, 1 - Math.abs(y - mid) / span);
          if (kk > 0) w[l.nm] = (w[l.nm] || 0) + x * kk * k0;
        }
        if (y < c.list[c.list.length - 1].y1 + 0.001) w[c.list[c.list.length - 1].nm] = (w[c.list[c.list.length - 1].nm] || 0) + x * k0;
      }
      return w;
    };
  };
  // wide kimono sleeve along the arm
  const sleeve = (s, mat, { r0 = 1.35, r1 = 2.3, droop = 0.09, len = 1.0, off = 0.01 } = {}) => {
    const ua = limb(s, 'upper_arm', 'forearm', ['body_upper_arms']);
    const sp = J('upper_arm.' + s), el = J('forearm.' + s), wr = J('hand.' + s);
    const dirU = el.clone().sub(sp).normalize(), Lu = el.distanceTo(sp), Lf = wr.distanceTo(el);
    const down = new THREE.Vector3(0, -1, 0).addScaledVector(dirU, dirU.y).normalize();
    const side = new THREE.Vector3().crossVectors(dirU, down).normalize();
    const rings = []; const N = 7;
    const total = Lu + Lf * len;
    for (let i = 0; i <= N; i++) {
      const d = (i / N) * total - 0.03;
      const t = d / total;
      const c = sp.clone().addScaledVector(dirU, d);
      const rb = Math.max(0.045, ua.r(Math.min(1, d / Lu), 0)) ;
      const rr = rb * THREE.MathUtils.lerp(r0, r1, ss(0, 1, t)) + off;
      const dr = droop * ss(0.25, 1, t);
      const kF = ss(0.8, 1.15, d / Lu) * 0.55;
      const w = (p) => { const ww = {}; ww['upper_arm.' + s] = 1 - kF; ww['forearm.' + s] = kF; if (d < 0.05) { ww['shoulder.' + s] = 0.3; } return ww; };
      rings.push({ c: arr(c.clone().addScaledVector(down, dr * 0.5)), rx: rr, rz: rr + dr * 0.55, u: arr(side), v: arr(down), w });
    }
    const b = loft(rings, { seg: 16, flip: s === 'R' });
    const segAB = [sp.clone(), sp.clone().addScaledVector(dirU, total)];
    add(b, mat, { seg: segAB });
    // inner lining (other side) so the open cuff isn't see-through
    const bi = loft(rings.slice(-3).map((r) => ({ ...r, rx: r.rx * 0.95, rz: r.rz * 0.95 })), { seg: 16, flip: s !== 'R' });
    add(bi, mat, { noOutline: true, seg: segAB, segIn: true });
  };
  // kimono lapels: band from the back of the neck over the shoulder to the crossing point
  const lapel = (mat, { width = 0.04, off = 0.008, cross = 1.17, under = false, depthMul = 1 } = {}) => {
    for (const s of under ? [1, -1] : [-1, 1]) { // character's right lapel goes under (drawn first, flatter)
      const b = new GeoBuilder(); const N = 18; const rows = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        // path: back of neck -> side of neck -> down the chest to the far side of the waist
        let y, ang;
        if (t < 0.35) { const k = t / 0.35; y = neckY + 0.025 - k * 0.03; ang = THREE.MathUtils.lerp(-Math.PI / 2, Math.PI / 2 - s * 0.9, k); }
        else { const k = (t - 0.35) / 0.65; y = THREE.MathUtils.lerp(neckY - 0.005, cross, k); ang = THREE.MathUtils.lerp(Math.PI / 2 - s * 0.9, Math.PI / 2 + s * 0.42, k ** 1.2); }
        const tt = tOf(y);
        const row = [];
        for (const e of [-1, 1]) {
          const yy = y + e * width * 0.5 * (t < 0.35 ? 1 : 0.6);
          const aa = ang + (t < 0.35 ? 0 : e * s * width * 2.2);
          const p = torso.at(tOf(yy), aa, off * depthMul + (s > 0 ? 0.003 : 0));
          row.push(b.vert(arr(p), W.torso(arr(p)), null, 0.8));
        }
        rows.push(row);
      }
      for (let i = 0; i < N; i++) b.quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]);
      add(b, mat, { outlineScale: 0.7, orient: 'out' });
    }
  };
  // standing collar ring around the neck
  const collar = (mat, { h = 0.07, open = 0.5, off = 0.012, flare = 0.02 } = {}) => {
    const b = new GeoBuilder(); const seg = 24, ids = [];
    const a0 = Math.PI / 2 + open, a1 = Math.PI / 2 + Math.PI * 2 - open;
    for (const k of [0, 1]) {
      const y = neckY - 0.02 + h * k; const row = [];
      for (let i = 0; i <= seg; i++) { const a = THREE.MathUtils.lerp(a0, a1, i / seg); const p = torso.at(tOf(Math.min(y, J('head').y - 0.01)), a, off + flare * k); p.y = y; row.push(b.vert(arr(p), { neck: 0.3 + 0.5 * k, chest: 0.7 - 0.5 * k })); }
      ids.push(row);
    }
    for (let i = 0; i < seg; i++) b.quad(ids[0][i], ids[0][i + 1], ids[1][i + 1], ids[1][i]);
    add(b, mat, { orient: 'out' });
    // inside face
    const bi = new GeoBuilder(); const ii = [];
    for (const k of [0, 1]) { const y = neckY - 0.02 + h * k; const row = []; for (let i = 0; i <= seg; i++) { const a = THREE.MathUtils.lerp(a0, a1, i / seg); const p = torso.at(tOf(Math.min(y, J('head').y - 0.01)), a, off + flare * k - 0.004); p.y = y; row.push(bi.vert(arr(p), { neck: 0.3 + 0.5 * k, chest: 0.7 - 0.5 * k })); } ii.push(row); }
    for (let i = 0; i < seg; i++) bi.quad(ii[0][i], ii[1][i], ii[1][i + 1], ii[0][i + 1]);
    add(bi, mat, { noOutline: true, orient: 'in' });
  };
  // long coat / haori: shoulders -> hem, open front, tails on spring chains; optional lining
  const coat = (mat, { hem = 0.45, gap = 0.22, flare = 0.55, lining = null, off = 0.02, prefix = 'coat' } = {}) => {
    const wf = chainSet(prefix, hipsY - 0.02, hem, ['B', 'L', 'R'], 3);
    const top = neckY - 0.03;
    add(shell(mat, top, hem, { off, gap, flare, rows: 14, seg: 30, wFn: wf }), mat, { orient: 'out' });
    add(shellInv(lining || mat, top - 0.01, hem, off - 0.006, gap + 0.01, flare, wf), lining || mat, { noOutline: true, orient: 'in' });
  };
  const shellInv = (mat, top, hem, off, gap, flare, wf) => { const b = shell(mat, top, hem, { off, gap, flare, rows: 14, seg: 30, wFn: wf, outline: 0 }); for (let i = 0; i < b.I.length; i += 3) { const t = b.I[i + 1]; b.I[i + 1] = b.I[i + 2]; b.I[i + 2] = t; } return b; };
  // short cape over the shoulders and back
  const cape = (mat, { hem = 0.95, prefix = 'cape' } = {}) => {
    const wf = chainSet(prefix, chestY + 0.05, hem, ['B'], 3);
    const wfa = (p, a, y) => wf(p, -Math.PI / 2, y);
    const b = shell(mat, neckY - 0.01, hem, { off: 0.045, gap: 1.0, flare: 0.25, rows: 12, seg: 22, wFn: wfa });
    // widen the cape outward below the shoulders
    for (let i = 0; i < b.count; i++) { const y = b.P[i * 3 + 1]; const k = ss(neckY, chestY, y); b.P[i * 3] *= 1 + 0.35 * k; b.P[i * 3 + 2] -= 0.03 * k; }
    add(b, mat, { orient: 'out' });
    const bi = shellInv(mat, neckY - 0.012, hem, 0.04, 1.0, 0.25, wfa); for (let i = 0; i < bi.count; i++) { const y = bi.P[i * 3 + 1]; const k = ss(neckY, chestY, y); bi.P[i * 3] *= 1 + 0.35 * k; bi.P[i * 3 + 2] -= 0.03 * k; }
    add(bi, mat, { noOutline: true, orient: 'in' });
  };
  // flat cross decal (rigid on the chest)
  const crossDecal = (mat, x, y, size = 0.06) => {
    const b = new GeoBuilder();
    const p0 = torso.at(tOf(y), Math.atan2(1, x / 0.12) , 0.014);
    const add2 = (w, h, dx, dy) => { const c = [p0.x + dx, p0.y + dy, p0.z]; const i0 = b.vert([c[0] - w, c[1] - h, c[2]], W.torso(c)), i1 = b.vert([c[0] + w, c[1] - h, c[2]], W.torso(c)), i2 = b.vert([c[0] + w, c[1] + h, c[2]], W.torso(c)), i3 = b.vert([c[0] - w, c[1] + h, c[2]], W.torso(c)); b.quad(i0, i1, i2, i3); };
    add2(size * 0.14, size * 0.5, 0, 0); add2(size * 0.4, size * 0.13, 0, size * 0.14);
    add(b, mat, { noOutline: true, orient: 'out' });
  };

  // ---------- outfits ----------
  const R = { m: M };
  switch (id) {
    case 'outfit_none': break; // VRM casual: the model's own clothes
    case 'outfit_casual': {
      regions = { ...regions, torso: (x, y, z) => (vNeck(1.36, 0.35)(x, y, z) ? M.skin : 'shirt'), upper_arms: 'shirt', forearms: M.skin, thighs: 'trousers', shins: 'trousers', feet: 'shoes' };
      collar('shirt', { h: 0.035, open: 0.45, flare: 0.015 });
      const tie = new GeoBuilder(); { const top = torso.at(tOf(neckY - 0.04), Math.PI / 2, 0.016), bot = torso.at(tOf(chestY - 0.06), Math.PI / 2, 0.018); const w0 = 0.016, w1 = 0.03; const ids = [tie.vert([top.x - w0, top.y, top.z], W.torso(arr(top))), tie.vert([top.x + w0, top.y, top.z], W.torso(arr(top))), tie.vert([bot.x + w1, bot.y, bot.z], W.torso(arr(bot))), tie.vert([bot.x, bot.y - 0.04, bot.z], W.torso(arr(bot))), tie.vert([bot.x - w1, bot.y, bot.z], W.torso(arr(bot)))]; tie.quad(ids[0], ids[4], ids[2], ids[1]); tie.tri(ids[4], ids[3], ids[2]); }
      add(tie, 'tie', { noOutline: true, orient: 'out' });
      obi('trousers', hipsY - 0.02, 0.05, 0.008);
      break;
    }
    case 'outfit_quincy_uniform': case 'outfit_quincy_sternritter': {
      const st = id === 'outfit_quincy_sternritter';
      regions = { ...regions, torso: M.prim, upper_arms: M.prim, forearms: M.prim, thighs: M.prim, shins: (x, y, z) => (y < J('shin.L').y - 0.12 ? 'boots' : M.prim), feet: 'boots' };
      collar(M.prim, { h: 0.085, open: 0.32, flare: 0.03 });
      if (st) coat(M.prim, { hem: 0.2, gap: 0.28, flare: 0.6, off: 0.022, prefix: 'coat' });
      else add(shell(M.prim, hipsY + 0.02, J('shin.L').y + 0.05, { off: 0.03, gap: 0.3, flare: 0.5, rows: 10, seg: 28, wFn: chainSet('coat', hipsY, J('shin.L').y + 0.05, ['B', 'L', 'R'], 2) }), M.prim, { orient: 'out' });
      cape(M.prim, { hem: st ? 0.55 : hipsY - 0.05 });
      obi('quincy_belt', hipsY + 0.02, 0.04, 0.014);
      // accent stripe down the front and crosses
      const strip = new GeoBuilder(); { const ids = []; for (let i = 0; i <= 8; i++) { const y = THREE.MathUtils.lerp(neckY - 0.03, hipsY + 0.03, i / 8); const p = torso.at(tOf(y), Math.PI / 2 - 0.12, 0.014), q = torso.at(tOf(y), Math.PI / 2 - 0.2, 0.014); ids.push([strip.vert(arr(p), W.torso(arr(p))), strip.vert(arr(q), W.torso(arr(q)))]); } for (let i = 0; i < 8; i++) strip.quad(ids[i][0], ids[i + 1][0], ids[i + 1][1], ids[i][1]); }
      add(strip, 'accentflat', { noOutline: true, orient: 'out' });
      crossDecal('accentflat', 0.07, chestY + 0.12, 0.07);
      if (st) { // hood folded at the back of the neck
        const hood = new GeoBuilder(); const rows = []; for (let r = 0; r <= 4; r++) { const row = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10 - 0.5) * 2.2; const p = torso.at(tOf(neckY + 0.02 - r * 0.035), a, 0.06 + 0.02 * Math.sin(r / 4 * Math.PI)); row.push(hood.vert(arr(p), { neck: 0.4, chest: 0.6 })); } rows.push(row); } for (let r = 0; r < 4; r++) for (let i = 0; i < 10; i++) hood.quad(rows[r][i], rows[r + 1][i], rows[r + 1][i + 1], rows[r][i + 1]); add(hood, M.prim, { orient: 'out' });
      }
      break;
    }
    case 'outfit_arrancar': case 'outfit_arrancar_open': {
      const open = id === 'outfit_arrancar_open';
      regions = { ...regions, torso: open ? (x, y, z) => (z > 0.02 && y > hipsY + 0.08 && Math.abs(x) < 0.03 + (y - hipsY - 0.08) * 0.55 ? M.skin : M.prim) : M.prim, upper_arms: M.prim, forearms: M.prim, feet: 'sandal' };
      hakama(M.prim, { flare: 1.1 });
      obi(M.sec, hipsY + 0.0, 0.085, 0.022);
      collar(M.prim, { h: open ? 0.06 : 0.075, open: open ? 0.62 : 0.45, flare: 0.04 });
      if (open) { // lapel edges (black lining) along the open front
        const ed = new GeoBuilder(); for (const s of [-1, 1]) { const ids = []; for (let i = 0; i <= 10; i++) { const y = THREE.MathUtils.lerp(neckY - 0.01, hipsY + 0.08, i / 10); const xw = 0.03 + (y - hipsY - 0.08) * 0.55; const a = Math.PI / 2 - s * Math.asin(Math.min(0.95, xw / 0.14)); const p = torso.at(tOf(y), a, 0.012), q = torso.at(tOf(y), a - s * 0.12, 0.012); ids.push([ed.vert(arr(p), W.torso(arr(p))), ed.vert(arr(q), W.torso(arr(q)))]); } for (let i = 0; i < 10; i++) { if (s > 0) ed.quad(ids[i][0], ids[i + 1][0], ids[i + 1][1], ids[i][1]); else ed.quad(ids[i][0], ids[i][1], ids[i + 1][1], ids[i + 1][0]); } }
        add(ed, M.sec, { noOutline: true, orient: 'out' });
      }
      // jacket skirt to mid-thigh over the hakama
      add(shell(M.prim, hipsY + 0.05, hipsY - 0.24, { off: 0.04, gap: open ? 0.35 : 0.06, flare: 0.4, rows: 4, seg: 28 }), M.prim, { orient: 'out' });
      sleeve('L', M.prim, { r0: 1.2, r1: 1.6, droop: 0.03, len: 0.95 }); sleeve('R', M.prim, { r0: 1.2, r1: 1.6, droop: 0.03, len: 0.95 });
      // sash tails hanging on the left hip
      rig.addBone('sash_0', 'hips', [0.14, hipsY + 0.02, 0.06], [0.15, hipsY - 0.2, 0.07]); rig.addBone('sash_1', 'sash_0', [0.15, hipsY - 0.2, 0.07], [0.16, hipsY - 0.44, 0.08]);
      rig.springs.push({ bones: ['sash_0', 'sash_1'], stiff: 0.05, damp: 0.85, grav: 0.5, kind: 'cloth', collide: true });
      const tail = new GeoBuilder(); { const rows = []; for (let i = 0; i <= 6; i++) { const t = i / 6; const y = hipsY + 0.02 - t * 0.48; const w = { [t < 0.5 ? 'sash_0' : 'sash_1']: 1 }; if (t < 0.08) { w.hips = 1; delete w.sash_0; } rows.push([tail.vert([0.12, y, 0.08 + t * 0.02], w), tail.vert([0.19, y, 0.05 + t * 0.02], w)]); } for (let i = 0; i < 6; i++) tail.quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]); }
      add(tail, M.sec + '_ds', {});
      break;
    }
    default: { // shihakusho family
      const haori = id === 'outfit_captain_haori', tensa = id === 'outfit_tensa_coat';
      regions = { ...regions, torso: (x, y, z) => (vNeck(chestY - 0.02, 0.62)(x, y, z) ? M.skin : M.prim), feet: 'tabi' };
      hakama(M.prim);
      obi(tensa ? M.prim : 'obi', hipsY + 0.02, 0.075, 0.02);
      lapel('juban', { width: 0.05, off: 0.006, cross: chestY - 0.03, depthMul: 1 });
      lapel(M.prim, { width: 0.032, off: 0.011, cross: chestY - 0.06, depthMul: 1 });
      if (!tensa) { sleeve('L', M.prim); sleeve('R', M.prim); }
      else { sleeve('L', M.prim, { r0: 1.15, r1: 1.5, droop: 0.02, len: 1.0 }); sleeve('R', M.prim, { r0: 1.15, r1: 1.5, droop: 0.02, len: 1.0 }); }
      if (haori) { coat(M.sec, { hem: J('shin.L').y - 0.08, gap: 0.3, flare: 0.5, off: 0.03, prefix: 'haori' }); sleeve('L', M.sec, { r0: 1.55, r1: 2.6, droop: 0.12, len: 0.9, off: 0.02 }); sleeve('R', M.sec, { r0: 1.55, r1: 2.6, droop: 0.12, len: 0.9, off: 0.02 }); }
      if (tensa) coat(M.prim, { hem: 0.12, gap: 0.12, flare: 0.75, off: 0.032, prefix: 'coat', lining: 'lining' });
      break;
    }
  }
  // accessories that are cloth
  const accs = c.accessories || [];
  if (accs.includes('acc_cape')) cape(M.acc, { hem: hipsY - 0.12, prefix: 'acape' });
  if (accs.includes('acc_scarf')) {
    collar('scarf', { h: 0.05, open: 0.0, off: 0.035, flare: 0.01 });
    const top = torso.at(tOf(neckY), -Math.PI / 2 + 0.3, 0.05);
    rig.addBone('scarf_0', 'chest', arr(top), [top.x + 0.02, top.y - 0.25, top.z - 0.04]); rig.addBone('scarf_1', 'scarf_0', [top.x + 0.02, top.y - 0.25, top.z - 0.04], [top.x + 0.04, top.y - 0.5, top.z - 0.06]);
    rig.springs.push({ bones: ['scarf_0', 'scarf_1'], stiff: 0.04, damp: 0.88, grav: 0.4, kind: 'cloth', collide: true });
    const tb = new GeoBuilder(); const rows = []; for (let i = 0; i <= 6; i++) { const t = i / 6; const w = t < 0.1 ? { chest: 1 } : { [t < 0.5 ? 'scarf_0' : 'scarf_1']: 1 }; const y = top.y - t * 0.5; rows.push([tb.vert([top.x - 0.035 + t * 0.04, y, top.z - 0.01 - t * 0.06], w), tb.vert([top.x + 0.035 + t * 0.04, y, top.z - 0.01 - t * 0.06], w)]); }
    for (let i = 0; i < 6; i++) tb.quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]);
    add(tb, 'scarf_ds');
  }
  return plan(regions);
}
