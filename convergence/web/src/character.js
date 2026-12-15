// Fully customisable procedural character: a joint hierarchy (same bone names as the
// Blender kit), modular slot parts (hair / outfit / mask / weapon / accessories) and
// colour channels. Faces +Z. Poses are semantic (arm forward/out, knee bend…) and
// converted to joint rotations, so moves can be authored as short keyframe lists.
import * as THREE from 'three';
import { toonMat, addOutlines } from './render.js';

const D = THREE.MathUtils.degToRad;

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

// ---------------- rig ----------------
const BONES = {
  hips: [null, 0, 0.95, 0], spine: ['hips', 0, 0.12, 0], chest: ['spine', 0, 0.2, 0], neck: ['chest', 0, 0.22, 0], head: ['neck', 0, 0.08, 0],
  'shoulder.L': ['chest', 0.1, 0.18, 0], 'upper_arm.L': ['shoulder.L', 0.1, 0, 0], 'forearm.L': ['upper_arm.L', 0, -0.29, 0], 'hand.L': ['forearm.L', 0, -0.26, 0],
  'shoulder.R': ['chest', -0.1, 0.18, 0], 'upper_arm.R': ['shoulder.R', -0.1, 0, 0], 'forearm.R': ['upper_arm.R', 0, -0.29, 0], 'hand.R': ['forearm.R', 0, -0.26, 0],
  'thigh.L': ['hips', 0.1, -0.04, 0], 'shin.L': ['thigh.L', 0, -0.44, 0], 'foot.L': ['shin.L', 0, -0.43, 0],
  'thigh.R': ['hips', -0.1, -0.04, 0], 'shin.R': ['thigh.R', 0, -0.44, 0], 'foot.R': ['shin.R', 0, -0.43, 0],
  weapon: ['hand.R', 0, -0.06, 0], offhand: ['hand.L', 0, -0.06, 0],
};

function seg(len, r0, r1, mat, sides = 8) {
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1);
  g.translate(0, -len / 2, 0);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
}
function ball(r, mat, sx = 1, sy = 1, sz = 1, seg = 10) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), mat); m.scale.set(sx, sy, sz); m.castShadow = true; return m;
}
function at(m, x, y, z) { m.position.set(x, y, z); return m; }
function box(w, h, d, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = true; return m; }
function cone(r, h, mat, sides = 6) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, sides), mat); m.castShadow = true; return m; }

export function buildCharacter(custom, opts = {}) {
  const c = custom;
  const root = new THREE.Group();
  root.name = 'character';
  const mats = {};
  const ch = (k) => (mats[k] ||= toonMat(c.colors[k] || '#ff00ff', { unique: true, rim: c.colors.glow, ...(k === 'glow' ? { emissive: c.colors.glow, emissiveIntensity: 1.6 } : {}) }));
  const black = toonMat('#0e0d12', { unique: true }); mats.black = black;
  const joints = {};
  const rig = new THREE.Group(); rig.name = 'rig'; root.add(rig);
  for (const [name, [parent, x, y, z]] of Object.entries(BONES)) {
    const j = new THREE.Group(); j.name = name; j.position.set(x, y, z);
    (parent ? joints[parent] : rig).add(j); joints[name] = j;
  }
  const fem = c.body === 'f';
  const bw = 0.85 + c.build * 0.35; // build width
  const skin = ch('skin'), cp = ch('cloth_primary'), cs = ch('cloth_secondary'), ca = ch('cloth_accent');

  // --- base body ---
  joints.hips.add(at(ball(0.15 * bw, cp, 1.05, 0.75, 0.8), 0, 0.02, 0));
  joints.spine.add(at(seg(0.22, 0.13 * bw, 0.15 * bw, cp), 0, 0.2, 0));
  const torso = ball(0.18 * bw, cp, fem ? 1.0 : 1.12, 1.15, 0.72); torso.position.set(0, 0.1, 0); joints.chest.add(torso);
  joints.neck.add(at(seg(0.1, 0.05, 0.045, skin), 0, 0.08, 0));
  const head = ball(0.125, skin, 0.92, 1.05, 1.0, 14); head.position.set(0, 0.12, 0.01); joints.head.add(head);
  const jaw = ball(0.09, skin, 0.9, 0.7, 0.95); jaw.position.set(0, 0.06, 0.03); joints.head.add(jaw);
  // anime face: eye shape, brows, mouth, marks
  const F = { eyes: 'round', eyeSize: 1, brows: 'normal', mouth: 'neutral', marks: 'none', ...(c.face || {}) };
  const EYE = { round: [1.1, 1.3, 0, 1], sharp: [1.25, 0.78, 0.22, 1.3], narrow: [1.3, 0.55, 0.05, 1.2], droopy: [1.15, 1.05, -0.2, 1], fierce: [1.2, 0.68, 0.36, 1.6], wide: [1.2, 1.45, 0.06, 0.9] }[F.eyes] || [1.1, 1.3, 0, 1];
  const es = F.eyeSize || 1;
  const eyeM = ch('eye'), white = toonMat('#ffffff');
  const surfZ = (x, y) => { const h1 = 1 - (x / (0.125 * 0.92)) ** 2 - ((y - 0.12) / (0.125 * 1.05)) ** 2; const h2 = 1 - (x / (0.09 * 0.9)) ** 2 - ((y - 0.06) / (0.09 * 0.7)) ** 2;
    return Math.max(h1 > 0 ? 0.01 + 0.125 * Math.sqrt(h1) : 0, h2 > 0 ? 0.03 + 0.09 * 0.95 * Math.sqrt(h2) : 0) + 0.002; };
  const flat = (w, h, col, x, y, rz = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), typeof col === 'string' ? toonMat(col) : col); m.position.set(x, y, surfZ(x, y)); m.rotation.z = rz; m.userData.noOutline = true; joints.head.add(m); return m; };
  for (const s of [-1, 1]) {
    const tilt = EYE[2] * s;
    const e = new THREE.Mesh(new THREE.CircleGeometry(0.028 * es, 14), white); e.position.set(0.042 * s, 0.13, 0.118); e.scale.set(EYE[0] * (fem ? 0.95 : 1), EYE[1] * (fem ? 1.12 : 1), 1); e.rotation.z = tilt; e.userData.noOutline = true; joints.head.add(e);
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.018 * es, 12), eyeM); iris.position.set(0.044 * s, 0.128, 0.121); iris.scale.y = Math.min(1.3, EYE[1] * 1.05); iris.userData.noOutline = true; iris.userData.iris = true; joints.head.add(iris);
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.008 * es, 10), black); pupil.position.set(0.044 * s, 0.127, 0.1215); pupil.scale.y = iris.scale.y; pupil.userData.noOutline = true; joints.head.add(pupil);
    const hi = new THREE.Mesh(new THREE.CircleGeometry(0.0065 * es, 8), white); hi.position.set(0.05 * s, 0.136 + 0.004 * EYE[1], 0.1225); hi.userData.noOutline = true; joints.head.add(hi);
    const lash = box(0.056 * es * EYE[0] / 1.1, 0.008 * EYE[3], 0.008, black); lash.position.set(0.043 * s, 0.13 + 0.028 * es * EYE[1] * (fem ? 1.12 : 1) * 0.92, 0.119); lash.rotation.z = tilt - 0.1 * s; lash.userData.noOutline = true; joints.head.add(lash);
    if (fem) { const fl = box(0.012, 0.012, 0.006, black); fl.position.set(0.072 * s, lash.position.y + 0.004, 0.115); fl.rotation.z = 0.6 * s; fl.userData.noOutline = true; joints.head.add(fl); }
    if (F.brows !== 'none') {
      const BW = { normal: [0.05, 0.008, -0.15, 0], thin: [0.05, 0.005, -0.1, 0.003], thick: [0.056, 0.016, -0.1, 0], angled: [0.054, 0.011, 0.38, -0.004], raised: [0.05, 0.008, -0.35, 0.01] }[F.brows] || [0.05, 0.008, -0.15, 0];
      const brow = box(BW[0], BW[1], 0.01, ch('hair')); brow.position.set(0.045 * s, 0.175 + BW[3], 0.115); brow.rotation.z = BW[2] * s; brow.userData.noOutline = true; brow.userData.brow = s; joints.head.add(brow);
    }
  }
  const mouthMat = black;
  const MO = { neutral: [0.035, 0.005, 0, 0], smirk: [0.032, 0.005, 0.25, 0.006], grin: [0.05, 0.007, 0, 0], frown: [0.03, 0.005, 0, 0], fang: [0.036, 0.005, 0, 0] }[F.mouth] || [0.035, 0.005, 0, 0];
  const mouth = box(MO[0], MO[1], 0.01, mouthMat); mouth.position.set(MO[3], 0.045, 0.112); mouth.rotation.z = MO[2]; mouth.userData.noOutline = true; mouth.userData.mouth = true; joints.head.add(mouth);
  if (F.mouth === 'grin') { const t = box(0.044, 0.008, 0.006, white); t.position.set(0, 0.04, 0.113); t.userData.noOutline = true; joints.head.add(t); }
  if (F.mouth === 'frown') for (const s of [-1, 1]) { const k = box(0.012, 0.004, 0.008, black); k.position.set(0.018 * s, 0.042, 0.111); k.rotation.z = -0.6 * s; k.userData.noOutline = true; joints.head.add(k); }
  if (F.mouth === 'fang') { const t = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.012, 3), white); t.rotation.z = Math.PI; t.position.set(0.01, 0.038, 0.113); t.userData.noOutline = true; joints.head.add(t); }
  const scarC = '#b8705e', glowM = ch('glow');
  switch (F.marks) {
    case 'scar_eye': flat(0.006, 0.09, scarC, 0.045, 0.13, 0.12); break;
    case 'scar_cheek': flat(0.006, 0.05, scarC, -0.06, 0.08, -0.9); break;
    case 'scar_x': flat(0.006, 0.05, scarC, 0.055, 0.08, 0.7); flat(0.006, 0.05, scarC, 0.055, 0.08, -0.7); break;
    case 'tattoo_brow': for (const s of [-1, 1]) for (let i = 0; i < 3; i++) flat(0.022 - i * 0.004, 0.005, '#14101a', 0.045 * s, 0.19 + i * 0.012, -0.25 * s); break;
    case 'tattoo_cheek': for (const s of [-1, 1]) for (let i = 0; i < 2; i++) flat(0.03, 0.006, ch('cloth_accent'), 0.07 * s, 0.085 + i * 0.014, 0.15 * s); break;
    case 'tear_lines': for (const s of [-1, 1]) flat(0.005, 0.06, glowM, 0.047 * s, 0.085, 0.05 * s); break;
    case 'face_paint': for (const s of [-1, 1]) flat(0.02, 0.035, '#c01830', 0.05 * s, 0.09, 0.3 * s); break;
    case 'bandage': flat(0.04, 0.022, '#f4f0e6', -0.06, 0.085, 0.2); break;
    case 'freckles': for (const s of [-1, 1]) for (let i = 0; i < 4; i++) flat(0.004, 0.004, '#b07a5a', 0.05 * s + (i % 2) * 0.01 * s, 0.095 - Math.floor(i / 2) * 0.008, 0); break;
    case 'mole': flat(0.006, 0.006, '#3a2420', 0.03, 0.035, 0); break;
  }
  // limbs (sleeves use cloth colour)
  for (const s of ['L', 'R']) {
    joints['shoulder.' + s].add(at(ball(0.075 * bw, cp), (s === 'L' ? 1 : -1) * 0.09, 0, 0));
    joints['upper_arm.' + s].add(seg(0.29, 0.06 * bw, 0.052 * bw, cp));
    joints['forearm.' + s].add(seg(0.26, 0.05, 0.04, c.outfit.startsWith('outfit_arrancar_open') ? skin : cp));
    const hand = ball(0.045, skin, 0.9, 1.25, 0.8); hand.position.y = -0.04; joints['hand.' + s].add(hand);
    joints['thigh.' + s].add(seg(0.44, 0.085 * bw, 0.07 * bw, cp));
    joints['shin.' + s].add(seg(0.43, 0.065 * bw, 0.05, cp));
    const foot = box(0.09, 0.06, 0.22, ch('cloth_secondary')); foot.position.set(0, -0.02, 0.05); joints['foot.' + s].add(foot);
  }
  const parts = { hair: new THREE.Group(), outfit: new THREE.Group(), mask: new THREE.Group(), weapon: new THREE.Group(), acc: new THREE.Group() };
  joints.head.add(parts.hair, parts.mask); joints.weapon.add(parts.weapon); root.add(parts.outfit);
  buildHair(c.hair, joints, ch, fem, parts.hair);
  buildOutfit(c.outfit, joints, ch, black, bw, fem);
  buildMask(c.mask, joints, ch, black);
  const weapon = buildWeapon(c.weapon, joints, ch, black);
  for (const a of c.accessories || []) buildAccessory(a, joints, ch, black);

  const SH = { head: 1, shoulders: 1, legs: 1, hair: 1, ...(c.shape || {}) };
  joints.head.scale.setScalar(1.16 * SH.head); // anime proportions
  parts.hair.scale.setScalar(SH.hair);
  for (const s of ['L', 'R']) { joints['shoulder.' + s].position.x *= SH.shoulders; joints['shoulder.' + s].scale.setScalar(0.9 + SH.shoulders * 0.1); joints['thigh.' + s].scale.y = SH.legs; }
  torso.scale.x *= 0.85 + SH.shoulders * 0.15;
  root.scale.setScalar(c.height || 1);
  if (opts.outline !== false) addOutlines(root, 0.016);
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const char = { root, joints, mats, weapon, custom: c, pose: {}, face: 'neutral', hipsBase: 0.95 * SH.legs };
  applyPose(char, POSES.idle);
  return char;
}

// ---------------- parts ----------------
function buildHair(id, J, ch, fem, grp) {
  const h = grp || J.head, hm = ch('hair');
  const cap = (sx = 1, sy = 1) => { const m = ball(0.135, hm, 0.98 * sx, 0.9 * sy, 1.04, 12); m.position.set(0, 0.16, -0.01); h.add(m); return m; };
  const spike = (x, y, z, rx, rz, len = 0.14, r = 0.05) => { const m = cone(r, len, hm, 5); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); h.add(m); };
  switch (id) {
    case 'hair_bald': return;
    case 'hair_spiky':
      cap();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; spike(Math.sin(a) * 0.1, 0.22 + Math.cos(i * 2.3) * 0.02, Math.cos(a) * 0.08 - 0.02, -Math.cos(a) * 1.0 - 0.2, -Math.sin(a) * 1.1, 0.17, 0.05); }
      for (let i = -2; i <= 2; i++) spike(i * 0.035, 0.22, 0.1, 1.9, i * 0.25, 0.12, 0.035);
      spike(0, 0.3, -0.02, -0.3, 0, 0.16, 0.06);
      return;
    case 'hair_wild_spikes':
      cap();
      for (let i = 0; i < 9; i++) spike((i - 4) * 0.025, 0.24, -0.02, -1.9 + Math.abs(i - 4) * 0.08, (i - 4) * 0.18, 0.24, 0.05);
      spike(0.05, 0.22, 0.11, 2.3, 0.3, 0.12, 0.03); spike(-0.04, 0.22, 0.11, 2.4, -0.2, 0.1, 0.03);
      return;
    case 'hair_short':
      cap(1.02, 1.0);
      for (let i = -3; i <= 3; i++) spike(i * 0.03, 0.2, 0.1, 2.2, i * 0.1, 0.08, 0.03);
      return;
    case 'hair_bob_strand': {
      cap(1.05, 1.0);
      const back = ball(0.14, hm, 1.05, 0.9, 0.9); back.position.set(0, 0.08, -0.04); h.add(back);
      for (const s of [-1, 1]) { const side = box(0.04, 0.15, 0.12, hm); side.position.set(0.12 * s, 0.07, 0.02); h.add(side); }
      const strand = box(0.018, 0.13, 0.015, hm); strand.position.set(0, 0.13, 0.135); strand.rotation.z = 0.15; h.add(strand);
      return;
    }
    case 'hair_slicked_back': {
      const m = cap(1.0, 0.95); m.rotation.x = -0.15;
      const strand = cone(0.012, 0.14, hm, 4); strand.position.set(0.02, 0.14, 0.13); strand.rotation.set(Math.PI, 0, 0.2); h.add(strand);
      return;
    }
    case 'hair_long_straight': case 'hair_long_flowing': {
      cap(1.03, 1.0);
      const long = id === 'hair_long_flowing' ? 0.65 : 0.5;
      const back = box(0.25, long, 0.07, hm); back.position.set(0, 0.16 - long / 2, -0.1); back.userData.sway = true; h.add(back);
      for (const s of [-1, 1]) { const side = box(0.045, 0.26, 0.06, hm); side.position.set(0.125 * s, 0.03, 0.03); h.add(side); }
      for (let i = -2; i <= 2; i++) spike(i * 0.035, 0.21, 0.11, 2.4, i * 0.08, 0.08, 0.03);
      return;
    }
    case 'hair_ponytail': {
      cap(1.02, 1.0);
      const tie = ball(0.04, hm); tie.position.set(0, 0.25, -0.11); h.add(tie);
      const tail = cone(0.06, 0.42, hm, 6); tail.position.set(0, 0.07, -0.19); tail.rotation.x = Math.PI - 0.35; tail.userData.sway = true; h.add(tail);
      for (let i = -2; i <= 2; i++) spike(i * 0.035, 0.21, 0.11, 2.3, i * 0.1, 0.08, 0.03);
      return;
    }
    case 'hair_twin_tails': {
      cap(1.03, 1.0);
      for (const s of [-1, 1]) { const tie = ball(0.035, hm); tie.position.set(0.12 * s, 0.2, -0.06); h.add(tie);
        const tail = cone(0.055, 0.55, hm, 6); tail.position.set(0.15 * s, -0.06, -0.1); tail.rotation.set(Math.PI - 0.15, 0, -0.18 * s); tail.userData.sway = true; h.add(tail); }
      for (let i = -2; i <= 2; i++) spike(i * 0.035, 0.21, 0.11, 2.4, i * 0.1, 0.08, 0.03);
      return;
    }
    case 'hair_undercut': {
      const m = ball(0.13, hm, 0.75, 0.75, 1.05, 12); m.position.set(0, 0.22, 0.0); h.add(m);
      for (let i = -2; i <= 2; i++) spike(i * 0.03, 0.26, 0.08, 1.7, i * 0.12, 0.16, 0.04);
      const sides = ball(0.13, toonMat('#000000', { opacity: 0.25, transparent: true }), 0.99, 0.85, 1.02); sides.position.set(0, 0.15, -0.01); sides.userData.noOutline = true; h.add(sides);
      return;
    }
    case 'hair_messy_mid': {
      cap(1.06, 1.0);
      for (let i = 0; i < 12; i++) { const a = -Math.PI * 0.85 + (i / 11) * Math.PI * 1.7; spike(Math.sin(a) * 0.12, 0.06, Math.cos(a) * 0.1 - 0.03, Math.PI - Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.22, 0.045); }
      for (let i = -3; i <= 3; i++) spike(i * 0.03, 0.21, 0.11, 2.5, i * 0.15, 0.11, 0.03);
      return;
    }
    case 'hair_hime': {
      cap(1.04, 1.0);
      const fr = box(0.2, 0.05, 0.03, hm); fr.position.set(0, 0.2, 0.115); h.add(fr);
      for (const s of [-1, 1]) { const lock = box(0.04, 0.3, 0.05, hm); lock.position.set(0.12 * s, 0.02, 0.06); h.add(lock); }
      const back = box(0.27, 0.62, 0.07, hm); back.position.set(0, -0.14, -0.1); back.userData.sway = true; h.add(back);
      return;
    }
    case 'hair_mohawk': {
      const m = ball(0.13, hm, 0.4, 0.7, 1.05, 10); m.position.set(0, 0.22, 0.0); h.add(m);
      for (let i = 0; i < 6; i++) spike(0, 0.28 - i * 0.01, 0.08 - i * 0.04, -0.3 - i * 0.2, 0, 0.18, 0.035);
      return;
    }
    case 'hair_long_spikes': {
      cap(1.04, 1.0);
      for (let i = 0; i < 9; i++) { const a = -0.9 + (i / 8) * 1.8; spike(Math.sin(a) * 0.1, 0.05, -0.08, Math.PI - 0.3, a * 0.6, 0.42, 0.05); }
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; spike(Math.sin(a) * 0.1, 0.22, Math.cos(a) * 0.08 - 0.02, -Math.cos(a) * 0.9, -Math.sin(a) * 1.0, 0.15, 0.045); }
      return;
    }
    case 'hair_side_part': {
      cap(1.03, 1.0);
      const fr = box(0.13, 0.14, 0.03, hm); fr.position.set(0.04, 0.14, 0.12); fr.rotation.z = 0.35; h.add(fr);
      for (const s of [-1, 1]) { const side = box(0.04, 0.2, 0.06, hm); side.position.set(0.12 * s, 0.06, 0.03); h.add(side); }
      return;
    }
    case 'hair_bun': {
      cap(1.02, 0.98);
      const bun = ball(0.07, hm); bun.position.set(0, 0.24, -0.1); h.add(bun);
      const pin = box(0.18, 0.012, 0.012, ch('cloth_accent')); pin.position.set(0, 0.26, -0.1); pin.rotation.z = 0.4; h.add(pin);
      return;
    }
  }
  cap();
}

function buildOutfit(id, J, ch, black, bw, fem) {
  const cp = ch('cloth_primary'), cs = ch('cloth_secondary'), ca = ch('cloth_accent'), skin = ch('skin');
  const hakama = (mat) => {
    for (const s of ['L', 'R']) {
      const g = seg(0.8, 0.13 * bw, 0.085 * bw, mat, 8); g.scale.z = 1.1; g.position.y = 0.02; J['thigh.' + s].add(g);
    }
    const belt = seg(0.08, 0.16 * bw, 0.16 * bw, ch('cloth_secondary'), 10); belt.position.y = 0.1; J.hips.add(belt);
  };
  const collarV = (mat) => { for (const s of [-1, 1]) { const v = box(0.03, 0.2, 0.02, mat); v.position.set(0.04 * s, 0.17, 0.12); v.rotation.z = 0.45 * s; J.chest.add(v); } };
  const sleeves = (mat, wide = 0.11) => { for (const s of ['L', 'R']) { const sl = seg(0.3, wide, wide * 1.25, mat, 8); sl.position.y = -0.02; J['upper_arm.' + s].add(sl); } };
  switch (id) {
    case 'outfit_shihakusho':
      hakama(cp); collarV(cs); sleeves(cp, 0.1);
      break;
    case 'outfit_captain_haori': {
      hakama(cp); collarV(cs); sleeves(cp, 0.1);
      const haori = seg(0.95, 0.21 * bw, 0.3 * bw, ch('cloth_secondary'), 10); haori.scale.z = 0.72; haori.position.y = 0.28; J.chest.add(haori);
      haori.material = haori.material.clone(); haori.material.side = THREE.DoubleSide;
      for (const s of ['L', 'R']) { const sl = seg(0.3, 0.12, 0.15, ch('cloth_secondary'), 8); J['upper_arm.' + s].add(sl); }
      const panel = box(0.2, 0.2, 0.01, black); panel.position.set(0, -0.05, -0.2); haori.add(panel);
      break;
    }
    case 'outfit_tensa_coat': {
      hakama(cp); sleeves(cp, 0.09);
      const coat = seg(1.15, 0.2 * bw, 0.4 * bw, cp, 12); coat.scale.z = 0.8; coat.position.y = 0.26; coat.material = cp.clone(); coat.material.side = THREE.DoubleSide; J.chest.add(coat);
      const lining = seg(1.1, 0.19 * bw, 0.39 * bw, toonMat('#a3121b'), 12); lining.scale.z = 0.79; lining.position.y = 0.24; lining.userData.noOutline = true; lining.material = lining.material.clone(); lining.material.side = THREE.BackSide; J.chest.add(lining);
      const x = box(0.22, 0.03, 0.02, ca); x.position.set(0, 0.16, 0.13); J.chest.add(x);
      break;
    }
    case 'outfit_quincy_uniform': case 'outfit_quincy_sternritter': {
      for (const s of ['L', 'R']) { const g = seg(0.82, 0.09 * bw, 0.075 * bw, cp, 8); g.position.y = 0.02; J['thigh.' + s].add(g); }
      const coat = seg(id === 'outfit_quincy_sternritter' ? 1.25 : 0.95, 0.19 * bw, 0.27 * bw, cp, 12); coat.scale.z = 0.78; coat.position.y = 0.26; coat.material = cp.clone(); coat.material.side = THREE.DoubleSide; J.chest.add(coat);
      const collar = seg(0.12, 0.07, 0.085, cp, 10); collar.position.y = 0.16; J.neck.add(collar);
      sleeves(cp, 0.075);
      // blue crosses
      for (const y of [0.12, -0.2]) { const v = box(0.02, 0.09, 0.01, ca), h = box(0.07, 0.02, 0.01, ca); v.position.set(0.09, y, 0.14); h.position.set(0.09, y + 0.015, 0.14); J.chest.add(v, h); }
      const stripe = box(0.02, 0.9, 0.012, ca); stripe.position.set(0, -0.25, 0.145); J.chest.add(stripe);
      if (id === 'outfit_quincy_sternritter') { const hood = ball(0.1, cp, 1.4, 0.7, 0.8); hood.position.set(0, 0.2, -0.16); J.chest.add(hood); }
      break;
    }
    case 'outfit_arrancar': case 'outfit_arrancar_open': {
      hakama(cp);
      const sash = seg(0.1, 0.165 * bw, 0.165 * bw, ch('cloth_secondary'), 10); sash.position.y = 0.12; J.hips.add(sash);
      const open = id === 'outfit_arrancar_open';
      if (open) {
        J.chest.children[0].material = skin;
        J.spine.children[0].material = skin;
        for (const s of [-1, 1]) { const flap = box(0.12, 0.5, 0.03, cp); flap.position.set(0.11 * s, -0.02, 0.1); flap.rotation.z = -0.12 * s; J.chest.add(flap); }
      } else collarV(cp);
      const collar = seg(0.12, 0.08, 0.1, cp, 10); collar.position.y = 0.16; J.neck.add(collar);
      sleeves(cp, 0.085);
      break;
    }
    case 'outfit_casual': {
      for (const s of ['L', 'R']) { const g = seg(0.86, 0.08 * bw, 0.07 * bw, toonMat('#5b5d66'), 8); J['thigh.' + s].add(g); }
      J.chest.children[0].material = toonMat('#f4f4f4');
      const tie = box(0.035, 0.18, 0.02, toonMat('#a01c22')); tie.position.set(0, 0.06, 0.13); J.chest.add(tie);
      break;
    }
  }
}

function buildMask(id, J, ch, black) {
  if (!id || id === 'none') return;
  const mb = ch('mask_bone'), h = J.head;
  const teeth = (y, z, w = 0.1) => { for (let i = 0; i < 6; i++) { const t = box(0.012, 0.022, 0.008, black); t.position.set(-w / 2 + (i + 0.5) * (w / 6), y, z); t.userData.noOutline = true; h.add(t); } };
  switch (id) {
    case 'mask_jaw_fragment': {
      const m = ball(0.095, mb, 0.95, 0.6, 1.0); m.position.set(0.02, 0.05, 0.035); h.add(m); teeth(0.045, 0.125, 0.08); break;
    }
    case 'mask_horn_fragment': {
      const m = ball(0.13, mb, 1.0, 0.45, 1.0); m.position.set(0, 0.23, 0.0); h.add(m);
      for (const s of [-1, 1]) { const hn = cone(0.03, 0.22, mb, 6); hn.position.set(0.08 * s, 0.32, -0.01); hn.rotation.z = -0.5 * s; h.add(hn); }
      break;
    }
    case 'mask_helmet': {
      const m = ball(0.14, mb, 1.0, 0.55, 1.05); m.position.set(0, 0.2, 0.01); h.add(m); break;
    }
    case 'mask_full_hollow': case 'mask_visored': {
      const m = ball(0.135, mb, 0.98, 1.1, 0.55, 14); m.position.set(0, 0.12, 0.07); h.add(m);
      for (const s of [-1, 1]) { const e = ball(0.03, black, 1.1, 0.8, 0.5); e.position.set(0.045 * s, 0.14, 0.145); e.userData.noOutline = true; h.add(e); }
      teeth(0.05, 0.142, 0.1);
      if (id === 'mask_visored') { for (const s of [-1, 1]) { const st = box(0.02, 0.2, 0.01, ch('glow')); st.position.set(0.075 * s, 0.13, 0.142); h.add(st); } }
      else { for (const s of [-1, 1]) { const hn = cone(0.025, 0.16, mb, 6); hn.position.set(0.1 * s, 0.25, 0.04); hn.rotation.z = -0.6 * s; h.add(hn); } }
      break;
    }
  }
}

export function buildWeapon(id, J, ch, black) {
  const w = J.weapon; const metal = ch('metal'), glow = ch('glow');
  const g = new THREE.Group(); g.name = 'weaponMesh'; w.add(g);
  let tipLen = 1.0;
  const hilt = (len = 0.25, col = black) => { const m = seg(len, 0.022, 0.022, col, 6); m.rotation.x = Math.PI; m.position.z = 0; m.rotation.set(-Math.PI / 2, 0, 0); m.position.set(0, 0, len * 0.35); g.add(m); };
  const blade = (len, wid, mat, z0 = 0.05, curve = 0.0) => {
    const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(wid, 0); shape.quadraticCurveTo(wid + curve, len * 0.6, wid * 0.2, len); shape.lineTo(0, len * 0.97); shape.lineTo(0, 0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false });
    geo.translate(-wid / 2, 0, -0.004); geo.rotateX(Math.PI / 2); geo.rotateZ(Math.PI / 2);
    const m = new THREE.Mesh(geo, mat); m.rotation.set(0, 0, 0); m.position.z = -z0; m.castShadow = true;
    // blade points along -Z in hand space; hand is rotated so -Z = forward of the grip
    const holder = new THREE.Group(); holder.add(m); holder.rotation.x = 0; g.add(holder); tipLen = len + z0; return m;
  };
  const guard = (r = 0.05, mat = metal, manji = false) => {
    const m = new THREE.Mesh(manji ? new THREE.TorusGeometry(r, 0.012, 4, 8) : new THREE.CylinderGeometry(r, r, 0.015, 8), mat);
    m.rotation.x = Math.PI / 2; m.position.z = -0.03; g.add(m);
    if (manji) for (let i = 0; i < 4; i++) { const arm = box(0.06, 0.012, 0.012, mat); arm.position.set(Math.cos(i * Math.PI / 2) * r, Math.sin(i * Math.PI / 2) * r, -0.03); arm.rotation.z = i * Math.PI / 2 + Math.PI / 4; g.add(arm); }
  };
  switch (id) {
    case 'wpn_zangetsu_cleaver': hilt(0.3, toonMat('#f2efe8')); blade(1.45, 0.24, metal, 0.05, 0.03); break;
    case 'wpn_tensa_daito': hilt(0.24); guard(0.045, black, true); blade(1.0, 0.032, black, 0.04, 0.01); break;
    case 'wpn_sode_white': { hilt(0.24, toonMat('#ffffff')); guard(0.05, toonMat('#ffffff')); blade(0.95, 0.035, toonMat('#ffffff'), 0.04, 0.012);
      const rib = box(0.02, 0.4, 0.005, toonMat('#ffffff')); rib.position.set(0, -0.2, 0.2); rib.userData.sway = true; g.add(rib); break; }
    case 'wpn_nodachi': hilt(0.34); guard(0.05); blade(1.35, 0.036, metal, 0.04, 0.03); break;
    case 'wpn_dual_blades': { hilt(0.16); guard(0.035); blade(0.6, 0.03, metal, 0.03, 0.01);
      const off = new THREE.Group(); J.offhand.add(off); const h2 = seg(0.16, 0.02, 0.02, black, 6); h2.rotation.x = -Math.PI / 2; h2.position.z = 0.06; off.add(h2);
      const b2 = box(0.03, 0.006, 0.6, metal); b2.position.z = -0.33; off.add(b2); break; }
    case 'wpn_spear': { const shaft = seg(1.9, 0.018, 0.018, toonMat('#6b3a20'), 6); shaft.rotation.x = -Math.PI / 2; shaft.position.z = 0.6; g.add(shaft);
      const head = cone(0.04, 0.28, metal, 4); head.rotation.x = -Math.PI / 2; head.position.z = -0.86 - 0.14; g.add(head); tipLen = 1.15; break; }
    case 'wpn_quincy_bow': { const arc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.014, 4, 24, Math.PI * 0.9), glow); arc.rotation.set(0, Math.PI / 2, Math.PI / 2 + Math.PI * 0.05); arc.position.set(0, 0, 0.0); arc.userData.noOutline = true; g.add(arc);
      const grip = box(0.03, 0.1, 0.03, toonMat('#dfe9ff')); g.add(grip); tipLen = 0.4; break; }
    case 'wpn_seele_schneider': { hilt(0.18, toonMat('#dfe9ff')); const b = blade(0.85, 0.05, glow, 0.03, 0.0); b.userData.noOutline = true; break; }
    case 'wpn_arrancar_claws': { for (const hand of [g, J.offhand]) for (let i = -1; i <= 1; i++) { const cl = cone(0.012, 0.22, ch('mask_bone'), 4); cl.rotation.x = -Math.PI / 2 - 0.4; cl.position.set(i * 0.025, -0.02, -0.1); hand.add(cl); } tipLen = 0.35; break; }
    case 'wpn_gauntlets': { for (const hand of [g, J.offhand]) { const gm = ball(0.06, ch('metal'), 1, 1.2, 1.1); gm.position.y = 0.02; hand.add(gm); } tipLen = 0.15; break; }
    default: hilt(0.25); guard(0.045); blade(0.98, 0.032, metal, 0.04, 0.025);
  }
  // sheath for katana-likes
  if (['wpn_katana', 'wpn_tensa_daito', 'wpn_nodachi', 'wpn_sode_white'].includes(id)) {
    const sh = seg(0.95, 0.025, 0.02, black, 6); sh.rotation.set(Math.PI / 2 + 0.5, 0, 0.3); sh.position.set(0.17, 0.02, 0.1); sh.userData.sheath = true; J.hips.add(sh);
  }
  return { group: g, tipLen, ranged: id === 'wpn_quincy_bow', fists: id === 'wpn_gauntlets' || id === 'wpn_arrancar_claws', dual: id === 'wpn_dual_blades', id };
}

function buildAccessory(id, J, ch, black) {
  switch (id) {
    case 'acc_glasses': { const fr = toonMat('#cfd3dc'); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.004, 4, 10), fr); r.position.set(0.045 * s, 0.13, 0.13); J.head.add(r); } break; }
    case 'acc_scarf': { const sc = seg(0.08, 0.07, 0.09, toonMat('#e6ecf2'), 10); sc.position.y = 0.1; J.neck.add(sc); const tail = box(0.08, 0.6, 0.01, toonMat('#e6ecf2')); tail.position.set(0.05, -0.2, -0.14); tail.userData.sway = true; J.chest.add(tail); break; }
    case 'acc_badge': { const b = box(0.12, 0.1, 0.01, toonMat('#f4f0e6')); b.position.set(0, 0.05, 0.12); J['upper_arm.L'].add(b); break; }
    case 'acc_pendant': { const c = ch('cloth_accent'); const v = box(0.012, 0.06, 0.008, c), h = box(0.045, 0.012, 0.008, c); v.position.set(0, 0.0, 0.15); h.position.set(0, 0.01, 0.15); J.chest.add(v, h); break; }
    case 'acc_headband': { const b = seg(0.035, 0.142, 0.142, ch('cloth_accent'), 16); b.position.y = 0.2; J.head.add(b); const t = box(0.03, 0.2, 0.008, ch('cloth_accent')); t.position.set(0.02, 0.1, -0.14); t.rotation.z = 0.3; t.userData.sway = true; J.head.add(t); break; }
    case 'acc_eyepatch': { const p = ball(0.03, black, 1.1, 1, 0.4); p.position.set(-0.045, 0.13, 0.12); J.head.add(p); const st = seg(0.012, 0.14, 0.14, black, 16); st.rotation.z = 0.35; st.position.y = 0.15; J.head.add(st); break; }
    case 'acc_wraps': { for (const s of ['L', 'R']) for (let i = 0; i < 4; i++) { const w = seg(0.03, 0.048, 0.046, toonMat('#f0ece0'), 8); w.position.y = -0.04 - i * 0.05; w.rotation.z = 0.12; J['forearm.' + s].add(w); } break; }
    case 'acc_earrings': { for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 4, 10), ch('metal')); e.position.set(0.11 * s, 0.06, 0.0); J.head.add(e); } break; }
    case 'acc_shoulder': { const g = ball(0.1, ch('metal'), 1.1, 0.6, 1.0); g.position.set(0.12, 0.05, 0); J['shoulder.L'].add(g); break; }
    case 'acc_hairpins': { for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.016, 6), ch('glow')); p.position.set(0.1, 0.2 - i * 0.03, 0.08); p.rotation.y = 0.9; J.head.add(p); } break; }
    case 'acc_choker': { const c = seg(0.025, 0.058, 0.058, black, 12); c.position.y = 0.05; J.neck.add(c); break; }
    case 'acc_gloves': { for (const s of ['L', 'R']) { const g = ball(0.05, black, 0.95, 1.0, 0.85); g.position.y = -0.03; J['hand.' + s].add(g); } break; }
    case 'acc_cape': { const c = seg(0.55, 0.2, 0.3, ch('cloth_accent'), 12, true); c.scale.z = 0.7; c.position.set(0, 0.22, -0.04); c.material = c.material.clone(); c.material.side = THREE.DoubleSide; c.userData.sway = true; J.chest.add(c); break; }
    case 'acc_hole': { const hole = new THREE.Mesh(new THREE.CircleGeometry(0.045, 14), black); hole.position.set(0, 0.04, 0.155); hole.userData.noOutline = true; J.spine.add(hole); break; }
  }
}

// ---------------- poses ----------------
// Semantic pose: arm [fwd, out, twist], fore bend, leg [fwd, out], knee bend, spine/chest/head [lean, twist, side], wrist [x,y,z]
export const POSES = {};
const P = (name, o) => (POSES[name] = o);
P('idle', { hipsY: 0, spine: [4, 0, 0], chest: [2, 0, 0], head: [0, 0, 0], armR: [10, 12, 0], foreR: 30, wristR: [-40, 0, 0], armL: [5, 10, 0], foreL: 15, legR: [5, 4], kneeR: 8, legL: [-4, 4], kneeL: 6 });
P('guard', { hipsY: -0.08, spine: [12, -20, 0], chest: [4, -10, 0], head: [-4, 25, 0], armR: [55, 20, -20], foreR: 50, wristR: [-10, 0, 40], armL: [45, -5, 0], foreL: 60, legR: [-18, 8], kneeR: 25, legL: [28, 6], kneeL: 30 });
P('run1', { hipsY: -0.04, spine: [22, 0, 0], chest: [6, 8, 0], head: [-14, -6, 0], armR: [-40, 15, 0], foreR: 70, wristR: [60, 0, 0], armL: [50, 10, 0], foreL: 80, legR: [55, 0], kneeR: 30, legL: [-35, 0], kneeL: 70 });
P('run2', { hipsY: -0.04, spine: [22, 0, 0], chest: [6, -8, 0], head: [-14, 6, 0], armR: [45, 15, 0], foreR: 70, wristR: [60, 0, 0], armL: [-40, 10, 0], foreL: 80, legR: [-35, 0], kneeR: 70, legL: [55, 0], kneeL: 30 });
P('dash', { hipsY: -0.15, spine: [40, 0, 0], chest: [10, 0, 0], head: [-30, 0, 0], armR: [-60, 25, 0], foreR: 20, wristR: [80, 0, 0], armL: [-50, 25, 0], foreL: 20, legR: [40, 0], kneeR: 80, legL: [-50, 0], kneeL: 40 });
P('air', { hipsY: 0, spine: [10, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], armR: [30, 30, 0], foreR: 40, wristR: [-30, 0, 0], armL: [20, 30, 0], foreL: 40, legR: [50, 5], kneeR: 90, legL: [10, 5], kneeL: 50 });
P('fall', { hipsY: 0, spine: [-5, 0, 0], chest: [0, 0, 0], head: [10, 0, 0], armR: [20, 60, 0], foreR: 20, wristR: [-30, 0, 0], armL: [20, 60, 0], foreL: 20, legR: [20, 5], kneeR: 30, legL: [-10, 5], kneeL: 40 });
P('land', { hipsY: -0.3, spine: [30, 0, 0], chest: [10, 0, 0], head: [-20, 0, 0], armR: [20, 40, 0], foreR: 40, wristR: [-20, 0, 0], armL: [20, 40, 0], foreL: 40, legR: [60, 10], kneeR: 100, legL: [-10, 10], kneeL: 110 });
P('hit', { hipsY: -0.06, spine: [-20, 10, 0], chest: [-10, 0, 0], head: [-25, 0, 10], armR: [-10, 30, 0], foreR: 20, wristR: [0, 0, 0], armL: [-10, 30, 0], foreL: 20, legR: [-10, 5], kneeR: 20, legL: [15, 5], kneeL: 20 });
P('down', { hipsY: -0.75, spine: [-80, 0, 0], chest: [0, 0, 0], head: [10, 0, 0], armR: [0, 70, 0], foreR: 10, wristR: [0, 0, 0], armL: [0, 70, 0], foreL: 10, legR: [80, 10], kneeR: 10, legL: [80, 10], kneeL: 10 });
P('taunt', { hipsY: 0, spine: [-8, 10, 0], chest: [-4, 10, 0], head: [-10, -10, 8], armR: [40, 60, 0], foreR: 90, wristR: [-60, 0, 0], armL: [0, 20, 0], foreL: 120, legR: [5, 10], kneeR: 0, legL: [-5, 10], kneeL: 0 });
P('cast', { hipsY: -0.05, spine: [8, -25, 0], chest: [0, -15, 0], head: [0, 30, 0], armR: [10, 15, 0], foreR: 30, wristR: [-20, 0, 0], armL: [90, 0, 0], foreL: 0, legR: [-15, 8], kneeR: 15, legL: [20, 6], kneeL: 18 });
P('charge', { hipsY: -0.12, spine: [20, 0, 0], chest: [8, 0, 0], head: [-10, 0, 0], armR: [20, 50, 0], foreR: 60, wristR: [-60, 0, 0], armL: [20, 50, 0], foreL: 60, legR: [20, 18], kneeR: 45, legL: [-5, 18], kneeL: 45 });
P('release', { hipsY: -0.02, spine: [-12, 0, 0], chest: [-10, 0, 0], head: [-20, 0, 0], armR: [150, 10, 0], foreR: 10, wristR: [-10, 0, 0], armL: [20, 40, 0], foreL: 30, legR: [0, 14], kneeR: 0, legL: [0, 14], kneeL: 0 });
// sword swings (right hand); wristR aims the blade
P('s1a', { hipsY: -0.08, spine: [14, -40, 0], chest: [4, -20, 0], head: [0, 50, 0], armR: [80, 60, -50], foreR: 70, wristR: [0, 30, 40], armL: [30, -10, 0], foreL: 70, legR: [-15, 8], kneeR: 25, legL: [28, 6], kneeL: 30 });
P('s1b', { hipsY: -0.12, spine: [16, 35, 0], chest: [6, 20, 0], head: [0, -40, 0], armR: [70, -30, 40], foreR: 10, wristR: [10, -20, -60], armL: [20, 30, 0], foreL: 70, legR: [-20, 8], kneeR: 30, legL: [35, 6], kneeL: 35 });
P('s2a', { hipsY: -0.08, spine: [12, 40, 0], chest: [4, 20, 0], head: [0, -40, 0], armR: [60, -40, 30], foreR: 60, wristR: [0, -40, -60], armL: [30, 30, 0], foreL: 70, legR: [-15, 8], kneeR: 25, legL: [28, 6], kneeL: 30 });
P('s2b', { hipsY: -0.12, spine: [18, -40, 0], chest: [6, -20, 0], head: [0, 40, 0], armR: [80, 70, -30], foreR: 10, wristR: [-10, 20, 60], armL: [20, -10, 0], foreL: 70, legR: [-20, 8], kneeR: 30, legL: [35, 6], kneeL: 35 });
P('s3a', { hipsY: -0.04, spine: [-10, -10, 0], chest: [-10, 0, 0], head: [-10, 10, 0], armR: [170, 20, 0], foreR: 40, wristR: [-60, 0, 0], armL: [150, -10, 0], foreL: 50, legR: [-15, 8], kneeR: 10, legL: [20, 6], kneeL: 15 });
P('s3b', { hipsY: -0.2, spine: [40, 0, 0], chest: [10, 0, 0], head: [-30, 0, 0], armR: [60, 10, 0], foreR: 0, wristR: [20, 0, 0], armL: [50, -10, 0], foreL: 20, legR: [-25, 8], kneeR: 40, legL: [45, 6], kneeL: 50 });
P('s4a', { hipsY: -0.15, spine: [10, -70, 0], chest: [0, -30, 0], head: [0, 70, 0], armR: [90, 80, -70], foreR: 30, wristR: [0, 40, 60], armL: [40, -40, 0], foreL: 50, legR: [-25, 12], kneeR: 45, legL: [35, 10], kneeL: 45 });
P('s4b', { hipsY: -0.22, spine: [22, 70, 0], chest: [8, 30, 0], head: [0, -60, 0], armR: [90, -60, 60], foreR: 0, wristR: [0, -50, -80], armL: [30, 50, 0], foreL: 50, legR: [-30, 12], kneeR: 50, legL: [45, 10], kneeL: 50 });
P('lunge', { hipsY: -0.25, spine: [35, -10, 0], chest: [10, -10, 0], head: [-30, 10, 0], armR: [90, 0, 0], foreR: 0, wristR: [90, 0, 0], armL: [-30, 30, 0], foreL: 20, legR: [-40, 6], kneeR: 20, legL: [70, 6], kneeL: 80 });
P('launchA', { hipsY: -0.3, spine: [35, 20, 0], chest: [10, 10, 0], head: [-20, -10, 0], armR: [20, 30, 40], foreR: 20, wristR: [60, 0, -40], armL: [30, 10, 0], foreL: 60, legR: [-10, 10], kneeR: 70, legL: [50, 10], kneeL: 90 });
P('launchB', { hipsY: 0.05, spine: [-15, -10, 0], chest: [-10, 0, 0], head: [-25, 0, 0], armR: [175, 10, 0], foreR: 0, wristR: [-80, 0, 0], armL: [40, 30, 0], foreL: 60, legR: [0, 8], kneeR: 10, legL: [20, 8], kneeL: 30 });
P('heavyA', { hipsY: -0.1, spine: [-10, -60, 0], chest: [-6, -30, 0], head: [0, 60, 0], armR: [150, 80, -40], foreR: 50, wristR: [-30, 0, 70], armL: [120, -10, 0], foreL: 60, legR: [-20, 10], kneeR: 30, legL: [30, 8], kneeL: 35 });
P('heavyB', { hipsY: -0.28, spine: [45, 30, 0], chest: [12, 10, 0], head: [-30, -20, 0], armR: [40, -10, 20], foreR: 0, wristR: [50, 0, -30], armL: [40, 10, 0], foreL: 30, legR: [-35, 10], kneeR: 55, legL: [55, 10], kneeL: 65 });
P('plunge', { hipsY: 0, spine: [30, 0, 0], chest: [10, 0, 0], head: [-20, 0, 0], armR: [40, 0, 0], foreR: 0, wristR: [120, 0, 0], armL: [40, 0, 0], foreL: 0, legR: [30, 5], kneeR: 60, legL: [10, 5], kneeL: 60 });
P('rave', { hipsY: 0, spine: [10, 0, 50], chest: [0, 0, 20], head: [0, 0, -30], armR: [90, 90, 0], foreR: 0, wristR: [0, 90, 0], armL: [20, 60, 0], foreL: 40, legR: [70, 0], kneeR: 100, legL: [30, 0], kneeL: 100 });
P('bowDraw', { hipsY: -0.04, spine: [5, -60, 0], chest: [0, -30, 0], head: [0, 80, 0], armR: [90, -10, 0], foreR: 120, wristR: [0, 0, 0], armL: [90, 0, 0], foreL: 0, legR: [-15, 14], kneeR: 15, legL: [15, 14], kneeL: 15 });
P('bowLoose', { hipsY: -0.04, spine: [5, -60, 0], chest: [-4, -30, 0], head: [0, 80, 0], armR: [95, 40, 0], foreR: 40, wristR: [0, 0, 0], armL: [90, 0, 0], foreL: 0, legR: [-15, 14], kneeR: 15, legL: [15, 14], kneeL: 15 });
P('punchA', { hipsY: -0.1, spine: [10, -30, 0], chest: [0, -15, 0], head: [0, 30, 0], armR: [40, 20, 0], foreR: 110, wristR: [0, 0, 0], armL: [70, 0, 0], foreL: 80, legR: [-20, 10], kneeR: 30, legL: [30, 8], kneeL: 30 });
P('punchB', { hipsY: -0.12, spine: [18, 30, 0], chest: [6, 20, 0], head: [-6, -30, 0], armR: [90, 0, 0], foreR: 0, wristR: [0, 0, 0], armL: [30, 20, 0], foreL: 110, legR: [-25, 10], kneeR: 40, legL: [40, 8], kneeL: 30 });
P('kick', { hipsY: 0, spine: [-25, 40, 0], chest: [-10, 0, 0], head: [10, -30, 0], armR: [20, 50, 0], foreR: 70, wristR: [0, 0, 0], armL: [20, 50, 0], foreL: 70, legR: [100, 0], kneeR: 0, legL: [-5, 10], kneeL: 10 });

function v3(a) { return a || [0, 0, 0]; }
export function applyPose(char, pose) {
  const J = char.joints;
  const set = (j, x, y, z) => j.rotation.set(D(x), D(y), D(z), 'YXZ');
  J.hips.position.y = (char.hipsBase || 0.95) + (pose.hipsY || 0);
  const hr = v3(pose.hipsRot); set(J.hips, hr[0], hr[1], hr[2]);
  const sp = v3(pose.spine); set(J.spine, sp[0], sp[1], sp[2]);
  const chs = v3(pose.chest); set(J.chest, chs[0], chs[1], chs[2]);
  const hd = v3(pose.head); set(J.head, hd[0], hd[1], hd[2]);
  for (const s of ['L', 'R']) {
    const sign = s === 'L' ? 1 : -1;
    const a = v3(pose['arm' + s]);
    set(J['upper_arm.' + s], -a[0], a[2] * sign, a[1] * sign);
    set(J['forearm.' + s], -(pose['fore' + s] || 0), 0, 0);
    const l = pose['leg' + s] || [0, 0];
    set(J['thigh.' + s], -l[0], 0, l[1] * sign);
    set(J['shin.' + s], pose['knee' + s] || 0, 0, 0);
    J['foot.' + s].rotation.set(D(-(pose['knee' + s] || 0) * 0.3 + (l[0] * 0.3)), 0, 0);
  }
  const w = pose.wristR || [0, 0, 0];
  // the grip: blade points forward (-Z of weapon group) when arm hangs; base -90 tilts it forward
  J['hand.R'].rotation.set(D(-90 + w[0]), D(w[1]), D(w[2]), 'XYZ');
  J['hand.L'].rotation.set(D(-90), 0, 0);
}

export function lerpPose(a, b, t) {
  const o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k] ?? (Array.isArray(b[k]) ? b[k].map(() => 0) : 0), y = b[k] ?? (Array.isArray(a[k]) ? a[k].map(() => 0) : 0);
    o[k] = Array.isArray(x) ? x.map((v, i) => v + ((y[i] ?? 0) - v) * t) : x + (y - x) * t;
  }
  return o;
}

// Sample a keyframe track: [[frame, poseName], ...]; `stepped` holds poses on 2s for the anime staccato.
export function sampleTrack(track, f, stepped = true) {
  if (stepped) f = Math.floor(f / 2) * 2;
  let i = 0; while (i < track.length - 1 && track[i + 1][0] <= f) i++;
  const [fa, pa] = track[i]; const nx = track[Math.min(i + 1, track.length - 1)];
  if (nx === track[i] || nx[0] === fa) return POSES[pa];
  const t = Math.min(1, (f - fa) / (nx[0] - fa));
  const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  return lerpPose(POSES[pa], POSES[nx[1]], e);
}

export function setFace(char, face) {
  if (char.face === face) return; char.face = face;
  char.root.traverse((o) => {
    if (o.userData.brow) o.rotation.z = (face === 'angry' || face === 'release' ? 0.45 : face === 'hurt' ? -0.35 : -0.15) * o.userData.brow;
    if (o.userData.iris) o.scale.set(face === 'shock' ? 0.5 : 1, face === 'shock' ? 0.6 : 1.3, 1);
    if (o.userData.mouth) o.scale.set(face === 'shout' || face === 'release' ? 1.4 : 1, face === 'shout' || face === 'release' ? 6 : 1, 1);
  });
}

export function setRim(char, color, strength) {
  for (const m of Object.values(char.mats)) { if (m.userData.rim) { m.userData.rim.value.set(color); m.userData.rimStrength.value = strength; } }
}

export function recolor(char, key, value) {
  char.custom.colors[key] = value;
  const m = char.mats[key]; if (m) { m.color.set(value); if (key === 'glow') m.emissive?.set(value); }
}
