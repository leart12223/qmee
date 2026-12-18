// Fully customisable SKINNED character (v2): kit body + generated garments on one skeleton,
// toon shading, painted anime face, spring-bone cloth/hair, and skeletal animation through
// THREE.AnimationMixer (see anim.js). The v1 API is kept: buildCharacter, applyPose(char, POSES.x),
// lerpPose, sampleTrack, setFace, setRim, recolor, buildWeapon — legacy pose calls are mapped
// onto authored clips (attack tracks are baked into clips and scrubbed to the game frame).
// New: playClip(char, name, {fade, loop, speed, restart}), updateCharacter(char, dt), clipNames.
import * as THREE from 'three';
import { Rig } from './rig.js';
import { hasKit } from './rig_glb.js';
import { Animator, POSES as APOSES, lerpPose as aLerp, trackClip, sampleTrackPose, getClip, hasClip, gripSocket, REST, san, BONE_NAMES } from './anim.js';
import { charMat, lineColorFor } from './rig_toon.js';
import { faceDecalGeometry, faceTexture, setExpression } from './rig_face.js';
import { buildOutfit } from './rig_garments.js';
import { buildWeaponMesh, buildMask as maskMesh, buildAccessory as accMesh } from './rig_parts.js';
import { Springs } from './rig_spring.js';
import { VRMRig, vrmIsReady, vrmIdFor, vrmReady, vrmHas, vrmWhen, VRM_MODELS } from './rig_vrm.js';
import { buildFanCharacter, fanHas, fanPending, fanWhen } from './rig_fan.js';

// VRM characters load asynchronously once at startup; await this before building characters
// (until it resolves buildCharacter falls back to the procedural kit body).
export const charactersReady = vrmReady;
export { VRM_MODELS, vrmIdFor };

export const DEFAULT_COLORS = {
  soul_reaper: { skin: '#f2cdb0', hair: '#1c1a22', eye: '#5a3a22', cloth_primary: '#2c2b3c', cloth_secondary: '#f4f0e6', cloth_accent: '#f4f0e6', glow: '#7fd0ff', mask_bone: '#f1ecdf', metal: '#c9ccd6' },
  quincy: { skin: '#f0d2bc', hair: '#22252e', eye: '#2a4a7a', cloth_primary: '#e4e8f2', cloth_secondary: '#d4dbea', cloth_accent: '#2a6fd8', glow: '#8fe3ff', mask_bone: '#f1ecdf', metal: '#c9ccd6' },
  hollow: { skin: '#e8d0bc', hair: '#5fb6ff', eye: '#18d0c0', cloth_primary: '#f1efe8', cloth_secondary: '#151318', cloth_accent: '#151318', glow: '#ff2a4a', mask_bone: '#f1ecdf', metal: '#c9ccd6' },
};

export const OPTIONS = {
  hair: [
    ['hair_spiky', 'Spiky', 'Wild orange-hero spikes'], ['hair_short', 'Short', 'Neat short cut'], ['hair_wild_spikes', 'Wild Spikes', 'Swept-back predator spikes'],
    ['hair_bob_strand', 'Bob + Strand', 'Chin bob with a strand between the eyes'], ['hair_slicked_back', 'Slicked Back', 'Slicked back with one loose strand'],
    ['hair_long_straight', 'Long Straight', 'Waist-length straight'], ['hair_ponytail', 'High Ponytail', 'Tied high, swings when you move'],
    ['hair_long_flowing', 'Long Flowing', 'Captain-length flowing hair'], ['hair_bun', 'Bun', 'Tied in a bun with pins'],
    ['hair_twin_tails', 'Twin Tails', 'Two long tails'], ['hair_undercut', 'Undercut', 'Shaved sides, long top swept forward'],
    ['hair_messy_mid', 'Messy Mid', 'Shoulder-length, unkempt'], ['hair_hime', 'Hime Cut', 'Straight fringe, side locks, long back'],
    ['hair_mohawk', 'Crest', 'A tall crest of hair'], ['hair_long_spikes', 'Long Spikes', 'A mane of long spikes down the back'],
    ['hair_side_part', 'Side Part', 'Long fringe covering one eye'], ['hair_bald', 'Shaved', 'No hair'],
  ],
  eyes: [['round', 'Round'], ['sharp', 'Sharp'], ['narrow', 'Narrow'], ['droopy', 'Gentle'], ['fierce', 'Fierce'], ['wide', 'Wide']],
  brows: [['normal', 'Normal'], ['thin', 'Thin'], ['thick', 'Thick'], ['angled', 'Stern'], ['raised', 'Raised'], ['none', 'None']],
  mouth: [['neutral', 'Neutral'], ['smirk', 'Smirk'], ['grin', 'Grin'], ['frown', 'Frown'], ['fang', 'Fang']],
  marks: [['none', 'None'], ['scar_eye', 'Eye Scar'], ['scar_cheek', 'Cheek Scar'], ['scar_x', 'Cross Scar'], ['tattoo_brow', 'Brow Tattoos'], ['tattoo_cheek', 'Cheek Stripes'],
    ['tear_lines', 'Tear Lines'], ['face_paint', 'War Paint'], ['bandage', 'Bandage'], ['freckles', 'Freckles'], ['mole', 'Beauty Mark']],
  outfit: [
    ['outfit_shihakusho', 'Shihakushō', 'Black kosode and hakama of the Gotei 13', ['soul_reaper']],
    ['outfit_captain_haori', 'Captain Haori', 'White haori over the shihakushō', ['soul_reaper']],
    ['outfit_tensa_coat', 'Bankai Coat', 'Long black flared coat with red lining', ['soul_reaper']],
    ['outfit_quincy_uniform', 'Quincy Uniform', 'White high-collar coat with blue crosses', ['quincy']],
    ['outfit_quincy_sternritter', 'Sternritter Cloak', 'Wandenreich white cloak', ['quincy']],
    ['outfit_arrancar', 'Arrancar Uniform', 'White jacket and hakama with black sash', ['hollow']],
    ['outfit_arrancar_open', 'Arrancar (Open)', 'Open jacket showing the hollow hole', ['hollow']],
    ['outfit_casual', 'Karakura Uniform', 'High-school uniform (Gigai)', ['soul_reaper', 'quincy', 'hollow']],
  ],
  mask: [
    ['none', 'None', ''], ['mask_jaw_fragment', 'Jaw Fragment', 'Remnant of the mask along the jaw'],
    ['mask_horn_fragment', 'Horned Fragment', 'A horn-crowned remnant on the head'], ['mask_full_hollow', 'Full Hollow Mask', 'A complete bone mask'],
    ['mask_visored', 'Visored Mask', 'Striped hollow mask (hybrid)'], ['mask_helmet', 'Bone Helmet', 'A helmet remnant over the brow'],
  ],
  weapon: [
    ['wpn_katana', 'Katana', 'Balanced, fast cancels', ['soul_reaper', 'hollow']],
    ['wpn_zangetsu_cleaver', 'Cleaver', 'Huge guardless blade, wide arcs', ['soul_reaper']],
    ['wpn_tensa_daito', 'Black Daitō', 'Slim black blade with a manji guard', ['soul_reaper']],
    ['wpn_sode_white', 'White Katana', 'Pure white blade with a ribbon', ['soul_reaper']],
    ['wpn_nodachi', 'Nodachi', 'Very long blade, slow but huge reach', ['soul_reaper', 'hollow']],
    ['wpn_dual_blades', 'Dual Blades', 'Two short blades, highest hit rate', ['soul_reaper', 'hollow']],
    ['wpn_spear', 'Spear', 'Long reach and sweeps', ['soul_reaper', 'hollow']],
    ['wpn_quincy_bow', 'Spirit Bow', 'Reishi bow (Heilig Bogen)', ['quincy']],
    ['wpn_seele_schneider', 'Seele Schneider', 'Reishi saw-blade sword', ['quincy']],
    ['wpn_arrancar_claws', 'Claws', 'Bone claws for a predator style', ['hollow']],
    ['wpn_gauntlets', 'Gauntlets', 'Fists and greaves', ['soul_reaper', 'quincy', 'hollow']],
  ],
  accessory: [['acc_glasses', 'Glasses'], ['acc_scarf', 'Silk Scarf'], ['acc_badge', 'Lieutenant Badge'], ['acc_pendant', 'Quincy Cross'], ['acc_hole', 'Hollow Hole'],
    ['acc_headband', 'Headband'], ['acc_eyepatch', 'Eyepatch'], ['acc_wraps', 'Arm Wraps'], ['acc_earrings', 'Earrings'], ['acc_shoulder', 'Shoulder Guard'],
    ['acc_hairpins', 'Hairpins'], ['acc_choker', 'Choker'], ['acc_gloves', 'Fingerless Gloves'], ['acc_cape', 'Short Cape']],
};

export function defaultCustom(race = 'soul_reaper') {
  return {
    race, name: race === 'quincy' ? 'Kurosaki Sora' : race === 'hollow' ? 'Vega Ruina' : 'Amagai Ren',
    body: 'm', height: 1, build: 0.5,
    colors: { ...DEFAULT_COLORS[race] },
    hair: race === 'hollow' ? 'hair_wild_spikes' : race === 'quincy' ? 'hair_short' : 'hair_spiky',
    outfit: race === 'quincy' ? 'outfit_quincy_uniform' : race === 'hollow' ? 'outfit_arrancar_open' : 'outfit_shihakusho',
    mask: race === 'hollow' ? 'mask_jaw_fragment' : 'none',
    weapon: race === 'quincy' ? 'wpn_quincy_bow' : 'wpn_katana',
    accessories: race === 'quincy' ? ['acc_pendant'] : race === 'hollow' ? ['acc_hole'] : [],
    face: { eyes: race === 'hollow' ? 'sharp' : 'round', eyeSize: 1, brows: 'normal', mouth: race === 'hollow' ? 'smirk' : 'neutral', marks: 'none' },
    shape: { head: 1, shoulders: 1, legs: 1, hair: 1 },
    power: null, // filled by the spirit quiz / power workshop
  };
}

export const POSES = APOSES;
export const lerpPose = aLerp;
export const clipNames = ['idle', 'stance', 'walk', 'run', 'sprint', 'dash', 'jump', 'air', 'fall', 'land', 'hover', 'guard', 'hit', 'hit2', 'knockdown', 'down', 'getup',
  'light1', 'light2', 'light3', 'light4', 'heavy', 'aerial', 'charge', 'cast', 'cast_kido', 'cast_cero', 'bow_draw', 'bow_shot', 'release', 'victory', 'talk', 'taunt', 'draw'];

// hair options -> kit glb (styles without a glb fall back to the closest one)
const HAIR_KIT = { hair_short: 'hair_short_neat', hair_bun: 'hair_ponytail', hair_twin_tails: 'hair_long_straight', hair_undercut: 'hair_slicked_back', hair_messy_mid: 'hair_wild_spikes',
  hair_hime: 'hair_long_straight', hair_mohawk: 'hair_spiky', hair_long_spikes: 'hair_wild_spikes', hair_side_part: 'hair_bob_strand' };
const LONG_HAIR = { hair_long_straight: 'long', hair_long_flowing: 'long', hair_hime: 'long', hair_twin_tails: 'long', hair_ponytail: 'tail', hair_bun: 'none', hair_long_spikes: 'long' };

// fixed palette for materials that aren't colour channels
const FIXED = { juban: '#ebe8e1', tabi: '#efeee9', obi: null, shirt: '#f1f1ee', trousers: '#4e515c', shoes: '#1c1a20', tie: '#a01c22', sandal: '#2a2228', lining: '#a3121b',
  edge: '#f4f6fb', gold: '#c9a24a', white: '#f2f2f4', black: '#16151c', metal_dark: '#3a3c46', wood: '#5a3420', sheath: '#1d1b24', void: '#050308', wrap: '#efe9dc',
  maskstripe: '#c0182a', blackblade: '#1a1920', blackedge: '#6a6a82' };

function materialFactory(c) {
  const mats = {};
  const make = (k) => {
    const ds = k.endsWith('_ds'); const base = ds ? k.slice(0, -3) : k;
    const col = c.colors;
    let hex = col[base] || FIXED[base], kind = 'cloth', o = {};
    if (base === 'skin') kind = 'skin';
    else if (base === 'hair') kind = 'hair';
    else if (base === 'bone' || base === 'mask_bone') { hex = col.mask_bone; kind = 'cloth'; o.rimBoost = 0.7; }
    else if (base === 'glow' || base === 'glowflat') { hex = col.glow; kind = 'glow'; o.emissive = col.glow; o.emissiveIntensity = base === 'glow' ? 1.4 : 0.6; }
    else if (base === 'accentflat' || base === 'accent') { hex = col.cloth_accent; o.lit = 0.6; }
    else if (base === 'obi') hex = c.race === 'soul_reaper' ? col.cloth_secondary : col.cloth_secondary;
    else if (base === 'boots') hex = c.race === 'quincy' ? col.cloth_secondary : '#2a2830';
    else if (base === 'quincy_belt') hex = col.cloth_accent;
    else if (base === 'scarf') hex = '#e6ecf2';
    else if (/metal|edge|gold|blade/.test(base)) kind = 'metal';
    else if (base === 'void') { kind = 'glow'; }
    if (!hex) hex = '#ff00ff';
    const m = charMat(hex, { kind, side: ds ? THREE.DoubleSide : THREE.FrontSide, ...o });
    return m;
  };
  const ch = (k) => (mats[k] ||= make(k));
  return { mats, ch };
}

// ---------------------------------------------------------------- build
export function buildCharacter(custom, opts = {}) {
  const c = { ...defaultCustom(custom.race || 'soul_reaper'), ...custom };
  c.colors = { ...DEFAULT_COLORS[c.race || 'soul_reaper'], ...(custom.colors || {}) };
  c.face = { ...defaultCustom(c.race).face, ...(custom.face || {}) };
  // private fan models (custom.fan, only present in --fan builds); otherwise the normal character
  if (c.fan && !opts.kit && !opts.nofan) {
    if (fanHas(c.fan)) { try { return buildFanCharacter(c, c.fan, opts, materialFactory); } catch (e) { console.warn('fan character failed, using the normal body', e); } }
    else if (fanPending(c.fan) && typeof window !== 'undefined') {
      const ch = buildCharacter(custom, { ...opts, nofan: true });
      fanWhen(c.fan).then((ok) => { if (ok) upgradeInPlace(ch, () => buildFanCharacter(ch.custom, c.fan, {}, materialFactory)); });
      return ch;
    }
  }
  const vid = opts.kit ? null : vrmIdFor(c);
  if (vid && vrmHas(vid)) {
    try { return buildVRMCharacter(c, vid, opts); } catch (e) { console.warn('VRM character failed, using the kit body', e); }
  } else if (vid && !vrmIsReady() && typeof window !== 'undefined') {
    // built before its VRM finished loading: kit body now, swapped in place for the VRM once ready
    const ch = buildCharacter(custom, { ...opts, kit: true });
    vrmWhen(vid).then((ok) => { if (ok) upgradeInPlace(ch); });
    return ch;
  }
  const fem = c.body === 'f';
  const rig = new Rig(c);
  const { mats, ch } = materialFactory(c);
  // outfit (registers garments, chain bones) -> region plan for the body
  let regionPlan;
  try { regionPlan = buildOutfit(c.outfit, rig, c); } catch (e) { console.warn('outfit', e); regionPlan = () => 'skin'; }
  const bodyId = fem ? 'base_body_f' : 'base_body_m';
  rig.addKit(bodyId, (name) => (name === 'body_head' || name === 'body_hands' || name === 'body_neck' ? 'skin' : (x, y, z, n) => regionPlan(x, y, z, n)));
  // face decal (painted anime face)
  const headKit = rig.kitBaked(bodyId).find((m) => m.name === 'body_head');
  const faceTex = faceTexture({ face: c.face, fem, eye: c.colors.eye, hair: c.colors.hair, glow: c.colors.glow, accent: c.colors.cloth_accent }).clone();
  faceTex.needsUpdate = true; setExpression(faceTex, 'neutral');
  mats.face = charMat('#ffffff', { kind: 'face', map: faceTex, transparent: true, depthWrite: false, polygonOffset: true, lit: 0.6 });
  mats.face.userData.noOutline = true;
  // the decal is cut from the unshaped kit head, then baked like any kit mesh
  {
    const srcHead = faceDecalGeometry(rawHead(bodyId));
    rig.pieces.push({ geo: rig.bakeKitGeometry(srcHead, loadKitAsset(bodyId).jointNames), name: 'face', mat: 'face', opts: { noOutline: true } });
  }
  // hair
  if (c.hair !== 'hair_bald') {
    const hid = hasKit(c.hair) ? c.hair : HAIR_KIT[c.hair] || 'hair_spiky';
    const hv = rig.shape.hair, hc = new THREE.Vector3(0, 1.665, -0.01);
    const mode = LONG_HAIR[c.hair] || LONG_HAIR[hid];
    const headY = rig.J('head').y;
    if (mode === 'long' || mode === 'tail') {
      const top = mode === 'tail' ? [0, headY + 0.17, -0.12] : [0, headY + 0.02, -0.1];
      const pts = mode === 'tail' ? [top, [0, headY + 0.05, -0.2], [0, headY - 0.1, -0.2], [0, headY - 0.25, -0.18]] : [top, [0, headY - 0.13, -0.13], [0, headY - 0.3, -0.14], [0, headY - 0.5, -0.15]];
      rig.addBone('hair_0', 'head', pts[0], pts[1]); rig.addBone('hair_1', 'hair_0', pts[1], pts[2]); rig.addBone('hair_2', 'hair_1', pts[2], pts[3]);
      rig.springs.push({ bones: ['hair_0', 'hair_1', 'hair_2'], stiff: 0.09, damp: 0.84, grav: 0.35, kind: 'hair', collide: true });
    }
    rig.addKit(hid, (n, m) => (n.startsWith('hair') ? 'hair' : 'hair'), {
      pre: hv !== 1 ? (p) => p.sub(hc).multiplyScalar(hv).add(hc) : null,
      reweight: mode === 'long' || mode === 'tail' ? (g, bi) => reweightHair(g, bi, rig, mode) : null,
    });
    // simple tufts for kit-less styles (twin tails / bun / mohawk read better with an extra shape)
    if (c.hair === 'hair_bun') rig.attach(Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), ch('hair')), { position: new THREE.Vector3(0, 0.19 * rig.shape.S.head[0], -0.1) }), 'head');
  }
  rig.build((k) => ch(k));
  const root = rig.group;
  // joints = bones by their kit names + weapon sockets
  const joints = {};
  for (const [n, b] of Object.entries(rig.bones)) joints[n] = b;
  for (const s of ['R', 'L']) {
    const sock = new THREE.Group(); sock.name = s === 'R' ? 'weapon' : 'offhand';
    const gs = gripSocket(s); sock.position.copy(gs.pos); sock.quaternion.copy(gs.rot);
    rig.bones['hand.' + s].add(sock); joints[s === 'R' ? 'weapon' : 'offhand'] = sock;
  }
  Object.defineProperty(joints, '_ch', { value: ch, enumerable: false, configurable: true });
  Object.defineProperty(joints, '_race', { value: c.race, enumerable: false, writable: true });
  Object.defineProperty(joints, '_release', { value: 0, enumerable: false, writable: true });
  Object.defineProperty(joints, '_power', { value: c.power, enumerable: false, writable: true });
  const hs = rig.shape.S.head[0];
  maskMesh(c.mask, joints.head, hs, ch, c.colors.cloth_accent);
  for (const a of c.accessories || []) accMesh(a, joints, hs, ch, rig);
  const weapon = buildWeapon(c.weapon, joints, ch, ch('black'));
  root.scale.setScalar(c.height || 1);
  // glow channel material always exists (enemies restore its emissive)
  ch('glow'); ch('black'); ch('mask_bone');
  const anim = new Animator(root, rig.bones);
  const springs = new Springs(rig.springs, rig.bones);
  const char = { root, joints, mats, weapon, custom: c, face: 'neutral', rig, anim, springs, faceTex, hipsBase: rig.J('hips').y, blinkT: 2 + Math.random() * 3, _hitAlt: 0 };
  root.userData.character = char;
  anim.play(opts.clip || 'idle', { fade: 0 });
  anim.update(Math.random() * 2); springs.update(1 / 60, root);
  return char;
}

// ---------------------------------------------------------------- VRM characters
// detached kit skeleton the AnimationMixer animates; rig_vrm retargets it onto the VRM bones
function kitProxySkeleton() {
  const bones = {};
  for (const b of BONE_NAMES) {
    const bone = new THREE.Bone(); bone.name = san(b);
    bone.position.copy(REST.pos[b]); bone.quaternion.copy(REST.local[b]);
    const p = REST.parent[b]; if (p) bones[p].add(bone);
    bones[b] = bone;
  }
  const holder = new THREE.Group(); holder.add(bones.root);
  return { bones, holder };
}
// emissive on a multi-material mesh (enemies.js flashes material.emissive of every mesh)
function multiEmissive(arr) {
  const proxy = { setScalar(v) { for (const m of arr) m.emissive && m.emissive.setScalar(v); return proxy; }, set(v) { for (const m of arr) m.emissive && m.emissive.set(v); return proxy; }, setHex(v) { for (const m of arr) m.emissive && m.emissive.setHex(v); return proxy; }, copy(c) { for (const m of arr) m.emissive && m.emissive.copy(c); return proxy; } };
  Object.defineProperty(arr, 'emissive', { value: proxy, enumerable: false });
}

function buildVRMCharacter(c, id, opts) {
  const rig = new VRMRig(c, id);
  const T = rig.T;
  const { mats, ch } = materialFactory(c);
  mats.skin_tex = charMat(c.colors.skin, { kind: 'skin', map: T.atlas });
  mats.hair_tex = charMat(c.colors.hair, { kind: 'hair', map: T.atlas, sheen: 0.07 });
  mats.eye_tex = charMat(c.colors.eye, { kind: 'face', map: T.atlas, lit: 0.6 });
  mats.skin_tex.userData.line = lineColorFor(c.colors.skin, 'skin');
  mats.hair_tex.userData.line = lineColorFor(c.colors.hair, 'hair');
  const casual = c.outfit === 'outfit_casual';
  if (casual && T.clothesMap) mats.vrm_clothes = charMat('#ffffff', { kind: 'cloth', map: T.clothesMap, shade: '#a9a6c4' });
  let regionPlan;
  try { regionPlan = buildOutfit(casual ? 'outfit_none' : c.outfit, rig, c); } catch (e) { console.warn('outfit', e); regionPlan = () => 'skin'; }
  rig.build((k) => ch(k), regionPlan, { casual: casual && !!T.clothesMap, bald: c.hair === 'hair_bald' });
  const root = new THREE.Group(); root.name = 'character'; root.add(rig.container);
  // joints: kit-frame proxies on the VRM bones + weapon sockets
  const joints = {};
  for (const [n, p] of Object.entries(rig.proxies)) joints[n] = p;
  for (const s of ['R', 'L']) {
    const sock = new THREE.Group(); sock.name = s === 'R' ? 'weapon' : 'offhand';
    const gs = gripSocket(s); sock.position.copy(gs.pos); sock.quaternion.copy(gs.rot);
    joints['hand.' + s].add(sock); joints[s === 'R' ? 'weapon' : 'offhand'] = sock;
  }
  Object.defineProperty(joints, '_ch', { value: ch, enumerable: false, configurable: true });
  Object.defineProperty(joints, '_race', { value: c.race, enumerable: false, writable: true });
  Object.defineProperty(joints, '_release', { value: 0, enumerable: false, writable: true });
  Object.defineProperty(joints, '_power', { value: c.power, enumerable: false, writable: true });
  const hs = rig.hs;
  maskMesh(c.mask, joints.head, hs, ch, c.colors.cloth_accent);
  for (const a of c.accessories || []) accMesh(a, joints, hs, ch, rig);
  const weapon = buildWeapon(c.weapon, joints, ch, ch('black'));
  root.scale.setScalar(c.height || 1);
  ch('glow'); ch('black'); ch('mask_bone');
  if (Array.isArray(rig.body.material)) multiEmissive(rig.body.material);
  const kitSk = kitProxySkeleton();
  const anim = new Animator(root, kitSk.bones, kitSk.holder);
  const springs = new Springs(rig.springs, rig.springBones);
  const char = { root, joints, mats, weapon, custom: c, face: 'neutral', rig, anim, springs, vrm: id, kitBones: kitSk.bones,
    hipsBase: rig.J('hips').y * 1.1, blinkT: 2 + Math.random() * 3, _hitAlt: 0, expW: {}, _sc: { scale: { x: 1 } } };
  root.userData.character = char;
  anim.play(opts.clip || 'idle', { fade: 0 });
  anim.update(Math.random() * 2);
  rig.retarget(kitSk.bones);
  root.updateMatrixWorld(true);
  return char;
}

// replace a kit character's contents with the VRM version, keeping every object the game holds
// (char, char.root, char.joints, char.mats)
function upgradeInPlace(char, make) {
  if (char.fan && !make) return; // already upgraded to its fan model
  const id = make ? 'fan' : vrmIdFor(char.custom); if (!id) return;
  let nv; try { nv = make ? make() : buildVRMCharacter(char.custom, id, {}); } catch (e) { console.warn('VRM upgrade failed', e); return; }
  const root = char.root;
  for (const o of [...root.children]) root.remove(o);
  for (const o of [...nv.root.children]) root.add(o);
  const J = char.joints, rel = J._release || 0, pow = J._power;
  for (const k of Object.keys(J)) delete J[k];
  Object.assign(J, nv.joints);
  J._release = rel; J._power = pow; // _ch / _race are non-writable on the old dict: re-point _ch
  Object.defineProperty(J, '_ch', { value: nv.joints._ch, enumerable: false, configurable: true });
  const M = char.mats; for (const k of Object.keys(M)) delete M[k]; Object.assign(M, nv.mats);
  const wid = char.weapon && char.weapon.id;
  Object.assign(char, { weapon: nv.weapon, rig: nv.rig, anim: new Animator(root, nv.kitBones, nv.anim.mixer.getRoot()), springs: nv.springs, vrm: nv.vrm, fan: nv.fan, kitBones: nv.kitBones,
    hipsBase: nv.hipsBase, expW: {}, _sc: nv._sc, faceTex: null, blinkT: nv.blinkT });
  if (wid && rel) char.weapon = buildWeapon(wid, J, nv.joints._ch, M.black);
  char.anim.play('idle', { fade: 0 });
}

// expression weights per face state (VRM presets)
const VRM_FACE = { neutral: {}, angry: { angry: 1 }, shout: { angry: 0.9, aa: 0.8 }, release: { angry: 1, aa: 0.55 }, hurt: { sad: 0.9, blink: 0.45 }, shock: { oh: 0.9 }, talk: {}, blink: { blink: 1 } };
function updateVRMFace(char, dt) {
  const t = { ...(VRM_FACE[char.face] || {}) };
  char.blinkT -= dt;
  if (char.blinkT < 0) { if (!t.blink) t.blink = 1; if (char.blinkT < -0.12) char.blinkT = 2 + Math.random() * 3.5; }
  if (char.talking || char.face === 'talk') { const ph = performance.now() * 0.001; t.aa = 0.25 + 0.45 * Math.max(0, Math.sin(ph * 13)); t.oh = 0.3 * Math.max(0, Math.sin(ph * 7 + 1)); }
  const W = char.expW, k = Math.min(1, dt * 22);
  for (const n of new Set([...Object.keys(W), ...Object.keys(t)])) W[n] = (W[n] || 0) + ((t[n] || 0) - (W[n] || 0)) * (n === 'blink' ? Math.min(1, dt * 40) : k);
  char.rig.setExpressions(W);
}

// unshaped kit head geometry (for the face decal cut)
import { loadKitAsset } from './rig_glb.js';
function rawHead(bodyId) { return loadKitAsset(bodyId).meshes.find((m) => m.name === 'body_head').geometry; }
// long hair: vertices hanging below the nape follow the spring chain
function reweightHair(g, bi, rig, mode) {
  const P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const headI = bi.head, h0 = bi.hair_0, h1 = bi.hair_1, h2 = bi.hair_2;
  const hy = rig.J('head').y;
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i), z = P.getZ(i);
    let wh = 0; for (let k = 0; k < 4; k++) if (SI.getComponent(i, k) === headI) wh += SW.getComponent(i, k);
    if (mode === 'long' && (y > hy + 0.04 || (z > 0.03 && y > hy - 0.12))) continue;
    if (mode === 'tail' && !(z < -0.11 && y < hy + 0.2)) continue;
    const t = mode === 'tail' ? Math.max(0, Math.min(1, (hy + 0.17 - y) / 0.42)) : Math.max(0, Math.min(1, (hy + 0.04 - y) / 0.55));
    const keep = mode === 'tail' ? Math.max(0, 0.6 - t * 2) : Math.max(0, 1 - t * 3) * Math.max(wh, 0.5);
    const ws = [[headI, keep], [h0, Math.max(0, 1 - Math.abs(t - 0.15) * 3.5)], [h1, Math.max(0, 1 - Math.abs(t - 0.5) * 3.5)], [h2, Math.max(0, 1 - Math.abs(t - 0.9) * 3.5)]];
    let s = 0; for (const w of ws) s += w[1]; if (!s) continue;
    ws.forEach(([b, w], k) => { SI.setComponent(i, k, b); SW.setComponent(i, k, w / s); });
  }
}

// ---------------------------------------------------------------- weapons
export function buildWeapon(id, J, ch, black) {
  const chf = J._ch || ch;
  if (J.hips) for (const o of [...J.hips.children]) if (o.userData.sheath) J.hips.remove(o);
  if (J.weapon) J.weapon.clear(); if (J.offhand) J.offhand.clear();
  const p = J._power || {};
  return buildWeaponMesh(id, J, chf, { release: J._release || 0, race: J._race, elemColor: p.color });
}

// ---------------------------------------------------------------- animation API
const STEP = 1 / 60;
const _ws = new THREE.Vector3();
const LOCO = [['walk', 2.0, 0], ['run', 6.8, 3.4], ['sprint', 13, 10.5]];
// windup seconds of the clip each charge->X cast lerp is scrubbed through
const CAST_CLIP = { cast: ['cast', 0.12], kido: ['cast', 0.12], release: ['cast_cero', 0.5], bowLoose: ['bow_draw', 0.36], bowDraw: ['bow_draw', 0.36], s4b: ['light4', 0.16], charge: ['charge', 0.18] };

function playReq(char, r) {
  const A = char.anim;
  if (r.raw) { A.pose(r.raw); return; }
  if (r.clip) { // track clip, scrubbed
    let clip = r.clip;
    if (A.curName === clip.name && r.time < A.cur.time - 0.05) { // same move restarted: alternate copy so it can crossfade
      clip = clip.userData.alt || (clip.userData.alt = Object.assign(clip.clone(), { name: clip.name + '#2' }), clip.userData.alt.userData = { alt: clip }, clip.userData.alt);
    } else if (A.curName === clip.name + '#2') clip = A.cur.getClip();
    A.play(clip, { time: r.time, fade: r.fade ?? 0.06 });
    return;
  }
  if (r.name) A.play(r.name, { fade: r.fade, time: r.time, speed: r.speed, restart: r.restart });
}

function named(char, n) {
  const A = char.anim, cur = A.curName;
  switch (n) {
    case 'hit': { const restart = char._hitPulse; char._hitPulse = false; if (restart) char._hitAlt ^= 1; return { name: char._hitAlt ? 'hit2' : 'hit', restart, fade: 0.04 }; }
    case 'down': return cur === 'knockdown' || cur === 'down' ? { name: cur === 'knockdown' && A.cur.time >= A.cur.getClip().duration - 0.01 ? 'down' : cur } : { name: 'knockdown', fade: 0.06 };
    case 'cast': return { name: cur === 'cast_cero' ? 'cast_cero' : 'cast' };
    case 'release': return cur === 'cast' || cur === 'cast_cero' || cur === 'charge' ? { name: cur } : { name: 'release', fade: 0.2 };
    case 'bowDraw': return { name: cur === 'bow_shot' ? 'bow_shot' : 'bow_draw', fade: 0.1 };
    case 'bowLoose': return { name: 'bow_shot', fade: 0.05 };
    case 'heavyB': return cur === 'heavy' ? { name: 'heavy' } : { name: 'heavyB', fade: 0.05 };
    case 'dash': return { name: 'dash', fade: 0.05 };
    case 'air': return { name: cur === 'jump' || cur === 'aerial' ? cur : 'air', fade: 0.12 };
    case 'fall': return { name: 'fall', fade: 0.25 };
    case 'land': return { name: 'land', fade: 0.05 };
    case 'guard': return { name: 'guard', fade: 0.08 };
    case 'idle': return { name: 'idle', fade: 0.25 };
    default: return { name: hasClip(n) ? n : 'idle', fade: 0.12 };
  }
}

function resolve(char, pose) {
  if (pose._trk) return { clip: trackClip(pose._trk), time: pose._f / 60 };
  if (pose._n) return named(char, pose._n);
  const a = pose._a && pose._a._n, b = pose._b && pose._b._n, t = pose._t;
  if (a && b) {
    if ((a === 'run1' && b === 'run2') || (a === 'run2' && b === 'run1')) {
      const sp = char.anim.speed; let L = LOCO[0]; for (const l of LOCO) if (sp >= l[2]) L = l;
      return { name: L[0], speed: Math.max(0.7, Math.min(1.5, (sp || L[1]) / L[1])), fade: 0.2 };
    }
    if (a === 'idle' && (b === 'guard' || b === 'stance')) return { name: t > 0.3 ? 'stance' : 'idle', fade: 0.3 };
    if (a === 'air' && b === 'idle') return { name: 'hover', fade: 0.3 };
    if (a === 'charge' && CAST_CLIP[b]) { const [cn, w] = CAST_CLIP[b]; return { name: cn, time: t * w, fade: 0.1 }; }
    if (a === 'guard' && b === 'heavyA') return { name: 'heavy', time: t * (8 / 60), fade: 0.1 };
    if (a === 'guard' && b === 'lunge') return { name: 'lunge', fade: 0.06 };
    if (t >= 0.999) return named(char, b);
    if (t <= 0.001) return named(char, a);
    if (a === 'idle' && b === 'idle') return { name: 'idle' };
  }
  return { raw: pose };
}

export function updateCharacter(char, dt = STEP) {
  if (!char.anim) return;
  if (char.vrm) {
    char.anim.update(dt);
    char.rig.retarget(char.kitBones);
    char.root.updateMatrixWorld(true);
    char.rig.sbm.update(Math.min(dt, 1 / 30));
    char._sc.scale.x = char.rig.container.getWorldScale(_ws).x;
    char.springs.update(dt, char._sc);
    updateVRMFace(char, dt);
    return;
  }
  char.anim.update(dt);
  char.root.updateMatrixWorld(true);
  char.springs.update(dt, char.root);
  // dangling rigid bits (ribbons, tassels): cheap pendulum sway
  char.blinkT -= dt;
  if (char.face === 'neutral' && char.faceTex) {
    if (char.blinkT < 0) { setExpression(char.faceTex, 'blink'); if (char.blinkT < -0.11) { char.blinkT = 2 + Math.random() * 3.5; setExpression(char.faceTex, char.talking ? 'talk' : 'neutral'); } }
    else if (char.talking) setExpression(char.faceTex, Math.sin(performance.now() * 0.025) > 0 ? 'talk' : 'neutral');
  }
}

// Legacy entry point: every caller that used to set joint rotations now drives the mixer.
export function applyPose(char, pose, dt = STEP) {
  if (!char || !pose) return;
  if (!char.anim) return;
  playReq(char, resolve(char, pose));
  updateCharacter(char, dt);
}

// play an authored clip (or any POSES name as a held pose) with a crossfade
export function playClip(char, name, o = {}) {
  if (!char || !char.anim) return false;
  if (name === 'hit' || name === 'hit2') o = { restart: true, fade: 0.04, ...o };
  return char.anim.play(hasClip(name) ? name : 'idle', { fade: o.fade ?? 0.15, speed: o.speed, loop: o.loop, restart: o.restart, time: o.time });
}

// v1 helper: [[frame, poseName], ...] -> pose tagged with the track so applyPose plays the baked clip
export function sampleTrack(track, f, stepped = true) {
  if (stepped) f = Math.floor(f / 2) * 2; // hold poses on 2s (anime staccato)
  const p = { ...sampleTrackPose(track, f) };
  Object.defineProperty(p, '_trk', { value: track, enumerable: false });
  Object.defineProperty(p, '_f', { value: f, enumerable: false });
  return p;
}

const FACE = { neutral: 'neutral', angry: 'angry', shout: 'angry', release: 'angry', hurt: 'hurt', shock: 'shock', talk: 'talk', blink: 'blink' };
export function setFace(char, face) {
  if (!char) return;
  if (face === 'hurt') char._hitPulse = true;
  if (char.face === face) return; char.face = face;
  if (char.faceTex) setExpression(char.faceTex, FACE[face] || 'neutral');
}
export function setTalking(char, on) { if (char) char.talking = !!on; }

export function setRim(char, color, strength) {
  for (const m of Object.values(char.mats)) { if (m.userData && m.userData.rim) { m.userData.rim.value.set(color); m.userData.rimStrength.value = strength; } }
}

export function recolor(char, key, value) {
  char.custom.colors[key] = value;
  for (const k of [key, key + '_tex']) { const m = char.mats[k]; if (m) { m.color.set(value); if (key === 'glow') m.emissive?.set(value); } }
}

// Freeze the current skinned pose into static meshes (for afterimages / ghosts).
export function snapshotGhost(char, material) {
  const g = new THREE.Group(); char.root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  char.root.traverse((o) => {
    if (!o.isMesh || o.userData.isOutline || o.material?.transparent) return;
    if (o.isSkinnedMesh) {
      const src = o.geometry.attributes.position, n = src.count, out = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(src, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); v.toArray(out, i * 3); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(out, 3)); geo.setIndex(o.geometry.index);
      const m = new THREE.Mesh(geo, material); m.userData.ghostGeo = true; g.add(m);
    } else if (o.geometry.attributes.position.count < 4000) {
      const m = new THREE.Mesh(o.geometry, material); m.userData.keepGeo = true; o.matrixWorld.decompose(m.position, m.quaternion, m.scale); g.add(m);
    }
  });
  return g;
}
