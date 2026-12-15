// Realms: Karakura Town (night streets), Hueco Mundo (white desert, eternal night),
// and the Hell Convergence (chains, red twilight). Simple AABB colliders for buildings.
import * as THREE from 'three';
import { R, toonMat, addOutlines, FX } from './render.js';

export const World = { realm: null, group: null, colliders: [], size: 120, rain: null, puddles: [], sun: null, hemi: null, props: [] };

export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function addCollider(x, z, w, d, h) { World.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h }); }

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

export function clear() {
  if (World.group) R.scene.remove(World.group);
  World.colliders = []; World.puddles = []; World.props = []; World.life = []; World.rain = null;
  World.group = new THREE.Group(); R.scene.add(World.group);
}

export function lights(sky, ground, sunColor, sunInt, sunPos) {
  const hemi = new THREE.HemisphereLight(sky, ground, 1.2); World.group.add(hemi);
  World.group.add(new THREE.AmbientLight('#ffffff', 0.15));
  const sun = new THREE.DirectionalLight(sunColor, sunInt * 1.2); sun.position.copy(sunPos); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -40; sc.right = sc.top = 40; sc.far = 200; sun.shadow.bias = -0.0008;
  World.group.add(sun, sun.target); World.sun = sun; World.hemi = hemi; World.sunOff = sunPos.clone().normalize().multiplyScalar(70);
}
export function followShadow(p, camYaw) {
  if (!World.sun) return;
  World.sun.target.position.copy(p);
  // key light comes from the camera side (over the left shoulder), so fighters are never silhouetted
  if (camYaw !== undefined) World.sun.position.set(p.x + (Math.sin(camYaw) * 0.55 - Math.cos(camYaw) * 0.45) * 70, p.y + 52, p.z + (Math.cos(camYaw) * 0.55 + Math.sin(camYaw) * 0.45) * 70);
  else World.sun.position.copy(p).add(World.sunOff);
}

export function skyDome(top, bottom, moonColor = '#fff7e0', moonPos = new THREE.Vector3(-120, 160, -260), moonR = 22, crescent = false) {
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

export function clouds(cols) {
  for (let i = 0; i < 26; i++) {
    const g = new THREE.Group(); const col = cols[i % cols.length];
    const m = new THREE.MeshBasicMaterial({ color: col, fog: false });
    for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), m); b.position.set((k - 2) * 1.3, Math.sin(k) * 0.3, 0); b.scale.set(1.6 + Math.random(), 0.7 + Math.random() * 0.4, 1); g.add(b); }
    const a = Math.random() * Math.PI * 2, d = 280 + Math.random() * 120;
    g.position.set(Math.cos(a) * d, 50 + Math.random() * 90, Math.sin(a) * d); g.scale.setScalar(10 + Math.random() * 14); g.lookAt(0, g.position.y, 0);
    g.traverse((o) => (o.userData.noOutline = true)); World.group.add(g);
  }
}

export { buildKarakura } from './karakura.js';
export function lamp(x, z) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 6), toonMat('#2b2b33')); pole.position.set(x, 3, z); World.group.add(pole);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.4), new THREE.MeshBasicMaterial({ color: '#fff1c4' })); head.position.set(x, 6, z); World.group.add(head);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(2.6, 16), new THREE.MeshBasicMaterial({ color: '#ffe3a0', transparent: true, opacity: 0.12, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.set(x, 0.04, z); glow.userData.noOutline = true; World.group.add(glow);
}
export function tree(x, z, r) {
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 3.4, 8), toonMat('#7a5236')); t.position.set(x, 1.7, z); World.group.add(t);
  const leaf = toonMat(r() < 0.3 ? '#f2a0b8' : '#5caa48'); // some cherry blossoms
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(1.3 + r() * 0.7, 12, 8), leaf); c.position.set(x + (r() - 0.5) * 1.8, 3.8 + r() * 1.4, z + (r() - 0.5) * 1.8); c.castShadow = true; World.group.add(c); }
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
  // eternal night: black sky, a huge pale crescent, white sand, white quartz trees, Las Noches on the horizon
  R.scene.fog = new THREE.Fog('#0b0b16', 60, 300);
  skyDome('#000004', '#0e0e1e', '#f8f5e8', new THREE.Vector3(110, 150, -250), 34, true);
  lights('#9aa0c8', '#e9e4d4', '#d8deff', 1.35, new THREE.Vector3(-30, 60, 20));
  const geo = new THREE.PlaneGeometry(600, 600, 120, 120); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const d = Math.hypot(x, z); p.setY(i, d < 45 ? 0 : (Math.sin(x * 0.045 + Math.cos(z * 0.02) * 2) * Math.cos(z * 0.035) + 1.1) * Math.min(1, (d - 45) / 70) * 6); }
  geo.computeVertexNormals();
  const sand = new THREE.Mesh(geo, toonMat('#eeeadc', { steps: 3 })); sand.receiveShadow = true; sand.userData.noOutline = true; World.group.add(sand);
  const r = rng(11);
  const quartz = toonMat('#f6f8ff');
  // quartz trees: stark white, angular, forked branches
  const branch = (g, x, y, z, len, rx, ry, depth) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05 + depth * 0.05, 0.1 + depth * 0.08, len, 5), quartz);
    const dir = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(rx, ry, 0));
    m.position.set(x, y, z).addScaledVector(dir, len / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); g.add(m);
    if (depth > 0) { const e = new THREE.Vector3(x, y, z).addScaledVector(dir, len); for (let k = 0; k < 2 + (depth > 1 ? 1 : 0); k++) branch(g, e.x, e.y, e.z, len * 0.68, rx + (r() - 0.3) * 0.9, ry + k * 2.1 + r(), depth - 1); }
  };
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = 28 + r() * 110; const g = new THREE.Group(); g.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    branch(g, 0, 0, 0, 3.5 + r() * 2, 0, 0, 3); g.scale.setScalar(1 + r() * 0.8); World.group.add(g);
  }
  // Las Noches: a vast white dome and towers on the horizon (not fogged out, so it always reads)
  const ln = toonMat('#f0eee6', { unique: true }); ln.fog = false;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), ln); dome.position.set(-60, -14, -380); dome.scale.y = 0.55; World.group.add(dome);
  for (let i = 0; i < 7; i++) { const h = 90 + (i % 3) * 30; const tw = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, h, 10), ln); tw.position.set(-170 + i * 36, h / 2 - 10, -320 - (i % 2) * 30); World.group.add(tw);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(6, 10, 10), ln); cap.position.set(tw.position.x, h - 10 + 5, tw.position.z); World.group.add(cap); }
  // broken white pillars and fallen slabs as cover
  for (let i = 0; i < 12; i++) { const x = (r() - 0.5) * 130, z = (r() - 0.5) * 130; if (Math.hypot(x, z) < 22) continue; const h = 4 + r() * 12; const c = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.1, h, 8), toonMat('#e4e0d2')); c.position.set(x, h / 2, z); c.rotation.z = (r() - 0.5) * 0.25; c.castShadow = true; World.group.add(c); addCollider(x, z, 3.6, 3.6, h); }
  // drifting sand
  const N = 160, g2 = new THREE.BufferGeometry(), pp = new Float32Array(N * 3); for (let i = 0; i < N; i++) pp.set([(r() - 0.5) * 60, r() * 6, (r() - 0.5) * 60], i * 3);
  g2.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const dust = new THREE.Points(g2, new THREE.PointsMaterial({ color: '#ffffff', size: 0.08, transparent: true, opacity: 0.7, depthWrite: false })); dust.userData.noOutline = true; World.group.add(dust);
  World.life.push((dt) => { const f = World.focus || R.camera.position; dust.position.set(f.x, 0, f.z); const a = g2.attributes.position; for (let i = 0; i < N; i++) { let x = a.getX(i) + dt * 3; if (x > 30) x -= 60; a.setX(i, x); } a.needsUpdate = true; });
  FX.grade.set('#e8eaff'); FX.gradeTarget = 0.15;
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
  FX.grade.set('#ff8a7a'); FX.gradeTarget = 0.1;
  return { spawn: new THREE.Vector3(0, 0, 10) };
}

export function updateWorld(dt, camPos) {
  for (const f of World.life || []) f(dt, camPos);
  if (World.rain) { World.rain.position.set(camPos.x, 0, camPos.z); const p = World.rain.geometry.attributes.position; for (let i = 0; i < p.count; i += 2) { let y = p.getY(i) - dt * 34; if (y < 0) y += 40; p.setY(i, y); p.setY(i + 1, y - 0.8); } p.needsUpdate = true; }
}
