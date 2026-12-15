// Character creator: race → body → look → colours → weapon → power (spirit quiz).
// Every option is free to combine — a Quincy with a hollow mask, an Arrancar in a
// haori, etc. The quiz generates the player's own Zanpakutō / Schrift / Resurrección.
import * as THREE from 'three';
import { R, toonMat } from './render.js';
import { World } from './world.js';
import { buildCharacter, applyPose, POSES, lerpPose, OPTIONS, defaultCustom, DEFAULT_COLORS, setFace } from './character.js';
import { RACE_INFO } from './data.js';
import { sfxPlay } from './audio.js';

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
export function openCreator(onDone, preset) {
  const ui = document.getElementById('ui');
  let C = preset ? JSON.parse(JSON.stringify(preset)) : defaultCustom('soul_reaper');
  let tab = 'race', quizI = 0, scores = {};
  const root = document.createElement('div'); root.id = 'creator'; root.className = 'screen';
  root.innerHTML = `<div class="right"><div class="plate"><b></b><span></span></div><div class="drag" title="Drag to rotate"></div></div><div class="left"></div>`; ui.appendChild(root);
  const left = root.querySelector('.left');
  const dragEl = root.querySelector('.drag');
  dragEl.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, s: spin }; dragEl.setPointerCapture(e.pointerId); });
  dragEl.addEventListener('pointermove', (e) => { if (drag) spin = drag.s + (e.clientX - drag.x) * 0.012; });
  dragEl.addEventListener('pointerup', () => (drag = null)); dragEl.addEventListener('pointercancel', () => (drag = null));
  const plate = () => { const p = root.querySelector('.plate'); p.querySelector('b').textContent = C.name || 'Nameless'; p.querySelector('span').textContent = RACE_INFO[C.race].kanji + ' · ' + RACE_INFO[C.race].name + (C.power ? ' · ' + C.power.spiritName : ''); };

  // ---- character-select studio: hide the world, own backdrop + lights ----
  const saved = { bg: R.scene.background, fog: R.scene.fog, wv: World.group ? World.group.visible : true };
  if (World.group) World.group.visible = false; R.scene.fog = null;
  const stage = new THREE.Group(); R.scene.add(stage);
  const bgCan = document.createElement('canvas'); bgCan.width = 512; bgCan.height = 512;
  const bgTex = new THREE.CanvasTexture(bgCan); bgTex.colorSpace = THREE.SRGBColorSpace; R.scene.background = bgTex;
  const paintBg = () => {
    const g = bgCan.getContext('2d'), col = RACE_INFO[C.race].color, glow = C.colors.glow;
    const rg = g.createRadialGradient(256, 210, 10, 256, 256, 380); rg.addColorStop(0, col); rg.addColorStop(0.3, '#3a1830'); rg.addColorStop(0.75, '#140a1a'); rg.addColorStop(1, '#07050c');
    g.fillStyle = rg; g.fillRect(0, 0, 512, 512);
    g.globalAlpha = 0.18; g.strokeStyle = '#ffffff'; g.lineWidth = 3;
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; g.beginPath(); g.moveTo(256 + Math.cos(a) * 60, 210 + Math.sin(a) * 60); g.lineTo(256 + Math.cos(a) * 520, 210 + Math.sin(a) * 520); g.stroke(); }
    g.globalAlpha = 0.12; g.fillStyle = '#ffffff'; g.font = 'bold 300px serif'; g.textAlign = 'center'; g.fillText(RACE_INFO[C.race].kanji[0], 256, 330);
    g.globalAlpha = 1; bgTex.needsUpdate = true;
  };
  const key = new THREE.DirectionalLight('#fff3e6', 1.4); key.position.set(2, 4, 4); stage.add(key);
  const rimL = new THREE.DirectionalLight('#ffffff', 1.4); rimL.position.set(-3, 2, -4); stage.add(rimL);
  stage.add(new THREE.HemisphereLight('#ffe8f0', '#3a2a5a', 0.7));
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.16, 40), toonMat('#1b1424')); ped.position.y = -0.08; stage.add(ped);
  const ringM = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.2, 64), new THREE.MeshBasicMaterial({ color: '#ffffff' })); ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.005; stage.add(ringM);
  let char = null, spin = -0.35, poseName = 'idle', poseT = 0, drag = null;
  const rebuild = () => { if (char) stage.remove(char.root); char = buildCharacter(C); stage.add(char.root); ringM.material.color.set(C.colors.glow); rimL.color.set(C.colors.glow); paintBg(); };
  rebuild();
  const cam = R.camera;
  let raf = true;
  const tick = (dt) => {
    if (!drag) spin += dt * 0.25;
    if (char) { char.root.rotation.y = spin; poseT += dt; applyPose(char, poseName === 'idle' ? lerpPose(POSES.idle, POSES.guard, (Math.sin(poseT * 2) + 1) * 0.12) : POSES[poseName] || POSES.idle); }
    const W = innerWidth, H = innerHeight, mob = W < 700;
    const panelW = mob ? 0 : Math.min(460, W * 0.46);
    const visFrac = mob ? 0.5 : 1, fov = 30; cam.fov = fov;
    const needH = 2.25 / visFrac, needW = 1.6 / (mob ? 1 : (W - panelW) / W);
    const d = Math.max(needH / (2 * Math.tan((fov * Math.PI) / 360)), needW / (2 * Math.tan((fov * Math.PI) / 360) * (W / H)));
    cam.position.set(0, 1.05, d); cam.lookAt(0, 1.0, 0);
    cam.setViewOffset(W, H, mob ? 0 : -panelW / 2, mob ? H * 0.25 : 0, W, H); cam.updateProjectionMatrix();
  };
  const close = () => { cam.clearViewOffset(); cam.updateProjectionMatrix(); R.scene.background = saved.bg; R.scene.fog = saved.fog; if (World.group) World.group.visible = saved.wv; R.scene.remove(stage); bgTex.dispose(); };

  const tabs = [['race', 'Race'], ['body', 'Body'], ['look', 'Look'], ['colors', 'Colours'], ['weapon', 'Weapon'], ['power', 'Power']];
  const race = () => C.race;
  const chip = (group, val, label, desc, sel) => `<button class="opt ${sel ? 'sel' : ''}" data-g="${group}" data-v="${esc(val)}">${esc(label)}${desc ? `<span class="d">${esc(desc)}</span>` : ''}</button>`;

  const draw = () => {
    const info = RACE_INFO[race()];
    let body = '';
    if (tab === 'race') {
      body = `<div class="races">${Object.entries(RACE_INFO).map(([k, r]) => `<button class="racecard ${k === race() ? 'sel' : ''}" data-race="${k}" style="--rc:${r.color}"><span class="kanji">${r.kanji}</span><b>${r.name}</b></button>`).join('')}</div><p class="racedesc">${{
        soul_reaper: 'Zanpakutō and Kidō · Shikai → Bankai',
        quincy: 'Reishi bow and Blut · Letzt Stil → Vollständig',
        hollow: 'Cero and Sonído · Resurrección → Segunda Etapa',
      }[race()]}</p>
`;
    } else if (tab === 'body') {
      body = `<div class="row"><label>Name</label><input type="text" id="cName" maxlength="24" value="${esc(C.name)}"></div>
      <div class="row"><label>Body type</label><div class="opts">${chip('body', 'm', 'Masculine', '', C.body === 'm')}${chip('body', 'f', 'Feminine', '', C.body === 'f')}</div></div>
      <div class="row"><label>Height ${Math.round(C.height * 175)} cm</label><input type="range" id="cHeight" min="0.85" max="1.15" step="0.01" value="${C.height}"></div>
      <div class="row"><label>Build</label><input type="range" id="cBuild" min="0" max="1" step="0.01" value="${C.build}"></div>
      <div class="row"><label>Pose preview</label><div class="opts">${['idle', 'guard', 'taunt', 'release', 'lunge', 'cast', 'bowDraw'].map((p) => chip('pose', p, p, '', p === poseName)).join('')}</div></div>`;
    } else if (tab === 'look') {
      const outfits = OPTIONS.outfit.slice().sort((a, b) => (b[3].includes(race()) ? 1 : 0) - (a[3].includes(race()) ? 1 : 0));
      body = `<div class="row"><label>Hair</label><div class="opts">${OPTIONS.hair.map(([v, l, d]) => chip('hair', v, l, '', C.hair === v)).join('')}</div></div>
      <div class="row"><label>Outfit</label><div class="opts">${outfits.map(([v, l, d, r]) => chip('outfit', v, l, r.includes(race()) ? '' : 'other race', C.outfit === v)).join('')}</div></div>
      <div class="row"><label>Mask</label><div class="opts">${OPTIONS.mask.map(([v, l]) => chip('mask', v, l, '', C.mask === v)).join('')}</div></div>
      <div class="row"><label>Accessories (any number)</label><div class="opts">${OPTIONS.accessory.map(([v, l]) => chip('acc', v, l, '', C.accessories.includes(v))).join('')}</div></div>`;
    } else if (tab === 'colors') {
      const names = { skin: 'Skin', hair: 'Hair', eye: 'Eyes', cloth_primary: 'Cloth 1', cloth_secondary: 'Cloth 2', cloth_accent: 'Accent', glow: 'Reiatsu', mask_bone: 'Bone', metal: 'Metal' };
      body = `<div class="colors">${Object.entries(names).map(([k, n]) => `<div>${n}<input type="color" data-col="${k}" value="${C.colors[k]}"></div>`).join('')}</div>
      <div class="row"><label>Presets</label><div class="opts">${[['Default', DEFAULT_COLORS[race()]], ['Orange hero', { hair: '#ff8a1a', glow: '#7fd0ff' }], ['Captain white', { cloth_secondary: '#ffffff', hair: '#e8e8f0', glow: '#bfe9ff' }], ['Crimson', { glow: '#ff2a3a', cloth_accent: '#a3121b', hair: '#2a0a10' }], ['Verdant', { glow: '#5aff9a', hair: '#1f3a2a' }], ['Void', { glow: '#8a5cff', hair: '#e0d8ff', cloth_primary: '#0b0a10' }]].map(([n], i) => chip('preset', i, n, '', false)).join('')}</div></div>`;
      draw.presets = [DEFAULT_COLORS[race()], { hair: '#ff8a1a', glow: '#7fd0ff' }, { cloth_secondary: '#ffffff', hair: '#e8e8f0', glow: '#bfe9ff' }, { glow: '#ff2a3a', cloth_accent: '#a3121b', hair: '#2a0a10' }, { glow: '#5aff9a', hair: '#1f3a2a' }, { glow: '#8a5cff', hair: '#e0d8ff', cloth_primary: '#0b0a10' }];
    } else if (tab === 'weapon') {
      const ws = OPTIONS.weapon.slice().sort((a, b) => (b[3].includes(race()) ? 1 : 0) - (a[3].includes(race()) ? 1 : 0));
      body = `<div class="row"><label>Sealed weapon / main form</label><div class="opts">${ws.map(([v, l, d, r]) => chip('weapon', v, l, d + (r.includes(race()) ? '' : ' · other race'), C.weapon === v)).join('')}</div></div>
      <p style="font-size:12px;opacity:.7">Each race also has a second form on Z/C: Soul Reaper → Hakuda, Quincy → Seele Schneider, Arrancar → Claws.</p>`;
    } else if (tab === 'power') {
      const P = C.power;
      if (!P && quizI < QUIZ.length) {
        const q = QUIZ[quizI];
        body = `<label>Spirit dialogue ${quizI + 1} / ${QUIZ.length}</label><div class="quizq">${esc(q.q)}</div><div class="opts" style="flex-direction:column">${q.a.map(([t], i) => `<button class="opt" data-quiz="${i}">${esc(t)}</button>`).join('')}</div>
        <p style="font-size:12px;opacity:.7;margin-top:14px">Or pick an element directly:</p><div class="opts">${Object.entries(ELEMENTS).map(([k, e]) => chip('element', k, e.kanji + ' ' + e.name, '', false)).join('')}</div>`;
      } else {
        const p = P || (C.power = generatePower(race(), topElement(scores)));
        body = `<div class="result" style="border-color:${p.color}"><span class="kanji" style="font-size:30px;color:${p.color}">${esc(p.spiritKanji || '')}</span><br><b>${esc(p.spiritName)}</b>${p.spiritTranslation ? ` <i style="opacity:.75">“${esc(p.spiritTranslation)}”</i>` : ''}
          <p>${powerText(race(), p)}</p></div>
          <div class="row"><label>Rename</label><input type="text" id="pName" maxlength="32" value="${esc(p.spiritName)}"></div>
          <div class="row"><label>Release command</label><input type="text" id="pCmd" maxlength="40" value="${esc(p.releaseLine)}"></div>
          <div class="row"><label>${race() === 'soul_reaper' ? 'Bankai name' : race() === 'quincy' ? 'Vollständig name' : 'Segunda Etapa name'}</label><input type="text" id="pBk" maxlength="40" value="${esc(p.bankaiName)}"></div>
          <div class="row"><label>Element</label><div class="opts">${Object.entries(ELEMENTS).map(([k, e]) => chip('element', k, e.kanji + ' ' + e.name, '', p.element === k)).join('')}</div></div>
          <div class="row"><label>Vows (optional risk-for-power)</label><div class="opts">${[['blade_only', 'Blade Oath', '+25% damage'], ['no_guard', 'No Guard', '+30% damage, cannot block'], ['glass_soul', 'Glass Soul', '+40% damage, take +25%'], ['lone_wolf', 'Lone Wolf', '+20% damage, no assists']].map(([v, l, d]) => chip('vow', v, l, d, (C.vows || []).includes(v))).join('')}</div></div>
          <div class="opts"><button class="opt" data-reroll="1">Re-roll name</button><button class="opt" data-requiz="1">Retake dialogue</button></div>`;
      }
    }
    left.innerHTML = `<div class="head"><h1>Create your soul</h1><button class="ghost" id="cRand">Randomise</button></div>
      <div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${k === tab ? 'sel' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>
      <div class="body">${body}</div>
      <button class="go" id="cDone">Begin <span>▶</span></button>`;
    bind(); plate();
  };
  const bind = () => {
    left.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; sfxPlay('ui'); draw(); }));
    left.querySelectorAll('[data-race]').forEach((b) => (b.onclick = () => {
      const r = b.dataset.race; if (r === C.race) return;
      const keepName = C.name, keepBody = C.body, h = C.height, bd = C.build;
      C = defaultCustom(r); C.body = keepBody; C.height = h; C.build = bd; if (!/^(Kurosaki Sora|Vega Ruina|Amagai Ren)$/.test(keepName)) C.name = keepName;
      scores = {}; quizI = 0; sfxPlay('uiOk'); rebuild(); draw();
    }));
    left.querySelectorAll('.opt[data-g]').forEach((b) => (b.onclick = () => {
      const g = b.dataset.g, v = b.dataset.v; sfxPlay('ui');
      if (g === 'pose') { poseName = v; draw(); return; }
      if (g === 'acc') { const i = C.accessories.indexOf(v); if (i >= 0) C.accessories.splice(i, 1); else C.accessories.push(v); }
      else if (g === 'preset') { Object.assign(C.colors, draw.presets[+v]); }
      else if (g === 'element') { C.power = generatePower(C.race, v); C.colors.glow = C.power.color; }
      else if (g === 'vow') { C.vows = C.vows || []; const i = C.vows.indexOf(v); if (i >= 0) C.vows.splice(i, 1); else C.vows.push(v); draw(); return; }
      else C[g] = v;
      rebuild(); draw();
    }));
    left.querySelectorAll('[data-quiz]').forEach((b) => (b.onclick = () => {
      const w = QUIZ[quizI].a[+b.dataset.quiz][1]; for (const [k, v] of Object.entries(w)) scores[k] = (scores[k] || 0) + v;
      quizI++; sfxPlay('uiOk');
      if (quizI >= QUIZ.length) { C.power = generatePower(C.race, topElement(scores)); C.colors.glow = C.power.color; rebuild(); }
      draw();
    }));
    left.querySelector('[data-reroll]')?.addEventListener('click', () => { C.power = generatePower(C.race, C.power.element); draw(); });
    left.querySelector('[data-requiz]')?.addEventListener('click', () => { C.power = null; quizI = 0; scores = {}; draw(); });
    const nm = left.querySelector('#cName'); if (nm) nm.oninput = () => { C.name = nm.value; plate(); };
    const ht = left.querySelector('#cHeight'); if (ht) ht.oninput = () => { C.height = +ht.value; ht.previousElementSibling.textContent = `Height ${Math.round(C.height * 175)} cm`; rebuild(); };
    const bd = left.querySelector('#cBuild'); if (bd) bd.oninput = () => { C.build = +bd.value; rebuild(); };
    left.querySelectorAll('[data-col]').forEach((i) => (i.oninput = () => { C.colors[i.dataset.col] = i.value; rebuild(); }));
    const pn = left.querySelector('#pName'); if (pn) pn.oninput = () => { C.power.spiritName = pn.value; C.power.shikaiName = pn.value; };
    const pc = left.querySelector('#pCmd'); if (pc) pc.oninput = () => (C.power.releaseLine = pc.value);
    const pb = left.querySelector('#pBk'); if (pb) pb.oninput = () => (C.power.bankaiName = pb.value);
    left.querySelector('#cRand').onclick = () => { randomise(); sfxPlay('uiOk'); rebuild(); draw(); };
    left.querySelector('#cDone').onclick = () => {
      if (!C.power) C.power = generatePower(C.race, topElement(scores));
      sfxPlay('uiOk'); raf = false; close(); root.remove(); onDone(C);
    };
  };
  const randomise = () => {
    const r = C.race; const keep = C.name;
    C.body = Math.random() < 0.5 ? 'm' : 'f'; C.height = 0.9 + Math.random() * 0.2; C.build = Math.random();
    C.hair = pick(OPTIONS.hair)[0]; const outs = OPTIONS.outfit.filter((o) => o[3].includes(r)); C.outfit = pick(outs)[0];
    const ws = OPTIONS.weapon.filter((w) => w[3].includes(r)); C.weapon = pick(ws)[0];
    C.mask = r === 'hollow' ? pick(OPTIONS.mask.slice(1))[0] : Math.random() < 0.15 ? 'mask_visored' : 'none';
    C.accessories = OPTIONS.accessory.filter(() => Math.random() < 0.25).map((a) => a[0]);
    C.colors.hair = pick(['#1c1a22', '#ff8a1a', '#e8e8f0', '#5fb6ff', '#2a0a10', '#ffd24a', '#7a3a1a', '#ff6aa8', '#3a5a3a']);
    C.power = generatePower(r, pick(Object.keys(ELEMENTS))); C.colors.glow = C.power.color; C.name = keep;
  };
  draw();
  return { tick, alive: () => raf };
}
function topElement(s) { const e = Object.entries(s).sort((a, b) => b[1] - a[1]); return e.length ? e[0][0] : 'spirit'; }
function powerText(race, p) {
  const E = ELEMENTS[p.element] || ELEMENTS.spirit;
  if (race === 'soul_reaper') return `Element: <b style="color:${p.color}">${E.kanji} ${E.name}</b>. Shikai command: <i>“${esc(p.releaseLine)}”</i>. Your special (L) becomes an elemental technique in Shikai and doubles in Bankai: <b>${esc(p.bankaiName)}</b>${p.bankaiKanji ? ` (${esc(p.bankaiKanji)})` : ''}, which also projects a domain.`;
  if (race === 'quincy') return `Schrift <b style="color:${p.color}">“${esc(p.schrift)}” — ${esc(p.schriftTitle)}</b>, granted by the Quincy King's blood. Letzt Stil grows your Heiligenschein halo; Vollständig <b>${esc(p.vollName)}</b> spreads wings of light and turns your volleys into Licht Regen.`;
  return `Aspect of death: <b style="color:${p.color}">${esc(p.aspect)}</b>. Your sealed Zanpakutō holds the ${esc(p.animal)} (${esc(p.animalEs)}) you were as a Hollow. Resurrección command: <i>“${esc(p.releaseLine)}”</i>. Segunda Etapa grows wings and unlocks Lanza del Relámpago-class power.`;
}
