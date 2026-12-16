// VFX / shading gallery: ?fxtest=1 (in-game, see report snippet) or the standalone build (fx/gallery_main.js).
//   ?fx=<name>   show one effect on loop      ?fixed=1  advance a fixed 1/60 s per frame (for slow GPUs / capture)
//   window.__fxGallery.show(name, t)  -> reset, trigger, simulate to t seconds, render (for screenshots)
import * as THREE from 'three';
import { R, FX, renderFrame, fxUpdate, toonMat, addOutlines, setDOF, setQuality, getQuality } from '../render.js';
import { VFX, updateFx, clearFx } from '../vfx.js';
import * as Char from '../character.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let stage = null, actors = [], current = null, loopT = 0, simTime = 0, paused = false;

function dummy(color) {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.0, 6, 14), toonMat(color, { unique: true }));
  body.position.y = 0.85; body.castShadow = true; root.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), toonMat('#f2cdb0', { unique: true })); head.position.y = 1.62; head.castShadow = true; root.add(head);
  addOutlines(root, 0.016);
  return { root };
}
function makeActor(race, x, z, yaw = 0) {
  let ch;
  try { ch = Char.buildCharacter(Char.defaultCustom(race)); } catch (e) { console.warn('[fx] character build failed, using dummy', e); ch = dummy('#2c2b3c'); }
  ch.root.position.set(x, 0, z); ch.root.rotation.y = yaw; stage.add(ch.root);
  return { pos: ch.root.position, height: 1.8, radius: 0.5, char: ch, yaw };
}

function buildStage() {
  stage = new THREE.Group(); R.scene.add(stage);
  R.scene.background = new THREE.Color('#2a2440');
  R.scene.fog = new THREE.Fog('#eaa58a', 40, 160);
  // dusk sky dome (depthWrite off -> god-ray mask)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vp; void main(){ vp = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vp; void main(){ float t = clamp(normalize(vp).y * 1.6 + 0.12, 0.0, 1.0); vec3 c = mix(vec3(1.0, 0.62, 0.42), vec3(0.24, 0.27, 0.62), t); gl_FragColor = vec4(c, 1.0); }',
  }));
  stage.add(sky);
  const sunPos = V(-120, 34, -300);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(16, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1c8').multiplyScalar(3), fog: false }));
  sun.position.copy(sunPos); sun.lookAt(0, 0, 0); stage.add(sun);
  FX.sunPos = sunPos; FX.realm = 'karakura';
  // backlit cloud slabs in front of the sun so rays have something to stream through
  for (let i = 0; i < 7; i++) {
    const cl = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? '#c2789a' : '#9a6a9a', fog: false }));
    cl.scale.set(30 + i * 6, 5 + (i % 3) * 2, 6); cl.position.set(-150 + i * 22, 30 + (i % 3) * 14, -280); stage.add(cl);
  }
  stage.add(new THREE.HemisphereLight('#ffd8bc', '#6c5aa8', 1.2), new THREE.AmbientLight('#ffffff', 0.15));
  const key = new THREE.DirectionalLight('#fff0e0', 1.8); key.position.set(-18, 26, 22); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, far: 120 }); key.shadow.bias = -0.0006;
  stage.add(key, key.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), toonMat('#b9aa96', { unique: true })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.userData.noOutline = true; stage.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 200), toonMat('#5e5a66', { unique: true })); road.rotation.x = -Math.PI / 2; road.position.set(-12, 0.01, 0); road.receiveShadow = true; road.userData.noOutline = true; stage.add(road);
  // props to show the toon ramp + outlines
  const props = new THREE.Group();
  const P = (geo, col, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, toonMat(col)); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; props.add(m); return m; };
  P(new THREE.BoxGeometry(4, 6, 4), '#e8dccb', -9, 3, -10, 0.3);
  P(new THREE.BoxGeometry(3, 3.2, 3), '#c84a3a', 8, 1.6, -9, -0.4);
  P(new THREE.CylinderGeometry(0.25, 0.25, 8, 10), '#4a4650', 5, 4, -4);
  P(new THREE.SphereGeometry(1.2, 24, 16), '#3a8ad8', 10, 1.2, -2);
  P(new THREE.TorusKnotGeometry(0.8, 0.28, 80, 12), '#f2c84a', -6, 1.6, -2);
  addOutlines(props, 0.02); stage.add(props);
  actors = [makeActor('soul_reaper', 0, 0, 0), makeActor('quincy', -2.4, 1.2, 0.5), makeActor('hollow', 2.4, 1.2, -0.5)];
  try { for (const a of actors) a.char.root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); } catch (e) { /* */ }
}

// camera presets
const CAMS = {
  front: [V(0, 1.6, 6.5), V(0, 1.1, 0)],
  wide: [V(0, 4, 14), V(0, 1.5, -2)],
  side: [V(9, 2.5, 3), V(0, 1.4, -2)],
  behind: [V(0.8, 2.4, 5.5), V(0, 1.4, -6)],
  sky: [V(0, 3, 16), V(0, 6, -8)],
  close: [V(0, 1.5, 3.4), V(0, 1.2, 0)],
};
const forward = V(0, 0, -1);
const chest = () => V(0, 1.2, 0);
// each effect: cam, trigger(), loop period, default capture time
const EFFECTS = {
  toon: { cam: 'front', fire: () => {}, period: 4, at: 0.5 },
  slash: { cam: 'front', fire: () => { VFX.slash(chest(), V(0.3, 0, 1), '#9fd8ff', { roll: -0.9 }); }, period: 0.9, at: 0.1 },
  slashDark: { cam: 'front', fire: () => { VFX.slash(chest(), V(0, 0, 1), '#ff1a3a', { roll: 0.9, dark: true, radius: 2.0 }); }, period: 0.9, at: 0.12 },
  trail: { cam: 'front', fire: () => trailDemo(), period: 1.0, at: 0.24 },
  getsuga: { cam: 'behind', fire: () => VFX.getsuga(V(0, 1.2, -1), forward, '#9fd8ff', { roll: 0.35, scale: 1.2 }), period: 1.3, at: 0.35 },
  getsugaDark: { cam: 'behind', fire: () => VFX.getsuga(V(0, 1.2, -1), forward, '#ff1a3a', { dark: true, roll: -0.4, scale: 1.4 }), period: 1.3, at: 0.35 },
  ceroCharge: { cam: 'side', fire: () => VFX.cero(V(2.4, 1.4, 0.5), V(-2, 1.0, -26), '#ff2a5a', { charge: 0.7 }), period: 2.0, at: 0.55 },
  cero: { cam: 'side', fire: () => VFX.cero(V(2.4, 1.4, 0.5), V(-2, 0.6, -26), '#ff2a5a', { charge: 0.7 }), period: 2.0, at: 1.0 },
  ceroGreen: { cam: 'behind', fire: () => VFX.cero(V(0.4, 1.4, -0.5), V(0, 0.5, -24), '#3aff8a', { charge: 0.4, radius: 0.9 }), period: 2.0, at: 0.75 },
  volley: { cam: 'behind', fire: () => VFX.volley(V(-2.4, 0, 1.2), forward, { n: 14 }), period: 1.6, at: 0.3 },
  volleyFire: { cam: 'behind', fire: () => VFX.volley(V(-2.4, 0, 1.2), forward, { n: 14 }), period: 1.6, at: 0.62 },
  heilig: { cam: 'wide', fire: () => VFX.heilig(V(0, 0, -6), { n: 40, radius: 6 }), period: 2.4, at: 0.85 },
  fireball: { cam: 'side', fire: () => VFX.fireball(V(0, 1.3, -0.6), V(0, 1.0, -9)), period: 1.4, at: 0.2 },
  explosion: { cam: 'side', fire: () => VFX.explosion(V(0, 0.8, -6), '#ff4a1a', 1.2), period: 1.4, at: 0.12 },
  lightning: { cam: 'side', fire: () => VFX.lightning(V(0, 1.4, -0.6), V(-1, 0.8, -12)), period: 0.8, at: 0.1 },
  bind: { cam: 'front', fire: () => VFX.bind(actors[0], '#ffd36a', 1.6), period: 1.8, at: 0.5 },
  flashStep: { cam: 'wide', fire: () => VFX.flashStep(V(-4, 0, 0), V(4, 0, -2), { char: actors[0].char }), period: 1.0, at: 0.08 },
  hitSpark: { cam: 'close', fire: () => { VFX.hitSpark(V(0.2, 1.3, 0.6), '#ffffff', 1.2, true); }, period: 0.6, at: 0.05 },
  hitSparkRed: { cam: 'close', fire: () => { VFX.hitSpark(V(0.2, 1.3, 0.6), '#ff3a4a', 1.0, false); }, period: 0.6, at: 0.05 },
  shockwave: { cam: 'wide', fire: () => { VFX.shockwave(V(0, 0.1, -2), 7, '#9fd8ff', true, 0.6); VFX.shockwave(V(0, 1.2, -2), 4, '#ffffff', false, 0.4); }, period: 1.2, at: 0.15 },
  crack: { cam: 'wide', fire: () => VFX.groundCrack(V(0, 0, -3), 4, '#ffb070'), period: 3, at: 0.2 },
  aura1: { cam: 'front', fire: () => VFX.aura(actors[0], '#7fd0ff', 1), period: 3, at: 0.6, keep: true },
  aura2: { cam: 'front', fire: () => VFX.aura(actors[0], '#7fd0ff', 2), period: 3, at: 0.6, keep: true },
  bankai: { cam: 'front', fire: () => VFX.aura(actors[0], '#ff3a4a', 3), period: 3, at: 0.6, keep: true },
  auraHollow: { cam: 'front', fire: () => { VFX.aura(actors[2], '#ff2a4a', 2); VFX.aura(actors[1], '#8fe3ff', 2); }, period: 3, at: 0.6, keep: true },
  pillar: { cam: 'sky', fire: () => VFX.releasePillar(V(0, 0, -3), '#7fd0ff'), period: 2.4, at: 0.35 },
  garganta: { cam: 'sky', fire: () => VFX.garganta(V(0, 12, -20), { width: 16, height: 7 }), period: 6, at: 1.2 },
  death: { cam: 'front', fire: () => VFX.hollowDeath(V(1.2, 0, 2), { height: 2.0, radius: 0.7 }), period: 2.0, at: 0.6 },
  impact: { cam: 'front', fire: () => { VFX.hitSpark(V(0.2, 1.3, 0.6), '#ffffff', 1.4, true); FX.impactT = 3; }, period: 1, at: 0.02 },
  speed: { cam: 'behind', fire: () => { FX.speedTarget = 1; FX.speed = 1; VFX.radialBlur(0.8); }, period: 1, at: 0.05, reset: () => { FX.speedTarget = 0; FX.speed = 0; } },
  cinematic: { cam: 'close', fire: () => { FX.letterbox = 1; FX._lb = 1; setDOF(true, 3.4, 1); FX._dof = 1; }, period: 3, at: 0.3, reset: () => { FX.letterbox = 0; FX._lb = 0; setDOF(false); FX._dof = 0; } },
  godrays: { cam: 'behind', fire: () => {}, period: 3, at: 0.3, cam2: [V(2, 1.4, 6), V(-30, 9, -80)] },
};

let trailObj = null;
function trailDemo() {
  if (!trailObj) trailObj = new VFX.Trail('#9fd8ff', 9);
  const t0 = simTime;
  const run = VFX.addFx(null, 0.6, (t, dt, e) => {
    const a = -2.2 + e.age * 14;
    const hilt = V(Math.sin(a) * 0.4, 1.3 + Math.cos(a) * 0.2, Math.cos(a) * 0.4);
    const tip = V(Math.sin(a) * 1.6, 1.2 + Math.cos(a) * 0.5, Math.cos(a) * 1.6);
    trailObj.push(hilt, tip); trailObj.update(e.age < 0.35);
  });
}

function setCam(c) {
  const [p, t] = c;
  R.camera.position.copy(p); R.camera.lookAt(t); R.camera.fov = 55; R.camera.updateProjectionMatrix();
}
function resetAll() {
  clearFx();
  if (trailObj) { trailObj.dispose(); trailObj = null; }
  for (const k in EFFECTS) EFFECTS[k].reset && EFFECTS[k].reset();
  FX.impactT = 0; FX.chroma = 0; FX.flash = 0; FX.radial = 0; FX._radial = 0;
}
function step(dt) {
  simTime += dt;
  updateFx(dt); fxUpdate(dt);
}
export function show(name, t) {
  const E = EFFECTS[name]; if (!E) return Object.keys(EFFECTS);
  paused = true; resetAll(); current = name;
  setCam(E.cam2 || CAMS[E.cam]);
  E.fire(); loopT = 0;
  const target = t ?? E.at;
  const dt = 1 / 60;
  for (let s = 0; s < target; s += dt) step(dt);
  renderFrame(simTime);
  return name;
}

export function runGallery() {
  const Q = new URLSearchParams(location.search);
  if (Q.get('q')) setQuality(Q.get('q'));
  const ui = document.getElementById('ui'); if (ui) ui.style.display = 'none';
  buildStage();
  const names = Object.keys(EFFECTS);
  const label = document.createElement('div');
  label.style.cssText = 'position:fixed;left:12px;bottom:10px;color:#fff;font:600 14px system-ui;text-shadow:0 1px 3px #000;z-index:9;pointer-events:none';
  document.body.appendChild(label);
  const fixed = !!Q.get('fixed');
  let idx = Math.max(0, names.indexOf(Q.get('fx') || 'toon'));
  const single = !!Q.get('fx');
  let cycle = 0;
  const begin = () => { resetAll(); current = names[idx]; const E = EFFECTS[current]; setCam(E.cam2 || CAMS[E.cam]); E.fire(); loopT = 0; cycle = 0; label.textContent = `${current}  (${idx + 1}/${names.length})  ←/→ switch · quality: ${getQuality()} [Q]`; };
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { idx = (idx + 1) % names.length; begin(); }
    if (e.key === 'ArrowLeft') { idx = (idx + names.length - 1) % names.length; begin(); }
    if (e.key === 'q' || e.key === 'Q') { const L = ['low', 'med', 'high']; setQuality(L[(L.indexOf(getQuality()) + 1) % 3]); begin(); }
  });
  window.__fxGallery = { show, names, EFFECTS, actors, setQuality };
  begin();
  let last = performance.now();
  const frame = (now) => {
    if (paused) { requestAnimationFrame(frame); return; }
    const dt = fixed ? 1 / 60 : Math.min(0.05, (now - last) / 1000); last = now;
    const E = EFFECTS[current];
    loopT += dt;
    if (loopT > E.period) {
      loopT = 0; cycle++;
      if (!single && cycle >= 2) { idx = (idx + 1) % names.length; begin(); }
      else if (!E.keep) { E.reset && E.reset(); E.fire(); }
    }
    step(dt);
    renderFrame(simTime);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
