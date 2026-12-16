// World core: realm state, spatially-hashed colliders, walkable terrain/platforms,
// sky, lights, chunk streaming (distance culling) and ambient-life ticking.
// Realm builders live in karakura.js (town), realms.js (Hueco Mundo, Hell) and seireitei.js.
import * as THREE from 'three';
import { R, toonMat, FX } from './render.js';
import { cullChunks } from './worldkit.js';

export const World = {
  sunWorld: new THREE.Vector3(), sunDir: null,
  realm: null, group: null, colliders: [], platforms: [], size: 120, rain: null, puddles: [], sun: null, hemi: null, props: [],
  life: [], chunks: [], viewDist: 300, heightFn: null, grid: new Map(), pgrid: new Map(), focus: null, bounds: null, camBlockers: [],
};

export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------------- spatial hash ----------------
const CELL = 16;
const key = (ix, iz) => (ix + 2048) + (iz + 2048) * 4096;
function insert(grid, c) {
  const x0 = Math.floor(c.minX / CELL), x1 = Math.floor(c.maxX / CELL), z0 = Math.floor(c.minZ / CELL), z1 = Math.floor(c.maxZ / CELL);
  for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) { const k = key(ix, iz); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(c); }
}
// walls: blocking boxes. h = top (you can stand on it), y0 = bottom (you can pass beneath, e.g. a bridge rail when wading)
export function addCollider(x, z, w, d, h, y0 = -99) { const c = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h, y0 }; World.colliders.push(c); insert(World.grid, c); return c; }
// platforms: walkable decks you can also walk under (bridges, station platforms, viaduct)
export function addPlatform(x, z, w, d, h) { const c = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h }; World.platforms.push(c); insert(World.pgrid, c); return c; }
// rotated wall segment approximated by a chain of small boxes
export function addWallSeg(x0, z0, x1, z1, t, h) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / Math.max(t, 1.5))); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; addCollider(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, Math.max(t, L / n), Math.max(t, L / n), h); } }
export function terrainAt(x, z) { return World.heightFn ? World.heightFn(x, z) : 0; }
export function collidersNear(x, z) { return World.grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []; }

let stamp = 0;
export function collide(pos, radius) {
  let hit = false; stamp++;
  const x0 = Math.floor((pos.x - radius) / CELL), x1 = Math.floor((pos.x + radius) / CELL), z0 = Math.floor((pos.z - radius) / CELL), z1 = Math.floor((pos.z + radius) / CELL);
  for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
    const a = World.grid.get(key(ix, iz)); if (!a) continue;
    for (const c of a) {
      if (c._s === stamp) continue; c._s = stamp;
      if (pos.y > c.h - 0.1 || pos.y + 1.7 < c.y0) continue;
      const cx = Math.max(c.minX, Math.min(pos.x, c.maxX)), cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        if (d2 === 0) { // inside: push out the nearest face
          const o = [[pos.x - c.minX, -1, 0], [c.maxX - pos.x, 1, 0], [pos.z - c.minZ, 0, -1], [c.maxZ - pos.z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
          pos.x += o[1] * (o[0] + radius); pos.z += o[2] * (o[0] + radius);
        } else { const d = Math.sqrt(d2); pos.x = cx + (dx / d) * radius; pos.z = cz + (dz / d) * radius; }
        hit = true;
      }
    }
  }
  const B = World.bounds;
  if (B) { pos.x = Math.max(B.minX, Math.min(B.maxX, pos.x)); pos.z = Math.max(B.minZ, Math.min(B.maxZ, pos.z)); }
  else { const L = World.size; pos.x = Math.max(-L, Math.min(L, pos.x)); pos.z = Math.max(-L, Math.min(L, pos.z)); }
  return hit;
}
// ground height under a point: terrain, roofs you are above, and decks you are above
export function groundAt(x, z, y) {
  let g = World.heightFn ? World.heightFn(x, z) : 0;
  const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
  const a = World.grid.get(k);
  if (a) for (const c of a) if (x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && y >= c.h - 0.6 && c.h > g) g = c.h;
  const p = World.pgrid.get(k);
  if (p) for (const c of p) if (x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && y >= c.h - 0.6 && c.h > g) g = c.h;
  return g;
}

export function clear() {
  if (World.group) { R.scene.remove(World.group); disposeTree(World.group); }
  World.colliders = []; World.platforms = []; World.grid = new Map(); World.pgrid = new Map(); World.puddles = []; World.props = []; World.life = []; World.rain = null;
  World.chunks = []; World.heightFn = null; World.bounds = null; World.camBlockers = []; World.crack = null; World.mapDraw = null; World.moon = null; World.sun = null; World.spawnYaw = 0; World.nav = null; World.sky = null; World.cloudGroup = null;
  World.group = new THREE.Group(); R.scene.add(World.group);
  R.scene.background = null;
}
function disposeTree(g) {
  g.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
}

export function lights(sky, ground, sunColor, sunInt, sunPos) {
  const hemi = new THREE.HemisphereLight(sky, ground, 1.25); World.group.add(hemi);
  World.group.add(new THREE.AmbientLight('#ffffff', 0.12));
  const sun = new THREE.DirectionalLight(sunColor, sunInt * 1.15); sun.position.copy(sunPos); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -46; sc.right = sc.top = 46; sc.far = 260; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
  World.group.add(sun, sun.target); World.sun = sun; World.hemi = hemi; World.sunOff = sunPos.clone().normalize().multiplyScalar(90);
}
export function followShadow(p, camYaw) {
  if (!World.sun) return;
  World.sun.target.position.copy(p);
  // key light from the realm's sun direction, biased slightly toward the camera side so fighters are never silhouetted
  if (camYaw !== undefined && World.sunCamBias !== 0) {
    const b = World.sunCamBias ?? 0.35, so = World.sunOff;
    const cx = Math.sin(camYaw) * 90, cz = Math.cos(camYaw) * 90;
    World.sun.position.set(p.x + so.x * (1 - b) + cx * b, p.y + Math.max(40, so.y), p.z + so.z * (1 - b) + cz * b);
  } else World.sun.position.copy(p).add(World.sunOff);
}

// gradient sky with optional sun disc, moon, stars and painted cloud bands
export function skyDome(top, bottom, moonColor = '#fff7e0', moonPos = new THREE.Vector3(-120, 160, -260), moonR = 22, crescent = false, o = {}) {
  const geo = new THREE.SphereGeometry(600, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) }, mid: { value: new THREE.Color(o.mid || bottom) }, sunDir: { value: moonPos.clone().normalize() }, glow: { value: new THREE.Color(o.glow || moonColor) }, stars: { value: o.stars ?? 0.8 }, glowAmt: { value: o.glowAmt ?? 0.35 } },
    vertexShader: 'varying vec3 vp; void main(){ vp = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform vec3 mid; uniform vec3 sunDir; uniform vec3 glow; uniform float stars; uniform float glowAmt; varying vec3 vp;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9,78.2,37.7)))*43758.5); }
      void main(){ vec3 d = normalize(vp); float t = clamp(d.y*1.5+0.08,0.0,1.0);
        vec3 c = t < 0.35 ? mix(bottom, mid, t/0.35) : mix(mid, top, (t-0.35)/0.65);
        float s = max(dot(d, normalize(sunDir)), 0.0); c += glow * (pow(s, 8.0) * glowAmt + pow(s, 60.0) * 0.4);
        vec3 q = floor(d*300.0); c += step(0.997, h(q)) * smoothstep(0.3, 0.9, t) * stars;
        gl_FragColor = vec4(c,1.0); }`,
  });
  World.sunDir = moonPos.clone().normalize(); World.sunWorld = World.sunWorld || new THREE.Vector3();
  const sky = new THREE.Mesh(geo, mat); sky.renderOrder = -10; sky.frustumCulled = false; sky.userData.noOutline = true; World.group.add(sky); World.sky = sky;
  if (moonR > 0) {
    const mg = new THREE.Group(); mg.userData.sky = true;
    const moon = new THREE.Mesh(new THREE.CircleGeometry(moonR, 40), new THREE.MeshBasicMaterial({ color: moonColor, fog: false, depthWrite: false }));
    const dir = moonPos.clone().normalize();
    moon.position.copy(dir.clone().multiplyScalar(560)); moon.lookAt(0, 0, 0); moon.renderOrder = -9; moon.userData.noOutline = true; mg.add(moon);
    if (crescent) { const bite = new THREE.Mesh(new THREE.CircleGeometry(moonR * 0.92, 40), new THREE.MeshBasicMaterial({ color: o.biteColor || top, fog: false, depthWrite: false })); bite.position.copy(dir.clone().multiplyScalar(556)); bite.lookAt(0, 0, 0); bite.translateX(-moonR * 0.42); bite.translateY(moonR * 0.16); bite.renderOrder = -8; bite.userData.noOutline = true; mg.add(bite); }
    World.group.add(mg); World.moon = mg;
  }
  return sky;
}

export function clouds(cols, n = 26, o = {}) {
  const g0 = new THREE.Group(); g0.userData.sky = true;
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(); const col = cols[i % cols.length];
    const m = new THREE.MeshBasicMaterial({ color: col, fog: false, transparent: true, opacity: o.opacity ?? 0.95, depthWrite: false });
    for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), m); b.position.set((k - 2) * 1.3, Math.sin(k) * 0.3, 0); b.scale.set(1.6 + Math.random(), 0.55 + Math.random() * 0.3, 1); g.add(b); }
    const a = Math.random() * Math.PI * 2, d = 330 + Math.random() * 150;
    g.position.set(Math.cos(a) * d, (o.y ?? 60) + Math.random() * (o.yr ?? 80), Math.sin(a) * d); g.scale.setScalar(10 + Math.random() * 16); g.scale.y *= 0.7; g.lookAt(0, g.position.y, 0);
    g.traverse((x) => { x.userData.noOutline = true; x.renderOrder = -7; }); g0.add(g);
  }
  World.group.add(g0); World.cloudGroup = g0; return g0;
}

// ---------------- realm builders ----------------
export { buildKarakura } from './karakura.js';
export { buildHueco, buildHell } from './realms.js';
export { buildSoulSociety } from './seireitei.js';

// legacy helpers kept for other modules
export function lamp(x, z) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 6), toonMat('#2b2b33')); pole.position.set(x, 3, z); World.group.add(pole);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.4), new THREE.MeshBasicMaterial({ color: '#fff1c4' })); head.position.set(x, 6, z); World.group.add(head);
}
export function tree(x, z, r) {
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 3.4, 8), toonMat('#7a5236')); t.position.set(x, 1.7, z); World.group.add(t);
  const leaf = toonMat(r() < 0.3 ? '#f2a0b8' : '#5caa48');
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(1.3 + r() * 0.7, 12, 8), leaf); c.position.set(x + (r() - 0.5) * 1.8, 3.8 + r() * 1.4, z + (r() - 0.5) * 1.8); World.group.add(c); }
}

const _cp = new THREE.Vector3();
export function updateWorld(dt, camPos) {
  _cp.copy(camPos);
  if (World.chunks.length) cullChunks(World.chunks, _cp, World.viewDist);
  if (World.sky) World.sky.position.copy(_cp);
  if (World.cloudGroup) { World.cloudGroup.position.set(_cp.x, 0, _cp.z); World.cloudGroup.rotation.y += dt * 0.004; }
  if (World.moon) World.moon.position.copy(_cp);
  if (World.sunDir && World.sunWorld) World.sunWorld.copy(World.sunDir).multiplyScalar(560).add(_cp);
  for (const f of World.life || []) f(dt, camPos);
  if (World.rain) { World.rain.position.set(camPos.x, 0, camPos.z); const p = World.rain.geometry.attributes.position; for (let i = 0; i < p.count; i += 2) { let y = p.getY(i) - dt * 34; if (y < 0) y += 40; p.setY(i, y); p.setY(i + 1, y - 0.8); } p.needsUpdate = true; }
}
export { FX };
