// Realms: Karakura Town (night streets), Hueco Mundo (white desert, eternal night),
// and the Hell Convergence (chains, red twilight). Simple AABB colliders for buildings.
import * as THREE from 'three';
import { R, toonMat, addOutlines, FX } from './render.js';

export const World = { realm: null, group: null, colliders: [], size: 120, rain: null, puddles: [], sun: null, hemi: null, props: [] };

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function addCollider(x, z, w, d, h) { World.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h }); }

export function collide(pos, radius) {
  // push a cylinder out of building AABBs (only if below roof height)
  for (const c of World.colliders) {
    if (pos.y > c.h - 0.1) continue;
    const cx = Math.max(c.minX, Math.min(pos.x, c.maxX)), cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      const d = Math.sqrt(d2) || 0.0001;
      if (d2 === 0) { // inside: push out the nearest face
        const opts = [[pos.x - c.minX, -1, 0], [c.maxX - pos.x, 1, 0], [pos.z - c.minZ, 0, -1], [c.maxZ - pos.z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
        pos.x += opts[1] * (opts[0] + radius); pos.z += opts[2] * (opts[0] + radius);
      } else { pos.x = cx + (dx / d) * radius; pos.z = cz + (dz / d) * radius; }
      return true;
    }
  }
  const L = World.size; pos.x = Math.max(-L, Math.min(L, pos.x)); pos.z = Math.max(-L, Math.min(L, pos.z));
  return false;
}
// roof height under a point (for standing on buildings)
export function groundAt(x, z, y) {
  let g = 0;
  for (const c of World.colliders) if (x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && y >= c.h - 0.6) g = Math.max(g, c.h);
  return g;
}

function clear() {
  if (World.group) R.scene.remove(World.group);
  World.colliders = []; World.puddles = []; World.props = [];
  World.group = new THREE.Group(); R.scene.add(World.group);
}

function lights(sky, ground, sunColor, sunInt, sunPos) {
  const hemi = new THREE.HemisphereLight(sky, ground, 2.6); World.group.add(hemi);
  World.group.add(new THREE.AmbientLight('#ffffff', 0.55));
  const sun = new THREE.DirectionalLight(sunColor, sunInt * 1.6); sun.position.copy(sunPos); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -40; sc.right = sc.top = 40; sc.far = 200; sun.shadow.bias = -0.0008;
  World.group.add(sun, sun.target); World.sun = sun; World.hemi = hemi;
}
export function followShadow(p) { if (World.sun) { World.sun.target.position.copy(p); World.sun.position.copy(p).add(new THREE.Vector3(30, 60, 20)); } }

function skyDome(top, bottom, moonColor = '#fff7e0', moonPos = new THREE.Vector3(-120, 160, -260), moonR = 22, crescent = false) {
  const geo = new THREE.SphereGeometry(500, 24, 12);
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 vp; void main(){ vp = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vp; float h(vec3 p){ return fract(sin(dot(p, vec3(12.9,78.2,37.7)))*43758.5); } void main(){ float t = clamp(normalize(vp).y*1.4+0.15,0.0,1.0); vec3 c = mix(bottom, top, t); vec3 q = floor(normalize(vp)*300.0); c += step(0.997, h(q)) * t * 0.8; gl_FragColor = vec4(c,1.0); }' });
  const sky = new THREE.Mesh(geo, mat); World.group.add(sky);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(moonR, 32), new THREE.MeshBasicMaterial({ color: moonColor, fog: false }));
  moon.position.copy(moonPos); moon.lookAt(0, 0, 0); World.group.add(moon);
  if (crescent) { const bite = new THREE.Mesh(new THREE.CircleGeometry(moonR * 0.92, 32), new THREE.MeshBasicMaterial({ color: bottom, fog: false })); bite.position.copy(moonPos.clone().multiplyScalar(0.999)).add(new THREE.Vector3(9, 4, 0)); bite.lookAt(0, 0, 0); World.group.add(bite); }
  World.moon = moon; return sky;
}

// --------------- Karakura Town ---------------
export function buildKarakura(opts = {}) {
  clear(); World.realm = 'karakura'; World.size = 110;
  R.scene.fog = new THREE.Fog('#151a2e', 40, 190);
  skyDome('#0b1030', '#3a2f55', opts.bloodMoon ? '#ff3030' : '#fff4d6');
  lights('#7d8cc8', '#2a2235', opts.bloodMoon ? '#ff9a8a' : '#c8d2ff', 1.6, new THREE.Vector3(30, 60, 20));
  const r = rng(7);
  // ground: asphalt + sidewalks grid
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), toonMat('#2b2d38')); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; World.group.add(ground);
  const lineMat = toonMat('#d9d4c4'); const walkMat = toonMat('#4a4b58');
  const blocks = [-84, -42, 0, 42, 84];
  for (const bx of blocks) for (const bz of blocks) {
    // sidewalk slab per block
    const sw = new THREE.Mesh(new THREE.BoxGeometry(30, 0.15, 30), walkMat); sw.position.set(bx, 0.07, bz); sw.receiveShadow = true; World.group.add(sw);
    if (Math.abs(bx) < 1 && Math.abs(bz) < 1) {
      // central park/plaza: open fighting space
      const grass = new THREE.Mesh(new THREE.BoxGeometry(26, 0.18, 26), toonMat('#2e4a3a')); grass.position.set(bx, 0.09, bz); grass.receiveShadow = true; World.group.add(grass);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; tree(bx + Math.cos(a) * 11, bz + Math.sin(a) * 11, r); }
      continue;
    }
    // 2-4 buildings per block
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const w = 8 + r() * 8, d = 8 + r() * 8, h = 6 + r() * (Math.abs(bx) + Math.abs(bz) < 60 ? 26 : 12);
      const x = bx + (r() - 0.5) * (28 - w), z = bz + (r() - 0.5) * (28 - d);
      building(x, z, w, d, h, r);
    }
  }
  // road markings
  for (const b of [-63, -21, 21, 63]) for (let k = -140; k < 140; k += 6) {
    const m1 = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 3), lineMat); m1.rotation.x = -Math.PI / 2; m1.position.set(b, 0.02, k); World.group.add(m1);
    const m2 = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.25), lineMat); m2.rotation.x = -Math.PI / 2; m2.position.set(k, 0.02, b); World.group.add(m2);
  }
  // street lamps + puddles
  for (const b of [-63, -21, 21, 63]) for (let k = -100; k <= 100; k += 25) { lamp(b + 4.5, k); lamp(k, b + 4.5); }
  for (let i = 0; i < 26; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(1 + r() * 2.2, 14), new THREE.MeshBasicMaterial({ color: '#5866a8', transparent: true, opacity: 0.35 })); p.rotation.x = -Math.PI / 2; p.position.set((r() - 0.5) * 200, 0.03, [-63, -21, 21, 63][i % 4] + (r() - 0.5) * 6); World.group.add(p); World.puddles.push(p); }
  // telephone poles with wires along one road
  for (let k = -100; k <= 100; k += 18) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 9, 6), toonMat('#3d3a40')); pole.position.set(-16.5, 4.5, k); World.group.add(pole); }
  if (opts.rain) rain();
  addOutlines(World.group, 0.03);
  FX.grade.set('#b8c4ff'); FX.gradeTarget = 0.12;
  return { spawn: new THREE.Vector3(0, 0, 8) };
}
function building(x, z, w, d, h, r) {
  const cols = ['#c9c2b4', '#a7a9b5', '#8f8578', '#d8d0bf', '#6f7385', '#b7a58f'];
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toonMat(cols[Math.floor(r() * cols.length)]));
  m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; World.group.add(m);
  // lit windows as an emissive grid on 2 faces
  const win = new THREE.MeshBasicMaterial({ color: '#ffd98a' }), dark = new THREE.MeshBasicMaterial({ color: '#1b2033' });
  const rows = Math.floor(h / 3), colsN = Math.floor(w / 2.5);
  const geo = new THREE.PlaneGeometry(1.1, 1.4);
  for (let i = 0; i < rows; i++) for (let j = 0; j < colsN; j++) {
    if (r() < 0.35) continue;
    for (const s of [1, -1]) { const p = new THREE.Mesh(geo, r() < 0.45 ? win : dark); p.position.set(x - w / 2 + 1.3 + j * 2.5, 2 + i * 3, z + s * (d / 2 + 0.02)); if (s < 0) p.rotation.y = Math.PI; p.userData.noOutline = true; World.group.add(p); }
  }
  // roof rim
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.5, d + 0.4), toonMat('#3a3842')); rim.position.set(x, h + 0.25, z); World.group.add(rim);
  addCollider(x, z, w, d, h + 0.5);
}
function lamp(x, z) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 6), toonMat('#2b2b33')); pole.position.set(x, 3, z); World.group.add(pole);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.4), new THREE.MeshBasicMaterial({ color: '#fff1c4' })); head.position.set(x, 6, z); World.group.add(head);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(2.6, 16), new THREE.MeshBasicMaterial({ color: '#ffe3a0', transparent: true, opacity: 0.12, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.set(x, 0.04, z); glow.userData.noOutline = true; World.group.add(glow);
}
function tree(x, z, r) {
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 3, 6), toonMat('#4a3426')); t.position.set(x, 1.5, z); World.group.add(t);
  const c = new THREE.Mesh(new THREE.IcosahedronGeometry(2 + r(), 0), toonMat('#2f5a3c')); c.position.set(x, 4, z); c.castShadow = true; World.group.add(c);
}
function rain() {
  const n = 2500, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 80, y = Math.random() * 40, z = (Math.random() - 0.5) * 80; pos.set([x, y, z, x + 0.05, y - 0.8, z], i * 6); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#9fb3ff', transparent: true, opacity: 0.35 }));
  l.userData.noOutline = true; World.group.add(l); World.rain = l;
}

// --------------- Hueco Mundo ---------------
export function buildHueco() {
  clear(); World.realm = 'hueco'; World.size = 140;
  R.scene.fog = new THREE.Fog('#0a0a14', 50, 260);
  skyDome('#02020a', '#141428', '#f6f3e6', new THREE.Vector3(80, 170, -260), 26, true);
  lights('#8a90b8', '#d9d4c4', '#c8d0ff', 1.4, new THREE.Vector3(-30, 60, 20));
  const geo = new THREE.PlaneGeometry(400, 400, 80, 80); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const d = Math.hypot(x, z); p.setY(i, d < 40 ? 0 : (Math.sin(x * 0.05) * Math.cos(z * 0.04) + 1) * Math.min(1, (d - 40) / 60) * 4); }
  geo.computeVertexNormals();
  const sand = new THREE.Mesh(geo, toonMat('#e9e5d6', { steps: 3 })); sand.receiveShadow = true; World.group.add(sand);
  const r = rng(11);
  // quartz trees (Hueco Mundo's crystal trees)
  for (let i = 0; i < 30; i++) {
    const a = r() * Math.PI * 2, d = 30 + r() * 100; const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.4, 5, 5), toonMat('#f4f4ff')); trunk.position.y = 2.5; g.add(trunk);
    for (let k = 0; k < 4; k++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.15, 3, 4), toonMat('#f4f4ff')); br.position.set(0, 4, 0); br.rotation.set(0.9, k * 1.6, 0); br.position.add(new THREE.Vector3(Math.sin(k * 1.6) * 1.2, 0.6, Math.cos(k * 1.6) * 1.2)); g.add(br); }
    World.group.add(g);
  }
  // Las Noches dome on the horizon
  const ln = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), toonMat('#ecebe2')); ln.position.set(0, -10, -320); World.group.add(ln);
  for (let i = 0; i < 5; i++) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 90 + i * 10, 8), toonMat('#ecebe2')); tw.position.set(-80 + i * 40, 40, -260); World.group.add(tw); }
  // broken pillars as cover / colliders
  for (let i = 0; i < 10; i++) { const x = (r() - 0.5) * 120, z = (r() - 0.5) * 120; if (Math.hypot(x, z) < 22) continue; const h = 4 + r() * 10; const c = new THREE.Mesh(new THREE.BoxGeometry(4, h, 4), toonMat('#dcd8c8')); c.position.set(x, h / 2, z); c.rotation.y = r(); c.castShadow = true; World.group.add(c); addCollider(x, z, 4, 4, h); }
  addOutlines(World.group, 0.03);
  FX.grade.set('#e8eaff'); FX.gradeTarget = 0.2;
  return { spawn: new THREE.Vector3(0, 0, 10) };
}

// --------------- Hell Convergence ---------------
export function buildHell() {
  clear(); World.realm = 'hell'; World.size = 100;
  R.scene.fog = new THREE.Fog('#2a0508', 30, 160);
  skyDome('#1a0003', '#6a0e10', '#ff5a2a', new THREE.Vector3(0, 120, -280), 40);
  lights('#ff8a6a', '#2a0505', '#ffb09a', 1.5, new THREE.Vector3(10, 60, 30));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(160, 48), toonMat('#3a1416')); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; World.group.add(ground);
  const r = rng(66);
  // lava cracks
  for (let i = 0; i < 40; i++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.4 + r(), 8 + r() * 20), new THREE.MeshBasicMaterial({ color: '#ff5a1a' })); c.rotation.set(-Math.PI / 2, 0, r() * 6); c.position.set((r() - 0.5) * 200, 0.02, (r() - 0.5) * 200); c.userData.noOutline = true; World.group.add(c); }
  // gates and hanging chains
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, x = Math.cos(a) * 60, z = Math.sin(a) * 60;
    const gate = new THREE.Group(); gate.position.set(x, 0, z); gate.lookAt(0, 0, 0);
    for (const s of [-1, 1]) { const col = new THREE.Mesh(new THREE.BoxGeometry(3, 30, 3), toonMat('#241012')); col.position.set(s * 9, 15, 0); gate.add(col); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(24, 3, 4), toonMat('#241012')); top.position.y = 30; gate.add(top);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(3, 8, 6), toonMat('#d9c9b0')); skull.position.y = 33; gate.add(skull);
    World.group.add(gate); addCollider(x, z, 6, 6, 30);
    for (let k = 0; k < 4; k++) { const ch = new THREE.Group(); for (let j = 0; j < 14; j++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.09, 4, 8), toonMat('#555055')); l.position.y = -j * 0.6; l.rotation.y = j % 2 ? Math.PI / 2 : 0; ch.add(l); } ch.position.set(x * 0.6 + (r() - 0.5) * 30, 40, z * 0.6 + (r() - 0.5) * 30); World.group.add(ch); }
  }
  addOutlines(World.group, 0.03);
  FX.grade.set('#ff8a7a'); FX.gradeTarget = 0.25;
  return { spawn: new THREE.Vector3(0, 0, 10) };
}

export function updateWorld(dt, camPos) {
  if (World.rain) { World.rain.position.set(camPos.x, 0, camPos.z); const p = World.rain.geometry.attributes.position; for (let i = 0; i < p.count; i += 2) { let y = p.getY(i) - dt * 34; if (y < 0) y += 40; p.setY(i, y); p.setY(i + 1, y - 0.8); } p.needsUpdate = true; }
}
