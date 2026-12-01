// ================= STORY: cutscene engine, factions, spare-or-destroy choices, allies, endings =================

// ---------------- cutscene engine ----------------
// A scene is a list of shots. Each shot can set a backdrop (an area id), actors, a speaker and a line, a camera move,
// an effect, and an optional choice. Lines type out with per-speaker voice blips. Tap to advance; Skip jumps to the
// next choice (or the end).
const VOICES = { hero: 260, narrator: 150, warden: 190, mawra: 120, veyl: 330, rook: 230, aurelion: 95, boss: 140, sister: 380 };
const NPCS = {
  warden: { n: 'Warden Ilya Sorne', race: 'blade', col: '#ffc24a', look: { gender: 'Female', hair: 'Swept back', hairCol: '#ece6d2', eyeCol: '#ffcf3f', skin: '#d79f7a', face: 'Scar', outfit: 'Long coat', outfitCol: '#c8a26a', acc: 'None', build: 'Broad', aura: '#ffc24a' } },
  mawra: { n: 'Mother Mawra', race: 'mask', col: '#d0233a', look: { gender: 'Female', hair: 'Long', hairCol: '#1b1b22', eyeCol: '#c43030', skin: '#5e3b22', face: 'Markings', outfit: 'Robe', outfitCol: '#6b1f2b', acc: 'Bandages', build: 'Slim', aura: '#d0233a' } },
  veyl: { n: 'Archon Veyl', race: 'light', col: '#7ff0ff', look: { gender: 'Neutral', hair: 'Bob', hairCol: '#9aa3b5', eyeCol: '#00c2c2', skin: '#f6d7c3', face: 'Stern', outfit: 'Uniform', outfitCol: '#f2f2f2', acc: 'Glasses', build: 'Slim', aura: '#7ff0ff' } },
  rook: { n: 'Rook Calloway', race: 'relic', col: '#ff6fd0', look: { gender: 'Male', hair: 'Messy', hairCol: '#ff6fa8', eyeCol: '#8a3fd0', skin: '#b97c4e', face: 'Bright', outfit: 'Jacket', outfitCol: '#3a3a44', acc: 'Earring', build: 'Average', aura: '#ff6fd0' } },
  sister: { n: 'Lirien', race: 'light', col: '#fff4c4', look: { gender: 'Female', hair: 'Long', hairCol: '#ffd23f', eyeCol: '#ffcf3f', skin: '#f6d7c3', face: 'Bright', outfit: 'Robe', outfitCol: '#f2f2f2', acc: 'Hairpin', build: 'Slim', aura: '#fff4c4' } },
};
const npcCh = {};
function npcChar(k) { if (npcCh[k]) return npcCh[k]; const N = NPCS[k], c = newCharacter(N.look, N.n); setRace(c, N.race); c.cos = { owned: [] }; return (npcCh[k] = c); }
function seeded(s) { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return () => ((h = (h * 1103515245 + 12345) >>> 0) % 10000) / 10000; }
function paintCutBg(x, W, H, bg, t) {
  const T = THEME[bg] || THEME.rift || { st: ['#20182a'], lights: ['#a07bff'] }, A = AREAS[bg] || {}, acc = (T.lights && T.lights[0]) || A.acc || '#a07bff', base = (T.st && T.st[0]) || '#20182a';
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, shade(base, -0.55)); g.addColorStop(0.55, shade(base, -0.2)); g.addColorStop(1, '#06050a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // moon / light source
  const mg = x.createRadialGradient(W * 0.72, H * 0.2, 4, W * 0.72, H * 0.2, H * 0.35); mg.addColorStop(0, hexA(acc, 0.55)); mg.addColorStop(0.15, hexA(acc, 0.18)); mg.addColorStop(1, hexA(acc, 0)); x.fillStyle = mg; x.fillRect(0, 0, W, H);
  x.fillStyle = hexA('#ffffff', 0.85); x.beginPath(); x.arc(W * 0.72, H * 0.2, Math.min(W, H) * 0.045, 0, 7); x.fill();
  // three silhouette layers
  const rnd = seeded(bg); for (let L = 0; L < 3; L++) { const y0 = H * (0.5 + L * 0.1), c = shade(base, -0.65 + L * 0.12), off = (t * (4 + L * 6)) % W; x.fillStyle = c; x.beginPath(); x.moveTo(0, H);
    for (let i = -1; i <= 14; i++) { const px = i * W / 12 - off * 0.1, kind = rnd(); const h = H * (0.08 + rnd() * 0.18) * (1 - L * 0.2); if (bg === 'throne' && L === 0 && i === 6) { x.lineTo(px, y0 - H * 0.42); x.lineTo(px + W / 24, y0 - H * 0.36); } else if (kind < 0.35) { x.lineTo(px, y0 - h); x.lineTo(px + W / 24, y0 - h * 1.25); x.lineTo(px + W / 12, y0 - h); } else x.lineTo(px + W / 24, y0 - h * 0.6); }
    x.lineTo(W, H); x.closePath(); x.fill(); }
  // fog band and drifting motes
  const fg = x.createLinearGradient(0, H * 0.55, 0, H); fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, hexA(shade(base, -0.4), 0.9)); x.fillStyle = fg; x.fillRect(0, H * 0.55, W, H * 0.45);
  for (let i = 0; i < 26; i++) { const r2 = seeded(bg + i)(), px = (r2 * W + t * (10 + i % 5 * 6)) % W, py = H * (0.15 + ((i * 37) % 70) / 100) - (t * 8 * (1 + i % 3)) % (H * 0.3); x.fillStyle = hexA(acc, 0.25 + (i % 4) * 0.1); x.beginPath(); x.arc(px, py, 1 + (i % 3), 0, 7); x.fill(); }
}
function drawActor(x, a, W, H, t) {
  const X = a.x * W, Y = Math.min(a.y, 0.7) * H, s = (a.s || 1) * Math.min(W * 1.15, H * 0.55) / 300, face = a.face || 0;
  x.save(); x.globalAlpha = a.alpha == null ? 1 : a.alpha;
  if (a.glow) { const g = x.createRadialGradient(X, Y - 20 * s, 4, X, Y - 20 * s, 70 * s); g.addColorStop(0, hexA(a.glow, 0.45)); g.addColorStop(1, hexA(a.glow, 0)); x.fillStyle = g; x.beginPath(); x.arc(X, Y - 20 * s, 70 * s, 0, 7); x.fill(); }
  if (a.k === 'hero') drawHero(x, X, Y, s * 2.2, { ch: P, face, t, form: a.form || null });
  else if (a.k.startsWith('npc:')) drawHero(x, X, Y, s * 2.2, { ch: npcChar(a.k.slice(4)), face, t });
  else if (a.k.startsWith('boss:')) { const B = BOSSES[a.k.slice(5)]; if (B) { x.translate(X, Y - (a.kneel ? 0 : 10 * s)); const k = s * (B.kind === 'giant' ? 2.4 : 2.9) * (a.kneel ? 0.85 : 1); x.scale(k, a.kneel ? k * 0.8 : k); drawBossBody(x, { r: 20, col: B.col, col2: B.col2, kind: B.kind, face: face, transformed: !!a.form, hp: 1, maxHp: 1 }, t, Math.cos(face) >= 0 ? 1 : -1); } }
  x.restore();
}
let CUT = null;
function playScene(shots, done) {
  if (CUT) endScene(true);
  const el = document.createElement('div'); el.id = 'cut'; el.className = 'cut';
  el.innerHTML = `<canvas id="cutCv"></canvas><div class="cut-bars"></div><div class="cut-box" id="cutBox"><div class="cut-name" id="cutName"></div><div class="cut-text" id="cutText"></div><div class="cut-ch" id="cutCh"></div><div class="cut-next" id="cutNext">▼</div></div><button class="cut-skip" id="cutSkip">Skip ›</button>`;
  document.body.appendChild(el);
  const cv = el.querySelector('#cutCv'), x = cv.getContext('2d');
  const fit = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; x.setTransform(d, 0, 0, d, 0, 0); };
  fit(); addEventListener('resize', fit);
  CUT = { shots, i: -1, t: 0, shotT: 0, typed: 0, done, el, fit, raf: 0, cam: { z: 1, x: 0 }, picks: [] };
  const C = CUT;
  const next = () => {
    const s = C.shots[C.i]; if (s && s.text && C.typed < s.text.length) { C.typed = s.text.length; C.fullAt = performance.now(); C.shown = -1; return; } if (C.fullAt && performance.now() - C.fullAt < 350) return; if (s && s.choice && !s.picked) return;
    C.i++; if (C.i >= C.shots.length) return endScene(); const n = C.shots[C.i]; C.shotT = 0; C.typed = 0;
    if (n.fx === 'flash') el.classList.add('cut-flash'), setTimeout(() => el.classList.remove('cut-flash'), 400); if (n.fx === 'shake') { el.classList.add('cut-shake'); setTimeout(() => el.classList.remove('cut-shake'), 500); }
    if (n.sfx && SFX[n.sfx]) SFX[n.sfx]();
    $('#cutName').textContent = n.speaker || ''; $('#cutName').style.color = n.col || (n.speaker && NPCS[n.who] ? NPCS[n.who].col : '#ffd36b'); $('#cutText').textContent = ''; $('#cutCh').innerHTML = ''; el.classList.toggle('no-box', !n.text);
    if (n.choice) { $('#cutCh').innerHTML = n.choice.map((c, k) => `<button class="btn ${k === 0 ? 'btn-pri' : ''}" data-cc="${k}">${esc(c.t)}${c.sub ? `<small>${esc(c.sub)}</small>` : ''}</button>`).join(''); }
  };
  C.next = next;
  el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; next(); });
  el.querySelector('#cutSkip').onclick = e => { e.stopPropagation(); const k = C.shots.findIndex((s, j) => j > C.i && s.choice && !s.picked); if (k >= 0 && (!C.shots[C.i] || !C.shots[C.i].choice || C.shots[C.i].picked)) { C.i = k - 1; C.typed = 1e9; next(); } else if (!(C.shots[C.i] && C.shots[C.i].choice && !C.shots[C.i].picked)) endScene(); };
  el.addEventListener('click', e => { const b = e.target.closest('[data-cc]'); if (!b) return; const s = C.shots[C.i], c = s.choice[+b.dataset.cc]; s.picked = true; C.picks.push(c.v); SFX.confirm(); if (c.then) c.then(); if (c.end) return endScene(); next(); });
  const loop = () => { if (CUT !== C) return; const dt = 1 / 60; C.t += dt; C.shotT += dt; const s = C.shots[Math.max(0, C.i)] || {}; const W = innerWidth, Hh = innerHeight;
    const tz = s.cam ? s.cam.z || 1 : 1, tx = s.cam ? s.cam.x || 0 : 0; C.cam.z += (tz - C.cam.z) * 0.04; C.cam.x += (tx - C.cam.x) * 0.04;
    x.save(); x.translate(W / 2, Hh / 2); x.scale(C.cam.z, C.cam.z); x.translate(-W / 2 + C.cam.x * W, -Hh / 2);
    paintCutBg(x, W, Hh, s.bg || 'threshold', C.t); for (const a of s.actors || []) drawActor(x, Object.assign({}, a, { alpha: Math.min(a.alpha == null ? 1 : a.alpha, C.shotT * 2.5) }), W, Hh, C.t);
    x.restore();
    if (s.title) { x.save(); x.globalAlpha = Math.min(1, C.shotT * 1.5); x.textAlign = 'center'; x.font = `700 ${Math.min(42, W * 0.08)}px "Cinzel", sans-serif`; x.fillStyle = '#fff'; x.shadowColor = s.col || '#ff3b5c'; x.shadowBlur = 24; x.fillText(s.title, W / 2, Hh * 0.42); if (s.sub) { x.shadowBlur = 0; x.font = 'italic 500 15px "Spectral", sans-serif'; x.fillStyle = '#d6d2ea'; x.fillText(s.sub, W / 2, Hh * 0.42 + 30); } x.restore(); }
    if (s.text && C.typed < s.text.length) { const before = Math.floor(C.typed); C.typed = Math.min(s.text.length, C.typed + dt * 48); if (Math.floor(C.typed) !== before && before % 2 === 0 && s.text[before] !== ' ') blip(s.who || 'narrator'); $('#cutText').textContent = s.text.slice(0, Math.floor(C.typed)); } else if (s.text && C.shown !== C.i) { C.shown = C.i; $('#cutText').textContent = s.text; }
    $('#cutNext').style.opacity = (!s.text || C.typed >= (s.text || '').length) && !s.choice ? 1 : 0;
    C.raf = requestAnimationFrame(loop); };
  next(); loop();
}
function endScene(silent) { const C = CUT; if (!C) return; CUT = null; cancelAnimationFrame(C.raf); removeEventListener('resize', C.fit); C.el.classList.add('cut-out'); setTimeout(() => C.el.remove(), 350); if (!silent && C.done) C.done(C.picks); }
function blip(who) { if (!SFX.ok || !SFX.ok() || !SFX.osc) return; const f = (VOICES[who] || 200) * (0.92 + Math.random() * 0.16); SFX.osc('square', f, f * 0.94, 0.045, 0.025, { lp: 1800, wet: 0.05 }); }

// ---------------- factions ----------------
const FACTIONS = {
  oath: { n: 'The Lantern Oath', leader: 'warden', col: '#ffc24a', creed: 'Mend the crown. Heal the world. Every lost soul goes home.', likes: 'mercy', perks: ['-8% damage taken', 'Heal 10 after every room', 'Once per expedition, rise again at 40% HP'] },
  choir: { n: 'The Hollow Choir', leader: 'mawra', col: '#d0233a', creed: 'The crown is food. Whoever devours it becomes the new world.', likes: 'slaughter', perks: ['Heal 3% of damage dealt', '+15% damage to bosses', 'Kills heal 3'] },
  covenant: { n: 'The Glass Covenant', leader: 'veyl', col: '#7ff0ff', creed: 'Seal the Veil forever. The dead stay dead and the living stay safe.', likes: 'order', perks: ['+8% crit chance', 'Echo effects deal 20% more', 'Start every fight with a 30 shield'] },
  unbound: { n: 'The Unbound', leader: 'rook', col: '#ff6fd0', creed: 'No crown, no king, no Veil. Break every chain and let souls choose.', likes: 'freedom', perks: ['+8% move speed and dash 20% farther', '+12% damage', '+50% coins from expeditions'] },
};
function rep() { P.rep = P.rep || { oath: 0, choir: 0, covenant: 0, unbound: 0 }; return P.rep; }
function facRank() { if (!P.faction) return 0; const r = rep()[P.faction]; return r >= 40 ? 3 : r >= 15 ? 2 : 1; }
function addRep(f, n, quiet) { const r = rep(); r[f] = Math.max(-50, Math.min(100, (r[f] || 0) + n)); if (!quiet && P.faction === f && n > 0) setTimeout(() => toast(`${FACTIONS[f].n} +${n} reputation`), 700); save(); }
{ const pm = permMods; permMods = function () { const m = pm(); const f = P.faction, k = facRank(); if (!f) return m;
  const add = (key, v) => (m[key] = (m[key] || 0) + v);
  if (f === 'oath') { add('armor', 0.08); if (k >= 2) add('roomHeal', 10); if (k >= 3) add('revive', 1); }
  if (f === 'choir') { add('lifesteal', 0.03); if (k >= 2) add('bossDmg', 0.15); if (k >= 3) add('killHeal', 3); }
  if (f === 'covenant') { add('crit', 0.08); if (k >= 3) add('startShield', 30); }
  if (f === 'unbound') { add('moveSpd', 0.08); add('dodgeDist', 0.2); if (k >= 2) add('dmg', 0.12); }
  return m; }; }
// Covenant rank 2 boosts Echo effects
{ const ch = cHit; cHit = function (e, dmg, elem) { return ch(e, dmg * (P.faction === 'covenant' && facRank() >= 2 ? 1.2 : 1), elem); }; }
{ const ro = runOver; runOver = function (won) { const c0 = P.coins; const r = ro(won); if (P.faction === 'unbound' && facRank() >= 3) { const g = Math.round((P.coins - c0) * 0.5); if (g > 0) { P.coins += g; save(); } } return r; }; }
{ const ab = afterBoss; afterBoss = function (res, id) { if (res.won && P.faction) addRep(P.faction, 3, true); return ab(res, id); }; }

// Faction Hall in the hub
STATIONS.push({ id: 'hall', label: 'Faction Hall', art: 'banners', x: 650, y: 640, r: 26, h: 80, col: '#ffffff' });
STATION_TITLES.hall = 'Faction Hall';
{ const ds = drawStation; drawStation = function (x, s, t) { if (s.art !== 'banners') return ds(x, s, t); x.save(); x.translate(s.x, s.y); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(0, 4, 34, 10, 0, 0, 7); x.fill();
  Object.values(FACTIONS).forEach((F, i) => { const bx = -27 + i * 18, sway = Math.sin(t * 2 + i) * 2; x.fillStyle = '#3a3040'; x.fillRect(bx - 1, -78, 3, 78); x.fillStyle = F.col; x.beginPath(); x.moveTo(bx + 2, -76); x.lineTo(bx + 15 + sway, -74); x.lineTo(bx + 14 + sway, -44); x.lineTo(bx + 8 + sway * 0.6, -50); x.lineTo(bx + 2, -44); x.closePath(); x.fill(); }); x.restore(); }; }
{ const os = openStation; openStation = function (id) { if (id !== 'hall') return os(id); if (!P.faction && !P.metEnvoys) { closeStation(); return envoyScene(); } os('records'); const h = document.querySelector('#scr .ph h2'); if (h) h.textContent = 'Faction Hall'; HUB_TAB = 'hall'; const b = $('#hubBody'); b.innerHTML = ''; hubHall(b); }; }
function hubHall(b) {
  const r = rep(), f = P.faction;
  b.innerHTML = `${f ? `<div class="card fcard" style="--fc:${FACTIONS[f].col}"><div class="eyebrow" style="color:${FACTIONS[f].col}">Your faction · rank ${facRank()} of 3</div><h3>${esc(FACTIONS[f].n)}</h3><p class="quote" style="--rc:${FACTIONS[f].col}">"${esc(FACTIONS[f].creed)}" ${esc(NPCS[FACTIONS[f].leader].n)}</p>
    <ul class="reqs">${FACTIONS[f].perks.map((t, i) => `<li class="${facRank() > i ? 'ok' : ''}">${facRank() > i ? '✓' : '○'} Rank ${i + 1}: ${esc(t)}${i === 1 ? ' (15 reputation)' : i === 2 ? ' (40 reputation)' : ''}</li>`).join('')}</ul></div>` : '<p class="muted">You serve no faction. Choose one to gain its perks and change how the story ends.</p>'}
    <h3 class="h3">Standing</h3>${Object.entries(FACTIONS).map(([k, F]) => `<div class="fbar"><span style="color:${F.col}">${esc(F.n)}</span><div class="lvbar"><i style="width:${Math.max(0, Math.min(100, r[k] || 0))}%;background:${F.col}"></i></div><b>${r[k] || 0}</b></div>`).join('')}
    <p class="fine">Reputation rises when you make choices a faction believes in (sparing or destroying defeated bosses), complete its contracts, and clear acts while sworn to it.</p>
    <h3 class="h3">Mercy</h3><p>Spared: <b>${Object.keys(P.spared || {}).length}</b> · Destroyed: <b>${Object.keys(P.slain || {}).length}</b>. Spared souls fight beside you at the throne. Destroyed ones leave their power with you.</p>
    ${btn('hallEnvoys', f ? 'Speak with the envoys (change faction)' : 'Speak with the envoys', f ? 'btn-ghost wide' : 'btn-pri wide')}`;
  on('hallEnvoys', () => { closeStation(); envoyScene(); });
}
function envoyScene() {
  P.metEnvoys = true; save(); const hero = { k: 'hero', x: 0.5, y: 0.86, s: 0.8, face: -Math.PI / 2 };
  const shots = [
    { bg: 'threshold', title: 'The Four Envoys', sub: 'Every power in the Veil wants the same crown', actors: [] },
    { bg: 'threshold', who: 'warden', speaker: NPCS.warden.n, text: 'The Lantern Oath keeps the old promise. We mend the crown, and every lost soul gets to go home. Even the ones who hurt us.', actors: [{ k: 'npc:warden', x: 0.5, y: 0.7, s: 1.1, glow: '#ffc24a' }, hero], cam: { z: 1.08 } },
    { bg: 'bone', who: 'mawra', speaker: NPCS.mawra.n, text: 'Mend it? Child, the crown is a meal. The Hollow Choir will eat it, and whoever is left standing becomes the new world. Hunger is honest.', actors: [{ k: 'npc:mawra', x: 0.5, y: 0.7, s: 1.1, glow: '#d0233a' }, hero], cam: { z: 1.08 } },
    { bg: 'sanctum', who: 'veyl', speaker: NPCS.veyl.n, text: 'Both of you are sentimental. The Glass Covenant will seal the Veil for good. The dead stay dead. The living stay safe. It is the only sane answer.', actors: [{ k: 'npc:veyl', x: 0.5, y: 0.7, s: 1.1, glow: '#7ff0ff' }, hero], cam: { z: 1.08 } },
    { bg: 'downtown', who: 'rook', speaker: NPCS.rook.n, text: 'And I say no crown, no king, no Veil. The Unbound break chains. Let every soul choose where it goes. Messy? Sure. Free? Absolutely.', actors: [{ k: 'npc:rook', x: 0.5, y: 0.7, s: 1.1, glow: '#ff6fd0' }, hero], cam: { z: 1.08 } },
    { bg: 'threshold', who: 'narrator', speaker: '', text: 'Four voices. One throne. Whoever you stand with will shape what happens when Aurelion finally falls.', actors: [{ k: 'npc:warden', x: 0.2, y: 0.72, s: 0.8 }, { k: 'npc:mawra', x: 0.4, y: 0.72, s: 0.8 }, { k: 'npc:veyl', x: 0.6, y: 0.72, s: 0.8 }, { k: 'npc:rook', x: 0.8, y: 0.72, s: 0.8 }, hero] },
    { bg: 'threshold', speaker: 'Choose your faction', text: '', actors: [{ k: 'npc:warden', x: 0.2, y: 0.72, s: 0.8 }, { k: 'npc:mawra', x: 0.4, y: 0.72, s: 0.8 }, { k: 'npc:veyl', x: 0.6, y: 0.72, s: 0.8 }, { k: 'npc:rook', x: 0.8, y: 0.72, s: 0.8 }],
      choice: Object.entries(FACTIONS).map(([k, F]) => ({ t: F.n, sub: F.perks[0], v: k })).concat([{ t: 'Not yet', sub: 'Decide later at the Faction Hall', v: null }]) },
  ];
  playScene(shots, picks => { const k = picks[0]; if (k) { const prev = P.faction; if (prev && prev !== k) addRep(prev, -15, true); P.faction = k; addRep(k, 5, true); unlockAch && unlockAch('faction'); toast(`You joined ${FACTIONS[k].n}`); } save(); showHub('hall'); });
}
ACHIEVEMENTS.push({ id: 'faction', n: 'Sworn', d: 'Join a faction', sh: 40 });
// the envoys come looking for you at Soul Level 4
{ const sh = showHub; showHub = function (tab) { sh(tab); if (P && !P.faction && !P.metEnvoys && (P.lvl || 1) >= 4 && !tab && !window.__bot) setTimeout(() => { if (E && E.cfg.room === 'hub' && !CUT) envoyScene(); }, 900); }; }

// ---------------- spare or destroy ----------------
const MERCY_LINES = {
  spare: ['I... thank you. I will remember this.', 'Why? ...Fine. I owe you one.', 'Mercy. I had forgotten what it looked like.'],
  slay: ['So this is how it ends.', 'Take it. Take all of it.', 'The Veil will remember what you did.'],
};
{ const ab = afterBoss; afterBoss = function (res, id) {
  const B = BOSSES[id]; if (!res.won || !R || R.act >= 4 || !B || B.trial || B.rival || R.endless) return ab(res, id);
  const area = R.acts[R.act] || B.area, fac = P.faction;
  const hint = k => fac ? (FACTIONS[fac].likes === (k === 'spare' ? 'mercy' : 'slaughter') || (k === 'spare' && fac === 'unbound') || (k === 'slay' && fac === 'covenant') ? ` · ${FACTIONS[fac].n} approves` : '') : '';
  playScene([
    { bg: area, who: 'boss', speaker: B.n, text: (typeof BOSS_LINES !== 'undefined' && BOSS_LINES[id] ? BOSS_LINES[id][2] : 'It is over.'), actors: [{ k: 'boss:' + id, x: 0.66, y: 0.72, s: 0.9, kneel: true, face: Math.PI }, { k: 'hero', x: 0.3, y: 0.8, s: 0.8, face: 0 }], cam: { z: 1.1, x: -0.02 } },
    { bg: area, speaker: 'What do you do?', text: '', actors: [{ k: 'boss:' + id, x: 0.66, y: 0.72, s: 0.9, kneel: true, face: Math.PI }, { k: 'hero', x: 0.3, y: 0.8, s: 0.8, face: 0 }],
      choice: [{ t: 'Spare them', sub: 'They will fight beside you at the throne' + hint('spare'), v: 'spare' }, { t: 'Destroy them', sub: 'Take their power: +1 Echo and 40 shards now' + hint('slay'), v: 'slay' }] },
  ], picks => {
    const k = picks[0] || 'spare'; P.spared = P.spared || {}; P.slain = P.slain || {};
    if (k === 'spare') { P.spared[id] = true; delete P.slain[id]; addRep('oath', 6, true); addRep('unbound', 4, true); addRep('choir', -3, true); toast(`${B.n}: "${pick(MERCY_LINES.spare)}"`); }
    else { P.slain[id] = true; delete P.spared[id]; addRep('choir', 6, true); addRep('covenant', 4, true); addRep('oath', -3, true); R.shards += 40; const u = pick(upgradePool().filter(u => u.r !== 'c')); if (u) applyUpgrade(u); toast(`You take ${B.n}'s power${u ? ': ' + u.n : ''}`); }
    if (fac) { const f = FACTIONS[fac]; const ok = (k === 'spare' && (fac === 'oath' || fac === 'unbound')) || (k === 'slay' && (fac === 'choir' || fac === 'covenant')); if (ok) addRep(fac, 4); }
    save(); ab(res, id);
  });
}; }
// spared souls fight beside you against Aurelion; destroyed ones lend their strength
{ const sb = startBattle; startBattle = function (cfg) { sb(cfg); if (!E || cfg.boss !== 'aurelion' || typeof addAlly !== 'function') return; const sp = Object.keys(P.spared || {}).filter(id => BOSSES[id]).slice(0, 4);
  sp.forEach((id, i) => { const B = BOSSES[id]; addAlly({ kind: 'construct', x: WW / 2 - 150 + i * 100, y: WH - 220, dmg: 14 * E.st.spirit, rate: 0.6, spd: 220, range: 500, col: B.col2 === '#111111' ? '#ffffff' : B.col2, life: 40 }); });
  if (sp.length) setTimeout(() => showCry(sp.map(id => BOSSES[id].n.split(' ')[0]).join(', ') + ' fight beside you'), 1600); }; }
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) { if (E && E.cfg && E.cfg.boss === 'aurelion' && e && e.bid === 'aurelion') base *= 1 + Math.min(8, Object.keys(P.slain || {}).length) * 0.03; return he(e, base, kind, o); }; }

// ---------------- the opening ----------------
{ const isn = introScene; introScene = function () { if (P.sawPrologue) return isn(); const race = P.race;
  playScene([
    { bg: 'throne', title: 'Souls of Destiny', sub: 'Before the Sundering, there was one world', actors: [], sfx: 'roar' },
    { bg: 'throne', who: 'narrator', speaker: '', text: 'The living and the dead once walked side by side. A crown held them in balance, and the one who wore it kept the peace.', actors: [{ k: 'boss:aurelion', x: 0.5, y: 0.68, s: 1.1, face: Math.PI / 2, glow: '#ffc24a' }], cam: { z: 1.05 } },
    { bg: 'throne', who: 'aurelion', speaker: 'Aurelion', text: 'I will not let her go. Not her. Not anyone. If the crown cannot stop death, then I will break it until it does.', actors: [{ k: 'boss:aurelion', x: 0.5, y: 0.68, s: 1.3, face: Math.PI / 2, glow: '#a07bff' }, { k: 'npc:sister', x: 0.78, y: 0.82, s: 0.7, alpha: 0.5 }], cam: { z: 1.2 } },
    { bg: 'throne', who: 'narrator', speaker: '', text: 'The crown shattered. The world broke along the seam. What remained became the Veil, a frayed border of realms where souls get lost.', actors: [{ k: 'boss:aurelion', x: 0.5, y: 0.68, s: 1.3, face: Math.PI / 2, form: true, glow: '#ff3b5c' }], fx: 'flash', cam: { z: 1 } },
    { bg: RACE_ACTS[race] ? RACE_ACTS[race][0] : 'threshold', who: 'narrator', speaker: '', text: RACE_LORE[race], actors: [{ k: 'hero', x: 0.5, y: 0.8, s: 1, face: -Math.PI / 2, glow: RACES[race].col }], cam: { z: 1.1 } },
    { bg: 'threshold', who: 'hero', speaker: P.name, text: 'Then I will go to the throne myself.', actors: [{ k: 'hero', x: 0.5, y: 0.8, s: 1.2, face: -Math.PI / 2, glow: RACES[race].col }], cam: { z: 1.25 } },
  ], () => { P.sawPrologue = true; save(); isn(); });
}; }
// ---------------- act transitions ----------------
{ const cr = chooseRegion; chooseRegion = function (act, cb) { if (!act || !R || R.endless || (R.seenAct || {})[act]) return cr(act, cb); R.seenAct = R.seenAct || {}; R.seenAct[act] = 1;
  playScene([{ bg: R.acts[act - 1] || 'threshold', title: `Act ${act + 1}`, sub: ACT_NAMES[act] || '', actors: [{ k: 'hero', x: 0.5, y: 0.82, s: 0.9, face: -Math.PI / 2 }] }, { bg: R.acts[act - 1] || 'threshold', who: 'narrator', speaker: '', text: ACT_LORE[act] || '', actors: [{ k: 'hero', x: 0.5, y: 0.82, s: 0.9, face: -Math.PI / 2 }] }], () => cr(act, cb)); }; }
// ---------------- the throne ----------------
{ const bi = bossIntro; bossIntro = function (id, go) { if (id !== 'aurelion' || CUT) return bi(id, go); const f = P.faction, L = f ? FACTIONS[f].leader : null;
  const leaderLine = { oath: 'Don\'t kill him unless you have to. Bring him home.', choir: 'Eat it. Eat the crown. It is yours now.', covenant: 'When he falls, seal the throne. No hesitation.', unbound: 'Smash the crown. Smash all of it. Then we\'re free.' };
  playScene([
    { bg: 'throne', title: 'The Shattered Throne', sub: 'The end of the Veil', actors: [{ k: 'boss:aurelion', x: 0.5, y: 0.6, s: 1.2, face: Math.PI / 2, glow: '#a07bff' }] },
    { bg: 'throne', who: 'aurelion', speaker: 'Aurelion', text: 'You came all this way to take her from me too. Everyone does. Every single one of you.', actors: [{ k: 'boss:aurelion', x: 0.62, y: 0.62, s: 1.2, face: Math.PI, glow: '#a07bff' }, { k: 'hero', x: 0.28, y: 0.82, s: 0.9, face: 0 }], cam: { z: 1.1 } },
    ...(L ? [{ bg: 'throne', who: L, speaker: NPCS[L].n, text: leaderLine[f], actors: [{ k: 'npc:' + L, x: 0.3, y: 0.78, s: 0.9, glow: FACTIONS[f].col }, { k: 'boss:aurelion', x: 0.7, y: 0.62, s: 1, face: Math.PI, alpha: 0.6 }] }] : []),
    ...(Object.keys(P.spared || {}).length ? [{ bg: 'throne', who: 'narrator', speaker: '', text: `Behind you, the souls you spared step out of the dark: ${Object.keys(P.spared).slice(0, 4).map(id => BOSSES[id] ? BOSSES[id].n : '').filter(Boolean).join(', ')}.`, actors: Object.keys(P.spared).slice(0, 4).map((id, i) => ({ k: 'boss:' + id, x: 0.2 + i * 0.2, y: 0.8, s: 0.6, face: -Math.PI / 2 })) }] : []),
    { bg: 'throne', who: 'hero', speaker: P.name, text: 'It ends here.', actors: [{ k: 'hero', x: 0.5, y: 0.82, s: 1.2, face: -Math.PI / 2, glow: RACES[P.race].col }], cam: { z: 1.2 } },
  ], () => bi(id, go)); }; }

// ---------------- endings: 4 per race, chosen by your faction; mercy colours the last line ----------------
const ENDINGS_F = {
  oath: { blade: 'You do not kill him. Your blade spirit holds Aurelion still while you set the pieces of the crown back in his hands, one by one, and this time he lets them fit. The Veil softens into dawn. Warden Sorne lights the last lantern at the Spirit Court and finally lets it burn out on its own.', mask: 'The mask falls from your face on the steps of the throne, and Aurelion sees what you really are: something that was lost and came back. He remembers mercy. Together you rebuild the crown, and across the Bone Desert the hungry ones look up at a real sky.', light: 'Every particle of light in the Veil gathers in your hands and you pour it into the broken crown until the cracks glow shut. Aurelion weeps. The Crystal Citadel opens its gates for the first time in centuries, and Archmaster Selene stops keeping her list.', relic: 'You hold out your relic. "Hold onto something," you tell him. "Then let the rest go." He takes it, and with it, takes back the crown. The rain over Downtown stops. Tess says she always knew. She did not.' },
  choir: { blade: 'You cut the crown from his hands and your blade spirit drinks it, every shard, every memory. You are the crown now. The Veil bends to your hunger. Mother Mawra kneels first. Then everyone does.', mask: 'You eat it. All of it. The crown, the throne, the king. The hunger finally stops, because there is nothing left that is not you. The Hollow Choir sings your name across a world that is now your body.', light: 'You absorb the crown\'s light until your Mark burns white. Aurelion fades into you like a dying star. The Choir crowns you with bone and glass, and the light you shine now feeds on everything it touches.', relic: 'Your relic opens like a mouth and swallows the crown. It is heavy, so heavy, and it whispers in Aurelion\'s voice. You carry it anyway. The Choir follows the sound of it wherever you go.' },
  covenant: { blade: 'With the king fallen you drive your blade into the throne and seal it shut. The Veil closes like a wound. The dead stay on their side now. It is quiet. It is safe. Archon Veyl calls it a victory, and you try to believe it.', mask: 'You seal the throne and, with it, the hunger of every Maskborn still wandering the desert. They go still. Peaceful, maybe. The Covenant builds a wall of glass across the world and writes your name on the first pane.', light: 'You weave a seal of pure light across the throne, and the Veil shuts with a sound like a bell. No more souls will be lost. No more will be found either. The Crystal Citadel is the safest place in the world, and the loneliest.', relic: 'You lock the crown inside your relic and give it to Archon Veyl. The Veil seals. Downtown stops flickering. Nothing strange happens anymore, ever, and some nights you miss it.' },
  unbound: { blade: 'You break the crown into a thousand pieces and scatter them into the wind. There is no king now, and no Veil to divide the world. Souls drift wherever they like. It is chaos. It is beautiful. Rook Calloway laughs until he cries.', mask: 'You shatter the crown and every mask in the desert cracks at once. The Maskborn walk free, hungry and confused and choosing for the first time what to become. No one rules them. No one ever will.', light: 'You fire one last arrow through the heart of the crown and it bursts into light that rains across every realm. The Veil tears open. The living and the dead meet again, awkwardly, wonderfully. No one is in charge, and somehow it works.', relic: 'You smash the crown with your relic until there is nothing left to rule with. Every chain in the Veil snaps. The Unbound throw a party on the rooftops that lasts three days. Tess fixes the speakers twice.' },
};
const MERCY_END = { many: 'The souls you spared stand around you at the end, and for once nobody is fighting.', few: 'The ones you destroyed are not here to see it. You carry their power, and their silence.' };
{ const ro = runOver; runOver = function (won) { if (!(won && R && R.act === 4 && !R.endless && !R.sawEnding && P.faction && ENDINGS_F[P.faction])) return ro(won);
  R.sawEnding = true; const f = P.faction, race = P.race, L = FACTIONS[f].leader; P.endings = P.endings || {}; P.endings[race] = (P.endings[race] || 0) + 1; P.endingsF = P.endingsF || {}; P.endingsF[f + ':' + race] = 1; save();
  const ms = Object.keys(P.spared || {}).length, sl = Object.keys(P.slain || {}).length;
  playScene([
    { bg: 'throne', title: { oath: 'The Mended Crown', choir: 'The Hungry Crown', covenant: 'The Sealed World', unbound: 'The Broken Chains' }[f], sub: `${RACES[race].n} ending · ${FACTIONS[f].n}`, col: FACTIONS[f].col, actors: [{ k: 'hero', x: 0.5, y: 0.82, s: 1.1, face: -Math.PI / 2, glow: FACTIONS[f].col }], fx: 'flash' },
    { bg: 'throne', who: 'narrator', speaker: '', text: ENDINGS_F[f][race], actors: [{ k: 'hero', x: 0.35, y: 0.82, s: 1, face: 0, glow: FACTIONS[f].col }, { k: 'npc:' + L, x: 0.68, y: 0.8, s: 0.9, face: Math.PI }] },
    { bg: 'threshold', who: 'narrator', speaker: '', text: ms >= sl ? MERCY_END.many : MERCY_END.few, actors: (ms >= sl ? Object.keys(P.spared || {}) : []).slice(0, 4).map((id, i) => ({ k: 'boss:' + id, x: 0.2 + i * 0.2, y: 0.8, s: 0.6, face: -Math.PI / 2 })).concat([{ k: 'hero', x: 0.5, y: 0.86, s: 0.9, face: -Math.PI / 2 }]) },
    { bg: 'threshold', title: 'Fin', sub: `Endings seen: ${Object.keys(P.endingsF).length} of ${Object.keys(ENDINGS_F).length * 4}`, actors: [] },
  ], () => ro(won)); }; }
// the Lore Stone lists faction endings
{ const hc = hubCodex; hubCodex = function (b) { hc(b); if ((window.CODEX_TAB || 'world') !== 'world') return; b.insertAdjacentHTML('beforeend', `<h3 class="h3">Faction endings · ${Object.keys(P.endingsF || {}).length}/16</h3>` + Object.entries(ENDINGS_F).map(([f, byR]) => Object.keys(byR).map(r => { const seen = (P.endingsF || {})[f + ':' + r]; return `<div class="card lorecard ${seen ? '' : 'locked'}"><h3>${esc(FACTIONS[f].n)} · ${esc(RACES[r].n)}</h3><p class="lore-p small">${seen ? esc(byR[r]) : 'Defeat Aurelion as a ' + esc(RACES[r].n) + ' sworn to ' + esc(FACTIONS[f].n) + '.'}</p></div>`; }).join('')).join('')); }; }
