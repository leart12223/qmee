// ================= COMBAT ENGINE =================
let E = null, R = null;
const WW = 760, WH = 1100;
function runMods() { const m = baseMods(); m.critDmg = 0; m.chain = 0; return m; }
function mergedMods() { const a = permMods(), b = R ? R.mods : null; if (!b) return a; const m = {}; for (const k in a) m[k] = (a[k] || 0) + (b[k] || 0); for (const k in b) if (!(k in m)) m[k] = b[k]; return m; }
function calcStats() {
  const m = mergedMods(), a = k => attrVal(k, R);
  return { m, maxHp: Math.round((80 + a('end') * 8 + m.maxHp) * (1 + m.maxHpPct)), spd: (150 + a('spd') * 6) * (1 + m.moveSpd),
    melee: (1 + (a('str') - 5) * 0.07) * (1 + m.dmg + m.meleeDmg), ranged: (1 + (a('tec') - 5) * 0.05) * (1 + m.dmg + m.rangedDmg),
    spirit: (1 + (a('rei') - 5) * 0.07) * (1 + m.dmg + m.spiritDmg + m.specialDmg), crit: 0.05 + a('tec') * 0.006 + m.crit, critDmg: 1 + m.critDmg,
    atkSpd: (1 + (a('spd') - 5) * 0.03) * (1 + m.atkSpd), resMax: 100 + a('rei') * 4, resRegen: 1 + (a('ctl') - 5) * 0.08 + m.resRegen,
    cdr: clamp(a('ctl') * 0.012 + m.specialCdr, 0, 0.6), armor: clamp(m.armor + (a('end') - 5) * 0.01, 0, 0.75) };
}
function heal(n) { if (E && E.p) { E.p.hp = Math.min(E.p.maxHp, E.p.hp + n); fxText(E.p.x, E.p.y - 26, '+' + Math.round(n), '#5fe08a'); } else if (R) R.hp = Math.min(calcStats().maxHp, R.hp + n); }
// ---------- start ----------
function startBattle(cfg) {
  if (E) { endBattleUI(); E = null; }
  const area = AREAS[cfg.area] || AREAS.rift;
  const st = calcStats();
  E = { cfg, area, st, m: st.m, t: 0, enemies: [], projs: [], zones: [], fx: [], texts: [], props: [], obst: [], walls: [], hazards: [], motes: [], corpses: [], orbs: [],
    wave: 0, waves: cfg.waves || [], pending: 0, spawnQ: [], done: false, paused: false, hitStop: 0, shake: 0, cam: { x: WW / 2, y: WH - 300 }, boss: null, bosses: [],
    joy: { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0 }, keys: {}, btn: { atk: false, blk: false }, dmgTaken: 0, kills: 0, cataT: 8, tick: 0 };
  buildArena(E, area, cfg);
  buildScene(E, cfg.area in THEME ? cfg.area : 'rift');
  const ch = P;
  const p = E.p = { x: WW / 2, y: WH - 160, r: ch.race === 'mask' ? MASK_STAGES[ch.mask.stage].size : 14, vx: 0, vy: 0, face: -Math.PI / 2, hp: 0, maxHp: st.maxHp,
    res: 0, resMax: st.resMax, iframe: 0, dodgeT: 0, dodgeDir: { x: 0, y: -1 }, dodgeMax: 2 + st.m.dodgeCharges + (ch.race === 'relic' && ch.relic.object === 'shoes' ? 1 : 0), dodgeCh: 0, dodgeRech: 0,
    blocking: false, blockT: 0, atkCd: 0, combo: 0, comboT: 0, swing: 0, swingT: 0, spCd: 0, ult: 0, form: null, formT: 0, formMax: 0, still: 0, accel: 0, adapt: {}, lastHit: null,
    devourT: 0, devourTarget: null, buffT: 0, momT: 0, frenzyHits: 0, shots: 0, orbitA: 0, shields: 0, shieldT: 0, moving: false, shotCycle: 0, hp0: 0 };
  p.dodgeCh = p.dodgeMax;
  p.hp = cfg.room === 'practice' ? st.maxHp : R && R.hp != null ? Math.min(R.hp, st.maxHp) : st.maxHp;
  if (R && R.hp == null) R.hp = p.hp;
  p.res = ch.race === 'mask' ? 30 : ch.race === 'relic' ? 20 : p.resMax * 0.6;
  if (R && R.carryUlt) p.ult = R.carryUlt;
  if (ch.race === 'relic' && ch.relic.object === 'necklace') p.shields = 2;
  if (cfg.room === 'hub') { p.x = WW / 2; p.y = 820; }
  if (cfg.boss) spawnBoss(cfg.boss);
  else if (cfg.room !== 'hub') nextWave();
  SFX.init(); SFX.ambient(cfg.area in THEME ? cfg.area : 'rift'); SFX.play(cfg.area in THEME ? cfg.area : 'rift', cfg.room === 'hub' ? 0 : cfg.boss ? 2 : 1, cfg.boss || null);
  setupBattleUI();
  SFX.init();
  E.last = performance.now();
  const loop = now => { if (!E) return; const dt = Math.min(1 / 30, (now - E.last) / 1000); E.last = now; if (!E.paused) step(dt); render(); E.raf = requestAnimationFrame(loop); };
  E.raf = requestAnimationFrame(loop);
}
function buildArena(E, area, cfg) {
  if (cfg.room === 'hub') { hubLayout(E); return; }
  const rng = () => R_();
  const avoid = (x, y, rr) => dist({ x, y }, { x: WW / 2, y: WH - 160 }) < 120 + rr || E.obst.some(o => dist(o, { x, y }) < o.r + rr + 40);
  const nO = cfg.room === 'boss' || cfg.room === 'trial' ? randi(3, 5) : randi(6, 10);
  for (let i = 0; i < nO; i++) { let x, y, r, k = 0; do { r = rand(18, 36); x = rand(70, WW - 70); y = rand(90, WH - 90); k++; } while (avoid(x, y, r) && k < 40); if (k < 40) E.obst.push({ x, y, r, kind: chance(0.5) ? 'pillar' : 'rock' }); }
  const nH = cfg.room === 'practice' ? 1 : randi(2, 4);
  for (let i = 0; i < nH; i++) { let x, y, r, k = 0; do { r = rand(40, 66); x = rand(80, WW - 80); y = rand(120, WH - 260); k++; } while (avoid(x, y, r) && k < 40); if (k < 40) E.hazards.push({ x, y, r, kind: area.hazard }); }
  const nP = Math.round(area.props * (P.race === 'relic' ? 14 : 7));
  const PROP = [['crate', 12, 30], ['barrel', 11, 25], ['lamp', 9, 20], ['stone', 14, 40], ['car', 24, 90]];
  for (let i = 0; i < nP; i++) { let x, y, k = 0; const pk = wpick(PROP, q => (q[0] === 'car' ? 0.4 : 1)); do { x = rand(50, WW - 50); y = rand(80, WH - 80); k++; } while (avoid(x, y, pk[1]) && k < 40); if (k < 40) E.props.push({ x, y, r: pk[1], kind: pk[0], hp: pk[2], maxHp: pk[2], base: { x, y } }); }
  const nM = Math.round(area.motes * 7);
  for (let i = 0; i < nM; i++) E.motes.push({ x: rand(60, WW - 60), y: rand(80, WH - 80), v: 1, t: rand(0, 6) });
  function R_() { return Math.random(); }
}
// ---------- spawning ----------
function actScale() { const a = R ? R.act : 0, rank = R ? R.rank || 0 : 0, w = E.cfg.endlessWave || 0; return { hp: 1 + a * 0.42 + rank * 0.25 + w * 0.09, dmg: 1 + a * 0.24 + rank * 0.15 + w * 0.045 }; }
function spawnEnemy(t, o = {}) {
  const T = ENEMY_T[t], A = E.area.en[t] || ['Shade', '#aaa'], sc = actScale();
  let x = o.x, y = o.y;
  if (x == null) { let k = 0; do { x = rand(60, WW - 60); y = rand(70, WH * 0.55); k++; } while ((dist({ x, y }, E.p) < 260 || E.obst.some(q => dist(q, { x, y }) < q.r + 24)) && k < 30); }
  const elite = !!o.elite, mods = o.mods || [];
  const e = { id: Math.random(), t, x, y, r: T.r * (elite ? 1.3 : 1) * (mods.includes('giant') ? 1.35 : 1), hp: 0, maxHp: T.hp * sc.hp * (elite ? 3.2 : 1) * (mods.includes('giant') ? 1.6 : 1), spd: T.spd * (mods.includes('hasted') ? 1.4 : 1),
    dmg: T.dmg * sc.dmg * (elite ? 1.4 : 1), ai: T.ai, reach: T.reach || 0, range: T.range || 0, wind: T.wind, cdMax: T.cd, cd: rand(0.4, 1.4), state: 'move', st: {}, kb: { x: 0, y: 0 }, face: 0,
    col: elite ? shade(A[1], -0.15) : A[1], name: (elite ? 'Elite ' : '') + A[0], elite, mods, gold: T.gold * (elite ? 4 : 1), spawnT: 0.55, flash: 0, shield: mods.includes('shielded') ? 1 : 0 };
  e.hp = e.maxHp; if (e.shield) e.shieldHp = e.maxHp * 0.4;
  E.enemies.push(e); return e;
}
function nextWave() {
  const cfg = E.cfg;
  if (cfg.room === 'endless') { E.wave++; const list = cfg.waveGen(E.wave); list.forEach((w, i) => E.spawnQ.push({ at: E.t + i * 0.18, w })); if (cfg.onWaveStart) cfg.onWaveStart(E.wave); return; }
  if (E.wave >= E.waves.length) return;
  const list = E.waves[E.wave]; E.wave++;
  list.forEach((w, i) => E.spawnQ.push({ at: E.t + i * 0.15, w }));
}
function spawnBoss(id, extra = {}) {
  const B = BOSSES[id], sc = R && !B.trial ? 1 + (R.rank || 0) * 0.25 : 1, wsc = E.cfg.endlessWave ? 1 + E.cfg.endlessWave * 0.05 : 1;
  const mk = (ox, col, col2) => { const b = { id: Math.random(), t: 'boss', bid: id, boss: true, kind: B.kind, x: WW / 2 + ox, y: 260, r: B.r, hp: 0, maxHp: B.hp * sc * wsc * (B.twin ? 0.55 : 1), spd: B.spd, dmg: (14 + (R ? R.act : 0) * 5) * (1 + (R ? R.rank || 0 : 0) * 0.15) * (B.trial || B.rare ? 1.35 : 1) * wsc,
    col: col || B.col, col2: col2 || B.col2, name: B.n, st: {}, kb: { x: 0, y: 0 }, face: Math.PI / 2, phase: 0, state: 'idle', stT: 1.2, seq: [], move: null, inv: 0, flash: 0, spawnT: 0, shieldT: 0, transformed: false };
    b.hp = b.maxHp; E.enemies.push(b); E.bosses.push(b); return b; };
  if (B.twin) { mk(-90); mk(90, '#ffd23f', '#2a3a5a'); } else mk(0);
  E.boss = E.bosses[0]; E.bossStart = E.t;
}
// ---------- input ----------
function setupBattleUI() {
  const L = $('#battle'); L.hidden = false;
  const race = P.race, spN = specialName(), ultN = ultName();
  if (E.cfg.room === 'hub') { $('#bBtns').innerHTML = `<button class="cb cb-dg" id="cbDg"><span>Dodge</span><i></i></button><button class="cb cb-atk cb-use" id="cbAtk"><span>Use</span></button>`; }
  else $('#bBtns').innerHTML = `<button class="cb cb-ult" id="cbUlt"><span>${esc(ultN)}</span><i></i></button><button class="cb cb-sp" id="cbSp"><span>${esc(spN)}</span><i></i></button>
<button class="cb cb-dg" id="cbDg"><span>Dash</span><i></i></button><button class="cb cb-atk" id="cbAtk"><span>Attack</span></button>`;
  const hold = (id, on, off) => { const b = $(id); b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); SFX.init(); on(); b.classList.add('dn'); try { b.setPointerCapture(e.pointerId); } catch (_) {} }; b.onpointerup = b.onpointercancel = e => { e.preventDefault(); b.classList.remove('dn'); off && off(); }; };
  if (E.cfg.room === 'hub') { hold('#cbAtk', () => useStation()); hold('#cbDg', () => dodge()); }
  else {
  hold('#cbAtk', () => (E.btn.atk = true), () => (E.btn.atk = false));
  hold('#cbDg', () => dodge());
  hold('#cbSp', () => special());
  hold('#cbUlt', () => ultimate()); }
  const cv = $('#bcv');
  cv.onpointerdown = e => { if (E.joy.on) return; const r = cv.getBoundingClientRect(); if (e.clientX - r.left > r.width * 0.62) return; E.joy = { on: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }; try { cv.setPointerCapture(e.pointerId); } catch (_) {} };
  cv.onpointermove = e => { if (!E.joy.on || e.pointerId !== E.joy.id) return; let dx = e.clientX - E.joy.ox, dy = e.clientY - E.joy.oy; const d = Math.hypot(dx, dy), mx = 52; if (d > mx) { dx = dx / d * mx; dy = dy / d * mx; } E.joy.x = dx / mx; E.joy.y = dy / mx; };
  cv.onpointerup = cv.onpointercancel = e => { if (e.pointerId === E.joy.id) E.joy = { on: false }; };
  $('#bPause').onclick = () => (E.cfg.room === 'hub' ? openStation('settings') : openPause());
  const fit = () => { const dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; E.dpr = dpr; E.scale = (innerWidth / 340) * dpr; };
  fit(); E.fit = fit; addEventListener('resize', fit);
  E.kd = e => { E.keys[e.key.toLowerCase()] = true; const k = e.key.toLowerCase(); if (k === 'j') E.btn.atk = true; if (k === 'k') special(); if (k === ' ') dodge(); if (k === 'u') ultimate(); };
  E.ku = e => { const k = e.key.toLowerCase(); E.keys[k] = false; if (k === 'j') E.btn.atk = false; };
  addEventListener('keydown', E.kd); addEventListener('keyup', E.ku);
}
function specialName() { const s = P.special; if (P.race === 'mask') return 'Devour / ' + SPECIALS.mask[s]; return SPECIALS[P.race][s] || 'Special'; }
function ultName() {
  if (P.race === 'blade') return P.blade.stage >= 2 ? 'Ascension' : P.blade.stage >= 1 ? 'Unsheathe' : 'Spirit Burst';
  if (P.race === 'mask') return P.mask.stage >= 5 ? (P.mask.eclipse ? 'Eclipse' : 'Release') : 'Rampage';
  if (P.race === 'light') return P.light.stage >= 2 ? 'Halcyon' : 'Rain of Light';
  return P.relic.stage >= 3 ? 'Total Bond' : P.relic.stage >= 2 ? 'Overbind' : 'Bringer Burst';
}
function endBattleUI() { if (!E) return; SFX.music(false); cancelAnimationFrame(E.raf); removeEventListener('resize', E.fit); removeEventListener('keydown', E.kd); removeEventListener('keyup', E.ku); $('#battle').hidden = true; }
// ---------- helpers ----------
function fxText(x, y, t, col, big) { if (!E) return; if (E.texts.length > 46) E.texts.shift(); const life = big ? 1.05 : 0.75; E.texts.push({ x: x + rand(-6, 6), y, t, col, life, max: life, big, vx: rand(-18, 18), vy: big ? -92 : -64, crit: big && typeof t === 'string' && t.endsWith('!') }); }
function fxBurst(x, y, col, n = 10, sp = 160, life = 0.45, size = 3) { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), s = rand(sp * 0.3, sp); E.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, col, size }); } }
function fxRing(x, y, r, col, life = 0.35, w = 3) { E.fx.push({ ring: true, x, y, r0: 4, r, col, life, max: life, w }); }
function fxArc(x, y, ang, arc, range, col, life = 0.22) { E.fx.push({ arc: true, x, y, ang, a: arc, range: range * 1.1, col, life, max: life }); trailFx(x + Math.cos(ang) * range * 0.7, y + Math.sin(ang) * range * 0.7); }
const HERO_S = 1.35;
function trailFx(x0, y0) { const c = P && P.cos && P.cos.trail && cosById(P.cos.trail); if (!c || !E) return; for (let i = 0; i < 3; i++) E.fx.push({ wisp: true, x: x0 + rand(-6, 6), y: y0 + rand(-6, 6), vx: rand(-20, 20), vy: c.style === 'ember' ? rand(-60, -20) : rand(-20, 30), life: 0.5, max: 0.6, col: c.style === 'spark' ? pick(['#fff36b', '#ffffff']) : c.style === 'star' ? pick(['#bfe8ff', '#ffffff', '#ffd36b']) : c.col, size: c.style === 'petal' ? 3 : 2 }); }
function fxLine(x, y, x2, y2, col, w = 3, life = 0.15) { E.fx.push({ line: true, x, y, x2, y2, col, w, life, max: life }); }
function nearestEnemy(x, y, maxD = 9999, filt) { let best = null, bd = maxD; for (const e of E.enemies) { if (e.hp <= 0 || e.spawnT > 0 || e.t === 'decoy' || e.hidden || (filt && !filt(e))) continue; const d = dist(e, { x, y }) - e.r; if (d < bd) { bd = d; best = e; } } return best; }
function collideCircle(o, r) {
  o.x = clamp(o.x, r + 12, WW - r - 12); o.y = clamp(o.y, r + 12, WH - r - 12);
  for (const q of E.obst.concat(E.walls)) { const d = dist(o, q), m = q.r + r; if (d < m && d > 0) { o.x = q.x + (o.x - q.x) / d * m; o.y = q.y + (o.y - q.y) / d * m; } }
  for (const q of E.props) { if (q.lift) continue; const d = dist(o, q), m = q.r + r; if (d < m && d > 0) { o.x = q.x + (o.x - q.x) / d * m; o.y = q.y + (o.y - q.y) / d * m; } }
  if (E.decor) for (const q of E.decor) { if (!q.r || q.floor) continue; const d = dist(o, q), m = q.r + r; if (d < m && d > 0) { o.x = q.x + (o.x - q.x) / d * m; o.y = q.y + (o.y - q.y) / d * m; } }
}
const blocked = (x, y) => E.obst.some(q => dist(q, { x, y }) < q.r) || E.walls.some(q => dist(q, { x, y }) < q.r);
function inHazard(o) { return E.hazards.find(h => dist(h, o) < h.r); }
// ---------- damage to enemies ----------
function hitEnemy(e, base, kind, o = {}) {
  if (!e || e.hp <= 0 || e.spawnT > 0) return 0;
  if (e.t === 'decoy') return 0;
  if (e.inv > 0) { fxText(e.x, e.y - e.r, 'IMMUNE', '#aaa'); return 0; }
  const p = E.p, m = E.m, st = E.st;
  let mul = kind === 'melee' ? st.melee : kind === 'ranged' ? st.ranged : st.spirit;
  let crit = st.crit + (e.hp < e.maxHp * 0.5 ? m.woundCrit + (hasFlag('echo') ? 0.08 : 0) : 0);
  if (e.st.mark > 0 && P.race === 'relic' && P.relic.object === 'glasses') crit = 1;
  if (P.race === 'light' && P.light.mark === 'prob') crit += 0;
  const isCrit = !o.noCrit && (o.crit || p.flashT > 0 || chance(crit));
  let d = base * mul * (isCrit ? st.critDmg + (P.race === 'light' && P.light.mark === 'prob' ? 1.5 : 0) : (P.race === 'light' && P.light.mark === 'prob' ? 0.85 : 1));
  if (m.execute && e.hp < e.maxHp * 0.25) d *= 2;
  if (m.shatter && e.st.frozen > 0) d *= 3;
  if (E.form === 'ascend' && P.blade.element === 'ice' && e.st.frozen > 0) d *= 3;
  if (e.st.shock > 0) d *= 1.15;
  if (p.buffT > 0) d *= 1.25;
  if (P.race === 'mask' && p.res >= 80) d *= 1.15;
  if (e.boss && e.puppets && e.puppets.some(q => q.hp > 0)) d *= 0.5;
  if (P.race === 'light' && hasFlag('zone') && p.still > 1) d *= 1.2;
  if (o.far && m.farDmg) d *= 1 + m.farDmg;
  if (p.form) d *= formDmgMul();
  if (e.boss && e.shieldT > 0) d *= 0.2;
  if (e.shield && e.shieldHp > 0) { const take = Math.min(e.shieldHp, d); e.shieldHp -= take; d -= take * 0.8; if (e.shieldHp <= 0) { e.shield = 0; fxRing(e.x, e.y, e.r + 12, '#a0dcff'); } }
  d = Math.max(1, d);
  e.hp -= d; e.flash = 0.1; e.hitT = 0.12;
  { const a = Math.atan2(e.y - E.p.y, e.x - E.p.x); for (let i = 0; i < (isCrit ? 7 : 4); i++) { const sa = a + rand(-0.6, 0.6), sp = rand(180, 380); E.fx.push({ spark: true, x: e.x, y: e.y, vx: Math.cos(sa) * sp, vy: Math.sin(sa) * sp, life: 0.18, max: 0.18, col: isCrit ? '#ffd23f' : '#ffffff' }); } if (isCrit) { E.zoomP = 0.07; fxRing(e.x, e.y, e.r + 18, '#ffd23f', 0.18, 2); } }
  if (o.kb && !e.boss) { const a = o.ang != null ? o.ang : Math.atan2(e.y - p.y, e.x - p.x); e.kb.x += Math.cos(a) * o.kb; e.kb.y += Math.sin(a) * o.kb; }
  fxText(e.x, e.y - e.r - 4, Math.round(d) + (isCrit ? '!' : ''), isCrit ? '#ffd23f' : '#fff', isCrit);
  if (o.sfx !== false) { SFX.hit(isCrit || kind === 'spirit'); if (isCrit) SFX.crit(); }
  if (!o.noGain) {
    p.ult = Math.min(100, p.ult + (d * 0.09 + 0.6) * (1 + m.ultGain) * (p.form ? 0.25 : 1));
    if (m.lifesteal) heal(d * m.lifesteal);
    const rg = (1 + m.resGain);
    if (P.race === 'mask') p.res = Math.min(p.resMax, p.res + 4 * rg);
    if (P.race === 'relic') p.res = Math.min(p.resMax, p.res + (P.relic.object === 'sword' || P.relic.object === 'glasses' ? 2.6 : 4) * rg);
    if (P.race === 'blade') p.res = Math.min(p.resMax, p.res + 1.2 * rg);
    if (P.race === 'light' && P.light.mark === 'accel') p.accel = Math.min(15, p.accel + 1);
  }
  // statuses
  if (!o.noStatus) {
    if (chance(m.burn)) applySt(e, 'burn'); if (chance(m.chill)) applySt(e, 'chill'); if (chance(m.shock)) applySt(e, 'shock'); if (chance(m.bleed)) applySt(e, 'bleed');
    if (o.elem) applySt(e, o.elem);
    if (P.race === 'blade' && !E.p.form && m.sealedElem && chance(m.sealedElem)) applySt(e, ELEMENTS[P.blade.element].st);
  }
  E.hitStop = Math.max(E.hitStop, isCrit ? 0.045 : 0.02);
  if (e.hp <= 0) killEnemy(e);
  return d;
}
function applySt(e, s, pow = 1) {
  const st = e.st;
  switch (s) {
    case 'burn': st.burn = { t: 3, stk: Math.min(6, ((st.burn && st.burn.stk) || 0) + 1) }; break;
    case 'bleed': st.bleed = { t: 4, stk: Math.min(8, ((st.bleed && st.bleed.stk) || 0) + 1) };
      if (E.m.hemo && st.bleed.stk >= 5) { st.bleed = null; const dd = 12 * 5; fxBurst(e.x, e.y, '#d0233a', 16); setTimeout(() => E && hitEnemy(e, dd, 'spirit', { noStatus: true, crit: true }), 0); } break;
    case 'chill': st.chill = (st.chill || 0) + 1; st.chillT = 3; if (st.chill >= 3) { st.chill = 0; st.frozen = e.boss ? 0.6 : 1.4; fxRing(e.x, e.y, e.r + 10, '#cff6ff'); } break;
    case 'shock': st.shock = 2.5; { const n = 1 + E.m.chain; let from = e; const hit = new Set([e]);
      for (let i = 0; i < n; i++) { const nx = nearestEnemy(from.x, from.y, 140, q => !hit.has(q)); if (!nx) break; hit.add(nx); fxLine(from.x, from.y, nx.x, nx.y, '#fff36b', 2, 0.18); nx.st.shock = 2.5; const f = nx; setTimeout(() => E && hitEnemy(f, 7, 'spirit', { noStatus: true, sfx: false, noGain: true }), 0); from = nx; } } break;
    case 'pull': st.pull = { x: E.p.x, y: E.p.y, t: 0.4 }; break;
    case 'blind': st.blind = 2.5; break;
    case 'rift': { const f = e; setTimeout(() => { if (E && f.hp > 0) { fxLine(f.x - 18, f.y - 18, f.x + 18, f.y + 18, '#4fd2c8', 3, 0.2); hitEnemy(f, 10, 'spirit', { noStatus: true, sfx: false }); } }, 450); } break;
    case 'slow': st.slow = 2; break;
    case 'confuse': if (!e.boss) st.confuse = 1.8; else st.slow = 1; break;
    case 'stagger': st.stun = e.boss ? 0.15 : 0.6; e.state = 'move'; break;
    case 'push': { const a = Math.atan2(e.y - E.p.y, e.x - E.p.x); if (!e.boss) { e.kb.x += Math.cos(a) * 260; e.kb.y += Math.sin(a) * 260; } } break;
    case 'root': st.root = e.boss ? 0.4 : 1.4; break;
    case 'pierce': break;
    case 'mark': st.mark = 4; break;
  }
}
function killEnemy(e) {
  e.hp = 0; const p = E.p, m = E.m;
  E.kills++; if (R) R.kills++;
  if (!e.boss && e.t !== 'clone' && e.t !== 'dummy') { const g = Math.round(e.gold * (1 + m.gold) * rand(0.8, 1.2)); if (R) R.gold += g; P.stats.kills++; if (P.stats.kills >= 500) unlockAch('kills500'); unlockAch('first'); }
  fxBurst(e.x, e.y, e.col, e.boss ? 40 : 10, e.boss ? 300 : 140, 0.5, e.boss ? 5 : 3); SFX.kill();
  (E.dying = E.dying || []).push({ e: Object.assign({}, e, { st: {}, flash: 0 }), t: 0.55 });
  for (let i = 0; i < (e.boss ? 30 : 8); i++) E.fx.push({ wisp: true, x: e.x + rand(-e.r, e.r), y: e.y + rand(-e.r, e.r * 0.5), vx: rand(-15, 15), vy: rand(-90, -40), life: rand(0.7, 1.2), max: 1.2, col: e.col, size: rand(2, 4) });
  if (m.killHeal) heal(m.killHeal);
  if (m.explodeOnKill) blast(e.x, e.y, 70, m.explodeOnKill, '#ff9b5a', 'spirit');
  if (m.overload && e.st.shock > 0) blast(e.x, e.y, 80, 26, '#fff36b', 'spirit');
  if (e.mods && e.mods.includes('volatile')) { E.zones.push({ kind: 'circle', x: e.x, y: e.y, r: 70, delay: 0.7, d0: 0.7, dmg: e.dmg, from: 'e', col: '#ff5470' }); }
  if ((m.wildfire || (E.p.form === 'ascend' && P.blade.element === 'fire')) && e.st.burn) for (const q of E.enemies) if (q !== e && q.hp > 0 && dist(q, e) < 110) applySt(q, 'burn');
  if (m.momentum) p.momT = 3;
  if (m.ultExtend && p.form) p.formT = Math.min(p.formMax + 6, p.formT + 1);
  if (P.race === 'mask' && !e.boss) E.corpses.push({ x: e.x, y: e.y, r: e.r, t: 6, col: e.col, elite: e.elite });
  if (P.race === 'light') { for (let i = 0; i < (e.elite ? 4 : 1); i++) E.motes.push({ x: e.x + rand(-20, 20), y: e.y + rand(-20, 20), v: 0.6, t: 0, drop: true }); }
  if (P.race === 'relic' && m.killProp && !e.boss) E.props.push({ x: e.x, y: e.y, r: 9, kind: 'shard', hp: 10, maxHp: 10, temp: 12 });
  if (e.boss && e.bid) onBossDown(e);
}
function blast(x, y, r, dmg, col, kind = 'spirit', from = 'p') {
  fxRing(x, y, r, col, 0.35, 4); fxBurst(x, y, col, 10, 200);
  if (from === 'p') { for (const q of E.enemies.slice()) if (q.hp > 0 && dist(q, { x, y }) < r + q.r) hitEnemy(q, dmg, kind, { noGain: false, sfx: false, kb: 120, ang: Math.atan2(q.y - y, q.x - x) }); }
  else if (dist(E.p, { x, y }) < r + E.p.r) hurtPlayer(dmg, null, { x, y });
  SFX.boom();
}
// ---------- player damage ----------
function hurtPlayer(d, src, srcPos, o = {}) {
  const p = E.p, m = E.m;
  if (E.cfg.room === 'practice') d = 0;
  if (p.hp <= 0 || E.done) return;
  if (p.dodgeT > 0 || p.iframe > 0) { if (p.dodgeStart != null && E.t - p.dodgeStart < 0.22 + m.parryWindow && !p.flashed && !o.hazard) perfectDodge(src, o); return; }
  if (p.shields > 0 && !o.unblockable) { p.shields--; p.shieldT = 4; fxRing(p.x, p.y, 24, P.relic.col); p.iframe = 0.3; return; }
  d *= (1 - E.st.armor) * (1 + m.frail);
  if (p.form && m.formArmor) d *= 1 - m.formArmor;
  if (p.form === 'over' || p.form === 'total') d *= 0.8;
  if (P.race === 'light' && P.light.mark === 'adapt' && src) { const k = src.t; const n = p.adapt[k] || 0; d *= n === 0 ? 1.25 : Math.max(0.5, 1 - n * 0.1); p.adapt[k] = n + 1; }
  if (P.race === 'light' && P.light.mark === 'accel') p.accel = 0;
  d = Math.max(1, Math.round(d));
  p.hp -= d; E.dmgTaken += d; p.iframe = 0.45; p.hurtT = 0.25; E.shake = Math.min(10, E.shake + 4 + d * 0.15); SFX.hurt();
  fxText(p.x, p.y - 28, '-' + d, '#ff5470', d > 20);
  p.ult = Math.min(100, p.ult + d * 0.25 * (1 + m.ultGain));
  if (m.thorns && src && src.hp > 0) hitEnemy(src, m.thorns, 'spirit', { noGain: true, sfx: false });
  if (P.race === 'mask' && P.mask.mutations.includes('barbs') && src && src.hp > 0) hitEnemy(src, d * 0.3 + 4, 'melee', { noGain: true, sfx: false });
  if (P.race === 'mask' && P.mask.mutations.includes('acid')) for (const q of E.enemies) if (q.hp > 0 && dist(q, p) < 80) applySt(q, 'burn');
  if (p.hp <= 0) {
    if (R && E.m.revive && !R.revived) { R.revived = true; p.hp = Math.round(p.maxHp * 0.4); p.iframe = 2; fxRing(p.x, p.y, 120, '#ffc24a', 0.6, 6); fxText(p.x, p.y - 40, 'PHOENIX EMBER', '#ffc24a', true); return; }
    p.hp = 0; endBattle(false);
  }
}
// ---------- player actions ----------
function aimTarget(range) { const p = E.p; const e = nearestEnemy(p.x, p.y, range); if (e) { p.face = Math.atan2(e.y - p.y, e.x - p.x); } return e; }
function formDmgMul() { const f = E.p.form, m = E.m; if (f === 'unsheathe') return 1.15; if (f === 'ascend') return 1.45; if (f === 'rampage') return 1.4; if (f === 'release') return 1.45 + m.formPower + (P.mask.eclipse ? 0.3 : 0); if (f === 'halcyon') return 1.35; if (f === 'over') return 1.3; if (f === 'total') return 1.55; return 1; }
function attack() {
  const p = E.p; if (p.atkCd > 0 || p.devourT > 0 || p.stunT > 0) return;
  if (p.dodgeT > 0 || (p.dodgeEnd != null && E.t - p.dodgeEnd < 0.2 && !p.dashStruck)) { dashStrike(); return; }
  const race = P.race, st = E.st, m = E.m;
  let spdMul = st.atkSpd * (1 + (p.accel || 0) * 0.04) * (p.form === 'release' && P.mask.form === 'panther' ? 1.25 : 1) * (p.form === 'ascend' && P.blade.element === 'time' ? 1.2 : 1);
  if (race === 'blade') {
    const rel = p.form === 'unsheathe' || p.form === 'ascend', S = rel ? BLADE_SHAPES[P.blade.shape] : BLADE_SHAPES.longblade, el = ELEMENTS[P.blade.element];
    const tgt = aimTarget(S.range + 70);
    p.combo = p.comboT > 0 ? (p.combo + 1) % 3 : 0; p.comboT = 0.75;
    const fin = p.combo === 2, arc = S.arc * (fin ? 1.25 : 1), range = S.range * (fin ? 1.15 : 1) * (p.form === 'ascend' ? 1.25 : 1);
    if (tgt && dist(tgt, p) > range * 0.6) { p.x += Math.cos(p.face) * 16; p.y += Math.sin(p.face) * 16; }
    const col = rel ? el.col : '#e8eef8';
    for (let h = 0; h < S.hits; h++) setTimeout(() => { if (!E) return; meleeArc(p.face + (h ? 0.25 : 0), arc, range, 12 * S.dmg * (fin ? 1.45 : 1), { elem: rel ? el.st : null, kb: fin ? 160 : 60, col }); if (p.form === 'ascend') ascendOnSwing(); if (E.p.form === 'ascend' && P.blade.element === 'shadow') setTimeout(() => E && meleeArc(p.face, arc, range, 7 * S.dmg, { elem: 'blind', col: '#6b5a8a' }), 120); }, h * 90);
    p.swingT = 0.16; p.swing = fin ? 1.4 : 1;
    if ((fin && m.wave3) || (S.wave && fin) || (hasFlag('wave4') && (p.shots = (p.shots || 0) + 1) % 4 === 0)) fireShot(p.face, { dmg: 14, spd: 420, r: 10, kind: 'crescent', col, pierce: 6, life: 0.6, kindDmg: 'spirit', elem: rel ? el.st : null });
    if (p.form === 'ascend' && P.blade.element === 'energy') fireShot(p.face, { dmg: 10, spd: 560, r: 8, kind: 'crescent', col: el.col, pierce: 8, life: 0.7, kindDmg: 'spirit' });
    p.atkCd = 0.36 / (S.rate * spdMul); SFX.blade(); return;
  }
  if (race === 'mask') {
    if (p.form === 'release') { releaseAttack(spdMul); return; }
    const stg = P.mask.stage, reach = (stg === 2 ? 66 : 48) * (1 + m.clawReach);
    aimTarget(reach + 60);
    p.combo = (p.combo + 1) % 3; const bite = p.combo === 2;
    const dmg = (bite ? 13 : 8) * (stg === 2 ? 1.5 : 1) * (P.mask.path === 'brute' ? 1.2 : 1);
    const hits = meleeArc(p.face, bite ? 1.3 : 2.1, reach, dmg, { kb: P.mask.path === 'brute' ? 200 : 60, col: bite ? '#ff5470' : '#f4f1e8', bleed: bite });
    if (bite && hits) { heal((3 + m.biteHeal * 3) * (hasFlag('frenzy') ? 2 : 1)); p.res = Math.min(p.resMax, p.res + 6); }
    if (bite && hasFlag('frenzy') && hits) meleeArc(p.face, 1, reach, 10, { col: '#ff5470' });
    p.swingT = 0.12; p.swing = 1;
    p.atkCd = (P.mask.path === 'swift' ? 0.22 : 0.28) / spdMul * (stg === 2 ? 1.35 : 1); SFX.claw(); return;
  }
  if (race === 'light') {
    const W = LIGHT_WEAPONS[P.light.weapon], range = W.range * (1 + m.range);
    const tgt = aimTarget(range);
    if (W.melee) { meleeArc(p.face, 2.0, 62, W.dmg * 0.9, { col: P.light.col, kindDmg: 'ranged' }); fireShot(p.face, { dmg: W.dmg * 0.6, spd: W.spd, r: 7, kind: 'crescent', col: P.light.col, life: W.range / W.spd, pierce: W.pierce + m.pierce }); p.swingT = 0.14; p.swing = 1;  SFX.blade(); }
    else {
      p.shots++; const mode = P.light.fire; let n = 1 + m.projectiles, dm = 1;
      if (mode === 'split') { n += 2; dm = 0.55; } if (hasFlag('split5') && p.shots % 5 === 0) n += 2;
      const spread = (W.spread || 0) + (n > 1 ? 0.14 : 0);
      for (let i = 0; i < n; i++) { const a = p.face + (i - (n - 1) / 2) * spread + (W.spread ? rand(-W.spread, W.spread) * 0.5 : 0);
        const fire = () => E && fireShot(a, { dmg: W.dmg * dm, spd: W.spd * (mode === 'homing' ? 0.55 : 1), r: P.light.weapon === 'cannon' ? 7 : 5, kind: P.light.shape.toLowerCase(), col: P.light.col, life: range / W.spd * (mode === 'homing' ? 1.8 : 1), pierce: W.pierce + m.pierce, homing: mode === 'homing', kindDmg: 'ranged', prism: P.light.mark === 'element', boom: m.shotBoom });
        fire(); if (mode === 'burst') setTimeout(fire, 90); }
      SFX.shoot(P.light.weapon);
    }
    p.atkCd = 1 / (W.rate * spdMul); return;
  }
  if (race === 'relic') {
    const R_ = P.relic, o = R_.object, res = p.res;
    if (RELICS[o].atk === 'ranged') {
      aimTarget(380);
      if (o === 'ring') fireShot(p.face, { dmg: 9, spd: 520, r: 6, kind: 'debris', col: '#9aa3b5', life: 0.75, kindDmg: 'ranged' });
      if (o === 'phone') { fireShot(p.face, { dmg: 7, spd: 380, r: 9, kind: 'pulse', col: R_.col, life: 0.85, pierce: 3, kindDmg: 'ranged' }); }
      if (o === 'glasses') { const t = nearestEnemy(p.x, p.y, 380); if (t) applySt(t, 'mark'); fireShot(p.face, { dmg: 8, spd: 700, r: 4, kind: 'needle', col: R_.col, life: 0.6, kindDmg: 'ranged' }); }
      SFX.shoot(); p.atkCd = (o === 'phone' ? 0.42 : 0.3) / spdMul;
    } else {
      const reach = o === 'sword' ? 60 + res * 0.4 : o === 'watch' ? 40 : o === 'bracelet' ? 50 : 46;
      aimTarget(reach + 70);
      p.combo = (p.combo + 1) % 3;
      const dmg = o === 'bracelet' ? 16 : o === 'sword' ? 12 : o === 'shoes' ? 7 : o === 'necklace' ? 8 : 10;
      meleeArc(p.face, o === 'sword' ? 2 : 1.6, reach, dmg, { col: constructCol(R_.construct, R_.col), kb: o === 'bracelet' ? 220 : 70, kindDmg: 'melee' });
      if (o === 'bracelet' && p.combo === 2) { const fx_ = p.x + Math.cos(p.face) * 50, fy = p.y + Math.sin(p.face) * 50; blast(fx_, fy, 60, 10, R_.col); }
      if (p.form === 'over' || p.form === 'total') fireShot(p.face, { dmg: 9, spd: 500, r: 7, kind: 'debris', col: R_.col, life: 0.5, kindDmg: 'spirit', pierce: 2 });
      p.swingT = 0.13; p.swing = 1; SFX.punch();
      p.atkCd = (o === 'bracelet' ? 0.5 : o === 'shoes' ? 0.2 : o === 'watch' ? 0.24 : 0.32) / spdMul;
    }
  }
}
function meleeArc(ang, arc, range, dmg, o = {}) {
  const p = E.p; let hits = 0;
  fxArc(p.x, p.y, ang, arc, range, o.col || '#fff');
  for (const e of E.enemies.slice()) {
    if (e.hp <= 0 || e.spawnT > 0) continue;
    const d = dist(e, p); if (d > range + e.r) continue;
    const da = Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), ang)); if (da > arc / 2 && d > e.r + p.r) continue;
    hitEnemy(e, dmg, o.kindDmg || 'melee', { elem: o.elem, kb: o.kb, ang: Math.atan2(e.y - p.y, e.x - p.x), sfx: hits === 0 }); if (o.bleed) applySt(e, 'bleed'); hits++;
  }
  for (const q of E.props) { if (q.lift || q.dead) continue; const d = dist(q, p); if (d < range + q.r && Math.abs(angDiff(Math.atan2(q.y - p.y, q.x - p.x), ang)) < arc / 2) damageProp(q, dmg); }
  return hits;
}
function damageProp(q, d) { q.hp -= d; if (q.hp <= 0 && !q.dead) { q.dead = true; fxBurst(q.x, q.y, '#8a7a5a', 10); if (P.race === 'relic') E.p.res = Math.min(E.p.resMax, E.p.res + 6); if (P.race === 'relic' && hasFlag('recycle') && !q.temp) setTimeout(() => { if (E && q.dead) { q.dead = false; q.hp = q.maxHp; q.x = q.base.x; q.y = q.base.y; } }, 6000); } }
function fireShot(a, o) {
  const p = E.p;
  E.projs.push({ x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14 - 4, vx: Math.cos(a) * (o.spd || 560), vy: Math.sin(a) * (o.spd || 560), r: o.r || 5, dmg: o.dmg, from: 'p', pierce: o.pierce || 0, life: o.life || 0.9,
    col: o.col, kind: o.kind || 'orb', hit: new Set(), homing: o.homing, elem: o.elem, kindDmg: o.kindDmg || 'ranged', boom: o.boom || 0, prism: o.prism, sx: p.x, sy: p.y, explode: o.explode, onHit: o.onHit, crit: o.crit, pk: o.pk });
}
function special() {
  const p = E.p; if (!E || E.done || p.spCd > 0 || p.devourT > 0 || p.stunT > 0) return;
  if (p.sealT > 0) { fxText(p.x, p.y - 30, 'SEALED', '#ff5470'); return; }
  const race = P.race, m = E.m, st = E.st, s = P.special, cd = x => (p.spCd = x * (1 - st.cdr) * (E.p.form === 'ascend' && P.blade.element === 'time' ? 0.5 : 1));
  const pay = c => { if (p.res < c) { fxText(p.x, p.y - 30, 'Not enough ' + RACES[race].res, '#aaa'); return false; } p.res -= c; return true; };
  if (race === 'blade') {
    if (p.form === 'unsheathe' || p.form === 'ascend') { if (!pay(28)) return; technique(); if (m.techTwice) setTimeout(() => E && technique(), 260); cd(1.4); return; }
    const S = SIGILS[s]; if (!pay(S.cost)) return;
    const cast = () => { if (!E) return; const tgt = aimTarget(500);
      if (s === 'spark') fireShot(p.face, { dmg: 16, spd: 640, r: 6, kind: 'bolt', col: '#9fd0ff', life: 0.8, kindDmg: 'spirit', elem: 'shock' });
      if (s === 'bind') { const x = tgt ? tgt.x : p.x + Math.cos(p.face) * 120, y = tgt ? tgt.y : p.y + Math.sin(p.face) * 120; fxRing(x, y, 80, '#ffd36b', 0.5, 3); for (const e of E.enemies) if (e.hp > 0 && dist(e, { x, y }) < 85) { applySt(e, 'root'); e.st.root = e.boss ? 0.8 : 2.4; hitEnemy(e, 6, 'spirit', { sfx: false }); } }
      if (s === 'lance') { E.zones.push({ kind: 'line', x: p.x, y: p.y, ang: p.face, len: 420, w: 20, delay: 0.12, d0: 0.12, dmg: 34, from: 'p', col: '#ff5a2e', elem: 'burn', kindDmg: 'spirit' }); SFX.beam(); }
      if (s === 'ward') { E.walls.push({ x: p.x + Math.cos(p.face) * 40, y: p.y + Math.sin(p.face) * 40, r: 30, t: 4, ward: true }); heal(10); }
    };
    cast(); if (m.sigilTwice) setTimeout(cast, 220); cd(S.cd); return;
  }
  if (race === 'mask') {
    const c = E.corpses.find(q => dist(q, p) < 58);
    if (c) { devour(c); cd(0.4); return; }
    if (p.form === 'release') { releaseSpecial(); cd(1.6); return; }
    if (s === 'pounce') { const t = aimTarget(240); p.dodgeDir = { x: Math.cos(p.face), y: Math.sin(p.face) }; p.dodgeT = 0.22; p.pounce = true; p.iframe = 0.22; cd(1.6); SFX.dodge(); return; }
    if (s === 'boneshot') { if (P.mask.stage < 1) { fxText(p.x, p.y - 30, 'Evolve to Stalker first', '#aaa'); return; } if (!pay(12)) return; aimTarget(500); for (let i = 0; i < 3; i++) setTimeout(() => E && fireShot(p.face + rand(-0.06, 0.06), { dmg: 9, spd: 720, r: 5, kind: 'orb', col: P.mask.beamCol, life: 0.7, kindDmg: 'spirit' }), i * 70); cd(0.5); SFX.shoot(); return; }
    if (s === 'maw') { if (P.mask.stage < 1) { fxText(p.x, p.y - 30, 'Evolve to Stalker first', '#aaa'); return; } const cost = P.mask.path === 'beam' ? 25 : 40; if (!pay(cost)) return; aimTarget(520); mawBeam(1); cd(2); return; }
  }
  if (race === 'light') {
    if (s === 'lumen') { if (!pay(25)) return; aimTarget(700); const a = p.face; fxRing(p.x, p.y, 20, P.light.col, 0.35); setTimeout(() => { if (!E) return; fireShot(a, { dmg: 40 * (hasFlag('lance2') ? 1.5 : 1), spd: 950, r: 9, kind: 'lance', col: '#ffffff', life: 0.8, pierce: 99, kindDmg: 'spirit', elem: hasFlag('lance2') ? 'burn' : null }); SFX.beam(); }, 260); cd(0.9); return; }
    if (s === 'seal') { if (!pay(30)) return; const t = aimTarget(360); const x = t ? t.x : p.x + Math.cos(p.face) * 200, y = t ? t.y : p.y + Math.sin(p.face) * 200; E.zones.push({ kind: 'circle', x, y, r: 75, delay: 0.55, d0: 0.55, dmg: 38, from: 'p', col: P.light.col, kindDmg: 'spirit', boom: true }); cd(1.4); return; }
    if (s === 'siphon') { if (!pay(20)) return; E.zones.push({ kind: 'field', x: p.x, y: p.y, r: 120, t: 4, dps: 10, from: 'p', col: P.light.col, siphon: true }); cd(6); return; }
  }
  if (race === 'relic') {
    if (s === 'hurl') { hurl(); cd(0.55); return; }
    if (s === 'forge') { if (!pay(30)) return; E.orbs.push({ t: 6, a: 0, r: 46, dmg: 9, col: constructCol(P.relic.construct, P.relic.col), blade: true }); cd(5); return; }
    if (s === 'shell') { if (!pay(35)) return; const d = spawnDecoy(p.x + Math.cos(p.face) * 60, p.y + Math.sin(p.face) * 60, 5, P.relic.col); d.explode = 40; cd(7); return; }
  }
}
function devour(c) {
  const p = E.p, m = E.m;
  p.devourT = m.fastDevour ? 0.05 : 0.5; p.devourTarget = c; E.corpses.splice(E.corpses.indexOf(c), 1);
  fxBurst(c.x, c.y, P.mask.auraCol, 18, 120, 0.5); SFX.devour();
  const ess = Math.round((c.elite ? 10 : 3) * (1 + m.essence));
  setTimeout(() => {
    if (!E) return;
    heal(p.maxHp * (c.elite ? 0.14 : 0.07) * (1 + m.devourHeal) * (P.mask.path === 'mender' ? 1.5 : 1));
    p.res = Math.min(p.resMax, p.res + 25);
    P.mask.essence += ess; if (R) R.essence = (R.essence || 0) + ess; fxText(p.x, p.y - 34, '+' + ess + ' essence', '#ff5470');
    if (m.devourBuff || P.mask.mutations.includes('gorge')) p.buffT = m.devourBuff ? 5 : 6;
    if (m.devourBlast) blast(c.x, c.y, 80, m.devourBlast, '#ff5470');
    if (m.fastDevour) for (const e of E.enemies) if (e.hp > 0 && dist(e, c) < 70) hitEnemy(e, 14, 'melee');
  }, m.fastDevour ? 0 : 480);
}
function mawBeam(mul) {
  const p = E.p, m = E.m, w = (22 + (P.mask.path === 'beam' ? 10 : 0)) * (1 + m.beamW), dmg = 36 * mul * (1 + m.beamDmg) * (P.mask.path === 'beam' ? 1.3 : 1);
  const n = P.mask.mutations.includes('twinmaw') ? 2 : 1;
  for (let i = 0; i < n; i++) E.zones.push({ kind: 'line', x: p.x, y: p.y - 6, ang: p.face + (n > 1 ? (i ? 0.12 : -0.12) : 0), len: 480, w, delay: 0.3, d0: 0.3, dmg, from: 'p', col: P.mask.beamCol, kindDmg: 'spirit', follow: true });
  SFX.beam();
}
function hurl() {
  const p = E.p, m = E.m, range = 170 * (1 + m.propRange) * (P.relic.object === 'ring' ? 1.6 : 1) * (P.relic.stage >= 1 ? 1.25 : 1);
  const n = 1 + m.propMulti + (P.relic.stage >= 1 ? 1 : 0) + (R && R.keepsake ? 1 : 0);
  const tgt = aimTarget(520);
  const cand = E.props.filter(q => !q.dead && !q.lift && dist(q, p) < range).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, n);
  if (!cand.length) { if (p.res < 20) { fxText(p.x, p.y - 30, 'No object nearby', '#aaa'); return; } p.res -= 20; cand.push({ x: p.x, y: p.y - 10, r: 9, kind: 'shard', hp: 1, maxHp: 1, temp: 0.01, forged: true }); }
  cand.forEach((q, i) => {
    q.lift = true; q.dead = true; const big = q.r / 12;
    setTimeout(() => {
      if (!E) return; const a = tgt ? Math.atan2(tgt.y - q.y, tgt.x - q.x) : p.face + (i - (n - 1) / 2) * 0.2;
      E.projs.push({ x: q.x, y: q.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, r: q.r, dmg: 16 * big * (1 + m.propDmg) * (P.relic.stage >= 1 ? 1.2 : 1), from: 'p', pierce: q.kind === 'car' ? 6 : 1, life: 0.9, col: q.kind === 'car' ? '#5a6470' : '#8a7a5a', kind: 'prop', pk: q.kind, hit: new Set(), kindDmg: 'spirit', explode: m.propExplode ? 50 + q.r * 2 : 0, base: q });
      p.res = Math.min(p.resMax, p.res + 5); SFX.punch();
    }, i * 90);
  });
}
function spawnDecoy(x, y, t, col) { const d = { id: Math.random(), t: 'decoy', x, y, r: 12, hp: 999, maxHp: 999, st: {}, kb: { x: 0, y: 0 }, col, life: t, spawnT: 0, ai: 'none' }; E.enemies.push(d); E.decoy = d; return d; }
function technique() {
  const p = E.p, el = P.blade.element, E_ = ELEMENTS[el], tgt = aimTarget(520), a = p.face, c = E_.col, m = E.m, k = 1 + m.domain * 0.3;
  switch (el) {
    case 'fire': fireShot(a, { dmg: 26, spd: 480, r: 16, kind: 'crescent', col: c, pierce: 99, life: 0.8, kindDmg: 'spirit', elem: 'burn' }); break;
    case 'ice': for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < 130) { hitEnemy(e, 18, 'spirit', { elem: 'chill', sfx: false }); applySt(e, 'chill'); applySt(e, 'chill'); } fxRing(p.x, p.y, 130, c, 0.45, 6); break;
    case 'lightning': E.zones.push({ kind: 'line', x: p.x, y: p.y, ang: a, len: 460, w: 16, delay: 0.1, d0: 0.1, dmg: 30, from: 'p', col: c, elem: 'shock', kindDmg: 'spirit' }); break;
    case 'gravity': { const x = tgt ? tgt.x : p.x + Math.cos(a) * 150, y = tgt ? tgt.y : p.y + Math.sin(a) * 150; E.zones.push({ kind: 'field', x, y, r: 110, t: 1.4, dps: 8, from: 'p', col: c, pullIn: true }); E.zones.push({ kind: 'circle', x, y, r: 110, delay: 1.4, d0: 1.4, dmg: 40, from: 'p', col: c, kindDmg: 'spirit' }); break; }
    case 'shadow': if (tgt) { p.x = tgt.x - Math.cos(a) * (tgt.r + 18); p.y = tgt.y - Math.sin(a) * (tgt.r + 18); collideCircle(p, p.r); p.iframe = 0.3; fxBurst(p.x, p.y, c, 14); meleeArc(a, 2.2, 70, 34, { col: c, elem: 'blind', kb: 150 }); } break;
    case 'blood': { const cost = Math.round(p.maxHp * 0.06); p.hp = Math.max(1, p.hp - cost); const n = meleeArc(a, 2.4, 110, 30, { col: c, elem: 'bleed' }); heal(n * 6); break; }
    case 'space': if (tgt) { const tx = tgt.x, ty = tgt.y; fxLine(tx - 30, ty + 30, tx + 30, ty - 30, c, 4, 0.3); for (const e of E.enemies) if (e.hp > 0 && dist(e, { x: tx, y: ty }) < 60) hitEnemy(e, 32, 'spirit', { elem: 'rift' }); } break;
    case 'time': for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < 170) { e.st.stun = e.boss ? 0.8 : 2.2; } fxRing(p.x, p.y, 170, c, 0.6, 4); break;
    case 'illusion': spawnDecoy(p.x, p.y, 4, c); p.iframe = 0.6; p.x += Math.cos(a) * 80; p.y += Math.sin(a) * 80; collideCircle(p, p.r); for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < 160) applySt(e, 'confuse'); break;
    case 'sound': for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < 150) hitEnemy(e, 20, 'spirit', { elem: 'stagger', kb: 260, sfx: false }); fxRing(p.x, p.y, 150, c, 0.4, 5); fxRing(p.x, p.y, 110, c, 0.3, 3); break;
    case 'wind': fireShot(a, { dmg: 22, spd: 620, r: 12, kind: 'crescent', col: c, pierce: 99, life: 0.75, kindDmg: 'spirit', elem: 'push' }); break;
    case 'plant': { const x = tgt ? tgt.x : p.x, y = tgt ? tgt.y : p.y; E.zones.push({ kind: 'field', x, y, r: 120, t: 3, dps: 9, from: 'p', col: c, root: true }); break; }
    case 'energy': E.zones.push({ kind: 'sweep', x: p.x, y: p.y, ang: a - 0.8, spin: 1.6 / 0.5, len: 380, w: 20, t: 0.5, dmg: 18, from: 'p', col: c, kindDmg: 'spirit', hitCd: {} }); break;
  }
  SFX.elem(el); fxText(p.x, p.y - 36, E_.tech, c);
}
function ascendOnSwing() { const el = P.blade.element, p = E.p; if (el === 'sound') { p.sndHits = (p.sndHits || 0) + 1; if (p.sndHits % 3 === 0) { for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < 120) hitEnemy(e, 12, 'spirit', { elem: 'stagger', kb: 200, sfx: false }); fxRing(p.x, p.y, 120, ELEMENTS.sound.col); } } if (el === 'space') { const t = nearestEnemy(p.x, p.y, 120); if (t) applySt(t, 'rift'); } if (el === 'blood') { p.hp = Math.max(1, p.hp - 0.5); } }
function releaseAttack(spdMul) {
  const p = E.p, f = P.mask.form, col = P.mask.auraCol;
  aimTarget(260);
  if (f === 'panther') { meleeArc(p.face, 1.8, 62, 15, { col, kb: 80 }); fireShot(p.face, { dmg: 9, spd: 460, r: 10, kind: 'crescent', col, life: 0.45, pierce: 4, kindDmg: 'melee' }); p.atkCd = 0.24 / spdMul; }
  if (f === 'bat') { for (let i = -1; i <= 1; i++) fireShot(p.face + i * 0.18, { dmg: 9, spd: 420, r: 7, kind: 'orb', col: '#3a1f4a', life: 0.9, kindDmg: 'spirit' }); p.atkCd = 0.34 / spdMul; }
  if (f === 'mantis') { meleeArc(p.face, 3.4, 92, 18, { col: '#f4f1e8', kb: 90 }); p.atkCd = 0.42 / spdMul; }
  if (f === 'serpent') { const n = meleeArc(p.face, 1.4, 64, 13, { col: '#7fd65f', bleed: true }); E.zones.push({ kind: 'field', x: p.x + Math.cos(p.face) * 50, y: p.y + Math.sin(p.face) * 50, r: 40, t: 2.5, dps: 7, from: 'p', col: '#7fd65f' }); p.atkCd = 0.3 / spdMul; }
  if (f === 'ram') { meleeArc(p.face, 1.6, 58, 20, { col, kb: 320 }); p.atkCd = 0.38 / spdMul; }
  if (f === 'moth') { E.zones.push({ kind: 'field', x: p.x + Math.cos(p.face) * 60, y: p.y + Math.sin(p.face) * 60, r: 50, t: 2, dps: 9, from: 'p', col: '#e8d7a8', confuse: true, burnz: true }); meleeArc(p.face, 1.6, 56, 9, { col }); p.atkCd = 0.3 / spdMul; }
  p.swingT = 0.14; p.swing = 1; SFX.slash();
}
function releaseSpecial() {
  const p = E.p, f = P.mask.form; aimTarget(400);
  if (f === 'panther' || f === 'ram') { p.dodgeDir = { x: Math.cos(p.face), y: Math.sin(p.face) }; p.dodgeT = 0.3; p.pounce = true; p.iframe = 0.3; }
  else if (f === 'mantis') { for (let i = 0; i < 3; i++) setTimeout(() => E && meleeArc(p.face + i * 2.1, 2.4, 100, 22, { col: '#f4f1e8' }), i * 90); }
  else mawBeam(1.6);
  if (P.mask.eclipse) blast(p.x, p.y, 130, 24, P.mask.auraCol);
}
function dodge() {
  const p = E.p; if (!E || E.done || p.dodgeCh <= 0 || p.dodgeT > 0 || p.devourT > 0 || p.stunT > 0) return;
  p.dodgeCh--; if (p.dodgeRech <= 0) p.dodgeRech = dodgeCd();
  let dx = E.joy.on ? E.joy.x : 0, dy = E.joy.on ? E.joy.y : 0; if (Math.hypot(dx, dy) < 0.2) { dx = Math.cos(p.face); dy = Math.sin(p.face); }
  const d = Math.hypot(dx, dy); p.dodgeDir = { x: dx / d, y: dy / d };
  const m = E.m, race = P.race;
  if (race === 'light' && P.light.mark === 'space') { p.dodgeStart = E.t; p.flashed = false; p.iframe = 0.35; const sx = p.x, sy = p.y; p.x += p.dodgeDir.x * 150; p.y += p.dodgeDir.y * 150; collideCircle(p, p.r); p.iframe = 0.35; E.zones.push({ kind: 'circle', x: sx, y: sy, r: 60, delay: 0.5, d0: 0.5, dmg: 22, from: 'p', col: P.light.col, kindDmg: 'spirit' }); fxBurst(sx, sy, P.light.col, 12); SFX.dodge(); afterDodge(sx, sy); return; }
  p.dodgeStart = E.t; p.flashed = false;
  p.dodgeT = 0.2 * (1 + m.dodgeDist) * (race === 'light' ? 1.25 : 1) * (race === 'mask' && P.mask.stage >= 3 ? 1.3 : 1);
  p.iframe = Math.max(p.iframe, p.dodgeT + 0.08);
  SFX.dodge(); afterDodge(p.x, p.y);
}
function afterDodge(sx, sy) {
  const p = E.p, m = E.m;
  if (m.afterBoom) E.zones.push({ kind: 'circle', x: sx, y: sy, r: 60, delay: 0.4, d0: 0.4, dmg: m.afterBoom, from: 'p', col: '#ffffff', kindDmg: 'spirit' });
  if (P.race === 'relic' && hasFlag('reinforce')) { const q = E.props.find(o => !o.dead && !o.lift && dist(o, p) < 80); if (q) { q.dead = true; E.walls.push({ x: q.x, y: q.y, r: q.r + 14, t: 6, col: P.relic.col }); fxRing(q.x, q.y, q.r + 14, P.relic.col); } }
  if (m.dodgeNova) { for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < 90) { hitEnemy(e, 10, 'spirit', { sfx: false }); applySt(e, 'shock'); } fxRing(p.x, p.y, 90, '#fff36b'); }
  if (P.race === 'relic' && P.relic.object === 'watch') { for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < 180) e.st.slow = 1.6; fxRing(p.x, p.y, 180, P.relic.col, 0.5, 2); }
  if (P.race === 'mask' && P.mask.mutations.includes('quills')) for (let i = 0; i < 8; i++) fireShot(i * 0.785, { dmg: 6, spd: 420, r: 4, kind: 'needle', col: '#f4f1e8', life: 0.45, kindDmg: 'melee' });
  if (P.race === 'light' && P.light.mark === 'percept') { p.percept = 0.6; }
  p.trailFrom = { x: sx, y: sy };
}
function dodgeCd() { let c = 0.9; if (P.race === 'light' && P.light.mark === 'space') c *= 1.4; if (P.race === 'relic' && P.relic.object === 'shoes') c *= 0.7; return c; }
function startBlock() { const p = E.p; if (p.dodgeT > 0 || p.devourT > 0) return; p.blocking = true; p.blockT = E.t;
  if (P.race === 'relic' && hasFlag('reinforce')) { const q = E.props.find(o => !o.dead && !o.lift && dist(o, p) < 70); if (q) { q.dead = true; E.walls.push({ x: q.x, y: q.y, r: q.r + 14, t: 6, col: P.relic.col }); fxRing(q.x, q.y, q.r + 14, P.relic.col); } }
  if (P.race === 'blade' && hasFlag('riposte')) fxRing(p.x, p.y, 22, '#ffffff', 0.18, 2); }
function endBlock() { const p = E.p; if (!p || !p.blocking) return; p.blocking = false; if (P.race === 'blade' && hasFlag('palm') && E.t - p.blockT > 0.15) { aimTarget(90); meleeArc(p.face, 1.3, 58, 14, { col: '#ffe7a8', elem: 'stagger', kb: 240 }); } }
function ultimate() {
  const p = E.p; if (!E || E.done || p.ult < 100 || p.form) return;
  p.ult = 0; SFX.ult(); E.shake = 8; const m = E.m, race = P.race;
  E.flare = { t: 1.4, max: 1.4, col: formColor(P, race === 'blade' ? (P.blade.stage >= 2 ? 'ascend' : 'unsheathe') : 'x') };
  const go = (f, dur, cry) => { p.form = f; p.formT = p.formMax = dur * (1 + m.ultDur); if (cry) showCry(cry); };
  if (race === 'blade') {
    if (P.blade.stage >= 2) { go('ascend', 16 + m.relDur, `ASCENSION · ${P.blade.name}`); blast(p.x, p.y, 200, 40, P.blade.ascCol); }
    else if (P.blade.stage >= 1) { go('unsheathe', 12 + m.relDur, `"${P.blade.cry}", ${P.blade.name}!`); fxRing(p.x, p.y, 120, ELEMENTS[P.blade.element].col, 0.5, 6); }
    else { blast(p.x, p.y, 190, 46, '#ffffff'); showCry('Spirit Burst'); }
  } else if (race === 'mask') {
    if (P.mask.stage >= 5) { go('release', 14, `"${P.mask.relCry}", ${P.mask.relName}!`); blast(p.x, p.y, 160, 40, P.mask.auraCol); }
    else { go('rampage', 9, 'RAMPAGE'); if (P.mask.stage >= 4) { aimTarget(600); mawBeam(2.2); } }
  } else if (race === 'light') {
    if (P.light.stage >= 2) { go('halcyon', 14, 'HALCYON'); blast(p.x, p.y, 160, 30, P.light.col); }
    else { for (let i = 0; i < 24; i++) setTimeout(() => { if (!E) return; const t = nearestEnemy(p.x, p.y, 700); const a = t ? Math.atan2(t.y - p.y, t.x - p.x) + rand(-0.4, 0.4) : rand(0, 6.28); fireShot(a, { dmg: 12, spd: 700, r: 5, kind: 'arrow', col: P.light.col, life: 1, pierce: 2, kindDmg: 'spirit', homing: true }); }, i * 40); showCry('Rain of Light'); }
  } else {
    if (P.relic.stage >= 2) { go(P.relic.stage >= 3 ? 'total' : 'over', 12, `"${P.relic.phrase}"`); for (const q of E.props) if (!q.dead && dist(q, p) < 260) { q.dead = true; const e = nearestEnemy(q.x, q.y, 600); if (e) { const a = Math.atan2(e.y - q.y, e.x - q.x); E.projs.push({ x: q.x, y: q.y, vx: Math.cos(a) * 600, vy: Math.sin(a) * 600, r: q.r, dmg: 20, from: 'p', pierce: 2, life: 1, col: '#8a7a5a', kind: 'prop', pk: q.kind, hit: new Set(), kindDmg: 'spirit' }); } } }
    else { blast(p.x, p.y, 170, 34, P.relic.col); for (const q of E.props) if (!q.dead && dist(q, p) < 240) { const e = nearestEnemy(q.x, q.y, 600); if (!e) continue; q.dead = true; const a = Math.atan2(e.y - q.y, e.x - q.x); E.projs.push({ x: q.x, y: q.y, vx: Math.cos(a) * 600, vy: Math.sin(a) * 600, r: q.r, dmg: 18, from: 'p', pierce: 1, life: 1, col: '#8a7a5a', kind: 'prop', pk: q.kind, hit: new Set(), kindDmg: 'spirit' }); } showCry('Bringer Burst'); }
  }
}
function showCry(t) { const el = $('#bCry'); el.textContent = t; el.className = 'bcry show'; clearTimeout(el._t); el._t = setTimeout(() => (el.className = 'bcry'), 1800); }
// ---------- per-frame ----------
function step(dt) {
  if (E.hitStop > 0) { E.hitStop -= dt; dt *= 0.15; }
  if (E.slowT > 0) { E.slowT -= dt; dt *= 0.35; }
  E.t += dt; E.tick++;
  const p = E.p, m = E.m, st = E.st;
  // spawn queue
  for (let i = E.spawnQ.length - 1; i >= 0; i--) { const q = E.spawnQ[i]; if (E.t >= q.at) { E.spawnQ.splice(i, 1); spawnEnemy(q.w.t, q.w); } }
  // movement
  let mx = E.joy.on ? E.joy.x : 0, my = E.joy.on ? E.joy.y : 0;
  if (E.keys.w || E.keys.arrowup) my = -1; if (E.keys.s || E.keys.arrowdown) my = 1; if (E.keys.a || E.keys.arrowleft) mx = -1; if (E.keys.d || E.keys.arrowright) mx = 1;
  if (window.__bot) { const b = botInput(); mx = b.x; my = b.y; }
  const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
  p.moving = ml > 0.15;
  p.still = p.moving ? 0 : p.still + dt;
  let sp = st.spd * (p.momT > 0 ? 1.25 : 1) * (p.form === 'rampage' || p.form === 'release' ? 1.2 : 1) * (p.form === 'halcyon' ? 1.15 : 1);
  const hz = inHazard(p); if (hz && hz.kind === 'seal' && p.form !== 'halcyon') sp *= 0.6;
  if (p.devourT > 0) { p.devourT -= dt; sp = 0; }
  if (p.stunT > 0) { p.stunT -= dt; sp = 0; } if (p.sealT > 0) p.sealT -= dt; if (p.hurtT > 0) p.hurtT -= dt;
  if (hz && hz.kind === 'ice' && p.form !== 'halcyon') sp *= 0.5;
  if (p.dodgeT > 0) {
    const ds = (p.pounce ? 640 : 560) * (P.race === 'relic' && P.relic.object === 'shoes' ? 1.2 : 1);
    p.x += p.dodgeDir.x * ds * dt; p.y += p.dodgeDir.y * ds * dt; p.dodgeT -= dt;
    if (E.tick % 2 === 0) { (p.ghosts = p.ghosts || []).push({ x: p.x, y: p.y, t: 0.25, face: p.face }); trailFx(p.x, p.y); }
    if (m.dodgeDmg || (P.race === 'relic' && P.relic.object === 'shoes') || p.pounce) for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < e.r + p.r + 6 && !(p.dhit || (p.dhit = new Set())).has(e)) { p.dhit.add(e); hitEnemy(e, p.pounce ? (hasFlag('pounce2') ? 32 : 16) : (m.dodgeDmg || 8), 'melee', { kb: 120 }); if (p.pounce && hasFlag('pounce2')) p.res = Math.min(p.resMax, p.res + 10); }
    if (m.fireTrail && E.tick % 3 === 0) E.zones.push({ kind: 'field', x: p.x, y: p.y, r: 22, t: 2, dps: 8, from: 'p', col: '#ff7a2e', burnz: true });
    if (p.dodgeT <= 0) { p.pounce = false; p.dhit = null; p.dodgeEnd = E.t; p.dashStruck = false; }
  } else if (p.moving) { p.x += mx * sp * (p.swingSlow || 1) * dt; p.y += my * sp * (p.swingSlow || 1) * dt; if (!E.btn.atk || !nearestEnemy(p.x, p.y, 300)) p.face = Math.atan2(my, mx); }
  collideCircle(p, p.r);
  // timers
  if (p.ghosts) { p.ghosts.forEach(g => (g.t -= dt)); p.ghosts = p.ghosts.filter(g => g.t > 0); }
  if (E.zoomP > 0) E.zoomP = Math.max(0, E.zoomP - dt * 0.4); if (E.flare) { E.flare.t -= dt; if (E.flare.t <= 0) E.flare = null; } if (E.darkT > 0) E.darkT -= dt;
  if (E.dying) { E.dying.forEach(d => (d.t -= dt)); E.dying = E.dying.filter(d => d.t > 0); }
  if (p.flashT > 0) p.flashT -= dt;
  p.iframe -= dt; p.atkCd -= dt; p.spCd -= dt; p.comboT -= dt; p.swingT -= dt; p.buffT -= dt; p.momT -= dt; if (p.percept > 0) p.percept -= dt;
  if (p.dodgeCh < p.dodgeMax) { p.dodgeRech -= dt; if (p.dodgeRech <= 0) { p.dodgeCh++; p.dodgeRech = p.dodgeCh < p.dodgeMax ? dodgeCd() : 0; } }
  if (p.shields < (P.race === 'relic' && P.relic.object === 'necklace' ? 2 : 0)) { p.shieldT -= dt; if (p.shieldT <= 0) { p.shields++; p.shieldT = 4; } }
  // resources
  if (P.race === 'blade') p.res = Math.min(p.resMax, p.res + 9 * st.resRegen * dt);
  if (P.race === 'light') { p.res = Math.min(p.resMax, p.res + 2.2 * E.area.motes * (P.light.mark === 'absorb' ? 0.5 : 1) * st.resRegen * (1 + m.moteGain) * (R && R.moteStorm ? 1.5 : 1) * dt); }
  if (P.race === 'mask' && !nearestEnemy(p.x, p.y, 400)) p.res = Math.max(0, p.res - 2 * dt);
  if (m.regen && p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + m.regen * dt);
  if (P.race === 'mask' && P.mask.stage === 2) p.hp = Math.min(p.maxHp, p.hp + 0.8 * dt);
  if (E.cfg.room === 'hub') { hubStep(); } else if (E.btn.atk || (window.__bot && botInput().atk)) attack();
  // hazards on player
  if (hz && p.form !== 'halcyon' && p.dodgeT <= 0) { E.hzT = (E.hzT || 0) - dt; if (E.hzT <= 0) { E.hzT = 0.5; if (hz.kind !== 'seal' && hz.kind !== 'ice') hurtPlayer(hz.kind === 'pit' ? 7 : 5, null, null, { unblockable: true, hazard: true }); } }
  // motes (Lightwright collects)
  for (const mo of E.motes) { mo.t += dt; if (P.race === 'light' && !mo.gone && dist(mo, p) < 40 + (p.form === 'halcyon' ? 60 : 0)) { mo.gone = true; mo.re = mo.drop ? -1 : 6; p.res = Math.min(p.resMax, p.res + 9 * (1 + m.moteGain) * (R && R.moteStorm ? 1.5 : 1)); if (m.moteHeal) heal(1); SFX.pick(); } if (mo.gone && mo.re > 0) { mo.re -= dt * E.area.motes; if (mo.re <= 0) { mo.gone = false; } } }
  E.motes = E.motes.filter(mo => !(mo.gone && mo.re < 0));
  // form
  if (p.form) { p.formT -= dt; formTick(dt); if (p.formT <= 0) { p.form = null; showCry(''); } }
  // aura / cataclysm / orbit
  if (m.aura) { E.auraT = (E.auraT || 0) - dt; if (E.auraT <= 0) { E.auraT = 0.5; for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < 90) hitEnemy(e, m.aura * 0.5, 'spirit', { sfx: false, noGain: true, noStatus: true }); } }
  if (m.cataclysm) { E.cataT -= dt; if (E.cataT <= 0) { E.cataT = 8 / m.cataclysm; blast(p.x, p.y, 200, 35, '#ffc24a'); } }
  if (m.orbit) { p.orbitA += dt * 4; for (let i = 0; i < m.orbit; i++) { const a = p.orbitA + i * 6.28 / m.orbit, ox = p.x + Math.cos(a) * 44, oy = p.y + Math.sin(a) * 44; for (const e of E.enemies) if (e.hp > 0 && dist(e, { x: ox, y: oy }) < e.r + 8) { if (!e.orbT || E.t - e.orbT > 0.4) { e.orbT = E.t; hitEnemy(e, 7, 'spirit', { sfx: false }); } } } }
  for (let i = E.orbs.length - 1; i >= 0; i--) { const o = E.orbs[i]; o.t -= dt; o.a += dt * 6; const ox = p.x + Math.cos(o.a) * o.r, oy = p.y + Math.sin(o.a) * o.r; for (const e of E.enemies) if (e.hp > 0 && dist(e, { x: ox, y: oy }) < e.r + 12 && (!e.orbT2 || E.t - e.orbT2 > 0.3)) { e.orbT2 = E.t; hitEnemy(e, o.dmg, 'spirit', { sfx: false }); } if (o.t <= 0) E.orbs.splice(i, 1); }
  for (let i = E.walls.length - 1; i >= 0; i--) { E.walls[i].t -= dt; if (E.walls[i].t <= 0) E.walls.splice(i, 1); }
  for (let i = E.corpses.length - 1; i >= 0; i--) { E.corpses[i].t -= dt; if (E.corpses[i].t <= 0) E.corpses.splice(i, 1); }
  for (const q of E.props) if (q.temp) { q.temp -= dt; if (q.temp <= 0) q.dead = true; }
  E.props = E.props.filter(q => !(q.dead && q.temp != null && q.temp <= 0 && !q.lift));
  enemiesStep(dt); projStep(dt); zoneStep(dt);
  // fx
  for (const f of E.fx) { f.life -= dt; if (f.vx != null) { f.x += f.vx * dt; f.y += f.vy * dt; if (!f.wisp) { f.vx *= 0.9; f.vy *= 0.9; } } }
  E.fx = E.fx.filter(f => f.life > 0);
  for (const t of E.texts) { t.life -= dt; t.x += (t.vx || 0) * dt; t.y += (t.vy != null ? t.vy : -34) * dt; if (t.vy != null) t.vy = Math.min(-6, t.vy + 150 * dt); t.vx = (t.vx || 0) * 0.92; } E.texts = E.texts.filter(t => t.life > 0);
  E.shake = Math.min(E.shake, 12);
  E.shake = Math.max(0, E.shake - dt * 30);
  // waves / completion
  const alive = E.enemies.filter(e => e.hp > 0 && e.t !== 'decoy' && e.t !== 'clone').length;
  if (E.cfg.room === 'hub') {}
  else if (!E.done && alive === 0 && !E.spawnQ.length && !E.bosses.some(b => b.hp > 0)) {
    if (E.cfg.room === 'endless') { E.paused = true; E.cfg.onWaveClear(E.wave, () => { if (E) { E.paused = false; nextWave(); } }); }
    else if (E.wave < E.waves.length) nextWave();
    else if (!E.cfg.boss || E.bosses.every(b => b.hp <= 0)) endBattle(true);
  } else if (!E.done && E.cfg.room !== 'endless' && E.wave < E.waves.length && alive <= 1 && !E.spawnQ.length && !E.cfg.boss) nextWave();
  if (E.cfg.room === 'practice' && alive === 0 && !E.spawnQ.length) { E.waves.push(E.cfg.practiceWave()); }
  if (E.decoy && E.decoy.life != null) { E.decoy.life -= dt; if (E.decoy.life <= 0) { if (E.decoy.explode) blast(E.decoy.x, E.decoy.y, 90, E.decoy.explode, P.relic.col); E.decoy.hp = 0; E.enemies.splice(E.enemies.indexOf(E.decoy), 1); E.decoy = null; } }
  E.enemies = E.enemies.filter(e => e.hp > 0 || e.t === 'decoy');
  // camera
  const vw = innerWidth / (E.scale / E.dpr), vh = innerHeight / (E.scale / E.dpr);
  { const fb = E.cine && E.cine.focus && E.cine.focus.hp > 0 ? E.cine.focus : null, fx_ = fb ? fb.x : p.x, fy_ = fb ? fb.y + 40 : p.y, lk = fb ? 0.08 : 0.12; E.cam.x = lerp(E.cam.x, clamp(fx_, vw / 2 - 40, WW - vw / 2 + 40), lk); E.cam.y = lerp(E.cam.y, clamp(fy_ - vh * 0.06, vh / 2 - 170, WH - vh / 2 + 50), lk); }
  if (vw >= WW + 80) E.cam.x = WW / 2; E.lastDt = dt;
}
function formTick(dt) {
  const p = E.p, f = p.form, m = E.m;
  if (f === 'ascend') {
    const el = P.blade.element, c = ELEMENTS[el].col, rad = 130 * (1 + m.domain);
    E.formTk = (E.formTk || 0) - dt;
    if (E.formTk <= 0) {
      E.formTk = 0.5;
      const near = E.enemies.filter(e => e.hp > 0 && e.spawnT <= 0 && e.t !== 'decoy' && dist(e, p) < rad);
      const dmg = 6 * (1 + m.domain);
      switch (el) {
        case 'fire': E.zones.push({ kind: 'field', x: p.x, y: p.y, r: 26, t: 2.5, dps: 10, from: 'p', col: c, burnz: true }); near.forEach(e => hitEnemy(e, dmg, 'spirit', { sfx: false, noGain: true })); break;
        case 'ice': near.forEach(e => { applySt(e, 'chill'); hitEnemy(e, dmg, 'spirit', { sfx: false, noGain: true }); }); break;
        case 'lightning': { const t = nearestEnemy(p.x, p.y, 320); if (t) { fxLine(t.x, t.y - 120, t.x, t.y, c, 3, 0.2); hitEnemy(t, 22, 'spirit', { elem: 'shock' }); } break; }
        case 'gravity': near.forEach(e => { if (!e.boss) { const a = Math.atan2(p.y - e.y, p.x - e.x); e.kb.x += Math.cos(a) * 120; e.kb.y += Math.sin(a) * 120; } hitEnemy(e, dmg, 'spirit', { sfx: false, noGain: true }); }); break;
        case 'blood': near.forEach(e => { if (e.st.bleed) heal(1.5); hitEnemy(e, dmg, 'spirit', { sfx: false, noGain: true, elem: 'bleed' }); }); break;
        case 'time': near.forEach(e => (e.st.slow = 1)); break;
        case 'illusion': if (!E.mirrors || E.mirrors < 2) { E.mirrors = 2; } near.forEach(e => { if (chance(0.3)) applySt(e, 'confuse'); hitEnemy(e, dmg, 'spirit', { sfx: false, noGain: true }); }); break;
        case 'wind': near.forEach(e => hitEnemy(e, dmg * 1.3, 'spirit', { sfx: false, noGain: true })); E.projs.forEach(q => { if (q.from === 'e' && dist(q, p) < rad) q.life = 0; }); break;
        case 'plant': near.slice(0, 3).forEach(e => { applySt(e, 'root'); hitEnemy(e, dmg, 'spirit', { sfx: false, noGain: true }); heal(1); }); break;
        default: near.forEach(e => hitEnemy(e, dmg, 'spirit', { sfx: false, noGain: true }));
      }
    }
  }
  if (f === 'halcyon') {
    E.formTk = (E.formTk || 0) - dt;
    if (E.formTk <= 0) { E.formTk = 0.35; const n = 1 + m.wingShots; for (let i = 0; i < n; i++) { const t = nearestEnemy(p.x, p.y, 520); if (t) fireShot(Math.atan2(t.y - p.y, t.x - p.x) + rand(-0.5, 0.5), { dmg: 9, spd: 520, r: 5, kind: 'star', col: P.light.col, life: 1.2, homing: true, kindDmg: 'spirit' }); } }
    p.res = Math.min(p.resMax, p.res + 6 * dt);
  }
  if (f === 'rampage' || f === 'release') { if (E.m.lifesteal < 0.05) p.hp = Math.min(p.maxHp, p.hp + (f === 'release' ? 2.5 : 1.5) * dt); }
  if (f === 'release' && P.mask.eclipse) { E.formTk = (E.formTk || 0) - dt; if (E.formTk <= 0) { E.formTk = 0.6; for (const e of E.enemies) if (e.hp > 0 && dist(e, p) < 110) hitEnemy(e, 8, 'spirit', { sfx: false, noGain: true }); } }
  if (f === 'over' || f === 'total') { E.formTk = (E.formTk || 0) - dt; if (E.formTk <= 0) { E.formTk = f === 'total' ? 0.6 : 1; const q = E.props.find(o => !o.dead && !o.lift && dist(o, p) < 300); const t = nearestEnemy(p.x, p.y, 400); if (t) { const a = Math.atan2(t.y - p.y, t.x - p.x); fireShot(a, { dmg: 14, spd: 520, r: 9, kind: 'debris', col: constructCol(P.relic.construct, P.relic.col), life: 0.9, pierce: 2, kindDmg: 'spirit' }); } } }
}
// ---------- enemies ----------
function enemiesStep(dt) {
  const p = E.p;
  for (const e of E.enemies) {
    if (e.hp <= 0) continue;
    if (e.spawnT > 0) { e.spawnT -= dt; continue; }
    e.flash -= dt; if (e.hitT > 0) e.hitT -= dt;
    const s = e.st;
    // statuses
    if (s.burn) { s.burn.t -= dt; if ((E.tick + (e.id * 100 | 0)) % 20 === 0) hitEnemy(e, 1.4 * s.burn.stk, 'spirit', { sfx: false, noGain: true, noStatus: true, noCrit: true, dot: true, src: 'Burn' }); if (s.burn.t <= 0) s.burn = null; }
    if (s.bleed) { s.bleed.t -= dt; if ((E.tick + (e.id * 100 | 0)) % 30 === 0) hitEnemy(e, 1.2 * s.bleed.stk, 'melee', { sfx: false, noGain: true, noStatus: true, noCrit: true, dot: true, src: 'Bleed' }); if (s.bleed && s.bleed.t <= 0) s.bleed = null; }
    if (e.hp <= 0) continue;
    if (s.chillT > 0) { s.chillT -= dt; if (s.chillT <= 0) s.chill = 0; }
    ['frozen', 'shock', 'slow', 'root', 'confuse', 'blind', 'stun', 'mark'].forEach(k => { if (s[k] > 0) s[k] -= dt; });
    if (s.pull) { s.pull.t -= dt; if (!e.boss) { const a = Math.atan2(s.pull.y - e.y, s.pull.x - e.x); e.x += Math.cos(a) * 160 * dt; e.y += Math.sin(a) * 160 * dt; } if (s.pull.t <= 0) s.pull = null; }
    if (e.mods && e.mods.includes('regen')) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.02 * dt);
    // knockback
    if (e.kb.x || e.kb.y) { e.x += e.kb.x * dt; e.y += e.kb.y * dt; e.kb.x *= 0.82; e.kb.y *= 0.82; if (Math.abs(e.kb.x) < 2) e.kb.x = 0; if (Math.abs(e.kb.y) < 2) e.kb.y = 0; }
    if (e.t === 'decoy') continue;
    const frozen = s.frozen > 0 || s.stun > 0;
    let spdMul = (s.chill ? 1 - 0.15 * s.chill : 1) * (s.slow > 0 ? 0.5 : 1) * (E.p.form === 'ascend' && P.blade.element === 'time' ? 0.5 : 1);
    if (frozen) { if (e.state === 'wind' && !e.boss) e.state = 'move'; continue; }
    if (e.boss) { bossStep(e, dt, spdMul); collideCircle(e, e.r); continue; }
    if (e.t === 'clone') { e.life -= dt; e.cd -= dt; if (e.cd <= 0) { e.cd = 2; bossFan(e, 5, 0.6, 220); } if (e.life <= 0) e.hp = 0; continue; }
    if (e.t === 'dummy' || e.t === 'crystal') continue;
    let tgt = E.decoy && E.decoy.hp > 0 && dist(E.decoy, e) < 400 ? E.decoy : p;
    if (s.confuse > 0) { const other = E.enemies.find(q => q !== e && q.hp > 0 && !q.boss && q.t !== 'decoy' && dist(q, e) < 200); if (other) tgt = other; else tgt = { x: e.x + Math.cos(E.t * 2 + e.id * 9) * 50, y: e.y + Math.sin(E.t * 2) * 50 }; }
    const dx = tgt.x - e.x, dy = tgt.y - e.y, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx);
    e.cd -= dt;
    if (e.state === 'move') {
      e.face = a;
      let want = 0;
      if (e.ai === 'melee' || e.ai === 'slam') want = d > (e.reach + e.r + p.r) * 0.85 ? 1 : 0;
      if (e.ai === 'ranged' || e.ai === 'caster') want = d > e.range ? 1 : d < e.range * 0.6 ? -1 : 0;
      if (e.ai === 'charge') want = d > e.range * 0.7 ? 1 : 0;
      const sideA = a + Math.PI / 2 * (e.id > 0.5 ? 1 : -1) * (want === 0 ? 0.6 : 0);
      if (s.root > 0) want = 0;
      e.x += (Math.cos(a) * want + (want === 0 && (e.ai === 'ranged' || e.ai === 'caster') ? Math.cos(sideA) * 0.5 : 0)) * e.spd * spdMul * dt;
      e.y += (Math.sin(a) * want + (want === 0 && (e.ai === 'ranged' || e.ai === 'caster') ? Math.sin(sideA) * 0.5 : 0)) * e.spd * spdMul * dt;
      if (e.cd <= 0) {
        const tw = e.wind * (P.race === 'light' && P.light.mark === 'percept' ? 1.5 : 1);
        if ((e.ai === 'melee' && d < e.reach + e.r + p.r + 6) || (e.ai === 'slam' && d < e.reach + 10)) { e.state = 'wind'; e.wt = tw; e.wa = a; }
        else if (e.ai === 'ranged' && d < e.range * 1.25) { e.state = 'wind'; e.wt = tw; e.wa = a; }
        else if (e.ai === 'charge' && d < e.range) { e.state = 'wind'; e.wt = tw; e.wa = a; }
        else if (e.ai === 'caster' && d < e.range * 1.3) { e.state = 'wind'; e.wt = tw; e.wa = a; E.zones.push({ kind: 'circle', x: tgt.x, y: tgt.y, r: 58, delay: tw + 0.35, d0: tw + 0.35, dmg: e.dmg, from: 'e', col: '#ff5470', src: e, linger: 1.6 }); }
      }
    } else if (e.state === 'wind') {
      e.wt -= dt;
      if (e.wt <= 0) {
        e.cd = e.cdMax * rand(0.85, 1.2); e.state = 'move';
        if (s.blind > 0 && chance(0.4)) { fxText(e.x, e.y - e.r, 'miss', '#aaa'); continue; }
        if (e.ai === 'melee') { fxArc(e.x, e.y, e.wa, 1.6, e.reach + e.r, '#ff5470', 0.12); const hitD = dist(tgt, e); if (hitD < e.reach + e.r + p.r + 4 && Math.abs(angDiff(Math.atan2(tgt.y - e.y, tgt.x - e.x), e.wa)) < 1.0) { if (tgt === p) hurtPlayer(e.dmg, e); else if (tgt.hp != null && tgt.t !== 'decoy') tgt.hp -= e.dmg; } }
        if (e.ai === 'slam') { fxRing(e.x, e.y, e.reach, '#ff5470', 0.3, 5); E.shake += 2; if (dist(p, e) < e.reach + p.r) hurtPlayer(e.dmg, e); }
        if (e.ai === 'ranged') { const n = e.elite ? 3 : 1; for (let i = 0; i < n; i++) enemyShot(e, e.wa + (i - (n - 1) / 2) * 0.22, 210, 6, e.dmg); }
        if (e.ai === 'charge') { e.state = 'dash'; e.dt = 0.5; }
      }
    } else if (e.state === 'dash') {
      e.dt -= dt; e.x += Math.cos(e.wa) * 470 * dt; e.y += Math.sin(e.wa) * 470 * dt;
      if (dist(e, p) < e.r + p.r + 2 && !e.dhit) { e.dhit = true; hurtPlayer(e.dmg, e); }
      if (e.dt <= 0 || blocked(e.x + Math.cos(e.wa) * e.r, e.y + Math.sin(e.wa) * e.r)) { e.state = 'move'; e.dhit = false; e.cd = e.cdMax; }
    }
    // separation
    for (const o of E.enemies) { if (o === e || o.hp <= 0 || o.boss) continue; const dd = dist(o, e), mm = o.r + e.r; if (dd < mm && dd > 0) { e.x += (e.x - o.x) / dd * (mm - dd) * 0.5; e.y += (e.y - o.y) / dd * (mm - dd) * 0.5; } }
    collideCircle(e, e.r);
  }
}
function enemyShot(e, a, spd, r, dmg) { E.projs.push({ x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r, dmg, from: 'e', life: 3, col: e.boss ? e.col2 : '#ff5470', kind: 'eorb', src: e }); }
// ---------- bosses ----------
function bossStep(b, dt, spdMul) {
  const p = E.p, B = BOSSES[b.bid], ph = b.phase;
  b.inv -= dt; b.shieldT -= dt;
  if (b.crystals) { if (b.crystals.some(c => c.hp > 0)) b.inv = 0.2; else b.crystals = null; }
  if (b.orbitT > 0) { b.orbitT -= dt; for (let i = 0; i < 6; i++) { const a = E.t * 3.2 + i * 1.047, ox = b.x + Math.cos(a) * (b.r + 46), oy = b.y + Math.sin(a) * (b.r + 46); if (dist(p, { x: ox, y: oy }) < p.r + 10 && (!b.orbHit || E.t - b.orbHit > 0.5)) { b.orbHit = E.t; hurtPlayer(b.dmg * 0.6, b); } } }
  const hpF = b.hp / b.maxHp;
  if (ph < 2 && hpF < (ph === 0 ? 0.66 : 0.33)) { b.phase++; b.state = 'phase'; b.stT = 1.3; b.inv = 1.3; b.seq = []; E.zones = E.zones.filter(z => z.from !== 'e'); SFX.roar(); E.shake = 10; showCry(B.n + (b.phase === 2 ? ' · FINAL PHASE' : ' · PHASE 2')); fxRing(b.x, b.y, 220, b.col2, 0.6, 8); if (dist(p, b) < 200) { const a = Math.atan2(p.y - b.y, p.x - b.x); p.x += Math.cos(a) * 90; p.y += Math.sin(a) * 90; } return; }
  const sp = b.spd * spdMul * (b.transformed ? 1.3 : 1) * (1 + ph * 0.1);
  b.face = Math.atan2(p.y - b.y, p.x - b.x);
  if (b.state === 'phase') { b.stT -= dt; if (b.stT <= 0) b.state = 'idle'; return; }
  if (b.state === 'idle') {
    b.stT -= dt; const d = dist(p, b);
    if (d > 150) { b.x += Math.cos(b.face) * sp * 0.6 * dt; b.y += Math.sin(b.face) * sp * 0.6 * dt; }
    else if (d < 90) { b.x -= Math.cos(b.face) * sp * 0.4 * dt; b.y -= Math.sin(b.face) * sp * 0.4 * dt; }
    if (b.stT <= 0) { const moves = B.phases[ph]; let mv = pick(moves); if (mv === b.lastMv && moves.length > 1) mv = pick(moves); b.lastMv = mv; startMove(b, mv); }
    return;
  }
  if (b.state === 'move') { b.mt -= dt; if (b.mtick) b.mtick(dt); if (b.mt <= 0) { b.state = 'idle'; b.stT = rand(0.55, 1.0) * (1 - ph * 0.15); b.mtick = null; } }
}
function tele() { return P.race === 'light' && P.light.mark === 'percept' ? 1.5 : 1; }
function bossFan(b, n, spread, spd) { const a0 = Math.atan2(E.p.y - b.y, E.p.x - b.x); for (let i = 0; i < n; i++) enemyShot(b, a0 + (i - (n - 1) / 2) * (spread / Math.max(1, n - 1)), spd, 7, b.dmg * 0.7); }
function startMove(b, mv) {
  const p = E.p, ph = b.phase, T = tele();
  b.state = 'move'; b.mt = 1; b.mtick = null;
  const dmg = b.dmg;
  switch (mv) {
    case 'dash': case 'dash3': {
      let n = mv === 'dash3' ? 3 : 1, i = 0;
      const one = () => { const a = Math.atan2(p.y - b.y, p.x - b.x), wt = (n > 1 ? 0.45 : 0.7) * T; const z = { kind: 'line', x: b.x, y: b.y, ang: a, len: 360, w: b.r * 2, delay: wt, d0: wt, dmg: 0, from: 'e', col: '#ff5470', tele: true }; E.zones.push(z);
        let t = wt, dashing = 0; b.mtick = dt => { t -= dt; if (t <= 0 && dashing === 0) { dashing = 0.6; } if (dashing > 0) { dashing -= dt; b.x += Math.cos(a) * 600 * dt; b.y += Math.sin(a) * 600 * dt; if (dist(p, b) < b.r + p.r && !b.dhit) { b.dhit = true; hurtPlayer(dmg, b); } if (dashing <= 0 || b.x < 40 || b.x > WW - 40 || b.y < 40 || b.y > WH - 40) { dashing = -1; b.dhit = false; i++; if (i < n) one(); else b.mt = 0.3; } } }; };
      b.mt = 99; one(); break; }
    case 'spin': E.zones.push({ kind: 'circle', x: b.x, y: b.y, r: b.r + 85, delay: 0.65 * T, d0: 0.65 * T, dmg, from: 'e', col: '#ff5470', src: b, follow: b }); b.mt = 0.9; break;
    case 'slam': { const r = b.kind === 'giant' ? 130 : 90; E.zones.push({ kind: 'circle', x: p.x, y: p.y, r, delay: 0.9 * T, d0: 0.9 * T, dmg: dmg * 1.2, from: 'e', col: '#ff5470', src: b }); b.mt = 1.1; break; }
    case 'waves': { let k = 0; b.mt = 1.4; b.mtick = dt => { b.wv = (b.wv || 0) - dt; if (b.wv <= 0 && k < 3) { b.wv = 0.4; k++; E.zones.push({ kind: 'wave', x: b.x, y: b.y, rad: b.r, spd: 260, w: 14, max: 520, dmg: dmg * 0.8, from: 'e', col: b.col2, hitDone: false }); } }; break; }
    case 'fan': { const n = 7 + ph * 2; E.fx.push({ ring: true, x: b.x, y: b.y, r0: b.r, r: b.r + 14, col: '#ff5470', life: 0.35 * T, max: 0.35 * T, w: 3 }); setTimeout(() => E && b.hp > 0 && bossFan(b, n, 1.1, 250), 350 * T); b.mt = 0.8; break; }
    case 'ring': { const n = 16 + ph * 4; setTimeout(() => { if (!E || b.hp <= 0) return; for (let i = 0; i < n; i++) enemyShot(b, i * 6.283 / n + rand(0, 0.2), 200, 7, dmg * 0.6); }, 400 * T); fxRing(b.x, b.y, b.r + 20, '#ff5470', 0.4 * T); b.mt = 0.9; break; }
    case 'spiral': { let a = 0; b.mt = 2.2; b.mtick = dt => { b.sp_ = (b.sp_ || 0) - dt; if (b.sp_ <= 0) { b.sp_ = 0.09; a += 0.42; enemyShot(b, a, 190, 6, dmg * 0.5); enemyShot(b, a + Math.PI, 190, 6, dmg * 0.5); } }; break; }
    case 'beam': { const a = Math.atan2(p.y - b.y, p.x - b.x); E.zones.push({ kind: 'line', x: b.x, y: b.y, ang: a, len: 700, w: 30, delay: 0.9 * T, d0: 0.9 * T, dmg: dmg * 1.3, from: 'e', col: b.col2, src: b, beam: 0.4 }); b.mt = 1.4; break; }
    case 'sweep': { const a = Math.atan2(p.y - b.y, p.x - b.x) - 1.1; E.zones.push({ kind: 'line', x: b.x, y: b.y, ang: a, len: 650, w: 6, delay: 0.8 * T, d0: 0.8 * T, dmg: 0, from: 'e', col: '#ff5470', tele: true });
      setTimeout(() => { if (E && b.hp > 0) E.zones.push({ kind: 'sweep', x: b.x, y: b.y, ang: a, spin: 2.2 / 1.4, len: 650, w: 26, t: 1.4, dmg: dmg * 0.9, from: 'e', col: b.col2, hitCd: {} }); }, 800 * T); b.mt = 2.4; break; }
    case 'rain': { const n = 6 + ph * 2; for (let i = 0; i < n; i++) { const x = clamp(p.x + rand(-150, 150), 40, WW - 40), y = clamp(p.y + rand(-150, 150), 40, WH - 40), dl = (0.8 + i * 0.12) * T; E.zones.push({ kind: 'circle', x, y, r: 52, delay: dl, d0: dl, dmg: dmg * 0.8, from: 'e', col: b.col2 }); } b.mt = 1.2; break; }
    case 'summon': { const ts = ['grunt', 'runner', 'shooter', 'swarm']; const n = 2 + ph; for (let i = 0; i < n; i++) spawnEnemy(pick(ts), { x: b.x + rand(-90, 90), y: b.y + rand(-90, 90) }); b.mt = 0.8; break; }
    case 'teleport': { fxBurst(b.x, b.y, b.col, 14); let k = 0; do { b.x = rand(80, WW - 80); b.y = rand(100, WH - 100); k++; } while ((dist(b, p) < 180 || dist(b, p) > 340 || blocked(b.x, b.y)) && k < 30); fxBurst(b.x, b.y, b.col, 14); setTimeout(() => E && b.hp > 0 && bossFan(b, 5 + ph * 2, 0.9, 260), 380 * T); b.mt = 0.8; break; }
    case 'clones': { for (let i = 0; i < 2; i++) { const c = { id: Math.random(), t: 'clone', boss: b, x: clamp(p.x + rand(-200, 200), 60, WW - 60), y: clamp(p.y + rand(-220, -120), 60, WH - 60), r: b.r, hp: 60 + ph * 30, maxHp: 60 + ph * 30, st: {}, kb: { x: 0, y: 0 }, col: b.col, col2: b.col2, kind: b.kind, life: 9, cd: 1.2, spawnT: 0.3, face: 0, dmg: b.dmg }; E.enemies.push(c); } b.mt = 0.7; break; }
    case 'zone': { for (let i = 0; i < 3; i++) E.hazards.push({ x: clamp(p.x + rand(-140, 140), 50, WW - 50), y: clamp(p.y + rand(-140, 140), 50, WH - 50), r: rand(40, 60), kind: E.area.hazard, t: 6 }); b.mt = 0.6; break; }
    case 'pull': { E.zones.push({ kind: 'pullP', x: b.x, y: b.y, t: 1.5, r: 420, col: b.col2 }); setTimeout(() => E && b.hp > 0 && startMove(b, 'spin'), 1500); b.mt = 99; break; }
    case 'shield': b.shieldT = 4; fxRing(b.x, b.y, b.r + 18, '#a0dcff', 0.6, 5); { let k = 0; b.mt = 2; b.mtick = dt => { b.sh_ = (b.sh_ || 0) - dt; if (b.sh_ <= 0 && k < 3) { b.sh_ = 0.6; k++; for (let i = 0; i < 12; i++) enemyShot(b, i * 0.5236 + k * 0.26, 170, 6, dmg * 0.5); } }; } break;
    case 'throw': { let k = 0; b.mt = 1.6; b.mtick = dt => { b.th_ = (b.th_ || 0) - dt; if (b.th_ <= 0 && k < 3) { b.th_ = 0.45; k++; const a = Math.atan2(p.y - b.y, p.x - b.x); E.zones.push({ kind: 'line', x: b.x, y: b.y, ang: a, len: 300, w: 8, delay: 0.3 * T, d0: 0.3 * T, dmg: 0, from: 'e', col: '#ff5470', tele: true }); setTimeout(() => { if (!E || b.hp <= 0) return; E.projs.push({ x: b.x, y: b.y, vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, r: 13, dmg: dmg, from: 'e', life: 2, col: '#8a7a5a', kind: 'prop', pk: pick(['crate', 'barrel', 'stone']), src: b }); }, 300 * T); } }; break; }
    case 'mirror': startMove(b, P.race === 'light' ? 'fan' : P.race === 'blade' ? 'dash3' : P.race === 'mask' ? 'beam' : 'throw'); return;
    case 'bladestorm': b.orbitT = 4.5; showCry('Blade Storm'); b.mt = 1; break;
    case 'icefloor': for (let i = 0; i < 4; i++) E.hazards.push({ x: clamp(p.x + rand(-170, 170), 50, WW - 50), y: clamp(p.y + rand(-170, 170), 50, WH - 50), r: rand(50, 75), kind: 'ice', t: 9 }); fxRing(b.x, b.y, 160, '#cff6ff', 0.5, 4); SFX.elem('ice'); b.mt = 0.7; break;
    case 'seal': E.zones.push({ kind: 'circle', x: p.x, y: p.y, r: 70, delay: 0.8 * T, d0: 0.8 * T, dmg: dmg * 0.5, from: 'e', col: '#d0233a', src: b, seal: true }); b.mt = 1; break;
    case 'pack': for (let i = 0; i < 3 + ph; i++) { const a = i * 6.283 / (3 + ph); spawnEnemy('runner', { x: clamp(p.x + Math.cos(a) * 190, 50, WW - 50), y: clamp(p.y + Math.sin(a) * 190, 50, WH - 50) }); } b.mt = 0.8; break;
    case 'debris': { const n = 10 + ph * 3; for (let i = 0; i < n; i++) { const x0 = clamp(p.x + rand(-220, 220), 40, WW - 40), y0 = clamp(p.y + rand(-220, 220), 40, WH - 40), dl = (0.7 + i * 0.07) * T; E.zones.push({ kind: 'circle', x: x0, y: y0, r: 40, delay: dl, d0: dl, dmg: dmg * 0.7, from: 'e', col: '#8a6a3a' }); } b.mt = 1.4; break; }
    case 'afterimage': { let k = 0; const pts = []; b.mt = 2.2; b.mtick = dt => { b.ai_ = (b.ai_ || 0) - dt; if (b.ai_ <= 0 && k < 4) { b.ai_ = 0.35; k++; pts.push({ x: b.x, y: b.y }); E.zones.push({ kind: 'circle', x: b.x, y: b.y, r: 62, delay: 0.9 * T, d0: 0.9 * T, dmg: dmg * 0.8, from: 'e', col: b.col2 }); fxBurst(b.x, b.y, b.col, 10); const a = Math.atan2(p.y - b.y, p.x - b.x); b.x = clamp(b.x + Math.cos(a) * 140, 50, WW - 50); b.y = clamp(b.y + Math.sin(a) * 140, 50, WH - 50); } }; break; }
    case 'pillars': { const a0 = rand(0, 6.28); for (let i = 0; i < 4; i++) E.zones.push({ kind: 'line', x: b.x, y: b.y, ang: a0 + i * 1.5708, len: 600, w: 6, delay: 0.8 * T, d0: 0.8 * T, dmg: 0, from: 'e', col: '#ff5470', tele: true });
      setTimeout(() => { if (E && b.hp > 0) for (let i = 0; i < 4; i++) E.zones.push({ kind: 'sweep', x: b.x, y: b.y, ang: a0 + i * 1.5708, spin: 1.1, len: 600, w: 22, t: 2.4, dmg: dmg * 0.8, from: 'e', col: b.col2 === '#111111' ? '#ffffff' : b.col2, hitCd: {}, anchor: b }); }, 800 * T); b.mt = 3.3; break; }
    case 'crystals': { b.crystals = []; for (let i = 0; i < 3; i++) { const a = i * 2.094; const c = spawnEnemy('crystal', { x: clamp(b.x + Math.cos(a) * 170, 50, WW - 50), y: clamp(b.y + Math.sin(a) * 170, 50, WH - 50) }); b.crystals.push(c); } showCry('Break the crystals!'); b.mt = 1; break; }
    case 'magnet': E.zones.push({ kind: 'pullP', x: b.x, y: b.y, t: 1.8, r: 500, col: b.col2 }); for (const q of E.props) if (!q.dead && dist(q, b) < 520) { const a = Math.atan2(b.y - q.y, b.x - q.x); q.x += Math.cos(a) * 80; q.y += Math.sin(a) * 80; } setTimeout(() => E && b.hp > 0 && startMove(b, 'throw'), 1700); b.mt = 99; break;
    case 'clockstop': E.zones.push({ kind: 'clock', x: p.x, y: p.y, t: 1.3 * T, max: 1.3 * T, src: b }); for (let i = 0; i < 4; i++) setTimeout(() => SFX.click(), i * 300); b.mt = 1.6; break;
    case 'boxin': { const cx = p.x, cy = p.y; [[0, -95], [0, 95], [-95, 0], [95, 0]].forEach(([dx, dy]) => E.walls.push({ x: clamp(cx + dx, 30, WW - 30), y: clamp(cy + dy, 30, WH - 30), r: 52, t: 4.5, col: b.col2, enemy: true })); for (let i = 0; i < 5; i++) { const dl = (1 + i * 0.35) * T; E.zones.push({ kind: 'circle', x: cx + rand(-50, 50), y: cy + rand(-50, 50), r: 42, delay: dl, d0: dl, dmg: dmg * 0.7, from: 'e', col: b.col2 }); } b.mt = 2.2; break; }
    case 'darkness': E.darkT = 6; showCry('The lanterns go out'); b.mt = 0.6; break;
    case 'puppets': { b.puppets = (b.puppets || []).filter(q => q.hp > 0); const n = Math.max(0, 3 + ph - b.puppets.length); for (let i = 0; i < n; i++) { const q = spawnEnemy('grunt', { x: clamp(b.x + rand(-140, 140), 50, WW - 50), y: clamp(b.y + rand(-140, 140), 50, WH - 50) }); q.col = '#efe8d4'; q.name = 'Paper Doll'; b.puppets.push(q); } b.mt = 0.8; break; }
    case 'burrow': { b.hidden = true; b.inv = 9; let tt = 2.2, surf = false; b.mt = 99; b.mtick = dt => { tt -= dt; const a = Math.atan2(p.y - b.y, p.x - b.x); if (tt > 0.6) { b.x += Math.cos(a) * 200 * dt; b.y += Math.sin(a) * 200 * dt; } else if (!b.er) { b.er = true; E.zones.push({ kind: 'circle', x: b.x, y: b.y, r: 95, delay: 0.6 * T, d0: 0.6 * T, dmg: dmg * 1.3, from: 'e', col: '#b89a6a', src: b }); } if (tt <= 0 && !surf) { surf = true; b.hidden = false; b.inv = 0; b.er = false; b.mt = 0.4; for (let i = 0; i < 10; i++) enemyShot(b, i * 0.628, 200, 6, dmg * 0.5); E.shake += 6; } }; break; }
    case 'assemble': { const near = E.props.filter(q => !q.dead && !q.lift).sort((q1, q2) => dist(q1, b) - dist(q2, b)).slice(0, 3); near.forEach(q => { q.dead = true; fxLine(q.x, q.y, b.x, b.y, '#ff8a2e', 3, 0.5); b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.04); }); if (near.length) fxText(b.x, b.y - b.r - 10, 'REBUILDING', '#5fe08a'); else startMove(b, 'slam'); b.mt = 0.9; break; }
    case 'arrowwall': { const fromTop = p.y > b.y, gap = rand(80, WW - 80), y0 = fromTop ? Math.max(30, p.y - 330) : Math.min(WH - 30, p.y + 330), dir = fromTop ? 1 : -1;
      E.zones.push({ kind: 'line', x: 20, y: y0, ang: 0, len: WW - 40, w: 8, delay: 0.7 * T, d0: 0.7 * T, dmg: 0, from: 'e', col: '#ff5470', tele: true });
      setTimeout(() => { if (!E || b.hp <= 0) return; for (let xx = 24; xx < WW - 20; xx += 26) { if (Math.abs(xx - gap) < 52) continue; E.projs.push({ x: xx, y: y0, vx: 0, vy: dir * 210, r: 7, dmg: dmg * 0.7, from: 'e', life: 3.5, col: b.col2 === '#111111' ? '#ffffff' : b.col2, kind: 'eorb', src: b }); } }, 700 * T); b.mt = 1.5; break; }
    case 'cuts': { const n = 5 + ph * 2; for (let i = 0; i < n; i++) { const a = rand(0, Math.PI), cx = p.x + rand(-80, 80), cy = p.y + rand(-80, 80); E.zones.push({ kind: 'line', x: cx - Math.cos(a) * 260, y: cy - Math.sin(a) * 260, ang: a, len: 520, w: 16, delay: (1.0 + i * 0.05) * T, d0: (1.0 + i * 0.05) * T, dmg: dmg * 0.7, from: 'e', col: b.col2 }); } showCry('Thousand Cuts'); b.mt = 1.6; break; }
    case 'flood': { const down = p.y > b.y; const y0 = down ? Math.max(0, p.y - 360) : Math.min(WH, p.y + 360); E.zones.push({ kind: 'band', y: y0, vy: down ? 230 : -230, h: 46, t: 3.2, dmg: dmg * 0.8, from: 'e', col: '#5fd6c8' }); if (ph >= 1) setTimeout(() => E && b.hp > 0 && E.zones.push({ kind: 'band', y: down ? Math.max(0, p.y - 360) : Math.min(WH, p.y + 360), vy: down ? 260 : -260, h: 46, t: 3.2, dmg: dmg * 0.8, from: 'e', col: '#5fd6c8' }), 900); showCry('The water rises'); b.mt = 1.8; break; }
    case 'molten': for (let i = 0; i < 4 + ph; i++) E.hazards.push({ x: clamp(p.x + rand(-200, 200), 50, WW - 50), y: clamp(p.y + rand(-200, 200), 50, WH - 50), r: rand(45, 70), kind: 'fire', t: 8 }); E.zones.push({ kind: 'wave', x: b.x, y: b.y, rad: b.r, spd: 240, w: 16, max: 520, dmg: dmg * 0.7, from: 'e', col: '#ff7a2e' }); SFX.elem('fire'); b.mt = 1; break;
    case 'meteor': for (let i = 0; i < 3 + ph; i++) { const mx = clamp(p.x + rand(-140, 140), 60, WW - 60), my = clamp(p.y + rand(-140, 140), 60, WH - 60), dl = (1.2 + i * 0.35) * T; E.zones.push({ kind: 'circle', x: mx, y: my, r: 95, delay: dl, d0: dl, dmg: dmg * 1.1, from: 'e', col: '#b07bff', meteor: true }); } b.mt = 2; break;
    case 'anchor': E.zones.push({ kind: 'circle', x: b.x, y: b.y, r: 270, delay: 0.7 * T, d0: 0.7 * T, dmg: 0, from: 'e', col: '#ff5470', tele: true, follow: b }); setTimeout(() => { if (E && b.hp > 0) E.zones.push({ kind: 'sweep', x: b.x, y: b.y, ang: Math.atan2(p.y - b.y, p.x - b.x) - 1.5, spin: 3.4, len: 260, w: 34, t: 1.7, dmg: dmg, from: 'e', col: '#6a7a8a', hitCd: {}, anchor: b }); }, 700 * T); b.mt = 2.6; break;
    case 'gale': { const fromLeft = chance(0.5), gap = clamp(p.y + rand(-120, 120), 80, WH - 80), x0 = fromLeft ? 20 : WW - 20; E.zones.push({ kind: 'line', x: x0, y: 20, ang: Math.PI / 2, len: WH - 40, w: 8, delay: 0.7 * T, d0: 0.7 * T, dmg: 0, from: 'e', col: '#ff5470', tele: true });
      setTimeout(() => { if (!E || b.hp <= 0) return; for (let yy = 24; yy < WH - 20; yy += 26) { if (Math.abs(yy - gap) < 56) continue; E.projs.push({ x: x0, y: yy, vx: fromLeft ? 300 : -300, vy: 0, r: 7, dmg: dmg * 0.7, from: 'e', life: 3.5, col: '#e8f0ff', kind: 'eorb', src: b }); } }, 700 * T); b.mt = 1.6; break; }
    case 'transform': if (!b.transformed) { b.transformed = true; b.r *= 1.2; showCry(BOSSES[b.bid].n + ' transforms!'); SFX.roar(); fxRing(b.x, b.y, 200, b.col2, 0.8, 8); } b.mt = 0.6; break;
  }
}
function onBossDown(b) {
  if (E.bosses.every(q => q.hp <= 0)) { const secs = E.t - (E.bossStart || 0); E.bossTime = secs; E.zones = E.zones.filter(z => z.from !== 'e'); E.projs = E.projs.filter(q => q.from !== 'e'); for (const e of E.enemies) if (!e.boss) e.hp = 0; SFX.win(); showCry(BOSSES[b.bid].n + ' defeated'); }
}
// ---------- projectiles & zones ----------
function projStep(dt) {
  const p = E.p;
  for (const q of E.projs) {
    q.life -= dt;
    if (q.homing && q.from === 'p') { const t = nearestEnemy(q.x, q.y, 260); if (t) { const a = Math.atan2(t.y - q.y, t.x - q.x), sp = Math.hypot(q.vx, q.vy), cur = Math.atan2(q.vy, q.vx), na = cur + clamp(angDiff(a, cur), -4 * dt, 4 * dt); q.vx = Math.cos(na) * sp; q.vy = Math.sin(na) * sp; } }
    q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.x < 0 || q.x > WW || q.y < 0 || q.y > WH) q.life = 0;
    if (q.kind !== 'crescent' && q.kind !== 'lance' && (blocked(q.x, q.y))) { q.life = 0; if (q.explode) blast(q.x, q.y, q.explode, 18, '#ffb36b'); if (q.kind === 'prop') fxBurst(q.x, q.y, '#8a7a5a', 8); }
    if (q.from === 'e' && E.walls.some(w => dist(w, q) < w.r)) q.life = 0;
    if (q.life <= 0) continue;
    if (q.from === 'p') {
      for (const e of E.enemies) {
        if (e.hp <= 0 || e.spawnT > 0 || e.t === 'decoy' || q.hit.has(e)) continue;
        if (dist(e, q) < e.r + q.r) {
          q.hit.add(e); const far = Math.hypot(q.x - q.sx, q.y - q.sy) > 250;
          let elem = q.elem; if (q.prism) { elem = ['burn', 'chill', 'shock'][(E.p.shotCycle++) % 3]; }
          hitEnemy(e, q.dmg, q.kindDmg, { elem, kb: q.kind === 'prop' ? 220 : 40, ang: Math.atan2(q.vy, q.vx), far, crit: q.crit, combo: q.combo }); if (q.onHit) q.onHit(e, q);
          if (q.boom) blast(q.x, q.y, 45, q.dmg * q.boom, q.col);
          if (q.explode) blast(q.x, q.y, q.explode, 20, '#ffb36b');
          if (q.pierce-- <= 0) { q.life = 0; break; }
        }
      }
    } else if (dist(p, q) < p.r + q.r) { q.life = 0; hurtPlayer(q.dmg, q.src, q, { proj: true }); }
  }
  E.projs = E.projs.filter(q => q.life > 0);
}
function zoneStep(dt) {
  const p = E.p;
  for (const z of E.zones) {
    if (z.kind === 'band') { z.t -= dt; z.y += z.vy * dt; if (!z.hit && Math.abs(p.y - z.y) < z.h / 2 + p.r * 0.5) { z.hit = true; hurtPlayer(z.dmg, null, { x: p.x, y: z.y }); } if (z.t <= 0) z.dead = true; continue; }
    if (z.kind === 'clock') { z.t -= dt; if (z.t <= 0) { z.dead = true; if (p.dodgeT <= 0 && p.iframe <= 0) { p.stunT = 1.1; fxText(p.x, p.y - 34, 'FROZEN IN TIME', '#e8d7a8', true); } else fxText(p.x, p.y - 34, 'DODGED', '#fff', true); } continue; }
    if (z.kind === 'pullP') { z.t -= dt; const a = Math.atan2(z.y - p.y, z.x - p.x); if (p.dodgeT <= 0) { p.x += Math.cos(a) * 150 * dt; p.y += Math.sin(a) * 150 * dt; } if (z.t <= 0) z.dead = true; continue; }
    if (z.kind === 'wave' && z.from === 'p') { z.rad += z.spd * dt; z.hitSet = z.hitSet || new Set(); for (const e of E.enemies) if (e.hp > 0 && e.spawnT <= 0 && !z.hitSet.has(e) && Math.abs(dist(e, z) - z.rad) < z.w + e.r) { z.hitSet.add(e); hitEnemy(e, z.dmg, z.kindDmg || 'spirit', { kb: 120, ang: Math.atan2(e.y - z.y, e.x - z.x), sfx: false }); } if (z.rad > z.max) z.dead = true; continue; }
    if (z.kind === 'wave') { z.rad += z.spd * dt; const d = dist(p, z); if (!z.hitDone && Math.abs(d - z.rad) < z.w + p.r * 0.5) { z.hitDone = true; hurtPlayer(z.dmg, null, z, { unblockable: false }); } if (z.rad > z.max) z.dead = true; continue; }
    if (z.kind === 'field') {
      z.t -= dt; if (z.t <= 0) { z.dead = true; continue; }
      z.tk = (z.tk || 0) - dt; if (z.tk > 0) continue; z.tk = 0.33;
      for (const e of E.enemies) if (e.hp > 0 && e.t !== 'decoy' && dist(e, z) < z.r + e.r) {
        hitEnemy(e, z.dps * 0.33, 'spirit', { sfx: false, noGain: true, noStatus: true });
        if (z.root) applySt(e, 'root'); if (z.burnz) applySt(e, 'burn'); if (z.confuse && chance(0.3)) applySt(e, 'confuse');
        if (z.pullIn && !e.boss) { const a = Math.atan2(z.y - e.y, z.x - e.x); e.kb.x += Math.cos(a) * 140; e.kb.y += Math.sin(a) * 140; }
        if (z.siphon) { E.p.res = Math.min(E.p.resMax, E.p.res + 2); heal(0.8); }
      }
      continue;
    }
    if (z.kind === 'sweep') {
      z.t -= dt; z.ang += z.spin * dt; if (z.from === 'p') { z.x = p.x; z.y = p.y; } else if (z.anchor) { z.x = z.anchor.x; z.y = z.anchor.y; }
      if (z.t <= 0) { z.dead = true; continue; }
      if (z.from === 'e') { if (lineHit(z, p, p.r) && (!z.hitCd.p || E.t - z.hitCd.p > 0.6)) { z.hitCd.p = E.t; hurtPlayer(z.dmg, null, z, { unblockable: false }); } }
      else for (const e of E.enemies) if (e.hp > 0 && e.t !== 'decoy' && lineHit(z, e, e.r) && (!z.hitCd[e.id] || E.t - z.hitCd[e.id] > 0.3)) { z.hitCd[e.id] = E.t; hitEnemy(e, z.dmg, z.kindDmg || 'spirit', { sfx: false }); }
      continue;
    }
    if (z.follow && z.delay > 0) { if (z.follow === true) { z.x = p.x; z.y = p.y - 6; const t = nearestEnemy(p.x, p.y, 600); z.ang = t ? Math.atan2(t.y - p.y, t.x - p.x) : p.face; } else { z.x = z.follow.x; z.y = z.follow.y; } }
    if (z.delay > 0) { z.delay -= dt; if (z.delay <= 0) { z.fire = z.beam || 0.12; triggerZone(z); } continue; }
    if (z.fire > 0) { z.fire -= dt; if (z.linger) { z.linger -= dt; z.fire = Math.max(z.fire, 0.01); if (z.linger > 0 && dist(p, z) < z.r && (!z.lt || E.t - z.lt > 0.5)) { z.lt = E.t; hurtPlayer(z.dmg * 0.25, null, z, { hazard: true }); } } if (z.fire <= 0 && !(z.linger > 0)) z.dead = true; continue; }
    z.dead = true;
  }
  E.zones = E.zones.filter(z => !z.dead);
  for (const h of E.hazards) if (h.t != null) { h.t -= dt; if (h.t <= 0) h.dead = true; }
  E.hazards = E.hazards.filter(h => !h.dead);
}
function lineHit(z, o, r) { const dx = o.x - z.x, dy = o.y - z.y, c = Math.cos(z.ang), s = Math.sin(z.ang), along = dx * c + dy * s, perp = Math.abs(-dx * s + dy * c); return along > -r && along < z.len + r && perp < z.w / 2 + r; }
function triggerZone(z) {
  const p = E.p;
  if (z.tele) return;
  if (z.from === 'e') {
    if (z.kind === 'circle' && dist(p, z) < z.r + p.r * 0.5) { hurtPlayer(z.dmg, z.src, z); if (z.seal) { p.sealT = 4; showCry('Special sealed!'); } }
    if (z.kind === 'line' && lineHit(z, p, p.r)) hurtPlayer(z.dmg, z.src, z);
    if (z.kind === 'circle') { fxRing(z.x, z.y, z.r, z.col, 0.3, 4); E.shake += 2; }
  } else {
    for (const e of E.enemies.slice()) {
      if (e.hp <= 0 || e.t === 'decoy') continue;
      if ((z.kind === 'circle' && dist(e, z) < z.r + e.r) || (z.kind === 'line' && lineHit(z, e, e.r))) hitEnemy(e, z.dmg, z.kindDmg || 'spirit', { elem: z.elem, kb: 100, ang: Math.atan2(e.y - z.y, e.x - z.x), sfx: false, combo: z.combo });
    }
    if (z.kind === 'circle') { fxRing(z.x, z.y, z.r, z.col, 0.35, 5); fxBurst(z.x, z.y, z.col, 14, 200); SFX.boom(); }
  }
}
// ---------- end ----------
function endBattle(won) {
  if (E.done) return; E.done = true;
  const res = { won, hp: Math.max(0, Math.round(E.p.hp)), maxHp: E.p.maxHp, kills: E.kills, dmgTaken: E.dmgTaken, bossTime: E.bossTime, ult: E.p.ult, res: E.p.res };
  setTimeout(() => { const cb = E.cfg.onEnd; endBattleUI(); E = null; cb(res); }, won ? 1100 : 1400);
  if (!won) { showCry('You fall...'); }
}
// ---------- render ----------
function render() {
  if (!E) return;
  const cv = $('#bcv'), x = cv.getContext('2d'), sc = E.scale, A = E.area;
  const zs = sc * (1 + (E.zoomP || 0)), vw = cv.width / zs, vh = cv.height / zs;
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#050508'; x.fillRect(0, 0, cv.width, cv.height);
  const sx = (SV.settings.shake ? rand(-1, 1) * E.shake : 0), sy = (SV.settings.shake ? rand(-1, 1) * E.shake : 0);
  x.setTransform(zs, 0, 0, zs, (-E.cam.x + vw / 2 + sx) * zs, (-E.cam.y + vh / 2 + sy) * zs);
  // painted scene (floor, backdrop, decals, baked light)
  const SCv = E.scene.c; x.drawImage(SCv, -SC_OX, -SC_OY, SCv.width / SC_S, SCv.height / SC_S);
  drawLightsLive(x, E);
  if (E.decor) for (const d of E.decor) if (d.floor) drawDecor(x, d, E.t);
  // hazards
  for (const h of E.hazards) drawHazard(x, h);
  // motes
  for (const mo of E.motes) { if (mo.gone) continue; x.fillStyle = hexA(P.race === 'light' ? P.light.col : '#ffffff', P.race === 'light' ? 0.85 : 0.25); for (let i = 0; i < 4; i++) { const a = mo.t * 1.5 + i * 1.57; x.beginPath(); x.arc(mo.x + Math.cos(a) * 7, mo.y + Math.sin(a * 1.3) * 7, 1.8, 0, 7); x.fill(); } }
  // corpses
  for (const c of E.corpses) { x.globalAlpha = Math.min(1, c.t); x.fillStyle = hexA(c.col, 0.5); x.beginPath(); x.ellipse(c.x, c.y, c.r, c.r * 0.5, 0, 0, 7); x.fill(); x.strokeStyle = P.mask.auraCol; x.setLineDash([3, 3]); x.beginPath(); x.arc(c.x, c.y, c.r + 6, 0, 7); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; }
  // obstacles, props, walls
  for (const w of E.walls) { x.fillStyle = hexA(w.ward ? '#ffd36b' : (w.col || '#ffc24a'), 0.35); x.strokeStyle = w.ward ? '#ffd36b' : (w.col || '#ffc24a'); x.lineWidth = 2; x.beginPath(); x.arc(w.x, w.y, w.r, 0, 7); x.fill(); x.stroke(); }
  // zones (telegraphs under units)
  for (const z of E.zones) drawZone(x, z);
  // units sorted by y
  const units = E.enemies.filter(e => e.hp > 0 || e.t === 'decoy').map(e => ({ y: e.y, e }));
  units.push({ y: E.p.y, pl: true });
  for (const o of E.obst) units.push({ y: o.y, ob: o });
  if (E.decor) for (const d of E.decor) if (!d.floor) units.push({ y: d.y, dc: d });
  if (E.folk) for (const f of E.folk) units.push({ y: f.y, fk: f });
  const relRange = P.race === 'relic' ? 170 * (1 + E.m.propRange) * (P.relic.object === 'ring' ? 1.6 : 1) : 0;
  for (const q of E.props) if (!q.dead) units.push({ y: q.y, pr: q });
  units.sort((a, b) => a.y - b.y);
  for (const u of units) {
    if (u.ob) { drawObstacle(x, u.ob, E.scene.T, E.t); continue; }
    if (u.dc) { drawDecor(x, u.dc, E.t); continue; }
    if (u.fk) { drawFolk(x, u.fk); continue; }
    if (u.pr) { drawProp25(x, u.pr, A, relRange && dist(u.pr, E.p) < relRange); continue; }
    if (u.pl) drawPlayer(x);
    else { const e = u.e; if (e.hidden) { x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(e.x, e.y, e.r * 1.4, e.r * 0.6, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(184,154,106,.7)'; x.lineWidth = 2; x.beginPath(); x.arc(e.x, e.y, e.r + Math.sin(E.t * 12) * 3, 0, 7); x.stroke(); continue; }
      if (e.spawnT > 0) { x.strokeStyle = hexA(e.col, 0.8); x.lineWidth = 2; x.beginPath(); x.arc(e.x, e.y, e.r * (1.6 - e.spawnT), 0, 7); x.stroke(); continue; }
      const ks = e.boss ? 1.5 : 1.42, sq = e.hitT > 0 ? 1 + e.hitT * 2 : 1; x.save(); x.translate(e.x, e.y); x.scale(ks * sq, ks / sq); x.translate(-e.x, -e.y); drawEnemy(x, e, E.t); x.restore();
      if (e.flash > 0) { x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgba(255,255,255,${e.flash * 6})`; x.beginPath(); x.ellipse(e.x, e.y - e.r * 0.3, e.r * 1.25, e.r * 1.35, 0, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over'; }
      if (e.state === 'wind' && !e.boss) { x.strokeStyle = 'rgba(255,84,112,.9)'; x.lineWidth = 2; if (e.ai === 'melee') { x.beginPath(); x.arc(e.x, e.y, e.reach + e.r, e.wa - 0.8, e.wa + 0.8); x.stroke(); } if (e.ai === 'slam') { x.fillStyle = `rgba(255,84,112,${0.25 * (1 - e.wt / e.wind)})`; x.beginPath(); x.arc(e.x, e.y, e.reach, 0, 7); x.fill(); x.stroke(); } if (e.ai === 'charge') { x.setLineDash([6, 6]); x.beginPath(); x.moveTo(e.x, e.y); x.lineTo(e.x + Math.cos(e.wa) * 240, e.y + Math.sin(e.wa) * 240); x.stroke(); x.setLineDash([]); } if (e.ai === 'ranged') { x.beginPath(); x.arc(e.x, e.y, e.r + 4, 0, 7); x.stroke(); } } }
  }
  if (E.dying) for (const d of E.dying) { x.globalAlpha = d.t / 0.55 * 0.8; x.save(); x.translate(d.e.x, d.e.y - (0.55 - d.t) * 40); x.scale(1.25 + (0.55 - d.t), 1.25 - (0.55 - d.t) * 0.8); x.translate(-d.e.x, -d.e.y); d.e.hp = 1; drawEnemy(x, d.e, E.t); x.restore(); x.globalAlpha = 1; }
  drawCanopies(x, E, E.t); if (E.decor) for (const d of E.decor) drawDecorCanopy(x, d, E.t);
  for (const b of E.bosses) if (b.hp > 0 && b.orbitT > 0) for (let i = 0; i < 6; i++) { const a = E.t * 3.2 + i * 1.047, ox = b.x + Math.cos(a) * (b.r + 46), oy = b.y + Math.sin(a) * (b.r + 46); x.save(); x.translate(ox, oy); x.rotate(a + 1.57); x.fillStyle = '#e8eef8'; x.shadowColor = '#ff9b5a'; x.shadowBlur = 8; x.beginPath(); x.moveTo(0, -12); x.lineTo(3, 0); x.lineTo(0, 12); x.lineTo(-3, 0); x.fill(); x.restore(); x.shadowBlur = 0; }
  for (const b of E.bosses) if (b.hp > 0 && b.puppets) for (const q of b.puppets) if (q.hp > 0) { x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(b.x, b.y - b.r); x.lineTo(q.x, q.y - q.r); x.stroke(); }
  // orbiting
  const p = E.p;
  for (let i = 0; i < E.m.orbit; i++) { const a = p.orbitA + i * 6.28 / E.m.orbit; x.fillStyle = '#9aa3b5'; x.fillRect(p.x + Math.cos(a) * 44 - 4, p.y + Math.sin(a) * 44 - 4, 8, 8); }
  for (const o of E.orbs) { const ox = p.x + Math.cos(o.a) * o.r, oy = p.y + Math.sin(o.a) * o.r; x.strokeStyle = o.col; x.lineWidth = 3; x.beginPath(); x.moveTo(ox - Math.cos(o.a + 1.57) * 10, oy - Math.sin(o.a + 1.57) * 10); x.lineTo(ox + Math.cos(o.a + 1.57) * 10, oy + Math.sin(o.a + 1.57) * 10); x.stroke(); }
  // projectiles
  for (const q of E.projs) drawProj(x, q);
  // fx
  for (const f of E.fx) {
    const k = f.life / f.max; x.globalAlpha = Math.max(0, k);
    if (f.draw) { f.draw(x, f, k); x.globalAlpha = 1; continue; }
    if (f.ring) { x.strokeStyle = f.col; x.lineWidth = f.w; x.beginPath(); x.arc(f.x, f.y, lerp(f.r, f.r0, k), 0, 7); x.stroke(); }
    else if (f.arc) { const prog = Math.min(1, (1 - k) * 3), a0 = f.ang - f.a / 2, a1 = a0 + f.a * prog, R0 = f.range * 0.92;
      x.globalAlpha = Math.min(1, k * 1.6); x.fillStyle = f.col; x.beginPath(); const N = 14;
      for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N, w = Math.sin(i / N * Math.PI) * f.range * 0.32 + 1; x.lineTo(f.x + Math.cos(a) * (R0 + w * 0.3), f.y + Math.sin(a) * (R0 + w * 0.3)); }
      for (let i = N; i >= 0; i--) { const a = a0 + (a1 - a0) * i / N, w = Math.sin(i / N * Math.PI) * f.range * 0.32 + 1; x.lineTo(f.x + Math.cos(a) * (R0 - w), f.y + Math.sin(a) * (R0 - w)); }
      x.closePath(); x.fill(); x.strokeStyle = 'rgba(10,8,16,.85)'; x.lineWidth = 1.6; x.beginPath(); x.arc(f.x, f.y, R0 - f.range * 0.18, a0 + f.a * 0.1, a1 - f.a * 0.05); x.stroke(); }
    else if (f.spark) { x.strokeStyle = f.col; x.lineWidth = 2; x.beginPath(); x.moveTo(f.x, f.y); x.lineTo(f.x - f.vx * 0.04, f.y - f.vy * 0.04); x.stroke(); }
    else if (f.wisp) { x.fillStyle = f.col; x.shadowColor = f.col; x.shadowBlur = 8; x.beginPath(); x.arc(f.x, f.y, f.size, 0, 7); x.fill(); x.shadowBlur = 0; }
    else if (f.line) { x.strokeStyle = f.col; x.lineWidth = f.w; x.beginPath(); x.moveTo(f.x, f.y); x.lineTo(f.x2, f.y2); x.stroke(); }
    else { x.fillStyle = f.col; x.fillRect(f.x - f.size / 2, f.y - f.size / 2, f.size, f.size); }
  }
  x.globalAlpha = 1;
  x.textAlign = 'center';
  for (const t of E.texts) { // pop in, drift up, fade; crits are larger, gold and outlined
    const age = (t.max || 1) - t.life, pop = 1 + (t.crit ? 0.75 : t.big ? 0.4 : 0.3) * Math.max(0, 1 - age / 0.13), fade = Math.min(1, t.life / 0.28);
    x.save(); x.translate(t.x, t.y); x.scale(pop, pop); if (t.crit) x.rotate(Math.sin(t.x) * 0.06); x.globalAlpha = fade;
    x.font = `${t.big ? 800 : 700} ${t.crit ? 17 : t.big ? 14 : 11}px "Cinzel", sans-serif`; x.textAlign = 'center'; x.lineJoin = 'round';
    x.lineWidth = t.crit ? 4.5 : 3; x.strokeStyle = t.crit ? 'rgba(40,10,0,.85)' : 'rgba(0,0,0,.7)'; x.strokeText(t.t, 0, 0);
    if (t.crit) { const g = x.createLinearGradient(0, -12, 0, 4); g.addColorStop(0, '#fff6c9'); g.addColorStop(1, '#ffb52e'); x.fillStyle = g; } else x.fillStyle = t.col;
    x.fillText(t.t, 0, 0); x.restore(); }
  x.globalAlpha = 1;
  // screen-space: ambience, foreground, joystick + hud
  x.setTransform(E.dpr, 0, 0, E.dpr, 0, 0);
  drawAmbient(x, E, innerWidth, innerHeight, E.lastDt || 0.016); drawForeground(x, E, innerWidth, innerHeight);
  if (E.darkT > 0) { const px = (p.x - E.cam.x) * zs / E.dpr + innerWidth / 2, py = (p.y - E.cam.y) * zs / E.dpr + innerHeight / 2; const g = x.createRadialGradient(px, py, 40, px, py, 150); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${Math.min(0.94, E.darkT)})`); x.fillStyle = g; x.fillRect(0, 0, innerWidth, innerHeight); }
  if (E.flare) { const k = E.flare.t / E.flare.max, px = (p.x - E.cam.x) * zs / E.dpr + innerWidth / 2, py = (p.y - E.cam.y) * zs / E.dpr + innerHeight / 2;
    x.fillStyle = `rgba(0,0,0,${0.45 * k})`; x.fillRect(0, 0, innerWidth, innerHeight);
    const pg = x.createLinearGradient(px - 40, 0, px + 40, 0); pg.addColorStop(0, hexA(E.flare.col, 0)); pg.addColorStop(0.5, hexA(E.flare.col, 0.75 * k)); pg.addColorStop(1, hexA(E.flare.col, 0)); x.fillStyle = pg; x.fillRect(px - 40 - (1 - k) * 60, 0, 80 + (1 - k) * 120, innerHeight);
    x.strokeStyle = hexA('#ffffff', 0.5 * k); x.lineWidth = 2; for (let i = 0; i < 28; i++) { const a = i * 0.224 + E.t, r0 = 90 + (1 - k) * 200; x.beginPath(); x.moveTo(px + Math.cos(a) * r0, py + Math.sin(a) * r0); x.lineTo(px + Math.cos(a) * (r0 + 160), py + Math.sin(a) * (r0 + 160)); x.stroke(); } }
  if (E.joy.on) { x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; x.beginPath(); x.arc(E.joy.ox, E.joy.oy, 52, 0, 7); x.stroke(); x.fillStyle = 'rgba(255,255,255,.3)'; x.beginPath(); x.arc(E.joy.ox + E.joy.x * 52, E.joy.oy + E.joy.y * 52, 22, 0, 7); x.fill(); }
  else if (!document.body.classList.contains('desk') && !document.body.classList.contains('nohints')) { x.fillStyle = 'rgba(255,255,255,.07)'; x.beginPath(); x.arc(90, innerHeight - 130, 52, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.font = '600 11px "Cinzel", sans-serif'; x.textAlign = 'center'; x.fillText('MOVE', 90, innerHeight - 126); }
  drawHUD(x);
}
function drawPlayer(x) {
  const p = E.p;
  if (p.iframe > 0 && p.dodgeT <= 0 && Math.floor(E.t * 20) % 2) x.globalAlpha = 0.5;
  if (p.ghosts) for (const g of p.ghosts) { x.globalAlpha = g.t * 2; drawHero(x, g.x, g.y, HERO_S, { face: g.face, t: E.t, form: p.form, aura: '#ffffff' }); }
  x.globalAlpha = p.iframe > 0 && p.dodgeT <= 0 && Math.floor(E.t * 20) % 2 ? 0.5 : 1;
  if (E.mirrors && p.form === 'ascend' && P.blade.element === 'illusion') { x.globalAlpha = 0.4; drawHero(x, p.x - 34, p.y + 6, 1, { face: p.face, t: E.t, form: p.form }); drawHero(x, p.x + 34, p.y + 6, 1, { face: p.face, t: E.t, form: p.form }); x.globalAlpha = 1; }
  if (p.flashT > 0) { x.strokeStyle = `rgba(255,255,255,${p.flashT / 1.4})`; x.lineWidth = 2; x.beginPath(); x.arc(p.x, p.y - 6, 24 + Math.sin(E.t * 30) * 2, 0, 7); x.stroke(); }
  if (p.form === 'ascend') { const rad = 130 * (1 + E.m.domain); x.strokeStyle = hexA(ELEMENTS[P.blade.element].col, 0.35); x.lineWidth = 2; x.beginPath(); x.arc(p.x, p.y, rad, 0, 7); x.stroke(); }
  for (let i = 0; i < p.shields; i++) { const a = E.t * 2 + i * 3.14; x.fillStyle = hexA(P.relic.col, 0.8); x.beginPath(); x.arc(p.x + Math.cos(a) * 22, p.y - 4 + Math.sin(a) * 22, 4, 0, 7); x.fill(); }
  drawHero(x, p.x, p.y, HERO_S, { face: p.face, t: E.t, form: p.form, moving: p.moving && p.dodgeT <= 0, hurt: p.hurtT > 0 ? p.hurtT * 4 : 0, lean: p.dodgeT > 0 ? Math.cos(p.face) * 0.35 : 0, swing: p.swingT > 0 ? Math.sin((0.16 - p.swingT) / 0.16 * Math.PI) * 1.1 * p.swing : 0 });
  if (p.stunT > 0) { x.strokeStyle = '#e8d7a8'; x.lineWidth = 2; x.beginPath(); x.arc(p.x, p.y - 8, 22, 0, 7); x.stroke(); x.fillStyle = '#e8d7a8'; x.font = '700 10px "Cinzel"'; x.textAlign = 'center'; x.fillText('FROZEN', p.x, p.y - 36); }
  if (p.devourT > 0) { x.fillStyle = hexA(P.mask.auraCol, 0.4); x.beginPath(); x.arc(p.x, p.y, 26, 0, 7); x.fill(); }
  x.globalAlpha = 1;
}
function polyRock(x, o) { x.moveTo(o.x + o.r, o.y); for (let i = 1; i < 7; i++) { const a = i / 7 * 6.283, r = o.r * (0.82 + ((i * 37) % 10) / 50); x.lineTo(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r); } x.closePath(); }
function drawProp(x, q, A) {
  x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(q.x + 3, q.y + q.r * 0.6, q.r, q.r * 0.45, 0, 0, 7); x.fill();
  const glow = P.race === 'relic' && E && dist(q, E.p) < 170 * (1 + E.m.propRange) * (P.relic.object === 'ring' ? 1.6 : 1);
  if (glow) { x.strokeStyle = hexA(P.relic.col, 0.7); x.lineWidth = 1.5; x.beginPath(); x.arc(q.x, q.y, q.r + 4, 0, 7); x.stroke(); }
  if (q.kind === 'crate') { x.fillStyle = '#8a6a3a'; x.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); x.strokeStyle = '#5a4020'; x.lineWidth = 1.5; x.strokeRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); x.beginPath(); x.moveTo(q.x - q.r, q.y - q.r); x.lineTo(q.x + q.r, q.y + q.r); x.stroke(); }
  else if (q.kind === 'barrel') { x.fillStyle = '#6a4a3a'; x.beginPath(); x.arc(q.x, q.y, q.r, 0, 7); x.fill(); x.strokeStyle = '#3a2a20'; x.beginPath(); x.arc(q.x, q.y, q.r * 0.6, 0, 7); x.stroke(); }
  else if (q.kind === 'lamp') { x.fillStyle = '#3a3a44'; x.beginPath(); x.arc(q.x, q.y, q.r, 0, 7); x.fill(); x.fillStyle = '#ffe27a'; x.beginPath(); x.arc(q.x, q.y, 3.5, 0, 7); x.fill(); }
  else if (q.kind === 'car') { x.fillStyle = '#4a5a6a'; x.beginPath(); x.roundRect ? x.roundRect(q.x - q.r * 1.2, q.y - q.r * 0.7, q.r * 2.4, q.r * 1.4, 6) : x.rect(q.x - q.r * 1.2, q.y - q.r * 0.7, q.r * 2.4, q.r * 1.4); x.fill(); x.fillStyle = '#9fb7d6'; x.fillRect(q.x - q.r * 0.6, q.y - q.r * 0.55, q.r * 1.2, q.r * 0.5); }
  else { x.fillStyle = A.obst2; x.beginPath(); x.arc(q.x, q.y, q.r, 0, 7); x.fill(); }
}
function drawHazard(x, h) {
  const t = E.t, col = { fire: '#ff7a2e', pit: '#2a1a2a', acid: '#7fd65f', shard: '#7ff0ff', seal: '#ffd36b', wire: '#fff36b', ice: '#cff6ff' }[h.kind] || '#ff5470';
  if (h.kind === 'pit') { const g = x.createRadialGradient(h.x, h.y, 2, h.x, h.y, h.r); g.addColorStop(0, 'rgba(10,4,14,.95)'); g.addColorStop(1, 'rgba(60,20,50,.2)'); x.fillStyle = g; x.beginPath(); x.arc(h.x, h.y, h.r, 0, 7); x.fill(); return; }
  x.fillStyle = hexA(col, 0.16 + Math.sin(t * 3 + h.x) * 0.04); x.beginPath(); x.arc(h.x, h.y, h.r, 0, 7); x.fill();
  x.strokeStyle = hexA(col, 0.5); x.lineWidth = 1.5; x.setLineDash([4, 6]); x.beginPath(); x.arc(h.x, h.y, h.r, 0, 7); x.stroke(); x.setLineDash([]);
  if (h.kind === 'fire') for (let i = 0; i < 5; i++) { const a = i * 1.26 + t, rr = h.r * 0.55; x.fillStyle = hexA('#ffb36b', 0.6); x.beginPath(); x.arc(h.x + Math.cos(a) * rr, h.y + Math.sin(a) * rr - (t * 20 + i * 7) % 10, 3, 0, 7); x.fill(); }
  if (h.kind === 'shard') for (let i = 0; i < 6; i++) { const a = i * 1.05; x.fillStyle = hexA(col, 0.7); x.beginPath(); x.moveTo(h.x + Math.cos(a) * h.r * 0.5, h.y + Math.sin(a) * h.r * 0.5 - 8); x.lineTo(h.x + Math.cos(a) * h.r * 0.5 + 4, h.y + Math.sin(a) * h.r * 0.5); x.lineTo(h.x + Math.cos(a) * h.r * 0.5 - 4, h.y + Math.sin(a) * h.r * 0.5); x.fill(); }
  if (h.kind === 'seal') { x.strokeStyle = hexA(col, 0.6); x.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 2.513 + t * 0.3; x.lineTo(h.x + Math.cos(a) * h.r * 0.7, h.y + Math.sin(a) * h.r * 0.7); } x.closePath(); x.stroke(); }
  if (h.kind === 'wire' && Math.floor(t * 8) % 3 === 0) { x.strokeStyle = col; x.lineWidth = 1.5; x.beginPath(); x.moveTo(h.x - h.r * 0.6, h.y); for (let i = 0; i < 6; i++) x.lineTo(h.x - h.r * 0.6 + i * h.r * 0.24, h.y + rand(-8, 8)); x.stroke(); }
}
function drawZone(x, z) {
  if (z.kind === 'band') { const g = x.createLinearGradient(0, z.y - z.h, 0, z.y + z.h); g.addColorStop(0, hexA(z.col, 0)); g.addColorStop(0.5, hexA(z.col, 0.55)); g.addColorStop(1, hexA(z.col, 0)); x.fillStyle = g; x.fillRect(-40, z.y - z.h, WW + 80, z.h * 2); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 2; x.beginPath(); for (let xx = -40; xx < WW + 40; xx += 20) x.lineTo(xx, z.y + Math.sin(xx * 0.05 + E.t * 8) * 6); x.stroke(); return; }
  if (z.kind === 'clock') { const k = z.t / z.max, p = E.p; x.strokeStyle = 'rgba(232,215,168,.9)'; x.lineWidth = 3; x.beginPath(); x.arc(p.x, p.y, 60, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - k)); x.stroke(); x.fillStyle = 'rgba(232,215,168,.12)'; x.beginPath(); x.arc(p.x, p.y, 60, 0, 7); x.fill(); x.fillStyle = '#e8d7a8'; x.font = '700 11px "Cinzel"'; x.textAlign = 'center'; x.fillText('DODGE!', p.x, p.y - 66); return; }
  if (z.kind === 'pullP') { x.strokeStyle = hexA(z.col, 0.5); x.lineWidth = 2; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(z.x, z.y, ((E.t * 160 + i * 140) % 420), 0, 7); x.stroke(); } return; }
  if (z.kind === 'wave') { x.strokeStyle = hexA(z.col, 0.85); x.lineWidth = z.w; x.beginPath(); x.arc(z.x, z.y, z.rad, 0, 7); x.stroke(); return; }
  if (z.kind === 'field') { x.fillStyle = hexA(z.col, 0.2); x.beginPath(); x.arc(z.x, z.y, z.r, 0, 7); x.fill(); x.strokeStyle = hexA(z.col, 0.6); x.lineWidth = 1.5; x.beginPath(); x.arc(z.x, z.y, z.r, 0, 7); x.stroke(); return; }
  if (z.kind === 'sweep' || (z.kind === 'line' && z.delay <= 0 && !z.tele)) { x.save(); x.translate(z.x, z.y); x.rotate(z.ang); x.fillStyle = hexA(z.col, 0.85); x.shadowColor = z.col; x.shadowBlur = 14; x.fillRect(0, -z.w / 2, z.len, z.w); x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(0, -z.w / 6, z.len, z.w / 3); x.restore(); return; }
  const k = z.d0 ? 1 - z.delay / z.d0 : 1, enemy = z.from === 'e';
  const col = enemy ? '#ff3b5c' : z.col;
  if (z.kind === 'circle') {
    if (z.delay > 0) { x.fillStyle = hexA(col, 0.12 + 0.2 * k); x.beginPath(); x.arc(z.x, z.y, z.r, 0, 7); x.fill(); x.fillStyle = hexA(col, 0.3); x.beginPath(); x.arc(z.x, z.y, z.r * k, 0, 7); x.fill(); x.strokeStyle = hexA(col, 0.9); x.lineWidth = 2; x.beginPath(); x.arc(z.x, z.y, z.r, 0, 7); x.stroke(); }
    else if (z.linger > 0) { x.fillStyle = hexA(col, 0.22); x.beginPath(); x.arc(z.x, z.y, z.r, 0, 7); x.fill(); }
  }
  if (z.kind === 'line' && z.delay > 0) { x.save(); x.translate(z.x, z.y); x.rotate(z.ang); x.fillStyle = hexA(col, 0.1 + 0.22 * k); x.fillRect(0, -z.w / 2, z.len, z.w); x.strokeStyle = hexA(col, 0.8); x.lineWidth = 1.5; x.strokeRect(0, -z.w / 2, z.len, z.w); x.restore(); }
}
function drawProj(x, q) {
  x.fillStyle = q.col; x.strokeStyle = q.col;
  const a = Math.atan2(q.vy, q.vx);
  if (q.kind === 'prop') { x.save(); x.translate(q.x, q.y); x.rotate(E.t * 10); x.fillStyle = q.pk === 'car' ? '#4a5a6a' : q.pk === 'barrel' ? '#6a4a3a' : q.pk === 'stone' ? '#7a7a88' : '#8a6a3a'; x.fillRect(-q.r, -q.r * 0.8, q.r * 2, q.r * 1.6); x.restore(); return; }
  if (q.from === 'e') { x.shadowColor = q.col; x.shadowBlur = 8; x.beginPath(); x.arc(q.x, q.y, q.r, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(q.x, q.y, q.r * 0.45, 0, 7); x.fill(); x.shadowBlur = 0; return; }
  x.save(); x.translate(q.x, q.y); x.rotate(a); x.shadowColor = q.col; x.shadowBlur = 10;
  switch (q.kind) {
    case 'arrow': x.fillRect(-10, -1.2, 14, 2.4); x.beginPath(); x.moveTo(6, -4); x.lineTo(11, 0); x.lineTo(6, 4); x.fill(); break;
    case 'needle': x.fillRect(-12, -0.9, 18, 1.8); break;
    case 'star': x.rotate(E.t * 12); x.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 2 : q.r + 1; x.lineTo(Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r); } x.fill(); break;
    case 'crescent': x.lineWidth = 3; x.beginPath(); x.arc(-q.r * 0.6, 0, q.r, -1.2, 1.2); x.stroke(); break;
    case 'lance': x.fillRect(-26, -q.r / 2, 34, q.r); x.fillStyle = '#fff'; x.fillRect(-26, -q.r / 5, 34, q.r / 2.5); break;
    case 'pulse': x.lineWidth = 2; x.beginPath(); x.arc(0, 0, q.r, -1, 1); x.stroke(); x.beginPath(); x.arc(-5, 0, q.r * 0.7, -1, 1); x.stroke(); break;
    case 'debris': x.rotate(E.t * 9); x.fillRect(-q.r * 0.7, -q.r * 0.7, q.r * 1.4, q.r * 1.4); break;
    default: x.beginPath(); x.arc(0, 0, q.r, 0, 7); x.fill();
  }
  x.restore();
}
function drawHUD(x) {
  const p = E.p, W = innerWidth, top = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0) + 10;
  if (E.cfg.room === 'hub') { hubHUD(x, W, top); return; }
  // ornate bar: dark slanted backing, gradient fill with a bright edge, thin gold double frame, outlined serif label
  const bar = (X, Y, w, h, v, col, lbl) => { const k = clamp(v, 0, 1), sl = Math.min(6, h * 0.5), shape = (x0, y0, ww, hh) => { x.beginPath(); x.moveTo(x0 + sl, y0); x.lineTo(x0 + ww, y0); x.lineTo(x0 + ww - sl, y0 + hh); x.lineTo(x0, y0 + hh); x.closePath(); };
    x.save(); shape(X, Y, w, h); x.fillStyle = 'rgba(6,4,10,.78)'; x.fill(); x.clip();
    if (k > 0) { const g = x.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, shade(col, 0.35)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.35)); x.fillStyle = g; x.fillRect(X, Y, w * k, h); x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(X + w * k - 1.5, Y, 1.5, h); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(X, Y, w * k, h * 0.35); }
    x.restore(); x.lineWidth = 1.2; x.strokeStyle = '#d9b46a'; shape(X - 1.5, Y - 1.5, w + 3, h + 3); x.stroke(); x.strokeStyle = 'rgba(0,0,0,.8)'; x.lineWidth = 1; shape(X + 0.5, Y + 0.5, w - 1, h - 1); x.stroke();
    if (lbl) { x.font = `700 ${h >= 12 ? 11 : 9}px "Cinzel", serif`; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.85)'; x.strokeText(lbl, X + w / 2, Y + h - (h >= 12 ? 2.5 : 1.5)); x.fillStyle = '#fff'; x.fillText(lbl, X + w / 2, Y + h - (h >= 12 ? 2.5 : 1.5)); } };
  bar(14, top, Math.min(220, W * 0.55), 15, p.hp / p.maxHp, '#d8283f', `${Math.ceil(p.hp)} / ${p.maxHp}`);
  bar(14, top + 21, Math.min(170, W * 0.42), 11, p.res / p.resMax, RACES[P.race].resCol, `${RACES[P.race].res} ${Math.round(p.res)}`);
  if (p.form) bar(14, top + 37, Math.min(170, W * 0.42), 5, p.formT / p.formMax, '#ffffff');
  x.textAlign = 'right'; x.font = '700 11px "Cinzel", sans-serif'; x.fillStyle = '#ffd36b';
  if (R) x.fillText(`${R.gold} gold`, W - 58, top + 11);
  x.fillStyle = '#c9cfe8'; x.fillText(E.cfg.label || '', W - 58, top + 25);
  if (E.cfg.room === 'endless') { x.fillStyle = '#ff6fd0'; x.fillText(`Wave ${E.wave}`, W - 58, top + 39); }
  const bs = E.bosses.filter(b => b.hp > 0);
  if (bs.length) { const hp = sum(bs, b => b.hp), mx = sum(E.bosses, b => b.maxHp), w = W - 40; x.textAlign = 'center'; x.font = '800 13px "Cinzel", sans-serif'; x.fillStyle = '#fff'; x.fillText(BOSSES[E.boss.bid].n, W / 2, top + 58); bar(20, top + 63, w, 9, hp / mx, '#ff3b5c'); for (const t of [0.33, 0.66]) { x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(20 + w * t, top + 63, 2, 9); } }
  // button states
  const set = (id, frac, ready) => { const b = document.getElementById(id); if (!b) return; const i = b.querySelector('i'); if (i) i.style.height = clamp(frac, 0, 1) * 100 + '%'; b.classList.toggle('ready', !!ready); };
  if (E.cfg.room === 'hub') { set('cbDg', p.dodgeCh > 0 ? 0 : p.dodgeRech / dodgeCd(), p.dodgeCh > 0); return; }
  set('cbUlt', p.form ? 0 : 1 - p.ult / 100, p.ult >= 100 && !p.form);
  set('cbSp', p.spCd > 0 ? p.spCd / 2 : 0, p.spCd <= 0);
  set('cbDg', p.dodgeCh > 0 ? 0 : p.dodgeRech / dodgeCd(), p.dodgeCh > 0);
  if (E.tick % 10 === 0) { const d = document.getElementById('cbDg'); if (d) d.querySelector('span').textContent = `Dash ×${p.dodgeCh}`; const sp = document.getElementById('cbSp'); if (sp && P.race === 'mask') sp.querySelector('span').textContent = E.corpses.some(c => dist(c, p) < 58) ? 'DEVOUR' : (p.form === 'release' ? 'Release art' : SPECIALS.mask[P.special]); if (sp && P.race === 'blade') sp.querySelector('span').textContent = p.form ? ELEMENTS[P.blade.element].tech : SPECIALS.blade[P.special]; }
}
// ---------- simple bot (used for automated testing only) ----------
function botInput() {
  const p = E.p, e = nearestEnemy(p.x, p.y, 2000); if (!e) return { x: 0, y: 0, atk: false };
  const d = dist(e, p), want = P.race === 'light' && P.light.weapon !== 'blade' ? 220 : 40;
  const a = Math.atan2(e.y - p.y, e.x - p.x); let x = 0, y = 0;
  if (d > want + 20) { x = Math.cos(a); y = Math.sin(a); } else if (d < want - 30) { x = -Math.cos(a); y = -Math.sin(a); }
  const threat = E.zones.find(z => z.from === 'e' && z.delay > 0 && ((z.kind === 'circle' && dist(p, z) < z.r + 10) || (z.kind === 'line' && lineHit(z, p, p.r + 6))));
  if (threat) { const b = Math.atan2(p.y - threat.y, p.x - threat.x) + 0.6; x = Math.cos(b); y = Math.sin(b); if (E.tick % 20 === 0) dodge(); }
  if (E.tick % 45 === 0) special(); if (p.ult >= 100) ultimate();
  if (P.race === 'mask' && E.corpses.length && E.tick % 15 === 0) { const c = E.corpses[0]; if (dist(c, p) < 58) special(); }
  return { x, y, atk: d < 400 };
}

// ================= THE THRESHOLD (walkable hub) =================
const STATIONS = [
  { id: 'gate', label: 'Expedition Gate', art: 'gate', x: 380, y: 260, r: 46, h: 160, col: '#79b6ff' },
  { id: 'rift', label: 'The Rift', art: 'rift', x: 650, y: 330, r: 22, h: 108, col: '#ff6fd0' },
  { id: 'practice', label: 'Practice Yard', art: 'dummy', x: 110, y: 350, r: 34, h: 62, col: '#c8a26a' },
  { id: 'status', label: 'Mentor · Training', art: 'mentor', x: 210, y: 560, r: 16, h: 48, col: '#ffffff' },
  { id: 'skills', label: 'Skill Shrine', art: 'shrine', x: 590, y: 560, r: 30, h: 76, col: '#79b6ff' },
  { id: 'power', label: 'Altar of Awakening', art: 'altar', x: 380, y: 700, r: 42, h: 62, col: '#ffc24a' },
  { id: 'gear', label: 'Armory', art: 'rack', x: 120, y: 780, r: 36, h: 62, col: '#cfd6e0' },
  { id: 'look', label: 'Mirror Pool', art: 'mirror', x: 650, y: 790, r: 36, h: 30, col: '#9fd8ff' },
  { id: 'records', label: 'Record Obelisk', art: 'obelisk', x: 230, y: 960, r: 18, h: 108, col: '#ffc24a' },
  { id: 'chars', label: 'Soul Registry', art: 'lectern', x: 540, y: 970, r: 22, h: 56, col: '#efe8d4' },
  { id: 'shop', label: 'Emporium', art: 'stall', x: 380, y: 880, r: 40, h: 74, col: '#ffc24a' },
  { id: 'chest', label: 'Spirit Chests', art: 'chest', x: 380, y: 470, r: 26, h: 52, col: '#b07bff' },
];
function hubLayout(E) {
  E.obst = STATIONS.map(s => Object.assign({}, s, { station: true, col: s.id === 'skills' || s.id === 'power' ? RACES[P.race].col : s.col }));
  [[60, 120], [700, 120], [60, 1040], [700, 1040], [300, 450], [460, 450]].forEach(([x, y]) => E.obst.push({ x, y, r: 18, kind: 'pillar' }));
  for (let i = 0; i < 6; i++) E.motes.push({ x: rand(80, WW - 80), y: rand(150, WH - 80), v: 1, t: rand(0, 6) });
  E.decor = hubDecor(P.race); E.folk = makeFolk(P.race);
  E.obst = E.obst.filter(o => o.station || !E.decor.some(d => dist(d, o) < 70));
  if (P.race === 'relic') [[300, 840], [460, 860], [160, 640]].forEach(([x, y]) => E.props.push({ x, y, r: 12, kind: pick(['crate', 'barrel']), hp: 30, maxHp: 30, base: { x, y } }));
}
function hubStep() {
  folkStep(E.lastDt || 0.016);
  const p = E.p; let best = null, bd = 1e9;
  for (const s of E.obst) if (s.station) { const d = dist(s, p) - s.r; if (d < 52 && d < bd) { bd = d; best = s; } }
  if (best !== E.near) { E.near = best; const b = document.querySelector('#cbAtk span'); if (b) b.textContent = best ? best.label.split(' · ')[0] : 'Use'; const bt = document.getElementById('cbAtk'); if (bt) bt.classList.toggle('ready', !!best); if (best) SFX.click(); }
}
function useStation() { if (!E || !E.near) { toast('Walk up to a glowing place to use it'); return; } SFX.confirm(); openStation(E.near.id); }
function hubHUD(x, W, top) {
  x.textAlign = 'left'; x.font = '700 15px "Cinzel", sans-serif'; x.fillStyle = '#fff'; x.fillText(HUB_NAMES[P.race] || 'The Threshold', 14, top + 14);
  x.font = '600 12px "Cinzel", sans-serif'; x.fillStyle = RACES[P.race].col; x.fillText(`${P.name} · ${RACES[P.race].n}`, 14, top + 32);
  x.textAlign = 'right'; x.font = '700 14px "Cinzel", sans-serif'; x.fillStyle = '#ffd36b'; x.fillText(`${P.coins} coins`, W - 60, top + 14); x.fillStyle = '#b8a6ff'; x.fillText(`${P.shards} shards`, W - 60, top + 32);
  if (!E.near) { x.textAlign = 'center'; x.font = '600 12px "Spectral", sans-serif'; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText(document.body.classList.contains('desk') ? 'Walk to a glowing place and press E' : 'Walk to a glowing place and tap Use', W / 2, innerHeight - 30); }
}

// ---------- dash combat ----------
function perfectDodge(src, o) {
  const p = E.p, m = E.m; p.flashed = true;
  E.slowT = 0.55; p.flashT = 1.4; SFX.parry(); fxRing(p.x, p.y, 40, '#ffffff', 0.4, 4); fxText(p.x, p.y - 34, 'FLASH', '#ffffff', true);
  p.dodgeCh = Math.min(p.dodgeMax, p.dodgeCh + 1); p.ult = Math.min(100, p.ult + 6);
  if (m.parryHeal) heal(m.parryHeal);
  if (P.race === 'blade' && hasFlag('riposte') && src && src.hp > 0) setTimeout(() => { if (!E || src.hp <= 0) return; const a = Math.atan2(src.y - p.y, src.x - p.x); p.face = a; fxArc(p.x, p.y, a, 2.2, 95, '#ffffff', 0.25); hitEnemy(src, 34 * (1 + m.riposteMul), 'melee', { crit: true, kb: 200 }); }, 120);
  if (P.race === 'light' && P.light.mark === 'absorb' && o && o.proj) { p.res = Math.min(p.resMax, p.res + 15); heal(4); }
  if (P.race === 'light' && hasFlag('glassvein')) p.shields = Math.max(p.shields, 1);
  if (P.race === 'relic' && P.relic.object === 'necklace') p.shields = Math.min(3, p.shields + 1);
  if (m.blockShots) for (let i = -2; i <= 2; i++) fireShot(p.face + i * 0.22, { dmg: 8, col: '#ffffff', kindDmg: 'spirit' });
}
function dashStrike() {
  const p = E.p, m = E.m; p.dashStruck = true; p.atkCd = 0.32;
  const t = aimTarget(140), col = P.race === 'blade' ? (p.form ? ELEMENTS[P.blade.element].col : '#ffffff') : P.race === 'mask' ? P.mask.auraCol : P.race === 'light' ? P.light.col : P.relic.col;
  if (t) { const a = Math.atan2(t.y - p.y, t.x - p.x), step = Math.max(0, Math.min(40, dist(t, p) - t.r - p.r)); p.x += Math.cos(a) * step; p.y += Math.sin(a) * step; collideCircle(p, p.r); }
  const dmg = (P.race === 'blade' ? 24 : P.race === 'mask' ? 22 : P.race === 'light' ? 18 : 20) * (hasFlag('palm') ? 1.3 : 1);
  meleeArc(p.face, 2.6, 78, dmg, { col, kb: 220, elem: hasFlag('palm') ? 'stagger' : null, kindDmg: P.race === 'light' ? 'ranged' : 'melee' });
  if (hasFlag('palm')) setTimeout(() => E && meleeArc(p.face, 2.2, 70, dmg * 0.6, { col, kb: 120 }), 110);
  if (P.race === 'light') for (let i = -1; i <= 1; i++) fireShot(p.face + i * 0.2, { dmg: 9, spd: 640, r: 5, kind: P.light.shape.toLowerCase(), col, life: 0.5, kindDmg: 'ranged' });
  p.swingT = 0.16; p.swing = 1.4; SFX.blade(); E.hitStop = 0.04;
}
