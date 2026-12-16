// Hueco Mundo (endless white desert under a black sky) and Hell (an obsidian plain of
// lava seams beneath a great chained gate). Both are free-roam maps; landmarks are original designs:
// the Pale Citadel (a terraced white fortress ringed by crescent spires), quartz groves and the
// ribcage of a long-dead colossus in the desert; the Ninefold Gate and drifting chained islands in Hell.
import * as THREE from 'three';
import { R, FX } from './render.js';
import { World, rng, addCollider, clear, lights, skyDome, clouds } from './world.js';
import { Batcher, GEO, worldMat, glowMat, SignAtlas } from './worldkit.js';

// ================= Hueco Mundo =================
const HUECO = { bounds: { minX: -520, maxX: 520, minZ: -640, maxZ: 420 }, citadel: new THREE.Vector3(0, 0, -520) };
function dunes(x, z) {
  const d = Math.hypot(x, z - 10);
  const base = (Math.sin(x * 0.021 + Math.cos(z * 0.013) * 2.2) * Math.cos(z * 0.017 + x * 0.004) + 1) * 4.2 + Math.sin(x * 0.06 + z * 0.045) * 0.9;
  const flat = Math.min(1, Math.max(0, (d - 30) / 60)); // calm basin at the arrival point
  const cd = Math.hypot(x - HUECO.citadel.x, z - HUECO.citadel.z); const plaza = Math.min(1, Math.max(0, (cd - 150) / 50)); // flat apron before the citadel
  return base * flat * plaza;
}
export function buildHueco() {
  clear(); World.realm = 'hueco'; World.size = 600; World.bounds = { ...HUECO.bounds }; World.heightFn = dunes; World.landmarks = {}; World.viewDist = 420;
  R.scene.fog = new THREE.Fog('#151628', 80, 420);
  skyDome('#000006', '#1a1a30', '#f8f5e8', new THREE.Vector3(0.35, 0.55, -1), 30, true, { mid: '#0a0a18', glow: '#9aa4d0', glowAmt: 0.25, stars: 1.0, biteColor: '#03030a' });
  lights('#9aa2d0', '#e6e0d0', '#dfe4ff', 1.3, new THREE.Vector3(30, 70, -60));
  World.sunCamBias = 0.4;
  const r = rng(11);
  // endless sand: a 900 m terrain grid that snaps to the player and samples the dune field
  const N = 120, SZ = 900, geo = new THREE.PlaneGeometry(SZ, SZ, N, N); geo.rotateX(-Math.PI / 2);
  const col = new Float32Array(geo.attributes.position.count * 3); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sandA = new THREE.Color('#ece6d6'), sandB = new THREE.Color('#c9c4c4'), tmpC = new THREE.Color();
  const sand = new THREE.Mesh(geo, worldMat({ brush: 1.3, shadeTint: '#4a4f8a' })); sand.receiveShadow = true; sand.userData.noOutline = true; sand.frustumCulled = false; World.group.add(sand);
  let sx = 1e9, sz = 1e9; const STEP = SZ / N * 4;
  const resand = (cx, cz) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const gx = (i % (N + 1)) / N * SZ - SZ / 2 + cx, gz = Math.floor(i / (N + 1)) / N * SZ - SZ / 2 + cz;
      const h = dunes(gx, gz); p.setXYZ(i, gx - cx, h, gz - cz);
      tmpC.copy(sandB).lerp(sandA, Math.min(1, 0.45 + h / 12 + Math.sin(gx * 0.3 + gz * 0.11) * 0.06)); col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b;
    }
    p.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals(); sand.position.set(cx, 0, cz);
  };
  World.life.push(() => { const f = World.focus || R.camera.position; const nx = Math.round(f.x / STEP) * STEP, nz = Math.round(f.z / STEP) * STEP; if (nx !== sx || nz !== sz) { sx = nx; sz = nz; resand(nx, nz); } });

  const b = new Batcher(64, { far: { mat: () => worldMat({ brush: 0.4, shadeTint: '#6a70a0' }), shadow: false } });
  const put = (...a) => b.put(...a), box = (c, x, y, z, w, h, d, ry = 0, o) => b.put(GEO.box, c, x, y, z, ry, w, h, d, o);
  // quartz trees: stark white crystal trunks forking into angular branches
  const branch = (x, y, z, len, rx, ry, depth, s) => {
    const dir = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(rx, ry, 0, 'YXZ'));
    const mid = new THREE.Vector3(x, y, z).addScaledVector(dir, len / 2);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
    put(GEO.cyl6, depth > 1 ? '#f2f4fa' : '#e4e8f4', mid.x, mid.y - len / 2 * dir.y, mid.z, e.y, (0.14 + depth * 0.12) * s, len, (0.14 + depth * 0.12) * s, { rx: e.x, rz: e.z, ao: 0, at: [x, z] });
    if (depth > 0) { const end = new THREE.Vector3(x, y, z).addScaledVector(dir, len); const k = 2 + (depth > 1 ? 1 : 0); for (let i = 0; i < k; i++) branch(end.x, end.y, end.z, len * 0.7, Math.min(1.2, Math.abs(rx) + 0.35 + r() * 0.5) * (r() < 0.5 ? 1 : -1), ry + i * (6.28 / k) + r(), depth - 1, s); }
    else put(GEO.sph0, '#ffffff', x + dir.x * len, y + dir.y * len, z + dir.z * len, r() * 3, 0.35 * s, 0.6 * s, 0.35 * s, { kind: 'lit', ao: 0, at: [x, z] });
  };
  const quartzTree = (x, z, s) => { const y = dunes(x, z) - 0.3; branch(x, y, z, 3.6 * s, 0, r() * 6, 3, s); addCollider(x, z, 0.8 * s, 0.8 * s, 4 * s); };
  for (let gI = 0; gI < 14; gI++) { // groves
    const a = r() * Math.PI * 2, d = 70 + r() * 380, gx = Math.cos(a) * d, gz = Math.sin(a) * d * 0.8 - 60;
    const n = 4 + Math.floor(r() * 7); for (let i = 0; i < n; i++) quartzTree(gx + (r() - 0.5) * 40, gz + (r() - 0.5) * 40, 0.9 + r() * 0.9);
    if (gI === 0) World.landmarks.grove = new THREE.Vector3(gx, dunes(gx, gz), gz);
  }
  for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = 40 + r() * 460; quartzTree(Math.cos(a) * d, Math.sin(a) * d * 0.8, 0.8 + r() * 0.7); }
  // the ribcage of a fallen colossus (original landmark)
  { const rx = 140, rz = -120, y0 = dunes(rx, rz); for (let k = 0; k < 9; k++) for (const s of [-1, 1]) { const z = rz + k * 5 - 20, L = 16 - Math.abs(k - 4) * 1.4;
      for (let j = 0; j < 6; j++) { const a0 = j / 6 * 1.4, a1 = (j + 1) / 6 * 1.4; const x0 = rx + s * Math.sin(a0) * L * 0.6, y0b = y0 + Math.cos(a0) * 0 + Math.sin(a0) * 0 + j / 6 * L, x1 = rx + s * Math.sin(a1) * L * 0.6, y1 = y0 + (j + 1) / 6 * L;
        put(GEO.cbox, '#efe8d6', (x0 + x1) / 2, (y0b + y1) / 2 - 1, z, 0, 1.0, Math.hypot(x1 - x0, y1 - y0b) + 0.2, 1.0, { rz: -Math.atan2(x1 - x0, y1 - y0b), ao: 0 }); }
      addCollider(rx + s * L * 0.55, z, 1.4, 1.4, L * 0.7); }
    box('#e8e0cc', rx, y0 - 1, rz, 2.2, 2.2, 48, 0, { ao: 0 }); put(GEO.sph, '#efe8d6', rx, y0 + 3, rz - 30, 0.4, 6, 5, 7, { ao: 0 }); addCollider(rx, rz - 30, 10, 12, 7);
    World.landmarks.ribs = new THREE.Vector3(rx, y0, rz); }
  // broken white pillars + fallen slabs (cover)
  for (let i = 0; i < 30; i++) { const x = (r() - 0.5) * 600, z = (r() - 0.5) * 600 - 60; if (Math.hypot(x, z - 10) < 26) continue; const y = dunes(x, z), h = 4 + r() * 14; put(GEO.cyl, '#e2ded0', x, y - 1, z, r() * 3, 3.6, h, 3.6, { rz: (r() - 0.5) * 0.25 }); addCollider(x, z, 3.4, 3.4, y + h - 1);
    if (r() < 0.4) put(GEO.cbox, '#d6d2c4', x + 4, y + 0.4, z + 2, r() * 3, 7, 1.4, 3, { rz: 0.15 }); }
  // the Pale Citadel: terraced white walls ringed by crescent spires, always visible on the horizon
  const C = HUECO.citadel, far = { kind: 'far', ao: 0, jitter: 0.02 };
  for (let t = 0; t < 4; t++) { const rad = 130 - t * 28, h = 22 + t * 26; put(GEO.cyl, t % 2 ? '#e8e6de' : '#f2f0ea', C.x, 0, C.z, 0, rad * 2, h, rad * 2, far); put(GEO.cyl, '#cfccc4', C.x, h, C.z, 0, rad * 2 + 3, 2.4, rad * 2 + 3, far); }
  put(GEO.cone, '#f4f2ec', C.x, 22 + 3 * 26, C.z, 0, 30, 60, 30, far);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, rx = C.x + Math.cos(a) * 150, rz = C.z + Math.sin(a) * 150, h = 90 + (i % 3) * 40;
    put(GEO.cyl6, '#f0eee6', rx, 0, rz, 0, 7, h, 7, far);
    for (let j = 0; j < 8; j++) { const t0 = j / 8, t1 = (j + 1) / 8, ang = (t) => t * Math.PI * 0.9; const px = (t) => Math.cos(ang(t)) * 14, py = (t) => h + Math.sin(ang(t)) * 18;
      put(GEO.cbox, '#f6f4ee', rx + (px(t0) + px(t1)) / 2 * Math.cos(a + 1.57), (py(t0) + py(t1)) / 2, rz + (px(t0) + px(t1)) / 2 * Math.sin(a + 1.57), -(a + 1.57), Math.hypot(px(t1) - px(t0), py(t1) - py(t0)) + 0.5, 2.2, 2.2, { ...far, rz: Math.atan2(py(t1) - py(t0), px(t1) - px(t0)) }); }
    addCollider(rx, rz, 7, 7, h); }
  for (let t = 0; t < 1; t++) addCollider(C.x, C.z, 250, 250, 22); // outer wall is a solid block you can land on
  // the gate in the outer wall, facing the desert
  box('#2a2a36', C.x, 0, C.z + 129, 18, 18, 4, 0, { ao: 0 }); box('#d8d4ca', C.x - 11, 0, C.z + 131, 4, 26, 5, 0, { ao: 0 }); box('#d8d4ca', C.x + 11, 0, C.z + 131, 4, 26, 5, 0, { ao: 0 });
  World.landmarks.citadelGate = new THREE.Vector3(C.x, 0, C.z + 150);
  b.flush(World.group, World.chunks);
  // drifting sand + moonlight motes
  const NP = 260, g2 = new THREE.BufferGeometry(), pp = new Float32Array(NP * 3); for (let i = 0; i < NP; i++) pp.set([(r() - 0.5) * 70, r() * 7, (r() - 0.5) * 70], i * 3);
  g2.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const dust = new THREE.Points(g2, new THREE.PointsMaterial({ color: '#ffffff', size: 0.1, transparent: true, opacity: 0.7, depthWrite: false })); dust.userData.noOutline = true; dust.frustumCulled = false; World.group.add(dust);
  World.life.push((dt) => { const f = World.focus || R.camera.position; dust.position.set(f.x, f.y, f.z); const a = g2.attributes.position; for (let i = 0; i < NP; i++) { let x = a.getX(i) + dt * (3 + (i % 4)); if (x > 35) x -= 70; a.setX(i, x); a.setY(i, (a.getY(i) + dt * 0.3) % 7); } a.needsUpdate = true; });
  World.mapImage = realmMap(World.bounds, '#d8d2c4', (g, P) => { g.fillStyle = '#f4f2ec'; const c = P(C.x, C.z); g.beginPath(); g.arc(c[0], c[1], 130 * c[2], 0, 7); g.fill(); g.fillStyle = '#a8b0c8'; for (const k of ['grove', 'ribs']) { const p = P(World.landmarks[k].x, World.landmarks[k].z); g.fillRect(p[0] - 6, p[1] - 6, 12, 12); } });
  World.spawnYaw = Math.PI; World.spawn = new THREE.Vector3(0, 0, 10);
  FX.grade.set('#e8eaff'); FX.gradeTarget = 0.15;
  return { spawn: World.spawn.clone() };
}

// ================= Hell =================
const HELL = { bounds: { minX: -240, maxX: 240, minZ: -300, maxZ: 220 }, gate: new THREE.Vector3(0, 0, -230) };
function hellGround(x, z) {
  const d = Math.hypot(x, z);
  return (Math.sin(x * 0.05) * Math.cos(z * 0.04) + Math.sin((x + z) * 0.021) * 1.4) * 1.6 * Math.min(1, Math.max(0, (d - 25) / 40)) - 0.2;
}
export function buildHell() {
  clear(); World.realm = 'hell'; World.size = 240; World.bounds = { ...HELL.bounds }; World.heightFn = hellGround; World.landmarks = {}; World.viewDist = 320;
  R.scene.fog = new THREE.Fog('#5a1612', 50, 300);
  skyDome('#120002', '#7a1410', '#ff6a2a', new THREE.Vector3(0, 0.3, -1), 46, false, { mid: '#3a0606', glow: '#ff5a1a', glowAmt: 0.6, stars: 0 });
  clouds(['#4a0a0c', '#6a1410', '#2a0406'], 22, { y: 30, yr: 60, opacity: 0.85 });
  lights('#ffb49a', '#5a2a30', '#ffd0b0', 1.6, new THREE.Vector3(20, 60, -50));
  World.sunCamBias = 0.4;
  const r = rng(66);
  // ground: obsidian terrain with lava seams painted into vertex colours
  const N = 160, SZ = 640, geo = new THREE.PlaneGeometry(SZ, SZ, N, N); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = [], cA = new THREE.Color('#6a3a38'), cB = new THREE.Color('#4a2826'), cL = new THREE.Color('#ff5a1a'), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) - 40; p.setZ(i, z); p.setY(i, hellGround(x, z));
    const seam = Math.abs(Math.sin(x * 0.045 + Math.sin(z * 0.03) * 2.5) + Math.cos(z * 0.05 + x * 0.01) * 0.4); const lava = seam < 0.06 ? 1 - seam / 0.06 : 0;
    t.copy(cB).lerp(cA, 0.5 + Math.sin(x * 0.2 + z * 0.13) * 0.3).lerp(cL, lava * 0.9); col.push(t.r, t.g, t.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, worldMat({ brush: 1.6, shadeTint: '#3a0810' })); ground.receiveShadow = true; ground.userData.noOutline = true; World.group.add(ground);
  // glowing lava seams overlay (unlit)
  const lavaMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.0); }',
    fragmentShader: `uniform float t; varying vec3 vW; void main(){ float seam = abs(sin(vW.x*0.045 + sin(vW.z*0.03)*2.5) + cos(vW.z*0.05 + vW.x*0.01)*0.4);
      float k = smoothstep(0.07, 0.0, seam) * (0.75 + 0.25*sin(t*2.0 + vW.x*0.1)); gl_FragColor = vec4(vec3(1.0,0.35,0.08)*k, 1.0); }` });
  const lava = new THREE.Mesh(geo, lavaMat); lava.position.y = 0.05; lava.userData.noOutline = true; World.group.add(lava);
  World.life.push((dt) => { lavaMat.uniforms.t.value += dt; });
  const b = new Batcher(64, { far: { mat: () => worldMat({ brush: 0.6, shadeTint: '#2a0408' }), shadow: false }, ember: { mat: () => glowMat(), shadow: false } });
  const put = (...a) => b.put(...a), box = (c, x, y, z, w, h, d, ry = 0, o) => b.put(GEO.box, c, x, y, z, ry, w, h, d, o);
  // jagged obsidian spires
  for (let i = 0; i < 70; i++) { const a = r() * Math.PI * 2, d = 30 + r() * 220, x = Math.cos(a) * d, z = Math.sin(a) * d - 40; const h = 6 + r() * 26, w = 3 + r() * 6;
    put(GEO.cone4, r() < 0.5 ? '#3a2224' : '#4a2a2a', x, hellGround(x, z) - 1, z, r() * 3, w, h, w * (0.6 + r() * 0.6), { rz: (r() - 0.5) * 0.3 }); addCollider(x, z, w * 0.6, w * 0.6, h * 0.6); }
  // the Ninefold Gate (original): two vast obsidian towers, a lintel of skulls-shaped knots, red runes, chained doors
  const Gt = HELL.gate, far = { kind: 'far', ao: 0, jitter: 0.03 };
  for (const s of [-1, 1]) { put(GEO.box, '#1a0c0e', Gt.x + s * 36, 0, Gt.z, 0, 22, 140, 26, far); put(GEO.cone4, '#1a0c0e', Gt.x + s * 36, 140, Gt.z, 0, 24, 30, 28, far); for (let k = 0; k < 9; k++) box('#ff3a1a', Gt.x + s * 36, 16 + k * 13, Gt.z + 13.1, 3, 6, 0.3, 0, { kind: 'ember' }); addCollider(Gt.x + s * 36, Gt.z, 22, 26, 140); }
  put(GEO.box, '#140a0c', Gt.x, 112, Gt.z, 0, 96, 22, 22, far);
  for (let k = 0; k < 9; k++) put(GEO.sph0, '#d8c8b0', Gt.x - 40 + k * 10, 124, Gt.z + 11, 0, 3.2, 3.6, 2.6, far);
  for (const s of [-1, 1]) { put(GEO.box, '#2a1214', Gt.x + s * 12.5, 0, Gt.z, 0, 25, 112, 4, far); for (let k = 0; k < 6; k++) box('#ff5a2a', Gt.x + s * 12.5, 10 + k * 17, Gt.z + 2.1, 18, 0.6, 0.2, 0, { kind: 'ember' }); }
  addCollider(Gt.x, Gt.z, 50, 6, 112);
  // chains: from the towers across the doors (instanced torus links)
  const link = new THREE.TorusGeometry(0.9, 0.24, 5, 10); const chainMat = worldMat({ brush: 0.5, shadeTint: '#200406' });
  const links = []; const addChain = (a, bb, n) => { for (let i = 0; i < n; i++) { const t = i / (n - 1); const sag = Math.sin(t * Math.PI) * 12; links.push([a.x + (bb.x - a.x) * t, a.y + (bb.y - a.y) * t - sag, a.z + (bb.z - a.z) * t, i % 2, Math.atan2(bb.x - a.x, bb.z - a.z)]); } };
  for (let k = 0; k < 5; k++) { addChain(new THREE.Vector3(Gt.x - 30, 30 + k * 18, Gt.z + 14), new THREE.Vector3(Gt.x + 30, 40 + k * 16, Gt.z + 14), 34); }
  // drifting chained islands
  const islands = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, d = 90 + r() * 90, x = Math.cos(a) * d, z = Math.sin(a) * d - 40, y = 40 + r() * 40, s = 6 + r() * 10;
    const isl = new THREE.Group(); const rock = new THREE.Mesh(new THREE.ConeGeometry(s, s * 1.8, 6), worldMat({ brush: 0.8, shadeTint: '#2a0408' })); rock.rotation.x = Math.PI; rock.position.y = -s * 0.9;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.9, 1.2, 6), worldMat({ brush: 0.8, shadeTint: '#2a0408' })); isl.add(rock, top);
    [rock, top].forEach((m) => { const c = new Float32Array(m.geometry.attributes.position.count * 3).fill(0.12); for (let k = 0; k < c.length; k += 3) { c[k] = 0.16; c[k + 1] = 0.06; c[k + 2] = 0.06; } m.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); m.userData.noOutline = true; m.castShadow = true; });
    isl.position.set(x, y, z); World.group.add(isl); islands.push({ g: isl, y, ph: r() * 6 });
    addChain(new THREE.Vector3(x, y - 1, z), new THREE.Vector3(x * 0.85, hellGround(x * 0.85, z) , z * 0.85 - 6), 26);
  }
  const im = new THREE.InstancedMesh(link, chainMat, links.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const lc = new THREE.Color('#4a4048');
  links.forEach(([x, y, z, odd, yaw], i) => { e.set(0, yaw + (odd ? Math.PI / 2 : 0), Math.PI / 2 * odd); q.setFromEuler(e); m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); im.setColorAt(i, lc); });
  im.userData.noOutline = true; World.group.add(im);
  World.life.push((dt) => { const T = performance.now() / 1000; for (const s of islands) s.g.position.y = s.y + Math.sin(T * 0.4 + s.ph) * 1.5; });
  b.flush(World.group, World.chunks);
  // rising embers
  const NP = 220, g2 = new THREE.BufferGeometry(), pp = new Float32Array(NP * 3); for (let i = 0; i < NP; i++) pp.set([(r() - 0.5) * 60, r() * 20, (r() - 0.5) * 60], i * 3);
  g2.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const em = new THREE.Points(g2, new THREE.PointsMaterial({ color: '#ff8a3a', size: 0.16, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })); em.userData.noOutline = true; em.frustumCulled = false; World.group.add(em);
  World.life.push((dt) => { const f = World.focus || R.camera.position; em.position.set(f.x, 0, f.z); const a = g2.attributes.position; for (let i = 0; i < NP; i++) { let y = a.getY(i) + dt * (1.5 + (i % 5) * 0.4); if (y > 20) y -= 20; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(y + i) * dt * 0.5); } a.needsUpdate = true; });
  World.mapImage = realmMap(World.bounds, '#3a1618', (g, P) => { g.fillStyle = '#1a0a0c'; const c = P(Gt.x, Gt.z); g.fillRect(c[0] - 50 * c[2], c[1] - 14 * c[2], 100 * c[2], 28 * c[2]); });
  World.landmarks.gate = new THREE.Vector3(Gt.x, 0, Gt.z + 30);
  World.spawnYaw = Math.PI; World.spawn = new THREE.Vector3(0, 0, 10);
  FX.grade.set('#ff8a7a'); FX.gradeTarget = 0.1;
  return { spawn: World.spawn.clone() };
}

// simple painted minimap base for open realms
export function realmMap(B, bg, draw) {
  const sc = 0.8, c = document.createElement('canvas'); c.width = Math.round((B.maxX - B.minX) * sc); c.height = Math.round((B.maxZ - B.minZ) * sc);
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  draw(g, (x, z) => [(x - B.minX) * sc, (z - B.minZ) * sc, sc]);
  return { canvas: c, minX: B.minX, minZ: B.minZ, scale: sc };
}
