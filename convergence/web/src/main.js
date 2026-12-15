// Bootstrap + game flow: title → creator → Karakura → Hueco Mundo → Hell → free play.
import * as THREE from 'three';
import { initRenderer, renderFrame, R, fxUpdate, FX, impactFrame, shake } from './render.js';
import { buildCharacter, defaultCustom, applyPose, POSES } from './character.js';
import { initInput, buildTouch, pollInput, endFrame, consume, Input } from './input.js';
import { G, on, emit, Player, stepGame, updateCamera, grantXP, slowmo } from './game.js';
import { spawnEnemy, clearEnemies, randomArrancar } from './enemies.js';
import { clearProjectiles, castAbility } from './abilities.js';
import { updateFx, clearFx, aura, ring, burst, afterimage } from './vfx.js';
import { initAudio, sfxPlay, setMusic, updateMusic, heartbeat } from './audio.js';
import { buildKarakura, buildHueco, buildHell, updateWorld, World } from './world.js';
import { loadSave, writeSave, newProfile, RACE_INFO, DB } from './data.js';
import { initHud, updateHud, setObjective, toast, cutIn, realmCard, wipe, letterbox, skillsOverlay, helpOverlay, overlay, closeOverlay, resultScreen, hudVisible } from './hud.js';
import { openCreator, slash } from './creator.js';
import { prologue, bridge, hint, updateHints, updateScene, inScene } from './story.js';

const Q = new URLSearchParams(location.search);
initRenderer(document.getElementById('gl'));
initInput(document.getElementById('gl'));
const ui = document.getElementById('ui');
let screen = 'title', creator = null, titleStage = null;

// ---------------- canon assists (summoned allies) ----------------
const ALLY_DEFS = {
  soul_reaper: [
    { short: 'RUKIA', name: 'Kuchiki Rukia', quote: 'Tsugi no Mai: Hakuren!', custom: { race: 'soul_reaper', body: 'f', height: 0.86, hair: 'hair_bob_strand', weapon: 'wpn_sode_white', colors: { hair: '#14131a', glow: '#bfe9ff' } }, ability: { id: 'ast_hakuren', name: 'Tsugi no Mai: Hakuren', kanji: '次の舞 白漣', gameplay: { type: 'aoe', damage: 260, radius: 7, range: 10, element: 'ice', status: 'freeze', duration: 3 }, vfx: { color: '#bfe9ff', shape: 'pillar' } } },
    { short: 'RENJI', name: 'Abarai Renji', quote: 'Hihiō Zabimaru!', custom: { race: 'soul_reaper', hair: 'hair_ponytail', weapon: 'wpn_nodachi', colors: { hair: '#c8202a', glow: '#ff5a3a' } }, ability: { id: 'ast_zabimaru', name: 'Hikotsu Taihō', kanji: '狒骨大砲', gameplay: { type: 'beam', damage: 300, range: 40, radius: 2, element: 'fire' }, vfx: { color: '#ff5a3a', color2: '#ffd0a0', shape: 'beam' } } },
  ],
  quincy: [
    { short: 'URYŪ', name: 'Ishida Uryū', quote: 'Licht Regen!', custom: { race: 'quincy', hair: 'hair_short', accessories: ['acc_glasses', 'acc_pendant'], colors: { hair: '#1a1d2a', glow: '#8fe3ff' } }, ability: { id: 'ast_licht', name: 'Licht Regen', kanji: '光の雨', gameplay: { type: 'aoe', damage: 280, hits: 8, radius: 8, range: 20 }, vfx: { color: '#8fe3ff', shape: 'arrows' } } },
    { short: 'ORIHIME', name: 'Inoue Orihime', quote: 'Sōten Kisshun — I reject!', custom: { race: 'quincy', body: 'f', hair: 'hair_long_straight', outfit: 'outfit_casual', weapon: 'wpn_gauntlets', colors: { hair: '#ff8a3a', glow: '#ffd24a' } }, ability: { id: 'ast_soten', name: 'Sōten Kisshun', kanji: '双天帰盾', gameplay: { type: 'heal', damage: 400, duration: 3 }, vfx: { color: '#ffd24a', shape: 'dome' } }, heal: true },
  ],
  hollow: [
    { short: 'GRIMMJOW', name: 'Grimmjow Jaegerjaquez', quote: 'Gran Rey Cero!', custom: { race: 'hollow', hair: 'hair_wild_spikes', mask: 'mask_jaw_fragment', colors: { hair: '#4ab8ff', glow: '#4ab8ff' } }, ability: { id: 'ast_granrey', name: 'Gran Rey Cero', kanji: '王虚の閃光', gameplay: { type: 'beam', damage: 340, range: 45, radius: 2.4 }, vfx: { color: '#4ab8ff', color2: '#ffffff', shape: 'beam' } } },
    { short: 'NEL', name: 'Nelliel Tu Odelschwanck', quote: 'Cero Doble!', custom: { race: 'hollow', body: 'f', hair: 'hair_long_flowing', mask: 'mask_horn_fragment', colors: { hair: '#5aff9a', glow: '#ff5aa8' } }, ability: { id: 'ast_doble', name: 'Cero Doble', kanji: '虚閃 二重', gameplay: { type: 'beam', damage: 300, range: 40, radius: 2 }, vfx: { color: '#ff5aa8', color2: '#ffffff', shape: 'beam' } } },
  ],
};
function allyCustom(d) { const c = defaultCustom(d.custom.race); const base = c.colors; Object.assign(c, d.custom); c.colors = { ...base, ...d.custom.colors }; c.name = d.name; return c; }
on('assist', (i) => {
  const p = G.player; if (!p || p.dead || G.mode !== 'play') return;
  if ((G.profile.vows || []).includes('lone_wolf')) { return; }
  const d = G.allies[i]; if (!d || p.assistCd[i] > 0) return;
  p.assistCd[i] = 12;
  const ch = buildCharacter(allyCustom(d));
  const side = new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw)).multiplyScalar(i ? -1.6 : 1.6);
  const pos = p.pos.clone().add(side); ch.root.position.copy(pos); ch.root.rotation.y = p.yaw; R.scene.add(ch.root);
  applyPose(ch, POSES.cast); afterimage(ch, d.custom.colors.glow, 0.3); sfxPlay('step');
  cutIn({ assist: true, player: { char: ch, yaw: p.yaw }, quote: d.quote, ms: 900 });
  const caster = { pos, yaw: p.yaw, char: ch, center: (o = new THREE.Vector3()) => o.copy(pos).setY(pos.y + 1), dmgMult: () => p.dmgMult(), profile: p.profile, buffs: {}, vel: new THREE.Vector3(), style: p.style, comboHits: 0, awaken: 0, maxHp: p.maxHp, hp: p.hp };
  setTimeout(() => {
    if (d.heal) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3); emit('hp'); aura(p, '#ffd24a', 2, 1.2); sfxPlay('heal'); }
    else { castAbility(caster, d.ability); p.comboHits += caster.comboHits; p.awaken = Math.min(100, p.awaken + caster.awaken); }
  }, 350);
  setTimeout(() => { afterimage(ch, d.custom.colors.glow, 0.3); R.scene.remove(ch.root); }, 1400);
});

// ---------------- release / ultimate presentation ----------------
on('release', ({ tier, player }) => {
  const p = player, pw = p.custom.power || {}, info = RACE_INFO[p.race];
  const name = tier === 0 ? 'Reiatsu Burst' : info.releases[tier - 1];
  const kanji = tier === 0 ? 'REIATSU BURST' : tier === 1 ? (p.race === 'soul_reaper' ? 'SHIKAI' : p.race === 'quincy' ? 'LETZT STIL' : 'RESURRECCIÓN') : (p.race === 'soul_reaper' ? 'BANKAI' : p.race === 'quincy' ? 'VOLLSTÄNDIG' : 'SEGUNDA ETAPA');
  letterbox(true); FX.monoTarget = 0.85; setMusic({ release: true }); slowmo(0.2, 2.5);
  const line = tier === 0 ? '' : tier === 1 ? (p.race === 'quincy' ? 'Letzt Stil.' : pw.releaseLine || '') : p.race === 'soul_reaper' ? `Bankai — ${pw.bankaiName || ''}` : p.race === 'quincy' ? `Vollständig — ${pw.vollName || pw.bankaiName || ''}` : `Resurrección: Segunda Etapa`;
  if (line) toast(line, false, pw.color || '#fff');
  heartbeat(3, () => {
    cutIn({ title: kanji, sub: tier && pw.spiritName ? pw.spiritName : '', color: pw.color || p.custom.colors.glow, player: p, ms: 1600 });
    impactFrame(6); shake(1); sfxPlay('choirHit');
    ring(p.pos.clone().setY(0.2), p.custom.colors.glow, 12, 0.8); burst(p.center(new THREE.Vector3()), p.custom.colors.glow, 40, 14, 1, 0.2);
    // shockwave knocks enemies back
    for (const e of G.enemies) if (!e.dead && e.pos.distanceTo(p.pos) < 10) { e.vel.add(e.pos.clone().sub(p.pos).setY(0).normalize().multiplyScalar(14 / e.mass)); e.hitstun = Math.max(e.hitstun, 40); }
    setTimeout(() => { letterbox(false); FX.monoTarget = 0; p.beginRelease(tier); }, 1100);
  });
});
on('ultimate', ({ name, player }) => {
  letterbox(true); slowmo(0.3, 1.2);
  cutIn({ title: name, sub: 'ULTIMATE', color: player.custom.colors.glow, player, ms: 1250 });
  sfxPlay('taiko'); setTimeout(() => letterbox(false), 1250);
});

// ---------------- stage flow ----------------
const STAGES = [
  { realm: 'karakura', title: 'KARAKURA TOWN', sub: 'WORLD OF THE LIVING', build: () => buildKarakura({}), waves: [
    { text: 'Hollows are breaking through the sky. Purify them.', spawn: [['grunt', 4]] },
    { text: 'More are coming — an Adjuchas leads them.', spawn: [['grunt', 3], ['adjuchas', 2]] },
    { text: 'An Arrancar descends from the Garganta.', spawn: [['arrancar', 1, { name: 'Arrancar Scout' }], ['grunt', 2]] },
    { text: 'The sky tears open — a Menos Grande!', spawn: [['menos', 1], ['grunt', 2]] },
  ], exit: 'Open a Garganta to Hueco Mundo [B]' },
  { realm: 'hueco', title: 'HUECO MUNDO', sub: 'THE DESERT BEYOND THE GARGANTA', build: () => buildHueco(), waves: [
    { text: 'The desert stirs. Adjuchas packs hunt here.', spawn: [['adjuchas', 3], ['grunt', 2]] },
    { text: 'Arrancar guards of Las Noches.', spawn: [['arrancar', 2], ['adjuchas', 1]] },
    { text: 'A Privaron Espada blocks the way.', spawn: [['arrancar', 1, { name: 'Privaron Espada', hp: 3200, def: 55, bossBar: true, poise: 140, dmg: 110 }]] },
  ], exit: 'The ground splits — the Gate of Hell answers [B]' },
  { realm: 'hell', title: 'HELL', sub: 'THE CONVERGENCE OF THE ABYSS', build: () => buildHell(), waves: [
    { text: 'Sinners claw at the chains.', spawn: [['grunt', 4], ['adjuchas', 2]] },
    { text: 'A Togabito breaks its shackles.', spawn: [['togabito', 1]] },
  ], exit: null },
];
let stage = null, waveI = 0, waveDelay = 0, exitOpen = false, freePlay = false;

function startStage(idx, opts = {}) {
  clearEnemies(); clearProjectiles(); clearFx();
  const S = STAGES[idx % STAGES.length]; stage = S; waveI = 0; waveDelay = 2; exitOpen = false;
  freePlay = idx >= STAGES.length || opts.free;
  const { spawn } = S.build();
  G.profile.stage = idx; writeSave(G.profile);
  const p = G.player;
  p.pos.copy(spawn); p.vel.set(0, 0, 0); p.hp = p.maxHp; p.dead = false; p.state = 'neutral'; p.res = p.maxRes * (p.race === 'hollow' ? 0.5 : 1);
  if (p.release) p.endRelease();
  G.cam.yaw = Math.PI; G.lock = null; G.combatT = 0; G.mode = 'play';
  FX.gradeTarget = S.realm === 'hell' ? 0.1 : S.realm === 'hueco' ? 0.2 : 0; FX.grade.set(S.realm === 'hell' ? '#ff8a7a' : S.realm === 'hueco' ? '#e8eaff' : '#ffffff');
  setMusic({ realm: S.realm, inCombat: false, intensity: 0 });
  if (!opts.quiet) { wipe(); realmCard(S.title, freePlay ? S.sub + ' · FREE PLAY' : S.sub); }
  setObjective('');
}
function spawnWave(w) {
  const p = G.player;
  for (const [type, n, o] of w.spawn) for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, d = type === 'menos' ? 30 : 12 + Math.random() * 8;
    const pos = p.pos.clone().add(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d)); pos.y = 0;
    const lvlScale = 1 + (G.profile.level - 1) * 0.12;
    const e = spawnEnemy(type, pos, o ? { ...o } : undefined); e.maxHp = e.hp = Math.round(e.hp * lvlScale);
  }
  setObjective(w.text);
  if (!G.profile.tutDone && stage.realm === 'karakura' && !freePlay) {
    const T = Input.touchOn;
    if (waveI === 0) hint(T ? 'Tap <b>ATTACK</b> to strike — hold it for a heavy blow' : '<b>J</b> / left click to attack — <b>K</b> / right click for a heavy blow', 7);
    if (waveI === 1) hint(T ? '<b>✦</b> is your special — the small glowing buttons are your techniques' : '<b>L</b> special — <b>1–4</b> techniques', 7);
    if (waveI === 2) hint(T ? 'The gold button calls your ally' : '<b>T</b> / <b>G</b> call your allies', 6);
  }
}
let hintFlags = {};
on('kill', () => { if (G.profile && !G.profile.tutDone && !hintFlags.dash) { hintFlags.dash = 1; hint(Input.touchOn ? '<b>»</b> dashes — hold it to guard' : '<b>Shift</b> dashes — hold <b>Q</b> to guard', 6); } });
function updateStage(dt) {
  if (!stage || G.mode === 'cutscene') return;
  const alive = G.enemies.filter((e) => !e.dead).length;
  if (alive > 0) return;
  if (freePlay) {
    waveDelay -= dt; if (waveDelay > 0) return; waveDelay = 3; waveI++;
    const pool = stage.realm === 'hell' ? ['grunt', 'adjuchas', 'arrancar'] : stage.realm === 'hueco' ? ['adjuchas', 'arrancar'] : ['grunt', 'adjuchas'];
    const n = Math.min(8, 2 + Math.floor(waveI / 2));
    const spawn = []; for (let i = 0; i < n; i++) spawn.push([pool[Math.floor(Math.random() * pool.length)], 1]);
    if (waveI % 5 === 0) spawn.push([stage.realm === 'hell' ? 'togabito' : 'menos', 1]);
    spawnWave({ text: `Wave ${waveI} · [B] change realm`, spawn }); exitOpen = true;
    return;
  }
  if (waveI < stage.waves.length) {
    waveDelay -= dt; if (waveDelay > 0) return;
    spawnWave(stage.waves[waveI]); waveI++; waveDelay = 2.5;
    return;
  }
  if (!exitOpen) {
    exitOpen = true;
    if (stage.exit) chapterBridge(G.profile.stage);
    else bridge(null, ['The Togabito fell, and the chains fell silent — for now.', 'But a breach means someone opened it. Somewhere, the Abyss is still converging.'], () => victory());
  }
}
on('portal', () => {
  if (!exitOpen || G.mode !== 'play') { toast(freePlay ? 'Clear the wave first' : 'The way is sealed — defeat the enemies', true); return; }
  const next = freePlay ? (G.profile.stage + 1) % STAGES.length : G.profile.stage + 1;
  const p = G.player;
  sfxPlay(stage.realm === 'karakura' ? 'garganta' : 'senkaimon'); ring(p.pos.clone().setY(1.5), '#000000', 3, 1.2, false, 0.4); impactFrame(3);
  G.mode = 'cutscene';
  setTimeout(() => startStage(freePlay ? next : next, { free: freePlay }), 900);
});
const BRIDGES = {
  0: { caps: ['The Menos fell. But the tear above Karakura kept widening.'], ally: {
    soul_reaper: ['RUKIA', 'The trail leads through the Garganta, into Hueco Mundo. Go — I will report to the Thirteenth.'],
    quincy: ['URYŪ', 'It leads into Hueco Mundo. Urahara can open a way. Don\'t make me regret vouching for you.'],
    hollow: ['GRIMMJOW', 'The stink leads home. Hueco Mundo. Tear us a Garganta — you know how.'] } },
  1: { caps: ['Beneath the white sand, black chains rose out of the dark.', 'The Gates of Hell were opening — on their own.'], self: 'If Hell is breaking open... then that is where the Hollows are being pulled.' },
};
function chapterBridge(idx) {
  const b = BRIDGES[idx]; const p = G.player, race = p.race; const n = (p.custom.name || 'Nameless').toUpperCase();
  const lines = []; const colors = {};
  if (b.ally) { const [who, text] = b.ally[race]; lines.push([who, text]); colors[who] = G.allies[0].custom.colors.glow; }
  if (b.self) lines.push([n, b.self]);
  bridge(lines, b.caps, () => { sfxPlay(stage.realm === 'karakura' ? 'garganta' : 'senkaimon'); impactFrame(3); G.mode = 'cutscene'; setTimeout(() => startStage(idx + 1), 700); }, { colors });
}
function victory() {
  G.mode = 'cutscene'; const st = G.stats;
  grantXP(500);
  G.profile.tutDone = true; writeSave(G.profile);
  resultScreen({ title: 'PROLOGUE COMPLETE', rows: [['Enemies purified', st.kills], ['Max combo', st.maxCombo], ['Damage dealt', Math.round(st.dmg)], ['Level', G.profile.level]], button: 'Free play', onDone: () => startStage(0, { free: true }) });
}
on('kill', (e) => { G.profile.kills++; grantXP(e.T ? e.T.xp : 20); G.player.style.rank > G.profile.bestRank && (G.profile.bestRank = G.player.style.rank); });
on('defeat', () => {
  if (G.mode === 'over') return; G.mode = 'over'; FX.monoTarget = 1; slowmo(0.3, 1.5);
  setTimeout(() => resultScreen({ title: 'DEFEATED', rows: [['Enemies purified', G.stats.kills], ['Max combo', G.stats.maxCombo]], button: 'Rise again', onDone: () => { FX.monoTarget = 0; G.player.dead = false; startStage(G.profile.stage, { free: freePlay }); } }), 1200);
});

// ---------------- start a game ----------------
function startGame(profile) {
  screen = 'game'; document.body.classList.add('ingame');
  if (titleStage) { R.scene.remove(titleStage.root); titleStage = null; }
  G.profile = profile; profile.vows = profile.custom.vows || profile.vows || [];
  if (G.player) R.scene.remove(G.player.char.root);
  G.player = new Player(profile);
  G.allies = ALLY_DEFS[profile.custom.race];
  hudVisible(true);
  Input.wantLock = !Input.touchOn;
  if (!profile.seenIntro && !Q.get('auto')) {
    startStage(0, { quiet: true });
    prologue(profile.custom.race, G.allies[0], allyCustom, () => { profile.seenIntro = true; writeSave(profile); waveDelay = 1.2; });
  } else startStage(Math.min(profile.stage || 0, STAGES.length - 1));
}

// ---------------- title ----------------
function showTitle() {
  screen = 'title'; hudVisible(false);
  buildKarakura({});
  const save = loadSave();
  const t = document.createElement('div'); t.id = 'title'; t.className = 'screen';
  t.innerHTML = `<div class="logo">BLEACH<small>CONVERGENCE OF THE ABYSS</small></div>
  <div class="menu">${save ? `<button class="brushbtn" id="tCont"><span>Continue — ${save.custom.name} · LV ${save.level}</span></button>` : ''}
  <button class="brushbtn" id="tNew"><span>New Soul</span></button><button class="brushbtn small" id="tHelp"><span>Controls</span></button></div>`;
  ui.appendChild(t);
  const go = (fn) => () => { initAudio(); sfxPlay('uiOk'); t.classList.add('leaving'); slash(() => { t.remove(); if (titleStage) { R.scene.remove(titleStage.root); titleStage = null; } fn(); }); };
  t.querySelector('#tNew').onclick = go(() => { screen = 'creator'; creator = openCreator((custom) => { creator = null; startGame(newProfile(custom)); }); });
  if (save) t.querySelector('#tCont').onclick = go(() => startGame(save));
  t.querySelector('#tHelp').onclick = () => { initAudio(); helpOverlay(); };
  // title diorama: player-like figure on a rooftop
  titleStage = buildCharacter(save ? save.custom : defaultCustom('soul_reaper')); titleStage.root.position.set(0, 0, 0); applyPose(titleStage, POSES.taunt); R.scene.add(titleStage.root);
}

// ---------------- pause ----------------
function togglePause() {
  if (document.getElementById('overlay')) { closeOverlay(); G.paused = false; return; }
  G.paused = true; if (document.pointerLockElement) document.exitPointerLock();
  const o = overlay(`<div class="top"><h2>Paused</h2></div>
  <div class="menu" style="display:flex;flex-direction:column;gap:12px;max-width:320px">
  <button class="brushbtn" data-a="resume"><span>Resume</span></button><button class="brushbtn" data-a="skills"><span>Techniques</span></button>
  <button class="brushbtn" data-a="help"><span>Controls</span></button><button class="brushbtn" data-a="restart"><span>Restart area</span></button>
  <button class="brushbtn" data-a="title"><span>Save &amp; quit to title</span></button></div>`);
  o.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
    const a = b.dataset.a; sfxPlay('ui');
    if (a === 'resume') { closeOverlay(); G.paused = false; }
    if (a === 'skills') skillsOverlay(() => { G.paused = false; });
    if (a === 'help') helpOverlay(() => { G.paused = false; });
    if (a === 'restart') { closeOverlay(); G.paused = false; startStage(G.profile.stage, { free: freePlay }); }
    if (a === 'title') { writeSave(G.profile); location.search = ''; location.reload(); }
  }));
}

// ---------------- main loop ----------------
initHud(); hudVisible(false); buildTouch(ui);
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  pollInput();
  if (screen === 'game') {
    if (consume('pause')) togglePause();
    if (consume('skills')) { if (document.getElementById('overlay')) { closeOverlay(); G.paused = false; } else { G.paused = true; skillsOverlay(() => { G.paused = false; }); } }
    if (Input._down.k_KeyH && !frame.h) { frame.h = true; if (!document.getElementById('overlay')) { G.paused = true; helpOverlay(() => (G.paused = false)); } } if (!Input._down.k_KeyH) frame.h = false;
    stepGame(dt);
    if (G.player && G.player.awaken >= 100 && !G.player.release && !hintFlags.rel && !G.paused) { hintFlags.rel = 1; hint(Input.touchOn ? 'Your gauge is full — tap <b>RELEASE</b>' : 'Gauge full — press <b>V</b> to release', 6); }
    if (!G.paused) { updateStage(dt); updateCamera(dt); updateHud(dt); }
    if (G.ticked || G.paused) endFrame();
  } else {
    if (creator) creator.tick(dt);
    else if (titleStage) { const t = now / 1000; R.camera.position.set(Math.sin(t * 0.1) * 6, 2.2, 6 + Math.cos(t * 0.1) * 2); R.camera.lookAt(0, 1.4, 0); }
    endFrame();
  }
  updateScene(dt); updateHints(dt);
  if (!G.paused || inScene()) updateFx(dt);
  fxUpdate(dt); World.focus = screen === "game" && G.player ? G.player.pos : null; updateWorld(dt, R.camera.position); updateMusic(dt);
  renderFrame(now / 1000);
  requestAnimationFrame(frame);
}
showTitle();
// ?auto=race → skip menus (used by automated screenshot tests)
if (Q.get('auto')) {
  document.getElementById('title')?.remove(); if (titleStage) R.scene.remove(titleStage.root);
  const c = defaultCustom(Q.get('auto') === '1' ? 'soul_reaper' : Q.get('auto'));
  const prof = newProfile(c); prof.level = +(Q.get('lv') || 1); if (Q.get('stage')) prof.stage = +Q.get('stage');
  startGame(prof);
}
requestAnimationFrame(frame);
window.__G = G; window.__R = R;
