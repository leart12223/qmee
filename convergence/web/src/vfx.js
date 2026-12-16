// VFX public API. Anime-style, frame-stepped (12/24 fps), limited palette, HDR cores for bloom.
// New code: use the VFX namespace, e.g. VFX.slash(pos, dir, color), VFX.cero(from, to, color), VFX.aura(actor, color, level).
// The older named exports below (ring, burst, beam, pillar, ...) keep working and now use the new look.
import * as THREE from 'three';
import { R, FX, shake, impactFrame, chroma, flashFrame, radialBlur } from './render.js';
import { addFx, updateFx, clearFx, killFx, particle, spray, K, rnd, col, hdr, shellMat, distortMat, mesh, stepT, quality, clock as _clock, U } from './fx/core.js';
import { hitSpark, shockwave, dust, debris, groundCrack, afterimage, flashStep, releasePillar, garganta, skyCrack, hollowDeath } from './fx/impact.js';
import { slash, Trail, crescentMesh, getsuga, beam, cero, arrow, volley, heilig, fireball, explosion, lightning, bind, aura } from './fx/energy.js';

export { addFx, updateFx, clearFx, Trail, hitSpark, afterimage, aura, beam, crescentMesh };

// ---- shockwave ring on the ground or facing the camera (legacy signature) ----
export function ring(pos, color = '#ffffff', radius = 3, life = 0.35, flat = true, thick = 0.15) {
  const c = col(color);
  // black rings (hollow/garganta) read as ink: use an alpha ring of particles instead of additive
  if (c.r + c.g + c.b < 0.15) {
    particle({ pos, kind: K.ring, additive: false, color: col('#0b0a10'), life, size: radius * 0.1, size1: radius });
    return addFx(null, life);
  }
  return shockwave(pos, radius, c, flat, life, Math.max(0.08, thick));
}

// ---- pillar of light/ice/fire (legacy) ----
export function pillar(pos, color, radius = 1.5, height = 12, life = 0.8) {
  const g = new THREE.Group(); g.position.copy(pos);
  const c = col(color);
  const outer = mesh(new THREE.CylinderGeometry(radius, radius * 1.1, height, 20, 1, true), shellMat({ color: c, intensity: 2.0, core: '#ffffff', scroll: [0.2, -3], scale: [3, 3], vfade: [0.02, 0.4] }));
  const core = mesh(new THREE.CylinderGeometry(radius * 0.4, radius * 0.45, height, 12, 1, true), shellMat({ color: '#ffffff', intensity: 3, scroll: [0, -4], vfade: [0.02, 0.3] }));
  outer.position.y = core.position.y = height / 2; g.add(outer, core);
  particle({ pos: pos.clone().setY(pos.y + 0.1), kind: K.ring, color: hdr(c, 1.6), life: 0.35, size: radius, size1: radius * 3 });
  spray(pos.clone().setY(pos.y + 0.3), { n: 8, kind: K.shard, additive: false, color: col('#55505c'), speed: [3, 7], up: 1.2, grav: 20, life: 0.8, size: 0.12 });
  return addFx(g, life, (t) => {
    const k = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
    g.scale.set(0.3 + k * 0.9, 0.2 + Math.min(1, t * 6), 0.3 + k * 0.9);
    outer.material.uniforms.uAlpha.value = k; core.material.uniforms.uAlpha.value = k;
    outer.material.uniforms.uErode.value = Math.max(0, (t - 0.6) / 0.4) * 0.8;
  });
}

// ---- dome (barriers, domains) ----
export function dome(pos, color, radius, life, opacity = 0.25) {
  const c = col(color);
  const m = mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), shellMat({ color: c, intensity: 1.4, core: c, coreIntensity: 0.25, opacity: Math.min(1, opacity * 2.4), scroll: [0.05, -0.3], scale: [6, 3], fresPow: 2.2 }));
  m.position.copy(pos);
  const edge = mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ color: hdr(c, 2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  edge.rotation.x = -Math.PI / 2; m.add(edge);
  return addFx(m, life, (t, dt, e) => {
    const grow = Math.min(1, e.age * 4); m.scale.setScalar(radius * (1 - Math.pow(1 - grow, 3)));
    const k = (t > 0.9 ? (1 - t) * 10 : 1) * (0.9 + 0.1 * Math.sin(Math.floor(_clock * 12) * 2.3));
    m.material.uniforms.uAlpha.value = Math.min(1, opacity * 2.4) * k; edge.material.opacity = k;
  });
}

// ---- generic projectile visual by vfx shape (abilities.js) ----
export function projectileMesh(shape, color, color2, size = 1) {
  const g = new THREE.Group();
  const c = col(color), c2 = col(color2 || '#ffffff');
  if (shape === 'crescent' || shape === 'wave' || shape === 'slash') { g.add(crescentMesh(c, c2, size)); return g; }
  if (shape === 'arrows' || shape === 'bolt') {
    const shaft = mesh(new THREE.CylinderGeometry(0.035 * size, 0.02 * size, 1.5 * size, 6, 1, true), shellMat({ color: c, intensity: 2.6, core: '#ffffff', coreIntensity: 3.5 }));
    shaft.rotation.x = Math.PI / 2; g.add(shaft);
    const head = mesh(new THREE.ConeGeometry(0.1 * size, 0.36 * size, 4, 1, true), shellMat({ color: c2, intensity: 2.6, core: '#ffffff', coreIntensity: 3.5 })); head.rotation.x = Math.PI / 2; head.position.z = 0.85 * size; g.add(head);
    return g;
  }
  if (shape === 'chains') {
    const m = new THREE.MeshBasicMaterial({ color: hdr(c, 1.5) });
    for (let i = 0; i < 5; i++) { const l = mesh(new THREE.TorusGeometry(0.12 * size, 0.03 * size, 4, 8), m); l.userData.ownMat = i === 0; l.position.z = -i * 0.18 * size; l.rotation.y = i % 2 ? Math.PI / 2 : 0; g.add(l); }
    return g;
  }
  const ink = mesh(new THREE.SphereGeometry(0.46 * size, 14, 10), shellMat({ color: '#0b0a10', core: '#0b0a10', additive: false, opacity: 0.6, erode: 0.38, side: THREE.BackSide, scroll: [0.3, -2] }));
  const orb = mesh(new THREE.SphereGeometry(0.36 * size, 16, 10), shellMat({ color: c, intensity: 2.2, core: c2, coreIntensity: 3, scroll: [0.4, -2.2], scale: [3, 2] }));
  g.add(ink, orb);
  return g;
}

// ---- crater: ground crack decal (legacy) ----
export function crater(pos, radius = 2, life = 20) {
  return groundCrack(pos.clone().setY(pos.y), radius * 1.3, '#ffb070', Math.min(life, 12));
}

// ---- burst of debris/particles (legacy) ----
export function burst(pos, color, n = 14, speed = 6, life = 0.6, size = 0.12) {
  const c = col(color);
  const dark = c.r + c.g + c.b < 0.45;
  if (dark) spray(pos, { n, kind: K.smoke, additive: false, color: c, speed: [speed * 0.3, speed * 0.8], up: 0.4, drag: 3, life: life * 1.4, size: size * 3, size1: size * 6 });
  else {
    spray(pos, { n, kind: K.spark, color: hdr(c, 2.2), speed: [speed * 0.5, speed * 1.3], drag: 3, grav: 8, life, size: size * 0.7, size1: size * 0.1 });
    spray(pos, { n: Math.ceil(n / 3), kind: K.mote, color: hdr(c, 1.8), speed: [speed * 0.2, speed * 0.6], up: 0.5, drag: 2, life: life * 1.4, size: size * 0.9 });
  }
  return addFx(null, life);
}

// ---- drifting mist (legacy): soft alpha smoke patches ----
export function mist(pos, color, radius = 4, life = 2) {
  const c = col(color);
  for (let i = 0; i < 22; i++) {
    const p = pos.clone().add(new THREE.Vector3(rnd(-1, 1) * radius, rnd(0, 1.6), rnd(-1, 1) * radius));
    particle({ pos: p, vel: new THREE.Vector3(rnd(-0.4, 0.4), rnd(0.1, 0.5), rnd(-0.4, 0.4)), kind: K.smoke, additive: false, color: c, life: life * rnd(0.7, 1), size: rnd(0.8, 1.4), size1: rnd(1.4, 2.2), delay: rnd(0, 0.3) });
  }
  return addFx(null, life);
}

// ---- chain bind (legacy) ----
export function chains(target, color, life) { return bind(target, color, life); }

// ---- the namespace ----
export const VFX = {
  // melee & weapons
  slash, Trail, hitSpark, afterimage,
  // projectiles & beams
  getsuga, crescent: getsuga, crescentMesh, cero, beam, arrow, volley, heilig, fireball, explosion, lightning, projectileMesh,
  // statuses & auras
  aura, bind, chains, dome, pillar, releasePillar, bankai: releasePillar,
  // ground & air
  shockwave, ring, dust, debris, groundCrack, crack: groundCrack, crater, burst, mist,
  // movement
  flashStep, shunpo: flashStep,
  // world events
  garganta, skyCrack, hollowDeath, death: hollowDeath,
  // screen
  impactFrame, shake, chroma, flash: flashFrame, radialBlur,
  // low level
  particle, spray, K, addFx, clearFx, updateFx, killFx,
};
if (typeof window !== 'undefined') window.__VFX = VFX;
