// Bootstrap + game flow: title → creator → prologue → seamless open world (Karakura + gate realms).
import * as THREE from 'three';
import { initRenderer, renderFrame, R, fxUpdate, FX, impactFrame, shake } from './render.js';
import { buildCharacter, defaultCustom, applyPose, POSES } from './character.js';
import { initInput, buildTouch, pollInput, endFrame, consume, Input } from './input.js';
import { G, on, emit, Player, stepGame, updateCamera, grantXP, slowmo, killEnemy } from './game.js';
import { spawnEnemy, clearEnemies, randomArrancar } from './enemies.js';
import { clearProjectiles, castAbility } from './abilities.js';
import { updateFx, clearFx, aura, ring, burst, afterimage } from './vfx.js';
import { initAudio, sfxPlay, setMusic, updateMusic, heartbeat } from './audio.js';
import { buildKarakura, updateWorld, World } from './world.js';
import { OW, initOpenWorld, enterRealm, updateOpenWorld, onPortal, travel, respawn, realmsAvailable, mapData } from './openworld.js';
import { loadSave, writeSave, newProfile, RACE_INFO, DB } from './data.js';
import { initHud, updateHud, setObjective, toast, cutIn, realmCard, wipe, letterbox, skillsOverlay, helpOverlay, overlay, closeOverlay, resultScreen, hudVisible, setMapSource, togglePauseMenu } from './hud.js';
import { openCreator, slash } from './creator.js';
import { prologue, bridge, hint, updateHints, updateScene, inScene } from './story.js';
import { fanCredits } from './rig_fan.js';
import * as TITLE from './title.js';
import { addNextStory, startStoryHere } from './openworld.js';
import { initDirector, syncAllies, jumpTo, NODES, setStoryOff } from './story/director.js';
import { saga } from './story/state.js';
import { ensure as ensureProgression, openTree, initProgression } from './progression.js';

const Q = new URLSearchParams(location.search);
initRenderer(document.getElementById('gl'));
const FXTEST = !!Q.get('fxtest');
if (FXTEST) import('./fx/gallery.js').then((m) => m.runGallery());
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
    { short: 'URYŪ', name: 'Ishida Uryū', quote: 'Licht Regen!', custom: { race: 'quincy', fan: 'fan_uryu', hair: 'hair_short', accessories: ['acc_glasses', 'acc_pendant'], colors: { hair: '#1a1d2a', glow: '#8fe3ff' } }, ability: { id: 'ast_licht', name: 'Licht Regen', kanji: '光の雨', gameplay: { type: 'aoe', damage: 280, hits: 8, radius: 8, range: 20 }, vfx: { color: '#8fe3ff', shape: 'arrows' } } },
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
  applyPose(ch, ch.fan && d.custom.race === 'quincy' && !d.heal ? POSES.bowDraw : POSES.cast); afterimage(ch, d.custom.colors.glow, 0.3); sfxPlay('step');
  cutIn({ assist: true, player: { char: ch, yaw: p.yaw }, quote: d.quote, ms: 900 });
  const caster = { pos, yaw: p.yaw, char: ch, center: (o = new THREE.Vector3()) => o.copy(pos).setY(pos.y + 1), dmgMult: () => p.dmgMult(), profile: p.profile, buffs: {}, vel: new THREE.Vector3(), style: p.style, comboHits: 0, awaken: 0, maxHp: p.maxHp, hp: p.hp };
  setTimeout(() => {
    if (d.heal) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3); emit('hp'); aura(p, '#ffd24a', 2, 1.2); sfxPlay('heal'); }
    else { castAbility(caster, d.ability); p.comboHits += caster.comboHits; p.awaken = Math.min(100, p.awaken + caster.awaken); }
  }, 350);
  setTimeout(() => { afterimage(ch, d.custom.colors.glow, 0.3); R.scene.remove(ch.root); }, 1400);
});

// ---------------- open-world flow ----------------
// After the prologue the player is free in Karakura. Story missions, side fights, Garganta
// breaches and realm gates all live in the world (openworld.js); B opens a nearby gate or the travel menu.
let hintFlags = {};
on('kill', () => { if (G.profile && !G.profile.tutDone && !hintFlags.dash) { hintFlags.dash = 1; hint(Input.touchOn ? '<b>»</b> dashes — hold it to guard' : '<b>Shift</b> dashes — hold <b>Q</b> to guard', 6); } });
on('portal', () => onPortal());
function travelMenu() {
  if (G.mode !== 'play') return;
  if (OW.encounter && OW.encounter.enemies.some((e) => !e.dead)) { toast('You cannot open a gate in the middle of a fight', true); return; }
  G.paused = true; if (document.pointerLockElement) document.exitPointerLock();
  const race = G.player.race, own = race === 'soul_reaper' ? 'Senkaimon' : race === 'hollow' ? 'Garganta' : 'Gate';
  const names = { karakura: 'Karakura Town', soul: 'Soul Society', hueco: 'Hueco Mundo', hell: 'Hell' };
  const o = overlay(`<div class="top"><h2>Open a ${own}</h2></div><div class="menu" style="display:flex;flex-direction:column;gap:12px;max-width:340px">
    ${realmsAvailable().map((r) => `<button class="brushbtn" data-r="${r}"><span>${names[r]}</span></button>`).join('')}
    <button class="brushbtn small" data-r=""><span>Stay</span></button></div>`);
  o.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => { sfxPlay('ui'); closeOverlay(); G.paused = false; if (b.dataset.r) travel(b.dataset.r); }));
}
// story: node graph + cutscenes live in story/director.js; openworld places the markers
initOpenWorld({ travelMenu, touch: () => Input.touchOn });
initProgression();
function storyEnd(ending) {
  const st = G.stats; G.profile.tutDone = true; writeSave(G.profile);
  if (!ending) return;
  G.mode = 'cutscene';
  resultScreen({ title: 'STORY COMPLETE', rows: [['Ending', ending.toUpperCase()], ['Endings seen', `${saga().endings.length} / 4`], ['Enemies purified', st.kills], ['Level', G.profile.level]], button: 'Keep exploring', onDone: () => { G.mode = 'play'; } });
}
on('kill', (e) => { G.profile.kills++; grantXP(e.T ? e.T.xp : 20); G.player.style.rank > G.profile.bestRank && (G.profile.bestRank = G.player.style.rank); });
on('defeat', () => {
  if (G.mode === 'over' || G.checkpoint) return; // checkpoint.js (combat2) owns retry when present G.mode = 'over'; FX.monoTarget = 1; slowmo(0.3, 1.5);
  setTimeout(() => resultScreen({ title: 'DEFEATED', rows: [['Enemies purified', G.stats.kills], ['Max combo', G.stats.maxCombo]], button: 'Rise again', onDone: () => { FX.monoTarget = 0; G.player.dead = false; respawn(); } }), 1200);
});

// ---------------- start a game ----------------
function startGame(profile) {
  screen = 'game'; document.body.classList.add('ingame');
  if (titleStage) { R.scene.remove(titleStage.root); titleStage = null; }
  G.profile = profile; profile.vows = profile.custom.vows || profile.vows || [];
  if (G.player) R.scene.remove(G.player.char.root);
  G.player = new Player(profile);
  G.allies = ALLY_DEFS[profile.custom.race];
  saga(profile); ensureProgression(profile); if (profile.bonusHp) { G.player.maxHp += profile.bonusHp; G.player.hp = G.player.maxHp; }
  initDirector({ onNewNode: () => addNextStory(), onStoryEnd: storyEnd });
  setStoryOff(!!Q.get('auto') && !Q.get('prologue') && !Q.get('story')); // ?auto=… boots straight into free roam for tests
  if (Q.get('story') && NODES[Q.get('story')]) { const f = Q.get('faction'); if (f) { saga().faction = f; saga().allies = { gotei: ['rukia', 'renji'], quincy: ['uryu', 'orihime'], arrancar: ['grimmjow', 'nel'] }[f]; } jumpTo(Q.get('story')); }
  syncAllies(); if (!G.allies || !G.allies.length) G.allies = ALLY_DEFS[profile.custom.race];
  try { G.checkpoint && G.checkpoint.setSafePointHandler && G.checkpoint.setSafePointHandler(respawn); } catch (e) { /* optional */ }
  hudVisible(true); setMapSource(mapData); // HUD draws minimap + compass from the open-world data API
  Input.wantLock = !Input.touchOn;
  clearEnemies(); clearProjectiles(); clearFx(); G.mode = 'play';
  const realm = Q.get('realm') || (profile.world && profile.world.realm) || 'karakura';
  const sg = saga();
  const nodeRealm = () => { const n = NODES[sg.node]; if (!n) return null; return typeof n.realm === 'function' ? n.realm({ faction: sg.faction, flags: sg.flags, race: profile.custom.race }) : n.realm; };
  if (sg.node === 'a1_open' && !sg.done.a1_open && (!Q.get('auto') || Q.get('prologue'))) {
    enterRealm('karakura', { quiet: true, reuse: true }); profile.seenIntro = true;
    setTimeout(() => startStoryHere(), 50);
  } else if (Q.get('story')) {
    enterRealm(nodeRealm() || realm, { reuse: true });
    if (Q.get('here')) setTimeout(() => startStoryHere(), 50);
  } else enterRealm(realm, { reuse: true });
}

// ---------------- title ----------------
function showTitle() {
  screen = 'title'; hudVisible(false);
  if (TITLE.runTitle && !Q.get('oldtitle')) {
    try {
      const save = loadSave();
      const newGame = () => { screen = 'creator'; creator = openCreator((custom) => { creator = null; startGame(newProfile(custom)); }); };
      TITLE.runTitle({ renderer: R.renderer, scene: R.scene, save, footer: fanCredits().join(' · '), onNew: () => { initAudio(); newGame(); }, onContinue: () => { initAudio(); startGame(save); }, onHelp: () => { initAudio(); helpOverlay(); } });
      return;
    } catch (e) { console.error('runTitle failed, using fallback title', e); }
  }
  buildKarakura({});
  const save = loadSave();
  const t = document.createElement('div'); t.id = 'title'; t.className = 'screen';
  t.innerHTML = `<div class="logo">BLEACH<small>CONVERGENCE OF THE ABYSS</small></div>
  <div class="menu">${save ? `<button class="brushbtn" id="tCont"><span>Continue — ${save.custom.name} · LV ${save.level}</span></button>` : ''}
  <button class="brushbtn" id="tNew"><span>New Soul</span></button><button class="brushbtn small" id="tHelp"><span>Controls</span></button></div>${fanCredits().length ? `<div class="fancredit" style="position:absolute;left:16px;bottom:12px;font-size:11px;opacity:.7;letter-spacing:.04em;max-width:60vw">${fanCredits().join(' · ')} — private fan build, not for redistribution</div>` : ''}`;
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
  if (document.pointerLockElement) document.exitPointerLock();
  togglePauseMenu({ onSkills: () => { G.paused = true; openTree(() => { G.paused = false; }); }, onRestart: () => respawn(), onTitle: () => { writeSave(G.profile); location.search = ''; location.reload(); } });
}

// ---------------- main loop ----------------
initHud(); hudVisible(false); buildTouch(ui);
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  pollInput();
  if (screen === 'game') {
    if (consume('pause')) togglePause();
    if (consume('skills')) { if (frame.tree || document.getElementById('overlay')) { frame.tree && frame.tree.close && frame.tree.close(); frame.tree = null; closeOverlay(); G.paused = false; } else if (!document.getElementById('scene')) { G.paused = true; frame.tree = openTree(() => { frame.tree = null; G.paused = false; }) || null; } }
    if (Input._down.k_KeyH && !frame.h) { frame.h = true; if (!document.getElementById('overlay')) { G.paused = true; helpOverlay(() => (G.paused = false)); } } if (!Input._down.k_KeyH) frame.h = false;
    stepGame(dt);
    if (G.player && G.player.awaken >= 100 && !G.player.release && !hintFlags.rel && !G.paused) { hintFlags.rel = 1; hint(Input.touchOn ? 'Your gauge is full — tap <b>RELEASE</b>' : 'Gauge full — press <b>V</b> to release', 6); }
    if (!G.paused) { updateOpenWorld(dt); if (!OW.transition) updateCamera(dt); updateHud(dt); }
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
if (!FXTEST) showTitle();
// ?auto=race → skip menus (used by automated screenshot tests)
if (Q.get('auto') && !FXTEST) {
  document.getElementById('title')?.remove(); if (titleStage) R.scene.remove(titleStage.root);
  const c = defaultCustom(Q.get('auto') === '1' ? 'soul_reaper' : Q.get('auto'));
  const prof = newProfile(c); prof.level = +(Q.get('lv') || 1); if (Q.get('stage')) prof.stage = +Q.get('stage');
  startGame(prof);
}
if (!FXTEST) requestAnimationFrame(frame);
window.__story2 = { killAll: () => { for (const e of G.enemies) if (!e.dead) { try { killEnemy(e, { finisher: true }); } catch (err) { console.error(err); e.dead = true; } } }, jumpTo, saga: () => saga(), start: () => startStoryHere(), next: () => addNextStory() };
window.__G = G; window.__R = R; window.__OW = OW; window.__W = World; window.__travel = travel;
