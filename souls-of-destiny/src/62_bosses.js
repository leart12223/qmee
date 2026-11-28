// ================= BOSS REWORK =================
// Bosses now follow learnable patterns instead of random picks:
//  wind-up (readable pose + move name)  ->  move  ->  optional combo follow-up  ->  punish window (OPEN, +40% damage taken)
// Each boss speaks when it changes phase, and the final phase is a cinematic transformation that turns on an arena hazard.

// [phase 2 line, final phase line, defeat line]
const BOSS_LINES = {
  gorrow: ['Ha! You actually cut me. Again!', 'No more holding back. Let the blades loose!', 'That... was a good fight.'],
  saye: ['You are still moving. Interesting.', 'Then freeze where you stand. All of it.', 'The gate... opens for you.'],
  morrow: ['A deviation. I will rewrite you.', 'Every seal at once. Read this, if you can.', 'This page... was not written.'],
  gnash: ['*the pack answers its alpha*', '*bones crack as it grows larger*', '*a long, fading whine*'],
  elder: ['...STILL...HERE...?', '...THE WHOLE FOREST...FALLS...', '...rest...'],
  vesper: ['You dare draw blood from a queen?', 'Behold the moonless night. Kneel in it.', 'Even queens... set.'],
  ilse: ['You dodge well. Dodge this.', 'Every bow on the wall. Loose!', 'My aim... was never wrong. Until you.'],
  twins: ['Wren, together!', 'Rook! Everything we have!', 'At least... we fell together.'],
  auren: ['The light judges you wanting.', 'Kneel before the full radiance!', 'The light... dims.'],
  vex: ['Ooh, you are worth collecting.', 'Fine. I will just take EVERYTHING.', 'My collection... incomplete.'],
  tallow: ['You are running late.', 'Time is up, dear. Stop.', 'The last train... leaves without me.'],
  crane: ['You copy well. So do I.', 'I will wall you in with your own reflection.', 'I could not keep you... in the box.'],
  iren: ['Count the lanterns. One just went out.', 'The hundredth lantern is lit. So ends the tale.', 'All my lights... gone.'],
  seraphine: ['Dance, little doll.', 'Every string is pulled now. Dance until you break.', 'My strings... are cut.'],
  gorgath: ['*the ground shudders*', '*the sand itself rises with it*', '*it sinks and does not come back up*'],
  choir: ['...a note of pain...', '...THE FULL CHORUS...', '...silence...'],
  ratchet: ['Spare parts! More spare parts!', 'Full assembly. MAXIMUM OUTPUT!', 'Out of... warranty...'],
  spirit: ['You hear me now? Then fight for it.', 'Prove you can carry my true name!', 'Then take my name. You earned it.'],
  spirit2: ['This is what I truly am.', 'Unsealed, unbound. Can you hold me?', 'We are one blade now.'],
  molt: ['The husk cracks.', 'Eat or be eaten!', 'Grow, then.'],
  pale: ['You see yourself in me?', 'This is what you become if you lose.', 'Then go. Be more than me.'],
  examiner: ['A passing grade. So far.', 'The final question. Answer it.', 'You pass.'],
  seraph: ['The wings unfold.', 'Burn in the last light.', 'Take the light with you.'],
  hollowself: ['You fight like me.', 'I am everything you threw away.', 'Pick me back up, then.'],
  bondkeeper: ['Your bond is weak.', 'Show me it cannot break!', 'It holds.'],
  oneheart: ['Two hearts beat out of time.', 'Beat as one, or stop.', 'One heart.'],
  duelist: ['Not bad, youngster.', 'Old bones, last dance. Watch closely.', 'I can retire now.'],
  sovereign: ['Which of me is real?', 'All of us. At once.', 'The mirror... cracks.'],
  apexw: ['*the dunes split open*', '*the wyrm sheds its skin, burning*', '*it sinks under the sand*'],
  sen: ['Good. You saw the first cut.', 'Now see all thousand.', 'A fine student.'],
  librarian: ['You are making a mess of my shelves.', 'Then the archive floods. All of it.', 'Shh... let me rest.'],
  marrowmaw: ['*ribs creak open like a door*', '*it swallows the arena whole*', '*the ribs close, still*'],
  tide: ['The tide comes in.', 'And it does not go back out.', 'The water... is still.'],
  kael: ['The forge is warming up.', 'MELT DOWN!', 'The fire... goes out.'],
  astra: ['The stars align against you.', 'I will drop the sky itself.', 'A falling star... at last.'],
  madame: ['A paying customer! How rare.', 'Lights out. The market is closed.', 'Closing time...'],
  kite: ['You can keep up? Nice.', 'Top speed. Blink and you lose.', 'Outran me. Respect.'],
  brine: ['Arr, you have spirit!', 'Drop anchor! Drown the lot!', 'To the deep... with honour.'],
  marshal: ['Hold the line!', 'Full winter. No one leaves.', 'The line... breaks.'],
  reflection: ['You hit yourself. Funny.', 'Now there is more of you than me.', 'I was only ever you.'],
  pyre: ['The coals stir.', 'BURN EVERYTHING!', 'Only ash now.'],
  zephyra: ['Catch the wind if you can.', 'The storm takes the sky!', 'The wind... stops.'],
  bell: ['*DONG*', '*the bell tolls without end*', '*a last, soft ring*'],
  aurelion: ['You climbed all this way. Good.', 'Then witness the full crown. Every power, at once.', 'The throne... is yours.'],
};
// Final-phase arena hazard per boss.
const BOSS_FINAL = {
  gorrow: 'lines', saye: 'ice', morrow: 'seals', gnash: 'rain', elder: 'rain', vesper: 'dark', ilse: 'rain', twins: 'pulse', auren: 'pillar',
  vex: 'rain', tallow: 'pulse', crane: 'edge', iren: 'dark', seraphine: 'lines', gorgath: 'rain', choir: 'pulse', ratchet: 'rain',
  spirit: 'lines', spirit2: 'lines', molt: 'rain', pale: 'dark', examiner: 'pillar', seraph: 'pillar', hollowself: 'edge', bondkeeper: 'pulse', oneheart: 'lines',
  duelist: 'lines', sovereign: 'pillar', apexw: 'rain', sen: 'lines', librarian: 'edge', marrowmaw: 'rain', tide: 'edge', kael: 'fire', astra: 'rain',
  madame: 'dark', kite: 'lines', brine: 'edge', marshal: 'ice', reflection: 'lines', pyre: 'fire', zephyra: 'pulse', bell: 'pulse', aurelion: 'lines',
};
const FINAL_INFO = { lines: 'Slashes rip across the arena', ice: 'The floor freezes over', seals: 'Seals cover the ground', rain: 'Debris rains from above', dark: 'Darkness falls', pulse: 'Shockwaves pulse outward', pillar: 'Pillars of light descend', edge: 'The arena closes in', fire: 'The ground erupts in flame' };
const MOVE_N = {
  bladestorm: 'Blade Storm', icefloor: 'Frozen Ground', seal: 'Binding Seal', pack: 'The Pack', debris: 'Canopy Fall', afterimage: 'Afterimage', pillars: 'Cross of Light',
  crystals: 'Crystal Ward', magnet: 'Magnetize', clockstop: 'Stopwatch', boxin: 'Boxed In', darkness: 'Lights Out', puppets: 'Puppet Show', burrow: 'Burrow', assemble: 'Rebuild',
  arrowwall: 'Arrow Wall', cuts: 'Thousand Cuts', flood: 'Flood', molten: 'Meltdown', meteor: 'Starfall', anchor: 'Anchor Swing', gale: 'Gale', transform: 'Transform',
  beam: 'Beam', sweep: 'Sweeping Beam', slam: 'Slam', dash3: 'Triple Charge', spiral: 'Spiral', pull: 'Undertow', clones: 'Clones', ring: 'Nova', rain: 'Barrage', mirror: 'Mimic',
};
// Big moves leave the boss open; value = seconds of punish window.
const PUNISH = { slam: 1.1, beam: 1.2, sweep: 1.3, dash3: 1.2, cuts: 1.2, pillars: 1.1, meteor: 1.2, burrow: 1.4, anchor: 1.3, pull: 1.0, spiral: 0.9, bladestorm: 0.8, flood: 1.0, molten: 0.9, afterimage: 1.0, transform: 0.6, debris: 0.9, clockstop: 0.8, boxin: 0.9, arrowwall: 0.7, gale: 0.7, assemble: 0.8 };
// Combo follow-ups: after move A, chain into B (phase 2+, or always when listed with "!").
const COMBO = { dash: 'spin', teleport: 'fan', icefloor: 'dash', seal: 'beam', darkness: 'rain', clockstop: 'dash3', afterimage: 'dash', boxin: 'slam', puppets: 'fan', pack: 'slam', magnet: 'spin', molten: 'slam', flood: 'waves', gale: 'fan', anchor: 'waves', cuts: 'dash', crystals: 'ring', burrow: 'waves' };

function bossWind(b) { return (0.5 - b.phase * 0.08) * tele(); }
function bossLine(b, i) { const L = BOSS_LINES[b.bid]; return L ? L[i] : ''; }
function bossNextMove(b) {
  const B = BOSSES[b.bid], moves = B.phases[b.phase];
  if (!b.seq || !b.seq.length) {
    // a learnable rotation: the phase's moves in order, with the signature (first special move) repeated once per cycle in later phases
    b.seq = moves.slice();
    if (b.phase >= 1 && b.cycle % 2 === 1) { const i = randi(1, b.seq.length - 1); const a = b.seq[i]; b.seq[i] = b.seq[0]; b.seq[0] = a; }
    b.cycle = (b.cycle || 0) + 1;
  }
  let mv = b.seq.shift();
  if (mv === 'transform' && b.transformed) mv = b.seq.shift() || 'fan';
  return mv;
}
function bossBeginWind(b, mv, quick) {
  b.state = 'wind'; b.windMv = mv; b.stT = quick ? bossWind(b) * 0.55 : bossWind(b); b.windMax = b.stT;
  if (MOVE_N[mv] && !quick && b.phase >= 0) b.callout = { t: b.stT + 0.6, n: MOVE_N[mv] };
}
function bossFinalHazard(b, dt) {
  const kind = BOSS_FINAL[b.bid] || 'rain', p = E.p, T = tele(), dmg = b.dmg * 0.6;
  b.hzT = (b.hzT == null ? 2.5 : b.hzT) - dt; if (b.hzT > 0) return;
  const col = b.col2 === '#111111' ? '#ffffff' : b.col2;
  switch (kind) {
    case 'lines': { b.hzT = 3.2; for (let i = 0; i < 2; i++) { const a = rand(0, Math.PI), cx = clamp(p.x + rand(-120, 120), 60, WW - 60), cy = clamp(p.y + rand(-120, 120), 60, WH - 60); E.zones.push({ kind: 'line', x: cx - Math.cos(a) * 420, y: cy - Math.sin(a) * 420, ang: a, len: 840, w: 18, delay: 1.1 * T, d0: 1.1 * T, dmg, from: 'e', col, hz: 1 }); } break; }
    case 'rain': { b.hzT = 2.6; for (let i = 0; i < 4; i++) { const dl = (1.0 + i * 0.18) * T; E.zones.push({ kind: 'circle', x: clamp(p.x + rand(-200, 200), 40, WW - 40), y: clamp(p.y + rand(-200, 200), 40, WH - 40), r: 46, delay: dl, d0: dl, dmg, from: 'e', col: '#b89a6a', meteor: true, hz: 1 }); } break; }
    case 'pulse': { b.hzT = 3.4; E.zones.push({ kind: 'wave', x: b.x, y: b.y, rad: b.r, spd: 200, w: 14, max: 600, dmg, from: 'e', col, hitDone: false, hz: 1 }); break; }
    case 'pillar': { b.hzT = 2.4; const dl = 1.1 * T; E.zones.push({ kind: 'circle', x: p.x, y: p.y, r: 58, delay: dl, d0: dl, dmg: dmg * 1.2, from: 'e', col: '#fff4c4', hz: 1 }); break; }
    case 'dark': { b.hzT = 9; E.darkT = Math.max(E.darkT || 0, 3.5); break; }
    case 'ice': case 'fire': case 'seals': { b.hzT = 3.5; const hk = kind === 'seals' ? 'seal' : kind; E.hazards = E.hazards.filter(h => !h.fin || h.t > 0); if (E.hazards.filter(h => h.fin).length < 7) E.hazards.push({ x: clamp(p.x + rand(-220, 220), 50, WW - 50), y: clamp(p.y + rand(-220, 220), 50, WH - 50), r: rand(48, 70), kind: hk, t: 10, fin: true }); break; }
    case 'edge': { b.hzT = 2.2; b.edgeR = Math.max(300, (b.edgeR || 560) - 22); const cx = WW / 2, cy = WH / 2;
      for (let i = 0; i < 3; i++) { const a = rand(0, 6.28); E.hazards.push({ x: clamp(cx + Math.cos(a) * b.edgeR, 30, WW - 30), y: clamp(cy + Math.sin(a) * b.edgeR, 30, WH - 30), r: 60, kind: E.area.hazard === 'pit' ? 'pit' : 'acid', t: 14, fin: true }); } break; }
  }
}
function bossPhaseChange(b) {
  const B = BOSSES[b.bid], p = E.p, final = b.phase === 2;
  b.state = 'phase'; b.stT = final ? 2.2 : 1.4; b.inv = b.stT + 0.2; b.seq = []; b.cycle = 0; b.tiredT = 0;
  E.zones = E.zones.filter(z => z.from !== 'e'); E.projs = E.projs.filter(q => q.from !== 'e');
  SFX.roar(); E.shake = final ? 16 : 10; fxRing(b.x, b.y, 240, b.col2, 0.7, 8);
  if (dist(p, b) < 220) { const a = Math.atan2(p.y - b.y, p.x - b.x); p.x = clamp(p.x + Math.cos(a) * 110, 40, WW - 40); p.y = clamp(p.y + Math.sin(a) * 110, 40, WH - 40); }
  E.cine = { t: final ? 2.6 : 1.8, max: final ? 2.6 : 1.8, name: B.n, line: bossLine(b, b.phase - 1), sub: final ? 'FINAL PHASE · ' + (FINAL_INFO[BOSS_FINAL[b.bid] || 'rain']) : 'PHASE 2', col: b.col2 === '#111111' ? '#ffffff' : b.col2, final, focus: b };
  if (final) { E.slowT = 1.2; b.enraged = true; if (!b.transformed) { b.transformed = true; b.r *= 1.12; } fxBurst(b.x, b.y, b.col2, 40, 280, 0.9, 4); if (SFX.bossPhase) SFX.bossPhase(2); }
  else if (SFX.bossPhase) SFX.bossPhase(1);
}
function bossStep(b, dt, spdMul) {
  const p = E.p, B = BOSSES[b.bid], ph = b.phase;
  b.inv -= dt; b.shieldT -= dt; if (b.callout) { b.callout.t -= dt; if (b.callout.t <= 0) b.callout = null; }
  if (b.crystals) { if (b.crystals.some(c => c.hp > 0)) b.inv = 0.2; else b.crystals = null; }
  if (b.orbitT > 0) { b.orbitT -= dt; for (let i = 0; i < 6; i++) { const a = E.t * 3.2 + i * 1.047, ox = b.x + Math.cos(a) * (b.r + 46), oy = b.y + Math.sin(a) * (b.r + 46); if (dist(p, { x: ox, y: oy }) < p.r + 10 && (!b.orbHit || E.t - b.orbHit > 0.5)) { b.orbHit = E.t; hurtPlayer(b.dmg * 0.6, b); } } }
  const hpF = b.hp / b.maxHp;
  if (ph < 2 && hpF < (ph === 0 ? 0.66 : 0.33) && b.state !== 'move') { b.phase++; bossPhaseChange(b); return; }
  if (b.phase === 2 && b.state !== 'phase') bossFinalHazard(b, dt);
  const sp = b.spd * spdMul * (b.enraged ? 1.25 : 1) * (1 + ph * 0.1);
  if (b.state !== 'tired') b.face = Math.atan2(p.y - b.y, p.x - b.x);
  if (b.state === 'phase') { b.stT -= dt; if (b.stT <= 0) { b.state = 'idle'; b.stT = 0.4; } return; }
  if (b.state === 'tired') { b.tiredT -= dt; if (b.tiredT <= 0) { b.state = 'idle'; b.stT = 0.35; } return; }
  if (b.state === 'wind') { b.stT -= dt; if (b.stT <= 0) { const mv = b.windMv; b.curMv = mv; startMove(b, mv); } return; }
  if (b.state === 'idle') {
    b.stT -= dt; const d = dist(p, b);
    if (d > 150) { b.x += Math.cos(b.face) * sp * 0.6 * dt; b.y += Math.sin(b.face) * sp * 0.6 * dt; }
    else if (d < 90) { b.x -= Math.cos(b.face) * sp * 0.4 * dt; b.y -= Math.sin(b.face) * sp * 0.4 * dt; }
    if (b.stT <= 0) bossBeginWind(b, bossNextMove(b));
    return;
  }
  if (b.state === 'move') {
    b.mt -= dt; if (b.mtick) b.mtick(dt);
    if (b.mt <= 0) {
      b.mtick = null; const mv = b.curMv; b.curMv = null;
      const fol = COMBO[mv];
      if (fol && !b.chained && (ph >= 1 || chance(0.35)) && B.phases[ph].length) { b.chained = true; bossBeginWind(b, fol, true); return; }
      b.chained = false;
      const pun = PUNISH[mv] || (b.lastWasChain ? 0.7 : 0);
      if (pun) { b.state = 'tired'; b.tiredT = pun * (b.enraged ? 0.8 : 1); fxText(b.x, b.y - b.r * 1.6, 'OPEN!', '#ffd36b'); return; }
      b.state = 'idle'; b.stT = rand(0.45, 0.85) * (1 - ph * 0.15);
    }
  }
}
// chained moves count as a combo so the punish window follows them too
{ const sm = startMove; startMove = function (b, mv) { b.lastWasChain = !!b.chained; return sm(b, mv); }; }
// punish bonus
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) { if (e && e.boss && e.state === 'tired') { base *= 1.4; if (!e.punT || E.t - e.punT > 0.8) { e.punT = E.t; fxText(e.x + 14, e.y - e.r * 1.2, 'PUNISH', '#ffd36b'); } } return he(e, base, kind, o); }; }
// boss overlays: wind-up glow, tired stars, enraged aura, move callout
{ const de = drawEnemy; drawEnemy = function (x, e, t) {
  if (e.boss && e.hp > 0) {
    if (e.enraged) { x.save(); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + t * 1.4, rr = e.r * 1.1, fy = ((t * 50 + i * 13) % 34); x.fillStyle = hexA(e.col2 === '#111111' ? '#ff3b5c' : e.col2, 0.35 * (1 - fy / 34)); x.beginPath(); x.ellipse(e.x + Math.cos(a) * rr, e.y - e.r * 0.2 + Math.sin(a) * rr * 0.4 - fy, 5, 9, 0, 0, 7); x.fill(); } x.restore(); }
    if (e.state === 'wind') { const k = 1 - e.stT / (e.windMax || 0.5); x.strokeStyle = `rgba(255,84,112,${0.4 + k * 0.6})`; x.lineWidth = 2 + k * 3; x.beginPath(); x.arc(e.x, e.y - e.r * 0.3, e.r * (1.9 - k * 0.7), 0, 7); x.stroke(); }
  }
  de(x, e, t);
  if (e.boss && e.hp > 0 && e.state === 'tired') { for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.09; x.fillStyle = '#ffd36b'; const sx = e.x + Math.cos(a) * e.r * 0.8, sy = e.y - e.r * 1.6 + Math.sin(a) * 4; x.beginPath(); for (let j = 0; j < 5; j++) { const aa = j * 1.2566 - 1.57, r = j % 1 ? 2 : 4; x.lineTo(sx + Math.cos(aa) * r, sy + Math.sin(aa) * r); x.lineTo(sx + Math.cos(aa + 0.628) * 1.6, sy + Math.sin(aa + 0.628) * 1.6); } x.closePath(); x.fill(); } }
}; }
// HUD: phase pips, move callout, cinematic letterbox with the boss's line
{ const dh = drawHUD; drawHUD = function (x) {
  dh(x); if (!E || E.cfg.room === 'hub') return;
  const W = innerWidth, H = innerHeight, top = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0) + 10;
  const b = E.boss;
  if (b && b.hp > 0) {
    x.textAlign = 'center'; x.font = '700 9px "Chakra Petch", sans-serif';
    x.fillStyle = b.phase === 2 ? '#ff6b7f' : '#c9cfe8'; x.fillText(b.phase === 2 ? 'FINAL PHASE' : 'PHASE ' + (b.phase + 1) + ' / 3', W / 2, top + 84);
    if (b.state === 'tired') { x.fillStyle = '#ffd36b'; x.font = '800 11px "Chakra Petch", sans-serif'; x.fillText('OPEN · hit it now', W / 2, top + 98); }
    for (const q of E.bosses) if (q.hp > 0 && q.callout) { x.font = '800 15px "Chakra Petch", sans-serif'; x.fillStyle = 'rgba(0,0,0,.55)'; const tw = x.measureText(q.callout.n).width + 24; x.fillRect(W / 2 - tw / 2, H * 0.22 - 15, tw, 22); x.fillStyle = '#fff'; x.fillText(q.callout.n, W / 2, H * 0.22); }
  }
  if (E.cine) {
    const c = E.cine; c.t -= 1 / 60; if (c.t <= 0) { E.cine = null; return; }
    const k = Math.min(1, (c.max - c.t) / 0.25, c.t / 0.35), bh = H * 0.13 * k;
    x.fillStyle = '#000'; x.fillRect(0, 0, W, bh); x.fillRect(0, H - bh, W, bh);
    if (c.final) { x.fillStyle = hexA(c.col, 0.18 * k); x.fillRect(0, bh, W, H - bh * 2); }
    x.globalAlpha = k; x.textAlign = 'center';
    x.font = '800 12px "Chakra Petch", sans-serif'; x.fillStyle = c.col; x.fillText(c.sub, W / 2, bh - 12);
    x.font = '800 20px "Chakra Petch", sans-serif'; x.fillStyle = '#fff'; x.fillText(c.name.toUpperCase(), W / 2, H * 0.62 + 40);
    x.font = 'italic 600 14px Inter, sans-serif'; x.fillStyle = '#e8e8f0';
    const words = ('"' + c.line + '"').split(' '); let line = '', ly = H * 0.62 + 64; for (const w of words) { if (x.measureText(line + w).width > W - 60) { x.fillText(line, W / 2, ly); line = ''; ly += 18; } line += w + ' '; } x.fillText(line, W / 2, ly);
    x.globalAlpha = 1;
  }
}; }
// defeat line
{ const od = onBossDown; onBossDown = function (b) { od(b); if (E.bosses.every(q => q.hp <= 0)) { const l = bossLine(b, 2); if (l) E.cine = { t: 1.8, max: 1.8, name: BOSSES[b.bid].n, line: l, sub: 'DEFEATED', col: '#ffd36b' }; E.darkT = 0; E.hazards = E.hazards.filter(h => !h.fin); } }; }
// longer, proper boss fights: more health (the final boss most of all)
{ const sb = spawnBoss; spawnBoss = function (id, extra) { const n0 = E.bosses.length; sb(id, extra); const B = BOSSES[id], m = id === 'aurelion' ? 2.6 : B.trial ? 1.5 : B.rare ? 1.9 : 1.85; for (const b of E.bosses.slice(n0)) { b.maxHp *= m; b.hp = b.maxHp; } }; }
