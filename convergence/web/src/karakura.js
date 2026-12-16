// Karakura Town as a seamless open world (~470 x 450 m), dusk.
// Districts (all original designs): the river with wide grassy flood-plain banks and two road
// bridges, quiet residential streets (two-storey houses, block walls, apartment blocks), the
// Aoi Clinic, the Tsukimi-dō sweet shop, Seiran High, the Hanamichi covered shopping arcade,
// the elevated railway with Karakura Station and its plaza, a big park with a hill shrine, and a
// downtown of towers, billboards and neon across the river.
// Static geometry is written into 48 m chunks (2-3 draw calls each) and culled by distance;
// people, cars, the train and birds are instanced (see npc.js).
import * as THREE from 'three';
import { R, FX } from './render.js';
import { World, rng, addCollider, addPlatform, clear, lights, skyDome, clouds } from './world.js';
import { Batcher, GEO, SignAtlas, glowMat, worldMat, glowTex } from './worldkit.js';

// ---------------- layout ----------------
export const K = {
  RIVER_Z: -58, WATER_Y: -2.45, BED: -2.8, PLAIN: -2.2,
  ROADS_X: [-216, -180, -144, -108, -72, -36, 0, 36, 72, 108, 144, 180, 216],
  ROADS_S: [-30, 6, 42, 78, 114, 150, 186], ROADS_N: [-86, -122, -158, -194, -230],
  RAIL_X: 54, STATION_Z: 132, BRIDGES: [0, -108],
  bounds: { minX: -236, maxX: 236, minZ: -246, maxZ: 204 },
};
const { RIVER_Z, ROADS_X, ROADS_S, ROADS_N, RAIL_X } = K;
export function karakuraHeight(x, z) {
  const dz = Math.abs(z - RIVER_Z);
  if (dz >= 19) return 0;
  if (dz >= 14) return K.PLAIN * (19 - dz) / 5;
  if (dz >= 8) return K.PLAIN;
  return K.BED;
}
// districts drive NPC density and encounter flavour
export function districtAt(x, z) {
  if (z < -80) return 'downtown';
  if (Math.abs(z - RIVER_Z) < 22) return 'river';
  if (x > 108 && x < 144 && z < 114) return 'arcade';
  if (x > -180 && x < -108 && z < 42) return 'park';
  if (Math.abs(x - RAIL_X) < 40 && z > 100 && z < 166) return 'station';
  if (x > -72 && x < 0 && z > 42 && z < 78) return 'school';
  return 'residential';
}

// ---------------- palette (dusk, painted, low contrast) ----------------
const WALLS = ['#efe2cc', '#e6d4bb', '#dcdfe0', '#eed8c4', '#ccd7dc', '#ece0cf', '#e3cdbf', '#d6d1c4', '#e9e3d4', '#d9c9b4'];
const ROOFS = ['#4a5670', '#54495a', '#644a40', '#40536a', '#566070', '#73453c', '#3f5a58', '#5b5f6b'];
const ROAD = '#5c5763', WALK = '#a69ea6', CURB = '#cbc3c6', LOT = '#9d9497', BLOCKWALL = '#b8b1ad', GRASS = '#7fae5c', GRASS2 = '#6c9e52', GRASS3 = '#8fbb66';
const WIN_LIT = ['#ffcf86', '#ffd99a', '#ffc370', '#fff0c4'], WIN_DARK = '#56627f';

let b, S, r; // batcher, sign atlas, rng
const box = (c, x, y, z, w, h, d, ry = 0, o) => b.put(GEO.box, c, x, y, z, ry, w, h, d, o);
const put = (...a) => b.put(...a);
const FR = (x, z, ry) => { const cs = Math.cos(ry), sn = Math.sin(ry); return { ry, x, z, at: (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs] }; };
const lbox = (F, c, lx, y, lz, w, h, d, o) => { const [x, z] = F.at(lx, lz); box(c, x, y, z, w, h, d, F.ry, o); };
const lput = (F, geo, c, lx, y, lz, ryOff, sx, sy, sz, o) => { const [x, z] = F.at(lx, lz); put(geo, c, x, y, z, F.ry + ryOff, sx, sy, sz, o); };
const colR = (F, lx, lz, w, d, h, y0) => { const [x, z] = F.at(lx, lz); const sw = Math.abs(Math.sin(F.ry)) > 0.5; addCollider(x, z, sw ? d : w, sw ? w : d, h, y0); };
const pick = (a) => a[Math.floor(r() * a.length)];
const map2d = [];
const mapRect = (x, z, w, d, c) => map2d.push([x, z, w, d, c]);

// window on a local face. face: 'f' (-z), 'b' (+z), 'l' (-x), 'r' (+x)
function win(F, face, lx, y, lz, w, h, litP = 0.4, frame = '#ece6dc') {
  const ro = { f: Math.PI, b: 0, r: Math.PI / 2, l: -Math.PI / 2 }[face], off = 0.04;
  const ox = face === 'r' ? off : face === 'l' ? -off : 0, oz = face === 'b' ? off : face === 'f' ? -off : 0;
  const lit = r() < litP;
  lput(F, GEO.plane, lit ? pick(WIN_LIT) : WIN_DARK, lx + ox, y, lz + oz, ro, w, h, 1, { kind: lit ? 'glow' : 'lit', jitter: 0.06 });
  if (frame) lput(F, GEO.plane, frame, lx + ox * 1.5, y - h / 2 - 0.06, lz + oz * 1.5, ro, w + 0.2, 0.12, 1, { kind: 'lit', ao: 0 });
}

// ---------------- buildings ----------------
function house(x, z, w, d, ry) {
  const F = FR(x, z, ry);
  const wall = pick(WALLS), roof = pick(ROOFS), h = 5.6 + r() * 0.6, hip = r() < 0.35;
  lbox(F, wall, 0, 0, 0, w, h, d);
  // ground-floor eave band (very typical) and roof
  lbox(F, roof, 0, 2.8, -d / 2 - 0.45, w + 0.3, 0.16, 0.9, { ao: 0 });
  if (hip) lput(F, GEO.cone4, roof, 0, h, 0, 0, w + 1.1, 1.9, d + 1.1, { ao: 0 });
  else { lput(F, GEO.prism, roof, 0, h, 0, 0, w + 1.0, 1.6 + r() * 0.5, d + 1.2, { ao: 0 }); lbox(F, '#2e2a36', 0, h - 0.12, 0, w + 1.05, 0.14, d + 1.25, { ao: 0 }); }
  const nW = Math.max(1, Math.floor(w / 2.6));
  for (let fl = 0; fl < 2; fl++) for (let i = 0; i < nW; i++) {
    const lx = -w / 2 + (i + 0.5) * (w / nW);
    if (!(fl === 0 && i === nW - 1)) win(F, 'f', lx, 1.5 + fl * 2.75, -d / 2, 1.3, 1.05, 0.42);
    if (r() < 0.6) win(F, 'b', lx, 1.5 + fl * 2.75, d / 2, 1.1, 0.95, 0.35);
  }
  if (r() < 0.7) win(F, r() < 0.5 ? 'l' : 'r', r() < 0.5 ? -w / 2 : w / 2, 4.2, 0, 0.9, 0.8, 0.5);
  // door, porch light, nameplate
  lput(F, GEO.plane, '#6b4d3c', w / 2 - 1.1, 1.05, -d / 2 - 0.05, Math.PI, 0.95, 2.1, 1, { ao: 0 });
  lput(F, GEO.plane, '#ffe2a8', w / 2 - 1.75, 2.15, -d / 2 - 0.06, Math.PI, 0.22, 0.22, 1, { kind: 'glow' });
  // balcony with laundry pole, AC units, potted plants
  if (r() < 0.55) { lbox(F, '#d9d5cf', -w * 0.12, 3.05, -d / 2 - 0.55, w * 0.52, 0.95, 0.08); lbox(F, '#9a9aa2', -w * 0.12, 3.0, -d / 2 - 0.28, w * 0.52, 0.08, 0.6);
    lput(F, GEO.cyl6, '#b8b8c0', -w * 0.12, 4.35, -d / 2 - 0.4, 0, 0.05, 1, 0.05, { rz: Math.PI / 2, ao: 0 });
    if (r() < 0.6) for (let k = 0; k < 3; k++) lput(F, GEO.plane, pick(['#f4f2ee', '#9fc4e8', '#f2c0c8', '#e8d890']), -w * 0.12 - 1 + k * 0.8, 3.95, -d / 2 - 0.4, Math.PI, 0.55, 0.6, 1, { ao: 0 }); }
  if (r() < 0.7) lbox(F, '#e2e2de', w / 2 + 0.38, 0, d * 0.2, 0.7, 0.62, 0.9);
  if (r() < 0.5) lbox(F, '#e2e2de', w / 2 + 0.38, 3.2, -d * 0.1, 0.7, 0.62, 0.9);
  if (r() < 0.6) for (let k = 0; k < 3; k++) { lput(F, GEO.cyl, '#a0603a', -w / 2 + 0.6 + k * 0.6, 0, -d / 2 - 0.45, 0, 0.36, 0.38, 0.36); lput(F, GEO.sph0, pick([GRASS2, '#5f9a4c', '#e890a8']), -w / 2 + 0.6 + k * 0.6, 0.6, -d / 2 - 0.45, 0, 0.32, 0.28, 0.32, { ao: 0 }); }
  colR(F, 0, 0, w, d, h + 1.2);
  mapRect(x, z, Math.abs(Math.sin(ry)) > 0.5 ? d : w, Math.abs(Math.sin(ry)) > 0.5 ? w : d, '#c9bfb4');
}
function apartment(x, z, w, d, ry, floors = 3) {
  const F = FR(x, z, ry), wall = pick(['#e8e2d6', '#d8d2c8', '#e4d8c4', '#cfd6da']), fh = 2.9, h = floors * fh + 0.5;
  lbox(F, wall, 0, 0, 0, w, h, d);
  lbox(F, '#8a8690', 0, h, 0, w + 0.2, 0.35, d + 0.2, { ao: 0 });
  const units = Math.max(2, Math.floor(w / 3.4));
  for (let f = 0; f < floors; f++) {
    // open exterior corridor on the front with railing, doors, and a light per door
    if (f > 0) { lbox(F, '#c8c4bc', 0, f * fh - 0.1, -d / 2 - 0.7, w, 0.18, 1.4, { ao: 0 }); lbox(F, '#d8d4cc', 0, f * fh + 0.08, -d / 2 - 1.36, w, 1.0, 0.1, { ao: 0 }); }
    for (let u = 0; u < units; u++) {
      const lx = -w / 2 + (u + 0.5) * (w / units);
      lput(F, GEO.plane, pick(['#7a6a5c', '#6a7280', '#8a7a62']), lx - 0.7, f * fh + 1.05, -d / 2 - 0.04, Math.PI, 0.85, 2.0, 1, { ao: 0 });
      win(F, 'f', lx + 0.6, f * fh + 1.6, -d / 2, 1.1, 0.7, 0.4, null);
      win(F, 'b', lx, f * fh + 1.5, d / 2, 2.0, 1.4, 0.45);
      lbox(F, '#9a9aa2', lx, f * fh + 0.9, d / 2 + 0.5, w / units - 0.3, 0.9, 0.08); // rear balconies
      lbox(F, '#c8c4bc', lx, f * fh + 0.0, d / 2 + 0.5, w / units - 0.2, 0.12, 1.0, { ao: 0 });
      lput(F, GEO.plane, '#fff0c8', lx - 0.1, f * fh + 2.35, -d / 2 - 0.05, Math.PI, 0.2, 0.12, 1, { kind: 'glow' });
    }
  }
  // external stair tower
  lbox(F, '#bdb8b2', w / 2 + 1.0, 0, -d / 2 + 1.2, 2.0, h - 0.4, 2.4);
  colR(F, 0, 0, w, d, h + 0.35); colR(F, w / 2 + 1, -d / 2 + 1.2, 2, 2.4, h);
  mapRect(x, z, Math.abs(Math.sin(ry)) > 0.5 ? d : w, Math.abs(Math.sin(ry)) > 0.5 ? w : d, '#c2b9b0');
}
function lotWall(x, z, w, d, gateSide = -1) {
  const t = 0.24, h = 1.25, c = r() < 0.5 ? BLOCKWALL : '#c6beb4', cap = '#9d9690';
  const seg = (sx, sz, sw, sd) => { box(c, sx, 0, sz, sw, h, sd); box(cap, sx, h, sz, sw + 0.06, 0.08, sd + 0.06, 0, { ao: 0 }); addCollider(sx, sz, Math.max(sw, 0.3), Math.max(sd, 0.3), h + 0.08); };
  seg(x, z - gateSide * d / 2, w, t); seg(x - w / 2, z, t, d); seg(x + w / 2, z, t, d);
  seg(x - w * 0.3, z + gateSide * d / 2, w * 0.4, t); seg(x + w * 0.38, z + gateSide * d / 2, w * 0.24, t);
  // gate posts
  for (const s of [-0.1, 0.26]) box('#8a8480', x + w * s, 0, z + gateSide * d / 2, 0.36, 1.5, 0.36);
  if (r() < 0.4) { put(GEO.sph, pick([GRASS2, '#5a8c48']), x - w * 0.42, 1.6, z + gateSide * d * 0.3, 0, 1.2, 0.9, 1.2, { ao: 0 }); }
}
function tree(x, z, kind = 'green', s = 1) {
  const trunk = kind === 'sakura' ? '#6a4a3c' : '#6e5038';
  put(GEO.cyl6, trunk, x, 0, z, 0, 0.42 * s, 3.0 * s, 0.42 * s);
  put(GEO.cyl6, trunk, x + 0.5 * s, 2.4 * s, z, 0, 0.22 * s, 1.6 * s, 0.22 * s, { rz: -0.6 });
  const cols = kind === 'sakura' ? ['#f7bccd', '#f2a7bf', '#fbd3dd', '#eb9cb6'] : kind === 'pine' ? ['#4c7a4a', '#5a8a52'] : ['#6aa250', '#5d9447', '#7cb45c', '#538a44'];
  const n = kind === 'sakura' ? 6 : 4;
  for (let i = 0; i < n; i++) put(GEO.sph, pick(cols), x + (r() - 0.5) * 2.6 * s, (3.5 + r() * 1.6) * s, z + (r() - 0.5) * 2.6 * s, r() * 3, (1.3 + r() * 0.7) * s, (1.0 + r() * 0.45) * s, (1.3 + r() * 0.7) * s, { ao: 0, jitter: 0.08 });
  if (kind === 'sakura') put(GEO.ground, '#f4c4d2', x, 0.03, z, r() * 3, 5 * s, 1, 4.4 * s, { kind: 'flat', ao: 0 }); // fallen petals
  addCollider(x, z, 0.5 * s, 0.5 * s, 3 * s);
}
function pole(x, z, side) {
  put(GEO.cyl, '#5a5660', x, 0, z, 0, 0.3, 9.2, 0.3);
  box('#4a4650', x, 8.0, z, 0.14, 0.14, 2.2, 0, { ao: 0 });
  box('#4a4650', x, 7.2, z, 0.12, 0.12, 1.6, 0, { ao: 0 });
  if (r() < 0.35) put(GEO.cyl, '#7a7680', x + 0.35, 5.8, z, 0, 0.55, 0.9, 0.55, { ao: 0 }); // transformer
  put(GEO.plane, pick(['#e8d24a', '#3a6ab8', '#e8e4dc']), x, 2.4, z + side * 0.17, side > 0 ? 0 : Math.PI, 0.26, 0.9, 1, { ao: 0 }); // address plate
  addCollider(x, z, 0.36, 0.36, 9);
}
const VEND = ['#d23a3a', '#2a6ad0', '#f2f2f2', '#2a9a5a', '#f2b23a'];
function vending(x, z, ry) {
  const F = FR(x, z, ry), c = pick(VEND);
  lbox(F, c, 0, 0, 0, 1.0, 1.85, 0.8);
  lput(F, GEO.plane, '#f4fbff', 0, 1.25, -0.41, Math.PI, 0.82, 0.62, 1, { kind: 'glow' });
  lput(F, GEO.plane, '#bfe6ff', 0, 0.62, -0.41, Math.PI, 0.6, 0.3, 1, { kind: 'glow' });
  lput(F, GEO.ground, '#fff4d8', 0, 0.02, -1.2, 0, 2.2, 1, 1.6, { kind: 'decal' });
  colR(F, 0, 0, 1, 0.8, 1.85);
}
function streetLamp(x, z, ry = 0) {
  put(GEO.cyl6, '#45434c', x, 0, z, 0, 0.16, 5.6, 0.16);
  const F = FR(x, z, ry); lbox(F, '#45434c', 0.6, 5.5, 0, 1.3, 0.1, 0.12, { ao: 0 });
  lbox(F, '#fff4d0', 1.2, 5.35, 0, 0.5, 0.14, 0.3, { kind: 'glow' });
  const [gx, gz] = F.at(1.2, 0); put(GEO.ground, '#ffe1a0', gx, 0.04, gz, 0, 5.5, 1, 5.5, { kind: 'decal' });
}
function bench(x, z, ry) { const F = FR(x, z, ry); lbox(F, '#8a5a3a', 0, 0.45, 0, 2.0, 0.1, 0.55); lbox(F, '#8a5a3a', 0, 0.75, 0.25, 2.0, 0.4, 0.08); for (const s of [-0.8, 0.8]) lbox(F, '#4a4650', s, 0, 0, 0.1, 0.45, 0.5); }

// ---------------- ground, roads, river ----------------
function roadGraph() {
  // intersections + segments; the park interior has no roads
  const nodes = new Map(), edges = [];
  const node = (x, z) => { const k = x + ',' + z; if (!nodes.has(k)) nodes.set(k, { x, z, e: [] }); return nodes.get(k); };
  const inPark = (x, z) => x > -180 && x < -108 && z > -30 && z < 42;
  const edge = (x0, z0, x1, z1, kind = 'road') => { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; if (kind === 'road' && inPark(mx, mz)) return; const a = node(x0, z0), c = node(x1, z1); const e = { a, b: c, kind, len: Math.hypot(x1 - x0, z1 - z0) }; a.e.push(e); c.e.push(e); edges.push(e); };
  for (const rows of [ROADS_S, ROADS_N]) {
    for (const z of rows) for (let i = 0; i < ROADS_X.length - 1; i++) edge(ROADS_X[i], z, ROADS_X[i + 1], z);
    for (const x of ROADS_X) for (let j = 0; j < rows.length - 1; j++) edge(x, rows[j], x, rows[j + 1]);
  }
  for (const x of K.BRIDGES) edge(x, ROADS_S[0], x, ROADS_N[0]);
  // walk-only paths: river promenades + flood-plain paths, the arcade lane, park paths, bank steps
  const pz = [RIVER_Z + 20.5, RIVER_Z - 20.5, RIVER_Z + 11, RIVER_Z - 11];
  for (const z of pz) { const xs = [-228, -150, -108, -60, 0, 60, 120, 180, 228]; for (let i = 0; i < xs.length - 1; i++) edge(xs[i], z, xs[i + 1], z, 'path'); }
  for (const x of [-150, -60, 60, 120, 180]) { edge(x, RIVER_Z + 20.5, x, RIVER_Z + 11, 'path'); edge(x, RIVER_Z - 20.5, x, RIVER_Z - 11, 'path'); }
  for (let j = 0; j < 4; j++) edge(126, ROADS_S[j], 126, ROADS_S[j + 1], 'path');
  edge(-180, 6, -144, 6, 'path'); edge(-144, 6, -108, 6, 'path'); edge(-144, -30, -144, 6, 'path'); edge(-144, 6, -144, 42, 'path');
  return { nodes: [...nodes.values()], edges };
}
function groundAndRoads(G) {
  const { minX, maxX, minZ, maxZ } = K.bounds;
  const W = maxX - minX + 120;
  // block ground (lots), south + north of the river
  const sTop = RIVER_Z + 22, nTop = RIVER_Z - 22;
  put(GEO.ground, LOT, 0, 0, (sTop + maxZ + 60) / 2, 0, W, 1, maxZ + 60 - sTop, { kind: 'flat', ao: 0, jitter: 0 });
  put(GEO.ground, LOT, 0, 0, (nTop + minZ - 60) / 2, 0, W, 1, nTop - (minZ - 60), { kind: 'flat', ao: 0, jitter: 0 });
  // river: promenades, grass slopes, flood plain, water
  for (const s of [1, -1]) {
    const top = RIVER_Z + s * 22, rim = RIVER_Z + s * 19, foot = RIVER_Z + s * 14, edge = RIVER_Z + s * 8;
    for (let x = minX - 60; x < maxX + 60; x += 48) {
      const cx = x + 24;
      put(GEO.ground, '#c9b99a', cx, 0.02, (top + rim) / 2, 0, 48, 1, 3, { kind: 'flat', ao: 0 }); // gravel promenade
      const len = Math.hypot(5, 2.2), ang = Math.atan2(2.2, 5);
      put(GEO.ground, GRASS, cx, K.PLAIN / 2, (rim + foot) / 2, 0, 48, 1, len, { kind: 'flat', ao: 0, rx: s * ang, jitter: 0.03 });
      put(GEO.ground, GRASS3, cx, K.PLAIN, (foot + edge) / 2, 0, 48, 1, 6, { kind: 'flat', ao: 0, jitter: 0.04 });
      put(GEO.ground, '#d4c7a8', cx, K.PLAIN + 0.02, RIVER_Z + s * 11, 0, 48, 1, 1.4, { kind: 'flat', ao: 0 }); // jogging path
      put(GEO.ground, '#8f8a78', cx, K.BED, RIVER_Z + s * 6, 0, 48, 1, 4, { kind: 'flat', ao: 0 }); // stony edge
    }
    box('#d6cfc2', 0, -0.05, rim, W, 0.3, 0.5, 0, { ao: 0, jitter: 0 }); // concrete lip at the top of the slope
    box('#b9b2a6', 0, K.PLAIN - 0.4, edge, W, 0.45, 0.6, 0, { ao: 0, jitter: 0 }); // revetment edge
    // steps down the bank
    for (const x of [-150, -60, 60, 120, 180]) for (let k = 0; k < 6; k++) box('#cfc8bc', x, K.PLAIN * (k / 6) - 0.25, rim - s * (k + 0.5) * (5 / 6), 3, 0.25, 5 / 6, 0, { ao: 0 });
  }
  put(GEO.ground, '#6f6a5c', 0, K.BED - 0.05, RIVER_Z, 0, W, 1, 16, { kind: 'flat', ao: 0 });
  mapRect(0, RIVER_Z, W, 16, '#5d7fae'); mapRect(0, RIVER_Z + 13.5, W, 11, '#86ad6a'); mapRect(0, RIVER_Z - 13.5, W, 11, '#86ad6a');
  // roads: asphalt segments + sidewalks + lane marks + crossings
  for (const e of G.edges) {
    if (e.kind !== 'road') continue;
    const { a, b: c } = e, horiz = a.z === c.z, mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2, L = e.len;
    const bridge = Math.abs(mz - RIVER_Z) < 25 && !horiz;
    const y = bridge ? 0 : 0.02;
    if (horiz) put(GEO.ground, ROAD, mx, y, mz, 0, L + 8, 1, 8, { kind: 'flat', ao: 0, jitter: 0.02 });
    else put(GEO.ground, ROAD, mx, y, mz, 0, 8, 1, L + 8, { kind: 'flat', ao: 0, jitter: 0.02 });
    mapRect(mx, mz, horiz ? L + 8 : 8, horiz ? 8 : L + 8, '#6c6672');
    if (bridge) continue;
    for (const s of [-1, 1]) {
      if (horiz) { box(WALK, mx, 0, mz + s * 5.2, L - 8, 0.14, 2.4, 0, { ao: 0, jitter: 0.02 }); box(CURB, mx, 0, mz + s * 4.05, L - 8, 0.17, 0.18, 0, { ao: 0 }); }
      else { box(WALK, mx + s * 5.2, 0, mz, 2.4, 0.14, L - 8, 0, { ao: 0, jitter: 0.02 }); box(CURB, mx + s * 4.05, 0, mz, 0.18, 0.17, L - 8, 0, { ao: 0 }); }
    }
    // centre dashes
    for (let k = -L / 2 + 8; k < L / 2 - 8; k += 6) put(GEO.ground, '#ece4d0', horiz ? mx + k : mx, 0.035, horiz ? mz : mz + k, 0, horiz ? 2.6 : 0.18, 1, horiz ? 0.18 : 2.6, { kind: 'flat', ao: 0, jitter: 0 });
    // zebra crossings at both ends
    for (const end of [-1, 1]) for (let k = -3.2; k <= 3.2; k += 1.15) {
      if (horiz) put(GEO.ground, '#f0ead8', mx + end * (L / 2 - 6.3), 0.04, mz + k, 0, 2.6, 1, 0.6, { kind: 'flat', ao: 0, jitter: 0 });
      else put(GEO.ground, '#f0ead8', mx + k, 0.04, mz + end * (L / 2 - 6.3), 0, 0.6, 1, 2.6, { kind: 'flat', ao: 0, jitter: 0 });
    }
    // "止まれ" stop marking on small residential streets
    if (mz > 0 && r() < 0.3) put(GEO.ground, '#f0ead8', horiz ? mx + L / 2 - 9.5 : mx - 2, 0.04, horiz ? mz + 2 : mz + L / 2 - 9.5, 0, horiz ? 0.3 : 3.0, 1, horiz ? 3.0 : 0.3, { kind: 'flat', ao: 0, jitter: 0 });
  }
  // intersection sidewalk corners
  for (const n of G.nodes) if (n.e.some((e) => e.kind === 'road') && Math.abs(n.z - RIVER_Z) > 25) for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(WALK, n.x + sx * 5.2, 0, n.z + sz * 5.2, 2.4, 0.14, 2.4, 0, { ao: 0 });
  // distant hills beyond the town edge (painted, low contrast)
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, d = 380 + (i % 3) * 30; put(GEO.sph, i % 2 ? '#8aa0b4' : '#97abbd', Math.cos(a) * d, -20, Math.sin(a) * d, 0, 70 + (i % 4) * 14, 46 + (i % 5) * 9, 50, { ao: 0, jitter: 0.03, kind: 'far' }); }
}
function bridges() {
  for (const bx of K.BRIDGES) {
    const z0 = RIVER_Z - 22, z1 = RIVER_Z + 22, L = z1 - z0;
    box('#c8c2ba', bx, -0.55, RIVER_Z, 13, 0.55, L, 0, { ao: 0 });
    box('#b0aaa2', bx, -1.3, RIVER_Z, 11, 0.75, L - 6, 0, { ao: 0 }); // girder
    for (const s of [-1, 1]) {
      box(WALK, bx + s * 5, 0, RIVER_Z, 2.6, 0.16, L, 0, { ao: 0 });
      box('#ece6dc', bx + s * 6.4, 0, RIVER_Z, 0.22, 1.15, L, 0, { ao: 0 }); // parapet
      box('#9aa0aa', bx + s * 6.4, 1.15, RIVER_Z, 0.3, 0.1, L, 0, { ao: 0 });
      for (let k = -L / 2 + 6; k <= L / 2 - 6; k += 11) { put(GEO.cyl6, '#45434c', bx + s * 6.2, 0, RIVER_Z + k, 0, 0.14, 5.2, 0.14); box('#fff4d0', bx + s * 5.6, 5.1, RIVER_Z + k, 1.0, 0.12, 0.3, 0, { kind: 'glow' }); }
      addCollider(bx + s * 6.4, RIVER_Z, 0.4, L, 1.2, -0.6);
    }
    for (const k of [-11, 0, 11]) { box('#a8a29a', bx, K.BED, RIVER_Z + k, 8, -K.BED - 1.0, 2.2, 0, { ao: 0.5, aoBase: K.BED }); addCollider(bx, RIVER_Z + k, 8, 2.2, -1.0); }
    addPlatform(bx, RIVER_Z, 13, L + 1, 0);
    mapRect(bx, RIVER_Z, 13, L, '#7a7480');
  }
  // footbridge
  const fx = 162; box('#d8d0c4', fx, -0.2, RIVER_Z, 4, 0.3, 44, 0, { ao: 0 }); for (const s of [-1, 1]) { box('#e04a3a', fx + s * 1.9, 0.1, RIVER_Z, 0.12, 1.0, 44, 0, { ao: 0 }); addCollider(fx + s * 1.9, RIVER_Z, 0.3, 44, 1.1, -0.6); }
  for (const k of [-12, 0, 12]) box('#b0a89c', fx, K.BED, RIVER_Z + k, 1.2, -K.BED - 0.2, 1.2, 0, { ao: 0 });
  addPlatform(fx, RIVER_Z, 4, 45, 0.1); mapRect(fx, RIVER_Z, 4, 44, '#a07a70');
}
function water(group) {
  // painted water: vertex-gradient strip + moving glints
  const geo = new THREE.PlaneGeometry(700, 16, 70, 4); geo.rotateX(-Math.PI / 2);
  const col = []; const p = geo.attributes.position; const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const t = Math.abs(p.getZ(i)) / 8; c.set('#6f8fc8').lerp(new THREE.Color('#9ab0d0'), t * t); col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false });
  const w = new THREE.Mesh(geo, mat); w.position.set(0, K.WATER_Y, RIVER_Z); w.renderOrder = 2; w.userData.noOutline = true; group.add(w);
  // sun glitter stripes (additive), animated
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(700, 14), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, col: { value: new THREE.Color('#ffc890') } },
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vW = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.0); }',
    fragmentShader: `uniform float t; uniform vec3 col; varying vec2 vUv; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main(){ vec2 q = vec2(vW.x * 0.35 + t * 0.6, vW.z * 2.2); vec2 i = floor(q); float s = h(i); float f = fract(q.x + s * 3.0 + t * 0.2);
        float glint = step(0.9, s) * smoothstep(0.0, 0.2, f) * smoothstep(0.6, 0.2, f);
        float edge = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
        gl_FragColor = vec4(col * glint * edge * 0.55, 1.0); }`,
  }));
  gl.rotation.x = -Math.PI / 2; gl.position.set(0, K.WATER_Y + 0.02, RIVER_Z); gl.renderOrder = 3; gl.userData.noOutline = true; group.add(gl);
  World.life.push((dt) => { gl.material.uniforms.t.value += dt; });
}

// ---------------- blocks ----------------
function residentialBlock(bx, bz) {
  const roll = r();
  if (roll < 0.18) { // apartment block + small houses
    apartment(bx - 3, bz - 3, 14 + r() * 3, 7.5, 0, 3); house(bx + 7, bz + 7, 7.5, 7, Math.PI);
    box('#8f8a90', bx + 6, 0, bz - 6, 8, 0.05, 6, 0, { kind: 'flat', ao: 0 }); // bike/parking pad
    for (let k = 0; k < 5; k++) box(pick(['#3a6ab8', '#d23a3a', '#e8e4dc', '#2a2a30']), bx + 3 + k * 1.2, 0, bz - 6, 0.12, 0.9, 1.6, 0.2);
  } else {
    for (const [ox, oz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) {
      if (r() < 0.08) { tree(bx + ox, bz + oz, r() < 0.4 ? 'sakura' : 'green'); continue; }
      const x = bx + ox, z = bz + oz, w = 7 + r() * 2.6, d = 6.2 + r() * 1.6;
      const ry = oz < 0 ? 0 : Math.PI;
      house(x + (r() - 0.5) * 0.8, z + (oz < 0 ? 0.6 : -0.6), w, d, ry);
      if (r() < 0.55) lotWall(x, z, 11, 10.6, oz < 0 ? -1 : 1);
      if (r() < 0.22) tree(x + (ox < 0 ? -4.4 : 4.4), z + (oz < 0 ? -3.8 : 3.8), r() < 0.5 ? 'sakura' : 'green', 0.8);
    }
  }
  if (r() < 0.45) vending(bx + (r() < 0.5 ? -10.2 : 10.2), bz - 10.5, 0);
}
function towerBlock(bx, bz, hScale) {
  // downtown: 1-4 towers with podium shops, lit window grids, rooftop clutter, billboards
  const n = r() < 0.35 ? 1 : r() < 0.6 ? 2 : 4;
  const spots = n === 1 ? [[0, 0, 22, 22]] : n === 2 ? [[-5.6, 0, 10.5, 21], [5.6, 0, 10.5, 21]] : [[-5.6, -5.6, 10.5, 10.5], [5.6, -5.6, 10.5, 10.5], [-5.6, 5.6, 10.5, 10.5], [5.6, 5.6, 10.5, 10.5]];
  for (const [ox, oz, w0, d0] of spots) {
    const w = w0 - r() * 1.5, d = d0 - r() * 1.5, x = bx + ox, z = bz + oz;
    const h = (10 + r() * 22) * hScale + (n === 1 ? 10 : 0);
    tower(x, z, w, d, h);
  }
}
const TOWER_C = ['#d6dbe3', '#c5ccd8', '#e5d9c8', '#b5bfcd', '#d3c5bd', '#a6b1c2', '#cdd3cf', '#bfb6c8'];
const SHOP_JP = ['ラーメン', '本屋', '薬局', '喫茶', '居酒屋', 'カラオケ', '花屋', '寿司', '電器', '古着', 'パン', '歯科', '銭湯', 'そば', 'たこ焼き', '書店', '眼鏡', '時計', '学習塾', '整骨院', '焼肉', '不動産', 'ゲーム', '文具', 'うどん', '洋菓子', '酒屋', '理容'];
const SHOP_EN = ['CAFE MIDORI', 'KAMI COFFEE', 'NOODLE BAR', 'BOOKS', 'PHARMACY', 'KARAOKE', 'FLOWERS', 'SUSHI', 'BAKERY', 'GAME CENTER', 'IZAKAYA', 'DELI', 'RAMEN', 'BOUTIQUE', 'OPTICS', 'MANGA KISSA'];
const SIGN_COL = [['#d8423a', '#fff6e8'], ['#2a4a8a', '#ffffff'], ['#f4efe2', '#2a2a34'], ['#2a7a4a', '#fff8e0'], ['#f2c23a', '#2a2230'], ['#3a2a3a', '#ffd0e0'], ['#ffffff', '#c8302a'], ['#1e1e28', '#7ae0ff']];
function tower(x, z, w, d, h) {
  const c = pick(TOWER_C), glass = pick(['#4f5f80', '#5a6a8a', '#465670']);
  box(c, x, 0, z, w, h, d);
  box('#6a7282', x, h, z, w + 0.3, 0.45, d + 0.3, 0, { ao: 0 });
  const fh = 3.2, rows = Math.floor((h - 4.5) / fh), style = r();
  const faces = [[0, d / 2, 0, w], [Math.PI, -d / 2, 0, w], [Math.PI / 2, 0, w / 2, d], [-Math.PI / 2, 0, -w / 2, d]];
  for (const [ry, oz, ox, span] of faces) {
    const F = FR(x + ox, z + oz, ry);
    if (style < 0.4) { // continuous glass bands
      for (let i = 0; i < rows; i++) lput(F, GEO.plane, glass, 0, 5 + i * fh + 0.9, 0.05, 0, span - 0.8, 1.6, 1, { ao: 0, jitter: 0.06 });
      for (let i = 0; i < rows; i++) for (let k = 0; k < Math.floor(span / 2.4); k++) if (r() < 0.32) lput(F, GEO.plane, pick(WIN_LIT), -span / 2 + 1.2 + k * 2.4 + 0.4, 5 + i * fh + 0.9, 0.07, 0, 2.0, 1.4, 1, { kind: 'glow', jitter: 0.1 });
    } else { // punched windows
      const cols = Math.max(1, Math.floor(span / 2.3));
      for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) { const lit = r() < 0.38; lput(F, GEO.plane, lit ? pick(WIN_LIT) : glass, -span / 2 + (k + 0.5) * (span / cols), 5 + i * fh + 0.9, 0.05, 0, 1.3, 1.5, 1, { kind: lit ? 'glow' : 'lit', ao: 0, jitter: 0.08 }); }
    }
    // podium shopfront (ground floor) with a lit sign
    lput(F, GEO.plane, '#fff2d6', 0, 1.6, 0.06, 0, span - 2, 2.4, 1, { kind: 'glow', jitter: 0.1 });
    lbox(F, pick(['#3a3a48', '#5a4a40', '#2a3a4a']), 0, 3.1, 0.35, span, 0.7, 0.7, { ao: 0 });
    if (r() < 0.6) { const [sx, sz] = F.at(0, 0.72); const [bg, fg] = pick(SIGN_COL); S.add(r() < 0.5 ? pick(SHOP_EN) : pick(SHOP_JP), sx, 3.45, sz, ry, Math.min(span - 2, 6), 0.62, bg, fg); }
    // vertical neon sign on mid-rises
    if (r() < 0.25 && h > 14) { const [sx, sz] = F.at(span / 2 - 0.8, 0.9); const [bg, fg] = pick(SIGN_COL); S.add(pick(SHOP_JP), sx, 8, sz, ry + Math.PI / 2, 1.2, 5, bg, fg, { vertical: true, double: true }); }
  }
  // rooftop clutter + billboards
  if (r() < 0.5) { put(GEO.cyl, '#9aa0aa', x + w * 0.2, h + 0.45, z - d * 0.2, 0, 2.4, 2.2, 2.4); put(GEO.cone, '#7a808a', x + w * 0.2, h + 2.6, z - d * 0.2, 0, 2.5, 0.8, 2.5, { ao: 0 }); }
  if (r() < 0.5) box('#b8bcc4', x - w * 0.25, h + 0.45, z + d * 0.2, 3, 1.4, 2.5);
  if (r() < 0.35) { put(GEO.cyl6, '#c83a3a', x, h + 0.45, z, 0, 0.18, 6, 0.18, { ao: 0 }); box('#ff4a4a', x, h + 6.4, z, 0.4, 0.4, 0.4, 0, { kind: 'glow' }); }
  if (r() < 0.3 && h > 18) { // rooftop billboard facing the river/south
    const bw = Math.min(w - 1, 10); box('#5a5a64', x, h + 0.45, z + d * 0.3, 0.3, 2.5, 0.3); box('#5a5a64', x, h + 2.9, z + d * 0.3, bw, 3.6, 0.3);
    const [bg, fg] = pick(SIGN_COL); S.add(pick([...SHOP_EN, 'KARAKURA FM', 'TOKUSEN DRINK', 'ABARE SODA', 'NEW SINGLE OUT NOW']), x, h + 4.7, z + d * 0.3 + 0.17, 0, bw - 0.3, 3.2, bg, fg);
  }
  addCollider(x, z, w, d, h + 0.45);
  mapRect(x, z, w, d, '#a9a4b4');
}
function shopRow(x, z, len, ry, depth = 9) {
  // 2-storey shopfronts with awnings, signs, banners; front faces local -z
  const F = FR(x, z, ry); let lx = -len / 2;
  while (lx < len / 2 - 3) {
    const w = Math.min(len / 2 - lx, 4.5 + r() * 3), cx = lx + w / 2, wall = pick(['#e8dccb', '#d8cbb8', '#efe6d8', '#cfc4b6', '#e2d2c2', '#c8ccd2']), h = 6.2 + r() * 2.2;
    lbox(F, wall, cx, 0, depth / 2, w - 0.1, h, depth);
    lput(F, GEO.plane, r() < 0.8 ? '#fff0d2' : '#7a7a84', cx, 1.35, -0.06, Math.PI, w - 0.7, 2.3, 1, { kind: 'glow', jitter: 0.08 }); // lit shopfront
    const aw = pick(['#d8423a', '#2a6a9a', '#3a8a5a', '#e8a63a', '#8a3a6a', '#f2efe6']);
    lput(F, GEO.box, aw, cx, 2.6, -0.6, 0, w - 0.3, 0.12, 1.4, { rx: -0.25, ao: 0 });
    win(F, 'f', cx - w * 0.22, 4.4, 0, 1.2, 1.0, 0.55); win(F, 'f', cx + w * 0.22, 4.4, 0, 1.2, 1.0, 0.55);
    const [sx, sz] = F.at(cx, -0.08); const [bg, fg] = pick(SIGN_COL);
    S.add(r() < 0.6 ? pick(SHOP_JP) : pick(SHOP_EN), sx, 3.3, sz, ry + Math.PI, w - 0.8, 0.6, bg, fg);
    if (r() < 0.35) { const [vx, vz] = F.at(cx - w / 2 + 0.4, -0.45); const [bg2, fg2] = pick(SIGN_COL); S.add(pick(SHOP_JP), vx, 4.8, vz, ry + Math.PI / 2, 0.8, 3.2, bg2, fg2, { vertical: true, double: true }); }
    if (r() < 0.3) lput(F, GEO.box, pick(VEND), cx + w / 2 - 0.7, 0, -0.5, 0, 0.9, 1.8, 0.7);
    colR(F, cx, depth / 2, w, depth, h);
    lx += w;
  }
  const sw = Math.abs(Math.sin(ry)) > 0.5; const [mx, mz] = F.at(0, depth / 2); mapRect(mx, mz, sw ? depth : len, sw ? len : depth, '#c4b4a4');
}

// ---------------- landmarks (original designs) ----------------
function aoiClinic(bx, bz) {
  // a pale-mint two-storey family clinic facing the river road, with the doctor's home upstairs
  const F = FR(bx - 2, bz - 3, 0), w = 15, d = 9.5;
  lbox(F, '#e4efe9', 0, 0, 0, w, 6.4, d); lput(F, GEO.cone4, '#7a4a42', 0, 6.4, 0, 0, w + 1.2, 2.0, d + 1.2, { ao: 0 });
  lbox(F, '#7a4a42', 0, 3.0, -d / 2 - 0.6, w + 0.6, 0.18, 1.3, { ao: 0 });
  for (let i = 0; i < 4; i++) { win(F, 'f', -5.5 + i * 3.4, 1.5, -d / 2, 1.8, 1.2, i < 2 ? 1 : 0.3); win(F, 'f', -5.5 + i * 3.4, 4.6, -d / 2, 1.5, 1.1, 0.6); }
  lput(F, GEO.plane, '#bfe0ee', 5.4, 1.15, -d / 2 - 0.05, Math.PI, 2.0, 2.3, 1, { kind: 'glow' }); // glass door
  const [sx, sz] = F.at(-1.6, -d / 2 - 1.27); S.add('黒崎医院 KUROSAKI CLINIC', sx, 3.62, sz, Math.PI, 6.4, 0.85, '#f8faf6', '#2a7a5a', { border: '#2a7a5a' });
  lbox(F, '#2a9a6a', 7.6, 0, -6.6, 0.25, 2.6, 0.25); const [cx, cz] = F.at(7.6, -6.75); S.add('✚', cx, 2.9, cz, Math.PI, 0.9, 0.9, '#2a9a6a', '#ffffff');
  colR(F, 0, 0, w, d, 8.4); lotWall(bx - 2, bz + 1.5, w + 4, d + 7, -1);
  house(bx + 8, bz + 7, 7, 7, Math.PI); tree(bx - 10, bz + 7, 'sakura');
  mapRect(bx - 2, bz - 3, w, d, '#9fd0bc');
}
function tsukimiShop(bx, bz) {
  // a low, dark-timber sweet shop with noren curtains and an open dirt yard in front
  const F = FR(bx, bz + 4, 0), w = 13, d = 7.5;
  lbox(F, '#7a5a40', 0, 0, 0, w, 3.7, d); lput(F, GEO.prism, '#3c3a40', 0, 3.7, 0, 0, w + 1.8, 2.0, d + 1.8, { ao: 0 });
  lbox(F, '#3c3a40', 0, 3.35, -d / 2 - 0.8, w + 1.0, 0.18, 1.6, { ao: 0 });
  for (let i = 0; i < 6; i++) lput(F, GEO.plane, i % 2 ? '#f4e6c4' : '#ffe9b8', -5.5 + i * 2.2, 1.3, -d / 2 - 0.04, Math.PI, 2.0, 2.4, 1, { kind: i % 3 ? 'glow' : 'lit' });
  for (let i = 0; i < 7; i++) lbox(F, '#4a3426', -6.4 + i * 2.13, 0, -d / 2 - 0.06, 0.14, 2.6, 0.12);
  for (let i = 0; i < 3; i++) lput(F, GEO.plane, '#3a4a7a', -2.4 + i * 0.85, 2.25, -d / 2 - 0.5, Math.PI, 0.78, 0.9, 1, { ao: 0, side: 2 }); // noren
  const [sx, sz] = F.at(0, -d / 2 - 1.62); S.add('浦原商店 URAHARA SHOP', sx, 4.25, sz, Math.PI, 5.6, 1.0, '#2e2018', '#f4e2b8', { font: '"Yuji Boku", serif' });
  lbox(F, '#c9b28e', 0, 0, -10, 24, 0.05, 12, { kind: 'flat', ao: 0 }); // dirt yard
  colR(F, 0, 0, w, d, 5.6);
  for (const s of [-1, 1]) { box('#6a5040', bx + s * 11.5, 0, bz - 4, 0.3, 1.5, 12); addCollider(bx + s * 11.5, bz - 4, 0.4, 12, 1.5); }
  house(bx - 7, bz + 12, 7, 6, Math.PI); house(bx + 7, bz + 12, 7, 6, Math.PI);
  mapRect(bx, bz + 4, w, d, '#9a7a5a');
}
function seiranHigh(bx, bz) {
  const F = FR(bx - 3, bz, 0), w = 10, d = 30, h = 13.5;
  lbox(F, '#efebe2', 0, 0, 0, w, h, d); lbox(F, '#b6b2ac', 0, h, 0, w + 0.4, 0.5, d + 0.4, { ao: 0 });
  for (let f = 0; f < 4; f++) { for (let i = 0; i < 9; i++) { win(F, 'r', w / 2, 1.8 + f * 3.25, -13 + i * 3.25, 2.4, 1.6, 0.25, null); win(F, 'l', -w / 2, 1.8 + f * 3.25, -13 + i * 3.25, 2.4, 1.6, 0.2, null); } lbox(F, '#d6d2ca', w / 2 + 0.3, 0.85 + f * 3.25, 0, 0.6, 0.2, d, { ao: 0 }); }
  // rooftop fence + water tank, clock
  for (const s of [-1, 1]) { lbox(F, '#8aa08a', s * w / 2, h + 0.5, 0, 0.06, 2.0, d, { ao: 0 }); lbox(F, '#8aa08a', 0, h + 0.5, s * d / 2, w, 2.0, 0.06, { ao: 0 }); }
  lput(F, GEO.cyl, '#bfc4cc', -2, h + 0.5, 10, 0, 2.6, 2.4, 2.6);
  lput(F, GEO.cyl, '#f7f4ee', w / 2 + 0.05, h - 2.4, 0, 0, 2.6, 0.2, 2.6, { rz: Math.PI / 2, ao: 0 });
  lput(F, GEO.cyl, '#2a2a34', w / 2 + 0.2, h - 2.4, 0, 0, 2.1, 0.06, 2.1, { rz: Math.PI / 2, ao: 0 });
  lput(F, GEO.box, '#f7f4ee', w / 2 + 0.28, h - 2.4, 0, 0, 0.04, 0.8, 0.08, { ao: 0 });
  const [sx, sz] = F.at(w / 2 + 0.22, 9.5); S.add('空座第一高校 KARAKURA HIGH', sx, 3.2, sz, Math.PI / 2, 6.4, 0.8, '#f4f2ea', '#2a3a5a', { font: 'serif' });
  colR(F, 0, 0, w, d, h + 0.5);
  // gate on the north road with sakura
  box('#d8d4cc', bx + 6, 0, bz - 13, 0.6, 2.2, 0.6); box('#d8d4cc', bx + 12, 0, bz - 13, 0.6, 2.2, 0.6);
  for (let k = 0; k < 3; k++) tree(bx - 9, bz - 10 + k * 9, 'sakura', 1.1);
  mapRect(bx - 3, bz, w, d, '#e0dcd2');
}
function schoolField(bx, bz) {
  box('#cfae80', bx, 0, bz, 23, 0.05, 23, 0, { kind: 'flat', ao: 0 });
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; put(GEO.ground, '#f4efe4', bx + Math.cos(a) * 9, 0.07, bz + Math.sin(a) * 7, -a, 1.5, 1, 0.2, { kind: 'flat', ao: 0 }); }
  for (const s of [-1, 1]) { box('#e8e4dc', bx + s * 10.5, 0, bz, 0.15, 2.4, 3.4, 0, { ao: 0 }); box('#e8e4dc', bx + s * 10.5, 2.4, bz, 0.15, 0.15, 3.4, 0, { ao: 0 }); }
  const fence = '#7d9a80';
  for (const s of [-1, 1]) { box(fence, bx, 0, bz + s * 11.6, 23, 3.2, 0.06, 0, { ao: 0 }); box(fence, bx + s * 11.6, 0, bz, 0.06, 3.2, 23, 0, { ao: 0 }); }
  addCollider(bx, bz + 11.6, 23, 0.3, 3.2); addCollider(bx - 11.6, bz, 0.3, 23, 3.2); addCollider(bx + 11.6, bz, 0.3, 23, 3.2);
  addCollider(bx - 7, bz - 11.6, 9, 0.3, 3.2); addCollider(bx + 7, bz - 11.6, 9, 0.3, 3.2);
  mapRect(bx, bz, 23, 23, '#d8bc8e');
}
function konbini(bx, bz) {
  const F = FR(bx - 3, bz - 4, 0), w = 14, d = 10;
  lbox(F, '#f6f6f2', 0, 0, 0, w, 4.3, d); lbox(F, '#2a8a4a', 0, 3.45, -d / 2 - 0.06, w, 0.45, 0.1, { kind: 'glow' }); lbox(F, '#e8a03a', 0, 3.0, -d / 2 - 0.06, w, 0.35, 0.1, { kind: 'glow' });
  lput(F, GEO.plane, '#fffbec', 0, 1.4, -d / 2 - 0.07, Math.PI, w - 1, 2.5, 1, { kind: 'glow' });
  lput(F, GEO.ground, '#fff4d8', 0, 0.05, -d / 2 - 3, 0, w, 1, 5, { kind: 'decal' });
  const [sx, sz] = F.at(0, -d / 2 - 0.2); S.add('HAPPY MART 24H', sx, 3.95, sz, Math.PI, 5, 0.6, '#ffffff', '#2a8a4a');
  colR(F, 0, 0, w, d, 4.3);
  vending(bx + 6, bz - 9.5, 0); vending(bx + 7.2, bz - 9.5, 0);
  for (let k = 0; k < 4; k++) put(GEO.ground, '#e8e4dc', bx - 9 + k * 3, 0.05, bz - 12.2, 0, 0.12, 1, 4, { kind: 'flat', ao: 0 }); // parking lines
  house(bx + 6, bz + 7, 8, 7, Math.PI); house(bx - 7, bz + 7, 8, 7, Math.PI);
  mapRect(bx - 3, bz - 4, w, d, '#dfe8d8');
}
function riversidePark(bx, bz) {
  box(GRASS, bx, 0, bz, 23, 0.06, 23, 0, { kind: 'flat', ao: 0 });
  box('#d0be9c', bx, 0, bz, 2.6, 0.08, 23, 0, { kind: 'flat', ao: 0 }); box('#d0be9c', bx, 0, bz, 23, 0.08, 2.6, 0, { kind: 'flat', ao: 0 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.3; tree(bx + Math.cos(a) * 9.5, bz + Math.sin(a) * 9.5, i % 2 ? 'sakura' : 'green', 0.9); }
  const sx = bx + 5.5, sz = bz + 5.5; // swings, slide, sandbox
  for (const s of [-1.6, 1.6]) put(GEO.cyl6, '#d84a3a', sx + s, 0, sz, 0, 0.14, 2.8, 0.14);
  box('#d84a3a', sx, 2.75, sz, 3.6, 0.14, 0.14); box('#4a4a52', sx - 0.6, 0.45, sz, 0.7, 0.06, 0.3); box('#4a4a52', sx + 0.6, 0.45, sz, 0.7, 0.06, 0.3);
  box('#3a8ad0', bx - 5.5, 0, bz + 5.5, 1.4, 2, 1.4); put(GEO.cbox, '#f2c23a', bx - 5.5, 1.0, bz + 7.6, 0, 1.2, 0.12, 3.6, { rx: 0.55 });
  box('#e6d6a8', bx + 5, 0, bz - 5, 4, 0.25, 4); bench(bx - 6, bz - 3, 0); bench(bx + 2, bz - 7.5, Math.PI / 2);
  mapRect(bx, bz, 23, 23, '#8fbf70');
}
function bigPark() {
  // 2x2 blocks: pond, sakura avenue, playground lawn and a hill shrine (the Senkaimon stands there)
  const x0 = -180, x1 = -108, z0 = -30, z1 = 42, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  box(GRASS, cx, 0, cz, x1 - x0 - 4, 0.06, z1 - z0 - 4, 0, { kind: 'flat', ao: 0 });
  box('#d6c6a6', cx, 0, 6, x1 - x0 - 4, 0.09, 3.2, 0, { kind: 'flat', ao: 0 }); box('#d6c6a6', -144, 0, cz, 3.2, 0.09, z1 - z0 - 4, 0, { kind: 'flat', ao: 0 });
  for (let x = x0 + 6; x < x1 - 4; x += 7) { tree(x, 1.5, 'sakura', 1.15); tree(x + 3, 10.5, 'sakura', 1.15); } // sakura avenue
  // pond
  const pond = new THREE.Mesh(new THREE.CircleGeometry(9, 28), new THREE.MeshBasicMaterial({ color: '#7d9ccc', transparent: true, opacity: 0.92 })); pond.rotation.x = -Math.PI / 2; pond.position.set(-162, 0.09, 26); pond.scale.set(1.3, 1, 1); pond.userData.noOutline = true; World.group.add(pond);
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; put(GEO.sph0, '#a09a8c', -162 + Math.cos(a) * 11.7, 0, 26 + Math.sin(a) * 9, r() * 3, 0.9, 0.45, 0.7, { ao: 0 }); }
  box('#c8483a', -162, 0.4, 26, 1.6, 0.18, 12, 0, { ao: 0 }); // little red footbridge over the pond
  // shrine hill with torii and steps (generic Shinto shrine)
  const hx = -126, hz = -12;
  put(GEO.sph, '#73a05a', hx, -5.4, hz, 0, 13, 8, 13, { ao: 0, jitter: 0 });
  for (let k = 0; k < 8; k++) box('#cfc6b6', hx, k * 0.33, hz + 13 - k * 0.9, 3, 0.33, 0.9, 0, { ao: 0 });
  const torii = (x, z, s) => { for (const sx of [-1.6, 1.6]) put(GEO.cyl, '#d23a2a', x + sx * s, 0, z, 0, 0.36 * s, 4.6 * s, 0.36 * s); box('#2a2228', x, 4.5 * s, z, 4.8 * s, 0.35 * s, 0.5 * s, 0, { ao: 0 }); box('#d23a2a', x, 3.7 * s, z, 4.0 * s, 0.25 * s, 0.3 * s, 0, { ao: 0 }); };
  torii(hx, hz + 14, 1.0); torii(hx, hz + 6, 0.85);
  const sF = FR(hx, hz - 1, Math.PI); lbox(sF, '#b04030', 0, 2.6, 0, 5, 2.4, 4); lput(sF, GEO.flare, '#3a3440', 0, 5.0, 0, 0, 7, 1.8, 6, { ao: 0 }); lbox(sF, '#8a6a4a', 0, 2.3, 0, 5.6, 0.3, 4.6);
  addCollider(hx, hz - 1, 5, 4, 7.4);
  // stone lanterns
  for (const s of [-1, 1]) { box('#a8a296', hx + s * 3, 2.6, hz + 4, 0.6, 1.2, 0.6, 0, { ao: 0 }); box('#a8a296', hx + s * 3, 3.8, hz + 4, 1.0, 0.25, 1.0, 0, { ao: 0 }); box('#ffd08a', hx + s * 3, 3.35, hz + 4, 0.42, 0.4, 0.42, 0, { kind: 'glow' }); }
  // playground + benches + vending + toilet
  riversidePark(-162, -12);
  for (let k = 0; k < 6; k++) bench(x0 + 10 + k * 10, -3, 0);
  vending(-110.5, 40, Math.PI); vending(-111.7, 40, Math.PI);
  for (let x = x0 + 2; x < x1; x += 7) for (const zz of [z0 + 2.2, z1 - 2.2]) tree(x, zz, 'green', 0.9);
  mapRect(cx, cz, x1 - x0 - 4, z1 - z0 - 4, '#8fbf70'); mapRect(-162, 26, 23, 18, '#7d9ccc');
  World.landmarks.senkaimon = new THREE.Vector3(hx, 2.6, hz + 2);
}
function arcade() {
  // Hanamichi shopping arcade: a covered pedestrian street (x=126) through four blocks
  const lx = 126, z0 = -26, z1 = 110;
  for (let j = 0; j < 4; j++) {
    const bz = -12 + j * 36, zA = bz - 11.5, zB = bz + 11.5, len = zB - zA;
    box('#c8bca8', lx, 0, bz, 7, 0.06, len, 0, { kind: 'flat', ao: 0 }); // tiled lane
    for (let k = 0; k < len; k += 2) put(GEO.ground, k % 4 ? '#b8ac98' : '#d8ccb6', lx, 0.07, zA + k + 1, 0, 7, 1, 0.9, { kind: 'flat', ao: 0, jitter: 0 });
    shopRow(lx - 3.5 - 4.5, bz, len, -Math.PI / 2, 9); shopRow(lx + 3.5 + 4.5, bz, len, Math.PI / 2, 9);
  }
  // roof ribs + translucent canopy over the whole lane
  for (let z = z0; z <= z1; z += 4) {
    for (let i = 0; i < 7; i++) { const a0 = i / 7 * Math.PI, a1 = (i + 1) / 7 * Math.PI, R0 = 4.3; const x0 = lx - Math.cos(a0) * R0, y0 = 7 + Math.sin(a0) * 2.2, x1 = lx - Math.cos(a1) * R0, y1 = 7 + Math.sin(a1) * 2.2; put(GEO.cbox, '#7a7e8a', (x0 + x1) / 2, (y0 + y1) / 2, z, 0, Math.hypot(x1 - x0, y1 - y0), 0.16, 0.16, { rz: Math.atan2(y1 - y0, x1 - x0), ao: 0 }); }
    // paper lanterns + spring banners
    if (z % 8 === 0) { put(GEO.sph, '#ff9a5a', lx - 2.4, 5.6, z, 0, 0.32, 0.42, 0.32, { kind: 'glow' }); put(GEO.sph, '#ff9a5a', lx + 2.4, 5.6, z, 0, 0.32, 0.42, 0.32, { kind: 'glow' }); }
    else { put(GEO.plane, '#f7bccd', lx - 1.2, 6.2, z, Math.PI / 2, 0.6, 1.2, 1, { ao: 0, side: 2 }); put(GEO.plane, '#f7bccd', lx + 1.2, 6.2, z, Math.PI / 2, 0.6, 1.2, 1, { ao: 0, side: 2 }); }
  }
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, z1 - z0, 14, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshBasicMaterial({ color: '#f4ead8', transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }));
  canopy.rotation.x = Math.PI / 2; canopy.scale.set(1, 1, 0.51); canopy.position.set(lx, 7, (z0 + z1) / 2); canopy.userData.noOutline = true; canopy.renderOrder = 4; World.group.add(canopy);
  // entrance gates with the arcade name
  for (const [gz, face] of [[z0 - 3, Math.PI], [z1 + 3, 0]]) {
    for (const s of [-1, 1]) box('#5a5e6a', lx + s * 3.8, 0, gz, 0.5, 9.5, 0.5);
    box('#3a3e4a', lx, 8.6, gz, 8.4, 1.6, 0.5, 0, { ao: 0 });
    S.add('花道商店街 HANAMICHI', lx, 9.4, gz + (face ? -0.27 : 0.27), face, 7.6, 1.3, '#2a2e3a', '#ffd88a', { border: '#ffd88a' });
  }
  mapRect(lx, (z0 + z1) / 2, 7, z1 - z0, '#e0c8a0');
}
function railway(group) {
  // elevated railway N-S at RAIL_X: deck, rails, catenary masts, piers; Karakura Station
  const zA = -330, zB = 330, H = 8.6;
  box('#c4bdb8', RAIL_X, H, 0, 7, 1.3, zB - zA, 0, { ao: 0, jitter: 0 });
  for (const s of [-1, 1]) { box('#958f99', RAIL_X + s * 3.4, H + 1.3, 0, 0.25, 1.0, zB - zA, 0, { ao: 0 }); box('#6a6470', RAIL_X + s * 1.0, H + 1.32, 0, 0.12, 0.14, zB - zA, 0, { ao: 0, jitter: 0 }); }
  for (let z = zA; z <= zB; z += 18) {
    const overRiver = Math.abs(z - RIVER_Z) < 20, base = overRiver ? K.BED : 0;
    if (!(Math.abs(z - K.STATION_Z) < 16)) { box('#b2aba7', RAIL_X, base, z, 2.4, H - base, 2.4, 0, { ao: 1, aoBase: base }); addCollider(RAIL_X, z, 2.4, 2.4, H, -99); }
    put(GEO.cyl6, '#6a6470', RAIL_X + 3.1, H + 1.3, z, 0, 0.18, 5, 0.18); box('#6a6470', RAIL_X + 1.6, H + 6.1, z, 3.4, 0.12, 0.12, 0, { ao: 0 });
  }
  addPlatform(RAIL_X, 0, 7, zB - zA, H + 1.3);
  // station: concourse under the tracks, platforms above with canopies
  const sz = K.STATION_Z;
  const F = FR(RAIL_X, sz, 0);
  lbox(F, '#e6e0d6', 0, 0, 0, 14, H, 30);
  for (const s of [-1, 1]) {
    lput(F, GEO.plane, '#fff2d8', s * 7.04, 1.6, 0, s * Math.PI / 2, 10, 2.8, 1, { kind: 'glow' });
    lbox(F, '#c4bdb8', s * 5, H + 1.3, 0, 3.2, 0.6, 34, { ao: 0 }); // platform slabs
    lbox(F, '#8a8f9c', s * 5.4, H + 5.6, 0, 3.8, 0.2, 30, { ao: 0 }); // canopy
    for (let k = -12; k <= 12; k += 6) lbox(F, '#8a8f9c', s * 6.2, H + 1.9, k, 0.18, 3.7, 0.18, { ao: 0 });
    for (let k = -12; k <= 12; k += 8) lput(F, GEO.plane, '#fff4dc', s * 5.4, H + 5.48, k, 0, 2.0, 0.3, 1, { kind: 'glow', rx: Math.PI / 2 });
    const [nx, nz] = F.at(s * 7.08, -8); S.add('空座町駅 KARAKURA STA.', nx, H - 1.4, nz, s * Math.PI / 2, 8, 1.1, '#2a3a6a', '#ffffff');
    addPlatform(RAIL_X + s * 5, sz, 3.2, 34, H + 1.9);
  }
  addCollider(RAIL_X, sz, 14, 30, H);
  mapRect(RAIL_X, 0, 7, zB - zA, '#9a94a0'); mapRect(RAIL_X, sz, 14, 30, '#d8d2c8');
  World.landmarks.station = new THREE.Vector3(RAIL_X - 12, 0, sz);
}
function stationPlaza(bx, bz) {
  box('#bdb4b0', bx, 0, bz, 23, 0.07, 23, 0, { kind: 'flat', ao: 0 });
  for (let i = -10; i <= 10; i += 2) put(GEO.ground, '#ccc4be', bx + i, 0.08, bz, 0, 0.9, 1, 23, { kind: 'flat', ao: 0, jitter: 0 });
  // round fountain + clock pole + bus shelters + taxis rank
  put(GEO.cyl, '#d0c8bc', bx, 0, bz, 0, 8, 0.6, 8);
  const f = new THREE.Mesh(new THREE.CircleGeometry(3.7, 24), new THREE.MeshBasicMaterial({ color: '#8fb0d8' })); f.rotation.x = -Math.PI / 2; f.position.set(bx, 0.62, bz); f.userData.noOutline = true; World.group.add(f);
  addCollider(bx, bz, 7, 7, 0.6);
  put(GEO.cyl6, '#3a3a44', bx + 8, 0, bz - 8, 0, 0.22, 4.4, 0.22); put(GEO.cyl, '#f4f2ea', bx + 8, 4.4, bz - 8, 0, 1.0, 1.0, 0.2, { rx: Math.PI / 2, ao: 0 });
  for (const s of [-1, 1]) { const F = FR(bx + s * 7, bz + 9, 0); lbox(F, '#9aa4b4', 0, 2.5, 0, 4, 0.12, 1.8, { ao: 0 }); lbox(F, '#9aa4b4', 1.9, 0, 0.8, 0.1, 2.5, 0.1); lbox(F, '#9aa4b4', -1.9, 0, 0.8, 0.1, 2.5, 0.1); lput(F, GEO.plane, '#fff4dc', 0, 1.6, 0.85, 0, 3.6, 1.6, 1, { kind: 'glow' }); bench(bx + s * 7, bz + 9.5, Math.PI); }
  for (let k = 0; k < 6; k++) bench(bx - 9, bz - 8 + k * 3.2, Math.PI / 2);
  for (const [tx, tz] of [[-6, -6], [-6, 6], [6, 0]]) tree(bx + tx * 1.4, bz + tz * 1.4, 'sakura', 0.9);
  mapRect(bx, bz, 23, 23, '#cfc8c2');
}
function scramble(cx, cz) {
  // big diagonal scramble crossing + giant screens at the downtown hub
  for (let k = -9; k <= 9; k += 1.4) { put(GEO.ground, '#f0ead8', cx + k * 0.7, 0.045, cz + k * 0.7, Math.PI / 4, 0.6, 1, 3, { kind: 'flat', ao: 0, jitter: 0 }); put(GEO.ground, '#f0ead8', cx + k * 0.7, 0.045, cz - k * 0.7, -Math.PI / 4, 0.6, 1, 3, { kind: 'flat', ao: 0, jitter: 0 }); }
}
function wires(group) {
  // utility poles along the residential streets with sagging wires (one LineSegments)
  const pts = [];
  for (const zr of ROADS_S) {
    let prev = null;
    for (let x = -226; x <= 226; x += 12) {
      if (ROADS_X.some((rx) => Math.abs(x - rx) < 5.5)) { prev = null; continue; }
      if (x > -180 && x < -108 && zr > -30 && zr < 42) { prev = null; continue; }
      if (x > 112 && x < 140 && zr < 114 && zr > -30) { prev = null; continue; }
      const pz = zr + 6.6; pole(x, pz, 1);
      if (prev !== null) for (const off of [-0.9, 0, 0.9]) for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6, sag = (t) => -Math.sin(t * Math.PI) * 0.55; pts.push(prev + (x - prev) * t0, 8.0 + sag(t0), pz + off, prev + (x - prev) * t1, 8.0 + sag(t1), pz + off); }
      if (prev !== null) for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6, sag = (t) => -Math.sin(t * Math.PI) * 0.8; pts.push(prev + (x - prev) * t0, 7.2 + sag(t0), pz, prev + (x - prev) * t1, 7.2 + sag(t1), pz); }
      prev = x;
    }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const L = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#3a3040', transparent: true, opacity: 0.85 })); L.userData.noOutline = true; group.add(L);
}

// ---------------- minimap base image ----------------
function drawMap() {
  const B = K.bounds, W = B.maxX - B.minX, H = B.maxZ - B.minZ, sc = 2;
  const c = document.createElement('canvas'); c.width = Math.round(W * sc); c.height = Math.round(H * sc);
  const g = c.getContext('2d'); g.fillStyle = '#b9b0a8'; g.fillRect(0, 0, c.width, c.height);
  for (const [x, z, w, d, col] of map2d) { g.fillStyle = col; g.fillRect((x - w / 2 - B.minX) * sc, (z - d / 2 - B.minZ) * sc, w * sc, d * sc); }
  return { canvas: c, minX: B.minX, minZ: B.minZ, scale: sc };
}

// ---------------- build ----------------
export function buildKarakura(opts = {}) {
  clear(); World.realm = 'karakura'; World.size = 240; World.bounds = { ...K.bounds }; World.heightFn = karakuraHeight; World.landmarks = {}; World.viewDist = 230;
  map2d.length = 0;
  const blood = !!opts.bloodMoon;
  R.scene.fog = new THREE.Fog(blood ? '#4a1830' : '#e8b49a', 60, 250);
  skyDome(blood ? '#1a0a2a' : '#5a64c8', blood ? '#b0303a' : '#ffb488', blood ? '#ff3030' : '#fff0c8', new THREE.Vector3(-0.55, 0.16, -1), 16, false, { mid: blood ? '#5a1a3a' : '#e89ab0', glow: blood ? '#ff4a3a' : '#ffd8a0', glowAmt: 0.55, stars: 0.35 });
  clouds(blood ? ['#7a2a4a', '#c04a5a', '#3a1a3a'] : ['#ffc8a8', '#ff9c8e', '#c5a0dc', '#fff0d8', '#f2b0c0'], 30, { y: 40, yr: 90 });
  lights(blood ? '#d07a9a' : '#ffe0c8', blood ? '#3a2050' : '#6a5aa8', blood ? '#ff9a8a' : '#ffd2a8', 1.45, new THREE.Vector3(-55, 26, -60));
  World.sunCamBias = 0.3;
  r = rng(1999);
  b = new Batcher(48, { decal: { mat: () => glowMat({ additive: true, transparent: true }), shadow: false, order: 1 }, far: { mat: () => worldMat({ brush: 0.5 }), shadow: false } });
  b.seed = 99; S = new SignAtlas();
  const G = roadGraph();
  groundAndRoads(G); bridges(); water(World.group);

  // ---- south town blocks ----
  const special = {
    '18,-12': aoiClinic, '-18,-12': riversidePark, '-54,24': tsukimiShop, '18,24': konbini, '-54,60': seiranHigh, '-18,60': schoolField, '18,132': stationPlaza,
  };
  const bxs = [-198, -162, -126, -90, -54, -18, 18, 54, 90, 126, 162, 198], bzS = [-12, 24, 60, 96, 132, 168];
  for (const bx of bxs) for (const bz of bzS) {
    if (bx > -180 && bx < -108 && bz < 42) continue; // big park
    if (bx === 126 && bz < 114) continue; // arcade
    if (bx === RAIL_X) { // narrow strip of houses either side of the viaduct
      if (Math.abs(bz - K.STATION_Z) < 20) continue;
      for (const ox of [-7.5, 7.5]) { house(RAIL_X + ox, bz - 6, 7, 7.5, ox < 0 ? -Math.PI / 2 : Math.PI / 2); house(RAIL_X + ox, bz + 6, 7, 7.5, ox < 0 ? -Math.PI / 2 : Math.PI / 2); }
      continue;
    }
    const sp = special[bx + ',' + bz]; if (sp) { sp(bx, bz); continue; }
    // shopping street along the station road, otherwise residential
    if ((bz === 132 || bz === 96) && bx >= 90 && bx <= 162) { shopRow(bx, bz - 5.5, 22, 0, 9); shopRow(bx, bz + 5.5, 22, Math.PI, 9); continue; }
    if (bz === 132 && bx === -18) { shopRow(bx, bz - 5.5, 22, 0, 9); apartment(bx, bz + 6, 18, 8, Math.PI, 4); continue; }
    residentialBlock(bx, bz);
  }
  bigPark(); arcade(); railway(World.group);
  // riverside: sakura rows on both promenades, benches, a flood-plain ball field
  for (const s of [1, -1]) for (let x = -226; x <= 226; x += 9) { if (K.BRIDGES.some((bx) => Math.abs(x - bx) < 9) || Math.abs(x - RAIL_X) < 6 || Math.abs(x - 162) < 5) continue; tree(x + (r() - 0.5) * 2, RIVER_Z + s * 23.6, 'sakura', 1.05); }
  for (let x = -210; x <= 210; x += 27) { if (Math.abs(x) < 10) continue; bench(x, RIVER_Z + 20.8, Math.PI); bench(x + 6, RIVER_Z - 20.8, 0); }
  { const fx = -60, fz = RIVER_Z + 11; for (const s of [-1, 1]) { box('#e8e4dc', fx + s * 9, K.PLAIN, fz - 1, 0.12, 2.2, 0.12, 0, { ao: 0 }); box('#e8e4dc', fx + s * 9, K.PLAIN, fz + 1, 0.12, 2.2, 0.12, 0, { ao: 0 }); box('#e8e4dc', fx + s * 9, K.PLAIN + 2.2, fz, 0.12, 0.12, 2.2, 0, { ao: 0 }); } }

  // ---- north bank: downtown ----
  const bzN = [-104, -140, -176, -212];
  for (const bx of bxs) for (const bz of bzN) {
    if (bx === RAIL_X) { tower(bx - 7, bz, 8, 20, 14 + r() * 10); tower(bx + 7, bz, 8, 20, 14 + r() * 10); continue; }
    const centre = Math.max(0, 1 - Math.hypot(bx * 0.8, (bz + 160) * 1.2) / 240);
    if (bz === -104) { // lower riverside offices + shops facing the river
      shopRow(bx, bz + 6, 22, Math.PI, 9); tower(bx, bz - 5, 20, 10, 10 + r() * 10); continue;
    }
    towerBlock(bx, bz, 0.8 + centre * 2.4);
  }
  scramble(0, -122);
  // giant screens on the hub
  S.add('KARAKURA FM 88.1', -11.5, 22, -133.2, 0, 14, 5, '#1e2a4a', '#9fe8ff', { border: '#9fe8ff' });
  S.add('空座 SUMMER FESTIVAL', 12, 18, -133.2, 0, 12, 4, '#4a1e3a', '#ffd0e8', { border: '#ffd0e8' });
  // far skyline ring (silhouettes in the haze)
  for (let i = 0; i < 46; i++) { const a = -Math.PI + (i / 46) * Math.PI * 2, d = 290 + r() * 60; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > 40) continue; const h = 30 + r() * 70; box(pick(['#a4a8c0', '#9ca0ba', '#b0b0c4']), x, 0, z, 14 + r() * 12, h, 14 + r() * 12, 0, { kind: 'far', ao: 0 }); }

  // ---- streets: lamps, vending ----
  for (const xr of ROADS_X) for (let z = -18; z <= 196; z += 24) streetLamp(xr - 4.4, z, 0);
  for (const xr of ROADS_X) for (let z = -230; z <= -96; z += 24) streetLamp(xr + 4.4, z, Math.PI);
  wires(World.group);

  b.flush(World.group, World.chunks);
  const sm = S.mesh(); if (sm) World.group.add(sm);
  World.nav = G; World.mapImage = drawMap();
  World.spawn = new THREE.Vector3(-8, 0, -24);
  World.landmarks.bridge = new THREE.Vector3(0, 0, -24);
  World.landmarks.arcade = new THREE.Vector3(126, 0, 40);
  World.landmarks.school = new THREE.Vector3(-18, 0, 60);
  World.landmarks.hub = new THREE.Vector3(0, 0, -122);
  World.landmarks.garganta = new THREE.Vector3(-60, K.PLAIN, RIVER_Z + 11); // flood-plain field
  World.landmarks.hell = new THREE.Vector3(198, 0, 186);
  World.landmarks.clinic = new THREE.Vector3(14, 0, -18);
  World.landmarks.shop = new THREE.Vector3(-54, 0, 14);
  FX.grade.set('#fff0e0'); FX.gradeTarget = 0.0;
  return { spawn: World.spawn.clone() };
}
