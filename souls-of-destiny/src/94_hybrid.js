// ================= HYBRIDS: one late-game fusion per race, earned by grinding =================
// Path: Soul Level 12 + full awakening  ->  collect 300 Hybrid Shards  ->  beat the hybrid trial  ->  Mastery ranks 1-5.
// Once unlocked, a Surge meter fills as you deal damage; the Surge button turns you hybrid for a few seconds.
const HYBRIDS = {
  blade: { id: 'hollowblade', n: 'Hollowblade', with: 'mask', col: '#f4f1e8', col2: '#d0233a', trial: 'h_blade',
    d: 'A Bladebound who let the hunger in and kept their mind. A bone mask forms over your face when you surge.',
    surge: 'Mask Surge: +30% damage, every swing also fires a crescent slash, and hits drain life.', passive: '+6% crit chance permanently.', pm: { crit: 0.06 } },
  mask: { id: 'radiantmaw', n: 'Radiant Maw', with: 'light', col: '#fff4c4', col2: '#7ff0ff', trial: 'h_mask',
    d: 'A Maskborn that devoured so much spirit light it began to glow. Light pours out of every wound you make.',
    surge: 'Prism Hunger: hits and kills throw homing light shards, +25% speed, and devouring refills the surge.', passive: '+20 max HP permanently.', pm: { maxHp: 20 } },
  light: { id: 'arcwright', n: 'Arcwright', with: 'relic', col: '#7ff0ff', col2: '#ffb347', trial: 'h_light',
    d: 'A Lightwright who learned to bond light to objects. Your shots stop being arrows and start being hammers.',
    surge: 'Arcforge: shots become heavy light hammers (+35% damage, pierce 3 more, explode on hit).', passive: '+10% ranged damage permanently.', pm: { rangedDmg: 0.1 } },
  relic: { id: 'soulbound', n: 'Soulbound', with: 'blade', col: '#ffb347', col2: '#79b6ff', trial: 'h_relic',
    d: 'A Relickin whose object woke a blade spirit. When you surge, your relic splits into spirit blades.',
    surge: 'Spirit Edge: four spirit blades orbit you and cut everything near you, and your attacks hit 30% harder.', passive: '-6% damage taken permanently.', pm: { armor: 0.06 } },
};
const HYB_COST = 300, HYB_RANK_COST = [150, 220, 300, 400, 520];
// hybrid trial bosses
Object.assign(BOSSES, {
  h_blade: { n: 'The Inner Hollow', t: 'Hybrid Trial · Hollowblade', q: 'Let me out. Let me OUT. We could be so much stronger.', area: 'mirror', hp: 2000, r: 22, spd: 150, col: '#f4f1e8', col2: '#d0233a', kind: 'beast', trial: true,
    phases: [['dash3', 'beam', 'afterimage'], ['cuts', 'dash3', 'beam', 'pack'], ['cuts', 'afterimage', 'beam', 'dash3', 'spiral']], sig: 'The hunger inside your own soul. Beat it, and it becomes yours to use.' },
  h_mask: { n: 'The Prism Warden', t: 'Hybrid Trial · Radiant Maw', q: 'You want to eat the light? Then come and take a bite.', area: 'sanctum', hp: 2000, r: 20, spd: 120, col: '#fff4c4', col2: '#7ff0ff', kind: 'archer', trial: true,
    phases: [['fan', 'ring', 'teleport'], ['rain', 'pillars', 'fan', 'teleport'], ['pillars', 'spiral', 'meteor', 'ring']], sig: 'A guardian made of pure light. It is very hard to swallow.' },
  h_light: { n: 'The Arcsmith', t: 'Hybrid Trial · Arcwright', q: 'Light is a material. Let me show you how to shape it.', area: 'foundry', hp: 2000, r: 22, spd: 110, col: '#7ff0ff', col2: '#ffb347', kind: 'collector', trial: true,
    phases: [['throw', 'magnet', 'beam'], ['boxin', 'throw', 'molten', 'beam'], ['magnet', 'throw', 'meteor', 'boxin', 'spiral']], sig: 'The ghost of the first smith who forged light into solid shapes.' },
  h_relic: { n: 'The Sword That Remembers', t: 'Hybrid Trial · Soulbound', q: 'I was someone\'s blade once. Are you worthy of being someone\'s again?', area: 'bamboo', hp: 2000, r: 19, spd: 150, col: '#ffb347', col2: '#79b6ff', kind: 'sword', trial: true,
    phases: [['dash', 'cuts', 'spin'], ['dash3', 'bladestorm', 'cuts'], ['bladestorm', 'cuts', 'dash3', 'afterimage', 'pillars']], sig: 'A blade spirit with no wielder. It is looking for one.' },
});
Object.assign(BOSS_LINES, { h_blade: ['Stop holding me back!', 'Fine. I will take the wheel.', '...Then we share it.'], h_mask: ['Bright, isn\'t it?', 'All of the light. At once.', 'Shine, then.'], h_light: ['Good form. Now heavier.', 'Everything I ever forged!', 'Take the hammer.'], h_relic: ['You hold on tight. Good.', 'Hold on to THIS.', 'I will be your blade.'] });
Object.assign(BOSS_FINAL, { h_blade: 'lines', h_mask: 'pillar', h_light: 'rain', h_relic: 'lines' });
Object.assign(BOSS_BIO, { h_blade: 'The hunger that lives in every soul, given your face. Hollowblades are the ones who beat it and kept it.', h_mask: 'A guardian of the old light. Maskborn who survive it never stop glowing.', h_light: 'The first smith of light. He taught the Relickin\'s ancestors how a thing can hold a soul.', h_relic: 'A blade spirit whose wielder died in the Sundering. It has been waiting for a new hand.' });

function hyb() { P.hyb = P.hyb || { shards: 0, unlocked: false, rank: 0 }; return P.hyb; }
function hybReady() { const s = awakeningPath(); return (P.lvl || 1) >= 12 && s.every(x => x.done); }
function gainHybShards(n) { if (!P || (P.lvl || 1) < 10) return; const h = hyb(); const ht = typeof heatTotal === 'function' && R ? heatTotal(R.heat) : 0; const v = Math.round(n * (1 + ht * 0.1)); h.shards += v; if (R) R.hybGain = (R.hybGain || 0) + v; }
{ const ar = afterRoom; afterRoom = function (res, elite) { if (res.won && elite) gainHybShards(6); return ar(res, elite); }; }
{ const ab = afterBoss; afterBoss = function (res, id) { if (res.won) gainHybShards(14 + (R ? R.act * 6 : 0)); return ab(res, id); }; }
{ const ke = killEnemy; killEnemy = function (e) { ke(e); if (R && R.endless && e.elite) gainHybShards(2); if (R && e.boss && e.bid && BOSSES[e.bid].rival && E.bosses.every(q => q.hp <= 0)) gainHybShards(20); }; }
{ const ro = runOver; runOver = function (won) { const g = R ? R.hybGain || 0 : 0; const r = ro(won); if (g) setTimeout(() => { const el = document.querySelector('#app .lvbox'); if (el) el.insertAdjacentHTML('beforeend', `<p class="lvup">+${g} Hybrid Shards (${hyb().shards})</p>`); }, 0); return r; }; }
// permanent passive + rank power
{ const pm = permMods; permMods = function () { const m = pm(); const h = P.hyb; if (h && h.unlocked) { const H = HYBRIDS[P.race]; for (const k in H.pm) m[k] = (m[k] || 0) + H.pm[k]; } return m; }; }
// hybrid-only Echoes (need the hybrid unlocked)
for (const race in HYBRIDS) { const H = HYBRIDS[race], q = () => !!(P.hyb && P.hyb.unlocked);
  U('hy_' + race + '1', H.n + ': Quick Surge', 'The Surge meter fills 30% faster', 'r', { hybGain: 0.3 }, { race, q });
  U('hy_' + race + '2', H.n + ': Long Surge', 'Surge lasts 3s longer', 'r', { hybDur: 3 }, { race, q });
  U('hy_' + race + '3', H.n + ': Surge Fury', '+20% damage while surging', 'e', { hybDmg: 0.2 }, { race, q });
  U('hy_' + race + '4', H.n + ': Aftershock', 'Starting a Surge blasts everything near you', 'e', { hybBlast: 1 }, { race, q });
  U('hy_' + race + '5', H.n + ': Perfect Fusion', 'Surge fills 40% faster, lasts 3s longer, +15% damage while surging', 'l', { hybGain: 0.4, hybDur: 3, hybDmg: 0.15 }, { race, q }); }
Object.assign(NEW_MODS, { hybGain: 0, hybDur: 0, hybDmg: 0, hybBlast: 0 });

// ----- in battle -----
function hybOn() { return !!(E && E.p && E.p.hybT > 0); }
function hybDuration() { return 8 + hyb().rank * 1 + (E ? E.m.hybDur || 0 : 0); }
function hybPower() { return 1 + hyb().rank * 0.06; }
function startSurge() {
  const p = E && E.p; if (!p || E.done || !P.hyb || !P.hyb.unlocked) return; if (p.hyb < 100 || p.hybT > 0) { if (p.hyb < 100) toast('Surge is not full yet'); return; }
  const H = HYBRIDS[P.race]; p.hyb = 0; p.hybT = hybDuration(); p.hybMax = p.hybT; SFX.ult(); E.shake = 8; showCry(H.n.toUpperCase()); fxRing(p.x, p.y, 120, H.col2, 0.6, 6); fxBurst(p.x, p.y, H.col, 30, 260, 0.7, 4);
  if (E.m.hybBlast) { for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < 150) hitEnemy(e, 40 * (1 + (R ? R.act : 0) * 0.5), 'spirit', { sfx: false, src: 'Hybrid Surge' }); fxRing(p.x, p.y, 150, H.col2, 0.5, 8); }
}
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) {
  if (!E || !E.p || !P.hyb || !P.hyb.unlocked || o.dot) return he(e, base, kind, o);
  const p = E.p; let b = base; if (p.hybT > 0) b *= (1 + (E.m.hybDmg || 0)) * hybPower() * (P.race === 'blade' ? 1.3 : P.race === 'relic' ? 1.3 : P.race === 'light' && kind === 'ranged' ? 1.35 : 1);
  const d = he(e, b, kind, o);
  if (d && p.hybT <= 0 && !o.noGain) p.hyb = Math.min(100, (p.hyb || 0) + (d * 0.08 + 0.4) * (1 + (E.m.hybGain || 0)));
  if (d && p.hybT > 0 && !o.hybFx) {
    if (P.race === 'blade') heal(d * 0.04);
    if (P.race === 'mask' && chance(0.35)) fireShot(rand(0, 6.28), { dmg: 7 * hybPower(), spd: 360, r: 5, kind: 'orb', col: '#fff4c4', life: 1.4, homing: true, kindDmg: 'spirit' });
  }
  return d; }; }
{ const ke = killEnemy; killEnemy = function (e) { ke(e); if (hybOn() && P.race === 'mask') for (let i = 0; i < 3; i++) fireShot(i * 2.09 + rand(0, 1), { dmg: 9 * hybPower(), spd: 380, r: 5, kind: 'orb', col: '#7ff0ff', life: 1.6, homing: true, kindDmg: 'spirit' }); }; }
{ const at = attack; attack = function () { const cd0 = E && E.p ? E.p.atkCd : 0; const r = at(); if (hybOn() && E.p.atkCd > cd0 + 0.01) { const p = E.p;
  if (P.race === 'blade') fireShot(p.face, { dmg: 11 * hybPower(), spd: 540, r: 11, kind: 'wave', col: '#d0233a', life: 0.45, pierce: 4, kindDmg: 'melee' }); } return r; }; }
{ const fs = fireShot; fireShot = function (a, o) { if (hybOn() && P.race === 'light' && o && o.kindDmg !== 'spirit' && !o.hammer) { o = Object.assign({}, o, { pierce: (o.pierce || 0) + 3, explode: 50, r: (o.r || 5) * 1.8, col: '#ffb347', hammer: true }); } return fs(a, o); }; }
{ const dv = typeof devour === 'function' ? devour : null; if (dv) devour = function (c) { const r = dv(c); if (P.race === 'mask' && P.hyb && P.hyb.unlocked && E && E.p && E.p.hybT <= 0) E.p.hyb = Math.min(100, (E.p.hyb || 0) + 25); return r; }; }
{ const st = step; step = function (dt) { st(dt); if (!E || !E.p || E.done || E.cfg.room === 'hub') return; const p = E.p; if (p.hybT > 0) { p.hybT -= dt;
  if (P.race === 'relic') { p.hybA = (p.hybA || 0) + dt * 4; for (let i = 0; i < 4; i++) { const a = p.hybA + i * 1.5708, bx = p.x + Math.cos(a) * 52, by = p.y - 6 + Math.sin(a) * 52; for (const e of E.enemies) if (e.hp > 0 && e.t !== 'decoy' && dist(e, { x: bx, y: by }) < e.r + 10 && (!e.hybHit || E.t - e.hybHit > 0.35)) { e.hybHit = E.t; hitEnemy(e, 9 * hybPower(), 'melee', { sfx: false, hybFx: true, src: 'Hybrid Surge' }); } } }
  if (P.race === 'mask') p.momT = Math.max(p.momT || 0, 0.2);
  if (p.hybT <= 0) showCry('Surge fades'); }
  if (window.__bot && P.hyb && P.hyb.unlocked && p.hyb >= 100 && !(p.hybT > 0)) startSurge(); }; }
// surge visuals on the hero
{ const dp = drawPlayer; drawPlayer = function (x) { const p = E.p, H = P.hyb && P.hyb.unlocked ? HYBRIDS[P.race] : null; if (H && p.hybT > 0) { x.save(); x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(p.x, p.y - 12, 4, p.x, p.y - 12, 46); g.addColorStop(0, hexA(H.col2, 0.35)); g.addColorStop(1, hexA(H.col2, 0)); x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y - 12, 46, 0, 7); x.fill(); x.restore(); }
  dp(x); if (!H || !(p.hybT > 0)) return;
  if (P.race === 'blade') { const hx = p.x + Math.cos(p.face) * 2, hy = p.y - 37; x.fillStyle = '#f4f1e8'; x.strokeStyle = '#2a2a2a'; x.lineWidth = 1; x.beginPath(); x.ellipse(hx, hy, 9, 10, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#111'; x.beginPath(); x.ellipse(hx - 3.5, hy - 1, 2.2, 3, 0, 0, 7); x.ellipse(hx + 3.5, hy - 1, 2.2, 3, 0, 0, 7); x.fill(); x.strokeStyle = '#d0233a'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(hx - 6, hy - 8); x.lineTo(hx - 3, hy + 7); x.moveTo(hx + 6, hy - 8); x.lineTo(hx + 3, hy + 7); x.stroke(); x.strokeStyle = '#2a2a2a'; x.lineWidth = 0.8; for (let i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(hx + i * 2, hy + 5); x.lineTo(hx + i * 2, hy + 9); x.stroke(); } }
  if (P.race === 'mask') { for (let i = 0; i < 6; i++) { const a = E.t * 2 + i * 1.047; x.fillStyle = hexA(i % 2 ? '#7ff0ff' : '#fff4c4', 0.85); x.beginPath(); x.moveTo(p.x + Math.cos(a) * 30, p.y - 12 + Math.sin(a) * 30 - 5); x.lineTo(p.x + Math.cos(a) * 30 + 3, p.y - 12 + Math.sin(a) * 30); x.lineTo(p.x + Math.cos(a) * 30, p.y - 12 + Math.sin(a) * 30 + 5); x.lineTo(p.x + Math.cos(a) * 30 - 3, p.y - 12 + Math.sin(a) * 30); x.fill(); } }
  if (P.race === 'light') { x.strokeStyle = hexA('#ffb347', 0.8); x.lineWidth = 2; x.beginPath(); x.ellipse(p.x, p.y - 52, 13, 4, 0, 0, 7); x.stroke(); x.fillStyle = hexA('#7ff0ff', 0.6); for (let i = 0; i < 3; i++) { const a = E.t * 3 + i * 2.09; x.fillRect(p.x + Math.cos(a) * 22 - 4, p.y - 20 + Math.sin(a) * 10 - 2, 8, 4); } }
  if (P.race === 'relic') { for (let i = 0; i < 4; i++) { const a = (p.hybA || 0) + i * 1.5708, bx = p.x + Math.cos(a) * 52, by = p.y - 6 + Math.sin(a) * 52; x.save(); x.translate(bx, by); x.rotate(a + 1.57); x.fillStyle = '#dfe8ff'; x.shadowColor = '#79b6ff'; x.shadowBlur = 10; x.beginPath(); x.moveTo(0, -14); x.lineTo(3, 6); x.lineTo(-3, 6); x.closePath(); x.fill(); x.fillStyle = '#ffb347'; x.fillRect(-4, 6, 8, 3); x.restore(); } }
}; }
// Surge button + meter
{ const su = setupBattleUI; setupBattleUI = function () { su(); if (!E || E.cfg.room === 'hub' || !P.hyb || !P.hyb.unlocked) return; E.p.hyb = E.p.hyb || 0; const H = HYBRIDS[P.race];
  $('#bBtns').insertAdjacentHTML('beforeend', `<button class="cb cb-hyb" id="cbHyb" style="--hc:${H.col2}"><span>Surge</span><i></i></button>`); const b = $('#cbHyb'); b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); startSurge(); };
  const kd = E.kd; removeEventListener('keydown', kd); E.kd = e => { kd(e); if (e.key.toLowerCase() === 'h') startSurge(); }; addEventListener('keydown', E.kd); }; }
{ const dh = drawHUD; drawHUD = function (x) { dh(x); const b = document.getElementById('cbHyb'); if (!b || !E || !E.p) return; const p = E.p, i = b.querySelector('i'); const frac = p.hybT > 0 ? p.hybT / (p.hybMax || 1) : (p.hyb || 0) / 100; if (i) i.style.height = (p.hybT > 0 ? frac : 1 - frac) * 100 + '%'; b.classList.toggle('ready', (p.hyb || 0) >= 100 && !(p.hybT > 0)); b.classList.toggle('live', p.hybT > 0); }; }

// ----- the Hybrid Path on the Altar of Awakening -----
{ const hp = hubPower; hubPower = function (b) { hp(b); const H = HYBRIDS[P.race], h = hyb(), ready = hybReady(), lvOk = (P.lvl || 1) >= 12, awOk = awakeningPath().every(x => x.done), shOk = h.shards >= HYB_COST;
  const step = (ok, t) => `<li class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${t}</li>`;
  let html = `<h3 class="h3">Hybrid Path · ${esc(H.n)}</h3><div class="card hybcard" style="--hc:${H.col2}"><p><b>${esc(H.n)}</b> · ${esc(RACES[P.race].n)} + ${esc(RACES[H.with].n)}</p><p class="muted">${esc(H.d)}</p><p>${esc(H.surge)}</p><p class="fine">Passive once unlocked: ${esc(H.passive)}</p>`;
  if (!h.unlocked) {
    html += `<ul class="reqs">${step(lvOk, `Reach Soul Level 12 (now ${P.lvl || 1})`)}${step(awOk, 'Complete every step of your Path of Awakening')}${step(shOk, `Collect ${HYB_COST} Hybrid Shards (${Math.min(h.shards, HYB_COST)}/${HYB_COST}). They drop from elites, bosses, rivals and Rift elites from Soul Level 10; Heat gives more`)}${step(false, `Defeat ${esc(BOSSES[H.trial].n)}`)}</ul>`;
    html += ready && shOk ? btn('hybGo', `Face ${BOSSES[H.trial].n}`, 'btn-pri wide') : `<p class="fine">${ready ? 'Keep collecting shards.' : 'Keep growing.'}</p>`;
  } else {
    const r = h.rank, c = HYB_RANK_COST[r];
    html += `<p><b>Unlocked.</b> Mastery rank ${r}/5 · Surge lasts ${8 + r}s and hits ${Math.round(r * 6)}% harder. Hybrid Shards: ${h.shards}</p>${r < 5 ? `<button class="btn btn-sm btn-pri" id="hybRank" ${h.shards >= c ? '' : 'disabled'}>Mastery rank ${r + 1} · ${c} shards</button>` : '<p class="fine">Fully mastered.</p>'}<p class="fine">In battle, fill the Surge meter by dealing damage, then tap Surge.</p>`;
  }
  html += '</div>'; b.insertAdjacentHTML('beforeend', html);
  on('hybGo', () => { startTrial(H.trial, () => { h.shards -= HYB_COST; h.unlocked = true; unlockAch('hybrid'); save(); celebrate(H.n.toUpperCase(), () => showHub('power')); }); });
  on('hybRank', () => { const c = HYB_RANK_COST[h.rank]; if (h.shards < c) return; h.shards -= c; h.rank++; save(); SFX.confirm(); toast(`${H.n} mastery ${h.rank}`); openStation('power'); });
}; }
ACHIEVEMENTS.push({ id: 'hybrid', n: 'Two Souls, One Body', d: 'Unlock your race\'s hybrid', sh: 200 });
// hybrid trials sit late in the curve
{ const ba = bossAct; bossAct = function (id) { if (/^h_/.test(id)) return 3; return ba(id); }; }
