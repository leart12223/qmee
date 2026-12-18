// Character creator: race → body → look → colours → weapon → power (spirit quiz).
// Every option is free to combine — a Quincy with a hollow mask, an Arrancar in a
// haori, etc. The quiz generates the player's own Zanpakutō / Schrift / Resurrección.
import * as THREE from 'three';
import { inkWipe, initInk } from './ui/ink.js';
import { R, toonMat } from './render.js';
import { World } from './world.js';
import { buildCharacter, applyPose, POSES, lerpPose, OPTIONS, defaultCustom, DEFAULT_COLORS, setFace, charactersReady, VRM_MODELS, vrmIdFor } from './character.js';
import { RACE_INFO } from './data.js';
import { sfxPlay } from './audio.js';
const VRM_LABEL = { vrm_m_short: 'Short Cut', vrm_m_spiky: 'Flame Spikes', vrm_m_wild: 'Wild Spikes', vrm_m_swept: 'Swept', vrm_f_braid: 'Braid', vrm_f_twin: 'Twin Tails', vrm_f_curly: 'Curls', vrm_f_bob: 'Bob' };

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];

export const ELEMENTS = {
  fire: { name: 'Fire', kanji: '炎', color: '#ff5a2a' }, ice: { name: 'Ice', kanji: '氷', color: '#9fe6ff' }, lightning: { name: 'Lightning', kanji: '雷', color: '#ffe34a' },
  wind: { name: 'Wind', kanji: '風', color: '#b8ffd8' }, earth: { name: 'Earth', kanji: '地', color: '#c49a6c' }, gravity: { name: 'Gravity', kanji: '重', color: '#8a5cff' },
  space: { name: 'Space', kanji: '空', color: '#7a7aff' }, illusion: { name: 'Illusion', kanji: '幻', color: '#ff9af0' }, shadow: { name: 'Shadow', kanji: '影', color: '#6a4aa0' },
  poison: { name: 'Poison', kanji: '毒', color: '#9aff5a' }, sound: { name: 'Sound', kanji: '響', color: '#ffd0a0' }, time: { name: 'Time', kanji: '時', color: '#e0e0ff' },
  spirit: { name: 'Pure Reiatsu', kanji: '霊', color: '#7fd0ff' },
};

// ---- original names in the Bleach naming style (not canon characters' weapons) ----
const SR_NAMES = {
  fire: [['Hōenmaru', '焔丸', 'Flame Circle'], ['Akagarasu', '赤烏', 'Crimson Crow'], ['Shakuyōki', '灼陽鬼', 'Scorching Sun Demon']],
  ice: [['Sekkasō', '雪華葬', 'Snow-Flower Burial'], ['Tōgetsu', '凍月', 'Frozen Moon'], ['Shimobashira', '霜柱', 'Frost Pillar']],
  lightning: [['Raijinmaru', '雷迅丸', 'Swift Thunder'], ['Inazuma Ōji', '稲妻王子', 'Lightning Prince'], ['Narukami', '鳴神', 'Roaring God']],
  wind: [['Kazenagi', '風薙', 'Wind Reaper'], ['Hayatemaru', '疾風丸', 'Gale Circle'], ['Tsumujikaze', '旋風', 'Whirlwind']],
  earth: [['Iwakudaki', '岩砕', 'Rock Crusher'], ['Daichimaru', '大地丸', 'Great Earth'], ['Gankutsuō', '岩窟王', 'King of the Cavern']],
  gravity: [['Omokage', '重影', 'Heavy Shadow'], ['Jūryūmaru', '重流丸', 'Weight Current'], ['Tenchū', '天墜', 'Heaven Falls']],
  space: [['Sorasaki', '空裂', 'Sky Tear'], ['Kūkanmaru', '空間丸', 'Space Circle'], ['Hazama', '狭間', 'The Gap Between']],
  illusion: [['Kagerō', '陽炎', 'Heat Haze'], ['Utsusemi', '空蝉', 'Empty Shell'], ['Maboroshi', '幻', 'Phantom']],
  shadow: [['Kurohebi', '黒蛇', 'Black Serpent'], ['Yamigarasu', '闇烏', 'Darkness Crow'], ['Kageoni', '影鬼', 'Shadow Oni']],
  poison: [['Dokuhana', '毒花', 'Poison Flower'], ['Mushibami', '蝕', 'Corrosion'], ['Ashigumo', '葦蜘蛛', 'Reed Spider']],
  sound: [['Hibikimaru', '響丸', 'Echo Circle'], ['Suzunari', '鈴鳴', 'Bell Toll'], ['Kotodama', '言霊', 'Word Spirit']],
  time: [['Tokikaze', '時風', 'Time Wind'], ['Kokuin', '刻印', 'Carved Moment'], ['Hourōmaru', '刻狼丸', 'Hour Wolf']],
  spirit: [['Tsukiyomaru', '月詠丸', 'Moon Reader'], ['Kirisame', '霧雨', 'Drizzle'], ['Shinsōmaru', '真相丸', 'True Form']],
};
const SR_COMMAND = { fire: 'Burn to cinders', ice: 'Freeze the heavens', lightning: 'Roar', wind: 'Howl', earth: 'Shatter', gravity: 'Kneel', space: 'Fold', illusion: 'Deceive', shadow: 'Swallow', poison: 'Wither', sound: 'Ring out', time: 'Stand still', spirit: 'Awaken' };
const SR_BANKAI = { fire: ['Gōen Tenshō', '業炎天昇'], ice: ['Hyōketsu Shōgun', '氷結将軍'], lightning: ['Raitei Kōmyō', '雷帝光明'], wind: ['Tenkū Arashi', '天空嵐'], earth: ['Daichi Hōkai', '大地崩壊'], gravity: ['Jūten Kōrin', '重天降臨'], space: ['Kokū Danzetsu', '虚空断絶'], illusion: ['Mugen Kyōka', '夢幻鏡華'], shadow: ['Kokuei Tengoku', '黒影天獄'], poison: ['Shiki Kyōen', '死棘饗宴'], sound: ['Hibiki Banshō', '響万鐘'], time: ['Jikū Tōketsu', '時空凍結'], spirit: ['Shin Getsurin', '真月輪'] };
const Q_SCHRIFT = { fire: ['F', 'The Furnace'], ice: ['W', 'The Winter'], lightning: ['V', 'The Voltage'], wind: ['G', 'The Gale'], earth: ['E', 'The Earthquake'], gravity: ['O', 'The Overweight'], space: ['S', 'The Span'], illusion: ['M', 'The Mirage'], shadow: ['N', 'The Nightfall'], poison: ['P', 'The Plague'], sound: ['R', 'The Resonance'], time: ['H', 'The Hour'], spirit: ['L', 'The Light'] };
const Q_VOLL = { fire: 'Flammenkrone', ice: 'Frostkönig', lightning: 'Donnerengel', wind: 'Sturmflügel', earth: 'Erdbeben', gravity: 'Schwermut', space: 'Weltriss', illusion: 'Trugbild', shadow: 'Nachtschwinge', poison: 'Pestträger', sound: 'Glockenspiel', time: 'Uhrwerk', spirit: 'Lichtkranz' };
const H_ASPECT = ['Solitude', 'Nihilism', 'Arrogance', 'Intoxication', 'Greed', 'Despair', 'Sacrifice', 'Madness', 'Destruction', 'Rage'];
const H_ANIMAL = { fire: ['Phoenix', 'Fénix'], ice: ['Wolf', 'Lobo'], lightning: ['Jaguar', 'Jaguar'], wind: ['Hawk', 'Halcón'], earth: ['Ram', 'Carnero'], gravity: ['Bull', 'Toro'], space: ['Moth', 'Polilla'], illusion: ['Chameleon', 'Camaleón'], shadow: ['Bat', 'Murciélago'], poison: ['Scorpion', 'Escorpión'], sound: ['Owl', 'Búho'], time: ['Serpent', 'Serpiente'], spirit: ['Panther', 'Pantera'] };
const H_COMMAND = { fire: ['Arde', 'Burn'], ice: ['Congela', 'Freeze'], lightning: ['Truena', 'Thunder'], wind: ['Sopla', 'Blow'], earth: ['Aplasta', 'Crush'], gravity: ['Cae', 'Fall'], space: ['Desgarra', 'Tear'], illusion: ['Engaña', 'Deceive'], shadow: ['Devora', 'Devour'], poison: ['Pudre', 'Rot'], sound: ['Aúlla', 'Howl'], time: ['Detente', 'Halt'], spirit: ['Despierta', 'Awaken'] };
const H_RES = { fire: 'Llama Eterna', ice: 'Invierno Rey', lightning: 'Rayo Cazador', wind: 'Viento Sangriento', earth: 'Montaña Rota', gravity: 'Peso del Cielo', space: 'Grieta Sin Fin', illusion: 'Espejo Falso', shadow: 'Noche Hambrienta', poison: 'Veneno Dulce', sound: 'Grito Lejano', time: 'Reloj Muerto', spirit: 'Alma Desnuda' };

export function generatePower(race, element, seed = Math.random) {
  const el = ELEMENTS[element] ? element : 'spirit';
  const E = ELEMENTS[el];
  if (race === 'soul_reaper') {
    const [nm, kj, tr] = pick(SR_NAMES[el], seed); const [bk, bkk] = SR_BANKAI[el];
    return { element: el, color: E.color, spiritName: nm, spiritKanji: kj, spiritTranslation: tr, command: SR_COMMAND[el], releaseLine: `${SR_COMMAND[el]}, ${nm}!`, shikaiName: nm, bankaiName: bk, bankaiKanji: bkk, ultName: bk.split(' ')[0] + ' — Final Form', archetype: ['melee', 'kido', 'hybrid'][Math.floor(seed() * 3)] };
  }
  if (race === 'quincy') {
    const [L, title] = Q_SCHRIFT[el];
    return { element: el, color: E.color, schrift: L, schriftTitle: title, spiritName: `${L} — ${title}`, spiritKanji: '聖文字', vollName: Q_VOLL[el], releaseLine: `Vollständig: ${Q_VOLL[el]}!`, shikaiName: 'Letzt Stil', bankaiName: Q_VOLL[el], ultName: 'Sklaverei' };
  }
  const [an, anEs] = H_ANIMAL[el]; const [cmd, cmdEn] = H_COMMAND[el]; const res = H_RES[el];
  const aspect = pick(H_ASPECT, seed);
  return { element: el, color: E.color, aspect, animal: an, spiritName: res, spiritKanji: '帰刃', command: cmd, commandEn: cmdEn, releaseLine: `${cmd}, ${res}!`, shikaiName: res, bankaiName: res + ': Segunda Etapa', animalEs: anEs, ultName: 'Cero Oscuras', espadaNumber: 1 + Math.floor(seed() * 10) };
}

const QUIZ = [
  { q: 'An enemy blocks the only road home. You…', a: [['Cut straight through.', { fire: 2, lightning: 1 }], ['Wait until they make a mistake.', { ice: 2, time: 1 }], ['Make them believe the road was elsewhere.', { illusion: 2, space: 1 }], ['Bury the road and them with it.', { earth: 2, gravity: 1 }]] },
  { q: 'What do you fear most?', a: [['Being alone.', { shadow: 2, sound: 1 }], ['Being powerless.', { gravity: 2, fire: 1 }], ['Being forgotten.', { time: 2, wind: 1 }], ['Losing control.', { poison: 2, lightning: 1 }]] },
  { q: 'Pick the night sky over Karakura.', a: [['A full white moon.', { ice: 1, spirit: 2 }], ['Thunderclouds.', { lightning: 2, wind: 1 }], ['No stars at all.', { shadow: 2, space: 1 }], ['A blood-red horizon.', { fire: 2, poison: 1 }]] },
  { q: 'Your spirit calls your name. It sounds like…', a: [['A bell.', { sound: 3 }], ['Rushing wind.', { wind: 3 }], ['A whisper behind you.', { illusion: 2, shadow: 1 }], ['A clock that has stopped.', { time: 3 }]] },
  { q: 'Why do you fight?', a: [['To protect someone.', { spirit: 2, earth: 1 }], ['To prove I am the strongest.', { fire: 1, gravity: 2 }], ['Because I have to survive.', { poison: 1, wind: 1, lightning: 1 }], ['To find out what I am.', { space: 2, illusion: 1 }]] },
];

// ---------------- the creator screen ----------------
// A step-by-step studio: each step has its own camera framing, pose and backdrop mood;
// steps slide in, race changes flash and burst, the spirit dialogue ends in a reveal.
const SW = {
  skin: ['#fbe6d6', '#f2cdb0', '#e8bf9c', '#d9a682', '#c48a66', '#a86e4e', '#8a5236', '#6a3c28', '#ece6ee', '#cfd8e2'],
  hair: ['#14131a', '#2c2230', '#5a3a24', '#8a5a32', '#c8a060', '#f0e0b0', '#e8e8f0', '#9aa0b0', '#ff8a1a', '#d02a2a', '#ff6aa8', '#a050ff', '#3a5aff', '#5fb6ff', '#2a9a6a', '#7aff9a'],
  eye: ['#5a3a22', '#2a4a7a', '#18d0c0', '#3a8a3a', '#9a2a2a', '#d8a020', '#7a4ab0', '#1a1a1e', '#a0a8b8', '#ff3a5a', '#ffd24a', '#40e0ff'],
  cloth: ['#0e0d12', '#2c2b3c', '#1f2a4a', '#4a1f2a', '#2a3a2a', '#3a3036', '#f4f0e6', '#e4e8f2', '#c8c0b0', '#a3121b', '#2a6fd8', '#d8a020', '#5a3a6a', '#1a6a6a'],
  glow: ['#7fd0ff', '#8fe3ff', '#ff2a4a', '#ff5a2a', '#ffe34a', '#5aff9a', '#8a5cff', '#ff9af0', '#ffffff', '#ffb020', '#40e0ff', '#c0ff40'],
  mask_bone: ['#f1ecdf', '#ffffff', '#e0d4c0', '#d8e0e8', '#2a2a30'],
  metal: ['#c9ccd6', '#e8e8f0', '#d8b860', '#8a8a96', '#2a2a30', '#b87a4a'],
};
const NAMES = {
  soul_reaper: [['Amagai', 'Kuzuryū', 'Hanadate', 'Shirasagi', 'Kurobane', 'Tsukishiro', 'Minazuki', 'Hiwada', 'Kagari', 'Asagiri'], ['Ren', 'Sora', 'Kaito', 'Akane', 'Shizuku', 'Jin', 'Yukimi', 'Haru', 'Tōya', 'Rin', 'Kaede', 'Itsuki']],
  quincy: [['Vogel', 'Lindqvist', 'Adler', 'Reinhardt', 'Weiss', 'Falke', 'Sommer', 'Hartmann', 'Engel', 'Brandt'], ['Lukas', 'Elise', 'Konrad', 'Mira', 'Felix', 'Ilse', 'Jonas', 'Greta', 'Emil', 'Lena']],
  hollow: [['Ruina', 'Ceniza', 'Lobo', 'Navaja', 'Ocaso', 'Abismo', 'Espina', 'Sombra', 'Fuego', 'Huesos'], ['Vega', 'Dante', 'Lucía', 'Marco', 'Inés', 'Tadeo', 'Alba', 'Ciro', 'Noa', 'Iker']],
};
const randName = (r) => { const [a, b] = NAMES[r]; return r === 'soul_reaper' ? `${pick(a)} ${pick(b)}` : `${pick(b)} ${pick(a)}`; };
const RACE_COPY = {
  soul_reaper: ['Guardian of the cycle of souls.', 'Zanpakutō and Kidō. Shikai, then Bankai.'],
  quincy: ['Human archer who destroys Hollows.', 'Reishi bow and Blut. Letzt Stil, then Vollständig.'],
  hollow: ['A Hollow that tore off its mask.', 'Cero and Sonído. Resurrección, then Segunda Etapa.'],
};
const STEPS = [
  { id: 'origin', t: 'Origin', cam: 'full', pose: 'taunt' },
  { id: 'body', t: 'Body', cam: 'full', pose: 'idle' },
  { id: 'face', t: 'Face', cam: 'face', pose: 'idle' },
  { id: 'hair', t: 'Hair', cam: 'upper', pose: 'idle' },
  { id: 'outfit', t: 'Outfit', cam: 'full', pose: 'idle' },
  { id: 'colours', t: 'Colours', cam: 'upper', pose: 'idle' },
  { id: 'weapon', t: 'Weapon', cam: 'full', pose: 'guard' },
  { id: 'spirit', t: 'Spirit', cam: 'full', pose: 'cast' },
  { id: 'name', t: 'Name', cam: 'full', pose: 'taunt' },
];

const STEP_KJ = { origin: '魂', body: '体', face: '顔', hair: '髪', outfit: '装', colours: '色', weapon: '刃', spirit: '霊', name: '名' };
const BG_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }';
const BG_FRAG = `uniform float t; uniform vec3 c1; uniform vec3 c2; uniform float dim; uniform vec2 ctr; uniform float aspect; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 p = vUv - ctr; p.x *= aspect; float r = length(p); float a = atan(p.y, p.x);
  vec3 col = mix(c1 * 0.75, vec3(0.012, 0.01, 0.025), smoothstep(0.02, 0.62, r));
  col = mix(col, c2 * 0.35, smoothstep(0.35, 1.2, r) * 0.6);
  float rays = smoothstep(0.55, 1.0, sin(a * 18.0 + t * 0.25)) * (0.10 + 0.06 * sin(t * 0.7 + a * 3.0));
  col += c1 * rays * smoothstep(0.05, 0.4, r) * (1.0 - smoothstep(0.6, 1.4, r));
  // speed-ink streaks drifting upward
  col *= 1.0 - dim * 0.8;
  gl_FragColor = vec4(col, 1.0);
}`;

export function openCreator(onDone, preset) {
  initInk();
  const ui = document.getElementById('ui');
  let C = preset ? JSON.parse(JSON.stringify(preset)) : defaultCustom('soul_reaper');
  C.face = { ...defaultCustom(C.race).face, ...(C.face || {}) }; C.shape = { ...defaultCustom(C.race).shape, ...(C.shape || {}) };
  if (!preset) C.name = randName(C.race);
  let step = 0, quizI = 0, scores = {}, colCh = 'hair', reveal = 0;
  const root = document.createElement('div'); root.id = 'creator'; root.className = 'screen';
  root.innerHTML = `<div class="stagearea"><div class="stepkj"></div><div class="drag"></div><div class="plate"><b></b><span></span></div><div class="flash"></div></div>
    <div class="rail">${STEPS.map((s, i) => `<button class="pip" data-step="${i}"><i>${i + 1}</i><span>${s.t}</span></button>`).join('')}</div>
    <div class="sheet"><div class="sh"><div class="stitle"><small></small><b></b></div><button class="ghost" id="cRand" title="Randomise">⟳</button></div>
    <div class="content"></div>
    <div class="foot"><button class="back" id="cBack">◀</button><button class="go" id="cNext"><span>Next</span> ▶</button></div></div>`;
  ui.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const content = $('.content');

  // ---- studio: hidden world, shader backdrop, pedestal, reishi motes ----
  const saved = { bg: R.scene.background, fog: R.scene.fog, wv: World.group ? World.group.visible : true };
  if (World.group) World.group.visible = false; R.scene.fog = null; R.scene.background = null;
  const stage = new THREE.Group(); R.scene.add(stage);
  const bgU = { t: { value: 0 }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, dim: { value: 0 }, ctr: { value: new THREE.Vector2(0.5, 0.55) }, aspect: { value: 1 } };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: bgU, vertexShader: BG_VERT, fragmentShader: BG_FRAG, depthWrite: false, depthTest: false }));
  bg.frustumCulled = false; bg.renderOrder = -10; bg.userData.noOutline = true; stage.add(bg);
  const tgtC1 = new THREE.Color(), tgtC2 = new THREE.Color();
  const key = new THREE.DirectionalLight('#fff3e6', 1.5); key.position.set(2, 4, 5); stage.add(key);
  const rimL = new THREE.DirectionalLight('#ffffff', 1.1); rimL.position.set(-3, 2.5, -4); stage.add(rimL);
  const hemi = new THREE.HemisphereLight('#ffffff', '#3a3450', 0.8); stage.add(hemi);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.18, 48), toonMat('#17111f')); ped.position.y = -0.09; stage.add(ped);
  const ringM = new THREE.Mesh(new THREE.RingGeometry(1.16, 1.24, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true })); ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.006; stage.add(ringM);
  const burstM = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); burstM.rotation.x = -Math.PI / 2; burstM.position.y = 0.02; stage.add(burstM);
  const NM = 90, mg = new THREE.BufferGeometry(), mp = new Float32Array(NM * 3); for (let i = 0; i < NM; i++) { const a = Math.random() * 6.28, r = 0.4 + Math.random() * 1.6; mp.set([Math.cos(a) * r, Math.random() * 3, Math.sin(a) * r - 0.4], i * 3); }
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.035, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })); stage.add(motes);

  let char = null, spin = -0.35, drag = null, poseFrom = POSES.idle, poseTo = POSES.taunt, poseK = 1, T = 0, pop = 0;
  const dragEl = $('.drag');
  dragEl.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, s: spin }; dragEl.setPointerCapture(e.pointerId); });
  dragEl.addEventListener('pointermove', (e) => { if (drag) spin = drag.s + (e.clientX - drag.x) * 0.012; });
  dragEl.addEventListener('pointerup', () => (drag = null)); dragEl.addEventListener('pointercancel', () => (drag = null));
  const setMood = () => { tgtC1.set(RACE_INFO[C.race].color).multiplyScalar(0.55); tgtC2.set(C.colors.glow); };
  const rebuild = (fx) => {
    const yaw = char ? char.root.rotation.y : spin;
    if (char) stage.remove(char.root); char = buildCharacter(C); char.root.rotation.y = yaw; stage.add(char.root);
    ringM.material.color.set(C.colors.glow); rimL.color.set('#ffffff').lerp(new THREE.Color(C.colors.glow), 0.35); motes.material.color.set(C.colors.glow); setMood();
    applyPose(char, lerpPose(poseFrom, poseTo, poseK));
    pop = fx === 'big' ? 1 : 0.5;
    if (fx === 'big') { burstM.material.color.set(C.colors.glow); burstM.scale.setScalar(0.4); burstM.material.opacity = 1; const f = $('.flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  };
  const plate = () => { $('.plate b').textContent = C.name || 'Nameless'; $('.plate span').textContent = RACE_INFO[C.race].name + (C.power ? ' · ' + C.power.spiritName : ''); $('.plate span').style.background = RACE_INFO[C.race].color; };

  // ---- camera framing per step ----
  const cam = R.camera; const camPos = new THREE.Vector3(0, 1.1, 6), camLook = new THREE.Vector3(0, 1, 0); let camInit = false;
  const frame = () => {
    const W = innerWidth, H = innerHeight, mob = W < 760; const h = C.height || 1;
    const kind = STEPS[step].cam; const fov = 30; const tn = Math.tan((fov * Math.PI) / 360);
    const visH = mob ? 0.4 : 1, visW = mob ? 1 : (W - Math.min(440, W * 0.42)) / W;
    let fitH = 2.3 * h, cy = 1.02 * h;
    if (kind === 'upper') { fitH = 1.15 * h; cy = 1.4 * h; }
    if (kind === 'face') { fitH = 0.7 * h; cy = 1.58 * h * (0.94 + 0.06 * (C.shape?.legs || 1)); }
    if (reveal > 0 && STEPS[step].id === 'spirit') { fitH = 2.6 * h; cy = 1.15 * h; }
    const d = Math.max(fitH / visH / (2 * tn), (fitH * 0.7) / visW / (2 * tn * (W / H)));
    return { pos: new THREE.Vector3(0, cy + (kind === 'face' ? 0.02 : 0.08), d), look: new THREE.Vector3(0, cy, 0), fov, mob, W, H };
  };
  const tick = (dt) => {
    T += dt; bgU.t.value = T;
    if (!drag) spin += dt * (STEPS[step].cam === 'face' ? 0 : 0.22);
    if (STEPS[step].cam === 'face' && !drag) spin += (Math.round(spin / (Math.PI * 2)) * Math.PI * 2 - 0.25 - spin) * Math.min(1, dt * 3);
    if (char) {
      char.root.rotation.y = spin; poseK = Math.min(1, poseK + dt * 3.2);
      const base = lerpPose(poseFrom, poseTo, 1 - (1 - poseK) ** 3);
      applyPose(char, poseTo === POSES.idle ? lerpPose(base, POSES.guard, (Math.sin(T * 1.8) + 1) * 0.05) : base);
      pop = Math.max(0, pop - dt * 3); const sc = (C.height || 1) * (1 + Math.sin(pop * Math.PI) * 0.035); char.root.scale.setScalar(sc);
    }
    burstM.scale.multiplyScalar(1 + dt * 3.5); burstM.material.opacity = Math.max(0, burstM.material.opacity - dt * 1.6);
    ringM.material.opacity = 0.65 + Math.sin(T * 3) * 0.25;
    const a = mg.attributes.position; for (let i = 0; i < NM; i++) { let y = a.getY(i) + dt * (0.25 + (i % 5) * 0.08); if (y > 3) y = 0; a.setY(i, y); } a.needsUpdate = true;
    bgU.c1.value.lerp(tgtC1, Math.min(1, dt * 3)); bgU.c2.value.lerp(tgtC2, Math.min(1, dt * 3));
    const dimT = STEPS[step].id === 'spirit' && reveal === 0 && !C.power ? 0.75 : 0; bgU.dim.value += (dimT - bgU.dim.value) * Math.min(1, dt * 3);
    key.intensity = 1.5 * (1 - bgU.dim.value * 0.6);
    const f = frame(); bgU.aspect.value = f.W / f.H; bgU.ctr.value.set(f.mob ? 0.5 : 0.5 - Math.min(440, f.W * 0.42) / f.W / 2, f.mob ? 0.76 : 0.55);
    if (!camInit) { camPos.copy(f.pos).add(new THREE.Vector3(0, 0.6, 3)); camLook.copy(f.look); camInit = true; }
    camPos.lerp(f.pos, Math.min(1, dt * 4)); camLook.lerp(f.look, Math.min(1, dt * 4));
    cam.fov = f.fov; cam.position.copy(camPos); cam.lookAt(camLook);
    const panelW = f.mob ? 0 : Math.min(440, f.W * 0.42);
    cam.setViewOffset(f.W, f.H, f.mob ? 0 : panelW / 2, f.mob ? f.H * 0.285 : 0, f.W, f.H); cam.updateProjectionMatrix();
  };
  const close = () => { cam.clearViewOffset(); cam.updateProjectionMatrix(); R.scene.background = saved.bg; R.scene.fog = saved.fog; if (World.group) World.group.visible = saved.wv; R.scene.remove(stage); };

  // ---- UI helpers ----
  const card = (g, v, label, desc, sel, extra = '') => `<button class="card ${sel ? 'sel' : ''}" data-g="${g}" data-v="${esc(v)}" ${extra}><b>${esc(label)}</b>${desc ? `<small>${esc(desc)}</small>` : ''}</button>`;
  const chipRow = (g, list, cur) => `<div class="chips">${list.map(([v, l]) => `<button class="chip ${cur === v ? 'sel' : ''}" data-g="${g}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
  const slider = (id, label, min, max, stepv, val, fmt = (v) => '') => `<div class="sl"><label>${label}<em>${fmt(val)}</em></label><input type="range" data-s="${id}" min="${min}" max="${max}" step="${stepv}" value="${val}"></div>`;
  const swatches = (chan, list) => `<div class="sw">${list.map((c) => `<button class="dot ${C.colors[chan] === c ? 'sel' : ''}" data-col="${chan}" data-c="${c}" style="--c:${c}"></button>`).join('')}<label class="dot pick" style="--c:${C.colors[chan]}"><input type="color" data-colpick="${chan}" value="${C.colors[chan]}"></label></div>`;
  const sec = (title, html) => `<section><h4>${title}</h4>${html}</section>`;

  const draw = (dir = 1) => {
    const S = STEPS[step], r = C.race;
    $('.stitle small').textContent = `${step + 1} / ${STEPS.length}`; $('.stitle b').textContent = S.t;
    const kj = $('.stepkj'); if (kj.textContent !== STEP_KJ[S.id]) { kj.textContent = STEP_KJ[S.id] || ''; kj.classList.remove('in'); void kj.offsetWidth; kj.classList.add('in'); }
    root.querySelectorAll('.pip').forEach((p, i) => { p.classList.toggle('on', i === step); p.classList.toggle('done', i < step); });
    let h = '';
    if (S.id === 'origin') {
      h = `<div class="races">${Object.entries(RACE_INFO).map(([k, ri]) => `<button class="race ${k === r ? 'sel' : ''}" data-race="${k}" style="--rc:${ri.color}"><b>${ri.name}</b><small>${RACE_COPY[k][0]}</small></button>`).join('')}</div>
        <p class="lead">${RACE_COPY[r][1]}</p>`;
    } else if (S.id === 'body') {
      const curV = vrmIdFor(C);
      h = sec('Build', `<div class="cards two">${card('body', 'm', 'Masculine', '', C.body === 'm')}${card('body', 'f', 'Feminine', '', C.body === 'f')}</div>`) +
        (VRM_MODELS.length ? sec('Base model', `<div class="cards">${VRM_MODELS.filter((m) => m.body === (C.body === 'f' ? 'f' : 'm')).map((m) => card('vrm', m.id, VRM_LABEL[m.id] || m.id, '', curV === m.id)).join('')}</div>`) : '') +
        sec('Proportions', slider('height', 'Height', 0.85, 1.15, 0.01, C.height, (v) => Math.round(v * 175) + ' cm') + slider('build', 'Build', 0, 1, 0.01, C.build, (v) => v < 0.33 ? 'Lean' : v < 0.66 ? 'Athletic' : 'Heavy') +
          slider('shoulders', 'Shoulders', 0.85, 1.2, 0.01, C.shape.shoulders) + slider('legs', 'Legs', 0.9, 1.12, 0.01, C.shape.legs) + slider('head', 'Head size', 0.88, 1.12, 0.01, C.shape.head)) +
        sec('Skin', swatches('skin', SW.skin));
    } else if (S.id === 'face') {
      h = sec('Eyes', chipRow('f_eyes', OPTIONS.eyes, C.face.eyes) + slider('eyeSize', 'Eye size', 0.8, 1.25, 0.01, C.face.eyeSize) + swatches('eye', SW.eye)) +
        sec('Brows', chipRow('f_brows', OPTIONS.brows, C.face.brows)) + sec('Mouth', chipRow('f_mouth', OPTIONS.mouth, C.face.mouth)) + sec('Marks & scars', chipRow('f_marks', OPTIONS.marks, C.face.marks));
    } else if (S.id === 'hair') {
      h = sec('Style', `<div class="cards">${OPTIONS.hair.map(([v, l]) => card('hair', v, l, '', C.hair === v)).join('')}</div>`) +
        sec('Volume', slider('hairVol', 'Volume', 0.85, 1.2, 0.01, C.shape.hair)) + sec('Colour', swatches('hair', SW.hair));
    } else if (S.id === 'outfit') {
      const outs = OPTIONS.outfit.slice().sort((a, b) => (b[3].includes(r) ? 1 : 0) - (a[3].includes(r) ? 1 : 0));
      h = sec('Outfit', `<div class="cards">${outs.map(([v, l, d, rr]) => card('outfit', v, l, rr.includes(r) ? d : 'Other race', C.outfit === v)).join('')}</div>`) +
        sec('Hollow mask', chipRow('mask', OPTIONS.mask.map(([v, l]) => [v, l]), C.mask)) +
        sec('Accessories', `<div class="chips">${OPTIONS.accessory.map(([v, l]) => `<button class="chip ${C.accessories.includes(v) ? 'sel' : ''}" data-g="acc" data-v="${v}">${esc(l)}</button>`).join('')}</div>`);
    } else if (S.id === 'colours') {
      const ch = { hair: 'Hair', cloth_primary: 'Main cloth', cloth_secondary: 'Second cloth', cloth_accent: 'Accent', glow: 'Reiatsu', eye: 'Eyes', skin: 'Skin', mask_bone: 'Bone', metal: 'Metal' };
      const pal = { hair: SW.hair, cloth_primary: SW.cloth, cloth_secondary: SW.cloth, cloth_accent: SW.cloth, glow: SW.glow, eye: SW.eye, skin: SW.skin, mask_bone: SW.mask_bone, metal: SW.metal };
      h = `<div class="chips chan">${Object.entries(ch).map(([k, n]) => `<button class="chip ${colCh === k ? 'sel' : ''}" data-chan="${k}"><i style="background:${C.colors[k]}"></i>${n}</button>`).join('')}</div>` + swatches(colCh, pal[colCh]) +
        sec('Schemes', `<div class="chips">${[['Default', DEFAULT_COLORS[r]], ['Captain', { cloth_secondary: '#ffffff', hair: '#e8e8f0', glow: '#bfe9ff' }], ['Crimson', { glow: '#ff2a3a', cloth_accent: '#a3121b', hair: '#2a0a10' }], ['Verdant', { glow: '#5aff9a', hair: '#1f3a2a' }], ['Void', { glow: '#8a5cff', hair: '#e0d8ff', cloth_primary: '#0b0a10' }], ['Solar', { glow: '#ffb020', hair: '#ff8a1a', cloth_accent: '#d8a020' }]].map(([n], i) => `<button class="chip" data-scheme="${i}">${n}</button>`).join('')}</div>`);
      draw.schemes = [DEFAULT_COLORS[r], { cloth_secondary: '#ffffff', hair: '#e8e8f0', glow: '#bfe9ff' }, { glow: '#ff2a3a', cloth_accent: '#a3121b', hair: '#2a0a10' }, { glow: '#5aff9a', hair: '#1f3a2a' }, { glow: '#8a5cff', hair: '#e0d8ff', cloth_primary: '#0b0a10' }, { glow: '#ffb020', hair: '#ff8a1a', cloth_accent: '#d8a020' }];
    } else if (S.id === 'weapon') {
      const ws = OPTIONS.weapon.slice().sort((a, b) => (b[3].includes(r) ? 1 : 0) - (a[3].includes(r) ? 1 : 0));
      h = sec(r === 'soul_reaper' ? 'Sealed Zanpakutō' : r === 'quincy' ? 'Spirit weapon' : 'Sealed form', `<div class="cards">${ws.map(([v, l, d, rr]) => card('weapon', v, l, rr.includes(r) ? d : d + ' · other race', C.weapon === v)).join('')}</div>`);
    } else if (S.id === 'spirit') {
      if (!C.power && quizI < QUIZ.length) {
        const q = QUIZ[quizI];
        h = `<div class="quiz"><div class="qn">${quizI + 1} / ${QUIZ.length}</div><div class="qq">${esc(q.q)}</div><div class="answers">${q.a.map(([t], i) => `<button class="ans" data-quiz="${i}" style="animation-delay:${0.08 * i + 0.1}s">${esc(t)}</button>`).join('')}</div>
          <details class="direct"><summary>Choose an element yourself</summary><div class="chips">${Object.entries(ELEMENTS).map(([k, e]) => `<button class="chip" data-el="${k}"><i style="background:${e.color}"></i>${e.name}</button>`).join('')}</div></details></div>`;
      } else {
        const p = C.power || (C.power = generatePower(r, topElement(scores)));
        h = `<div class="reveal ${reveal === 1 ? 'fresh' : ''}" style="--c:${p.color}"><small>${r === 'soul_reaper' ? 'Your Zanpakutō' : r === 'quincy' ? 'Your Schrift' : 'Your Resurrección'}</small><b>${esc(p.spiritName)}</b>${p.spiritTranslation ? `<i>“${esc(p.spiritTranslation)}”</i>` : ''}<p>${powerText(r, p)}</p></div>
          ${sec('Release command', `<input type="text" id="pCmd" maxlength="40" value="${esc(p.releaseLine)}">`)}
          ${sec(r === 'soul_reaper' ? 'Bankai' : r === 'quincy' ? 'Vollständig' : 'Segunda Etapa', `<input type="text" id="pBk" maxlength="40" value="${esc(p.bankaiName)}">`)}
          ${sec('Element', `<div class="chips">${Object.entries(ELEMENTS).map(([k, e]) => `<button class="chip ${p.element === k ? 'sel' : ''}" data-el="${k}"><i style="background:${e.color}"></i>${e.name}</button>`).join('')}</div>`)}
          <div class="chips"><button class="chip" data-reroll="1">⟳ New name</button><button class="chip" data-requiz="1">Retake the dialogue</button></div>`;
        if (reveal === 1) reveal = 2;
      }
    } else if (S.id === 'name') {
      h = sec('Name', `<div class="namerow"><input type="text" id="cName" maxlength="24" value="${esc(C.name)}"><button class="chip" data-rname="1">⟳</button></div>`) +
        sec('Vows — risk for power', `<div class="cards">${[['blade_only', 'Blade Oath', '+25% damage'], ['no_guard', 'No Guard', '+30% damage, cannot block'], ['glass_soul', 'Glass Soul', '+40% damage, take +25%'], ['lone_wolf', 'Lone Wolf', '+20% damage, no allies']].map(([v, l, d]) => card('vow', v, l, d, (C.vows || []).includes(v))).join('')}</div>`);
    }
    content.innerHTML = `<div class="pane ${dir < 0 ? 'fromL' : 'fromR'}">${h}</div>`;
    content.scrollTop = 0;
    const last = step === STEPS.length - 1, spiritBlock = S.id === 'spirit' && !C.power;
    $('#cNext span').textContent = last ? 'Begin' : 'Next'; $('#cNext').classList.toggle('final', last); $('#cNext').disabled = spiritBlock; $('#cBack').disabled = step === 0;
    bind(); plate();
  };
  const go = (i) => {
    if (i < 0 || i >= STEPS.length || i === step) return;
    const dir = i > step ? 1 : -1; step = i; sfxPlay('ui');
    poseFrom = lerpPose(poseFrom, poseTo, poseK); poseTo = POSES[STEPS[step].id === 'spirit' && C.power ? 'release' : STEPS[step].pose] || POSES.idle; poseK = 0;
    const pane = content.querySelector('.pane'); if (pane) { pane.classList.add(dir > 0 ? 'toL' : 'toR'); setTimeout(() => draw(dir), 160); } else draw(dir);
  };
  const setPose = (name) => { poseFrom = lerpPose(poseFrom, poseTo, poseK); poseTo = POSES[name] || POSES.idle; poseK = 0; };
  const bind = () => {
    content.querySelectorAll('[data-race]').forEach((b) => (b.onclick = () => {
      const r = b.dataset.race; if (r === C.race) return;
      const keep = { body: C.body, height: C.height, build: C.build, shape: C.shape, face: { ...C.face, eyes: defaultCustom(r).face.eyes, mouth: defaultCustom(r).face.mouth } };
      const genName = Object.values(NAMES).some(([a, b]) => C.name && (a.some((x) => C.name.includes(x)) && b.some((x) => C.name.includes(x))));
      C = { ...defaultCustom(r), ...keep, name: genName ? randName(r) : C.name };
      scores = {}; quizI = 0; reveal = 0; sfxPlay('uiOk'); sfxPlay(r === 'hollow' ? 'garganta' : r === 'quincy' ? 'arrow' : 'senkaimon'); rebuild('big'); draw(0);
    }));
    content.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => {
      const g = b.dataset.g, v = b.dataset.v; sfxPlay('ui');
      if (g === 'acc') { const i = C.accessories.indexOf(v); if (i >= 0) C.accessories.splice(i, 1); else C.accessories.push(v); }
      else if (g === 'vow') { C.vows = C.vows || []; const i = C.vows.indexOf(v); if (i >= 0) C.vows.splice(i, 1); else C.vows.push(v); }
      else if (g.startsWith('f_')) C.face[g.slice(2)] = v;
      else C[g] = v;
      if (g === 'body' || g === 'hair') delete C.vrm;
      if (g === 'weapon') setPose('guard');
      if (g !== 'vow') rebuild(); draw(0); content.querySelector('.pane')?.classList.remove('fromR', 'fromL');
    }));
    content.querySelectorAll('[data-s]').forEach((i) => (i.oninput = () => {
      const k = i.dataset.s, v = +i.value;
      if (k === 'height' || k === 'build') C[k] = v; else if (k === 'eyeSize') C.face.eyeSize = v; else if (k === 'hairVol') C.shape.hair = v; else C.shape[k] = v;
      const em = i.previousElementSibling.querySelector('em'); if (em && k === 'height') em.textContent = Math.round(v * 175) + ' cm'; if (em && k === 'build') em.textContent = v < 0.33 ? 'Lean' : v < 0.66 ? 'Athletic' : 'Heavy';
      rebuild(); pop = 0;
    }));
    content.querySelectorAll('[data-col]').forEach((b) => (b.onclick = () => { C.colors[b.dataset.col] = b.dataset.c; sfxPlay('ui'); rebuild(); draw(0); content.querySelector('.pane')?.classList.remove('fromR', 'fromL'); }));
    content.querySelectorAll('[data-colpick]').forEach((i) => (i.oninput = () => { C.colors[i.dataset.colpick] = i.value; i.parentElement.style.setProperty('--c', i.value); rebuild(); pop = 0; }));
    content.querySelectorAll('[data-chan]').forEach((b) => (b.onclick = () => { colCh = b.dataset.chan; sfxPlay('ui'); draw(0); content.querySelector('.pane')?.classList.remove('fromR', 'fromL'); }));
    content.querySelectorAll('[data-scheme]').forEach((b) => (b.onclick = () => { Object.assign(C.colors, draw.schemes[+b.dataset.scheme]); sfxPlay('ui'); rebuild('big'); draw(0); }));
    content.querySelectorAll('[data-quiz]').forEach((b) => (b.onclick = () => {
      const w = QUIZ[quizI].a[+b.dataset.quiz][1]; for (const [k, v] of Object.entries(w)) scores[k] = (scores[k] || 0) + v;
      quizI++; sfxPlay('uiOk'); b.classList.add('picked');
      if (quizI >= QUIZ.length) setTimeout(() => awaken(topElement(scores)), 250);
      else setTimeout(() => draw(1), 220);
    }));
    content.querySelectorAll('[data-el]').forEach((b) => (b.onclick = () => awaken(b.dataset.el)));
    content.querySelector('[data-reroll]')?.addEventListener('click', () => { C.power = generatePower(C.race, C.power.element); reveal = 1; sfxPlay('uiOk'); draw(0); });
    content.querySelector('[data-requiz]')?.addEventListener('click', () => { C.power = null; quizI = 0; scores = {}; reveal = 0; setPose('cast'); draw(0); });
    content.querySelector('[data-rname]')?.addEventListener('click', () => { C.name = randName(C.race); sfxPlay('ui'); draw(0); });
    const nm = content.querySelector('#cName'); if (nm) nm.oninput = () => { C.name = nm.value; plate(); };
    const pc = content.querySelector('#pCmd'); if (pc) pc.oninput = () => (C.power.releaseLine = pc.value);
    const pb = content.querySelector('#pBk'); if (pb) pb.oninput = () => (C.power.bankaiName = pb.value);
  };
  // the spirit answers: flash, colour flood, release pose, the name slams in
  const awaken = (el) => {
    C.power = generatePower(C.race, el); C.colors.glow = C.power.color; reveal = 1;
    sfxPlay('choirHit'); setPose('release'); rebuild('big'); draw(0);
  };
  $('#cBack').onclick = () => go(step - 1);
  $('#cNext').onclick = () => {
    if (step < STEPS.length - 1) return go(step + 1);
    if (!C.power) C.power = generatePower(C.race, topElement(scores));
    if (!C.name) C.name = randName(C.race);
    sfxPlay('uiOk'); root.classList.add('leaving');
    slash(() => { close(); root.remove(); onDone(C); });
  };
  root.querySelectorAll('.pip').forEach((p) => (p.onclick = () => go(+p.dataset.step)));
  $('#cRand').onclick = () => { randomise(); sfxPlay('uiOk'); rebuild('big'); draw(0); };
  const randomise = () => {
    const r = C.race;
    C.body = Math.random() < 0.5 ? 'm' : 'f'; C.height = 0.9 + Math.random() * 0.2; C.build = Math.random();
    C.shape = { head: 0.94 + Math.random() * 0.12, shoulders: 0.9 + Math.random() * 0.25, legs: 0.95 + Math.random() * 0.12, hair: 0.92 + Math.random() * 0.2 };
    C.face = { eyes: pick(OPTIONS.eyes)[0], eyeSize: 0.9 + Math.random() * 0.25, brows: pick(OPTIONS.brows.slice(0, 5))[0], mouth: pick(OPTIONS.mouth)[0], marks: Math.random() < 0.5 ? 'none' : pick(OPTIONS.marks)[0] };
    C.hair = pick(OPTIONS.hair.slice(0, -1))[0]; C.outfit = pick(OPTIONS.outfit.filter((o) => o[3].includes(r)))[0];
    C.weapon = pick(OPTIONS.weapon.filter((w) => w[3].includes(r)))[0];
    C.mask = r === 'hollow' ? pick(OPTIONS.mask.slice(1))[0] : Math.random() < 0.12 ? 'mask_visored' : 'none';
    C.accessories = OPTIONS.accessory.filter(() => Math.random() < 0.18).map((a) => a[0]);
    C.colors.hair = pick(SW.hair); C.colors.eye = pick(SW.eye); C.colors.skin = pick(SW.skin.slice(0, 8));
    if (Math.random() < 0.4) C.colors.cloth_accent = pick(SW.cloth);
    C.power = generatePower(r, pick(Object.keys(ELEMENTS))); C.colors.glow = C.power.color; C.name = randName(r); reveal = 0;
  };
  setPose('taunt'); rebuild(); draw(1);
  charactersReady().then(() => { rebuild(); draw(0); }); // VRM bodies finish loading asynchronously
  slash(null, true);
  return { tick, alive: () => true };
}

// brush ink-wipe screen transition (cb runs while the screen is covered); reveal=true only uncovers
export function slash(cb, reveal = false) {
  if (reveal) { const el = document.createElement('div'); el.className = 'inkreveal'; document.getElementById('ui').appendChild(el); setTimeout(() => el.remove(), 700); return; }
  inkWipe(cb);
}
function topElement(s) { const e = Object.entries(s).sort((a, b) => b[1] - a[1]); return e.length ? e[0][0] : 'spirit'; }
function powerText(race, p) {
  const E = ELEMENTS[p.element] || ELEMENTS.spirit;
  if (race === 'soul_reaper') return `Element: <b style="color:${p.color}">${E.name}</b>. Shikai command: <i>“${esc(p.releaseLine)}”</i>. Your special (L) becomes an elemental technique in Shikai and doubles in Bankai: <b>${esc(p.bankaiName)}</b>, which also projects a domain.`;
  if (race === 'quincy') return `Schrift <b style="color:${p.color}">“${esc(p.schrift)}” — ${esc(p.schriftTitle)}</b>, granted by the Quincy King's blood. Letzt Stil grows your Heiligenschein halo; Vollständig <b>${esc(p.vollName)}</b> spreads wings of light and turns your volleys into Licht Regen.`;
  return `Aspect of death: <b style="color:${p.color}">${esc(p.aspect)}</b>. Your sealed Zanpakutō holds the ${esc(p.animal)} (${esc(p.animalEs)}) you were as a Hollow. Resurrección command: <i>“${esc(p.releaseLine)}”</i>. Segunda Etapa grows wings and unlocks Lanza del Relámpago-class power.`;
}
