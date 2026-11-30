// ================= FIGHTING STYLES =================
// Each race has nine styles. A style rewrites how you fight: your basic attack, your special, how dashing works,
// how you survive. Race ultimates and awakenings stay, so a Berserker and a Seal Scholar are both Bladebound but play
// nothing alike. Styles unlock with Soul Level; each has its own mastery that grows as you play it.
const STYLE_LV = [1, 2, 3, 5, 7, 9, 12, 15, 18, 22];
const S_ = {}; // style registry by id
function styleDef(race, list) { list.forEach((s, i) => { s.race = race; s.idx = i; s.lv = STYLE_LV[i]; S_[s.id] = s; }); }
function curStyle() { if (!P) return null; const id = (P.style || {})[P.race]; const s = S_[id]; return s && s.race === P.race && styleUnlocked(s) ? s : null; }
function styleUnlocked(s) { return s.idx === 0 || (P.lvl || 1) >= s.lv; }
function styleMastery(s) { const m = (P.styleXp || {})[s.id] || 0; return Math.min(5, Math.floor(m / 3)); }
// small helpers styles share
const H = {
  p: () => E.p,
  aim: r => aimTarget(r),
  arc: (dmg, w, range, o = {}) => meleeArc(E.p.face, w, range, dmg, o),
  shot: (o, a) => fireShot(a == null ? E.p.face : a, o),
  cd: x => { E.p.spCd = x * (1 - E.st.cdr); },
  pay: c => { const p = E.p; if (p.res < c) { fxText(p.x, p.y - 30, 'Not enough ' + RACES[P.race].res, '#aaa'); return false; } p.res -= c; return true; },
  near: (r, f) => E.enemies.filter(e => e.hp > 0 && e.spawnT <= 0 && e.t !== 'decoy' && dist(e, E.p) < r && (!f || f(e))),
  zone: (o) => E.zones.push(Object.assign({ from: 'p', kindDmg: 'spirit' }, o)),
  step: (d) => { const p = E.p; p.x += Math.cos(p.face) * d; p.y += Math.sin(p.face) * d; collideCircle(p, p.r); },
};
// ----- allies (broodlings, turrets, constructs, mines) -----
function addAlly(o) { E.allies = E.allies || []; E.allies.push(Object.assign({ id: Math.random(), cd: 0.4, t: 0, life: 12 }, o)); return E.allies[E.allies.length - 1]; }
function alliesStep(dt) {
  if (!E.allies) return; const p = E.p;
  for (const a of E.allies) {
    a.life -= dt; a.t += dt; a.cd -= dt;
    if (a.kind === 'mine') { const e = E.enemies.find(q => q.hp > 0 && q.spawnT <= 0 && q.t !== 'decoy' && dist(q, a) < q.r + 18); if (e || a.life <= 0) { blast(a.x, a.y, 70, a.dmg, a.col, 'spirit'); a.life = 0; } continue; }
    const tgt = nearestEnemy(a.x, a.y, a.range || 300);
    if (a.kind === 'turret') { if (tgt && a.cd <= 0) { a.cd = a.rate || 0.6; const ang = Math.atan2(tgt.y - a.y, tgt.x - a.x); E.projs.push({ x: a.x, y: a.y - 14, vx: Math.cos(ang) * 600, vy: Math.sin(ang) * 600, r: 5, dmg: a.dmg, from: 'p', pierce: 0, life: 0.8, col: a.col, kind: 'orb', hit: new Set(), kindDmg: 'ranged', sx: a.x, sy: a.y }); } continue; }
    // walkers: brood, construct, petal
    const home = a.kind === 'construct' ? { x: p.x - 30, y: p.y + 10 } : p;
    const goal = tgt && dist(tgt, a) < (a.range || 300) ? tgt : home;
    const d = dist(goal, a), sp = a.spd || 180;
    if (d > (goal === tgt ? tgt.r + 10 : 40)) { const ang = Math.atan2(goal.y - a.y, goal.x - a.x); a.x += Math.cos(ang) * sp * dt; a.y += Math.sin(ang) * sp * dt; a.face = ang; }
    if (goal === tgt && d < tgt.r + 16 && a.cd <= 0) { a.cd = a.rate || 0.7; hitEnemy(tgt, a.dmg, 'spirit', { sfx: false, noGain: true, src: 'Allies', kb: a.kb || 30 }); fxBurst(tgt.x, tgt.y, a.col, 4, 90, 0.2, 2); if (a.onBite) a.onBite(tgt); }
  }
  E.allies = E.allies.filter(a => a.life > 0);
}
function drawAllies(x) {
  if (!E.allies) return;
  for (const a of E.allies) {
    const fade = Math.min(1, a.life * 2); x.globalAlpha = fade;
    if (a.kind === 'mine') { x.fillStyle = '#2a2a33'; x.beginPath(); x.arc(a.x, a.y, 7, 0, 7); x.fill(); x.fillStyle = Math.sin(a.t * 8) > 0 ? a.col : '#552'; x.beginPath(); x.arc(a.x, a.y - 2, 2.5, 0, 7); x.fill(); }
    else if (a.kind === 'turret') { x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(a.x, a.y + 4, 12, 5, 0, 0, 7); x.fill(); x.fillStyle = '#3a4258'; x.fillRect(a.x - 5, a.y - 14, 10, 16); x.fillStyle = a.col; x.shadowColor = a.col; x.shadowBlur = 10; x.beginPath(); x.arc(a.x, a.y - 18, 6, 0, 7); x.fill(); x.shadowBlur = 0; }
    else if (a.kind === 'construct') { const bob = Math.sin(a.t * 6) * 2; x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(a.x, a.y + 6, 15, 6, 0, 0, 7); x.fill(); x.fillStyle = shade(a.col, -0.3); x.fillRect(a.x - 11, a.y - 26 + bob, 22, 24); x.fillStyle = a.col; x.fillRect(a.x - 9, a.y - 24 + bob, 18, 10); x.fillStyle = '#fff'; x.fillRect(a.x - 5, a.y - 21 + bob, 3, 3); x.fillRect(a.x + 2, a.y - 21 + bob, 3, 3); x.fillStyle = shade(a.col, -0.45); x.fillRect(a.x - 16, a.y - 20 + bob, 5, 14); x.fillRect(a.x + 11, a.y - 20 + bob, 5, 14); }
    else if (a.kind === 'petal') { x.save(); x.translate(a.x, a.y - 10); x.rotate(a.t * 6); x.fillStyle = a.col; x.beginPath(); x.ellipse(0, 0, 5, 2.5, 0, 0, 7); x.fill(); x.restore(); }
    else { // broodling: little hunched beast
      const f = a.face || 0, bob = Math.abs(Math.sin(a.t * 14)) * 2; x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(a.x, a.y + 3, 8, 3, 0, 0, 7); x.fill();
      x.fillStyle = a.col2 || '#1e1b22'; x.beginPath(); x.ellipse(a.x, a.y - 5 - bob, 8, 6, 0, 0, 7); x.fill(); x.fillStyle = '#efe8d4'; x.beginPath(); x.arc(a.x + Math.cos(f) * 6, a.y - 8 - bob, 4.5, 0, 7); x.fill(); x.fillStyle = a.col; x.fillRect(a.x + Math.cos(f) * 6 - 2, a.y - 9 - bob, 1.5, 2); x.fillRect(a.x + Math.cos(f) * 6 + 1, a.y - 9 - bob, 1.5, 2);
    }
    x.globalAlpha = 1;
  }
}

// =========================== BLADEBOUND ===========================
styleDef('blade', [
  { id: 'b_sword', n: 'Swordsman', t: 'The classic path', d: 'Balanced sword combos, sigils from your skill tree and your blade spirit\'s release. Good at everything.', play: ['Three-hit sword combo', 'Special: your equipped sigil', 'Dash, strike, repeat'], tags: ['melee', 'balanced'] },
  { id: 'b_berserk', n: 'Unbound Berserker', t: 'Fights for the joy of it', d: 'Never casts. Huge wild cleaves that get stronger the more hurt you are, and every hit drinks a little blood back.', play: ['Wide two-hit cleaves, slow and brutal', 'Up to +80% damage as your HP drops', 'Special: Roar. +40% damage and attack speed for 5s, but you take more damage', 'Heals 4% of damage dealt; takes 15% more damage'], tags: ['melee', 'risk', 'lifesteal'], sp: 'Roar',
    mods: { lifesteal: 0.04, frail: 0.15 },
    dmgMul: () => 1 + Math.min(0.8, (1 - E.p.hp / E.p.maxHp) * 1.1) + (E.p.roarT > 0 ? 0.4 : 0),
    attack(p) { H.aim(110); p.combo = (p.combo + 1) % 2; const fin = p.combo === 1; H.arc((fin ? 26 : 18), fin ? 4.6 : 3.4, fin ? 86 : 74, { kb: fin ? 240 : 120, col: '#ff3b5c' }); if (fin) { E.shake = Math.min(12, E.shake + 2); } p.swingT = 0.2; p.swing = 1.5; p.atkCd = (fin ? 0.62 : 0.5) / (E.st.atkSpd * (p.roarT > 0 ? 1.4 : 1)); SFX.blade(); },
    special(p) { p.roarT = 5; H.cd(9); SFX.roar(); showCry('RAAAGH!'); fxRing(p.x, p.y, 140, '#ff3b5c', 0.5, 6); for (const e of H.near(140)) if (!e.boss) e.st.stun = 0.8; },
    hurt(d, p) { return p.roarT > 0 ? d * 1.25 : d; }, tick(dt, p) { if (p.roarT > 0) p.roarT -= dt; } },
  { id: 'b_iaido', n: 'Iaido Master', t: 'One cut. Then silence.', d: 'Slow, deliberate. Wait between strikes and your next draw becomes a devastating line cut that always crits. Counter-stance punishes anything that swings at you.', play: ['After 0.6s without attacking, your next attack is a long Draw Cut that always crits for 3.5x', 'Quick strikes in between are weak', 'Special: Sheath. For 0.8s, any hit you take is cancelled and answered with a Draw Cut'], tags: ['melee', 'crit', 'timing'], sp: 'Sheath',
    attack(p) { const ready = E.t - (p.lastAtk || -9) > 0.6; p.lastAtk = E.t; const t = H.aim(240);
      if (ready) { this.draw(p, 3.5); p.atkCd = 0.35 / E.st.atkSpd; } else { H.arc(9, 1.4, 60, { col: '#dfe8ff' }); p.swingT = 0.1; p.swing = 0.8; p.atkCd = 0.28 / E.st.atkSpd; SFX.blade(); } },
    draw(p, mul) { const len = 260; for (const e of E.enemies.slice()) { if (e.hp <= 0 || e.spawnT > 0) continue; if (lineHit({ x: p.x, y: p.y, ang: p.face, len, w: 30 }, e, e.r)) hitEnemy(e, 14 * mul, 'melee', { crit: true, kb: 160, src: 'Draw Cut' }); } fxLine(p.x, p.y, p.x + Math.cos(p.face) * len, p.y + Math.sin(p.face) * len, '#ffffff', 5, 0.25); H.step(60); p.swingT = 0.2; p.swing = 1.6; E.hitStop = 0.06; SFX.blade(); SFX.crit(); },
    special(p) { p.sheathT = 0.8; H.cd(4); fxRing(p.x, p.y, 34, '#ffffff', 0.8, 2); },
    hurt(d, p, src) { if (p.sheathT > 0) { p.sheathT = 0; p.iframe = 0.4; if (src && src.x != null) p.face = Math.atan2(src.y - p.y, src.x - p.x); this.draw(p, 4.5); fxText(p.x, p.y - 34, 'COUNTER', '#ffffff', true); return 0; } return d; },
    tick(dt, p) { if (p.sheathT > 0) p.sheathT -= dt; }, drawFx(x, p) { if (E.t - (p.lastAtk || -9) > 0.6) { x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1.5; x.beginPath(); x.arc(p.x, p.y - 8, 20, 0, 7); x.stroke(); } if (p.sheathT > 0) { x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(p.x, p.y - 8, 26, 0, 7); x.stroke(); } } },
  { id: 'b_twin', n: 'Twin Fang', t: 'A storm of small wounds', d: 'Two short blades, five-hit chains faster than the eye. Every hit bleeds, and deep bleeds burst open. Extra dash charge to dart in and out.', play: ['Five-hit chain, very fast; every hit applies bleed', 'Every 12th hit tears all bleeds open for burst damage', 'Special: Whirlwind. Spin for 1.2s cutting everything around you', '+1 dash charge'], tags: ['melee', 'bleed', 'speed'], sp: 'Whirlwind',
    mods: { dodgeCharges: 1 },
    attack(p) { H.aim(90); p.combo = (p.combo + 1) % 5; H.arc(5.5, 1.5, 54, { col: '#ff6b84', bleed: true, kb: 20 }); p.twinN = (p.twinN || 0) + 1; if (p.twinN % 12 === 0) { for (const e of H.near(220, q => q.st.bleed)) { hitEnemy(e, 6 * e.st.bleed.stk, 'melee', { src: 'Bleed burst', noStatus: true }); e.st.bleed = null; fxBurst(e.x, e.y, '#d0233a', 10); } }
      p.swingT = 0.08; p.swing = p.combo % 2 ? -1 : 1; p.atkCd = 0.13 / E.st.atkSpd; SFX.blade(); },
    special(p) { if (!H.pay(20)) return; p.spinT = 1.2; H.cd(5); },
    tick(dt, p) { if (p.spinT > 0) { p.spinT -= dt; p.spinTick = (p.spinTick || 0) - dt; if (p.spinTick <= 0) { p.spinTick = 0.12; p.face += 1.6; meleeArc(p.face, 6.3, 70, 5, { col: '#ff6b84', bleed: true }); } } } },
  { id: 'b_scholar', n: 'Seal Scholar', t: 'Words are sharper than steel', d: 'A spellcaster. Basic attacks are weak staff taps that each carve a rune. Your special spends every rune at once, and the spell changes with how many you carved.', play: ['Each hit carves a rune (max 3); runes fade after 4s', '0 runes: Spark bolt · 1: Binding chains · 2: Flame lance · 3: Grand Cannon', 'Spells scale with Spirit and cost no Focus', 'Weak in melee: keep your distance'], tags: ['caster', 'spirit', 'combo'], sp: 'Release Runes',
    attack(p) { const t = H.aim(160); if (t && dist(t, p) < 70) H.arc(6, 1.6, 62, { col: '#ffd36b' }); else H.shot({ dmg: 6, spd: 520, r: 5, kind: 'bolt', col: '#ffd36b', life: 0.45, kindDmg: 'spirit' }); p.runes = Math.min(3, (p.runes || 0) + 1); p.runeT = 4; p.swingT = 0.1; p.swing = 0.8; p.atkCd = 0.32 / E.st.atkSpd; SFX.click(); },
    special(p) { const n = p.runes || 0; p.runes = 0; const t = H.aim(500), x = t ? t.x : p.x + Math.cos(p.face) * 160, y = t ? t.y : p.y + Math.sin(p.face) * 160;
      if (n === 0) H.shot({ dmg: 18, spd: 680, r: 7, kind: 'bolt', col: '#9fd0ff', life: 0.8, kindDmg: 'spirit', elem: 'shock' });
      if (n === 1) { fxRing(x, y, 95, '#ffd36b', 0.5, 3); for (const e of E.enemies) if (e.hp > 0 && dist(e, { x, y }) < 95) { e.st.root = e.boss ? 0.8 : 2.6; hitEnemy(e, 14, 'spirit', { src: 'Binding' }); } }
      if (n === 2) { H.zone({ kind: 'line', x: p.x, y: p.y, ang: p.face, len: 460, w: 26, delay: 0.1, d0: 0.1, dmg: 46, col: '#ff5a2e', elem: 'burn' }); SFX.beam(); }
      if (n === 3) { H.zone({ kind: 'circle', x, y, r: 120, delay: 0.45, d0: 0.45, dmg: 90, col: '#ffd36b', boom: true }); showCry('Grand Cannon'); }
      H.cd(n === 3 ? 2.2 : 0.8); },
    tick(dt, p) { if (p.runeT > 0) { p.runeT -= dt; if (p.runeT <= 0) p.runes = 0; } },
    drawFx(x, p) { for (let i = 0; i < (p.runes || 0); i++) { const a = E.t * 2 + i * 2.09; x.fillStyle = '#ffd36b'; x.font = '700 11px "Chakra Petch"'; x.textAlign = 'center'; x.fillText('✦', p.x + Math.cos(a) * 22, p.y - 44 + Math.sin(a) * 6); } } },
  { id: 'b_shadow', n: 'Shadowblade', t: 'Strike from nowhere', d: 'Every dash wraps you in shadow. Your first strike from the shadow deals triple damage and gives the dash back. Fragile, deadly, always moving.', play: ['After dashing you are Veiled for 1.5s', 'A hit from the Veil deals 3x damage, always crits and refunds a dash', 'Special: Shadow Swap. Teleport behind the nearest enemy and stab', '20% less max HP'], tags: ['melee', 'dash', 'crit'], sp: 'Shadow Swap',
    mods: { maxHpPct: -0.2 },
    attack(p) { H.aim(90); const veil = p.veilT > 0; H.arc(veil ? 34 : 10, 1.6, 62, { col: veil ? '#8a6bff' : '#c9c2d8', crit: veil, kb: veil ? 200 : 50 }); if (veil) { p.veilT = 0; p.dodgeCh = Math.min(p.dodgeMax, p.dodgeCh + 1); fxBurst(p.x, p.y, '#8a6bff', 14); E.hitStop = 0.05; } p.swingT = 0.12; p.swing = 1.1; p.atkCd = 0.3 / E.st.atkSpd; SFX.blade(); },
    special(p) { const t = nearestEnemy(p.x, p.y, 320); if (!t) return; if (!H.pay(18)) return; fxBurst(p.x, p.y, '#8a6bff', 12); const a = Math.atan2(t.y - p.y, t.x - p.x); p.x = t.x + Math.cos(a) * (t.r + 18); p.y = t.y + Math.sin(a) * (t.r + 18); collideCircle(p, p.r); p.face = a + Math.PI; p.iframe = 0.3; p.veilT = 0.4; this.attack(p); H.cd(3.5); },
    dash(p) { p.veilT = 1.5; }, tick(dt, p) { if (p.veilT > 0) p.veilT -= dt; },
    drawFx(x, p) { if (p.veilT > 0) { x.fillStyle = 'rgba(70,40,140,.28)'; x.beginPath(); x.ellipse(p.x, p.y - 12, 22, 30, 0, 0, 7); x.fill(); } } },
  { id: 'b_petal', n: 'Petal Storm', t: 'Your blade becomes a thousand pieces', d: 'You never swing. Your blade scatters into razor petals that chase enemies down, and your special wraps a target in a cage of them.', play: ['Attack: launch a swarm of homing petals', 'Petals pierce and slow', 'Special: Petal Cage. Petals orbit a target and shred everything near it for 4s', 'Weak up close, strong at mid range'], tags: ['ranged', 'swarm', 'spirit'], sp: 'Petal Cage',
    attack(p) { H.aim(320); for (let i = 0; i < 4; i++) H.shot({ dmg: 4.2, spd: 330 + i * 30, r: 4, kind: 'orb', col: '#ffb0c8', life: 1.1, homing: true, pierce: 1, elem: i === 0 ? 'slow' : null, kindDmg: 'spirit' }, p.face + (i - 1.5) * 0.25); p.atkCd = 0.42 / E.st.atkSpd; SFX.shoot(); },
    special(p) { const t = H.aim(360); if (!t) return; if (!H.pay(22)) return; p.cage = { tgt: t, t: 4 }; H.cd(6); },
    tick(dt, p) { const c = p.cage; if (c) { c.t -= dt; if (c.t <= 0 || c.tgt.hp <= 0) { p.cage = null; return; } c.tick = (c.tick || 0) - dt; if (c.tick <= 0) { c.tick = 0.25; for (const e of E.enemies) if (e.hp > 0 && dist(e, c.tgt) < 70) hitEnemy(e, 5, 'spirit', { sfx: false, src: 'Petal Cage' }); } } },
    drawFx(x, p) { const c = p.cage; if (c && c.tgt.hp > 0) for (let i = 0; i < 10; i++) { const a = E.t * 5 + i * 0.628; x.fillStyle = '#ffb0c8'; x.beginPath(); x.ellipse(c.tgt.x + Math.cos(a) * 46, c.tgt.y - 10 + Math.sin(a) * 24, 4, 2, a, 0, 7); x.fill(); } } },
  { id: 'b_gate', n: 'Gatekeeper', t: 'Nothing passes', d: 'A wall of steel. Slow overhead slams that stagger, heavy armour, and a stance that drinks in damage and throws it back as a shockwave.', play: ['Heavy overhead slam: wide, slow, staggers', '+25% damage reduction, -10% move speed', 'Special: Iron Stance. For 2s take 75% less and reflect shots, then release a shockwave that grows with what you absorbed'], tags: ['melee', 'tank', 'counter'], sp: 'Iron Stance',
    mods: { armor: 0.25, moveSpd: -0.1 },
    attack(p) { H.aim(110); const fx_ = p.x + Math.cos(p.face) * 50, fy = p.y + Math.sin(p.face) * 50; fxRing(fx_, fy, 70, '#cfd6e0', 0.3, 5); for (const e of E.enemies.slice()) if (e.hp > 0 && e.spawnT <= 0 && dist(e, { x: fx_, y: fy }) < 70 + e.r) hitEnemy(e, 32, 'melee', { elem: 'stagger', kb: 180, ang: p.face }); E.shake = Math.min(12, E.shake + 3); p.swingT = 0.22; p.swing = 1.8; p.atkCd = 0.85 / E.st.atkSpd; SFX.boom(); },
    special(p) { p.stanceT = 2; p.absorbed = 0; H.cd(7); },
    hurt(d, p) { if (p.stanceT > 0) { p.absorbed += d; return d * 0.25; } return d; },
    tick(dt, p) { if (p.stanceT > 0) { p.stanceT -= dt; for (const q of E.projs) if (q.from === 'e' && dist(q, p) < 60) { q.from = 'p'; q.vx *= -1; q.vy *= -1; q.hit = new Set(); q.kindDmg = 'spirit'; q.pierce = 1; } if (p.stanceT <= 0) { const r = 120 + Math.min(120, p.absorbed * 2); blast(p.x, p.y, r, 25 + p.absorbed * 2.2, '#cfd6e0'); E.shake = 10; } } },
    drawFx(x, p) { if (p.stanceT > 0) { x.strokeStyle = 'rgba(207,214,224,.8)'; x.lineWidth = 4; x.beginPath(); x.arc(p.x, p.y - 8, 30 + Math.sin(E.t * 20) * 2, 0, 7); x.stroke(); } } },
  { id: 'b_duel', n: 'Lightning Duelist', t: 'Thrust, thrust, thunder', d: 'A fencer. Lunging thrusts carry you forward through the fight, every third one calls lightning, and your special is a blinding lunge straight through a line of enemies.', play: ['Lunging thrusts that move you forward', 'Every 3rd thrust chains lightning to 3 enemies', 'Special: Flash Lunge. Dash 240px through enemies, cutting all of them'], tags: ['melee', 'shock', 'mobility'], sp: 'Flash Lunge', mods: { armor: 0.08 },
    attack(p) { const t = H.aim(130); H.step(22); let hit = 0; for (const e of E.enemies.slice()) if (e.hp > 0 && e.spawnT <= 0 && lineHit({ x: p.x, y: p.y, ang: p.face, len: 92, w: 20 }, e, e.r)) { hitEnemy(e, 13, 'melee', { kb: 60 }); hit++; } fxLine(p.x, p.y, p.x + Math.cos(p.face) * 92, p.y + Math.sin(p.face) * 92, '#e8f0ff', 3, 0.12);
      p.thr = (p.thr || 0) + 1; if (p.thr % 3 === 0 && t) { let from = t; const seen = new Set([t]); hitEnemy(t, 12, 'spirit', { elem: 'shock', src: 'Lightning' }); for (let i = 0; i < 3; i++) { const n = nearestEnemy(from.x, from.y, 170, q => !seen.has(q)); if (!n) break; seen.add(n); fxLine(from.x, from.y, n.x, n.y, '#fff36b', 2, 0.18); hitEnemy(n, 10, 'spirit', { elem: 'shock', sfx: false, src: 'Lightning' }); from = n; } }
      p.swingT = 0.1; p.swing = 1; p.atkCd = 0.3 / E.st.atkSpd; SFX.blade(); },
    special(p) { if (!H.pay(20)) return; H.aim(260); const sx = p.x, sy = p.y; p.iframe = 0.35; H.step(240); for (const e of E.enemies.slice()) if (e.hp > 0 && lineHit({ x: sx, y: sy, ang: p.face, len: dist(p, { x: sx, y: sy }), w: 40 }, e, e.r)) hitEnemy(e, 34, 'melee', { elem: 'shock', kb: 120, src: 'Flash Lunge' }); fxLine(sx, sy, p.x, p.y, '#fff36b', 6, 0.3); H.cd(3); SFX.dodge(); } },
]);

// =========================== MASKBORN ===========================
styleDef('mask', [
  { id: 'm_pred', n: 'Predator', t: 'The hunt, pure and simple', d: 'Claws, bites, pounces and devouring. Evolve by eating what you kill.', play: ['Claw combo with a healing bite', 'Special: pounce, bone shot or maw beam', 'Devour bodies to heal and evolve'], tags: ['melee', 'balanced'] },
  { id: 'm_glutton', n: 'Glutton', t: 'Every meal makes you bigger', d: 'Devouring makes you permanently stronger for the rest of the expedition and visibly larger. Slow and heavy, devours from far away.', play: ['Each devour: +1.5% damage and +2 max HP for the whole run (max 40 stacks)', 'Devour reaches 3x farther and heals 50% more', 'You grow with every stack; 8% slower'], tags: ['melee', 'scaling', 'sustain'], mods: { devourHeal: 0.5, moveSpd: -0.08 },
    dmgMul: () => 1 + Math.min(40, (R && R.gluttony) || 0) * 0.015,
    init(p) { const g = (R && R.gluttony) || 0; p.maxHp += g * 2; p.hp += g * 2; p.r *= 1 + Math.min(40, g) * 0.006; },
    onDevour(p) { if (!R) return; R.gluttony = Math.min(40, (R.gluttony || 0) + 1); p.maxHp += 2; p.hp += 2; p.r *= 1.006; fxText(p.x, p.y - 40, 'Gluttony ' + R.gluttony, '#ff9b5a'); }, devourRange: 170 },
  { id: 'm_venom', n: 'Venomfang', t: 'Death by a thousand drops', d: 'Spits acid instead of clawing. Acid burns and slows; anything that dies soaked in it bursts into a pool that keeps burning.', play: ['Attack: spit acid globs at range', 'Acid burns and slows', 'Enemies that die burning leave an acid pool', 'Special: Acid Wave. A cone of acid'], tags: ['ranged', 'burn', 'area'], sp: 'Acid Wave',
    attack(p) { H.aim(300); H.shot({ dmg: 9.5, spd: 430, r: 7, kind: 'orb', col: '#7fd65f', life: 0.75, elem: 'burn', kindDmg: 'ranged' }); p.atkCd = 0.34 / E.st.atkSpd; SFX.claw(); },
    special(p) { if (!H.pay(25)) return; H.aim(260); for (let i = -3; i <= 3; i++) H.shot({ dmg: 7, spd: 380, r: 8, kind: 'orb', col: '#7fd65f', life: 0.6, elem: 'burn', pierce: 2, kindDmg: 'spirit' }, p.face + i * 0.13); H.cd(3.5); },
    kill(e) { if (e.st && e.st.burn) H.zone({ kind: 'field', x: e.x, y: e.y, r: 44, t: 3, dps: 8, col: '#7fd65f' }); } },
  { id: 'm_hive', n: 'Hive Mother', t: 'Never hunt alone', d: 'Your kills hatch broodlings that fight for you. Your own claws are weak; your swarm is not.', play: ['Each kill hatches a broodling (max 6) that hunts for 12s', 'Broodling bites heal you a little', 'Special: Brood. Hatch 3 broodlings now', 'Weak claws'], tags: ['summon', 'swarm', 'sustain'], sp: 'Brood',
    attack(p) { H.aim(80); H.arc(6, 1.8, 50, { col: '#f4f1e8' }); p.swingT = 0.1; p.swing = 1; p.atkCd = 0.32 / E.st.atkSpd; SFX.claw(); },
    brood(x, y) { if ((E.allies || []).filter(a => a.kind === 'brood').length >= 6) return; addAlly({ kind: 'brood', x, y, dmg: 8.5 * E.st.spirit, rate: 0.5, spd: 220, col: P.mask.markCol, col2: P.mask.bodyCol, life: 16, onBite: () => heal(0.6) }); },
    special(p) { if (!H.pay(16)) return; for (let i = 0; i < 3; i++) this.brood(p.x + rand(-20, 20), p.y + rand(-20, 20)); H.cd(5); },
    kill(e) { if (!e.boss) this.brood(e.x, e.y); } },
  { id: 'm_jugg', n: 'Juggernaut', t: 'Unstoppable', d: 'You don\'t dodge. You ram. Your dash becomes a charge that smashes and knocks back everything in the way, with a huge health pool to soak what you can\'t dodge.', play: ['Dash becomes Ram: longer, hits and knocks back everything', 'Only 1 Ram charge, but +50% max HP', 'Wide slow slams', 'Special: Earthquake. Stun everything near you'], tags: ['melee', 'tank', 'dash'], sp: 'Earthquake', mods: { maxHpPct: 0.5, dodgeCharges: -1 },
    attack(p) { H.aim(100); H.arc(28, 2.8, 70, { kb: 200, col: '#d8d2c0' }); p.swingT = 0.2; p.swing = 1.6; p.atkCd = 0.6 / E.st.atkSpd; SFX.punch(); },
    special(p) { if (!H.pay(30)) return; blast(p.x, p.y, 150, 22, '#b89a6a'); for (const e of H.near(150)) e.st.stun = e.boss ? 0.6 : 1.8; E.shake = 12; H.cd(6); },
    dash(p) { p.ramT = 0.35; p.dodgeT = 0.35; p.ramHit = new Set(); }, tick(dt, p) { if (p.ramT > 0) { p.ramT -= dt; for (const e of H.near(p.r + 30)) if (!p.ramHit.has(e)) { p.ramHit.add(e); hitEnemy(e, 22, 'melee', { kb: 340, ang: Math.atan2(e.y - p.y, e.x - p.x), elem: 'stagger', src: 'Ram' }); } } } },
  { id: 'm_mimic', n: 'Mimic', t: 'You are what you eat', d: 'Devouring an enemy steals its attack. Eat a shooter and your special spits; eat a brute and it slams; eat a charger and it charges. Adapt to every room.', play: ['Your special copies the last enemy type you devoured', 'Shooter: spread spit · Charger: charge · Brute: slam · Caster: homing orbs · Runner: triple dash · Swarm: spawn allies · Grunt: claw flurry', 'Balanced claws'], tags: ['adapt', 'utility'], sp: 'Mimic',
    onDevour(p, c) { p.mimic = c.t || 'grunt'; fxText(p.x, p.y - 40, 'Mimic: ' + (p.mimic), '#c9cfe8', true); },
    special(p) { const k = p.mimic || 'grunt'; H.aim(380);
      if (k === 'shooter') for (let i = -2; i <= 2; i++) H.shot({ dmg: 9, spd: 420, r: 6, kind: 'orb', col: '#ff5470', life: 0.8, kindDmg: 'spirit' }, p.face + i * 0.16);
      else if (k === 'charger') { p.dodgeDir = { x: Math.cos(p.face), y: Math.sin(p.face) }; p.dodgeT = 0.3; p.iframe = 0.3; p.ramT = 0.3; p.ramHit = new Set(); }
      else if (k === 'brute') { blast(p.x + Math.cos(p.face) * 50, p.y + Math.sin(p.face) * 50, 90, 32, '#b89a6a'); E.shake = 8; }
      else if (k === 'caster') for (let i = 0; i < 4; i++) H.shot({ dmg: 9, spd: 300, r: 6, kind: 'orb', col: '#b07bff', life: 1.6, homing: true, kindDmg: 'spirit' }, p.face + i * 1.57);
      else if (k === 'runner') { for (let i = 0; i < 3; i++) setTimeout(() => { if (!E) return; const t = nearestEnemy(p.x, p.y, 200); if (t) { p.face = Math.atan2(t.y - p.y, t.x - p.x); H.step(Math.min(80, dist(t, p) - t.r)); H.arc(10, 2, 60, { col: '#ff9b5a' }); } }, i * 150); }
      else if (k === 'swarm') { for (let i = 0; i < 4; i++) addAlly({ kind: 'brood', x: p.x, y: p.y, dmg: 4 * E.st.spirit, rate: 0.5, spd: 240, col: '#ff5470', life: 8 }); }
      else { for (let i = 0; i < 4; i++) setTimeout(() => E && H.arc(8, 2.2, 60, { col: '#f4f1e8' }), i * 80); }
      H.cd(2.5); },
    tick(dt, p) { if (p.ramT > 0) { p.ramT -= dt; for (const e of H.near(p.r + 26)) if (!p.ramHit.has(e)) { p.ramHit.add(e); hitEnemy(e, 20, 'melee', { kb: 300, src: 'Mimic charge' }); } } } },
  { id: 'm_frenzy', n: 'Frenzy Wolf', t: 'Faster, faster, faster', d: 'Every hit feeds a frenzy that makes you faster and faster. Keep hitting or it drains away. At full frenzy your claws lunge and heal.', play: ['Each hit: +1 Frenzy (max 10); each stack +9% attack speed, +3% move speed', 'Frenzy drains fast if you stop hitting', 'At 10 Frenzy, attacks lunge forward and heal', 'Special: Howl. Full Frenzy for 4s and terrify nearby enemies'], tags: ['melee', 'speed', 'momentum'], sp: 'Howl',
    attack(p) { H.aim(110); const max = (p.frz || 0) >= 10; if (max) H.step(18); const hits = H.arc(8, 2, 54, { col: max ? '#ff3b5c' : '#f4f1e8' }); if (hits) { p.frz = Math.min(10, (p.frz || 0) + 1); p.frzT = 1.2; if (max) heal(1.2); } p.swingT = 0.08; p.swing = 1; p.atkCd = 0.3 / (E.st.atkSpd * (1 + (p.frz || 0) * 0.09)); SFX.claw(); },
    special(p) { if (!H.pay(25)) return; p.frz = 10; p.frzT = 4; for (const e of H.near(150)) if (!e.boss) e.st.stun = 1.2; SFX.roar(); H.cd(9); },
    tick(dt, p) { if (p.frzT > 0) p.frzT -= dt; else if (p.frz > 0) { p.frzDecay = (p.frzDecay || 0) + dt; if (p.frzDecay > 0.25) { p.frzDecay = 0; p.frz--; } } p.momT = p.frz > 0 ? Math.max(p.momT || 0, 0.05) : p.momT; },
    drawFx(x, p) { if (p.frz) { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(p.x - 16, p.y + 10, 32, 3); x.fillStyle = '#ff3b5c'; x.fillRect(p.x - 16, p.y + 10, 3.2 * p.frz, 3); } } },
  { id: 'm_void', n: 'Void Maw', t: 'Swallow the light', d: 'A living beam. Your attack is a short searing beam, and your special opens your maw into a huge beam that drags enemies into it.', play: ['Attack: short searing beam bursts', 'Special: Devouring Beam. A huge beam that pulls enemies toward you', 'No claws at all'], tags: ['ranged', 'beam', 'spirit'], sp: 'Devouring Beam',
    attack(p) { H.aim(260); for (const e of E.enemies.slice()) if (e.hp > 0 && e.spawnT <= 0 && lineHit({ x: p.x, y: p.y, ang: p.face, len: 240, w: 16 }, e, e.r)) hitEnemy(e, 10, 'spirit', { sfx: false }); fxLine(p.x, p.y - 8, p.x + Math.cos(p.face) * 240, p.y - 8 + Math.sin(p.face) * 240, P.mask.beamCol, 6, 0.12); p.atkCd = 0.24 / E.st.atkSpd; SFX.beam && 0; },
    special(p) { if (!H.pay(28)) return; H.aim(500); for (const e of E.enemies.slice()) if (e.hp > 0 && lineHit({ x: p.x, y: p.y, ang: p.face, len: 500, w: 60 }, e, e.r)) { hitEnemy(e, 48, 'spirit', { src: 'Devouring Beam' }); if (!e.boss) { const a = Math.atan2(p.y - e.y, p.x - e.x); e.kb.x += Math.cos(a) * 420; e.kb.y += Math.sin(a) * 420; } } fxLine(p.x, p.y - 8, p.x + Math.cos(p.face) * 500, p.y - 8 + Math.sin(p.face) * 500, P.mask.beamCol, 26, 0.35); E.shake = 8; SFX.beam(); H.cd(3.5); } },
  { id: 'm_thorn', n: 'Thornback', t: 'Touch me and bleed', d: 'Covered in quills. Attackers get hurt badly, your attacks fire quills in a fan, and your dashes leave a trail of spikes.', play: ['Attack: fan of 5 quills', 'Attackers take heavy damage back (thorns 25)', 'Dashing leaves a spike trail', 'Special: Bristle. A burst of 18 quills all around you'], tags: ['ranged', 'thorns', 'area'], sp: 'Bristle', mods: { thorns: 25, armor: 0.08 },
    attack(p) { H.aim(240); for (let i = -2; i <= 2; i++) H.shot({ dmg: 4.4, spd: 520, r: 4, kind: 'needle', col: '#f4f1e8', life: 0.45, kindDmg: 'melee', elem: i === 0 ? 'bleed' : null }, p.face + i * 0.18); p.atkCd = 0.36 / E.st.atkSpd; SFX.claw(); },
    special(p) { if (!H.pay(22)) return; for (let i = 0; i < 18; i++) H.shot({ dmg: 6, spd: 480, r: 4, kind: 'needle', col: '#f4f1e8', life: 0.6, kindDmg: 'melee', pierce: 1 }, i * 0.349); H.cd(4); },
    dash(p) { for (let i = 0; i < 4; i++) setTimeout(() => E && H.zone({ kind: 'field', x: E.p.x, y: E.p.y, r: 22, t: 2.5, dps: 14, col: '#f4f1e8' }), i * 50); } },
]);

// =========================== LIGHTWRIGHT ===========================
styleDef('light', [
  { id: 'l_archer', n: 'Archer', t: 'Precision first', d: 'Your chosen spirit weapon, Motes and Marks. The classic Lightwright.', play: ['Your weapon fires as chosen at creation', 'Special: Lumen Lance, Seal or Siphon', 'Collect Motes'], tags: ['ranged', 'balanced'] },
  { id: 'l_sniper', n: 'Sniper', t: 'One shot', d: 'Slow, enormous piercing bolts that hit harder the farther they travel. Stand still to focus and your next shot always crits.', play: ['Huge piercing bolt every 1.1s (4x damage)', 'Up to +60% damage with distance', 'Standing still for 0.8s: next shot crits', 'Special: Overwatch. Your next 4 shots fire instantly and home'], tags: ['ranged', 'crit', 'positioning'], sp: 'Overwatch',
    attack(p) { const t = H.aim(900); const focus = p.still > 0.8 || p.ow > 0; H.shot({ dmg: 34, spd: 1100, r: 6, kind: 'lance', col: '#ffffff', life: 1, pierce: 6, kindDmg: 'ranged', homing: p.ow > 0, onHit: (e, q) => { const d = Math.hypot(q.x - q.sx, q.y - q.sy); if (d > 200) hitEnemy(e, 30 * Math.min(0.6, d / 900), 'ranged', { sfx: false, src: 'Range bonus' }); }, crit: focus });
      if (focus) { fxRing(p.x, p.y, 26, '#fff', 0.3, 2); } if (p.ow > 0) p.ow--; p.atkCd = p.ow > 0 ? 0.18 : 1.1 / E.st.atkSpd; SFX.shoot('cannon'); },
    special(p) { if (!H.pay(30)) return; p.ow = 4; p.atkCd = 0; H.cd(7); fxText(p.x, p.y - 36, 'OVERWATCH', '#fff', true); } },
  { id: 'l_gun', n: 'Gunslinger', t: 'Fast hands, empty mags', d: 'Twin pistols, a 14-round magazine and a reload. Dashing reloads instantly and sprays a ring of shots. Fan the hammer to empty everything in a heartbeat.', play: ['Very fast twin shots; 14 rounds then a 1s reload', 'Dashing reloads instantly and fires 8 shots around you', 'Special: Fan the Hammer. Empty the magazine in a cone'], tags: ['ranged', 'speed', 'dash'], sp: 'Fan the Hammer',
    init(p) { p.mag = 14; },
    attack(p) { if (p.reload > 0) return; H.aim(420); const side = (p.mag % 2 ? 1 : -1) * 0.06; H.shot({ dmg: 6.4, spd: 760, r: 4, kind: 'orb', col: P.light.col, life: 0.55, kindDmg: 'ranged' }, p.face + side); p.mag--; if (p.mag <= 0) { p.reload = 0.8; fxText(p.x, p.y - 32, 'RELOAD', '#aaa'); } p.atkCd = 0.11 / E.st.atkSpd; SFX.shoot('gun'); },
    special(p) { if (p.mag <= 0) return; H.aim(320); const n = p.mag; for (let i = 0; i < n; i++) setTimeout(() => E && H.shot({ dmg: 5, spd: 700, r: 4, kind: 'orb', col: '#ffd36b', life: 0.5, kindDmg: 'ranged' }, E.p.face + rand(-0.35, 0.35)), i * 25); p.mag = 0; p.reload = 0.8; H.cd(2); },
    dash(p) { p.mag = 14; p.reload = 0; for (let i = 0; i < 8; i++) H.shot({ dmg: 5, spd: 600, r: 4, kind: 'orb', col: P.light.col, life: 0.45, kindDmg: 'ranged' }, i * 0.785); },
    tick(dt, p) { if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) p.mag = 14; } },
    drawFx(x, p) { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(p.x - 15, p.y + 10, 30, 3); x.fillStyle = p.reload > 0 ? '#888' : '#ffd36b'; x.fillRect(p.x - 15, p.y + 10, 30 * (p.reload > 0 ? 1 - p.reload : (p.mag || 0) / 14), 3); } },
  { id: 'l_lancer', n: 'Light Lancer', t: 'A blade made of dawn', d: 'Fights up close with a sword of light. Each swing throws a short wave, and the special spins a full circle of beams.', play: ['Light-blade combo; each swing throws a short wave', 'Special: Arc Lance. A spinning slash that fires 8 beams', 'Melee Lightwright'], tags: ['melee', 'hybrid'], sp: 'Arc Lance',
    attack(p) { H.aim(160); p.combo = (p.combo + 1) % 3; H.arc(10, 2.2, 64, { col: P.light.col, kindDmg: 'ranged' }); H.shot({ dmg: 5, spd: 520, r: 8, kind: 'crescent', col: P.light.col, life: 0.32, pierce: 3, kindDmg: 'ranged' }); p.swingT = 0.12; p.swing = p.combo === 1 ? -1 : 1; p.atkCd = 0.3 / E.st.atkSpd; SFX.blade(); },
    special(p) { if (!H.pay(25)) return; meleeArc(p.face, 6.3, 80, 18, { col: P.light.col }); for (let i = 0; i < 8; i++) H.shot({ dmg: 10, spd: 600, r: 6, kind: 'lance', col: '#fff', life: 0.5, pierce: 4, kindDmg: 'spirit' }, i * 0.785); H.cd(3.5); } },
  { id: 'l_eng', n: 'Engineer', t: 'Let the machines do it', d: 'You build light turrets that shoot for you. Your own pistol is weak, so it\'s all about where you place your guns.', play: ['Special: build a turret (max 3, lasts 14s)', 'Turrets fire on their own', 'Attack: light pistol', 'Dashing near a turret overcharges it (fires twice as fast)'], tags: ['summon', 'positioning'], sp: 'Build Turret',
    attack(p) { H.aim(380); H.shot({ dmg: 5, spd: 620, r: 4, kind: 'orb', col: P.light.col, life: 0.6, kindDmg: 'ranged' }); p.atkCd = 0.3 / E.st.atkSpd; SFX.shoot('gun'); },
    special(p) { if (!H.pay(30)) return; const tur = (E.allies || []).filter(a => a.kind === 'turret'); if (tur.length >= 3) tur[0].life = 0; addAlly({ kind: 'turret', x: p.x + Math.cos(p.face) * 30, y: p.y + Math.sin(p.face) * 30, dmg: 3.6 * E.st.ranged, rate: 0.6, range: 420, col: P.light.col, life: 14 }); H.cd(4); },
    dash(p) { for (const a of E.allies || []) if (a.kind === 'turret' && dist(a, p) < 90) { a.rate = 0.35; fxRing(a.x, a.y, 30, '#fff', 0.3, 2); } } },
  { id: 'l_monk', n: 'Prism Monk', t: 'Fists of refracted light', d: 'Unarmed. Fast punches knock enemy shots right back at them. Perfect dodges heal you, and your palm strike turns every bullet nearby against its owner.', play: ['Fast punches; punching an enemy shot reflects it', 'Perfect dodges heal 6% max HP', 'Special: Prism Palm. A push wave that reflects every shot within 170px and knocks enemies back', '+10% damage reduction'], tags: ['melee', 'counter', 'dash'], sp: 'Prism Palm', mods: { armor: 0.1 },
    attack(p) { H.aim(80); H.arc(8.5, 1.8, 56, { col: P.light.col, kindDmg: 'melee', kb: 80 }); for (const q of E.projs) if (q.from === 'e' && dist(q, p) < 70) { const a = Math.atan2(q.y - p.y, q.x - p.x); const sp = Math.hypot(q.vx, q.vy) * 1.3; q.vx = Math.cos(a) * sp; q.vy = Math.sin(a) * sp; q.from = 'p'; q.hit = new Set(); q.dmg = (q.dmg || 8) * 1.5; q.kindDmg = 'spirit'; q.col = P.light.col; } p.swingT = 0.07; p.swing = p.combo++ % 2 ? -1 : 1; p.atkCd = 0.17 / E.st.atkSpd; SFX.punch(); },
    special(p) { if (!H.pay(22)) return; fxRing(p.x, p.y, 170, P.light.col, 0.4, 6); for (const q of E.projs) if (q.from === 'e' && dist(q, p) < 170) { q.vx *= -1.4; q.vy *= -1.4; q.from = 'p'; q.hit = new Set(); q.dmg = (q.dmg || 8) * 2; q.kindDmg = 'spirit'; q.col = P.light.col; } for (const e of H.near(170)) hitEnemy(e, 14, 'spirit', { kb: 300, ang: Math.atan2(e.y - p.y, e.x - p.x) }); H.cd(4); },
    pdodge(p) { heal(p.maxHp * 0.06); } },
  { id: 'l_rain', n: 'Rain Caller', t: 'Let it fall', d: 'An artillerist. Your shots arc into the sky and crash down where enemies stand, in an area. The special calls down a storm of strikes.', play: ['Shots land where the target is after 0.45s and hit an area', 'Great against groups; can be dodged by fast enemies', 'Special: Starfall. 10 strikes around enemies'], tags: ['ranged', 'area'], sp: 'Starfall',
    attack(p) { const t = H.aim(460); const x = t ? t.x : p.x + Math.cos(p.face) * 220, y = t ? t.y : p.y + Math.sin(p.face) * 220; H.zone({ kind: 'circle', x, y, r: 46, delay: 0.45, d0: 0.45, dmg: 19, col: P.light.col, kindDmg: 'ranged' }); p.atkCd = 0.5 / E.st.atkSpd; SFX.shoot(); },
    special(p) { if (!H.pay(30)) return; const ts = H.near(520); for (let i = 0; i < 10; i++) { const t = ts.length ? pick(ts) : p; H.zone({ kind: 'circle', x: t.x + rand(-40, 40), y: t.y + rand(-40, 40), r: 52, delay: 0.4 + i * 0.1, d0: 0.4 + i * 0.1, dmg: 22, col: '#ffffff', meteor: true }); } H.cd(6); } },
  { id: 'l_spell', n: 'Spellbow', t: 'Fire, frost, lightning, repeat', d: 'Every shot carries a different element in turn: burn, chill, shock. Mix them on the same enemy to trigger elemental reactions.', play: ['Shots cycle burn → chill → shock', 'Elements react when mixed (steam, overload, superconduct)', 'Special: Prism Volley. One shot of each element at once'], tags: ['ranged', 'elemental', 'combo'], sp: 'Prism Volley',
    attack(p) { H.aim(440); const els = ['burn', 'chill', 'shock'], cols = ['#ff7a2e', '#9fe8ff', '#fff36b'], k = (p.spc = ((p.spc || 0) + 1) % 3); H.shot({ dmg: 8.5, spd: 600, r: 6, kind: 'orb', col: cols[k], life: 0.75, kindDmg: 'ranged', elem: els[k] }); p.atkCd = 0.32 / E.st.atkSpd; SFX.shoot(); },
    special(p) { if (!H.pay(25)) return; H.aim(440); ['burn', 'chill', 'shock'].forEach((el, i) => H.shot({ dmg: 12, spd: 620, r: 7, kind: 'orb', col: ['#ff7a2e', '#9fe8ff', '#fff36b'][i], life: 0.8, pierce: 2, kindDmg: 'spirit', elem: el }, p.face + (i - 1) * 0.12)); H.cd(2.5); } },
  { id: 'l_warden', n: 'Halo Warden', t: 'Shield of the last light', d: 'A guardian. Three halo shields circle you and destroy enemy shots that touch them. Your special heals and restores every shield.', play: ['3 orbiting halo shields block enemy shots (each regrows after 4s)', 'Medium-range radiant bolts', 'Special: Sanctuary. Heal 15% and restore all shields'], tags: ['ranged', 'tank', 'sustain'], sp: 'Sanctuary',
    init(p) { p.halos = [0, 0, 0]; },
    attack(p) { H.aim(380); H.shot({ dmg: 9, spd: 560, r: 6, kind: 'orb', col: '#fff4c4', life: 0.7, pierce: 1, kindDmg: 'ranged' }); p.atkCd = 0.36 / E.st.atkSpd; SFX.shoot(); },
    special(p) { if (!H.pay(30)) return; heal(p.maxHp * 0.15); p.halos = [0, 0, 0]; fxRing(p.x, p.y, 80, '#fff4c4', 0.5, 4); H.cd(9); },
    tick(dt, p) { if (!p.halos) p.halos = [0, 0, 0]; p.halos = p.halos.map(t => Math.max(0, t - dt)); p.halos.forEach((t, i) => { if (t > 0) return; const a = E.t * 2.5 + i * 2.09, hx = p.x + Math.cos(a) * 34, hy = p.y - 10 + Math.sin(a) * 34; for (const q of E.projs) if (q.from === 'e' && q.life > 0 && Math.hypot(q.x - hx, q.y - hy) < 14) { q.life = 0; p.halos[i] = 4; fxBurst(hx, hy, '#fff4c4', 6); break; } }); },
    drawFx(x, p) { (p.halos || []).forEach((t, i) => { if (t > 0) return; const a = E.t * 2.5 + i * 2.09; x.strokeStyle = '#fff4c4'; x.lineWidth = 2.5; x.beginPath(); x.arc(p.x + Math.cos(a) * 34, p.y - 10 + Math.sin(a) * 34, 7, 0, 7); x.stroke(); }); } },
  { id: 'l_star', n: 'Starseer', t: 'Read the sky, rewrite the fight', d: 'Plants floating stars that link to each other with burning beams. Enemies caught between your stars take constant damage.', play: ['Attack: fire a slow star that stops and hangs in the air (max 4 stars)', 'Stars connect with beams that damage anything crossing them', 'Special: Supernova. Detonate every star'], tags: ['area', 'positioning', 'spirit'], sp: 'Supernova',
    attack(p) { H.aim(300); p.stars = (p.stars || []).filter(s => s.life > 0); if (p.stars.length >= 4) p.stars.shift(); const d = 140; p.stars.push({ x: clamp(p.x + Math.cos(p.face) * d, 40, WW - 40), y: clamp(p.y + Math.sin(p.face) * d, 40, WH - 40), life: 10 }); p.atkCd = 0.5 / E.st.atkSpd; SFX.shoot(); },
    special(p) { for (const s of p.stars || []) blast(s.x, s.y, 90, 34, '#bfe8ff'); p.stars = []; H.cd(3); },
    tick(dt, p) { const S = (p.stars || []).filter(s => (s.life -= dt) > 0); p.stars = S; p.starTick = (p.starTick || 0) - dt; if (p.starTick > 0) return; p.starTick = 0.2; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const a = S[i], b = S[j], ang = Math.atan2(b.y - a.y, b.x - a.x), len = dist(a, b); if (len > 340) continue; for (const e of E.enemies) if (e.hp > 0 && e.spawnT <= 0 && lineHit({ x: a.x, y: a.y, ang, len, w: 14 }, e, e.r)) hitEnemy(e, 6, 'spirit', { sfx: false, src: 'Star beams' }); } },
    drawFx(x, p) { const S = p.stars || []; x.strokeStyle = 'rgba(191,232,255,.6)'; x.lineWidth = 2; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) if (dist(S[i], S[j]) <= 340) { x.beginPath(); x.moveTo(S[i].x, S[i].y - 10); x.lineTo(S[j].x, S[j].y - 10); x.stroke(); } for (const s of S) { x.fillStyle = '#bfe8ff'; x.shadowColor = '#bfe8ff'; x.shadowBlur = 12; x.beginPath(); for (let k = 0; k < 10; k++) { const a = k * 0.628 + E.t, r = k % 2 ? 3 : 7; x.lineTo(s.x + Math.cos(a) * r, s.y - 10 + Math.sin(a) * r); } x.fill(); x.shadowBlur = 0; } } },
]);

// =========================== RELICKIN ===========================
styleDef('relic', [
  { id: 'r_thrower', n: 'Thrower', t: 'Everything is a weapon', d: 'Your relic\'s own attack plus hurling objects. The classic Relickin.', play: ['Relic attack based on your object', 'Special: Hurl, Forge or Shell', 'Lift and throw objects'], tags: ['balanced'] },
  { id: 'r_puppet', n: 'Puppeteer', t: 'My doll fights for me', d: 'Your relic animates a construct that fights at your side for the whole battle. Command it to slam, and keep it alive.', play: ['A construct fights with you all battle (respawns after 6s if destroyed)', 'Special: Command. The construct leaps to your target and slams', 'Your own strikes are light'], tags: ['summon', 'utility'], sp: 'Command',
    init(p) { p.puppet = null; }, mk(p) { p.puppet = addAlly({ kind: 'construct', x: p.x - 30, y: p.y, dmg: 16 * E.st.spirit, rate: 0.5, spd: 200, range: 260, col: P.relic.col, life: 9999 }); },
    attack(p) { H.aim(90); H.arc(6, 1.6, 52, { col: P.relic.col }); p.swingT = 0.1; p.swing = 1; p.atkCd = 0.3 / E.st.atkSpd; SFX.punch(); },
    special(p) { const t = H.aim(400); if (!p.puppet || p.puppet.life <= 0 || !t) return; if (!H.pay(18)) return; p.puppet.x = t.x; p.puppet.y = t.y; blast(t.x, t.y, 80, 30, P.relic.col); H.cd(2.5); },
    tick(dt, p) { if (!p.puppet || p.puppet.life <= 0) { p.pupT = (p.pupT || 0) + dt; if (p.pupT > (p.puppet ? 6 : 0)) { p.pupT = 0; this.mk(p); } } } },
  { id: 'r_hoard', n: 'Hoarder', t: 'Mine. All mine.', d: 'Up to five objects orbit you as a shield. Each one blocks a shot. Your attack launches one at the enemy, and they keep coming back.', play: ['Up to 5 orbiting objects; each blocks one enemy shot', 'Attack: launch an orbiting object (strong); a new one forms every 1.2s', 'Special: Avalanche. Launch all of them at once'], tags: ['ranged', 'tank'], sp: 'Avalanche',
    init(p) { p.hoard = 5; p.hoardT = 0; },
    attack(p) { if (!p.hoard) return; H.aim(420); p.hoard--; H.shot({ dmg: 22, spd: 560, r: 9, kind: 'prop', pk: pick(['crate', 'barrel', 'stone']), col: '#8a7a5a', life: 0.8, pierce: 1, kindDmg: 'ranged' }); p.atkCd = 0.34 / E.st.atkSpd; SFX.shoot(); },
    special(p) { if (!p.hoard) return; H.aim(420); for (let i = 0; i < p.hoard; i++) H.shot({ dmg: 15, spd: 560, r: 9, kind: 'prop', pk: 'stone', col: '#8a7a5a', life: 0.8, pierce: 2, kindDmg: 'spirit' }, p.face + (i - (p.hoard - 1) / 2) * 0.16); p.hoard = 0; H.cd(5); },
    tick(dt, p) { p.hoardT += dt; if (p.hoardT > 0.9 && p.hoard < 5) { p.hoardT = 0; p.hoard++; } for (let i = 0; i < p.hoard; i++) { const a = E.t * 2 + i * 1.2566, hx = p.x + Math.cos(a) * 30, hy = p.y - 8 + Math.sin(a) * 30; for (const q of E.projs) if (q.from === 'e' && q.life > 0 && Math.hypot(q.x - hx, q.y - hy) < 12) { q.life = 0; p.hoard--; fxBurst(hx, hy, '#8a7a5a', 6); return; } } },
    drawFx(x, p) { for (let i = 0; i < (p.hoard || 0); i++) { const a = E.t * 2 + i * 1.2566; x.fillStyle = ['#8a6a3a', '#6a6a72', '#a07a4a'][i % 3]; x.fillRect(p.x + Math.cos(a) * 30 - 5, p.y - 8 + Math.sin(a) * 30 - 5, 10, 10); } } },
  { id: 'r_brawl', n: 'Brawler', t: 'Knuckles of the past', d: 'Your relic wraps your fists. Fast punch combos, every third blow launches enemies, and launched enemies crash into others.', play: ['Three-punch combo; the 3rd launches enemies far', 'Launched enemies damage whatever they hit', 'Special: Ground Pound. Stun and damage everything near you'], tags: ['melee', 'knockback'], sp: 'Ground Pound',
    attack(p) { H.aim(90); p.combo = (p.combo + 1) % 3; const fin = p.combo === 2; const hits = E.enemies.filter(e => e.hp > 0 && e.spawnT <= 0 && dist(e, p) < 58 + e.r && Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.face)) < 0.9); H.arc(fin ? 16 : 9, 1.8, 58, { kb: fin ? 420 : 60, col: P.relic.col }); if (fin) for (const e of hits) if (!e.boss) e.launched = 0.5; p.swingT = 0.1; p.swing = fin ? 1.5 : 1; p.atkCd = (fin ? 0.38 : 0.2) / E.st.atkSpd; SFX.punch(); },
    special(p) { if (!H.pay(25)) return; blast(p.x, p.y, 130, 26, P.relic.col); for (const e of H.near(130)) e.st.stun = e.boss ? 0.5 : 1.5; E.shake = 10; H.cd(5); },
    tick(dt, p) { for (const e of E.enemies) if (e.launched > 0) { e.launched -= dt; for (const o of E.enemies) if (o !== e && o.hp > 0 && dist(o, e) < o.r + e.r) { hitEnemy(o, 14, 'melee', { src: 'Launched enemies', sfx: false }); hitEnemy(e, 8, 'melee', { sfx: false, src: 'Launched enemies' }); e.launched = 0; fxBurst(o.x, o.y, '#fff', 8); break; } } } },
  { id: 'r_chrono', n: 'Chronomancer', t: 'Three seconds is forever', d: 'Your watch bends time. Clock-hand boomerangs hit twice, enemies near you slow down, and your special rewinds you to where you were three seconds ago, health and all.', play: ['Attack: a clock hand that flies out and returns (hits twice)', 'Enemies near you move 20% slower', 'Special: Rewind. Return to your position and HP from 3s ago'], tags: ['ranged', 'utility', 'sustain'], sp: 'Rewind',
    attack(p) { H.aim(320); const a = p.face; H.shot({ dmg: 13, spd: 480, r: 7, kind: 'debris', col: P.relic.col, life: 0.4, pierce: 9, kindDmg: 'ranged' }, a); setTimeout(() => { if (!E) return; const q = E.projs[E.projs.length - 1]; }, 0); setTimeout(() => E && H.shot({ dmg: 13, spd: 480, r: 7, kind: 'debris', col: P.relic.col, life: 0.4, pierce: 9, kindDmg: 'ranged' }, a + Math.PI), 380); p.atkCd = 0.42 / E.st.atkSpd; SFX.shoot(); },
    special(p) { const h = (p.hist || [])[0]; if (!h) return; if (!H.pay(30)) return; fxBurst(p.x, p.y, P.relic.col, 16); p.x = h.x; p.y = h.y; p.hp = Math.max(p.hp, h.hp); p.iframe = 0.5; fxRing(p.x, p.y, 60, P.relic.col, 0.5, 4); H.cd(10); },
    tick(dt, p) { p.histT = (p.histT || 0) - dt; if (p.histT <= 0) { p.histT = 0.1; (p.hist = p.hist || []).push({ x: p.x, y: p.y, hp: p.hp }); if (p.hist.length > 30) p.hist.shift(); } for (const e of H.near(150)) e.st.slow = Math.max(e.st.slow || 0, 0.2); } },
  { id: 'r_tele', n: 'Telekinetic', t: 'Enemies are objects too', d: 'Why throw crates when you can throw people? Grab enemies with your mind and hurl them into each other.', play: ['Attack: grab the nearest small enemy and throw it at another (both take damage)', 'Against bosses: a psychic bolt', 'Special: Crush. Lift every small enemy nearby, then slam them down'], tags: ['ranged', 'control'], sp: 'Crush',
    attack(p) { const grab = nearestEnemy(p.x, p.y, 220, e => !e.boss && e.t !== 'crystal'); const tgt = grab && nearestEnemy(grab.x, grab.y, 400, e => e !== grab); if (grab && tgt) { const a = Math.atan2(tgt.y - grab.y, tgt.x - grab.x); grab.kb.x += Math.cos(a) * 700; grab.kb.y += Math.sin(a) * 700; grab.launched = 0.6; hitEnemy(grab, 10, 'spirit', { sfx: false }); fxLine(p.x, p.y - 10, grab.x, grab.y, P.relic.col, 2, 0.2); } else { H.aim(420); H.shot({ dmg: 17, spd: 600, r: 6, kind: 'pulse', col: P.relic.col, life: 0.7, kindDmg: 'spirit' }); } p.atkCd = 0.42 / E.st.atkSpd; SFX.shoot(); },
    special(p) { if (!H.pay(30)) return; const ls = H.near(260, e => !e.boss); for (const e of ls) { e.st.stun = 1; e.lifted = 0.7; } setTimeout(() => { if (!E) return; for (const e of ls) if (e.hp > 0) { hitEnemy(e, 34, 'spirit', { src: 'Crush' }); fxBurst(e.x, e.y, P.relic.col, 8); } E.shake = 10; }, 700); H.cd(6); },
    tick(dt, p) { for (const e of E.enemies) { if (e.lifted > 0) e.lifted -= dt; if (e.launched > 0) { e.launched -= dt; for (const o of E.enemies) if (o !== e && o.hp > 0 && dist(o, e) < o.r + e.r) { hitEnemy(o, 22, 'spirit', { src: 'Thrown enemies', sfx: false }); hitEnemy(e, 12, 'spirit', { sfx: false, src: 'Thrown enemies' }); e.launched = 0; fxBurst(o.x, o.y, P.relic.col, 10); E.shake = Math.min(12, E.shake + 2); break; } } } } },
  { id: 'r_trap', n: 'Trapper', t: 'They walk into it', d: 'Lay relic mines everywhere. Dashing drops one, the special drops a whole field, and your sling keeps enemies coming toward the traps.', play: ['Special: drop 3 mines (max 8 out); they explode when stepped on', 'Every dash drops a mine', 'Attack: light sling shots'], tags: ['area', 'positioning'], sp: 'Mine Field',
    mine(x, y) { const ms = (E.allies || []).filter(a => a.kind === 'mine'); if (ms.length >= 8) ms[0].life = 0; addAlly({ kind: 'mine', x, y, dmg: 30 * E.st.spirit, col: P.relic.col, life: 20 }); },
    attack(p) { H.aim(380); H.shot({ dmg: 6, spd: 560, r: 5, kind: 'debris', col: '#9aa3b5', life: 0.6, kindDmg: 'ranged' }); p.atkCd = 0.3 / E.st.atkSpd; SFX.shoot(); },
    special(p) { if (!H.pay(24)) return; for (let i = 0; i < 3; i++) this.mine(p.x + Math.cos(p.face + (i - 1) * 0.7) * 70, p.y + Math.sin(p.face + (i - 1) * 0.7) * 70); H.cd(3); },
    dash(p) { this.mine(p.x, p.y); } },
  { id: 'r_echo', n: 'Echo Caller', t: 'Every sound comes back louder', d: 'Your phone records your attacks and plays them back. Every third attack replays your last two as ghostly echoes, and the special unleashes a feedback blast.', play: ['Attack: piercing sound pulse', 'Every 3rd attack replays your last two attacks as echoes', 'Special: Feedback. A huge expanding ring of sound'], tags: ['ranged', 'combo'], sp: 'Feedback',
    attack(p) { H.aim(380); const a = p.face; H.shot({ dmg: 9.5, spd: 420, r: 9, kind: 'pulse', col: P.relic.col, life: 0.8, pierce: 3, kindDmg: 'ranged' }, a); (p.echoA = p.echoA || []).push(a); if (p.echoA.length > 2) p.echoA.shift(); p.ec = (p.ec || 0) + 1; if (p.ec % 3 === 0) p.echoA.slice().forEach((ea, i) => setTimeout(() => E && H.shot({ dmg: 8, spd: 420, r: 9, kind: 'pulse', col: '#c9cfe8', life: 0.8, pierce: 3, kindDmg: 'spirit' }, ea), 120 + i * 120)); p.atkCd = 0.38 / E.st.atkSpd; SFX.shoot(); },
    special(p) { if (!H.pay(28)) return; E.zones.push({ kind: 'wave', x: p.x, y: p.y, rad: 10, spd: 300, w: 18, max: 320, dmg: 30, from: 'p', col: P.relic.col, hitDone: false }); H.cd(4); } },
  { id: 'r_kite', n: 'Kite Runner', t: 'Never stop moving', d: 'Speed is everything. Running leaves damaging afterimages behind you, attacks are stronger while moving, and your special turns your whole body into a weapon.', play: ['+30% move speed', 'While moving you leave afterimages that hurt enemies', 'Attacks deal 40% more while moving, 30% less while standing still', 'Special: Slipstream. 3s of double speed; touching enemies damages them'], tags: ['mobility', 'melee'], sp: 'Slipstream', mods: { moveSpd: 0.3 },
    dmgMul: () => (E.p.moving ? 1.6 : 0.9),
    attack(p) { H.aim(90); H.arc(10.5, 1.8, 56, { col: P.relic.col }); p.swingT = 0.08; p.swing = 1; p.atkCd = 0.24 / E.st.atkSpd; SFX.punch(); },
    special(p) { if (!H.pay(25)) return; p.slipT = 3; H.cd(7); },
    tick(dt, p) { if (p.slipT > 0) { p.slipT -= dt; p.momT = Math.max(p.momT || 0, 0.2); p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; for (const e of H.near(p.r + 22)) if (!e.slipHit || E.t - e.slipHit > 0.4) { e.slipHit = E.t; hitEnemy(e, 12, 'melee', { kb: 160, src: 'Slipstream', sfx: false }); } }
      if (p.moving) { p.aiT = (p.aiT || 0) - dt; if (p.aiT <= 0) { p.aiT = 0.18; H.zone({ kind: 'field', x: p.x, y: p.y, r: 18, t: 0.8, dps: 16, col: P.relic.col }); } } } },
  { id: 'r_bulwark', n: 'Bulwark', t: 'The relic becomes a shield', d: 'Your relic grows into a great shield. Bash with it, and anything that strikes your front is partly absorbed and builds charge for a devastating shield throw.', play: ['Shield bash: short range, knockback', 'Taking hits charges your shield (max 100)', 'Special: Shield Throw. A bouncing shield; damage scales with charge', '+15% damage reduction'], tags: ['melee', 'tank', 'counter'], sp: 'Shield Throw', mods: { armor: 0.15 },
    attack(p) { H.aim(90); H.arc(15, 1.6, 54, { kb: 220, col: P.relic.col, elem: 'stagger' }); p.swingT = 0.14; p.swing = 1.3; p.atkCd = 0.38 / E.st.atkSpd; SFX.punch(); },
    hurt(d, p) { p.charge = Math.min(100, (p.charge || 0) + d * 2.2); return d; },
    special(p) { const c = p.charge || 0; if (c < 10) { fxText(p.x, p.y - 30, 'Shield needs charge', '#aaa'); return; } H.aim(420); H.shot({ dmg: 14 + c * 0.7, spd: 520, r: 14, kind: 'prop', pk: 'stone', col: P.relic.col, life: 1.2, pierce: 6, homing: true, kindDmg: 'spirit' }); p.charge = 0; H.cd(1.5); },
    drawFx(x, p) { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(p.x - 15, p.y + 10, 30, 3); x.fillStyle = P.relic.col; x.fillRect(p.x - 15, p.y + 10, 0.3 * (p.charge || 0), 3); } },
]);

// ----- wiring styles into the engine -----
const sty = () => (E && E.cfg && E.cfg.room !== 'hub' ? curStyle() : null);
{ const pm = permMods; permMods = function () { const m = pm(); const s = curStyle(); if (s && s.mods) for (const k in s.mods) m[k] = (m[k] || 0) + s.mods[k]; return m; }; }
{ const at = attack; attack = function () { const s = sty(); if (!s || !s.attack || (E.p.form && !s.formToo && P.race === 'mask' && E.p.form === 'release')) return at(); const p = E.p;
  if (p.atkCd > 0 || p.devourT > 0 || p.stunT > 0) return; if (p.dodgeT > 0 || (p.dodgeEnd != null && E.t - p.dodgeEnd < 0.2 && !p.dashStruck)) { dashStrike(); return; }
  const cd0 = p.atkCd; s.attack(p); if (p.atkCd <= cd0) p.atkCd = 0.3; }; }
{ const sp = special; special = function () { const s = sty(); const p = E && E.p; if (!s || !s.special || !p) return sp(); if (E.done || p.spCd > 0 || p.devourT > 0 || p.stunT > 0) return; if (p.sealT > 0) { fxText(p.x, p.y - 30, 'SEALED', '#ff5470'); return; }
  if (P.race === 'mask') { const c = E.corpses.find(q => dist(q, p) < (s.devourRange || 58)); if (c) { devour(c); p.spCd = 0.4; return; } }
  if (P.race === 'blade' && (p.form === 'unsheathe' || p.form === 'ascend') && !s.formToo) return sp();
  s.special(p); }; }
{ const sn = specialName; specialName = function () { const s = curStyle(); return s && s.sp ? s.sp : sn(); }; }
{ const dv = devour; devour = function (c) { const s = sty(); const r = dv(c); if (s && s.onDevour && E && E.p) s.onDevour(E.p, c); return r; }; }
// corpses remember the enemy type (for Mimic)
{ const ke = killEnemy; killEnemy = function (e) { const n = E && E.corpses ? E.corpses.length : 0; ke(e); if (!E) return; if (E.corpses && E.corpses.length > n) E.corpses[E.corpses.length - 1].t = e.t; const s = sty(); if (s && s.kill) s.kill(e); }; }
{ const ad = afterDodge; afterDodge = function (sx, sy) { ad(sx, sy); const s = sty(); if (s && s.dash) s.dash(E.p); }; }
{ const pd = perfectDodge; perfectDodge = function (src, o) { const r = pd(src, o); const s = sty(); if (s && s.pdodge && E && E.p) s.pdodge(E.p); return r; }; }
{ const hp = hurtPlayer; hurtPlayer = function (d, src, srcPos, o) { const s = sty(); if (s && s.hurt && E && E.p && E.p.iframe <= 0) { d = s.hurt(d, E.p, src || srcPos); if (d <= 0) return; } return hp(d, src, srcPos, o); }; }
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) { const s = sty(); if (s && s.dmgMul && !o.dot && E && E.p) base *= s.dmgMul(); return he(e, base, kind, o); }; }
{ const st = step; step = function (dt) { st(dt); if (!E || !E.p || E.done || E.cfg.room === 'hub') return; const s = sty(); if (s && s.tick) s.tick(dt, E.p); alliesStep(dt); }; }
{ const sb = startBattle; startBattle = function (cfg) { sb(cfg); if (!E || !E.p) return; E.allies = []; const s = sty(); if (s && s.init) s.init(E.p); }; }
{ const dp = drawPlayer; drawPlayer = function (x) { drawAllies(x); dp(x); const s = sty(); if (s && s.drawFx) s.drawFx(x, E.p); }; }
// mastery: playing a style builds it up (+3% damage per rank, up to rank 5)
{ const ro = runOver; runOver = function (won) { const s = curStyle(); if (s && R && !R.endless) { P.styleXp = P.styleXp || {}; P.styleXp[s.id] = (P.styleXp[s.id] || 0) + 1 + (won ? 2 : 0) + Math.floor((R.act || 0) / 2); } return ro(won); }; }
{ const pm = permMods; permMods = function () { const m = pm(); const s = curStyle(); if (s) m.dmg = (m.dmg || 0) + styleMastery(s) * 0.03; return m; }; }
// ----- choosing a style (Expedition Gate) -----
function stylesFor(race) { return Object.values(S_).filter(s => s.race === race).sort((a, b) => a.idx - b.idx); }
function selectStyle(id) { P.style = P.style || {}; P.style[P.race] = id; save(); }
function styleCard(s, cur) { const un = styleUnlocked(s), mr = styleMastery(s);
  return `<div class="stycard ${cur ? 'on' : ''} ${un ? '' : 'lock'}" style="--sc:${RACES[s.race].col}"><div class="sty-h"><b>${esc(s.n)}</b><small>${esc(s.t)}</small></div><p>${esc(s.d)}</p><ul>${s.play.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <div class="sty-f"><span class="tags">${s.tags.map(t => `<i>${esc(t)}</i>`).join('')}</span>${un ? (cur ? '<em>Equipped</em>' : `<button class="btn btn-sm btn-pri" data-sty="${s.id}">Use style</button>`) : `<em class="lockt">Soul Level ${s.lv}</em>`}</div>
    ${un && s.idx ? `<div class="mast">Mastery ${mr}/5 · +${mr * 3}% damage</div>` : ''}</div>`; }
function openStyles() {
  const cur = curStyle() || stylesFor(P.race)[0];
  setScr(`<div class="ph" style="--rc:${RACES[P.race].col}"><button class="btn btn-sm btn-ghost" id="styBack">‹ Back</button><h2>Fighting Styles</h2><div class="wallet"><b>${stylesFor(P.race).filter(styleUnlocked).length}/${stylesFor(P.race).length}</b><span>unlocked</span></div></div>
    <p class="muted">Every ${esc(RACES[P.race].n)} style changes how you attack, what your special does, and how you survive. Your awakening and ultimate stay the same. New styles unlock with Soul Level.</p>
    <div class="styles">${stylesFor(P.race).map(s => styleCard(s, s === cur)).join('')}</div>`);
  on('styBack', () => openStation('gate'));
  onAll('[data-sty]', e => { selectStyle(e.dataset.sty); toast('Style: ' + S_[e.dataset.sty].n); openStyles(); });
}
{ const hh = hubHome; hubHome = function (b) { hh(b); const cur = curStyle() || stylesFor(P.race)[0]; const n = stylesFor(P.race).filter(styleUnlocked).length;
  const main = document.getElementById('hRun'); const html = `<button class="act stypick" id="hStyle" style="--sc:${RACES[P.race].col}"><b>Style: ${esc(cur.n)}</b><span>${esc(cur.t)} · ${n} of ${stylesFor(P.race).length} styles unlocked · tap to change</span></button>`;
  if (main) main.insertAdjacentHTML('beforebegin', html); on('hStyle', () => openStyles()); }; }
// new styles announce themselves when a Soul Level unlocks them
{ const gx = gainXp; gainXp = function (n, why) { const before = P ? P.lvl || 1 : 1; gx(n, why); if (!P) return; const nu = stylesFor(P.race).filter(s => s.idx && s.lv > before && s.lv <= (P.lvl || 1)); nu.forEach(s => setTimeout(() => toast(`New fighting style: ${s.n}`), 900)); }; }
// level unlock list mentions styles
STYLE_LV.forEach((l, i) => { if (i && l > 1) LV_UNLOCKS[l] = (LV_UNLOCKS[l] ? LV_UNLOCKS[l] + ' · ' : '') + 'A new fighting style'; });
// the test bot keeps melee styles close and ranged styles back
{ const bi = botInput; botInput = function () { const s = sty(); if (!s) return bi(); const r = bi(); const p = E.p, e = nearestEnemy(p.x, p.y, 2000); if (!e) return r;
  const ranged = s.tags.some(t => ['ranged', 'caster', 'summon', 'area'].includes(t)), want = ranged ? 210 : 40, d = dist(e, p), a = Math.atan2(e.y - p.y, e.x - p.x);
  const threat = E.zones.find(z => z.from === 'e' && z.delay > 0 && ((z.kind === 'circle' && dist(p, z) < z.r + 10) || (z.kind === 'line' && lineHit(z, p, p.r + 6))));
  if (!threat) { r.x = d > want + 20 ? Math.cos(a) : d < want - 30 ? -Math.cos(a) : 0; r.y = d > want + 20 ? Math.sin(a) : d < want - 30 ? -Math.sin(a) : 0; }
  return r; }; }
