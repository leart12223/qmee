// Story director: turns story/script.js data into in-engine cutscenes (story.js playScene shots),
// drives the node graph (missions → scenes → fights → branching), and exposes the current
// mission to the open-world loop. Everything is skippable; choices are never skipped.
import * as THREE from 'three';
import * as HUD from '../hud.js';
import { R, FX, impactFrame, shake } from '../render.js';
import { G, emit } from '../game.js';
import { buildCharacter, POSES } from '../character.js';
import { World, groundAt, collidersNear } from '../world.js';
import { sfxPlay, setMusic } from '../audio.js';
import { playScene, shotKit, makeActor, skyCrack, gateFx, headY } from '../story.js';
import { CAST, castCustom, castColor, castShort, assistDef } from '../cast.js';
import { SCENES, NODES, ACTS, RACE_ALLY, allyOf } from './script.js';
import { saga, ctxOf, applyEffects, recordChoice, save } from './state.js';
import { addMerit, storyUnlock } from '../progression.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const val = (v, c) => (typeof v === 'function' ? v(c) : v);
const fill = (t, c) => String(val(t, c) ?? '').replace(/\{n\}/g, c.n);

// ---------------------------------------------------------------- role resolution
function roleId(role, node, c) {
  if (node && node.roles && node.roles[role]) return val(node.roles[role], c);
  if (role === 'ally') return RACE_ALLY[c.race] || 'rukia';
  if (role === 'fally') return (allyOf[c.faction] || allyOf.gotei)[0];
  if (role === 'friend') return (allyOf[c.faction] || allyOf.gotei)[1];
  if (role === 'ally2') return 'ichigo';
  return role;
}

// ---------------------------------------------------------------- current node → mission (for openworld)
export function currentNodeId() { const s = saga(); return s ? s.node : null; }
export function nodeMission(id = currentNodeId()) {
  const n = NODES[id]; if (!n || storyOff) return null; const c = ctxOf();
  const fight = n.fight ? buildWaves(n, c) : null;
  return { id, story: true, node: n, realm: val(n.realm, c) || 'karakura', at: val(n.at, c) || 'bridge', title: val(n.title, c), brief: val(n.brief, c) || '', waves: fight, sceneOnly: !fight, auto: !!n.auto, final: !!n.final, tutorial: !!n.tutorial, gate: null };
}
function buildWaves(n, c) {
  const waves = (n.fight.waves || []).map((w) => { const x = val(w, c); return { text: x.text, spawn: x.spawn.map((s) => [...s]) }; });
  const b = n.fight.boss;
  if (b) {
    const id = val(b.cast, c), d = CAST[id] || {};
    const spec = ['espada', 1, { custom: castCustom(id), name: d.name, title: val(b.title, c) || d.title, kanji: b.kanji || '', hp: val(b.hp, c), castId: id, storyBoss: true }];
    const text = `${d.name || 'The Shackle'} attacks!`;
    if (waves.length && waves[waves.length - 1].spawn.length <= 1) waves[waves.length - 1].spawn.push(spec); else waves.push({ text, spawn: [spec] });
  }
  return waves;
}

// ---------------------------------------------------------------- scene → shots
let crackRef = null;
function chainFx(pos, life = 2.4) {
  const g = new THREE.Group(); g.position.copy(pos);
  const link = new THREE.TorusGeometry(0.16, 0.045, 6, 12), mat = new THREE.MeshBasicMaterial({ color: '#16121a' }), glow = new THREE.MeshBasicMaterial({ color: '#ff3a1a', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
  const strands = [];
  for (let s = 0; s < 6; s++) {
    const st = new THREE.Group(); const a = (s / 6) * Math.PI * 2; st.position.set(Math.cos(a) * 1.6, -6, Math.sin(a) * 1.6); st.rotation.z = Math.cos(a) * 0.25; st.rotation.x = Math.sin(a) * 0.25;
    for (let i = 0; i < 22; i++) { const m = new THREE.Mesh(link, mat); m.position.y = i * 0.27; m.rotation.y = i % 2 ? Math.PI / 2 : 0; m.userData.noOutline = true; st.add(m); }
    g.add(st); strands.push(st);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 2.4, 32), glow); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.userData.noOutline = true; g.add(ring);
  R.scene.add(g); sfxPlay('garganta'); shake(0.3);
  let t = 0; const tick = (dt) => { t += dt; const up = Math.min(1, t / 0.5), down = Math.max(0, (t - life + 0.6) / 0.6);
    for (const st of strands) st.position.y = -6 + up * 6 - down * 7; ring.scale.setScalar(0.5 + up); glow.opacity = 0.7 * (1 - down);
    if (t > life) { R.scene.remove(g); return true; } };
  fxTicks.push(tick);
}
const fxTicks = [];
function tickFx(dt) { for (let i = fxTicks.length - 1; i >= 0; i--) if (fxTicks[i](dt)) fxTicks.splice(i, 1); }

// a dark void set for Muken: black dome, pale floor disc, a faint cone of light; the prisoner is bound by
// seal straps and rings fitted around wherever he stands (bindPrisoner)
function mukenSet(pos) {
  const g = new THREE.Group(); g.position.copy(pos);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), new THREE.MeshBasicMaterial({ color: '#030206', side: THREE.BackSide, fog: false })); g.add(dome);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshBasicMaterial({ color: '#15131c' })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; g.add(floor);
  g.traverse((o) => (o.userData.noOutline = true)); R.scene.add(g); return g;
}
function bindPrisoner(set, a, facing) {
  const g = new THREE.Group(); g.position.copy(a.pos).sub(set.position); set.add(g);
  const white = new THREE.MeshBasicMaterial({ color: '#f2eee6' }), red = new THREE.MeshBasicMaterial({ color: '#a8202a' });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 2.2, 12, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#d8d0ff', transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); cone.position.y = 6; g.add(cone);
  for (const [y, r] of [[0.95, 0.36], [1.25, 0.4], [0.55, 0.3]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 6, 28), white); t.rotation.x = Math.PI / 2; t.position.y = y * (a.char.custom?.height || 1); g.add(t); }
  for (let i = 0; i < 7; i++) { // tall seal posts in a half ring behind him, red tags on each
    const ang = facing + Math.PI + (i / 6 - 0.5) * Math.PI * 1.1;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.6, 0.07), white); post.position.set(Math.sin(ang) * 1.2, 1.3, Math.cos(ang) * 1.2); g.add(post);
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.02), red); tag.position.set(Math.sin(ang) * 1.16, 1.9, Math.cos(ang) * 1.16); tag.rotation.y = ang; g.add(tag);
  }
  g.traverse((o) => (o.userData.noOutline = true));
}

// the most open direction from a point (no tall colliders along the ray): actors line up along it,
// the camera looks down it
function solid(x, z) { return collidersNear(x, z).some((c) => c.h > 2.2 && x > c.minX - 0.6 && x < c.maxX + 0.6 && z > c.minZ - 0.6 && z < c.maxZ + 0.6); }
function openYaw(at, pref) {
  let best = pref, bs = -1;
  for (let i = 0; i < 16; i++) {
    const a = pref + (i / 16) * Math.PI * 2; let sc = 0;
    for (const d of [3, 6, 9, 13, 18]) { const x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d; if (solid(x, z)) break; sc++; }
    // behind (where the camera sits) must be open too
    for (const d of [4, 9, 14]) { const x = at.x - Math.sin(a) * d, z = at.z - Math.cos(a) * d; if (solid(x, z)) break; sc += 0.8; }
    sc -= i === 0 ? 0 : 0.05 * Math.min(i, 16 - i);
    if (sc > bs) { bs = sc; best = a; }
  }
  return best;
}
export function runScene(sceneId, node, onDone) {
  const sc = SCENES[sceneId]; if (!sc) { onDone && onDone(); return; }
  const c = ctxOf(), p = G.player;
  // ---- anchor
  let anchor, yaw;
  const at = sc.at === 'here' || !sc.at ? null : World.landmarks[sc.at];
  if (sc.set === 'muken') { anchor = p.pos.clone().add(V(0, 260, 0)); yaw = 0; }
  else if (at && (!sc.realm || sc.realm === World.realm)) { anchor = at.clone(); anchor.y = groundAt(anchor.x, anchor.z, anchor.y + 3); yaw = Math.atan2(World.spawn.x - anchor.x, World.spawn.z - anchor.z); if (!isFinite(yaw)) yaw = p.yaw; }
  else { anchor = p.pos.clone(); yaw = p.yaw; }
  if (!sc.set && World.grid) { try { yaw = openYaw(anchor, yaw); } catch (e) { /* no collision grid */ } }
  const set = sc.set === 'muken' ? mukenSet(anchor) : null;
  const restore = { pos: p.pos.clone(), yaw: p.yaw };
  // ---- actors: player + cast in an arc in front
  const fwd = V(Math.sin(yaw), 0, Math.cos(yaw)), side = V(fwd.z, 0, -fwd.x);
  const me = makeActor(p.char, anchor.clone(), yaw, false);
  const ids = [...(sc.cast || []), ...(sc.extra || [])].map((r) => roleId(r, node, c)).filter((id, i, a) => CAST[id] && a.indexOf(id) === i);
  const actors = { me }, speakers = {}, colors = {}, byId = { me };
  const nme = (c.n || 'Nameless').toUpperCase(); speakers[nme] = me; colors[nme] = p.custom.colors.glow;
  const hiddenIds = new Set((sc.hidden || []).map((r) => roleId(r, node, c)));
  ids.forEach((id, i) => {
    // a shallow arc facing the player, roomier as the group grows (weapons need elbow room)
    const k = ids.length === 1 ? 0 : (i / (ids.length - 1) - 0.5) * 2; // -1..1
    const half = Math.min(1.25, 0.5 + ids.length * 0.12); const ang = k * half; const rad = 3.4 + ids.length * 0.35;
    const pos = anchor.clone().addScaledVector(fwd, Math.cos(ang) * rad).addScaledVector(side, Math.sin(ang) * rad);
    if (!set) pos.y = groundAt(pos.x, pos.z, anchor.y + 3);
    const a = makeActor(buildCharacter(castCustom(id)), pos, 0, true);
    a.yaw = Math.atan2(anchor.x - pos.x, anchor.z - pos.z); a.id = id;
    if (hiddenIds.has(id)) a.char.root.visible = false;
    actors[id] = a; byId[id] = a; speakers[castShort(id)] = a; colors[castShort(id)] = castColor(id);
  });
  if (!colors.ENRA) colors.ENRA = castColor('enra');
  if (set && byId.aizen) bindPrisoner(set, byId.aizen, byId.aizen.yaw);
  const cast0 = ids.map((id) => byId[id]);
  p.pos.copy(anchor); p.yaw = yaw; p.syncVisual && p.syncVisual();
  if ((sc.hidden || []).includes('me')) me.char.root.visible = false;
  const ctx = { actors, speakers, colors, skipping: false };
  const visible = () => cast0.filter((a) => a.char.root.visible);
  const centroid = () => { const v = me.pos.clone(); const vs = visible(); for (const a of vs) v.add(a.pos); return v.multiplyScalar(1 / (vs.length + 1)); };
  const actorOf = (who) => (who === 'me' ? me : byId[roleId(who, node, c)]);
  const labelOf = (who) => (who === 'me' ? nme : castShort(roleId(who, node, c)));

  // ---- camera framings
  const ots = (from, to, k) => { const d = to.pos.clone().sub(from.pos).setY(0); if (d.lengthSq() < 1e-4) d.copy(fwd); d.normalize(); const sd = V(d.z, 0, -d.x);
    const back = 2.0 - k * 0.3, hf = headY(from), ht = headY(to) - 0.22;
    return [from.pos.clone().addScaledVector(d, -back).addScaledVector(sd, 0.85).setY(hf + 0.12), to.pos.clone().setY(ht).addScaledVector(sd, -0.25)]; };
  const lineCam = (cc, k, who, line) => {
    const sp = speakers[who];
    if (!sp || !sp.char.root.visible) { // voice-only (Enra through the brand): push in on the player
      return shotKit.closeUp(me, 0.3, 1.8, 1.2)(cc, k);
    }
    const others = sp === me ? visible() : [me];
    const listener = others.length ? others.reduce((b, a) => (a.pos.distanceTo(sp.pos) < b.pos.distanceTo(sp.pos) ? a : b)) : null;
    if (sp === me && listener) { if (listener.char.root.visible === false) return shotKit.closeUp(me, 0.32, 1.6, 1.3)(cc, k); }
    if (line % 3 === 2 || !listener) return shotKit.closeUp(sp, line % 2 ? -0.32 : 0.32, 1.7, 1.3)(cc, k);
    const a = ots(listener, sp, 0), b = ots(listener, sp, 1); return [a[0].lerp(b[0], k), a[1].lerp(b[1], k)];
  };
  // face the current speaker toward who they talk to
  const faceAll = (who) => { const sp = speakers[who]; if (!sp) return; for (const a of [me, ...visible()]) if (a !== sp) a.yaw = Math.atan2(sp.pos.x - a.pos.x, sp.pos.z - a.pos.z); if (sp !== me) sp.yaw = Math.atan2(me.pos.x - sp.pos.x, me.pos.z - sp.pos.z); else if (visible().length) { const cen = centroid(); sp.yaw = Math.atan2(cen.x - sp.pos.x, cen.z - sp.pos.z); } };

  // ---- beat actions
  const doFx = (b) => () => {
    const who = b.at ? actorOf(b.at) : me; const pos = (who || me).pos.clone();
    if (ctx.skipping && b.fx !== 'mono' && b.fx !== 'monoOff') return;
    switch (b.fx) {
      case 'crack': if (!crackRef) { crackRef = skyCrack(); World.crack = crackRef; } sfxPlay('roar'); FX.monoTarget = 0.3; ctx.crackT = 0; break;
      case 'chains': chainFx(pos); break;
      case 'flash': impactFrame(2); HUD.wipe && HUD.wipe(true); sfxPlay('choirHit'); break;
      case 'mono': FX.monoTarget = 0.7; break;
      case 'monoOff': FX.monoTarget = 0; break;
      case 'quake': shake(0.9); sfxPlay('roar'); impactFrame(1); break;
      case 'gate': { const kind = c.race === 'soul_reaper' ? 'senkaimon' : c.race === 'hollow' ? 'garganta' : 'pillar'; gateFx(kind, pos, yaw + Math.PI, () => { me.char.root.visible = true; }); break; }
    }
  };
  const doBeat = (b) => () => {
    if (b.appear) { const a = actorOf(b.appear); if (a) { a.char.root.visible = true; if (!ctx.skipping) { sfxPlay('step'); if (b.fx) doFx({ fx: b.fx, at: b.appear })(); } } }
    if (b.leave) { const a = actorOf(b.leave); if (a) { if (b.fx && !ctx.skipping) doFx({ fx: b.fx, at: b.leave })(); setTimeout(() => { a.char.root.visible = false; }, ctx.skipping ? 0 : 500); } }
    if (b.pose) { const a = actorOf(b.pose[0]); if (a) a.pose = POSES[b.pose[1]] || POSES.idle; }
    if (b.fx && !b.appear && !b.leave) doFx(b)();
  };

  // ---- flatten beats into shots (lazily re-run after each choice)
  let firstCap = true;
  const flatten = (beats) => {
    const shots = []; let cur = null, pending = [];
    const flush = () => { if (cur) { shots.push(cur); cur = null; } };
    const take = () => { const fns = pending; pending = []; return fns.length ? (cc) => fns.forEach((f) => f(cc)) : null; };
    const list = [];
    const expand = (bs) => { for (const b of bs) { if (b && b.if) expand(val(b.if, c) ? b.then || [] : b.else || []); else list.push(b); } };
    expand(beats);
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (Array.isArray(b) && b[0] === 'cap') {
        flush(); const pre = take(); const hi = firstCap; firstCap = false; const a0 = Math.PI + (shots.length % 2 ? 0.55 : -0.55);
        shots.push({ caption: fill(b[1], c), dur: 4.2, fov: [46, 40], enter: pre, dof: { from: 9, to: 6, aperture: 0.35 },
          pose: (cc, k) => (hi && !set ? [anchor.clone().addScaledVector(fwd, -(13 - k * 4)).addScaledVector(side, 2.2).setY(anchor.y + 7.5 - k * 5), anchor.clone().addScaledVector(fwd, 8).setY(anchor.y + 2.2 + (1 - k) * 4)] : shotKit.orbit(centroid(), 8 - k * 1.5, 3.0 - k * 0.8, a0 + yaw, a0 + yaw - Math.sign(a0 - Math.PI) * 0.4, 1.3)(cc, k)) });
      } else if (Array.isArray(b)) {
        const [who, text] = b; const lbl = labelOf(who);
        if (!cur) cur = { pose: lineCam, move: 5, perLine: true, fov: 36, dof: { from: 1.1, to: 2.2, aperture: 0.55 }, lines: [] };
        const pre = take();
        cur.lines.push([lbl, fill(text, c), (cc) => { pre && pre(cc); faceAll(lbl); const sp = speakers[lbl]; if (sp && sp.pose === POSES.idle && Math.random() < 0.35) { sp.pose = POSES.talk || POSES.idle; setTimeout(() => (sp.pose = POSES.idle), 1600); } }]);
      } else if (b.wide) {
        flush(); const pre = take(); shots.push({ dur: 2.6, enter: pre, fov: [44, 40], pose: (cc, k) => shotKit.orbit(centroid(), 6 - k, 1.6, yaw + 0.9, yaw + 1.3, 1.2)(cc, k) });
      } else if (b.choice) {
        flush(); const pre = take(); const ch = b.choice; const rest = list.slice(i + 1);
        shots.push({ enter: pre, choice: ch, pose: (cc, k) => { const cen = centroid(); return [me.pos.clone().addScaledVector(fwd, -2.6).addScaledVector(side, 1.3).setY(me.pos.y + 1.9), cen.setY(me.pos.y + 1.3)]; }, move: 6, fov: 42,
          options: ch.options.map((o) => ({ text: fill(o.text, c), tag: o.tag, faction: o.faction, locked: o.locked ? !!o.locked(c) : false, hint: o.hint })),
          onPick: (idx) => { const o = ch.options[idx]; applyEffects(o.fx); recordChoice(ch.id, idx, fill(o.text, c)); save(); emit('storyChoice', { id: ch.id, index: idx, tag: o.tag });
            if (o.fx && o.fx.faction) { G.allies = saga().allies.map(assistDef).filter(Boolean); }
            return flatten([...(o.reply || []), ...rest]); } });
        return shots; // the rest is generated after the pick
      } else {
        pending.push(doBeat(b));
      }
    }
    flush();
    if (pending.length) { const pre = take(); shots.push({ dur: 0.6, enter: pre, pose: (cc, k) => shotKit.orbit(centroid(), 6, 1.6, yaw + 1, yaw + 1.1, 1.2)(cc, k) }); }
    return shots;
  };
  const shots = flatten(sc.beats);
  if (sc.opening) setMusic({ realm: 'karakura', inCombat: false, intensity: 0 });
  ctx.tickExtra = (dt) => { tickFx(dt); if (crackRef && ctx.crackT !== undefined) { ctx.crackT += dt; crackRef.scale.setScalar(Math.min(1, 0.01 + ctx.crackT * 0.5)); } };
  playScene(shots, ctx, () => {
    tickFx(10); FX.monoTarget = 0;
    if (set) { R.scene.remove(set); p.pos.copy(restore.pos); p.yaw = restore.yaw; }
    me.char.root.visible = true;
    if (crackRef) crackRef.scale.setScalar(1);
    p.syncVisual && p.syncVisual(); G.cam.yaw = p.yaw + Math.PI; G.cam.pos && G.cam.pos.copy(R.camera.position);
    saga().seen[sceneId] = true; save();
    onDone && onDone();
  });
}

// ---------------------------------------------------------------- node flow
let hooks = {};
let storyOff = false; // ?auto test boots: no story markers or scenes
export function setStoryOff(v) { storyOff = !!v; }
export function initDirector(h) { hooks = h || {}; G.allies = (saga()?.allies || []).map(assistDef).filter(Boolean); }
export function syncAllies() { const s = saga(); if (s) G.allies = s.allies.map(assistDef).filter(Boolean); }

function chapterCard(n) {
  const act = ACTS[(n.act || 1) - 1]; if (!act) return;
  if (HUD.chapterCard) HUD.chapterCard(n.chapter ? `${act.n}-${n.chapter}` : act.n, val(n.title, ctxOf()), act.kanji);
  else HUD.toast && HUD.toast(`ACT ${act.n} · ${String(val(n.title, ctxOf())).toUpperCase()}`, false, '#ffc84a');
}
function actCard(act, cb) {
  const A = ACTS[act - 1]; if (!A) return cb && cb();
  if (HUD.chapterCard) { HUD.chapterCard(`ACT ${A.n}`, A.title, A.kanji); setTimeout(() => cb && cb(), 2600); return; }
  // fallback: a big ink title card
  const el = document.createElement('div'); el.className = 'actcard';
  el.innerHTML = `<i>ACT ${A.n}</i><b>${A.title}</b><span>${A.kanji}</span><small>${A.sub}</small>`;
  el.style.cssText = 'position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0a0808;color:#f4efe2;font-family:serif;letter-spacing:.1em;transition:opacity .6s;pointer-events:none';
  el.querySelector('i').style.cssText = 'font:italic 700 22px sans-serif;color:#c8202a';
  el.querySelector('b').style.cssText = 'font:900 64px/1.1 sans-serif;margin:10px 0;transform:skewX(-8deg)';
  el.querySelector('span').style.cssText = 'font:700 40px serif;opacity:.85';
  el.querySelector('small').style.cssText = 'margin-top:18px;font:italic 15px sans-serif;opacity:.7';
  document.getElementById('ui').appendChild(el); sfxPlay('choirHit');
  setTimeout(() => (el.style.opacity = 0), 2400); setTimeout(() => { el.remove(); cb && cb(); }, 3000);
}

// in-fight barks from the partner (ui2's say(); skipped if unavailable)
const BARKS = { rukia: ['Keep your guard up!', 'Don\'t fall behind, {n}!'], renji: ['Oi! Leave some for me!', 'Hah! Not bad, rookie!'], uryu: ['Watch their footwork.', 'Precision, {n}. Not brute force.'], orihime: ['I\'ll cover you! Santen Kesshun!', 'Be careful, {n}!'],
  grimmjow: ['Tch. Kill faster!', 'Ha! Now THIS is a fight!'], nel: ['Stay close, {n}.', 'Don\'t let them surround you!'], ichigo: ['I\'ve got your back!', 'Don\'t hold back!'] };
function bark(n) {
  if (!HUD.say) return; const c = ctxOf(); const id = c.faction ? allyOf[c.faction][0] : RACE_ALLY[c.race]; const L = BARKS[id]; if (!L) return;
  setTimeout(() => { if (G.mode === 'play' && !document.getElementById('scene') && !document.querySelector('.ink-mission')) HUD.say({ who: castShort(id), text: fill(L[Math.floor(Math.random() * L.length)], c), color: castColor(id), ms: 2600 }); }, 7000);
}
// called by openworld when the player reaches the story POI (or immediately for auto nodes)
export function beginNode(startFight) {
  const s = saga(), n = NODES[s.node]; if (!n) return;
  const go = () => {
    if (n.fight) {
      checkpoint(n);
      emit('storyFight', { id: s.node, boss: !!n.fight.boss });
      bark(n);
      startFight();
    } else completeNode();
  };
  if (n.pre && !s.seen[n.pre]) { G.mode = 'cutscene'; runScene(n.pre, n, () => { G.mode = 'play'; if (n.then) runScene(n.then, n, () => { G.mode = 'play'; go(); }); else go(); }); }
  else if (n.then && !s.seen[n.then]) runScene(n.then, n, go);
  else go();
}
function checkpoint(n) {
  try { G.checkpoint && G.checkpoint.setCheckpoint && G.checkpoint.setCheckpoint({ id: currentNodeId(), label: val(n.title, ctxOf()) }); } catch (e) { /* checkpoint module optional */ }
}
// called by openworld after the node's fight is won (or straight away for scene-only nodes)
export function completeNode() {
  const s = saga(), id = s.node, n = NODES[id]; if (!n) return;
  const c = ctxOf();
  const finish = () => {
    n.after && n.after(c);
    s.done[id] = true;
    if (n.merit) addMerit(n.merit);
    storyUnlock(id);
    const next = val(n.next, c) || null;
    s.node = next; if (next && NODES[next]) s.act = NODES[next].act;
    save(); emit('storyAdvance', { from: id, to: next });
    if (n.ending) return onEnding(n.ending);
    const proceed = () => {
      if (!next) return hooks.onStoryEnd && hooks.onStoryEnd();
      const nn = NODES[next];
      if (nn.auto) return setTimeout(() => beginNode(() => {}), 300);
      chapterCard(nn); hooks.onNewNode && hooks.onNewNode(nodeMission(next));
    };
    if (n.actEnd) actCard(n.actEnd + 1, proceed); else proceed();
  };
  if (n.post) { G.mode = 'cutscene'; setTimeout(() => runScene(n.post, n, () => { G.mode = 'play'; finish(); }), 900); }
  else finish();
}
function onEnding(key) {
  const s = saga(); s.ending = key; if (!s.endings.includes(key)) s.endings.push(key); save();
  const done = () => { G.mode = 'play'; hooks.onStoryEnd && hooks.onStoryEnd(key); };
  if (HUD.creditsScreen) { G.mode = 'cutscene'; HUD.creditsScreen(done); } else done();
}

// debug / test hooks
export function jumpTo(id, flags = {}) { const s = saga(); s.node = id; s.act = (NODES[id] || {}).act || 1; Object.assign(s.flags, flags); save(); }
export { SCENES, NODES, ACTS };
