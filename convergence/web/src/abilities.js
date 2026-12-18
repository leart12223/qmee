// Generic data-driven ability executor: every record in abilities.json is playable
// through gameplay.type (projectile, beam, melee, aoe, buff, debuff, bind, movement,
// heal, summon, barrier, transform, passive) + vfx.shape + gameplay.status.
import * as THREE from 'three';
import { R, impactFrame, shake, FX } from './render.js';
import { G, emit, damageEnemy } from './game.js';
import { projectileMesh, beam, ring, pillar, dome, burst, hitSpark, mist, aura, afterimage, chains, crater, addFx } from './vfx.js';
import { sfxPlay } from './audio.js';
import { yawTo } from './combat.js';
import { groundAt, collide } from './world.js';

export const projectiles = [];
const tmp = new THREE.Vector3();

// damage of database values is designed for the UE5 scale; normalise for the prototype
function scaleDmg(d, caster) { const base = Math.max(20, Math.min(d || 60, 2000)); return base * (caster.dmgMult ? caster.dmgMult() : 1) * (1 + 0.04 * ((caster.profile && caster.profile.stats.rei) || 10)) * 0.75; }
const ELEMENT_SFX = { fire: 'fire', ice: 'fire', lightning: 'thunder', spirit: 'kido', dark: 'cero', light: 'kido', wind: 'swing', water: 'kido', earth: 'explode', hollow: 'cero', blood: 'cero', sound: 'kido', poison: 'kido' };
const ELEMENT_STATUS = { fire: 'burn', ice: 'freeze', lightning: 'stun', poison: 'poison' };

function aimDir(caster, origin) {
  if (G.lock && !G.lock.dead && caster === G.player) return G.lock.center(new THREE.Vector3()).sub(origin).normalize();
  // auto-aim at nearest in front
  const fwd = new THREE.Vector3(Math.sin(caster.yaw), 0, Math.cos(caster.yaw));
  let best = null, bd = 25;
  for (const e of G.enemies) { if (e.dead) continue; const v = e.center(new THREE.Vector3()).sub(origin); const d = v.length(); if (d < bd && v.clone().normalize().dot(fwd) > 0.7) { best = e; bd = d; } }
  if (best) return best.center(new THREE.Vector3()).sub(origin).normalize();
  return fwd;
}
function enemiesIn(center, radius) { return G.enemies.filter((e) => !e.dead && e.center(new THREE.Vector3()).distanceTo(center) < radius + e.radius); }

export function castAbility(caster, a) {
  const g = a.gameplay || {}, v = a.vfx || {}, inl = a.inline || {};
  const col = v.color || '#ffffff', col2 = v.color2 || '#ffffff';
  const type = g.type || 'projectile';
  const status = g.status && g.status !== 'none' ? g.status : inl.status || null;
  const origin = caster.center(new THREE.Vector3()).add(new THREE.Vector3(Math.sin(caster.yaw) * 0.7, 0.2, Math.cos(caster.yaw) * 0.7));
  const dmg = scaleDmg(g.damage, caster);
  const hits = Math.max(1, Math.min(g.hits || 1, 12));
  const range = Math.min(g.range || 25, 60);
  sfxPlay(a.id && a.id.includes('getsuga') ? 'getsuga' : a.id && a.id.includes('cero') ? 'cero' : ELEMENT_SFX[g.element] || 'kido');
  if (a.name && !a.silent && ((g.damage || 0) >= 180 || a.id === 'ult' || type === 'transform')) emit('castName', { name: a.name, kanji: a.kanji, color: col, incantation: a.incantation });
  const style = 10 + Math.min(20, (g.damage || 50) / 20);
  const hitOpts = (e) => ({ heavy: dmg > 150, dir: yawTo(caster.pos, e.pos), push: 3, color: col, status: status || (Math.random() < 0.25 ? ELEMENT_STATUS[g.element] : null), statusT: Math.min(g.duration || 2.5, 4), launch: inl.launch || 0, stun: 26 });
  const credit = (n) => { if (caster.style && n > 0) { caster.style.hit(a.id, style, { extra: n - 1, airTarget: false }); emit('style'); caster.comboHits += n; caster.comboT = 2.2; emit('combo', caster.comboHits); caster.awaken = Math.min(100, caster.awaken + 1.5 * n); } };

  switch (type) {
    case 'projectile': {
      const count = Math.min(inl.count || (v.shape === 'arrows' ? Math.min(hits, 7) : 1), 9);
      for (let i = 0; i < count; i++) {
        const d = aimDir(caster, origin).applyAxisAngle(new THREE.Vector3(0, 1, 0), (i - (count - 1) / 2) * 0.08);
        spawnProjectile({ owner: caster, pos: origin.clone(), dir: d, speed: Math.min(g.speed || 45, 90), range, radius: Math.min(g.radius || 1, 5), dmg: dmg / (v.shape === 'arrows' ? Math.sqrt(count) : 1), color: col, color2: col2, shape: v.shape || 'orb', size: inl.size || (v.shape === 'crescent' || v.shape === 'slash' ? 1 : 0.6), moveId: a.id, style, status, pierce: inl.pierce || v.shape === 'crescent' || v.shape === 'slash' || hits > 1, hitsLeft: hits, explode: inl.explode, flat: v.shape === 'crescent' || v.shape === 'slash', homing: v.shape === 'arrows' && G.lock ? 4 : 0, launch: inl.launch });
      }
      if (dmg > 320) { impactFrame(2); shake(0.25); } else if (dmg > 150) shake(0.15);
      break;
    }
    case 'beam': {
      const d = aimDir(caster, origin); const rad = Math.min(g.radius || 1.2, 5);
      beam(origin, d, col, col2, range, rad, Math.min(g.duration || 0.6, 1.2));
      let n = 0;
      for (const e of G.enemies) {
        if (e.dead) continue; const to = e.center(new THREE.Vector3()).sub(origin); const along = to.dot(d);
        if (along > 0 && along < range && to.addScaledVector(d, -along).length() < rad + e.radius) { for (let h = 0; h < Math.min(hits, 4); h++) setTimeout(() => !e.dead && damageEnemy(e, dmg / Math.min(hits, 4), hitOpts(e)), h * 80); n++; }
      }
      credit(n); shake(n ? 0.3 : 0.18); if (dmg > 300 || a.id === 'ult') impactFrame(3);
      break;
    }
    case 'melee': {
      const reach = Math.max(3, Math.min(range, 8));
      caster.vel.x = Math.sin(caster.yaw) * 14; caster.vel.z = Math.cos(caster.yaw) * 14;
      afterimage(caster.char, col, 0.3);
      const tgt = enemiesIn(caster.pos.clone().add(new THREE.Vector3(Math.sin(caster.yaw) * reach * 0.5, 1, Math.cos(caster.yaw) * reach * 0.5)), reach);
      for (const e of tgt) for (let h = 0; h < hits; h++) setTimeout(() => !e.dead && damageEnemy(e, dmg / hits, hitOpts(e)), h * 70);
      hitSpark(origin.clone().addScaledVector(new THREE.Vector3(Math.sin(caster.yaw), 0, Math.cos(caster.yaw)), 1.5), col, 1.5, true);
      if (tgt.length) { G.hitstop = Math.max(G.hitstop, 6); impactFrame(2); }
      credit(tgt.length);
      break;
    }
    case 'aoe': case 'summon': {
      const rad = Math.min(g.radius || 6, 14);
      const center = G.lock && !G.lock.dead && caster.pos.distanceTo(G.lock.pos) < range ? G.lock.pos.clone() : range > 2 ? caster.pos.clone().add(new THREE.Vector3(Math.sin(caster.yaw) * Math.min(range * 0.5, 8), 0, Math.cos(caster.yaw) * Math.min(range * 0.5, 8))) : caster.pos.clone();
      const sh = v.shape;
      if (sh === 'pillar' || sh === 'spikes') { pillar(center, col, rad * 0.5, 12, 0.7); for (let i = 0; i < 5; i++) pillar(center.clone().add(new THREE.Vector3((Math.random() - 0.5) * rad, 0, (Math.random() - 0.5) * rad)), col2, rad * 0.2, 8, 0.6); }
      else if (sh === 'arrows') { for (let i = 0; i < 24; i++) { const p0 = center.clone().add(new THREE.Vector3((Math.random() - 0.5) * rad * 2, 18 + Math.random() * 6, (Math.random() - 0.5) * rad * 2)); spawnProjectile({ owner: caster, pos: p0, dir: new THREE.Vector3((Math.random() - 0.5) * 0.1, -1, (Math.random() - 0.5) * 0.1).normalize(), speed: 55 + Math.random() * 20, range: 30, radius: 0.5, dmg: 0, color: col, color2: col2, shape: 'arrows', size: 1, visualOnly: true, delay: i * 0.03 }); } }
      else if (sh === 'mist') mist(center, col, rad, 2);
      else if (sh === 'dome') dome(center, col, rad, 0.8, 0.35);
      else { ring(center.clone().setY(center.y + 0.1), col, rad, 0.5); burst(center.clone().setY(center.y + 1), col, 20, 9, 0.7, 0.16); }
      crater(center, rad * 0.4);
      const delay = sh === 'arrows' ? 400 : 120;
      setTimeout(() => {
        const tgt = enemiesIn(center, rad);
        for (const e of tgt) for (let h = 0; h < Math.min(hits, 8); h++) setTimeout(() => !e.dead && damageEnemy(e, dmg / Math.min(hits, 8) * (type === 'summon' ? 1.2 : 1), { ...hitOpts(e), dir: yawTo(center, e.pos), launch: inl.launch || (sh === 'pillar' ? 3 : 0) }), h * 90);
        credit(tgt.length); shake(0.32); if (dmg > 300 || a.id === 'ult') impactFrame(3);
      }, delay);
      break;
    }
    case 'bind': case 'debuff': {
      const rad = Math.min(g.radius || 3, 10);
      const tgt = G.lock && !G.lock.dead ? [G.lock] : enemiesIn(caster.pos.clone().add(new THREE.Vector3(Math.sin(caster.yaw) * 4, 1, Math.cos(caster.yaw) * 4)), Math.max(rad, 5)).slice(0, type === 'bind' ? 3 : 8);
      const st = type === 'bind' ? 'bind' : status || 'slow';
      for (const e of tgt) {
        e.status[st] = Math.min(g.duration || 3, e.T && e.T.boss ? 1.5 : 4);
        if (st === 'bind') chains(e, col, e.status[st]); else ring(e.pos.clone().setY(0.1), col, 2, 0.6);
        if (st === 'blind') e.status.blind = 2.5;
        if (dmg > 0) damageEnemy(e, dmg * 0.5, { ...hitOpts(e), status: null, stun: 10 });
      }
      credit(tgt.length);
      break;
    }
    case 'buff': case 'transform': {
      const id = a.id;
      const dur = Math.min(g.duration || 15, type === 'transform' ? 30 : 25);
      caster.buffs[id] = { t: dur, fx: aura(caster, col, dur, type === 'transform' ? 1.3 : 0.9) };
      // well-known buffs map onto real modifiers
      if (/blut_vene|hierro|iron|vene/.test(id)) caster.buffs.blut_vene = { t: dur };
      if (/arterie|strength|shunko|shunkō|burst|frenzy/.test(id)) caster.buffs.burst = { t: dur };
      if (/shunko|shunkō/.test(id)) caster.buffs.shunko = { t: dur };
      ring(caster.pos.clone().setY(0.1), col, 3, 0.4); sfxPlay('charge');
      break;
    }
    case 'heal': {
      const amt = Math.max(caster.maxHp * 0.15, (g.damage || 100) * 1.5);
      const over = Math.min(g.duration || 3, 6); let t = 0;
      addFx(new THREE.Group(), over, (k, dt) => { t += dt; caster.hp = Math.min(caster.maxHp, caster.hp + (amt / over) * dt); emit('hp'); });
      aura(caster, col, over, 0.8); sfxPlay('heal');
      break;
    }
    case 'barrier': {
      const dur = Math.min(g.duration || 5, 8);
      caster.buffs.barrier = { t: dur, fx: dome(caster.pos.clone(), col, Math.min(g.radius || 3, 5), dur, 0.3) };
      caster.invuln = Math.max(caster.invuln, Math.round(dur * 60 * 0.4));
      // reflect projectiles in radius
      for (const p of projectiles) if (p.enemy && p.pos.distanceTo(caster.pos) < 6) { p.dir.negate(); p.enemy = false; p.owner = caster; p.dmg *= 1.5; }
      break;
    }
    case 'movement': {
      const tgt = G.lock && !G.lock.dead ? G.lock : null;
      const from = caster.pos.clone();
      afterimage(caster.char, col, 0.4);
      if (tgt) {
        const behind = tgt.pos.clone().add(new THREE.Vector3(Math.sin(tgt.yaw) * -(tgt.radius + 1.2), 0, Math.cos(tgt.yaw) * -(tgt.radius + 1.2)));
        caster.pos.copy(behind); caster.yaw = yawTo(caster.pos, tgt.pos);
        if (dmg > 0) setTimeout(() => !tgt.dead && damageEnemy(tgt, dmg, { ...hitOpts(tgt), heavy: true }), 120);
        credit(dmg > 0 ? 1 : 0);
      } else { const d = Math.min(range, 14); caster.pos.add(new THREE.Vector3(Math.sin(caster.yaw) * d, 0, Math.cos(caster.yaw) * d)); }
      collide(caster.pos, caster.radius);
      caster.pos.y = Math.max(caster.pos.y, groundAt(caster.pos.x, caster.pos.z, caster.pos.y + 2));
      caster.invuln = Math.max(caster.invuln, 10);
      burst(from.setY(from.y + 1), col, 10, 4, 0.4, 0.1);
      sfxPlay(caster.race === 'hollow' ? 'sonido' : 'step');
      break;
    }
    case 'passive': default:
      
  }
}

// ---------------- projectiles ----------------
export function spawnProjectile(o) {
  const mesh = projectileMesh(o.shape || 'orb', o.color || '#fff', o.color2 || '#fff', o.size || 1);
  mesh.position.copy(o.pos); R.scene.add(mesh);
  const p = { ...o, mesh, dist: 0, hit: new Set(), hitsLeft: o.hitsLeft || 1, delay: o.delay || 0 };
  p.dir = o.dir.clone().normalize();
  orient(p);
  if (p.delay > 0) mesh.visible = false;
  projectiles.push(p);
  return p;
}
function orient(p) {
  p.mesh.lookAt(p.mesh.position.clone().add(p.dir));
}
// ws: world time scale for ENEMY projectiles (Reiraku slow motion slows them, not the player's)
export function updateProjectiles(dt0, ws = 1) {
  const pl = G.player;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    const dt = p.enemy ? dt0 * ws : dt0;
    if (p.delay > 0) { p.delay -= dt; if (p.delay > 0) continue; p.mesh.visible = true; }
    const ht = !p.enemy && p.homing ? (G.lock && !G.lock.dead ? G.lock : G.soft && !G.soft.dead ? G.soft : null) : null;
    if (ht) { const want = ht.center(new THREE.Vector3()).sub(p.mesh.position).normalize(); p.dir.lerp(want, Math.min(1, p.homing * dt)).normalize(); orient(p); }
    const step = p.speed * dt; p.mesh.position.addScaledVector(p.dir, step); p.dist += step;
    if (p.shape === 'orb' || p.shape === 'beam') p.mesh.rotation.z += dt * 10;
    let dead = p.dist > p.range;
    const pos = p.mesh.position;
    if (pos.y < groundAt(pos.x, pos.z, pos.y) - 0.2) { dead = true; if (p.visualOnly) { ring(pos.clone().setY(0.1), p.color, 0.8, 0.2); } else if (p.explode || p.size > 1) explode(p); }
    if (!p.visualOnly && !dead) {
      if (p.enemy) {
        if (pl && !pl.dead && pos.distanceTo(pl.center(new THREE.Vector3())) < p.radius + pl.radius + 0.3) {
          const blocked = pl.receiveHit(p.owner, p.dmg, { status: p.status });
          if (blocked && pl.reflect > 0 && pl.counterUntil > 0) { pl.reflect--; p.enemy = false; p.owner = pl; p.dir.negate(); p.dmg *= 2; orient(p); }
          else dead = true;
        }
      } else {
        for (const e of G.enemies) {
          if (e.dead || p.hit.has(e)) continue;
          if (pos.distanceTo(e.center(tmp)) < p.radius + e.radius + (e.type === 'menos' ? 3 : 0)) {
            p.hit.add(e);
            const owner = p.owner;
            damageEnemy(e, p.dmg, { dir: Math.atan2(p.dir.x, p.dir.z), push: 2.5, heavy: p.dmg > 140, color: p.color, status: p.status, launch: p.launch, stun: 22 });
            if (owner && owner.style) { owner.style.hit(p.moveId || 'proj', p.style || 6, { airTarget: !e.onGround, airSelf: !owner.onGround }); emit('style'); owner.comboHits++; owner.comboT = 2.2; emit('combo', owner.comboHits); owner.awaken = Math.min(100, owner.awaken + 0.8); if (owner.race === 'hollow') owner.res = Math.min(owner.maxRes, owner.res + 1); }
            G.hitstop = Math.max(G.hitstop, p.dmg > 140 ? 5 : 3);
            if (p.explode) { explode(p); dead = true; break; }
            if (!p.pierce) { dead = true; break; }
          }
        }
      }
    }
    if (dead) { R.scene.remove(p.mesh); projectiles.splice(i, 1); }
  }
}
function explode(p) {
  const r = p.explode || 3;
  ring(p.mesh.position.clone(), p.color, r, 0.4, false); burst(p.mesh.position.clone(), p.color, 18, 8, 0.6, 0.15); shake(0.4); impactFrame(2); sfxPlay('explode');
  if (!p.enemy) for (const e of G.enemies) if (!e.dead && !p.hit.has(e) && e.center(tmp).distanceTo(p.mesh.position) < r + e.radius) damageEnemy(e, p.dmg * 0.6, { dir: 0, push: 4, heavy: true, launch: 2 });
}
export function clearProjectiles() { for (const p of projectiles) R.scene.remove(p.mesh); projectiles.length = 0; }
