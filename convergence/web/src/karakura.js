// Karakura Town, built as a recognisable place rather than a box grid:
// the Onose river with grassy embankments and a road bridge, an elevated railway,
// low two-storey Japanese houses with gabled tile roofs and block walls, utility
// poles with sagging wires, vending machines, a riverside park, Kurosaki Clinic,
// Urahara Shop, Karakura High, a convenience store, and a downtown skyline across
// the river. Static geometry is merged per material so it runs on phones.
// Ambient life: pedestrians, cars, a passing train, crows and drifting petals.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { R, toonMat, addOutlines, FX } from './render.js';
import { World, rng, addCollider, clear, lights, skyDome, clouds } from './world.js';

// ---------- static batching ----------
let B; // { key: { mat, geos: [] } }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function put(geo, color, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, opts = {}) {
  const g = geo.clone();
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(opts.rx || 0, ry, opts.rz || 0)), _s.set(sx, sy, sz)); g.applyMatrix4(_m);
  const key = (opts.basic ? 'b' : opts.noOutline ? 'n' : 't') + color;
  if (!B[key]) B[key] = { mat: opts.basic ? new THREE.MeshBasicMaterial({ color }) : toonMat(color), geos: [], basic: !!opts.basic, noOutline: !!opts.noOutline || !!opts.basic, shadow: !opts.basic };
  // strip to the shared attribute set so everything merges
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  B[key].geos.push(g.index ? g.toNonIndexed() : g);
}
function flush() {
  const outl = new THREE.Group();
  for (const k in B) {
    const { mat, geos, noOutline, shadow } = B[k]; if (!geos.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.castShadow = mesh.receiveShadow = shadow; mesh.userData.noOutline = noOutline;
    (noOutline ? World.group : outl).add(mesh);
  }
  World.group.add(outl); // backgrounds stay line-free and lower contrast so outlined fighters pop (Storm 4 practice)
}
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 8), PLANE = new THREE.PlaneGeometry(1, 1);
const SPH = new THREE.SphereGeometry(1, 10, 7);
const PRISM = (() => { // gable roof: triangular prism, ridge along x, base 1x1, height 1
  const g = new THREE.BufferGeometry();
  const v = [-.5, 0, -.5, .5, 0, -.5, .5, 1, 0, -.5, 0, -.5, .5, 1, 0, -.5, 1, 0, // front slope
    .5, 0, .5, -.5, 0, .5, -.5, 1, 0, .5, 0, .5, -.5, 1, 0, .5, 1, 0, // back slope
    -.5, 0, .5, -.5, 0, -.5, -.5, 1, 0, .5, 0, -.5, .5, 0, .5, .5, 1, 0]; // gables
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(v.length / 3 * 2).fill(0), 2)); g.computeVertexNormals(); return g;
})();
const box = (c, x, y, z, w, h, d, ry = 0, o) => put(BOX, c, x, y + h / 2, z, ry, w, h, d, o);

// ---------- palette (dusk, painted) ----------
const WALLS = ['#f3e6cf', '#e9d6bb', '#dfe3e6', '#f1d9c4', '#cfdbe0', '#efe3d2', '#e6cfc0', '#d9d4c8'];
const ROOFS = ['#3e4a63', '#4a3f4f', '#5a4038', '#36495a', '#4d5560', '#6a3a34'];
const ROAD = '#55505e', WALK = '#a49aa4', CURB = '#cfc6cc', BLOCKWALL = '#b9b3b0', GRASS = '#74b25a', GRASS2 = '#5d9c4c';

// ---------- canvas text signs ----------
function sign(text, x, y, z, ry, w, h, bg, fg, font = 'bold 64px Oswald, sans-serif', glow = false) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = parseInt(font.match(/(\d+)px/)[1]); while (g.measureText(text).width > c.width - 50 && size > 10) { size -= 4; g.font = font.replace(/\d+px/, size + 'px'); }
  g.fillText(text, c.width / 2, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.noOutline = true; World.group.add(m);
  return m;
}

// ---------- building pieces ----------
// two-storey Japanese house. Front faces -z rotated by ry (0 = faces -z).
function house(x, z, w, d, ry, r) {
  const wall = WALLS[Math.floor(r() * WALLS.length)], roof = ROOFS[Math.floor(r() * ROOFS.length)];
  const h = 5.6 + r() * 0.8, cs = Math.cos(ry), sn = Math.sin(ry);
  const L = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs]; // local → world
  box(wall, x, 0, z, w, h, d, ry);
  // first-floor eave band + second floor slightly set back on some
  const [ex, ez] = L(0, -d / 2 - 0.45); box(roof, ex, 2.75, ez, w + 0.4, 0.18, 1.0, ry);
  // gable roof, overhanging
  const rh = 1.5 + r() * 0.6; put(PRISM, roof, x, h, z, ry, w + 1.0, rh, d + 1.2);
  // windows: front + back, two floors; some lit
  const nW = Math.max(1, Math.floor(w / 2.6));
  for (let fl = 0; fl < 2; fl++) for (let i = 0; i < nW; i++) for (const side of [-1, 1]) {
    const lx = -w / 2 + (i + 0.5) * (w / nW), lz = side * (d / 2 + 0.03);
    const [wx, wz] = L(lx, lz); const lit = r() < 0.4;
    put(PLANE, lit ? '#ffcf86' : '#4a5878', wx, 1.6 + fl * 2.8, wz, ry + (side < 0 ? Math.PI : 0), 1.3, 1.1, 1, { basic: true });
    const [fx, fz] = L(lx, side * (d / 2 + 0.06)); put(PLANE, '#e8e2d8', fx, 1.6 + fl * 2.8 - 0.62, fz, ry + (side < 0 ? Math.PI : 0), 1.5, 0.12, 1, { basic: true });
  }
  // entrance door + small porch roof
  const [dx, dz] = L(w * 0.3, -d / 2 - 0.04); put(PLANE, '#6a4a3a', dx, 1.05, dz, ry + Math.PI, 1.0, 2.1, 1, { basic: true });
  // balcony on the second floor (laundry pole vibe)
  if (r() < 0.5) { const [bx, bz] = L(-w * 0.15, -d / 2 - 0.55); box('#d8d4d0', bx, 3.2, bz, w * 0.5, 0.9, 0.08, ry); box('#9a9aa2', bx, 3.15, bz + 0, w * 0.5, 0.08, 1.0, ry); }
  // AC unit
  if (r() < 0.6) { const [ax, az] = L(w / 2 + 0.35, 0); box('#e4e4e0', ax, 0.1, az, 0.6, 0.6, 0.9, ry); }
  addCollider(x, z, Math.abs(cs) > 0.5 ? w : d, Math.abs(cs) > 0.5 ? d : w, h + rh);
}
// block wall around a lot with a gap on the street side
function lotWall(x, z, w, d, r) {
  const t = 0.25, h = 1.3, c = r() < 0.5 ? BLOCKWALL : '#c9c1b8';
  box(c, x, 0, z + d / 2, w, h, t); box(c, x - w / 2, 0, z, t, h, d); box(c, x + w / 2, 0, z, t, h, d);
  box(c, x - w * 0.3, 0, z - d / 2, w * 0.4, h, t); box(c, x + w * 0.38, 0, z - d / 2, w * 0.24, h, t);
}
function tower(x, z, w, d, h, r) { // downtown mid-rise
  const c = ['#d8dde4', '#c9ced8', '#e8dccb', '#b8c2cf', '#d6c8c0', '#a9b4c4'][Math.floor(r() * 6)];
  box(c, x, 0, z, w, h, d); box('#6a7282', x, h, z, w + 0.3, 0.4, d + 0.3);
  const rows = Math.floor((h - 2) / 2.6), cols = Math.max(1, Math.floor(w / 2.2));
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { if (r() < 0.25) continue;
    const lit = r() < 0.42; const wx = x - w / 2 + (j + 0.5) * (w / cols), wy = 2.2 + i * 2.6;
    put(PLANE, lit ? '#ffd796' : '#56648a', wx, wy, z + d / 2 + 0.03, 0, 1.2, 1.4, 1, { basic: true });
    put(PLANE, lit ? '#ffd796' : '#56648a', wx, wy, z - d / 2 - 0.03, Math.PI, 1.2, 1.4, 1, { basic: true });
  }
  if (r() < 0.3) { box('#8a8f99', x, h, z, 1.2, 3, 1.2); } // rooftop water tank / antenna
  addCollider(x, z, w, d, h + 0.4);
}
function tree(x, z, r, blossom) {
  box('#7a5236', x, 0, z, 0.45, 3.2, 0.45);
  const c = blossom ? (r() < 0.5 ? '#f6b2c6' : '#f19ab4') : (r() < 0.5 ? GRASS2 : '#4f9244');
  for (let i = 0; i < 4; i++) put(SPH, c, x + (r() - 0.5) * 2, 3.8 + r() * 1.4, z + (r() - 0.5) * 2, 0, 1.4 + r() * 0.6, 1.1 + r() * 0.5, 1.4 + r() * 0.6);
}
function pole(x, z) { put(CYL, '#4a4650', x, 4.5, z, 0, 0.32, 9, 0.32); box('#4a4650', x, 8.1, z, 2.2, 0.16, 0.16, Math.PI / 2); box('#6a6670', x + 0.3, 6.6, z, 0.5, 0.7, 0.5); }
function vending(x, z, ry, c) { box(c, x, 0, z, 1.0, 1.9, 0.8, ry); const f = new THREE.Vector3(0, 0, -0.42).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); put(PLANE, '#f4fbff', x + f.x, 1.15, z + f.z, ry + Math.PI, 0.8, 0.9, 1, { basic: true }); }
function streetLamp(x, z) { put(CYL, '#3a3842', x, 2.8, z, 0, 0.16, 5.6, 0.16); box('#fff4cc', x, 5.5, z, 0.5, 0.18, 0.35, 0, { basic: true });
  const glow = new THREE.Mesh(new THREE.CircleGeometry(2.4, 16), new THREE.MeshBasicMaterial({ color: '#ffe3a0', transparent: true, opacity: 0.12, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.set(x, 0.05, z); glow.userData.noOutline = true; World.group.add(glow); }

// ---------- layout ----------
const RIVER_Z = -51, RIVER_HALF = 7, BANK = 15; // water z∈[-58,-44], banks to z=-36 / -66
const ROADS_X = [-72, -36, 0, 36, 72], ROADS_Z = [-30, 6, 42, 78];
const RAIL_X = 54;

export function buildKarakura(opts = {}) {
  clear(); B = {}; World.realm = 'karakura'; World.size = 108;
  const blood = !!opts.bloodMoon;
  R.scene.fog = new THREE.Fog(blood ? '#4a1830' : '#eaa58a', 70, 260);
  skyDome(blood ? '#1a0a2a' : '#4b5bd0', blood ? '#b0303a' : '#ffb27a', blood ? '#ff3030' : '#fff1c8', new THREE.Vector3(-160, 55, -260), 18);
  clouds(blood ? ['#7a2a4a', '#c04a5a', '#3a1a3a'] : ['#ffc8a8', '#ff9c8e', '#c5a0dc', '#fff0d8']);
  lights(blood ? '#d07a9a' : '#ffd8bc', blood ? '#3a2050' : '#6c5aa8', blood ? '#ff9a8a' : '#fff0e0', 1.5, new THREE.Vector3(-40, 35, -30));
  const r = rng(1999);

  // ground: south town, north town, river channel
  box(ROAD, 0, -0.5, 37, 240, 0.5, 146);              // south z∈[-36,110]
  box(ROAD, 0, -0.5, -138, 240, 0.5, 144);            // north z∈[-210,-66]
  // embankments (sloped grass) + water
  for (const s of [1, -1]) {
    const zTop = RIVER_Z + s * BANK, zLow = RIVER_Z + s * RIVER_HALF;
    const len = Math.hypot(BANK - RIVER_HALF, 2.6), ang = Math.atan2(2.6, BANK - RIVER_HALF);
    put(BOX, GRASS, 0, -1.3, (zTop + zLow) / 2, 0, 240, 0.3, len, { rx: -s * ang });
    box('#d9d2c4', 0, -0.25, zTop + s * 0.3, 240, 0.25, 0.6); // concrete lip
  }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(240, RIVER_HALF * 2 + 1), new THREE.MeshBasicMaterial({ color: '#5f7fc4', transparent: true, opacity: 0.92 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, -2.55, RIVER_Z); water.userData.noOutline = true; World.group.add(water);
  const shimmer = new THREE.Mesh(new THREE.PlaneGeometry(240, 3), new THREE.MeshBasicMaterial({ color: '#ffd2a0', transparent: true, opacity: 0.25, depthWrite: false }));
  shimmer.rotation.x = -Math.PI / 2; shimmer.position.set(0, -2.5, RIVER_Z); shimmer.userData.noOutline = true; World.group.add(shimmer); World.shimmer = shimmer;
  // the river is blocked except at the bridge (you can still fly over it)
  addCollider(-57, RIVER_Z, 102, 30, 6); addCollider(57, RIVER_Z, 102, 30, 6);
  // road bridge (x∈[-6,6])
  box('#c9c3bc', 0, -0.5, RIVER_Z, 12, 0.5, 32);
  for (const s of [-1, 1]) { box('#e6e0d6', s * 6, 0, RIVER_Z, 0.3, 1.1, 32); for (let k = -14; k <= 14; k += 2) box('#e6e0d6', s * 6, 0, RIVER_Z + k, 0.2, 1.1, 0.2); }
  put(CYL, '#b8b1a8', 0, -2.8, RIVER_Z, 0, 10, 0.6, 3.4, { rx: Math.PI / 2 });
  for (const s of [-1, 1]) box('#b8b1a8', 0, -2.8, RIVER_Z + s * 7.2, 2.4, 2.6, 1.6);

  // sidewalks + curbs + lane marks (south)
  for (const zr of ROADS_Z) { box(WALK, 0, 0, zr - 5.2, 240, 0.14, 2.2); box(WALK, 0, 0, zr + 5.2, 240, 0.14, 2.2);
    for (let k = -110; k < 110; k += 7) put(PLANE, '#f2ecdc', k, 0.02, zr, 0, 3, 0.22, 1, { basic: true, rx: -Math.PI / 2 }); }
  for (const xr of ROADS_X) { box(WALK, xr - 5.2, 0, 37, 2.2, 0.14, 146); box(WALK, xr + 5.2, 0, 37, 2.2, 0.14, 146);
    for (let k = -36; k < 110; k += 7) put(PLANE, '#f2ecdc', xr, 0.02, k, 0, 0.22, 3, 1, { basic: true, rx: -Math.PI / 2 }); }
  // zebra crossings at the bridge
  for (let k = -4; k <= 4; k += 1.4) put(PLANE, '#f4f0e6', k, 0.03, -25, 0, 0.8, 3.4, 1, { basic: true, rx: -Math.PI / 2 });

  // blocks of the south town
  const blocksX = [-90, -54, -18, 18, 90], blocksZ = [-12, 24, 60, 96];
  const special = {};
  special['-18,-12'] = park; special['18,-12'] = kurosakiClinic; special['-54,24'] = uraharaShop; special['18,24'] = konbini;
  special['-54,60'] = school; special['-18,60'] = schoolField;
  for (const bx of blocksX) for (const bz of blocksZ) {
    const sp = special[bx + ',' + bz];
    if (sp !== park && sp !== schoolField) box('#a59ca0', bx, 0, bz, 27, 0.12, 27);
    if (sp) { sp(bx, bz, r); continue; }
    residentialBlock(bx, bz, r);
  }
  // the column between road 36 and 72 is the railway corridor: a narrow strip of houses either side
  for (const bz of blocksZ) for (const ox of [-8.5, 8.5]) { const x = RAIL_X + ox; house(x, bz - 7, 7, 8, ox < 0 ? -Math.PI / 2 : Math.PI / 2, r); house(x, bz + 7, 7, 8, ox < 0 ? -Math.PI / 2 : Math.PI / 2, r); }

  // utility poles + wires along the E-W streets, lamps on N-S streets
  const wirePts = [];
  for (const zr of ROADS_Z) { let prev = null; for (let x = -102; x <= 102; x += 13) { const px = x + (x % 26 ? 0 : 0.5), pz = zr + 4.6; pole(px, pz);
    if (prev) for (const off of [-0.9, 0, 0.9]) for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6, sag = (t) => -Math.sin(t * Math.PI) * 0.6;
      wirePts.push(prev.x + (px - prev.x) * t0, 8.1 + sag(t0), pz + off, prev.x + (px - prev.x) * t1, 8.1 + sag(t1), pz + off); }
    prev = { x: px }; } }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wirePts, 3));
  const wires = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#241c28' })); wires.userData.noOutline = true; World.group.add(wires);
  for (const xr of ROADS_X) for (let z = -24; z <= 100; z += 24) streetLamp(xr - 4.4, z);

  // elevated railway (N-S at RAIL_X), crossing the river
  box('#bdb6b2', RAIL_X, 8.4, 0, 6, 1.2, 330);
  for (const s of [-1, 1]) box('#8a8590', RAIL_X + s * 2.9, 9.6, 0, 0.2, 1.0, 330);
  for (let z = -160; z <= 110; z += 16) { if (Math.abs(z - RIVER_Z) < 6) continue; box('#a9a2a0', RAIL_X, z > -66 && z < -36 ? -2.6 : 0, z, 2.2, z > -66 && z < -36 ? 11 : 8.4, 2.2); }
  for (let z = -160; z <= 110; z += 8) put(CYL, '#5a5660', RAIL_X + 2.6, 11.5, z, 0, 0.12, 3.6, 0.12);
  // pier colliders
  for (let z = -30; z <= 110; z += 16) addCollider(RAIL_X, z, 2.2, 2.2, 8.4);

  // north bank: riverside road + downtown skyline
  box(WALK, 0, 0, -69, 240, 0.14, 2.4);
  for (let x = -100; x <= 100; x += 18) { if (Math.abs(x - RAIL_X) < 8 || Math.abs(x) < 8) continue; tower(x + (r() - 0.5) * 4, -84 - r() * 6, 10 + r() * 5, 10 + r() * 4, 12 + r() * 22, r); }
  for (let x = -110; x <= 110; x += 15) { if (Math.abs(x - RAIL_X) < 8) continue; tower(x, -112 - r() * 20, 10 + r() * 6, 10, 22 + r() * 40, r); }
  for (let i = 0; i < 30; i++) { const a = -Math.PI * 0.95 + r() * Math.PI * 0.9 - Math.PI * 0.025, d = 175 + r() * 50; tower(Math.cos(a) * d, Math.sin(a) * d, 12 + r() * 10, 12 + r() * 10, 20 + r() * 60, r); }
  World.colliders = World.colliders.filter((c) => Math.abs(c.minX) < 140 && Math.abs(c.minZ) < 140);
  // distant hills behind the south town
  for (let i = 0; i < 9; i++) put(SPH, i % 2 ? '#6d8fa0' : '#7d9cb0', -160 + i * 40, -10, 190 + (i % 3) * 12, 0, 40 + r() * 20, 30 + r() * 16, 22, { noOutline: true });

  flush();
  life(r);
  FX.grade.set('#fff0e0'); FX.gradeTarget = 0.0;
  return { spawn: new THREE.Vector3(-14, 0, -16) };
}

function residentialBlock(bx, bz, r) {
  // 4 lots per block; each lot has a house set back behind a block wall
  for (const [ox, oz] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) {
    if (r() < 0.1) { tree(bx + ox, bz + oz, r, r() < 0.4); continue; } // empty lot with a tree
    const x = bx + ox, z = bz + oz, w = 7 + r() * 3, d = 6.5 + r() * 2;
    const ry = oz < 0 ? 0 : Math.PI; // face the nearest E-W street
    house(x, z + (oz < 0 ? 0.5 : -0.5), w, d, ry, r);
    if (r() < 0.6) lotWall(x, z, 12.5, 12, r);
    if (r() < 0.25) tree(x + (ox < 0 ? -5 : 5), z + (oz < 0 ? -4.6 : 4.6), r, r() < 0.5);
  }
  if (r() < 0.35) vending(bx + (r() < 0.5 ? -13 : 13), bz - 13, 0, ['#d23a3a', '#2a6ad0', '#f2f2f2'][Math.floor(r() * 3)]);
}

function park(bx, bz, r) {
  box(GRASS, bx, 0, bz, 27, 0.2, 27);
  box('#cdb898', bx, 0, bz, 3, 0.22, 27); box('#cdb898', bx, 0, bz, 27, 0.22, 3);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; tree(bx + Math.cos(a) * 11.5, bz + Math.sin(a) * 11.5, r, i % 2 === 0); }
  // swings + slide (the park where so many fights start)
  const sx = bx + 6, sz = bz + 6;
  for (const s of [-1.6, 1.6]) { put(CYL, '#d84a3a', sx + s, 1.4, sz, 0, 0.14, 2.8, 0.14, { rz: s * 0.15 }); }
  box('#d84a3a', sx, 2.75, sz, 3.6, 0.14, 0.14); box('#4a4a52', sx - 0.6, 0.5, sz, 0.7, 0.06, 0.3); box('#4a4a52', sx + 0.6, 0.5, sz, 0.7, 0.06, 0.3);
  box('#3a8ad0', bx - 6, 0, bz + 6, 1.4, 2, 1.4); put(BOX, '#f2c23a', bx - 6, 1.0, bz + 8.2, 0, 1.2, 0.12, 3.6, { rx: 0.55 });
  for (const [x, z] of [[bx - 8, bz - 3], [bx + 3, bz - 8]]) { box('#8a5a3a', x, 0.45, z, 2.2, 0.12, 0.6); box('#5a5660', x - 0.9, 0, z, 0.12, 0.45, 0.5); box('#5a5660', x + 0.9, 0, z, 0.12, 0.45, 0.5); }
}
function kurosakiClinic(bx, bz, r) {
  // a white two-storey family house with the clinic on the ground floor, facing the river road
  const x = bx - 2, z = bz - 4, w = 14, d = 9;
  box('#f4f2ec', x, 0, z, w, 6.2, d); put(PRISM, '#3e5472', x, 6.2, z, 0, w + 1, 1.8, d + 1.2);
  box('#3e5472', x, 2.9, z - d / 2 - 0.5, w + 0.4, 0.2, 1.1);
  for (let i = 0; i < 4; i++) for (let f = 0; f < 2; f++) put(PLANE, f === 0 && i < 2 ? '#d8f0ff' : (r() < 0.5 ? '#ffcf86' : '#4a5878'), x - 5 + i * 3.3, 1.5 + f * 2.9, z - d / 2 - 0.03, Math.PI, 1.6, 1.2, 1, { basic: true });
  put(PLANE, '#9fb4c8', x + 4.5, 1.1, z - d / 2 - 0.04, Math.PI, 1.8, 2.2, 1, { basic: true }); // glass clinic door
  addCollider(x, z, w, d, 8);
  lotWall(x, z + 1, w + 3, d + 5, () => 0.9);
  sign('KUROSAKI CLINIC', x - 1.5, 3.55, z - d / 2 - 0.62, Math.PI, 5.6, 0.9, '#f8f8f2', '#1e3a8a', 'bold 72px Oswald, sans-serif');
  box('#e8e8e4', x + 7.6, 0, z - 6.5, 0.2, 2.2, 0.9); sign('KUROSAKI', x + 7.48, 1.6, z - 6.5, -Math.PI / 2, 0.85, 0.3, '#f8f8f2', '#222');
  house(bx + 8, bz + 7, 7, 7, Math.PI, r); tree(bx - 9, bz + 8, r, true);
}
function uraharaShop(bx, bz, r) {
  // a low wooden sweet shop with sliding doors and a dirt front lot (good for training)
  const x = bx, z = bz + 4, w = 12, d = 7;
  box('#8a6a4a', x, 0, z, w, 3.6, d); put(PRISM, '#4a3a34', x, 3.6, z, 0, w + 1.6, 1.8, d + 1.6);
  box('#3a2a24', x, 3.3, z - d / 2 - 0.6, w + 0.8, 0.2, 1.4);
  for (let i = 0; i < 5; i++) put(PLANE, i % 2 ? '#f2e6c8' : '#e8dab8', x - 4.8 + i * 2.4, 1.3, z - d / 2 - 0.03, Math.PI, 2.2, 2.4, 1, { basic: true });
  for (let i = 0; i < 6; i++) box('#5a4030', x - 5 + i * 2, 0, z - d / 2 - 0.05, 0.12, 2.6, 0.1);
  sign('URAHARA SHOP', x, 4.35, z - d / 2 - 1.3, Math.PI, 5.2, 1.0, '#3a2418', '#f4e2b8', 'bold 70px serif');
  box('#cdb898', x, 0, bz - 6, 22, 0.16, 12); // dirt lot
  addCollider(x, z, w, d, 5.4);
  box('#6a5040', bx - 9, 0, bz - 4, 0.3, 1.2, 10); box('#6a5040', bx + 9, 0, bz - 4, 0.3, 1.2, 10);
  house(bx - 8, bz + 12, 7, 6, Math.PI, r); house(bx + 8, bz + 12, 7, 6, Math.PI, r);
}
function konbini(bx, bz, r) {
  const x = bx - 4, z = bz - 6, w = 13, d = 9;
  box('#f6f6f2', x, 0, z, w, 4.2, d); box('#2a8a4a', x, 3.4, z - d / 2 - 0.05, w, 0.4, 0.1); box('#3a6ad0', x, 3.0, z - d / 2 - 0.05, w, 0.4, 0.1);
  put(PLANE, '#fff9e8', x, 1.4, z - d / 2 - 0.06, Math.PI, w - 1, 2.4, 1, { basic: true });
  sign('24H MART', x, 3.75, z - d / 2 - 0.2, Math.PI, 4, 0.7, '#ffffff', '#2a8a4a');
  addCollider(x, z, w, d, 4.2);
  vending(x + 8, z - 3, 0, '#d23a3a'); vending(x + 9.2, z - 3, 0, '#2a6ad0');
  box(WALK, x, 0, bz - 12, 20, 0.1, 6);
  house(bx + 7, bz + 7, 8, 7, Math.PI, r); house(bx - 7, bz + 7, 8, 7, Math.PI, r);
}
function school(bx, bz, r) {
  // Karakura High: long four-storey block with a clock, facing the sports ground to the east
  const x = bx, z = bz + 2, w = 10, d = 30, h = 14;
  box('#efece4', x, 0, z, w, h, d); box('#b8b4ae', x, h, z, w + 0.4, 0.5, d + 0.4);
  for (let f = 0; f < 4; f++) for (let i = 0; i < 9; i++) put(PLANE, r() < 0.3 ? '#ffd796' : '#6a7aa0', x + w / 2 + 0.03, 1.8 + f * 3.3, z - 13 + i * 3.25, Math.PI / 2, 2.3, 1.6, 1, { basic: true });
  for (let f = 0; f < 4; f++) box('#d8d4cc', x + w / 2 + 0.3, 0.9 + f * 3.3, z, 0.6, 0.2, d);
  put(CYL, '#f8f6f0', x + w / 2 + 0.1, h - 2.2, z, 0, 2.6, 0.2, 2.6, { rz: Math.PI / 2 }); put(CYL, '#2a2a30', x + w / 2 + 0.25, h - 2.2, z, 0, 2.2, 0.06, 2.2, { rz: Math.PI / 2 });
  box('#2a2a30', x + w / 2 + 0.32, h - 2.2, z, 0.04, 0.9, 0.08); box('#2a2a30', x + w / 2 + 0.32, h - 2.0, z, 0.04, 0.08, 0.7);
  sign('KARAKURA HIGH SCHOOL', x + w / 2 + 0.2, 3.4, z + 10, Math.PI / 2, 6, 0.8, '#f8f6f0', '#30303a', 'bold 56px serif');
  addCollider(x, z, w, d, h + 0.5);
}
function schoolField(bx, bz, r) {
  box('#c9a77a', bx, 0, bz, 27, 0.16, 27);
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; put(PLANE, '#f4efe4', bx + Math.cos(a) * 9, 0.2, bz + Math.sin(a) * 6, -a, 1.6, 0.22, 1, { basic: true, rx: -Math.PI / 2 }); }
  for (const s of [-1, 1]) { box('#e8e4dc', bx + s * 12, 0, bz, 0.15, 2.4, 3.2); box('#e8e4dc', bx + s * 12, 2.4, bz, 0.15, 0.15, 3.2); }
  // chain-link fence
  for (const s of [-1, 1]) { box('#7a9a7a', bx, 0, bz + s * 13.4, 27, 2.6, 0.08, 0, { noOutline: true }); box('#7a9a7a', bx + s * 13.4, 0, bz, 0.08, 2.6, 27, 0, { noOutline: true }); }
}

// ---------- ambient life ----------
function figure(top, bottom, skin, hair) {
  const g = new THREE.Group();
  const m = (c) => toonMat(c);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.42, 4, 8), m(top)); torso.position.y = 1.2; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), m(skin)); head.position.y = 1.68; g.add(head);
  const hr = new THREE.Mesh(new THREE.SphereGeometry(0.185, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), m(hair)); hr.position.y = 1.7; hr.rotation.x = -0.25; g.add(hr);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const lp = new THREE.Group(); lp.position.set(s * 0.1, 0.86, 0); const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.62, 3, 6), m(bottom)); l.position.y = -0.42; lp.add(l); g.add(lp); legs.push(lp);
    const ap = new THREE.Group(); ap.position.set(s * 0.28, 1.42, 0); const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.48, 3, 6), m(top)); a.position.y = -0.3; ap.add(a); g.add(ap); arms.push(ap);
  }
  addOutlines(g, 0.012);
  g.userData = { legs, arms };
  return g;
}
const OUTFITS = [['#1f2a4a', '#1f2a4a'], ['#f4f4f0', '#3a3f5a'], ['#c8483a', '#2a2a36'], ['#e8d8b0', '#4a5a7a'], ['#6a8a5a', '#3a3a40'], ['#f0c0c8', '#f4f4f0'], ['#2a2a32', '#2a2a32'], ['#4a7ac0', '#e8e4dc']];
function car(color) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 3.8), toonMat(color)); b.position.y = 0.65; g.add(b);
  const c = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 2.0), toonMat('#3a4458')); c.position.set(0, 1.25, -0.2); g.add(c);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 1.9), toonMat(color)); roof.position.set(0, 1.58, -0.2); g.add(roof);
  for (const [x, z] of [[-0.85, 1.2], [0.85, 1.2], [-0.85, -1.2], [0.85, -1.2]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 10), toonMat('#1a1a1e')); w.rotation.z = Math.PI / 2; w.position.set(x, 0.33, z); g.add(w); }
  for (const s of [-0.6, 0.6]) { const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshBasicMaterial({ color: '#fff6d0' })); hl.position.set(s, 0.7, 1.91); hl.userData.noOutline = true; g.add(hl);
    const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.16), new THREE.MeshBasicMaterial({ color: '#ff3a3a' })); tl.position.set(s, 0.75, -1.91); tl.rotation.y = Math.PI; tl.userData.noOutline = true; g.add(tl); }
  b.castShadow = true; addOutlines(g, 0.02);
  return g;
}
function life(r) {
  const G = World.group, focus = () => World.focus || R.camera.position;
  // pedestrians walking the sidewalks (the living can't see Hollows — they keep walking)
  const peds = [];
  for (let i = 0; i < 18; i++) {
    const [top, bot] = OUTFITS[i % OUTFITS.length];
    const f = figure(top, bot, ['#f2d2bc', '#e8c4a8', '#d8b090'][i % 3], ['#1a1a20', '#3a2a20', '#6a4a30', '#1a1a20'][i % 4]);
    const alongX = i % 2 === 0, lane = alongX ? ROADS_Z[i % ROADS_Z.length] : ROADS_X[i % ROADS_X.length];
    const side = (i % 4 < 2 ? -1 : 1) * 5.2, dir = i % 3 ? 1 : -1;
    const p = { f, alongX, lane: lane + side, dir, t: -100 + r() * 200, speed: 1.1 + r() * 0.5, ph: r() * 6, h: 0.9 + r() * 0.15, min: alongX ? -104 : -30, max: alongX ? 104 : 104 };
    f.scale.setScalar(p.h); G.add(f); peds.push(p);
  }
  // cars on the E-W streets
  const cars = [];
  ['#e8e8e4', '#c8323a', '#2a4a8a', '#f2f2f0', '#3a3a40', '#d8c040', '#8ab0c8'].forEach((c, i) => {
    const m = car(c); const zr = ROADS_Z[i % ROADS_Z.length]; const dir = i % 2 ? 1 : -1;
    const o = { m, z: zr + dir * 2.2, x: -100 + r() * 200, dir, v: 9 + r() * 4, vc: 0 }; m.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; G.add(m); cars.push(o);
  });
  // train
  const train = new THREE.Group();
  for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.2, 17), toonMat(k === 0 ? '#e8ecf0' : '#dfe4ea')); c.position.set(0, 1.6, k * 18); train.add(c);
    const s = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.5, 17.05), toonMat('#2a8a5a')); s.position.set(0, 1.2, k * 18); train.add(s);
    for (const sx of [-1.53, 1.53]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.0), new THREE.MeshBasicMaterial({ color: '#ffe6b0', side: THREE.DoubleSide })); w.position.set(sx, 2.3, k * 18); w.rotation.y = Math.PI / 2; w.userData.noOutline = true; train.add(w); } }
  addOutlines(train, 0.02); train.position.set(RAIL_X, 9, 400); G.add(train);
  let trainT = 8;
  // crows circling high over the town
  const crows = [];
  const crowGeo = new THREE.BufferGeometry(); crowGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.9, 0.2, 0, 0, 0, 0.25, 0, 0, -0.25, 0.9, 0.2, 0, 0, 0, -0.25, 0, 0, 0.25], 3));
  const crowMat = new THREE.MeshBasicMaterial({ color: '#1a141c', side: THREE.DoubleSide });
  for (let i = 0; i < 12; i++) { const c = new THREE.Mesh(crowGeo, crowMat); c.userData.noOutline = true; c.scale.setScalar(1.4); G.add(c); crows.push({ c, a: r() * 6.28, rad: 20 + r() * 30, y: 26 + r() * 14, sp: 0.15 + r() * 0.1, ph: r() * 6, cx: (r() - 0.5) * 60, cz: (r() - 0.5) * 60 }); }
  // drifting blossom petals around the camera
  const N = 140, pg = new THREE.BufferGeometry(), pp = new Float32Array(N * 3); for (let i = 0; i < N; i++) pp.set([(r() - 0.5) * 50, r() * 18, (r() - 0.5) * 50], i * 3);
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const petals = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#ffc0d4', size: 0.16, transparent: true, opacity: 0.9, depthWrite: false })); petals.userData.noOutline = true; G.add(petals);
  const shim = World.shimmer;
  let T = 0;
  World.life.push((dt) => {
    T += dt; const fp = focus();
    for (const p of peds) {
      p.t += p.dir * p.speed * dt; if (p.t > p.max) p.dir = -1; if (p.t < p.min) p.dir = 1;
      const x = p.alongX ? p.t : p.lane, z = p.alongX ? p.lane : p.t;
      p.f.position.set(x, 0.07, z); p.f.rotation.y = p.alongX ? (p.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (p.dir > 0 ? 0 : Math.PI);
      const s = Math.sin(T * 6.5 * p.speed + p.ph) * 0.5; const { legs, arms } = p.f.userData;
      legs[0].rotation.x = s; legs[1].rotation.x = -s; arms[0].rotation.x = -s * 0.8; arms[1].rotation.x = s * 0.8; p.f.children[0].position.y = 1.2 + Math.abs(s) * 0.04;
    }
    for (const c of cars) {
      const ahead = (fp.x - c.x) * c.dir; const block = Math.abs(fp.z - c.z) < 3 && ahead > 0 && ahead < 9;
      c.vc += ((block ? 0 : c.v) - c.vc) * Math.min(1, dt * (block ? 6 : 1.2));
      c.x += c.dir * c.vc * dt; if (c.x > 112) c.x = -112; if (c.x < -112) c.x = 112; c.m.position.set(c.x, 0.07, c.z);
    }
    trainT -= dt; if (trainT < 0) { train.position.z -= dt * 38; if (train.position.z < -330) { train.position.z = 260; trainT = 22 + Math.random() * 14; } }
    for (const k of crows) { k.a += k.sp * dt; k.c.position.set(k.cx + Math.cos(k.a) * k.rad, k.y + Math.sin(T * 0.7 + k.ph) * 1.5, k.cz + Math.sin(k.a) * k.rad); k.c.rotation.y = -k.a; k.c.scale.y = 1.4 * (0.4 + Math.abs(Math.sin(T * 7 + k.ph))); }
    petals.position.set(Math.floor(fp.x / 50) * 50, 0, Math.floor(fp.z / 50) * 50);
    const a = pg.attributes.position; for (let i = 0; i < N; i++) { let y = a.getY(i) - dt * (0.8 + (i % 5) * 0.15); if (y < 0) y += 18; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(T + i) * dt * 0.6); } a.needsUpdate = true;
    if (shim) shim.material.opacity = 0.18 + Math.sin(T * 1.3) * 0.08;
  });
}
