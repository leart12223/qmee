// Ninja-Storm-style HUD, manga cut-ins, skill-tree overlay, result screens.
import * as THREE from 'three';
import { R } from './render.js';
import { G, on, emit } from './game.js';
import { RANKS, RANK_WORDS } from './combat.js';
import { byId, abilitiesFor, treesFor, isActive, RACE_INFO, xpForLevel, writeSave } from './data.js';
import { sfxPlay } from './audio.js';

const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
let ui, hud, fx, H = {};
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initHud() {
  ui = $('#ui'); fx = $('#fx');
  hud = el('div'); hud.id = 'hud'; hud.className = 'passthru';
  hud.innerHTML = `
  <div class="player"><div class="portrait"><canvas width="168" height="168"></canvas></div>
    <div class="bars"><div class="name"><span class="nm"></span><span class="lv"></span></div>
      <div class="bar hp"><div class="ghost"></div><div class="fill"></div></div>
      <div class="bar res"><div class="fill"></div><div class="seg"></div><span class="lbl"></span></div>
      <div class="bar awk"><div class="fill"></div><span class="lbl">AWAKENING</span></div>
      <div class="releaseprompt">PRESS [V] — <span></span></div>
      <div class="instab"></div>
    </div></div>
  <div class="style empty"><div class="splat"></div><div class="letter"></div><div class="word"></div><div class="meter"><div></div></div></div>
  <div class="combo"></div>
  <div class="boss"><div class="bn"></div><div class="bar"><div class="ghost"></div><div class="fill"></div></div><div class="poise"><div></div></div><div class="phases"></div></div>
  <div class="wheel">${[0, 1, 2, 3].map((i) => `<div class="slot s${i}"><span class="key">${i + 1}</span><div></div><div class="cd"></div></div>`).join('')}</div>
  <div class="assist"><div class="a a0">ASSIST<div class="cd"></div></div><div class="a a1">ASSIST<div class="cd"></div></div></div>
  <div class="objective"></div>
  <div class="lockret"></div>
  <div class="xpbar"><div></div></div>`;
  ui.appendChild(hud);
  H = {
    portrait: $('.portrait', hud), pcan: $('.portrait canvas', hud), nm: $('.nm', hud), lv: $('.lv', hud), hp: $('.bar.hp', hud), res: $('.bar.res', hud), awk: $('.bar.awk', hud), rp: $('.releaseprompt', hud), instab: $('.instab', hud),
    style: $('.style', hud), letter: $('.style .letter', hud), word: $('.style .word', hud), meter: $('.style .meter div', hud), combo: $('.combo', hud),
    boss: $('.boss', hud), wheel: $('.wheel', hud), slots: [...hud.querySelectorAll('.wheel .slot')], assists: [...hud.querySelectorAll('.assist .a')], obj: $('.objective', hud), lock: $('.lockret', hud), xp: $('.xpbar div', hud),
  };
  // clash
  H.clash = el('div', 'passthru', `<div class="t">CLASH!</div><div class="cb"><div></div></div><div class="ring"></div><small>MASH ATTACK · HIT SPECIAL ON THE RING</small>`); H.clash.id = 'clash'; ui.appendChild(H.clash);
  // events
  on('toast', ({ text, small }) => toast(text, small));
  on('castName', ({ name, kanji, color, incantation }) => castName(name, kanji, color, incantation));
  on('hurt', () => { fx.appendChild(Object.assign(el('div', 'redflash'), {})); setTimeout(() => fx.querySelector('.redflash')?.remove(), 420); H.portrait.classList.remove('hurt'); void H.portrait.offsetWidth; H.portrait.classList.add('hurt'); });
  on('rank', (ev) => { if (ev.type === 'up') { H.style.classList.remove('rankup'); void H.style.offsetWidth; H.style.classList.add('rankup'); } });
  on('combo', (n) => { H.combo.innerHTML = n > 1 ? `${n}<small>HITS</small>` : ''; H.combo.classList.remove('pop'); void H.combo.offsetWidth; H.combo.classList.add('pop'); });
  on('clash', () => H.clash.classList.add('on'));
  on('clashEnd', () => H.clash.classList.remove('on'));
  on('clashTick', (c) => { H.clash.querySelector('.cb div').style.width = Math.round(c.bar * 100) + '%'; H.clash.querySelector('.ring').classList.toggle('hit', c.ringOn); });
  on('telegraph', ({ text }) => toast(text, true, '#ff5566'));
  on('bossPhase', ({ text }) => { cutText(text); });
  on('levelup', (l) => toast('LEVEL ' + l, false, '#ffd24a'));
  return H;
}

export function setObjective(t) { H.obj.textContent = t; H.obj.classList.remove('show'); void H.obj.offsetWidth; if (t) H.obj.classList.add('show'); }

export function toast(text, small, color) {
  const t = el('div', 'toast', esc(text)); if (small) { t.style.fontSize = '18px'; t.style.top = '24%'; } if (color) t.style.color = color;
  hud.querySelectorAll('.toast').forEach((o, i) => { o.style.marginTop = (-26 * (i + 1)) + 'px'; });
  hud.appendChild(t); setTimeout(() => t.remove(), 1650);
}
const proj = new THREE.Vector3();
function toScreen(pos) { proj.copy(pos).project(R.camera); if (proj.z > 1) return null; return { x: (proj.x * 0.5 + 0.5) * innerWidth, y: (-proj.y * 0.5 + 0.5) * innerHeight }; }
function dmgNumber(pos, dmg, crit) {
  const s = toScreen(pos); if (!s) return;
  const d = el('div', 'dmg' + (crit ? ' crit' : ''), Math.round(dmg)); d.style.left = s.x + (Math.random() - 0.5) * 40 + 'px'; d.style.top = s.y - 20 + 'px';
  hud.appendChild(d); setTimeout(() => d.remove(), 720);
}
function castName(name, kanji, color, incantation) {
  hud.querySelectorAll('.castname').forEach((o) => o.remove());
  const c = el('div', 'castname', `<b style="color:${esc(color || '#fff')}">${esc(name)}</b>`); hud.appendChild(c); setTimeout(() => c.remove(), 1450);
  if (incantation) { const ch = el('div', 'chant', esc(incantation)); hud.appendChild(ch); setTimeout(() => ch.remove(), 3000); }
}
function cutText(text) { const r = el('div', 'realm', `<b>${esc(text)}</b>`); fx.appendChild(r); setTimeout(() => r.remove(), 3000); }
export function realmCard(name, sub) { const r = el('div', 'realm', `<b>${esc(name)}</b><span>${esc(sub)}</span>`); fx.appendChild(r); setTimeout(() => r.remove(), 3000); }
export function wipe(white) { const w = el('div', 'wipe' + (white ? ' white' : '')); fx.appendChild(w); setTimeout(() => w.remove(), 820); }
export function letterbox(on) { let lb = fx.querySelector('.letterbox'); if (on && !lb) { lb = el('div', 'letterbox'); lb.style.cssText = 'position:absolute;inset:0'; fx.appendChild(lb); } if (!on && lb) lb.remove(); }

// ---------- portrait: render the player's head into the HUD circle ----------
const pcam = new THREE.PerspectiveCamera(28, 1, 0.05, 20);
export function snapshot(target, camPos, lookAt, canvas, fov = 28) {
  const r = R.renderer; const ctx = canvas.getContext('2d');
  pcam.fov = fov; pcam.aspect = canvas.width / canvas.height; pcam.updateProjectionMatrix();
  pcam.position.copy(camPos); pcam.lookAt(lookAt);
  const size = r.getSize(new THREE.Vector2());
  const w = Math.min(canvas.width, size.x * r.getPixelRatio()), h = Math.min(canvas.height, size.y * r.getPixelRatio());
  r.setRenderTarget(null);
  r.setScissorTest(true); r.setViewport(0, 0, w / r.getPixelRatio(), h / r.getPixelRatio()); r.setScissor(0, 0, w / r.getPixelRatio(), h / r.getPixelRatio());
  r.render(R.scene, pcam);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(r.domElement, 0, r.domElement.height - h, w, h, 0, 0, canvas.width, canvas.height);
  r.setScissorTest(false); r.setViewport(0, 0, size.x, size.y);
}
let portraitT = 0;
function headCam(p, dist = 0.9, side = 0.25) {
  const head = new THREE.Vector3(); p.char.joints.head.getWorldPosition(head); head.y += 0.12;
  const fwd = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
  const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
  return { pos: head.clone().addScaledVector(fwd, dist).addScaledVector(right, side).add(new THREE.Vector3(0, 0.05, 0)), look: head };
}

// ---------- per-frame update ----------
export function updateHud(dt) {
  const p = G.player; if (!p) return;
  const prof = p.profile, info = p.info;
  H.nm.textContent = p.custom.name || 'Nameless'; H.lv.textContent = 'LV ' + prof.level;
  const hpF = p.hp / p.maxHp;
  H.hp.querySelector('.fill').style.width = hpF * 100 + '%'; H.hp.querySelector('.ghost').style.width = hpF * 100 + '%'; H.hp.classList.toggle('low', hpF < 0.25);
  H.portrait.classList.toggle('crit', hpF < 0.25);
  H.res.querySelector('.fill').style.width = (p.res / p.maxRes) * 100 + '%'; H.res.querySelector('.lbl').textContent = info.res.toUpperCase();
  H.res.querySelector('.fill').style.background = p.race === 'hollow' ? 'linear-gradient(180deg,#ff9aa8,#c0203a)' : p.race === 'quincy' ? 'linear-gradient(180deg,#e8f4ff,#6aa8ff)' : '';
  H.awk.querySelector('.fill').style.width = p.awaken + '%'; H.awk.classList.toggle('full', p.awaken >= 100 && !p.release);
  const lvl = prof.level; const rel = info.releases;
  const nextRel = p.release ? (p.awaken >= 35 ? 'ULTIMATE' : '') : p.awaken >= 100 ? (lvl >= 8 ? rel[1] : lvl >= 3 ? rel[0] : 'REIATSU BURST') : '';
  H.rp.classList.toggle('on', !!nextRel); H.rp.querySelector('span').textContent = nextRel.toUpperCase();
  H.rp.firstChild.textContent = Input_key('release') + ' — ';
  H.instab.textContent = p.instability > 5 ? `INSTABILITY ${Math.round(p.instability)}%` : '';
  // style
  const st = p.style;
  H.style.classList.toggle('empty', st.rank < 0 && st.sp <= 0);
  H.letter.textContent = st.letter || ''; H.word.textContent = st.rank >= 0 ? RANK_WORDS[st.rank].toUpperCase() : '';
  H.style.classList.toggle('sss', st.rank === 6);
  H.meter.style.width = Math.min(100, st.fill * 100) + '%';
  if (p.comboHits === 0) H.combo.innerHTML = '';
  // boss
  const boss = G.enemies.find((e) => e.T && (e.T.boss || e.type === 'menos' || e.bossBar) && !e.dead);
  G.bossActive = !!boss;
  H.boss.classList.toggle('on', !!boss);
  if (boss) {
    H.boss.querySelector('.bn').innerHTML = esc(boss.name.toUpperCase());
    const f = Math.max(0, boss.hp / boss.maxHp) * 100; H.boss.querySelector('.fill').style.width = f + '%'; H.boss.querySelector('.ghost').style.width = f + '%';
    H.boss.querySelector('.poise div').style.width = (boss.maxPoise ? (boss.poise / boss.maxPoise) * 100 : 0) + '%';
    H.boss.querySelector('.phases').textContent = boss.T.boss ? 'Ⅰ Ⅱ Ⅲ'.split(' ').map((r, i) => (i < boss.phase ? r : '·')).join(' ') : '';
  }
  // wheel
  H.wheel.classList.toggle('open', p.wheelOpen);
  H.slots.forEach((s, i) => {
    const id = prof.equipped[i]; const a = id && byId[id];
    if (s.dataset.id !== (id || '')) { s.dataset.id = id || ''; s.querySelector('div').innerHTML = a ? glyph(a) : ''; s.style.color = a?.vfx?.color || ''; }
    const cd = a ? (p.cooldowns[a.id] || 0) / Math.max(0.3, a.cooldown || 1) : 0; s.querySelector('.cd').style.transform = `scaleY(${cd})`;
    const cost = a ? Math.min(a.cost?.amount || 0, p.maxRes * 0.6) : 0;
    s.classList.toggle('nores', !!a && (p.race === 'hollow' ? p.res < cost * 0.6 : p.res < cost));
  });
  const relBtn = document.querySelector('#touch [data-a=release]'); if (relBtn) relBtn.classList.toggle('ready', !!nextRel);
  if (document.body.classList.contains('touch')) document.querySelectorAll('#touch .tb.skill').forEach((b, i) => {
    const id = prof.equipped[i], a = id && byId[id];
    if (b.dataset.id !== (id || '')) { b.dataset.id = id || ''; b.querySelector('i').innerHTML = a ? glyph(a) : ''; b.style.setProperty('--sk', a?.vfx?.color || '#7fd0ff'); }
    b.classList.toggle('cd', !!a && (p.cooldowns[a.id] || 0) > 0);
  });
  const asb = document.querySelector('#touch .as'); if (asb && G.allies) { const i = p.assistCd[0] <= 0 ? 0 : 1; const al = G.allies[i]; const t = al ? al.short : ''; if (asb.textContent !== t) asb.textContent = t; asb.classList.toggle('cd', p.assistCd[i] > 0); }
  H.assists.forEach((a, i) => { const ally = G.allies[i]; a.firstChild.textContent = ally ? ally.short[0] : ''; a.querySelector('.cd').style.transform = `scaleY(${p.assistCd[i] / 12})`; a.style.opacity = ally ? 1 : 0.35; });
  H.xp.style.width = (prof.xp / xpForLevel(prof.level)) * 100 + '%';
  // lock reticle
  if (G.lock && !G.lock.dead) { const s = toScreen(G.lock.center(new THREE.Vector3())); if (s) { H.lock.classList.add('on'); H.lock.style.left = s.x + 'px'; H.lock.style.top = s.y + 'px'; } else H.lock.classList.remove('on'); } else H.lock.classList.remove('on');
  // portrait (every ~0.25s)
  portraitT -= dt;
  if (portraitT <= 0) { portraitT = 0.25; const c = headCam(p); snapshot(p, c.pos, c.look, H.pcan, 26); }
}
// language-free technique glyphs, by gameplay type
const GLYPH = {
  projectile: '<path d="M3 12 H17 M13 7 L19 12 L13 17" stroke-width="2.6"/>',
  beam: '<path d="M3 9 H21 M3 15 H21" stroke-width="2.4"/><circle cx="5" cy="12" r="3" fill="currentColor"/>',
  melee: '<path d="M4 20 L17 7 L19 3 L15 5 L2 18 Z" stroke-width="2"/>',
  aoe: '<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="8" stroke-width="2"/>',
  summon: '<path d="M12 3 L15 10 L22 10 L16 14 L18 21 L12 17 L6 21 L8 14 L2 10 L9 10 Z" stroke-width="2"/>',
  bind: '<rect x="3" y="9" width="8" height="6" rx="3" stroke-width="2.2"/><rect x="13" y="9" width="8" height="6" rx="3" stroke-width="2.2"/>',
  debuff: '<path d="M12 4 V18 M6 13 L12 19 L18 13" stroke-width="2.6"/>',
  buff: '<path d="M12 20 V6 M6 11 L12 5 L18 11" stroke-width="2.6"/>',
  transform: '<path d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z" fill="currentColor"/>',
  heal: '<path d="M12 5 V19 M5 12 H19" stroke-width="3.2"/>',
  barrier: '<path d="M12 3 L20 6 V12 C20 17 16 20 12 21 C8 20 4 17 4 12 V6 Z" stroke-width="2.2"/>',
  movement: '<path d="M4 5 L11 12 L4 19 M12 5 L19 12 L12 19" stroke-width="2.6"/>',
};
export function glyph(a) { const g = GLYPH[a?.gameplay?.type] || GLYPH.aoe; return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">${g}</svg>`; }
function shortName(n) { const s = String(n).replace(/^(Hadō|Bakudō|Hadou|Bakudou) #?\d+:\s*/, ''); return s.length > 16 ? s.slice(0, 15) + '…' : s; }
function Input_key(a) { return a === 'release' ? 'PRESS [V] / L3+R3' : ''; }

// ---------- manga cut-in (release / ultimate / assist) ----------
export function cutIn({ title, sub, color = '#ffffff', player, ms = 1400, assist = false, quote }) {
  const c = el('div', 'cutin' + (assist ? ' assistcut' : ''));
  const panels = assist ? ['p1'] : ['p1', 'p2', 'p3'];
  c.innerHTML = panels.map((k) => `<div class="panel ${k}"><canvas width="640" height="300"></canvas></div>`).join('') + (title ? `<div class="tech"><b style="color:${esc(color)}">${esc(title)}</b><span>${esc(sub || '')}</span></div>` : '') + (quote ? `<div class="say">${esc(quote)}</div>` : '');
  document.getElementById('ui').appendChild(c);
  if (player && player.char) {
    player.char.root.updateMatrixWorld(true);
    const cans = c.querySelectorAll('canvas');
    const shots = [headCam(player, 0.75, 0.2), headCam(player, 2.6, -0.9), headCam(player, 4.2, 1.6)];
    shots[1].look.y -= 0.5; shots[2].look.y -= 0.7; shots[2].pos.y -= 0.6;
    cans.forEach((cv, i) => snapshot(player, shots[i].pos, shots[i].look, cv, i === 0 ? 22 : 34));
  }
  setTimeout(() => c.remove(), ms);
  return c;
}

// ---------- overlays ----------
export function overlay(html, cls = '') {
  closeOverlay();
  const o = el('div', 'overlay ' + cls, html); o.id = 'overlay';
  document.getElementById('ui').appendChild(o); return o;
}
export function closeOverlay() { document.getElementById('overlay')?.remove(); }

export function skillsOverlay(onClose) {
  const p = G.player, prof = G.profile; const race = p.race;
  const meta = Object.fromEntries(treesFor(race).map((t) => [t.id, t]));
  const trees = [...new Set([...Object.keys(meta), ...abilitiesFor(race).map((a) => a.tree || 'misc')])];
  const label = (t) => (meta[t] ? meta[t].name : t.replace(/_/g, ' ')).toUpperCase();
  let tree = trees[0], pick = null;
  const draw = () => {
    const list = abilitiesFor(race).filter((a) => (a.tree || 'misc') === tree);
    list.sort((a, b) => (a.unlockLevel || 1) - (b.unlockLevel || 1) || (a.number || 0) - (b.number || 0));
    const o = overlay(`<div class="top"><h2>${esc(RACE_INFO[race].name)} — Techniques</h2><div class="pts">${prof.points} SKILL POINTS</div><button class="brushbtn small" id="ovClose"><span>Close [O]</span></button></div>
      <div class="equipbar">${prof.equipped.map((id, i) => `<div class="eq ${pick === i ? 'pick' : ''}" data-slot="${i}">${i + 1}: ${esc(id && byId[id] ? byId[id].name : '—')}</div>`).join('')}<span style="font-size:12px;opacity:.7">Click a slot, then an owned technique to equip it.</span></div>
      <div class="treetabs">${trees.map((t) => `<button class="brushbtn small ${t === tree ? 'sel' : ''}" data-tree="${t}"><span>${esc(label(t))}</span></button>`).join('')}</div>
      <div class="manga">${list.map((a) => {
        const owned = prof.owned.includes(a.id), eq = prof.equipped.includes(a.id); const locked = (a.unlockLevel || 1) > prof.level;
        const cost = Math.max(1, Math.ceil((a.unlockLevel || 1) / 6));
        return `<div class="node ${owned ? 'owned' : ''} ${eq ? 'equipped' : ''} ${locked ? 'locked' : ''}" data-id="${esc(a.id)}"><b>${esc(a.name)}</b><p>${esc(a.description || '')}</p>${a.incantation ? `<p style="font-style:italic;opacity:.75">“${esc(a.incantation.slice(0, 140))}${a.incantation.length > 140 ? '…' : ''}”</p>` : ''}<div class="meta">${esc((a.gameplay?.type || '').toUpperCase())} · LV ${a.unlockLevel || 1} · ${owned ? (isActive(a) ? (eq ? 'EQUIPPED' : 'OWNED') : 'PASSIVE') : locked ? 'LOCKED' : cost + ' SP'}${a.source ? ' · ' + esc(a.source) : ''}</div></div>`;
      }).join('') || '<p>No techniques in this tree yet.</p>'}</div>`);
    o.querySelector('#ovClose').onclick = () => { closeOverlay(); onClose && onClose(); };
    o.querySelectorAll('[data-tree]').forEach((b) => (b.onclick = () => { tree = b.dataset.tree; sfxPlay('ui'); draw(); }));
    o.querySelectorAll('[data-slot]').forEach((b) => (b.onclick = () => { pick = +b.dataset.slot; sfxPlay('ui'); draw(); }));
    o.querySelectorAll('.node').forEach((n) => (n.onclick = () => {
      const a = byId[n.dataset.id]; if (!a) return;
      const owned = prof.owned.includes(a.id);
      if (!owned) {
        const cost = Math.max(1, Math.ceil((a.unlockLevel || 1) / 6));
        if ((a.unlockLevel || 1) > prof.level) { toast('Requires level ' + a.unlockLevel, true); return; }
        if (prof.points < cost) { toast('Not enough skill points', true); return; }
        prof.points -= cost; prof.owned.push(a.id); sfxPlay('uiOk');
        if (isActive(a)) { const free = prof.equipped.indexOf(null); if (free >= 0) prof.equipped[free] = a.id; }
      } else if (isActive(a)) {
        const slot = pick ?? prof.equipped.indexOf(null);
        if (slot >= 0) { const prev = prof.equipped.indexOf(a.id); if (prev >= 0) prof.equipped[prev] = null; prof.equipped[slot] = a.id; pick = null; sfxPlay('uiOk'); }
      }
      writeSave(prof); draw();
    }));
  };
  draw();
}

export function helpOverlay(onClose) {
  const o = overlay(`<div class="top"><h2>Controls</h2><button class="brushbtn small" id="ovClose"><span>Back</span></button></div>
  <div class="help">
  <p><b>Move</b> WASD / left stick · <b>Camera</b> mouse / right stick · <b>Jump</b> Space / A — jump again in the air, a third time to stand on reishi</p>
  <p><b>Light</b> J / LMB / X · <b>Heavy</b> K / RMB / Y · <b>Special</b> L / B (changes with your release)</p>
  <p><b>Step</b> Shift / RT — Shunpo, Hirenkyaku or Sonído; cancels attack recovery. Dodge just as a blow lands for a <b>Perfect Dodge</b>.</p>
  <p><b>Guard</b> Q / LT — tap it as the hit lands for a <b>Just Block</b> (counter window, reflect projectiles).</p>
  <p><b>Lock-on</b> Tab / RB · with lock: <b>Fwd+Light</b> = Stinger, <b>Back+Heavy</b> = Launcher (hold Heavy to follow), <b>Heavy in air</b> = Helm Splitter. Pause between light hits for the alternate finishers.</p>
  <p><b>Abilities</b> 1–4, or hold R / LB and press a face button. <b>Form switch</b> Z / C · <b>Assists</b> T / G · <b>Taunt</b> X</p>
  <p><b>Release</b> V / L3+R3 with a full Awakening gauge: Shikai → Bankai · Letzt Stil → Vollständig · Resurrección → Segunda Etapa. Press again while released for your ultimate.</p>
  <p><b>Flight</b> E (hold jump/guard to rise/fall) · <b>Garganta / Senkaimon</b> B to change realm when the objective allows · <b>Skills</b> O · <b>Pause</b> Esc</p>
  <p>Style rank rises with varied, airborne, multi-target combos and drops when you repeat yourself or get hit. Higher ranks boost damage, reach and regeneration.</p>
  </div>`);
  o.querySelector('#ovClose').onclick = () => { closeOverlay(); onClose && onClose(); };
}

export function resultScreen({ title, rows, button = 'Continue', onDone }) {
  const r = el('div', 'result', `<div class="big">${esc(title)}</div><div class="card">${rows.map(([k, v]) => `<div><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join('')}</div><button class="brushbtn"><span>${esc(button)}</span></button>`);
  document.getElementById('ui').appendChild(r);
  r.querySelector('button').onclick = () => { r.remove(); sfxPlay('uiOk'); onDone && onDone(); };
  return r;
}
export function hudVisible(v) { if (hud) hud.style.display = v ? '' : 'none'; }
