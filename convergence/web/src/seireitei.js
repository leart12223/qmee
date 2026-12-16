// Soul Society: the Hakuun Court, an original walled court-city in bright afternoon light.
// White plaster lane walls with dark tiled copings form a grid of long corridors; inside each
// compound stand timber halls with flared tiled roofs. Thirteen barracks towers carry numbered
// banners; the white Shiun Tower rises at the centre and a lone spire stands on Kasumi Peak to the
// north. Beyond the outer wall lies a thatched outer village with dirt roads and paddies.
import * as THREE from 'three';
import { R, FX } from './render.js';
import { World, rng, addCollider, clear, lights, skyDome, clouds } from './world.js';
import { Batcher, GEO, SignAtlas, worldMat, glowMat } from './worldkit.js';
import { realmMap } from './realms.js';

const SS = { bounds: { minX: -300, maxX: 300, minZ: -300, maxZ: 300 }, CELL: 44, LANE: 9, INNER: 150 };
const NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三'];

export function buildSoulSociety() {
  clear(); World.realm = 'soul'; World.size = 300; World.bounds = { ...SS.bounds }; World.heightFn = null; World.landmarks = {}; World.viewDist = 300;
  R.scene.fog = new THREE.Fog('#cfe0ee', 90, 380);
  skyDome('#4a8ae0', '#e4eef4', '#fffbe8', new THREE.Vector3(0.5, 0.75, -0.4), 0, false, { mid: '#a8ccec', glow: '#fff6d8', glowAmt: 0.5, stars: 0 });
  clouds(['#ffffff', '#f4f6fa', '#e8eef6'], 34, { y: 50, yr: 70 });
  lights('#e8f2ff', '#8a9a7a', '#fff4e0', 1.6, new THREE.Vector3(60, 90, 40));
  World.sunCamBias = 0.3;
  const r = rng(13);
  const b = new Batcher(48, { far: { mat: () => worldMat({ brush: 0.4, shadeTint: '#7a8ab0' }), shadow: false } });
  const S = new SignAtlas();
  const put = (...a) => b.put(...a), box = (c, x, y, z, w, h, d, ry = 0, o) => b.put(GEO.box, c, x, y, z, ry, w, h, d, o);
  const map = [];
  const WALL = '#f3f0e8', COPING = '#3c4250', STONE = '#cfc8bc', DIRT = '#c8b48e';

  // ground: pale stone lanes inside the court, earth outside
  put(GEO.ground, '#d6cfc2', 0, 0, 0, 0, SS.INNER * 2 + 30, 1, SS.INNER * 2 + 30, { kind: 'flat', ao: 0, jitter: 0 });
  put(GEO.ground, '#9fb07a', 0, -0.02, 0, 0, 1400, 1, 1400, { kind: 'flat', ao: 0, jitter: 0 });
  const wallRun = (x0, z0, x1, z1, h = 4.6) => {
    const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    box(WALL, cx, 0, cz, L, h, 1.0, ry);
    box('#e2ddd2', cx, 0, cz, L + 0.05, 0.7, 1.08, ry, { ao: 0 }); // stone footing
    put(GEO.prism, COPING, cx, h, cz, ry, L + 0.3, 0.7, 1.9, { ao: 0 });
    const horiz = Math.abs(z1 - z0) < 0.01; addCollider(cx, cz, horiz ? L : 1.0, horiz ? 1.0 : L, h + 0.6);
    map.push([cx, cz, horiz ? L : 1.2, horiz ? 1.2 : L, '#f4f2ec']);
  };
  const hall = (x, z, w, d, ry, floors = 1, roof = '#3a4252') => {
    const cs = Math.cos(ry), sn = Math.sin(ry); const at = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
    box('#bdb2a2', x, 0, z, w + 1.4, 0.7, d + 1.4, ry, { ao: 0 }); // stone plinth
    for (let f = 0; f < floors; f++) {
      const y = 0.7 + f * 4.6, sh = 1 - f * 0.12;
      box('#f4f0e6', x, y, z, w * sh, 3.6, d * sh, ry);
      for (let k = 0; k < Math.floor(w * sh / 2.2); k++) { const lx = -w * sh / 2 + 1.1 + k * 2.2; for (const s of [-1, 1]) { const [px, pz] = at(lx, s * (d * sh / 2 + 0.05)); put(GEO.box, '#5a3e30', px, y, pz, ry, 0.22, 3.6, 0.22); } }
      for (const s of [-1, 1]) { const [px, pz] = at(0, s * (d * sh / 2 + 0.04)); put(GEO.plane, r() < 0.3 ? '#ffe6b0' : '#e8dcc0', px, y + 1.6, pz, ry + (s < 0 ? Math.PI : 0), w * sh - 1, 2.2, 1, { kind: r() < 0.3 ? 'glow' : 'lit', ao: 0 }); }
      put(GEO.flare, roof, x, y + 3.6, z, ry, w * sh + 2.6, 2.4, d * sh + 2.8, { ao: 0 });
    }
    const sw = Math.abs(sn) > 0.5; addCollider(x, z, sw ? d : w, sw ? w : d, 0.7 + floors * 4.6);
    map.push([x, z, sw ? d : w, sw ? w : d, '#8a90a0']);
  };
  const pine = (x, z, s = 1) => { put(GEO.cyl6, '#6a4a3a', x, 0, z, 0, 0.5 * s, 4 * s, 0.5 * s); for (let k = 0; k < 3; k++) put(GEO.sph0, k % 2 ? '#3f6a4a' : '#4a7a50', x + (r() - 0.5) * 2 * s, (3.6 + k * 1.1) * s, z + (r() - 0.5) * 2 * s, r() * 3, (2.4 - k * 0.5) * s, 0.9 * s, (2.0 - k * 0.4) * s, { ao: 0 }); addCollider(x, z, 0.6 * s, 0.6 * s, 4 * s); };
  const plum = (x, z) => { put(GEO.cyl6, '#5a3a34', x, 0, z, 0, 0.4, 2.8, 0.4); for (let k = 0; k < 5; k++) put(GEO.sph, r() < 0.5 ? '#f8c8d8' : '#fbe0ea', x + (r() - 0.5) * 2.4, 3 + r() * 1.4, z + (r() - 0.5) * 2.4, 0, 1.2 + r() * 0.5, 0.9, 1.2 + r() * 0.5, { ao: 0 }); };

  // ---- the lane grid: compounds enclosed by long white walls with gate gaps ----
  const C = SS.CELL, half = SS.LANE / 2, n = Math.floor(SS.INNER * 2 / C);
  const x0g = -SS.INNER;
  const towerCells = new Set(); while (towerCells.size < 13) towerCells.add(Math.floor(r() * n) + ',' + Math.floor(r() * n));
  let tnum = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const cx = x0g + i * C + C / 2, cz = x0g + j * C + C / 2, inner = C / 2 - half;
    if (Math.hypot(cx, cz) < 30) continue; // central plaza
    if (Math.abs(cx) < 30 && cz > 60 && cz < 150) continue; // the grand avenue from the south gate
    // walls with a gate gap in the middle of one or two sides
    const gate = Math.floor(r() * 4);
    const sides = [[cx - inner, cz - inner, cx + inner, cz - inner], [cx + inner, cz - inner, cx + inner, cz + inner], [cx + inner, cz + inner, cx - inner, cz + inner], [cx - inner, cz + inner, cx - inner, cz - inner]];
    sides.forEach(([ax, az, bx, bz], k) => {
      if (k === gate || (k === (gate + 2) % 4 && r() < 0.4)) {
        const mx = (ax + bx) / 2, mz = (az + bz) / 2, ux = (bx - ax) / Math.hypot(bx - ax, bz - az), uz = (bz - az) / Math.hypot(bx - ax, bz - az);
        wallRun(ax, az, mx - ux * 3, mz - uz * 3); wallRun(mx + ux * 3, mz + uz * 3, bx, bz);
        // roofed gateway
        put(GEO.flare, COPING, mx, 5.4, mz, Math.atan2(-uz, ux), 7.5, 1.3, 2.6, { ao: 0 });
        for (const s of [-1, 1]) put(GEO.box, '#5a3e30', mx + ux * 3.1 * s, 0, mz + uz * 3.1 * s, 0, 0.5, 5.4, 0.5);
      } else wallRun(ax, az, bx, bz);
    });
    if (towerCells.has(i + ',' + j) && tnum < 13) {
      // barracks tower: tall white keep with stacked flared roofs and a numbered banner
      const H = 5, k = tnum++;
      for (let f = 0; f < H; f++) { const s = 1 - f * 0.13, y = f * 5.2; box('#f6f3ec', cx, y, cz, 13 * s, 5.2, 13 * s); put(GEO.flare, '#2f3644', cx, y + 4.6, cz, 0, 16 * s, 1.8, 16 * s, { ao: 0 }); }
      put(GEO.cone, '#c8a040', cx, H * 5.2 + 1, cz, 0, 1.2, 5, 1.2, { ao: 0 });
      addCollider(cx, cz, 13, 13, H * 5.2);
      for (const ry of [0, Math.PI]) S.add(NUM[k], cx, 12, cz + (ry ? -6.6 : 6.6), ry, 2.2, 8, '#f6f3ec', '#1a1a22', { vertical: true, font: '"Yuji Boku", serif' });
      hall(cx + 10, cz + 10, 8, 6, 0); map.push([cx, cz, 13, 13, '#6a7080']);
      World.landmarks['tower' + (k + 1)] = new THREE.Vector3(cx, 0, cz + inner - 2);
    } else {
      const kind = r();
      if (kind < 0.55) { hall(cx - 6, cz, 14, 9, 0, r() < 0.3 ? 2 : 1); hall(cx + 9, cz + 9, 8, 6, Math.PI / 2); if (r() < 0.6) pine(cx + 9, cz - 9, 0.9); }
      else if (kind < 0.8) { // courtyard garden with plum trees and a raked-gravel square
        box('#e6e0d4', cx, 0.01, cz, inner * 1.6, 0.05, inner * 1.6, 0, { kind: 'flat', ao: 0 });
        for (let k = 0; k < 4; k++) plum(cx + (k % 2 ? 8 : -8), cz + (k > 1 ? 8 : -8));
        hall(cx, cz, 9, 7, 0);
      } else { // training ground
        box(DIRT, cx, 0.01, cz, inner * 1.7, 0.05, inner * 1.7, 0, { kind: 'flat', ao: 0 });
        for (let k = 0; k < 6; k++) put(GEO.cyl6, '#7a5a3a', cx - 10 + k * 4, 0, cz - 10, 0, 0.35, 2.0, 0.35);
        World.landmarks.dojo = World.landmarks.dojo || new THREE.Vector3(cx, 0, cz);
      }
    }
  }
  // central plaza + Shiun Tower (original): a slender white tower ringed by balconies
  box('#e8e2d6', 0, 0.01, 0, 54, 0.05, 54, 0, { kind: 'flat', ao: 0 });
  for (let k = 0; k < 8; k++) { const s = 1 - k * 0.08; box('#f8f6f0', 0, k * 12, 0, 16 * s, 12, 16 * s); box('#c9c2b4', 0, k * 12 + 11, 0, 19 * s, 0.6, 19 * s, 0, { ao: 0 }); }
  put(GEO.flare, '#2f3644', 0, 96, 0, 0, 14, 4, 14, { ao: 0 }); put(GEO.cone, '#d8b050', 0, 100, 0, 0, 1.6, 12, 1.6, { ao: 0 });
  addCollider(0, 0, 16, 16, 96); map.push([0, 0, 16, 16, '#ffffff']);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; plum(Math.cos(a) * 20, Math.sin(a) * 20); }
  World.landmarks.plaza = new THREE.Vector3(0, 0, 24);
  // the grand avenue + south gate in the outer wall
  box('#e2dccf', 0, 0.01, 105, 22, 0.05, 90, 0, { kind: 'flat', ao: 0 });
  for (let z = 66; z < 150; z += 12) for (const s of [-1, 1]) { put(GEO.box, '#a8a296', s * 10, 0, z, 0, 0.7, 1.4, 0.7); put(GEO.box, '#a8a296', s * 10, 1.4, z, 0, 1.2, 0.3, 1.2, { ao: 0 }); put(GEO.box, '#ffe0a0', s * 10, 1.0, z, 0, 0.4, 0.4, 0.4, { kind: 'glow' }); }
  // outer ring wall (tall), with four great gates
  const OW = SS.INNER + 8, OH = 12;
  for (const [ax, az, bx, bz] of [[-OW, -OW, OW, -OW], [OW, -OW, OW, OW], [OW, OW, -OW, OW], [-OW, OW, -OW, -OW]]) {
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    const seg = (sx, sz, ex, ez) => { const l = Math.hypot(ex - sx, ez - sz), ry = Math.atan2(-(ez - sz), ex - sx), cx = (sx + ex) / 2, cz = (sz + ez) / 2; box(WALL, cx, 0, cz, l, OH, 3, ry); put(GEO.prism, COPING, cx, OH, cz, ry, l + 0.5, 1.4, 4.4, { ao: 0 }); const hz = Math.abs(ez - sz) < 0.01; addCollider(cx, cz, hz ? l : 3, hz ? 3 : l, OH + 1); map.push([cx, cz, hz ? l : 3, hz ? 3 : l, '#ffffff']); };
    seg(ax, az, mx - ux * 9, mz - uz * 9); seg(mx + ux * 9, mz + uz * 9, bx, bz);
    const ry = Math.atan2(-uz, ux);
    for (const s of [-1, 1]) put(GEO.box, '#e8e4da', mx + ux * 10 * s, 0, mz + uz * 10 * s, ry, 5, 20, 5);
    put(GEO.flare, '#2a303c', mx, 20, mz, ry, 28, 5, 9, { ao: 0 }); put(GEO.box, '#5a3e30', mx, 16, mz, ry, 18, 4, 2.4);
    World.landmarks['gate' + (az === bz ? (az < 0 ? 'N' : 'S') : (ax < 0 ? 'W' : 'E'))] = new THREE.Vector3(mx, 0, mz);
  }
  // outer village (thatched huts + paddies) south of the court
  for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 520, z = OW + 25 + r() * 110; if (Math.abs(x) < 14) continue; const ry = (r() - 0.5) * 0.6, w = 5 + r() * 3, d = 4 + r() * 2;
    box('#b89a72', x, 0, z, w, 2.6, d, ry); put(GEO.prism, '#9a8456', x, 2.6, z, ry, w + 1.4, 2.4, d + 1.6, { ao: 0 }); addCollider(x, z, w, d, 4); map.push([x, z, w, d, '#b89a72']); }
  box(DIRT, 0, 0.005, OW + 80, 14, 0.03, 140, 0, { kind: 'flat', ao: 0 });
  for (let k = 0; k < 10; k++) put(GEO.ground, '#8ab0a0', -120 + (k % 5) * 50, 0.03, OW + 70 + Math.floor(k / 5) * 50, 0, 34, 1, 22, { kind: 'flat', ao: 0 }); // flooded paddies
  for (let i = 0; i < 60; i++) { const a = r() * Math.PI * 2, d = OW + 30 + r() * 130; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > OW && Math.abs(x) < 20) continue; pine(x, z, 1 + r() * 0.8); }
  World.landmarks.village = new THREE.Vector3(30, 0, OW + 60);
  // Kasumi Peak with a lone spire (north), and blue mountain ranges all round
  put(GEO.cone, '#7e94a8', 0, -10, -480, 0, 260, 160, 160, { kind: 'far', ao: 0 }); put(GEO.cyl6, '#c8ccd4', 0, 145, -480, 0, 3, 60, 3, { kind: 'far', ao: 0 }); put(GEO.box, '#c8ccd4', 0, 190, -480, 0, 26, 3, 3, { kind: 'far', ao: 0 });
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, d = 560 + (i % 3) * 40; put(GEO.cone, i % 2 ? '#8ea4ba' : '#9cb0c4', Math.cos(a) * d, -10, Math.sin(a) * d, i, 200 + (i % 4) * 40, 110 + (i % 5) * 26, 200, { kind: 'far', ao: 0 }); }
  b.flush(World.group, World.chunks);
  const sm = S.mesh(); if (sm) World.group.add(sm);
  // drifting plum petals
  const NP = 120, g2 = new THREE.BufferGeometry(), pp = new Float32Array(NP * 3); for (let i = 0; i < NP; i++) pp.set([(r() - 0.5) * 50, r() * 14, (r() - 0.5) * 50], i * 3);
  g2.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pet = new THREE.Points(g2, new THREE.PointsMaterial({ color: '#ffd8e4', size: 0.14, transparent: true, depthWrite: false })); pet.userData.noOutline = true; pet.frustumCulled = false; World.group.add(pet);
  World.life.push((dt) => { const f = World.focus || R.camera.position; pet.position.set(f.x, 0, f.z); const a = g2.attributes.position; const T = performance.now() / 1000; for (let i = 0; i < NP; i++) { let y = a.getY(i) - dt * (0.7 + (i % 4) * 0.2); if (y < 0) y += 14; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(T + i) * dt * 0.7); } a.needsUpdate = true; });
  World.mapImage = realmMap(World.bounds, '#9fb07a', (g, P) => { g.fillStyle = '#d6cfc2'; const a = P(-SS.INNER - 15, -SS.INNER - 15); g.fillRect(a[0], a[1], (SS.INNER * 2 + 30) * a[2], (SS.INNER * 2 + 30) * a[2]); for (const [x, z, w, d, c] of map) { g.fillStyle = c; const p = P(x - w / 2, z - d / 2); g.fillRect(p[0], p[1], Math.max(1, w * p[2]), Math.max(1, d * p[2])); } });
  World.spawnYaw = Math.PI; World.spawn = new THREE.Vector3(0, 0, 130);
  FX.grade.set('#f4f8ff'); FX.gradeTarget = 0.05;
  return { spawn: World.spawn.clone() };
}
