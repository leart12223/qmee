// Hand-drawn-feeling VFX: stepped (12 fps) flicker, hard edges, ink-black cores.
import * as THREE from 'three';
import { R } from './render.js';

const list = [];
let clock = 0;
const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o.opacity ?? 1, side: THREE.DoubleSide, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending });

export function addFx(obj, life, update) { R.scene.add(obj); const e = { obj, life, age: 0, update }; list.push(e); return e; }
export function updateFx(dt) {
  clock += dt;
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i]; e.age += dt;
    const t = e.age / e.life;
    if (t >= 1 || e.dead) { R.scene.remove(e.obj); e.obj.traverse((o) => { if (o.geometry && !o.userData.keepGeo) o.geometry.dispose(); }); list.splice(i, 1); continue; }
    e.update && e.update(t, dt, e);
  }
}
export function clearFx() { for (const e of list) R.scene.remove(e.obj); list.length = 0; }
const stepT = (t, fps = 12, life = 1) => Math.floor(t * life * fps) / (life * fps);

// ---- slash trail: ribbon following the blade from hilt to tip ----
export class Trail {
  constructor(color = '#ffffff', len = 10) {
    this.n = len; this.pts = []; this.color = new THREE.Color(color);
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.n * 2 * 3); this.alpha = new Float32Array(this.n * 2);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('a', new THREE.BufferAttribute(this.alpha, 1));
    const idx = []; for (let i = 0; i < this.n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { color: { value: this.color } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute float a; varying float va; void main(){ va = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 color; varying float va; void main(){ if (va < 0.05) discard; vec3 c = mix(vec3(0.04), color, step(0.25, va)); gl_FragColor = vec4(mix(c, vec3(1.0), step(0.8, va)), min(1.0, va * 1.6)); }',
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; R.scene.add(this.mesh);
    this.active = false;
  }
  push(a, b) {
    this.pts.unshift([a.clone(), b.clone()]); if (this.pts.length > this.n) this.pts.pop();
  }
  update(emitting) {
    if (!emitting && this.pts.length) this.pts.pop();
    for (let i = 0; i < this.n; i++) {
      const p = this.pts[Math.min(i, this.pts.length - 1)];
      const al = i < this.pts.length ? 1 - i / this.n : 0;
      for (let k = 0; k < 2; k++) {
        const v = p ? p[k] : new THREE.Vector3();
        this.pos.set([v.x, v.y, v.z], (i * 2 + k) * 3);
        this.alpha[i * 2 + k] = al * (k === 1 ? 1 : 0.35);
      }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.a.needsUpdate = true;
    this.geo.computeBoundingSphere();
  }
  dispose() { R.scene.remove(this.mesh); this.geo.dispose(); }
}

// ---- hit spark: star of hard lines + flash disc ----
export function hitSpark(pos, color = '#ffffff', size = 1, heavy = false) {
  const g = new THREE.Group(); g.position.copy(pos);
  const mat = basic(color, { add: true }); const ink = basic('#0b0a10');
  const n = heavy ? 12 : 7;
  for (let i = 0; i < n; i++) {
    const len = (0.6 + Math.random() * 0.9) * size;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.06 * size, len), i % 3 === 0 ? ink : mat);
    m.position.set(0, len / 2, 0); const piv = new THREE.Group(); piv.add(m);
    piv.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.add(piv);
  }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.35 * size, 10), basic('#ffffff', { add: true }));
  g.add(disc);
  return addFx(g, heavy ? 0.28 : 0.18, (t) => {
    const s = 0.6 + stepT(t, 24, 0.2) * 1.4; g.scale.setScalar(s);
    disc.lookAt(R.camera.position); disc.material.opacity = 1 - t;
    mat.opacity = 1 - t; ink.opacity = 1 - t;
  });
}

// ---- shockwave ring on the ground or facing the camera ----
export function ring(pos, color = '#ffffff', radius = 3, life = 0.35, flat = true, thick = 0.15) {
  const m = new THREE.Mesh(new THREE.RingGeometry(1 - thick, 1, 40), basic(color, { add: true }));
  m.position.copy(pos); if (flat) m.rotation.x = -Math.PI / 2;
  return addFx(m, life, (t) => {
    const s = 0.2 + radius * (1 - Math.pow(1 - t, 3)); m.scale.setScalar(s);
    m.material.opacity = 1 - t; if (!flat) m.lookAt(R.camera.position);
  });
}

// ---- pillar of light/ice/fire ----
export function pillar(pos, color, radius = 1.5, height = 12, life = 0.8) {
  const g = new THREE.Group(); g.position.copy(pos);
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 16, 1, true), basic(color, { add: true, opacity: 0.8 }));
  const core = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.4, radius * 0.4, height, 10, 1, true), basic('#ffffff', { add: true }));
  outer.position.y = core.position.y = height / 2; g.add(outer, core);
  return addFx(g, life, (t) => {
    const k = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
    g.scale.set(0.3 + k * 0.9, 0.2 + Math.min(1, t * 6), 0.3 + k * 0.9);
    outer.material.opacity = k * 0.8; core.material.opacity = k;
  });
}

// ---- dome (barriers, domains) ----
export function dome(pos, color, radius, life, opacity = 0.25) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), basic(color, { opacity, add: true }));
  m.position.copy(pos);
  const edge = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 48), basic('#ffffff', { add: true })); edge.rotation.x = -Math.PI / 2; m.add(edge);
  return addFx(m, life, (t) => {
    const grow = Math.min(1, t * life * 4); m.scale.setScalar(radius * (1 - Math.pow(1 - grow, 3)));
    m.material.opacity = opacity * (t > 0.9 ? (1 - t) * 10 : 1) * (0.85 + 0.15 * Math.sin(clock * 20));
  });
}

// ---- beam (cero, raikōhō) from origin along dir ----
export function beam(origin, dir, color, color2, length, radius, life = 0.5) {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.7, length, 14, 1, true), basic(color, { add: true }));
  const core = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.45, radius * 0.3, length, 10, 1, true), basic(color2 || '#ffffff', { add: true }));
  const ink = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.15, radius * 0.85, length, 14, 1, true), basic('#0b0a10', { opacity: 0.5 }));
  for (const m of [outer, core, ink]) { m.rotation.x = Math.PI / 2; m.position.z = length / 2; g.add(m); }
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.6, 12, 8), basic(color2 || '#ffffff', { add: true })); g.add(muzzle);
  g.position.copy(origin); g.lookAt(origin.clone().add(dir));
  return addFx(g, life, (t) => {
    const k = t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9;
    const w = 0.4 + 0.6 * k * (0.85 + 0.15 * Math.sin(clock * 60));
    for (const m of [outer, core, ink]) { m.scale.set(w, Math.min(1, t * 10), w); m.position.z = length / 2 * Math.min(1, t * 10); }
    muzzle.scale.setScalar(w); outer.material.opacity = k; core.material.opacity = k; ink.material.opacity = 0.5 * k;
  });
}

// ---- crescent wave (Getsuga Tenshō-style) ----
export function crescentMesh(color, color2, scale = 1) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 1.6, -Math.PI * 0.42, Math.PI * 0.42, false);
  shape.absarc(-0.55, 0, 1.25, Math.PI * 0.36, -Math.PI * 0.36, true);
  const geo = new THREE.ShapeGeometry(shape, 18);
  const g = new THREE.Group();
  const inkM = new THREE.Mesh(geo, basic('#0b0a10')); inkM.scale.setScalar(1.12); inkM.position.z = -0.02; inkM.position.x = -0.05;
  const m = new THREE.Mesh(geo, basic(color, { add: false }));
  const core = new THREE.Mesh(geo, basic(color2 || '#ffffff', { add: true })); core.scale.setScalar(0.85); core.position.x = 0.12;
  for (const x of [inkM, m, core]) { x.userData.keepGeo = true; }
  g.add(inkM, m, core);
  const piv = new THREE.Group(); piv.add(g); g.rotation.set(0, -Math.PI / 2, Math.PI / 2); piv.scale.setScalar(scale);
  return piv;
}

// ---- generic projectile visual by vfx shape ----
export function projectileMesh(shape, color, color2, size = 1) {
  const g = new THREE.Group();
  if (shape === 'crescent' || shape === 'wave' || shape === 'slash') { const c = crescentMesh(color, color2, size); g.add(c); return g; }
  if (shape === 'arrows' || shape === 'bolt') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * size, 0.03 * size, 1.4 * size, 5), basic(color, { add: true }));
    shaft.rotation.x = Math.PI / 2; g.add(shaft);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.09 * size, 0.3 * size, 4), basic(color2 || '#ffffff', { add: true })); head.rotation.x = Math.PI / 2; head.position.z = 0.8 * size; g.add(head);
    return g;
  }
  if (shape === 'chains') {
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.12 * size, 0.03 * size, 4, 8), basic(color)); l.position.z = -i * 0.18 * size; l.rotation.y = i % 2 ? Math.PI / 2 : 0; g.add(l); }
    return g;
  }
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.35 * size, 12, 8), basic(color, { add: true }));
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.2 * size, 10, 6), basic(color2 || '#ffffff', { add: true }));
  const ink = new THREE.Mesh(new THREE.SphereGeometry(0.42 * size, 12, 8), basic('#0b0a10', { opacity: 0.55 })); ink.material.side = THREE.BackSide;
  g.add(ink, orb, core);
  return g;
}

// ---- aura around a character root (release, buffs) ----
export function aura(target, color, life = 9999, size = 1) {
  const g = new THREE.Group();
  const flames = [];
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.1 * size, 1.2 * size, 4, 1, true), basic(i % 3 === 0 ? '#0b0a10' : color, { add: i % 3 !== 0, opacity: 0.4 }));
    const a = (i / 9) * Math.PI * 2; f.position.set(Math.cos(a) * 0.55 * size, 0.9 * size, Math.sin(a) * 0.55 * size); g.add(f); flames.push(f);
  }
  const e = addFx(g, life, (t, dt) => {
    g.position.copy(target.pos);
    const st = Math.floor(clock * 12);
    flames.forEach((f, i) => { const r = Math.sin(st * 1.7 + i * 2.1); f.scale.set(1, 0.7 + 0.5 * Math.abs(r), 1); f.position.y = (0.8 + 0.25 * r) * size; f.rotation.z = r * 0.15; f.material.opacity = 0.25 + 0.25 * Math.abs(r); });
  });
  return e;
}

// ---- afterimage ghost of a character ----
const ghostMat = new THREE.MeshBasicMaterial({ color: '#9fd8ff', transparent: true, opacity: 0.45, depthWrite: false });
export function afterimage(char, color = '#9fd8ff', life = 0.3) {
  char.root.updateMatrixWorld(true);
  const g = new THREE.Group();
  const mat = ghostMat.clone(); mat.color.set(color);
  char.root.traverse((o) => {
    if (o.isMesh && !o.userData.isOutline && o.geometry.attributes.position.count < 4000) {
      const m = new THREE.Mesh(o.geometry, mat); m.userData.keepGeo = true;
      o.matrixWorld.decompose(m.position, m.quaternion, m.scale); g.add(m);
    }
  });
  return addFx(g, life, (t) => { mat.opacity = 0.45 * (1 - t); });
}

// ---- ink splat decal on ground ----
export function crater(pos, radius = 2, life = 20) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 12), new THREE.MeshBasicMaterial({ color: '#0b0a10', transparent: true, opacity: 0.6, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.copy(pos); m.position.y = 0.03;
  const cracks = new THREE.Group(); m.add(cracks);
  for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.06, radius * 1.6), m.material); c.rotation.z = Math.random() * 6; c.position.set(Math.cos(i) * radius * 0.4, Math.sin(i) * radius * 0.4, 0); cracks.add(c); }
  return addFx(m, life, (t) => { m.material.opacity = 0.6 * Math.min(1, (1 - t) * 5); });
}

// ---- floating debris / particles burst ----
export function burst(pos, color, n = 14, speed = 6, life = 0.6, size = 0.12) {
  const g = new THREE.Group(); g.position.copy(pos);
  const ps = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), basic(i % 4 === 0 ? '#0b0a10' : color, { add: i % 4 !== 0 }));
    const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
    g.add(m); ps.push([m, v]);
  }
  return addFx(g, life, (t, dt) => { for (const [m, v] of ps) { m.position.addScaledVector(v, dt); v.y -= 14 * dt; m.rotation.x += dt * 9; m.material.opacity = 1 - t; } });
}

// ---- reishi/hollow particles drifting (ambient) ----
export function mist(pos, color, radius = 4, life = 2) {
  const g = new THREE.Group(); g.position.copy(pos);
  for (let i = 0; i < 20; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.4 + Math.random() * 0.6, 6, 4), basic(color, { opacity: 0.25 })); m.position.set((Math.random() - 0.5) * radius * 2, Math.random() * 2, (Math.random() - 0.5) * radius * 2); g.add(m); }
  return addFx(g, life, (t) => { g.children.forEach((m, i) => { m.position.y += 0.01; m.material.opacity = 0.25 * (1 - t); }); });
}

// ---- chain bind lines ----
export function chains(target, color, life) {
  const g = new THREE.Group();
  for (let r = 0; r < 3; r++) { const tor = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 4, 20), basic(color, { add: true })); tor.rotation.x = Math.PI / 2; tor.position.y = 0.5 + r * 0.5; g.add(tor); }
  return addFx(g, life, (t) => { g.position.copy(target.pos); g.rotation.y += 0.02; g.children.forEach((c, i) => c.scale.setScalar(1 + 0.05 * Math.sin(clock * 20 + i))); });
}
