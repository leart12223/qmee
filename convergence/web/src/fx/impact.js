// Impact & environment VFX: hit sparks, shockwaves, ground cracks, debris, dust, flash-step,
// garganta sky-crack, hollow death disintegration, release pillar.
import * as THREE from 'three';
import { R, FX, shake, chroma, flashFrame, radialBlur } from '../render.js';
import { addFx, particle, spray, K, rnd, col, hdr, shellMat, distortMat, noise, U, mesh, stepT, quality } from './core.js';

const UP = new THREE.Vector3(0, 1, 0);

// ---------------- hit spark: star card + streak sparks + flash ----------------
const starMat = (color, spikes, ink) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: hdr(color, 2.2) }, uInk: { value: col(ink) }, uT: { value: 0 }, uSpikes: { value: spikes }, uSeed: { value: Math.random() * 10 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform vec3 uInk; uniform float uT; uniform float uSpikes; uniform float uSeed; varying vec2 vUv;
    float h(float x){ return fract(sin(x * 91.7 + uSeed) * 4375.85); }
    void main(){
      vec2 p = vUv * 2.0 - 1.0; float r = length(p); float a = atan(p.y, p.x);
      float sec = floor((a / 6.2832 + 0.5) * uSpikes);
      float f = fract((a / 6.2832 + 0.5) * uSpikes);
      float len = 0.55 + 0.45 * h(sec);
      float spike = (1.0 - abs(f - 0.5) * 2.0);           // 1 at spike centre
      float shape = len * pow(spike, 3.2) + 0.16 * (1.0 - uT);
      float grow = 0.55 + uT * 0.6;
      float edge = shape * grow;
      if (r > edge) discard;
      if (uT > 0.55 && r < (uT - 0.55) * 1.6) discard;     // hollow out as it dies
      vec3 c = r < edge * 0.5 ? vec3(2.2) : (r > edge * 0.84 ? uInk : uColor);
      gl_FragColor = vec4(c, 1.0);
    }`,
  transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
});
export function hitSpark(pos, color = '#ffffff', size = 1, heavy = false) {
  const c = col(color);
  const plane = mesh(new THREE.PlaneGeometry(1, 1), starMat(c, heavy ? 9 : 7, '#0b0a10'));
  plane.renderOrder = 10;
  const s = (heavy ? 1.2 : 0.75) * size;
  plane.position.copy(pos); plane.scale.setScalar(s);
  plane.rotation.z = Math.random() * 6;
  spray(pos, { n: heavy ? 18 : 10, kind: K.spark, color: hdr(c.clone().lerp(new THREE.Color(1, 1, 1), 0.4), 2.5), speed: [6 * size, 16 * size], life: 0.22, size: 0.08 * size, size1: 0.02, drag: 5, grav: 6 });
  particle({ pos, kind: K.disc, color: hdr(c, 2.0), life: heavy ? 0.1 : 0.07, size: 0.35 * size, size1: 0.7 * size });
  if (heavy) {
    shockwave(pos, 1.3 * size, c, false, 0.25, 0.12);
    chroma(1.6);
  }
  const life = heavy ? 0.2 : 0.13;
  return addFx(plane, life, (t) => {
    plane.quaternion.copy(R.camera.quaternion); plane.rotateZ(plane.userData.rz ??= Math.random() * 6);
    plane.material.uniforms.uT.value = stepT(t, 24, life);
  });
}

// ---------------- shockwave ring (+ refraction ring in the distortion layer) ----------------
const ringMat = (color, thick) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: hdr(color, 1.8) }, uT: { value: 0 }, uThick: { value: thick }, tNoise: { value: noise() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uT; uniform float uThick; uniform sampler2D tNoise; varying vec2 vUv;
    void main(){
      vec2 p = vUv * 2.0 - 1.0; float r = length(p);
      float w = uThick * (1.0 - uT * 0.85);
      float n = texture2D(tNoise, vec2(atan(p.y, p.x) * 0.6, uT * 0.5)).r;
      float d = r - (1.0 - w);
      if (d < 0.0 || r > 1.0) discard;
      if (n < uT * 0.9 - 0.05) discard;
      vec3 c = d > w * 0.55 ? vec3(2.2) : uColor;
      gl_FragColor = vec4(c, 1.0);
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
});
export function shockwave(pos, radius = 3, color = '#ffffff', flat = true, life = 0.35, thick = 0.18) {
  const m = mesh(new THREE.PlaneGeometry(2, 2), ringMat(col(color), thick));
  m.position.copy(pos); if (flat) m.rotation.x = -Math.PI / 2;
  let d = null;
  if (quality() !== 'low') {
    d = mesh(new THREE.PlaneGeometry(2, 2), distortMat({ ring: true, strength: 0.03 }));
    d.position.copy(pos); if (flat) d.rotation.x = -Math.PI / 2;
    addFx(d, life, (t) => { d.scale.setScalar(0.2 + radius * 1.1 * (1 - Math.pow(1 - t, 3))); d.material.uniforms.uAlpha.value = 1 - t; if (!flat) d.quaternion.copy(R.camera.quaternion); }, { distort: true });
  }
  return addFx(m, life, (t) => {
    const s = 0.2 + radius * (1 - Math.pow(1 - t, 3)); m.scale.setScalar(s);
    m.material.uniforms.uT.value = stepT(t, 24, life);
    if (!flat) m.quaternion.copy(R.camera.quaternion);
  });
}

// ---------------- dust ring & debris ----------------
export function dust(pos, radius = 2, color = '#d8cbb8', n = 16) {
  const p = pos.clone(); p.y += 0.15;
  spray(p, { n, kind: K.smoke, additive: false, color: col(color), flat: true, flatY: 0.08, speed: [radius * 2.5, radius * 4.5], drag: 4, life: 0.6, size: 0.22, size1: 0.5, jitter: 0.15 });
  spray(p, { n: Math.ceil(n / 3), kind: K.smoke, additive: false, color: col(color).multiplyScalar(0.85), flat: true, flatY: 0.3, speed: [radius, radius * 2.5], drag: 3, life: 0.8, size: 0.3, size1: 0.7, up: 0.3 });
}
export function debris(pos, n = 14, color = '#5a5560', speed = 7) {
  spray(pos, { n, kind: K.shard, additive: false, color: col(color), speed: [speed * 0.4, speed], up: 1.1, grav: 22, drag: 0.4, life: 1.0, size: 0.14, size1: 0.12 });
  spray(pos, { n: Math.ceil(n * 0.5), kind: K.shard, additive: false, color: col('#14121a'), speed: [speed * 0.3, speed * 0.8], up: 1.3, grav: 22, drag: 0.4, life: 1.1, size: 0.1, size1: 0.08 });
}

// ---------------- ground crack decal ----------------
const crackMat = (glow) => new THREE.ShaderMaterial({
  uniforms: { uGlow: { value: hdr(glow, 2.2) }, uT: { value: 0 }, uHeat: { value: 1 }, uSeed: { value: Math.random() * 100 }, tNoise: { value: noise() }, uAlpha: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform vec3 uGlow; uniform float uT; uniform float uHeat; uniform float uSeed; uniform sampler2D tNoise; uniform float uAlpha; varying vec2 vUv;
    float h(float x){ return fract(sin(x * 78.233 + uSeed) * 43758.5453); }
    void main(){
      vec2 p = vUv * 2.0 - 1.0; float r = length(p); float a = atan(p.y, p.x) / 6.2832 + 0.5;
      float n = texture2D(tNoise, vec2(r * 0.8 + uSeed, a * 2.0)).r;
      // radial cracks
      float N = 11.0;
      float aa = a * N + (n - 0.5) * 0.9 * r;
      float id = floor(aa);
      float len = 0.45 + 0.55 * h(id);
      float w = 0.045 * (1.0 - r / len) + 0.01;
      float dist = abs(fract(aa) - 0.5) / N * 6.2832 * max(r, 0.05);
      float crack = (1.0 - step(w, dist)) * step(r, len * uT) * step(0.12, r);
      // broken concentric ring
      float ring = (1.0 - step(0.03, abs(r - 0.42 - (n - 0.5) * 0.08))) * step(0.45, h(floor(a * 7.0) + 3.0)) * step(0.42, uT);
      float hole = 1.0 - smoothstep(0.16, 0.2 + (n - 0.5) * 0.1, r);
      float m = max(max(crack, ring), hole);
      if (m < 0.5) discard;
      vec3 ink = vec3(0.04, 0.035, 0.05);
      vec3 c = mix(ink, uGlow, uHeat * (1.0 - hole * 0.6) * step(0.5, max(crack, ring)));
      gl_FragColor = vec4(c, uAlpha * (hole > 0.5 ? 0.75 : 1.0));
    }`,
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
});
export function groundCrack(pos, radius = 3, glow = '#ffb070', life = 8) {
  const m = mesh(new THREE.PlaneGeometry(2, 2), crackMat(col(glow)));
  m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6; m.position.copy(pos); m.position.y += 0.04; m.scale.setScalar(radius);
  m.renderOrder = 1;
  debris(pos.clone().setY(pos.y + 0.2), Math.round(radius * 5), '#6a6470', radius * 3);
  dust(pos, radius * 0.8, '#cbbfae', 14);
  return addFx(m, life, (t, dt, e) => {
    const age = e.age;
    m.material.uniforms.uT.value = Math.min(1, Math.floor(age * 24) / 24 * 7 + 0.15);
    m.material.uniforms.uHeat.value = Math.max(0, 1 - age * 1.4);
    m.material.uniforms.uAlpha.value = Math.min(1, (1 - t) * 5);
  });
}

// ---------------- flash-step: afterimage, dust ring, streak ----------------
const ghostMat = (color) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: hdr(color, 1.4) }, uA: { value: 0.6 } },
  vertexShader: 'varying float vF; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vec3 n = normalize(normalMatrix*normal); vF = 1.0 - abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform vec3 uColor; uniform float uA; varying float vF; void main(){ float e = step(0.55, vF); gl_FragColor = vec4(mix(uColor * 0.35, uColor, e), uA * (0.35 + 0.65 * e)); }',
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
export function afterimage(char, color = '#9fd8ff', life = 0.3) {
  if (!char || !char.root) return null;
  char.root.updateMatrixWorld(true);
  const g = new THREE.Group();
  const mat = ghostMat(col(color));
  char.root.traverse((o) => {
    if ((o.isMesh || o.isSkinnedMesh) && !o.userData.isOutline && o.visible && o.geometry && o.geometry.attributes.position.count < 6000) {
      const m = new THREE.Mesh(o.geometry, mat); m.userData.keepGeo = true;
      o.matrixWorld.decompose(m.position, m.quaternion, m.scale); g.add(m);
    }
  });
  g.children[0] && (g.children[0].userData.ownMat = true);
  return addFx(g, life, (t) => { mat.uniforms.uA.value = 0.6 * (1 - stepT(t, 12, life)); }, { onEnd: () => mat.dispose() });
}
export function flashStep(from, to, o = {}) {
  const color = col(o.color || '#cfeaff');
  if (o.char) afterimage(o.char, color, 0.35);
  dust(from, 1.6, o.dust || '#d9cfc0', 14);
  particle({ pos: from.clone().setY(from.y + 0.1), kind: K.ring, color: hdr('#ffffff', 1.4), life: 0.25, size: 0.6, size1: 2.4 });
  // speed streak between the two points
  if (to) {
    const a = from.clone().setY(from.y + 1.0), b = to.clone().setY(to.y + 1.0);
    const len = a.distanceTo(b);
    if (len > 0.3) {
      const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
      const mat = new THREE.MeshBasicMaterial({ color: hdr(color, 1.6), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const lines = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const m = mesh(geo, mat); m.userData.keepGeo = i > 0; m.userData.ownMat = i === 0;
        m.scale.set(len * rnd(0.5, 1), rnd(0.02, 0.06), 1); m.position.set(rnd(-0.1, 0.1) * len, rnd(-0.7, 0.7), 0); lines.add(m);
      }
      lines.position.copy(a).lerp(b, 0.5);
      const dir = b.clone().sub(a).normalize();
      addFx(lines, 0.22, (t) => {
        lines.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
        // roll the strip to face the camera
        const camDir = R.camera.position.clone().sub(lines.position).normalize();
        const side = new THREE.Vector3().crossVectors(dir, camDir).normalize();
        const up = new THREE.Vector3().crossVectors(side, dir);
        const mtx = new THREE.Matrix4().makeBasis(dir, side, up); lines.quaternion.setFromRotationMatrix(mtx);
        lines.children.forEach((m) => (m.position.y = m.position.y));
        mat.opacity = 0.9 * (1 - stepT(t, 24, 0.22));
      });
    }
    particle({ pos: b.clone().setY(to.y + 0.1), kind: K.ring, color: hdr(color, 1.4), life: 0.2, size: 0.4, size1: 1.6 });
    spray(b, { n: 8, kind: K.mote, color: hdr(color, 1.5), speed: [1, 3], life: 0.35, size: 0.07, drag: 4 });
  }
  if (o.blur !== false && R.camera.position.distanceTo(from) < 14) radialBlur(o.blur ?? 0.5);
}

// ---------------- release / bankai pillar of light ----------------
export function releasePillar(pos, color = '#9fd8ff', o = {}) {
  const height = o.height ?? 40, radius = o.radius ?? 2.2, life = o.life ?? 2.2;
  const g = new THREE.Group(); g.position.copy(pos);
  const c = col(color);
  const outer = mesh(new THREE.CylinderGeometry(radius, radius * 1.15, height, 28, 1, true), shellMat({ color: c, intensity: 1.25, coreIntensity: 1.5, core: '#ffffff', invert: true, ink: '#08070c', scroll: [0.25, -2.5], scale: [3, 4], vfade: [0.05, 0.35] }));
  const inner = mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.6, height, 20, 1, true), shellMat({ color: '#0b0a12', core: c, intensity: 1.0, coreIntensity: 1.6, additive: false, opacity: 0.85, scroll: [-0.3, -3], scale: [2, 5], vfade: [0.02, 0.3] }));
  const wisps = mesh(new THREE.CylinderGeometry(radius * 1.5, radius * 2.1, height * 0.5, 20, 1, true), shellMat({ color: c, intensity: 1.1, coreIntensity: 1.3, scroll: [0.4, -1.8], scale: [4, 2], erode: 0.5, vfade: [0.05, 0.6] }));
  for (const m of [inner, outer]) m.position.y = height / 2;
  wisps.position.y = height * 0.25;
  inner.renderOrder = 3; outer.renderOrder = 4; wisps.renderOrder = 5;
  g.add(inner, outer, wisps);
  let haze = null;
  if (quality() !== 'low') {
    haze = mesh(new THREE.CylinderGeometry(radius * 2.4, radius * 2.8, height * 0.6, 16, 1, true), distortMat({ strength: 0.02, scale: 4 }));
    haze.position.copy(pos); haze.position.y += height * 0.3;
    addFx(haze, life, (t) => { haze.material.uniforms.uAlpha.value = t < 0.1 ? t * 10 : 1 - Math.max(0, (t - 0.7) / 0.3); }, { distort: true });
  }
  shockwave(pos.clone().setY(pos.y + 0.1), radius * 6, c, true, 0.8, 0.2);
  dust(pos, radius * 2.5, '#d6cab8', 24);
  debris(pos.clone().setY(pos.y + 0.3), 18, '#625d68', 9);
  flashFrame(c.clone().lerp(new THREE.Color(1, 1, 1), 0.6), 0.55);
  shake(0.9);
  let emitT = 0;
  return addFx(g, life, (t, dt) => {
    const k = t < 0.12 ? t / 0.12 : 1 - Math.max(0, (t - 0.65) / 0.35);
    const st = stepT(t, 12, life);
    const w = (0.35 + 0.75 * k) * (1 + 0.06 * Math.sin(st * 90));
    g.scale.set(w, Math.min(1, t * 9), w);
    outer.material.uniforms.uAlpha.value = k; inner.material.uniforms.uAlpha.value = 0.85 * k; wisps.material.uniforms.uAlpha.value = 0.8 * k;
    emitT -= dt;
    if (emitT <= 0 && k > 0.2) {
      emitT = 0.04;
      const a = Math.random() * 6.28, r = radius * rnd(0.8, 2.2);
      particle({ pos: new THREE.Vector3(pos.x + Math.cos(a) * r, pos.y + rnd(0, 2), pos.z + Math.sin(a) * r), vel: new THREE.Vector3(0, rnd(8, 18), 0), kind: K.mote, color: hdr(c, 2), life: 0.9, size: 0.12, size1: 0.04 });
      particle({ pos: new THREE.Vector3(pos.x + Math.cos(a) * r * 0.6, pos.y + 0.2, pos.z + Math.sin(a) * r * 0.6), vel: new THREE.Vector3(0, rnd(5, 10), 0), kind: K.shard, additive: false, color: col('#4a4550'), life: 1.0, size: 0.12, size1: 0.1, grav: 2 });
    }
  });
}

// ---------------- garganta / sky crack ----------------
function tearShape(w, h, teeth, seed) {
  // lens-shaped opening with jagged teeth on both lips
  const pts = []; let x = seed;
  const r = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
  const N = teeth * 2;
  for (let i = 0; i <= N; i++) { const s = i / N; const env = Math.sin(s * Math.PI); pts.push(new THREE.Vector2((s - 0.5) * w, env * h * 0.5 * (i % 2 ? 0.55 + r() * 0.3 : 1.0))); }
  for (let i = N; i >= 0; i--) { const s = i / N; const env = Math.sin(s * Math.PI); pts.push(new THREE.Vector2((s - 0.5) * w, -env * h * 0.5 * (i % 2 ? 0.55 + r() * 0.3 : 1.0))); }
  return new THREE.Shape(pts);
}
export function garganta(pos, o = {}) {
  const w = o.width ?? 14, h = o.height ?? 6, life = o.life ?? 8, c = col(o.color ?? '#8a6aff');
  const g = new THREE.Group(); g.position.copy(pos);
  const seed = 1 + Math.floor(Math.random() * 1e6);
  const shape = tearShape(w, h, 9, seed);
  const voidM = mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: '#020104', fog: false, side: THREE.DoubleSide }));
  const rimM = mesh(new THREE.ShapeGeometry(tearShape(w * 1.06, h * 1.25, 9, seed)), new THREE.MeshBasicMaterial({ color: hdr(c, 2.4), fog: false, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  rimM.position.z = -0.05; voidM.renderOrder = 6; rimM.renderOrder = 5;
  // radiating sky cracks
  const cracks = new THREE.Group();
  const cm = new THREE.MeshBasicMaterial({ color: hdr('#e8f0ff', 2), fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1; const len = rnd(2, 6) * (w / 14);
    const seg = new THREE.Group(); let px = side * w * rnd(0.2, 0.5), py = rnd(-h, h) * 0.4, ang = rnd(-1, 1) + (side > 0 ? 0 : Math.PI);
    for (let k = 0; k < 4; k++) {
      const l = len / 4; const m = mesh(new THREE.PlaneGeometry(l, 0.06 * (w / 14) * (1.2 - k * 0.25)), cm); m.userData.ownMat = false;
      m.position.set(px + Math.cos(ang) * l / 2, py + Math.sin(ang) * l / 2, -0.02); m.rotation.z = ang; seg.add(m);
      px += Math.cos(ang) * l; py += Math.sin(ang) * l; ang += rnd(-0.6, 0.6);
    }
    cracks.add(seg);
  }
  cracks.children.forEach((s, i) => (s.userData.delay = i * 0.03));
  g.add(cracks, rimM, voidM);
  // inner swirl of dark particles
  let emit = 0;
  const e = addFx(g, life, (t, dt, e) => {
    const age = e.age;
    const open = e.closing ? Math.max(0, 1 - (age - e.closeAt) * 2.5) : Math.min(1, stepT(age, 12) * 1.6);
    if (e.closing && open <= 0) { e.dead = true; return; }
    if (!e.closing && age > life - 0.5) { e.closing = true; e.closeAt = age; }
    voidM.scale.set(1, Math.max(0.001, open), 1); rimM.scale.set(1, Math.max(0.001, open), 1);
    rimM.material.opacity = 0.6 + 0.4 * Math.sin(Math.floor(age * 12) * 2.1) * 0.5;
    cracks.children.forEach((s) => { s.visible = age > s.userData.delay; s.scale.setScalar(Math.min(1, (age - s.userData.delay) * 6)); });
    cm.opacity = Math.max(0, (1 - age * 0.35)) * (0.7 + 0.3 * (Math.floor(age * 12) % 2));
    // yaw-billboard toward the camera
    const cp = R.camera.position; g.rotation.y = Math.atan2(cp.x - g.position.x, cp.z - g.position.z);
    emit -= dt;
    if (emit <= 0 && open > 0.3) {
      emit = 0.05;
      const p = g.position.clone().add(new THREE.Vector3(rnd(-0.4, 0.4) * w, rnd(-0.2, 0.2) * h * open, 0).applyAxisAngle(UP, g.rotation.y));
      particle({ pos: p, vel: new THREE.Vector3(rnd(-1, 1), rnd(-2, -0.5), rnd(-1, 1)), kind: K.smoke, additive: false, color: col('#0a0810'), life: 1.2, size: 0.6, size1: 1.4, drag: 1 });
    }
  }, { onEnd: () => cm.dispose() });
  e.close = () => { if (!e.closing) { e.closing = true; e.closeAt = e.age; } };
  shake(0.5); flashFrame('#000000', 0.25);
  return e;
}
export const skyCrack = garganta;

// ---------------- hollow death: black smoke into reishi ----------------
export function hollowDeath(target, o = {}) {
  const pos = target.isVector3 ? target.clone() : (target.pos ? target.pos.clone() : new THREE.Vector3());
  const height = o.height ?? (target.height || 2), radius = o.radius ?? (target.radius || 0.6) * 1.2;
  const motes = col(o.color ?? '#bfe6ff');
  const life = o.life ?? 1.8;
  let emit = 0;
  spray(pos.clone().setY(pos.y + height * 0.5), { n: 10, kind: K.shard, additive: false, color: col('#0a0910'), speed: [2, 6], up: 0.6, grav: 8, life: 0.8, size: 0.16 });
  particle({ pos: pos.clone().setY(pos.y + height * 0.5), kind: K.disc, color: hdr(motes, 2), life: 0.12, size: radius * 1.5, size1: radius * 3 });
  return addFx(null, life, (t, dt) => {
    emit -= dt;
    while (emit <= 0) {
      emit += quality() === 'low' ? 0.05 : 0.022;
      const a = Math.random() * 6.28, r = radius * Math.sqrt(Math.random());
      const yy = rnd(0, height) * (1 - t * 0.6);
      const p = new THREE.Vector3(pos.x + Math.cos(a) * r, pos.y + yy, pos.z + Math.sin(a) * r);
      if (t < 0.65) particle({ pos: p, vel: new THREE.Vector3(rnd(-0.5, 0.5), rnd(1.5, 3.5), rnd(-0.5, 0.5)), kind: K.smoke, additive: false, color: col(Math.random() < 0.5 ? '#0b0a10' : '#211c2a'), life: 0.9, size: 0.26 * radius / 0.7, size1: 0.55, drag: 1.5 });
      if (t > 0.15) particle({ pos: p.clone().add(new THREE.Vector3(0, 0.3, 0)), vel: new THREE.Vector3(Math.cos(a + 1.6) * 1.2, rnd(2.5, 5), Math.sin(a + 1.6) * 1.2), kind: K.mote, color: hdr(motes, 2.2), life: 1.4, size: 0.09, size1: 0.02, drag: 0.6 });
    }
  });
}
