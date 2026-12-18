// Open-world loop: realm streaming + cinematic gate transitions, story missions and side
// activities as glowing POIs, a dynamic encounter director (sky-crack Garganta breaches that
// drop Hollows into the street, roaming Hollow packs, Menos sightings), civilian panic, respawn,
// and the data that feeds the minimap/compass.
import * as THREE from 'three';
import { R, FX, impactFrame, shake } from './render.js';
import { G, emit, grantXP, snapCamera } from './game.js';
import { spawnEnemy } from './enemies.js';
import { defaultCustom } from './character.js';
import { ring, burst, pillar } from './vfx.js';
import { sfxPlay, setMusic } from './audio.js';
import { World, buildKarakura, buildHueco, buildHell, buildSoulSociety, groundAt, collidersNear } from './world.js';
import { districtAt } from './karakura.js';
import { writeSave } from './data.js';
import { setObjective, toast, realmCard, wipe, letterbox } from './hud.js';
import * as HUD from './hud.js';
import { hint } from './story.js';
import { initCity, panic, City } from './npc.js';
import { SIDE, GATES, REALM_INFO, KIND_COL, makeMarker, tickMarker, mapSnapshot } from './missions.js';
import { nodeMission, beginNode, completeNode } from './story/director.js';
import { saga } from './story/state.js';
import { castCustom } from './cast.js';
import { addMerit } from './progression.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const OW = { pois: [], trackedId: null, objective: '', district: '', encounter: null, transition: null, dir: { t: 50 }, packs: [], hooks: {}, realm: null, busy: false, gateFx: [] };
const BUILD = { karakura: () => buildKarakura({}), hueco: () => buildHueco(), hell: () => buildHell(), soul: () => buildSoulSociety() };
const DISTRICT_NAME = { river: 'ONOSE RIVERBANK', arcade: 'HANAMICHI ARCADE', park: 'KŌEN PARK', station: 'STATION FRONT', school: 'KARAKURA HIGH', downtown: 'DOWNTOWN KARAKURA', residential: 'RESIDENTIAL STREETS' };

export function initOpenWorld(hooks = {}) { OW.hooks = hooks; }
function prof() { const p = G.profile; p.world ||= { realm: 'karakura', story: 0, cd: {} }; p.world.cd ||= {}; return p.world; }
export function currentStory() { return saga() ? nodeMission() : null; }
const storyDone = (id) => !!(saga() && saga().done[id]);

// ---------------- realm entry ----------------
export function enterRealm(id, opts = {}) {
  clearEncounter(true);
  for (const e of G.enemies) e.destroy && e.destroy(); G.enemies.length = 0;
  if (!(World.realm === id && opts.reuse)) BUILD[id]();
  OW.realm = id; OW.pois = []; OW.packs = []; OW.gateFx = []; OW.dir.t = opts.firstBreach ?? (id === 'karakura' ? 70 : 50); OW.district = '';
  World.landmarks.home = World.spawn.clone().add(V(16, 0, 8));
  World.landmarks.front = World.spawn.clone().add(V(0, 0, (World.spawnYaw ? -1 : 1) * 45));
  if (id === 'karakura') initCity({ civs: 84, cars: 26 });
  const w = prof(); w.realm = id; if (G.profile) writeSave(G.profile);
  const p = G.player;
  if (p) {
    const at = opts.at || World.spawn; p.pos.copy(at); p.pos.y = groundAt(at.x, at.z, 50); p.vel.set(0, 0, 0);
    if (p.release && p.endRelease) p.endRelease();
    p.yaw = opts.yaw ?? World.spawnYaw ?? 0; G.cam.yaw = p.yaw + Math.PI; G.lock = null; G.combatT = 0;
    try { snapCamera(); } catch (e) { /* camera module may differ */ }
  }
  buildPOIs();
  setMusic({ realm: id === 'soul' ? 'soul_society' : id, inCombat: false, intensity: 0 });
  FX.realm = id; FX.sunPos = World.sunWorld;
  if (!opts.quiet) { const I = REALM_INFO[id]; realmCard(I.title, I.sub); }
  refreshObjective(true);
}

function lm(key) { const v = World.landmarks[key]; return v ? v.clone() : World.spawn.clone(); }
function addPOI(o) {
  const pos = o.pos.clone(); pos.y = groundAt(pos.x, pos.z, pos.y + 2);
  const poi = { radius: 14, active: true, color: KIND_COL[o.kind], ...o, pos };
  poi.marker = makeMarker(o.kind, pos, poi.color);
  OW.pois.push(poi); return poi;
}
function removePOI(poi) { poi.active = false; if (poi.marker) { World.group.remove(poi.marker); poi.marker = null; } OW.pois = OW.pois.filter((o) => o !== poi); }
function buildPOIs() {
  const realm = OW.realm, w = prof();
  // story (node graph in story/director.js)
  const s = currentStory();
  if (s && s.realm === realm && !s.auto) { const poi = addStoryPOI(s); OW.trackedId = poi.id; }
  else OW.trackedId = null;
  // side activities
  const now = Date.now() / 1000;
  for (const sd of SIDE[realm] || []) {
    if (sd.after && !storyDone(sd.after)) continue;
    if ((w.cd[sd.id] || 0) > now) continue;
    addPOI({ id: sd.id, kind: sd.kind, label: sd.title, pos: lm(sd.at), mission: sd });
  }
  // gates
  for (const g of GATES[realm] || []) {
    const pos = lm(g.at); if (g.offset) pos.add(V(...g.offset));
    const poi = addPOI({ id: 'gate_' + g.to + '_' + g.at, kind: 'gate', label: g.label, pos, gateTo: g.to, radius: 5 });
    gateVisual(g.kind, poi.pos);
  }
  // roaming packs
  const nPacks = { karakura: 3, hueco: 4, soul: 2, hell: 3 }[realm] || 0;
  for (let i = 0; i < nPacks; i++) spawnPack();
  if (OW.trackedId == null) { const first = OW.pois.find((o) => o.kind !== 'gate') || OW.pois[0]; OW.trackedId = first ? first.id : null; }
}

// ---------------- gate visuals (original designs) ----------------
function gateVisual(kind, pos) {
  const g = new THREE.Group(); g.position.copy(pos);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.noOutline = true; g.add(m); return m; };
  if (kind === 'senkaimon') {
    // a tall timber frame with luminous paper panels and a tiled cap
    const wood = new THREE.MeshToonMaterial({ color: '#4a3428' }), paper = new THREE.MeshBasicMaterial({ color: '#fff6e0', side: THREE.DoubleSide });
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.6, 7.5, 0.6), wood, s * 2.6, 3.75, 0);
    add(new THREE.BoxGeometry(7.2, 0.6, 1.2), wood, 0, 7.6, 0); add(new THREE.BoxGeometry(8.4, 0.4, 2.2), new THREE.MeshToonMaterial({ color: '#2f3644' }), 0, 8.1, 0);
    const p = add(new THREE.PlaneGeometry(4.6, 7), paper, 0, 3.6, 0); g.userData.glow = p;
    for (let k = -1; k <= 1; k++) add(new THREE.BoxGeometry(0.08, 7, 0.1), wood, k * 1.15, 3.6, 0);
  } else if (kind === 'garganta') {
    // a hovering black tear with a pale-blue rim
    const tear = new THREE.Shape(); const N = 18; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, rr = 1 + (i % 2 ? 0.18 : -0.1); const x = Math.cos(a) * 1.5 * rr, y = Math.sin(a) * 3 * rr; i ? tear.lineTo(x, y) : tear.moveTo(x, y); }
    add(new THREE.ShapeGeometry(tear), new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.DoubleSide }), 0, 3.6, 0);
    const rim = add(new THREE.RingGeometry(1.6, 1.85, 32), new THREE.MeshBasicMaterial({ color: '#6ac8ff', side: THREE.DoubleSide, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }), 0, 3.6, 0.01); rim.scale.set(1, 1.9, 1); g.userData.glow = rim;
  } else {
    // gate of Hell: two dark pillars, red-lit doors bound with chains
    const st = new THREE.MeshToonMaterial({ color: '#1e1012' });
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(1.2, 9, 1.2), st, s * 3.2, 4.5, 0);
    add(new THREE.BoxGeometry(8, 1.2, 1.4), st, 0, 9.2, 0);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(2.7, 7.6, 0.3), new THREE.MeshToonMaterial({ color: '#3a1416' }), s * 1.4, 3.8, 0);
    const glow = add(new THREE.PlaneGeometry(5.4, 7.6), new THREE.MeshBasicMaterial({ color: '#ff3a1a', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 0, 3.8, 0.2); g.userData.glow = glow;
    for (const y of [2.5, 5]) add(new THREE.BoxGeometry(6.2, 0.22, 0.22), new THREE.MeshToonMaterial({ color: '#6a6068' }), 0, y, 0.3);
  }
  g.userData.kind = kind; World.group.add(g); OW.gateFx.push(g);
  // face the player's usual approach (toward the realm spawn)
  const sp = World.spawn; g.rotation.y = Math.atan2(sp.x - pos.x, sp.z - pos.z);
  return g;
}

// ---------------- packs (roaming Hollow patrols) ----------------
function randomStreetPoint(minD, maxD) {
  const p = G.player ? G.player.pos : World.spawn;
  for (let i = 0; i < 20; i++) {
    let x, z;
    if (World.nav) { const n = World.nav.nodes[Math.floor(Math.random() * World.nav.nodes.length)]; x = n.x; z = n.z; }
    else { const a = Math.random() * Math.PI * 2, d = minD + Math.random() * (maxD - minD); x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d; }
    const d = Math.hypot(x - p.x, z - p.z); if (d < minD || d > maxD) continue;
    const B = World.bounds; if (B && (x < B.minX + 10 || x > B.maxX - 10 || z < B.minZ + 10 || z > B.maxZ - 10)) continue;
    if (collidersNear(x, z).some((c) => c.h > 1.5 && x > c.minX - 2 && x < c.maxX + 2 && z > c.minZ - 2 && z < c.maxZ + 2)) continue;
    return V(x, 0, z);
  }
  return null;
}
function spawnPack() {
  const pos = randomStreetPoint(90, 260); if (!pos) return;
  const pool = { karakura: ['grunt', 'grunt', 'adjuchas'], hueco: ['adjuchas', 'grunt', 'arrancar'], soul: ['grunt', 'adjuchas'], hell: ['grunt', 'adjuchas', 'arrancar'] }[OW.realm];
  const n = 2 + Math.floor(Math.random() * 3), spec = [];
  for (let i = 0; i < n; i++) spec.push([pool[Math.floor(Math.random() * pool.length)], 1]);
  const wisp = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: '#120a18', transparent: true, opacity: 0.55, depthWrite: false });
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), m); s.userData.noOutline = true; wisp.add(s); }
  wisp.position.copy(pos); World.group.add(wisp);
  OW.packs.push({ pos, spec, wisp, target: null, t: Math.random() * 10 });
}
function tickPacks(dt, p) {
  for (let i = OW.packs.length - 1; i >= 0; i--) {
    const k = OW.packs[i]; k.t += dt;
    if (!k.target || k.pos.distanceTo(k.target) < 2) { k.target = World.nav ? (() => { const n = World.nav.nodes[Math.floor(Math.random() * World.nav.nodes.length)]; return Math.hypot(n.x - k.pos.x, n.z - k.pos.z) < 80 ? V(n.x, 0, n.z) : k.pos.clone().add(V((Math.random() - 0.5) * 40, 0, (Math.random() - 0.5) * 40)); })() : k.pos.clone().add(V((Math.random() - 0.5) * 40, 0, (Math.random() - 0.5) * 40)); }
    const d = k.target.clone().sub(k.pos).setY(0); if (d.length() > 0.01) k.pos.addScaledVector(d.normalize(), dt * 2.2);
    const B = World.bounds; if (B) { k.pos.x = Math.max(B.minX + 8, Math.min(B.maxX - 8, k.pos.x)); k.pos.z = Math.max(B.minZ + 8, Math.min(B.maxZ - 8, k.pos.z)); }
    k.pos.y = groundAt(k.pos.x, k.pos.z, 2);
    k.wisp.position.copy(k.pos); k.wisp.children.forEach((s, j) => { s.position.set(Math.sin(k.t * 1.3 + j) * 1.4, 1 + Math.sin(k.t * 2 + j * 2) * 0.8 + j * 0.25, Math.cos(k.t * 1.1 + j * 1.7) * 1.4); s.scale.setScalar(0.6 + 0.4 * Math.sin(k.t * 3 + j)); });
    const dist = k.pos.distanceTo(p.pos);
    if (dist < 32 && !OW.encounter && G.mode === 'play') {
      World.group.remove(k.wisp); OW.packs.splice(i, 1);
      startEncounter({ kind: 'pack', label: 'Hollow pack', pos: k.pos.clone(), mission: { title: 'Hollow pack', waves: [{ text: 'A Hollow pack has caught your scent!', spawn: k.spec }] } }, true);
      setTimeout(() => { if (OW.realm) spawnPack(); }, 60000);
    }
  }
}

// ---------------- encounters ----------------
function scaleEnemy(e) { const lv = G.profile ? G.profile.level : 1; const k = 1 + (lv - 1) * 0.12; e.maxHp = e.hp = Math.round(e.hp * k); }
function spawnWave(enc, wave) {
  const p = G.player; const c = enc.center;
  for (const [type, n, o] of wave.spawn) for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, d = type === 'menos' ? 26 : 7 + Math.random() * 8;
    // spawn between the encounter centre and the player so they meet in the street
    const base = enc.kind === 'pack' || enc.kind === 'breach' ? c : p.pos.clone().lerp(c, 0.4);
    const pos = base.clone().add(V(Math.cos(a) * d, 0, Math.sin(a) * d));
    const B = World.bounds; if (B) { pos.x = Math.max(B.minX + 4, Math.min(B.maxX - 4, pos.x)); pos.z = Math.max(B.minZ + 4, Math.min(B.maxZ - 4, pos.z)); }
    const opts = o ? { ...o } : undefined;
    if (opts && opts.rogue) { const cu = defaultCustom('soul_reaper'); cu.name = opts.name; opts.custom = cu; }
    if (opts && opts.look) { const cu = defaultCustom(opts.look); cu.name = opts.name; opts.custom = cu; }
    if (opts && opts.cast && !opts.custom) opts.custom = castCustom(opts.cast);
    const fall = enc.kind === 'breach' && type !== 'menos';
    pos.y = groundAt(pos.x, pos.z, 60) + (fall ? 14 + Math.random() * 6 : 0);
    const e = spawnEnemy(type, pos, opts); scaleEnemy(e); if (fall) { e.onGround = false; e.vel.set(0, -2, 0); }
    e.owEnc = enc; enc.enemies.push(e);
  }
  setObjective(wave.text || ''); OW.objective = wave.text || '';
}
function startEncounter(poi, immediate) {
  const m = poi.mission; const enc = { poi, kind: poi.kind, waves: m.waves, waveI: 0, delay: immediate ? 0.4 : 1.2, enemies: [], center: poi.pos.clone(), t: 0, story: poi.kind === 'story' };
  if (enc.story) { const pl = G.player; if (pl && pl.pos.distanceTo(enc.center) > 20) enc.center.copy(pl.pos); }
  OW.encounter = enc;
  panic(enc.center.x, enc.center.z, 70, 40);
  if (poi.marker) poi.marker.visible = false;
  if (enc.story && m.brief) toast(String(m.title).toUpperCase(), false, '#ffc84a');
  else if (!immediate) toast(m.title.toUpperCase(), true, poi.color);
  setMusic({ inCombat: true, intensity: 1 });
  return enc;
}
function clearEncounter(destroy) {
  const enc = OW.encounter; if (!enc) return;
  if (destroy) { for (const e of enc.enemies) if (!e.dead) { e.destroy(); const i = G.enemies.indexOf(e); if (i >= 0) G.enemies.splice(i, 1); } }
  if (enc.crack) { World.group.remove(enc.crack); }
  if (enc.poi && enc.poi.marker) enc.poi.marker.visible = true;
  if (enc.poi && enc.poi.mission && enc.poi.mission.story) enc.poi.triggered = false;
  OW.encounter = null;
}
function tickEncounter(dt) {
  const enc = OW.encounter; if (!enc) return; const p = G.player; enc.t += dt;
  if (enc.crack) tickCrack(enc, dt);
  if (enc.kind === 'breach' && enc.t < 3.2) return; // the sky is still tearing open
  if (p.pos.distanceTo(enc.center) > 140) { toast('The Hollows slipped away…', true); clearEncounter(true); refreshObjective(true); return; }
  const alive = enc.enemies.filter((e) => !e.dead && G.enemies.includes(e)).length;
  if (alive > 0) return;
  if (enc.waveI < enc.waves.length) {
    enc.delay -= dt; if (enc.delay > 0) return;
    const w = enc.waves[enc.waveI]; spawnWave(enc, w); enc.waveI++; enc.delay = 2.2;
    if (enc.story && enc.poi.mission.tutorial && G.profile && !G.profile.tutDone) tutorialHint(enc.waveI - 1);
    if (enc.kind === 'breach' || enc.kind === 'menos') panic(enc.center.x, enc.center.z, 80, 40);
    return;
  }
  completeEncounter(enc);
}
function completeEncounter(enc) {
  const poi = enc.poi, w = prof();
  clearEncounter(false);
  setMusic({ inCombat: false, intensity: 0 });
  const xp = enc.kind === 'story' ? 300 + ((poi && poi.mission && poi.mission.node && poi.mission.node.act) || 1) * 100 : enc.kind === 'menos' ? 260 : enc.kind === 'breach' ? 160 : 120;
  if (enc.kind !== 'story') addMerit(enc.kind === 'menos' ? 20 : 10);
  grantXP(xp); toast((enc.kind === 'breach' ? 'BREACH SEALED' : enc.kind === 'story' ? 'MISSION COMPLETE' : 'CLEARED') + ` · +${xp} XP`, false, '#ffd24a');
  if (poi && OW.pois.includes(poi)) removePOI(poi);
  if (enc.kind === 'story') {
    const m = poi.mission, st = G.stats || {}, RK = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
    const best = G.player && G.player.style ? RK[Math.max(0, Math.min(6, G.player.style.best ?? G.player.style.rank ?? 0))] : '';
    if (HUD.missionComplete) { G.mode = 'cutscene'; HUD.missionComplete({ title: String(m.title).toUpperCase(), sub: m.node && m.node.act ? `ACT ${m.node.act}` : '', rank: best, rows: [['Enemies purified', st.kills || 0], ['Max combo', st.maxCombo || 0]], rewards: [`+${xp} XP`, m.node && m.node.merit ? `+${m.node.merit} merit` : ''].filter(Boolean), button: 'Continue', onDone: () => { G.mode = 'play'; completeNode(); } }); }
    else completeNode();
  }
  else if (poi && poi.mission && poi.mission.repeat) { w.cd[poi.mission.id] = Date.now() / 1000 + poi.mission.repeat; writeSave(G.profile); }
  refreshObjective(true);
}
function addStoryPOI(s) { return addPOI({ id: s.id, kind: 'story', label: s.title, pos: lm(s.at), mission: s, color: KIND_COL.story, radius: s.sceneOnly ? 8 : 14 }); }
// the story moved on: drop old story markers and place the next one (or point at the gate to its realm)
export function addNextStory() {
  for (const o of OW.pois.filter((x) => x.mission && x.mission.story)) removePOI(o);
  const s = currentStory(); if (!s || s.auto) { refreshObjective(true); return; }
  if (s.realm !== OW.realm) { const gate = OW.pois.find((o) => o.gateTo === s.realm); OW.trackedId = gate ? gate.id : null; refreshObjective(true); return; }
  const poi = addStoryPOI(s); OW.trackedId = poi.id;
  if (s.brief) toast('NEW MISSION — ' + String(s.title).toUpperCase(), false, '#ffc84a');
  refreshObjective(true);
}
// trigger the current story node where the player stands (new game opening)
export function startStoryHere() {
  const s = currentStory(); if (!s) return;
  let poi = OW.pois.find((o) => o.id === s.id); if (!poi) poi = addStoryPOI(s);
  triggerStory(poi);
}
function triggerStory(o) {
  if (o.triggered) return; o.triggered = true; if (o.marker) o.marker.visible = false;
  beginNode(() => { if (OW.realm) startEncounter(o, true); });
}

function tutorialHint(i) {
  const T = OW.hooks.touch && OW.hooks.touch();
  if (i === 0) hint(T ? 'Tap <b>ATTACK</b> to strike — hold it for a heavy blow' : '<b>J</b> / left click to attack — <b>K</b> / right click for a heavy blow', 7);
  if (i === 1) hint(T ? '<b>✦</b> is your special — the small glowing buttons are your techniques' : '<b>L</b> special — <b>1–4</b> techniques · <b>T</b> / <b>G</b> call allies', 7);
}

// ---------------- the Garganta breach event ----------------
function crackMesh() {
  const g = new THREE.Group();
  const shape = new THREE.Shape(); const N = 22; const pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N, x = (t - 0.5) * 16, y = (Math.random() - 0.5) * 2.6 * Math.sin(t * Math.PI) + Math.sin(t * Math.PI) * 2.4; pts.push([x, y]); }
  shape.moveTo(pts[0][0], 0); for (const [x, y] of pts) shape.lineTo(x, y); for (let i = N; i >= 0; i--) shape.lineTo(pts[i][0], -Math.abs(pts[i][1]) * 0.8 - Math.sin(i / N * Math.PI) * 1.2);
  const black = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: '#050208', side: THREE.DoubleSide, fog: false })); black.userData.noOutline = true; g.add(black);
  for (const [s, col, op] of [[1.12, '#ff2a4a', 0.55], [1.25, '#ff8aa0', 0.25]]) { const rim = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); rim.scale.setScalar(s); rim.position.z = -0.05; rim.userData.noOutline = true; g.add(rim); }
  // jagged hairline fractures spreading across the sky
  const lines = []; for (let k = 0; k < 14; k++) { let x = (Math.random() - 0.5) * 14, y = (Math.random() - 0.5) * 2; const a = Math.random() * Math.PI * 2; for (let j = 0; j < 5; j++) { const nx = x + Math.cos(a + (Math.random() - 0.5)) * 2.4, ny = y + Math.sin(a + (Math.random() - 0.5)) * 2.4; lines.push(x, y, 0.02, nx, ny, 0.02); x = nx; y = ny; } }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const L = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#ffd0d8', transparent: true, opacity: 0.8, fog: false })); L.userData.noOutline = true; g.add(L);
  g.scale.set(0.01, 0.01, 0.01); return g;
}
function tickCrack(enc, dt) {
  const c = enc.crack; const t = enc.t; c.lookAt(R.camera.position);
  const open = Math.min(1, t / 2.6), close = enc.enemies.length && enc.enemies.every((e) => e.dead) && enc.waveI >= enc.waves.length ? 0 : 1;
  const s = open * (enc.closing ? Math.max(0, 1 - enc.closing) : 1); c.scale.set(Math.max(0.01, s * 1.6), Math.max(0.01, s * (0.7 + Math.min(1, t / 4) * 0.8)), 1);
  if (t > 1.0 && !enc.shook) { enc.shook = true; shake(0.5); sfxPlay('roar'); impactFrame(2); }
  if (t > 3.0 && !enc.dropped) { enc.dropped = true; burst(enc.crack.position.clone(), '#0b0a10', 30, 8, 1, 0.3); }
  void close;
}
function triggerBreach() {
  const p = G.player; let pos = null;
  for (let i = 0; i < 10 && !pos; i++) { const q = randomStreetPoint(26, 55); if (q) pos = q; }
  if (!pos) return;
  pos.y = groundAt(pos.x, pos.z, 40);
  const pool = { karakura: [['grunt', 3], ['adjuchas', 1]], soul: [['grunt', 3], ['adjuchas', 1]], hueco: [['adjuchas', 2], ['grunt', 2]], hell: [['grunt', 3], ['adjuchas', 2]] }[OW.realm];
  const lvl = G.profile ? G.profile.level : 1; const spec = pool.map(([t, n]) => [t, n + (lvl > 6 ? 1 : 0)]);
  if (lvl >= 3 && Math.random() < 0.4) spec.push(['brute', 1]);
  if (lvl >= 5 && Math.random() < 0.3) spec.push(['arrancar', 1, { name: 'Arrancar Raider' }]);
  if (lvl >= 12 && Math.random() < 0.08) spec.push(['espada', 1, { name: 'Wandering Espada', title: 'ESPADA' }]);
  const poi = addPOI({ id: 'breach' + Date.now(), kind: 'breach', label: 'Garganta breach', pos, mission: { title: 'Garganta breach', waves: [{ text: 'Hollows pour out of the tear in the sky!', spawn: spec }, ...(lvl >= 3 ? [{ text: 'The tear is still open — more are coming!', spawn: [['grunt', 2], ['adjuchas', 1]] }] : [])] } });
  const enc = startEncounter(poi, true);
  enc.crack = crackMesh(); enc.crack.position.set(pos.x, pos.y + 30, pos.z); World.group.add(enc.crack);
  toast('!! A GARGANTA IS TEARING OPEN', false, '#ff3a4a'); sfxPlay('garganta');
  OW.objective = 'The sky is tearing open — get ready!'; setObjective(OW.objective);
  FX.monoTarget = 0; panic(pos.x, pos.z, 80, 45);
  OW.trackedId = poi.id;
}

// ---------------- objective line ----------------
let objT = 0;
function refreshObjective(force) {
  if (OW.encounter && !force) return;
  if (OW.encounter) return;
  const tr = OW.pois.find((o) => o.id === OW.trackedId) || null;
  const s = currentStory();
  let text = '';
  if (tr) { const d = G.player ? Math.round(tr.pos.distanceTo(G.player.pos)) : 0; text = (tr.mission && tr.mission.brief ? tr.mission.brief + '  ' : tr.gateTo && s && s.realm === tr.gateTo ? `${s.title}: ` : '') + `▸ ${tr.label} · ${d} m`; if (tr.gateTo && d < 8) text = `Press [B] — ${tr.label}`; }
  else if (s && s.realm !== OW.realm) text = `${s.title}: travel to ${REALM_INFO[s.realm].title} [B]`;
  else text = 'Free roam — hunt Hollows, answer breaches, explore';
  if (text !== OW.objective) { OW.objective = text; setObjective(text); }
}

// ---------------- travel (cinematic) ----------------
export function travel(to) {
  if (OW.transition || !G.player || to === OW.realm) return;
  const from = OW.realm, p = G.player;
  const kind = to === 'soul' || from === 'soul' ? 'senkaimon' : to === 'hell' || from === 'hell' ? 'hell' : 'garganta';
  clearEncounter(true);
  const fwd = V(Math.sin(p.yaw), 0, Math.cos(p.yaw));
  const gpos = p.pos.clone().addScaledVector(fwd, 4.5); gpos.y = groundAt(gpos.x, gpos.z, p.pos.y + 2);
  const gate = gateVisual(kind, gpos); gate.rotation.y = p.yaw + Math.PI; gate.scale.setScalar(0.01);
  G.mode = 'cutscene'; G.camOverride = true; letterbox(true);
  sfxPlay(kind === 'garganta' ? 'garganta' : 'senkaimon');
  const side = V(fwd.z, 0, -fwd.x);
  OW.transition = { t: 0, to, kind, gate, start: p.pos.clone(), gpos, fwd, side, camFrom: R.camera.position.clone() };
}
function tickTransition(dt) {
  const T = OW.transition; if (!T) return; T.t += dt; const t = T.t, p = G.player;
  const ease = (x) => x * x * (3 - 2 * x);
  T.gate.scale.setScalar(Math.max(0.01, Math.min(1, t / 0.7)));
  if (T.gate.userData.glow) T.gate.userData.glow.material.opacity = 0.6 + Math.sin(t * 20) * 0.2;
  // camera: swing from behind the player to a low three-quarter shot, then push into the gate
  const k = ease(Math.min(1, t / 1.6));
  const camA = T.start.clone().addScaledVector(T.fwd, -5).add(V(0, 2.4, 0)).addScaledVector(T.side, 2.2);
  const camB = T.start.clone().addScaledVector(T.fwd, -2.4).add(V(0, 1.2, 0)).addScaledVector(T.side, -2.6);
  const cam = camA.lerp(camB, k);
  if (t > 1.6) cam.lerp(T.gpos.clone().add(V(0, 2.5, 0)), ease(Math.min(1, (t - 1.6) / 0.8)) * 0.85);
  R.camera.position.copy(cam); R.camera.lookAt(T.gpos.clone().add(V(0, 2.4, 0)));
  if (t > 0.9 && t < 2.0) { p.pos.lerpVectors(T.start, T.gpos, ease((t - 0.9) / 1.1)); p.vel.set(0, 0, 0); p.syncVisual && p.syncVisual(); }
  if (t > 1.9 && !T.wiped) { T.wiped = true; wipe(T.kind === 'senkaimon'); FX.speedTarget = 0.8; impactFrame(2); }
  if (t > 2.3 && !T.done) {
    T.done = true; FX.speedTarget = 0;
    const back = OW.realm; enterRealm(T.to, { quiet: false });
    // arrive through the matching gate when returning home
    if (T.to === 'karakura') { const g = OW.pois.find((o) => o.gateTo === back); if (g) { const at = g.pos.clone().add(V(0, 0, 6)); p.pos.copy(at); p.pos.y = groundAt(at.x, at.z, 40); } }
    G.mode = 'play'; G.camOverride = false; letterbox(false); OW.transition = null;
    try { snapCamera(); } catch (e) { /* ignore */ }
    ring(p.pos.clone().setY(p.pos.y + 0.2), T.kind === 'hell' ? '#ff3a1a' : T.kind === 'garganta' ? '#6ac8ff' : '#fff6e0', 6, 0.8);
  }
}

// ---------------- B: gates / travel menu ----------------
export function onPortal() {
  if (OW.transition || G.mode !== 'play') return;
  const p = G.player;
  const g = OW.pois.find((o) => o.gateTo && o.pos.distanceTo(p.pos) < 9);
  if (g) { if (OW.encounter && OW.encounter.enemies.some((e) => !e.dead)) { toast('You cannot leave in the middle of a fight', true); return; } travel(g.gateTo); return; }
  OW.hooks.travelMenu ? OW.hooks.travelMenu() : toast('Find a gate — it is marked on your map', true);
}
export function realmsAvailable() { return Object.keys(REALM_INFO).filter((r) => r !== OW.realm); }

// ---------------- respawn ----------------
export function respawn() {
  clearEncounter(true);
  for (const e of G.enemies) e.destroy && e.destroy(); G.enemies.length = 0;
  const p = G.player; const at = World.spawn.clone(); p.pos.copy(at); p.pos.y = groundAt(at.x, at.z, 40); p.vel.set(0, 0, 0);
  p.hp = p.maxHp; p.dead = false; p.state = 'neutral'; G.lock = null; G.combatT = 0; G.mode = 'play';
  if (p.release && p.endRelease) p.endRelease();
  try { snapCamera(); } catch (e) { /* ignore */ }
  setMusic({ inCombat: false, intensity: 0 });
  // reopen any mission marker that was mid-fight
  for (const o of OW.pois) if (o.triggered && o.mission && o.mission.story) { o.triggered = false; if (o.marker) o.marker.visible = true; }
  refreshObjective(true);
}

// ---------------- per-frame ----------------
let distT = 0;
export function updateOpenWorld(dt) {
  if (!OW.realm || !G.player) return;
  tickTransition(dt);
  for (const g of OW.gateFx) { const u = g.userData; if (u.glow && !OW.transition) u.glow.material.opacity = (u.kind === 'hell' ? 0.3 : 0.75) + Math.sin(performance.now() / 300) * 0.15; }
  const cam = R.camera.position;
  const cut = document.body.classList.contains('cutscene');
  for (const o of OW.pois) if (o.marker) { o.marker.visible = !cut && !(OW.encounter && OW.encounter.poi === o); tickMarker(o.marker, dt, cam); }
  if (G.mode !== 'play' || G.paused) return;
  const p = G.player;
  tickEncounter(dt);
  tickPacks(dt, p);
  // POI triggers
  if (!OW.encounter) for (const o of OW.pois) {
    if (!o.active || o.gateTo || !o.mission || o.triggered || (!o.mission.waves && !o.mission.story)) continue;
    if (o.mission.story) { if (o.pos.distanceTo(p.pos) < o.radius) { triggerStory(o); break; } continue; }
    if (o.pos.distanceTo(p.pos) < o.radius) { startEncounter(o); break; }
  }
  // the director: random Garganta breaches when things are quiet
  if (!OW.encounter && G.combatT <= 0) { OW.dir.t -= dt; if (OW.dir.t <= 0) { OW.dir.t = 75 + Math.random() * 70; triggerBreach(); } }
  // tidy: Hollows far from the action are recalled
  for (let i = G.enemies.length - 1; i >= 0; i--) { const e = G.enemies[i]; if (!e.dead && !e.owEnc && e.pos.distanceTo(p.pos) > 160) { e.destroy(); G.enemies.splice(i, 1); } }
  // district banner + objective distance
  distT -= dt; if (distT <= 0) { distT = 1;
    if (OW.realm === 'karakura') { const d = districtAt(p.pos.x, p.pos.z); if (d !== OW.district) { if (OW.district) toast(DISTRICT_NAME[d], true, '#f4efe2'); OW.district = d; } }
    else OW.district = OW.realm;
    refreshObjective();
  }
}
export function mapData() { return mapSnapshot(OW, G); }
export function trackPOI(id) { OW.trackedId = id; refreshObjective(true); }
export { City };
