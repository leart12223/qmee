// Battle HUD (minimal anime style): vitals top-left, boss bar top-centre, minimap/compass +
// objective top-right, skills bottom-right, contextual control hints bottom-left, combo + rank
// right-middle, world-space markers (lock, finisher, danger), release / boss / technique cards,
// kidō chant subtitles, clash meter, pause menu + settings. Centre of the screen stays clear.
import * as THREE from 'three';
import * as RN from './render.js';
import { R } from './render.js';
import { G, on, emit } from './game.js';
import { RANKS, RANK_WORDS } from './combat.js';
import { byId, abilitiesFor, treesFor, isActive, RACE_INFO, xpForLevel, writeSave } from './data.js';
import { sfxPlay } from './audio.js';
import { Input, KEY_LABELS } from './input.js';
import { Settings, setSetting } from './settings.js';
import { initInk, inkWipe, inkSplash, inkSlash } from './ui/ink.js';
import { setUiSfx, defeatScreen, missionComplete, loadingScreen, chapterCard, creditsScreen, say, menuKeys } from './ui/screens.js';
import { showChoices, choicesOpen } from './ui/dialogue.js';
import { openSkillTree } from './ui/skilltree.js';
import { applySettings, settingsPanel, settingsScreen } from './ui/settings_ui.js';
// reusable ink UI components (story / progression / main call these through hud.js)
export { showChoices, choicesOpen, openSkillTree, defeatScreen, missionComplete, loadingScreen, chapterCard, creditsScreen, say, inkWipe, inkSplash, applySettings, settingsScreen };

const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
let ui, hud, fx, H = {};
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- input glyphs (keyboard / Xbox / PlayStation) ----------
const KB = { light: 'LMB', heavy: 'RMB', launcher: 'Hold RMB', special: 'Q', jump: 'Space', dash: 'Shift', guard: 'C', lock: 'Tab', release: 'V', w: ['E', 'R', 'F', 'G'], assist: 'T', pause: 'Esc', wheel: 'LB', taunt: 'X', skills: 'O', ...(KEY_LABELS || {}) };
const XB = { light: 'X', heavy: 'Y', special: 'B', jump: 'A', dash: 'RT', guard: 'LT', lock: 'R3', release: 'L3', w: ['LB+X', 'LB+Y', 'LB+B', 'LB+A'], assist: 'RB', pause: '☰', wheel: 'LB' };
const PS = { light: '□', heavy: '△', special: '○', jump: '✕', dash: 'R2', guard: 'L2', lock: 'R3', release: 'L3', w: ['L1+□', 'L1+△', 'L1+○', 'L1+✕'], assist: 'R1', pause: 'OPT', wheel: 'L1' };
export function keyFor(a, i) { const m = Input.mode === 'pad' ? (Input.padKind === 'ps' ? PS : XB) : KB; return a === 'w' ? m.w[i] : m[a] || a; }
const kc = (a, i) => `<kbd class="k-${Input.mode === 'pad' ? 'pad' : 'kb'}">${esc(keyFor(a, i))}</kbd>`;

export function initHud() {
  ui = $('#ui'); fx = $('#fx'); initInk(); setUiSfx((n) => { try { sfxPlay(n); } catch {} });
  hud = el('div'); hud.id = 'hud'; hud.className = 'passthru';
  hud.innerHTML = `
  <div class="vit">
    <div class="pf"><canvas width="128" height="128"></canvas><i></i></div>
    <div class="vb">
      <div class="nm"><b></b><span class="lv"></span><span class="st"></span></div>
      <div class="hp"><div class="gh"></div><div class="fl"></div><span class="num"></span></div>
      <div class="rs"><div class="fl"></div><div class="tk"></div></div>
      <div class="aw"><div class="fl"></div><span class="ready"></span></div>
    </div>
  </div>
  <div class="boss"><div class="bt"><span class="kj"></span><b></b><small></small></div><div class="bb"><div class="gh"></div><div class="fl"></div></div><div class="bp"><div></div></div><div class="ph"></div></div>
  <div class="nav"><canvas class="mm" width="300" height="300"></canvas><div class="cmp"></div><div class="nl"></div></div>
  <div class="strip"><div class="in"></div><i></i><div class="sd"></div></div>
  <div class="obj"><small>OBJECTIVE</small><span></span></div>
  <div class="cmb"><div class="rk"><div class="ltr"><b></b><em></em></div><div class="wd"><i></i><span></span></div><div class="gauge"><u></u></div></div><div class="hits"><div class="n"></div><div class="hl">HITS</div></div><div class="ev"></div></div>
  <div class="sk">
    <div class="sp" data-k="special"><div class="ic"></div><kbd></kbd></div>
    ${[0, 1, 2, 3].map((i) => `<div class="sl s${i}"><div class="ic"></div><svg class="cd" viewBox="0 0 40 40"><circle r="18" cx="20" cy="20"/></svg><kbd></kbd></div>`).join('')}
    <div class="rl"><div class="orb"><div></div></div><kbd></kbd><span></span></div>
    <div class="as">${[0, 1].map((i) => `<div class="a a${i}"><b></b><svg class="cd" viewBox="0 0 40 40"><circle r="18" cx="20" cy="20"/></svg></div>`).join('')}</div>
  </div>
  <div class="hints"></div>
  <div class="marks"><div class="lock"><i></i><i></i><i></i><i></i></div><div class="fin"><b>止</b><span></span></div></div>
  <div class="chant"><div class="lines"></div><div class="cbar"><div></div></div></div>`;
  ui.appendChild(hud);
  H = {
    pf: $('.pf', hud), pcan: $('.pf canvas', hud), nm: $('.nm b', hud), lv: $('.nm .lv', hud), st: $('.nm .st', hud),
    hp: $('.hp', hud), hpF: $('.hp .fl', hud), hpG: $('.hp .gh', hud), hpN: $('.hp .num', hud), rs: $('.rs', hud), rsF: $('.rs .fl', hud), aw: $('.aw', hud), awF: $('.aw .fl', hud), awR: $('.aw .ready', hud),
    boss: $('.boss', hud), cmb: $('.cmb', hud), cmbN: $('.cmb .n', hud), rkL: $('.cmb .ltr b', hud), rkK: $('.cmb .ltr em', hud), rkW: $('.cmb .wd span', hud), rkWK: $('.cmb .wd i', hud), rkM: $('.cmb .gauge u', hud), rkBox: $('.cmb .rk', hud), cmbEv: $('.cmb .ev', hud),
    sk: $('.sk', hud), slots: [...hud.querySelectorAll('.sk .sl')], sp: $('.sk .sp', hud), rl: $('.sk .rl', hud), as: [...hud.querySelectorAll('.sk .as .a')],
    hints: $('.hints', hud), lock: $('.marks .lock', hud), fin: $('.marks .fin', hud), marks: $('.marks', hud),
    obj: $('.obj', hud), objT: $('.obj span', hud), mm: $('.nav .mm', hud), cmp: $('.nav .cmp', hud), nav: $('.nav', hud), navL: $('.nav .nl', hud), strip: $('.strip', hud), stripD: $('.strip .sd', hud), chant: $('.chant', hud),
  };
  H.hpGhost = 1; H.bossGhost = 1;
  // clash meter
  H.clash = el('div', 'passthru', `<div class="t"><b>鍔迫り合い</b><span>CLASH</span></div><div class="cb"><div class="me"></div><i></i></div><div class="ring"><i></i></div><small></small>`); H.clash.id = 'clash'; ui.appendChild(H.clash);
  // events
  on('toast', ({ text, small }) => toast(text, small));
  on('castName', ({ name, kanji, color, incantation }) => castName(name, kanji, color, incantation));
  on('hurt', () => { const r = el('div', 'redflash'); fx.appendChild(r); setTimeout(() => r.remove(), 420); bump(H.pf, 'hurt'); });
  on('rank', (ev) => { if (ev && ev.type === 'up') rankUp(); });
  on('combo', (n) => { if (n > 1) { H.cmbN.textContent = n; bump(H.cmbN, 'pop'); } });
  // combat2 events: finisher / big-special impact ink, style flavour words, combo drop
  on('hit', (h) => { if (!h) return; if (h.finisher || h.kind === 'finisher') impactInk(h.pos, true); else if (h.launcher || h.kind === 'launcher') impactInk(h.pos, false); });
  on('styleEvent', (ev) => { if (ev && ev.kind && ev.kind !== 'hit') styleWord(ev); });
  on('comboDrop', (ev) => { if (!ev || (ev.hits || 0) < 3) return; H.cmb.classList.remove('drop'); void H.cmb.offsetWidth; H.cmb.classList.add('drop'); H.dropT = 0.9; });
  on('witchStart', () => { document.body.classList.add('witch'); techCard('REIRAKU', '霊絡 · PERFECT DODGE', '#bfe9ff', 'phase witchc'); });
  on('witchEnd', () => document.body.classList.remove('witch'));
  on('clash', () => { H.clash.classList.add('on'); H.clash.querySelector('small').innerHTML = `${kc('light')} MASH &nbsp;·&nbsp; ${kc('special')} ON THE RING`; });
  on('clashEnd', () => H.clash.classList.remove('on'));
  on('clashTick', (c) => { H.clash.querySelector('.me').style.width = Math.round(Math.max(0, Math.min(1, c.bar)) * 100) + '%'; H.clash.querySelector('.ring').classList.toggle('hit', !!c.ringOn); H.clash.querySelector('.ring i').style.transform = `scale(${1.6 - ((c.t % 0.8) / 0.8) * 0.9})`; });
  on('telegraph', ({ enemy, unblockable, text }) => { if (unblockable) { danger(enemy); const r = el('div', 'dangerflash'); fx.appendChild(r); setTimeout(() => r.remove(), 500); } });
  on('bossPhase', ({ text }) => techCard(text, '', '#ff4a4a', 'phase'));
  on('levelup', (l) => toast('LEVEL ' + l, false, '#ffd24a'));
  on('releaseCard', (c) => releaseCard(c));
  on('ultimateCard', ({ name, color }) => techCard(name, 'ULTIMATE', color, 'ult'));
  on('finisherCard', ({ name, color }) => techCard(name, '止め · FINISHER', color, 'fin'));
  on('bossIntro', (d) => bossCard(d));
  on('releaseEnd', () => H.relEnd && H.relEnd());
  on('bossIntroEnd', () => H.bossEnd && H.bossEnd());
  on('chant', (d) => chantUi(d));
  on('perfectDodge', () => { styleWord({ kind: 'perfectDodge' }); flashHint('counter'); });
  on('justBlock', () => { styleWord({ kind: 'justBlock' }); flashHint('counter'); });
  // losing pointer lock (Esc in Chrome) while playing opens the pause menu
  Input.onLockLost = () => { if (document.body.classList.contains('ingame') && !G.paused && !document.getElementById('pause')) Input.pressed.pause = true; };
  // apply persisted settings that live outside the HUD
  applySettings();
  return H;
}
function bump(e, cls) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }

export function setObjective(t) { H.objT.textContent = t || ''; H.obj.classList.toggle('on', !!t); if (t) bump(H.obj, 'new'); }

export function toast(text, small, color) {
  const t = el('div', 'toast' + (small ? ' small' : ''), `<b>${esc(text)}</b>`); if (color) t.style.setProperty('--c', color);
  hud.querySelectorAll('.toast').forEach((o) => o.remove());
  hud.appendChild(t); setTimeout(() => t.remove(), 1400);
}
const proj = new THREE.Vector3();
function toScreen(pos) { proj.copy(pos).project(R.camera); if (proj.z > 1 || Math.abs(proj.x) > 1.2 || Math.abs(proj.y) > 1.2) return null; return { x: (proj.x * 0.5 + 0.5) * innerWidth, y: (-proj.y * 0.5 + 0.5) * innerHeight }; }
// ---------- style rank (DMC-style D → SSS), drawn as brush kanji + letter ----------
// flavour words per rank; kanji stamp beside the letter
export const INK_RANKS = [
  { l: 'D', w: 'Dull', k: '鈍' }, { l: 'C', w: 'Cutting', k: '斬' }, { l: 'B', w: 'Brutal', k: '烈' }, { l: 'A', w: 'Awakened', k: '覚' },
  { l: 'S', w: 'Shunpo!', k: '瞬' }, { l: 'SS', w: 'Senkei!!', k: '閃' }, { l: 'SSS', w: 'SOUL KING!!!', k: '霊王' },
];
const EV_WORDS = { perfectDodge: ['PERFECT', '見切'], justBlock: ['JUST GUARD', '受'], counter: ['COUNTER', '返'], finisher: ['FINISH', '止'], airKill: ['SKY KILL', '空'], kill: ['', ''], launch: ['LAUNCH', '昇'], enemyStep: ['STEP', '踏'], taunt: ['TAUNT', '挑'], clash: ['CLASH WON', '鍔'], jbCounter: ['COUNTER', '返'] };
function rankUp() {
  bump(H.rkBox, 'up');
  const r = H.rkBox.getBoundingClientRect(); if (r.width) inkSplash(r.left + r.width * 0.35, r.top + r.height * 0.4, { size: 190, ms: 520, cls: 'rk' });
}
function styleWord(ev) {
  const w = EV_WORDS[ev.kind] || [ev.label || '', '']; const text = ev.label || w[0]; if (!text) return;
  const e = el('div', 'evw', `<i>${esc(w[1])}</i><b>${esc(text)}</b>`); H.cmbEv.appendChild(e);
  while (H.cmbEv.children.length > 3) H.cmbEv.firstChild.remove();
  setTimeout(() => e.remove(), 1300);
}
let lastImpact = 0;
function impactInk(pos, fin) {
  const now = performance.now(); if (now - lastImpact < (fin ? 120 : 400)) return; lastImpact = now;
  const s = pos && pos.isVector3 ? toScreen(pos) : pos && pos.x !== undefined ? toScreen(_v.set(pos.x, pos.y || 1, pos.z)) : null;
  const x = s ? s.x : innerWidth / 2, y = s ? s.y : innerHeight / 2;
  if (fin) { inkSlash(x, y, { size: Math.min(760, innerWidth * 0.6), angle: -14 - Math.random() * 16, ms: 360 }); inkSplash(x, y, { size: 260, ms: 420, cls: 'hitk' }); }
  else inkSplash(x, y, { size: 150, ms: 300, cls: 'hitk' });
}
function castName(name, kanji, color, incantation) {
  hud.querySelectorAll('.castname').forEach((o) => o.remove());
  const c = el('div', 'castname', `${kanji ? `<i>${esc(kanji)}</i>` : ''}<b>${esc(name)}</b>`); c.style.setProperty('--c', color || '#fff'); hud.appendChild(c); setTimeout(() => c.remove(), 1500);
}
function techCard(name, sub, color, kind) {
  const c = el('div', 'techcard ' + (kind || ''), `<span>${esc(sub || '')}</span><b>${esc(name)}</b>`); c.style.setProperty('--c', color || '#fff');
  fx.appendChild(c); setTimeout(() => c.remove(), kind === 'phase' ? 2600 : 1700);
}
function cutText(text) { techCard(text, '', '#fff', 'phase'); }
export function realmCard(name, sub) { const r = el('div', 'realm', `<b>${esc(name)}</b><span>${esc(sub)}</span>`); fx.appendChild(r); setTimeout(() => r.remove(), 3200); }
export function wipe(white) { const w = el('div', 'wipe' + (white ? ' white' : '')); fx.appendChild(w); setTimeout(() => w.remove(), 820); }
export function letterbox(on) { RN.FX.letterbox = on ? 1 : 0; document.body.classList.toggle('cine', !!on); }

// ---------- release cut-in: brush kanji + call, <= 2 s, layered over the cinematic camera ----------
function releaseCard(c) {
  fx.querySelectorAll('.relcard').forEach((o) => o.remove());
  const r = el('div', 'relcard t' + c.tier, `<div class="band"></div><div class="kj">${esc(c.kanji)}</div><div class="wd">${esc(c.word)}</div>${c.name ? `<div class="nmx">${esc(c.name)}</div>` : ''}${c.call ? `<div class="call">「${esc(c.call)}」</div>` : ''}<div class="ink"></div>`);
  r.style.setProperty('--c', c.color || '#fff');
  fx.appendChild(r);
  // lives as long as the release cinematic (which runs on the real clock and may be skipped)
  const end = () => { if (!r.isConnected || r.classList.contains('out')) return; r.classList.add('out'); setTimeout(() => r.remove(), 450); };
  H.relEnd = end; setTimeout(end, 5000);
}
// ---------- boss name card ----------
function bossCard({ name, title, kanji, enemy }) {
  fx.querySelectorAll('.bosscard').forEach((o) => o.remove());
  const b = el('div', 'bosscard', `<div class="kj">${esc(kanji || '')}</div><div class="tx"><small>${esc(title || '')}</small><b>${esc(name)}</b><i></i></div>`);
  fx.appendChild(b);
  const end = () => { if (!b.isConnected || b.classList.contains('out')) return; b.classList.add('out'); setTimeout(() => b.remove(), 500); };
  H.bossEnd = end; setTimeout(end, 6000);
}
// ---------- kidō chant subtitles ----------
function chantUi({ a, lines, k, start, done, full, abandoned }) {
  const c = H.chant;
  if (start) { c.dataset.n = '0'; c._lines = lines; c.querySelector('.lines').innerHTML = ''; c.classList.add('on'); c.style.setProperty('--c', a.vfx?.color || '#bfe9ff'); }
  if (!c._lines) return;
  const want = done ? (full ? c._lines.length : +c.dataset.n) : Math.min(c._lines.length - 1, Math.floor(k * (c._lines.length - 1) + 0.35));
  while (+c.dataset.n < want) { const i = +c.dataset.n; const ln = el('p', i === c._lines.length - 1 ? 'fin' : '', esc(c._lines[i])); c.querySelector('.lines').appendChild(ln); c.dataset.n = String(i + 1); }
  c.querySelector('.cbar div').style.width = Math.round((done ? (full ? 1 : k) : k) * 100) + '%';
  if (done) {
    if (abandoned) c.querySelector('.lines').appendChild(el('p', 'ab', 'Eishōhaki — ' + esc(a.name)));
    else if (!full) c.querySelector('.lines').appendChild(el('p', 'fin', esc(a.name) + '!'));
    c._lines = null; setTimeout(() => c.classList.remove('on'), 900);
  }
}
// ---------- world-space markers ----------
let dangerE = null, dangerT = 0;
function danger(e) { dangerE = e; dangerT = 1.1; }

// ---------- minimap / compass hook ----------
// The world module can draw its streets with setMinimapLayer((ctx, toMap, pxPerM, player) => {...}) and
// add points of interest with addMarker(id, {pos:Vector3|{x,z}, color, shape:'dot'|'diamond'|'gate', label}).
const markers = new Map(); let mmLayer = null, mapSrc = null;
// Preferred integration with the open world: setMapSource(mapData) — mapData() returns
// { heading, player:{x,z,yaw}, image:{canvas,minX,minZ,scale}, enemies:[{x,z,boss}], pois:[{bearing,dist,color,kind,tracked}], district, realm, realmTitle, tracked:{label,dist} }.
// The HUD then draws the minimap (top-right) and a compass strip (top-centre) from it.
export function setMapSource(fn) { mapSrc = fn; document.body.classList.toggle('hudmap', !!fn); }
const KIND_GLYPH = { story: '!', side: '⚔', menos: '☠', pack: '✖', breach: '✦', gate: '⛩' };
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function drawMapData(d) {
  const cv = H.mm, ctx = cv.getContext('2d'), W = cv.width, C = W / 2, rad = C - 6;
  const zoom = (d.realm === 'karakura' ? 1.9 : 1.1) * (W / 368);
  ctx.clearRect(0, 0, W, W);
  ctx.save(); ctx.beginPath(); ctx.arc(C, C, rad, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(14,12,20,.78)'; ctx.fillRect(0, 0, W, W);
  ctx.translate(C, C); ctx.rotate(-d.heading);
  const img = d.image;
  if (img) { const s = zoom / img.scale; ctx.globalAlpha = 0.85; ctx.drawImage(img.canvas, (img.minX - d.player.x) * zoom, (img.minZ - d.player.z) * zoom, img.canvas.width * s, img.canvas.height * s); ctx.globalAlpha = 1; }
  for (const e of d.enemies || []) { const x = (e.x - d.player.x) * zoom, y = (e.z - d.player.z) * zoom; ctx.fillStyle = e.boss ? '#ff2a4a' : '#ff6a5a'; ctx.beginPath(); ctx.arc(x, y, e.boss ? 8 : 5, 0, 7); ctx.fill(); }
  ctx.restore();
  for (const o of d.pois || []) {
    const rel = wrapA(o.bearing - d.heading); let r = o.dist * zoom; if (r > rad - 14) r = rad - 14;
    const x = C + Math.sin(rel) * r, y = C - Math.cos(rel) * r, sz = o.tracked ? 12 : 9;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = 'rgba(12,10,18,.92)'; ctx.fillRect(-sz, -sz, sz * 2, sz * 2); ctx.strokeStyle = o.color; ctx.lineWidth = o.tracked ? 4 : 2.5; ctx.strokeRect(-sz, -sz, sz * 2, sz * 2); ctx.restore();
    ctx.fillStyle = o.color; ctx.font = '900 14px "Noto Sans JP",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(KIND_GLYPH[o.kind] || '!', x, y + 1);
  }
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(C, C, rad, 0, Math.PI * 2); ctx.stroke();
  const pa = (d.player.yaw !== undefined ? Math.PI - d.player.yaw : 0) - d.heading;
  ctx.save(); ctx.translate(C, C); ctx.rotate(pa); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill(); ctx.restore();
  // compass letters on the rim
  const cmp = H.cmp; if (!cmp.children.length) cmp.innerHTML = ['N', 'E', 'S', 'W'].map((x) => `<i data-d="${x}">${x}</i>`).join('');
  [...cmp.children].forEach((it, i) => { const a = i * Math.PI / 2 - d.heading; it.style.transform = `translate(${(Math.sin(a) * 72).toFixed(1)}px, ${(-Math.cos(a) * 72).toFixed(1)}px)`; });
  // compass strip (top-centre): cardinal ticks + POI glyphs over a 180° field
  const strip = H.strip, w = 420, px = (a) => w / 2 + wrapA(a - d.heading) / (Math.PI / 2) * (w / 2 - 20);
  let html = '';
  for (const [n, a] of [['N', 0], ['NE', Math.PI / 4], ['E', Math.PI / 2], ['SE', 3 * Math.PI / 4], ['S', Math.PI], ['SW', -3 * Math.PI / 4], ['W', -Math.PI / 2], ['NW', -Math.PI / 4]]) { if (Math.abs(wrapA(a - d.heading)) > Math.PI / 2) continue; html += `<span class="t${n.length > 1 ? ' m' : ''}" style="left:${px(a).toFixed(0)}px">${n}</span>`; }
  for (const o of d.pois || []) { if (Math.abs(wrapA(o.bearing - d.heading)) > Math.PI / 2) continue; html += `<span class="p${o.tracked ? ' tr' : ''}" style="left:${px(o.bearing).toFixed(0)}px;color:${o.color}">${KIND_GLYPH[o.kind] || '!'}</span>`; }
  if (strip._h !== html) { strip._h = html; strip.querySelector('.in').innerHTML = html; }
  const lbl = (d.district && d.realm === 'karakura' ? d.district : d.realmTitle) || '';
  const dist = d.tracked ? `${d.tracked.label} · ${Math.round(d.tracked.dist)} m` : '';
  if (H.navL.textContent !== lbl) H.navL.textContent = lbl;
  if (H.stripD.textContent !== dist) H.stripD.textContent = dist;
}
export function setMinimapLayer(fn) { mmLayer = fn; }
export function addMarker(id, m) { markers.set(id, m); }
export function removeMarker(id) { markers.delete(id); }
export function setMinimapRange(m) { H.mmRange = m; }
function drawMinimap(p) {
  if (mapSrc) { let d = null; try { d = mapSrc(); } catch (e) { console.error(e); mapSrc = null; } if (d) return drawMapData(d); }
  const cv = H.mm, ctx = cv.getContext('2d'), W = cv.width, c = W / 2, rad = W / 2 - 6;
  const range = H.mmRange || 70, k = rad / range; const yaw = G.cam.yaw;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  // camera-up rotation: world → map
  const toMap = (x, z) => { const dx = x - p.pos.x, dz = z - p.pos.z; const rx = dx * cy - dz * sy, rz = dx * sy + dz * cy; return [c + rx * k, c + rz * k]; };
  ctx.clearRect(0, 0, W, W);
  ctx.save(); ctx.beginPath(); ctx.arc(c, c, rad, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(8,7,14,.62)'; ctx.fillRect(0, 0, W, W);
  if (mmLayer) { try { mmLayer(ctx, toMap, k, p); } catch (e) { console.error(e); mmLayer = null; } }
  ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 2; for (const r of [0.33, 0.66]) { ctx.beginPath(); ctx.arc(c, c, rad * r, 0, Math.PI * 2); ctx.stroke(); }
  for (const m of markers.values()) {
    const [x, y] = toMap(m.pos.x, m.pos.z); const d = Math.hypot(x - c, y - c); let px = x, py = y;
    if (d > rad - 10) { px = c + (x - c) / d * (rad - 10); py = c + (y - c) / d * (rad - 10); }
    ctx.fillStyle = m.color || '#ffd24a'; ctx.beginPath();
    if (m.shape === 'diamond' || m.shape === 'gate') { ctx.moveTo(px, py - 11); ctx.lineTo(px + 8, py); ctx.lineTo(px, py + 11); ctx.lineTo(px - 8, py); }
    else ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const e of G.enemies) {
    if (e.dead) continue; const [x, y] = toMap(e.pos.x, e.pos.z); if (Math.hypot(x - c, y - c) > rad) continue;
    const big = e.T && (e.T.boss || e.bossBar || e.height > 3);
    ctx.fillStyle = e.attacking ? '#ff3344' : '#ff7a6a'; ctx.beginPath(); ctx.arc(x, y, big ? 9 : 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // rim + player arrow (player faces its own yaw relative to the camera)
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(c, c, rad, 0, Math.PI * 2); ctx.stroke();
  const a = p.yaw - yaw + Math.PI;
  ctx.save(); ctx.translate(c, c); ctx.rotate(-a); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill(); ctx.restore();
  // compass letters on the rim
  const cmp = H.cmp; if (!cmp.children.length) cmp.innerHTML = ['N', 'E', 'S', 'W'].map((d) => `<i data-d="${d}">${d}</i>`).join('');
  const R2 = 72;
  [...cmp.children].forEach((it, i) => { const ang = -yaw + Math.PI + i * Math.PI / 2; const x = Math.sin(ang) * -1, y = -Math.cos(ang); it.style.transform = `translate(${(-x * R2).toFixed(1)}px, ${(y * R2).toFixed(1)}px)`; });
}

// ---------- portrait ----------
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
export function headCam(p, dist = 0.9, side = 0.25) {
  const head = new THREE.Vector3(); (p.char.joints.head || p.char.root).getWorldPosition(head); head.y += 0.12;
  const yaw = p.yaw ?? p.char.root.rotation.y;
  const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
  return { pos: head.clone().addScaledVector(fwd, dist).addScaledVector(right, side).add(new THREE.Vector3(0, 0.05, 0)), look: head };
}

// ---------- control hints (bottom-left, contextual) ----------
let hintKey = '', hintFlash = null, hintFlashT = 0;
function flashHint(kind) { hintFlash = kind; hintFlashT = 0.6; }
// Hints are learned: each basic action's hint fades for good after the player has used it LEARN_N times.
const LEARN_N = 3, hintPrev = {};
const HELD_KEY = { w: 'w0' };
function learn() {
  const L = Settings.learned || (Settings.learned = {}); let changed = false;
  for (const a of ['light', 'heavy', 'special', 'dash', 'guard', 'jump', 'lock', 'release', 'w0', 'w1', 'w2', 'w3']) {
    const h = !!(Input.held[a] || Input.pressed[a]);
    if (h && !hintPrev[a]) { const k = a[0] === 'w' ? 'w' : a; if ((L[k] || 0) < LEARN_N) { L[k] = (L[k] || 0) + 1; changed = true; } }
    hintPrev[a] = h;
  }
  if (changed) { clearTimeout(learn.t); learn.t = setTimeout(() => setSetting('learned', { ...Settings.learned }), 800); }
}
const learned = (a) => ((Settings.learned || {})[a] || 0) >= LEARN_N;
function updateHints(p, dt) {
  if (Settings.hints === false || Input.touchOn) { H.hints.innerHTML = ''; hintKey = ''; return; }
  learn();
  hintFlashT -= dt; if (hintFlashT <= 0) hintFlash = null;
  const items = [];
  // contextual prompts are always shown when they apply
  if (hintFlash === 'counter' || p.counterUntil > 0) items.push(['light', 'Counter', 'hot']);
  if (G.finishable && !G.finishable.dead) items.push(['heavy', 'Finish', 'hot']);
  if (p.awaken >= 100 && !p.release) items.push(['release', RACE_INFO[p.race].releases[p.profile.level >= 8 ? 1 : 0] || 'Release', 'gold']);
  else if (p.release && p.awaken >= 35) items.push(['release', 'Ultimate', 'gold']);
  if (p.state === 'chant') items.push(['w', 'Hold to chant', 'hot']);
  // basics until learned
  const basics = [['light', 'Attack'], ['heavy', 'Heavy · hold to launch'], ['dash', p.race === 'quincy' ? 'Hirenkyaku' : p.race === 'hollow' ? 'Sonído' : 'Shunpo'], ['jump', 'Jump'], ['guard', 'Guard'], ['special', 'Signature'], ['w', 'Techniques'], ['lock', G.lock ? 'Switch lock' : 'Lock on']];
  for (const [a, l] of basics) if (!learned(a)) items.push([a, l]);
  const seen = new Set(); const list = items.filter(([a]) => { if (seen.has(a)) return false; seen.add(a); return true; }).slice(0, 6);
  const key = Input.mode + Input.padKind + list.map((x) => x.join()).join('|');
  if (key === hintKey) return; hintKey = key;
  H.hints.innerHTML = list.map(([a, l, c]) => `<span class="${c || ''}">${a === 'w' ? `<kbd class="k-${Input.mode === 'pad' ? 'pad' : 'kb'}">${esc(Input.mode === 'pad' ? keyFor('wheel') : (KB.w || []).slice(0, 4).join(' '))}</kbd>` : kc(a)}${esc(l)}</span>`).join('');
}

// ---------- per-frame update ----------
const _v = new THREE.Vector3();
export function updateHud(dt) {
  const p = G.player; if (!p) return;
  const prof = p.profile, info = p.info;
  document.body.dataset.race = p.race;
  H.nm.textContent = p.custom.name || 'Nameless'; H.lv.textContent = 'Lv ' + prof.level;
  const sts = Object.keys(p.status || {}); H.st.textContent = sts.length ? sts.map((s) => s.toUpperCase()).join(' · ') : '';
  // vitals with a delayed "ghost" chunk on damage
  const hpF = Math.max(0, p.hp / p.maxHp);
  H.hpGhost = hpF > H.hpGhost ? hpF : Math.max(hpF, H.hpGhost - dt * 0.35 * (p.lastHurtT && G.time - p.lastHurtT < 0.5 ? 0 : 1));
  H.hpF.style.transform = `scaleX(${hpF})`; H.hpG.style.transform = `scaleX(${H.hpGhost})`;
  H.hpN.textContent = Math.ceil(p.hp);
  H.hp.classList.toggle('low', hpF < 0.25); H.pf.classList.toggle('crit', hpF < 0.25);
  H.rsF.style.transform = `scaleX(${Math.max(0, p.res / p.maxRes)})`;
  H.awF.style.transform = `scaleX(${Math.min(1, p.awaken / 100)})`;
  const relReady = p.awaken >= 100 && !p.release;
  H.aw.classList.toggle('full', relReady); H.aw.classList.toggle('rel', !!p.release);
  H.awR.textContent = p.release ? (RACE_INFO[p.race].releases[p.release - 1] || '').toUpperCase() : relReady ? 'RELEASE READY' : '';
  // combo + style rank
  const st = p.style;
  const showC = p.comboHits > 1;
  H.dropT = Math.max(0, (H.dropT || 0) - dt);
  H.cmb.classList.toggle('on', Settings.styleHud !== false && (showC || st.rank >= 0 || H.dropT > 0));
  H.cmb.classList.toggle('hasc', showC);
  if (showC) { const t = String(p.comboHits); if (H.cmbN.textContent !== t) H.cmbN.textContent = t; } else if (!(H.dropT > 0)) H.cmbN.textContent = '';
  if (H.rank !== st.rank) {
    const R0 = INK_RANKS[st.rank] || null; H.rank = st.rank;
    H.rkL.textContent = R0 ? R0.l : ''; H.rkK.textContent = R0 ? R0.k : ''; H.rkW.textContent = R0 ? R0.w : '';
    H.rkWK.textContent = ''; H.cmb.dataset.rank = R0 ? R0.l : '';
    bump(H.rkBox, 'swap');
  }
  H.rkM.style.transform = `scaleX(${Math.max(0, Math.min(1, st.fill))})`;
  H.cmb.classList.toggle('sss', st.rank >= 5);
  // exploring vs fighting: the HUD thins out to almost nothing outside combat
  const fighting = G.enemies.some((e) => !e.dead && e.pos && e.pos.distanceTo(p.pos) < 32) || !!G.bossActive;
  if (fighting) H.fightT = 4; else H.fightT = Math.max(0, (H.fightT || 0) - dt);
  document.body.classList.toggle('incombat', H.fightT > 0);
  // boss
  const boss = G.enemies.find((e) => e.T && (e.T.boss || e.type === 'menos' || e.bossBar) && !e.dead);
  G.bossActive = !!boss;
  H.boss.classList.toggle('on', !!boss);
  if (boss) {
    if (H.bossRef !== boss) { H.bossRef = boss; H.bossGhost = 1; H.boss.querySelector('.bt b').textContent = boss.name; H.boss.querySelector('.bt small').textContent = boss.title || ''; H.boss.querySelector('.bt .kj').textContent = boss.kanji || { menos: '大虚', togabito: '咎人', espada: '十刃', brute: '虚', arrancar: '破面' }[boss.type] || '虚'; }
    const f = Math.max(0, boss.hp / boss.maxHp); H.bossGhost = Math.max(f, H.bossGhost - dt * 0.25);
    H.boss.querySelector('.bb .fl').style.transform = `scaleX(${f})`; H.boss.querySelector('.bb .gh').style.transform = `scaleX(${H.bossGhost})`;
    H.boss.querySelector('.bp div').style.transform = `scaleX(${boss.maxPoise ? Math.max(0, boss.poise / boss.maxPoise) : 0})`;
    H.boss.classList.toggle('broken', !!boss.staggered);
    const nph = boss.T.boss ? 3 : boss.type === 'espada' ? 2 : 0;
    H.boss.querySelector('.ph').innerHTML = nph ? Array.from({ length: nph }, (_, i) => `<i class="${i < boss.phase ? 'on' : ''}"></i>`).join('') : '';
  }
  // skills
  const glow = p.custom.colors.glow;
  H.sk.style.setProperty('--glow', glow);
  H.slots.forEach((s, i) => {
    const id = prof.equipped[i]; const a = id && byId[id];
    if (s.dataset.id !== (id || '')) { s.dataset.id = id || ''; s.querySelector('.ic').innerHTML = a ? glyph(a) : ''; s.style.setProperty('--sk', a?.vfx?.color || '#7fd0ff'); s.title = a ? a.name : ''; s.classList.toggle('empty', !a); }
    const cd = a ? (p.cooldowns[a.id] || 0) / Math.max(0.3, a.cooldown || 1) : 0;
    s.querySelector('.cd circle').style.strokeDashoffset = String(113 * (1 - cd));
    s.classList.toggle('cooling', cd > 0);
    const cost = a ? Math.min(a.cost?.amount || 0, p.maxRes * 0.6) : 0;
    s.classList.toggle('nores', !!a && (p.race === 'hollow' ? p.res < cost * 0.6 : p.res < cost));
    s.classList.toggle('chanting', p.state === 'chant' && p.chantA && p.chantA.id === id);
    s.querySelector('kbd').textContent = keyFor('w', i);
  });
  H.sk.classList.toggle('wheel', !!p.wheelOpen);
  if (!H.sp.dataset.set) { H.sp.dataset.set = 1; H.sp.querySelector('.ic').innerHTML = glyph({ gameplay: { type: 'transform' } }); }
  H.sp.querySelector('kbd').textContent = keyFor('special');
  H.rl.querySelector('kbd').textContent = keyFor('release');
  H.rl.querySelector('.orb div').style.transform = `scaleY(${Math.min(1, p.awaken / 100)})`;
  H.rl.classList.toggle('ready', relReady || (p.release && p.awaken >= 35));
  H.rl.querySelector('span').textContent = p.release ? 'ULT' : '';
  H.as.forEach((a, i) => { const ally = G.allies && G.allies[i]; a.style.display = ally ? '' : 'none'; if (!ally) return; a.querySelector('b').textContent = ally.short[0]; a.querySelector('.cd circle').style.strokeDashoffset = String(113 * (1 - p.assistCd[i] / 12)); a.classList.toggle('cooling', p.assistCd[i] > 0); });
  // touch extras (kept from the touch layout)
  const relBtn = document.querySelector('#touch [data-a=release]'); if (relBtn) relBtn.classList.toggle('ready', relReady || (p.release && p.awaken >= 35));
  if (document.body.classList.contains('touch')) document.querySelectorAll('#touch .tb.skill').forEach((b, i) => {
    const id = prof.equipped[i], a = id && byId[id];
    if (b.dataset.id !== (id || '')) { b.dataset.id = id || ''; b.querySelector('i').innerHTML = a ? glyph(a) : ''; b.style.setProperty('--sk', a?.vfx?.color || '#7fd0ff'); }
    b.classList.toggle('cd', !!a && (p.cooldowns[a.id] || 0) > 0);
  });
  const asb = document.querySelector('#touch .as'); if (asb && G.allies) { const i = p.assistCd[0] <= 0 ? 0 : 1; const al = G.allies[i]; const t = al ? al.short : ''; if (asb.textContent !== t) asb.textContent = t; asb.classList.toggle('cd', p.assistCd[i] > 0); }
  // world markers
  const lk = G.lock && !G.lock.dead ? G.lock : null;
  const ls = lk ? toScreen(lk.center(_v)) : null;
  H.lock.classList.toggle('on', !!ls); if (ls) { H.lock.style.transform = `translate(${ls.x}px, ${ls.y}px)`; }
  const fe = G.finishable && !G.finishable.dead ? G.finishable : null;
  const fs = fe ? toScreen(fe.center(_v).setY(fe.pos.y + fe.height + 0.4)) : null;
  H.fin.classList.toggle('on', !!fs); if (fs) { H.fin.style.transform = `translate(${fs.x}px, ${fs.y}px)`; H.fin.querySelector('span').innerHTML = kc('heavy'); }
  dangerT -= dt;
  if (dangerT > 0 && dangerE && !dangerE.dead) { const ds = toScreen(dangerE.center(_v).setY(dangerE.pos.y + dangerE.height + 0.6)); if (ds) { H.marks.dataset.d = 1; H.marks.style.setProperty('--dx', ds.x + 'px'); H.marks.style.setProperty('--dy', ds.y + 'px'); } } else H.marks.dataset.d = '';
  updateHints(p, dt);
  // until main.js calls setMapSource(), the world's fallback minimap (#owmap) stays in charge
  const fallback = !mapSrc && document.getElementById('owmap');
  H.nav.style.display = fallback ? 'none' : ''; H.obj.classList.toggle('nomap', !!fallback);
  if (!fallback) drawMinimap(p);
  // portrait (every ~0.3 s)
  portraitT -= dt;
  if (portraitT <= 0 && p.char.root.visible) { portraitT = 0.3; const c = headCam(p, 0.85, 0.22); snapshot(p, c.pos, c.look, H.pcan, 26); }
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

// ---------- manga cut-in (assists; releases now use the cinematic camera + releaseCard) ----------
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

// ---------- pause menu (with settings) ----------
// main.js calls togglePauseMenu({ onRestart, onTitle }) when 'pause' is pressed.
let pauseEl = null;
export function isPauseOpen() { return !!pauseEl; }
export function togglePauseMenu(opts = {}) { if (pauseEl) closePause(); else openPause(opts); }
export function closePause() {
  if (!pauseEl) return; const p = pauseEl; pauseEl = null;
  p.classList.add('out'); setTimeout(() => p.remove(), 260);
  closeOverlay(); G.paused = false;
  if (Input.wantLock && !Input.touchOn) { try { R.canvas.requestPointerLock?.(); } catch {} }
}
export function openPause(opts = {}) {
  if (pauseEl) return; G.paused = true; if (document.pointerLockElement) { Input.locked = false; document.exitPointerLock(); }
  const items = [['resume', 'Resume', '続'], ['skills', 'Skill tree', '技'], ['settings', 'Settings', '設'], ['controls', 'Controls', '操'], ...(opts.onRestart ? [['restart', 'Retry checkpoint', '再']] : []), ['title', 'Save & quit', '終']];
  const loc = G.player ? [(G.player.custom.name || 'Nameless'), 'Lv ' + (G.profile?.level ?? 1)].join(' · ') : '';
  const p = el('div', 'pausemenu', `<div class="pbg"></div><div class="pl"><div class="ph"><b>休</b><span>PAUSED</span><small>${esc(loc)}</small></div><nav>${items.map(([k, l, kj], i) => `<button data-a="${k}" style="--i:${i}"><i>${kj}</i><span>${l}</span></button>`).join('')}</nav></div><div class="pr"></div>`);
  p.id = 'pause'; ui.appendChild(p); pauseEl = p;
  const panel = p.querySelector('.pr');
  const act = (a) => {
    sfxPlay('ui');
    p.querySelectorAll('nav button').forEach((b) => b.classList.toggle('sel', b.dataset.a === a));
    if (a === 'resume') return closePause();
    if (a === 'skills') { if (opts.onSkills) opts.onSkills(); else skillsOverlay(() => {}); return; }
    if (a === 'settings') return settingsPanel(panel);
    if (a === 'controls') return controlsPanel(panel);
    if (a === 'restart') { closePause(); opts.onRestart && opts.onRestart(); return; }
    if (a === 'title') { if (opts.onTitle) opts.onTitle(); else { writeSave(G.profile); location.search = ''; location.reload(); } }
  };
  p.querySelectorAll('nav button').forEach((b) => (b.onclick = () => act(b.dataset.a)));
  settingsPanel(panel); p.querySelector('[data-a=settings]').classList.add('sel');
  // gamepad / keyboard navigation of the menu (edge-detected on Input.held / Input.move)
  let idx = 0, prev = {}, lastMove = 0;
  const focus = () => { const bs = [...p.querySelectorAll('nav button')]; idx = (idx + bs.length) % bs.length; bs.forEach((b, i) => b.classList.toggle('focus', i === idx)); };
  const loop = () => {
    if (pauseEl !== p) return;
    const now = performance.now(), my = Input.move.y;
    if (Math.abs(my) > 0.6 && now - lastMove > 220) { idx += my > 0 ? -1 : 1; lastMove = now; focus(); sfxPlay('ui'); }
    const jump = Input.held.jump || Input.held.confirm, back = Input.held.special || Input.held.back;
    if (jump && !prev.jump && Input.mode === 'pad') act([...p.querySelectorAll('nav button')][idx].dataset.a);
    if (back && !prev.back && Input.mode === 'pad') closePause();
    prev = { jump, back }; requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
function controlsPanel(panel) {
  const K = KB;
  const rows = [['Move', 'WASD', 'L stick'], ['Camera', 'Mouse', 'R stick'], ['Light attack (auto-flowing string)', K.light + ' / J', 'X · □'], ['Heavy — hold to launch', K.heavy + ' / K', 'Y · △'], ['Air combo', 'Space, then ' + K.light, 'A, then X'],
    ['Signature (crescent wave · cero · arrow storm)', K.special, 'B · ○'], ['Jump · air jump', K.jump, 'A · ✕'], ['Flash step / dodge (hold: sprint)', K.dash, 'RT · R2'], ['Guard (tap on impact: Just Guard)', K.guard, 'LT · L2'],
    ['Hard lock / switch', K.lock + ' / MMB', 'R3'], ['Techniques (hold kidō to chant)', (K.w || []).join(' '), 'LB + face'], ['Release / Ultimate', K.release, 'L3'], ['Assist', K.assist, 'RB'],
    ['Taunt', K.taunt || 'X', '—'], ['Skill tree', K.skills || 'O', 'Back'], ['Pause', 'Esc', 'Start']];
  panel.innerHTML = `<h3><i>操作</i>Controls</h3><table class="ctl"><tr><th></th><th>Keyboard &amp; mouse</th><th>Gamepad</th></tr>${rows.map(([a, k, g]) => `<tr><td>${a}</td><td><kbd class="k-kb">${k}</kbd></td><td><kbd class="k-pad">${g}</kbd></td></tr>`).join('')}</table>`;
  panel.classList.remove('in'); void panel.offsetWidth; panel.classList.add('in');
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
  const o = overlay(`<div class="top"><h2>Controls</h2><button class="brushbtn small" id="ovClose"><span>Back</span></button></div><div class="pr help2"></div>`);
  controlsPanel(o.querySelector('.pr'));
  o.querySelector('#ovClose').onclick = () => { closeOverlay(); onClose && onClose(); };
}

export function resultScreen({ title, rows, button = 'Continue', onDone, rank, sub, rewards }) {
  return missionComplete({ title, rows, button, onDone, rank: rank ?? (G.player && G.player.style && G.player.style.letter) ?? '', sub, rewards }).el;
}
export function hudVisible(v) { if (hud) hud.style.display = v ? '' : 'none'; }
if (typeof window !== 'undefined') window.__H = { togglePauseMenu, openPause, closePause, setObjective, addMarker, toast };
if (typeof window !== 'undefined') window.__H.setMapSource = setMapSource;
export { runTitle } from './title.js';
// debug handle for automated UI tests
if (typeof window !== 'undefined') window.__UI = { emit, showChoices, openSkillTree, defeatScreen, missionComplete, loadingScreen, chapterCard, creditsScreen, say, inkWipe, inkSplash, openPause, closePause, settingsScreen, H: () => H };
