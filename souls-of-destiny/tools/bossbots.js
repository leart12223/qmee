// Fast simulated boss fights: a typical build for each act vs every boss of that act.
const { chromium } = require('playwright');
(async () => {
  const race = process.argv[3] || 'blade', only = process.argv[4] && process.argv[4] !== 'all' ? process.argv[4].split(',') : null, meta = +(process.argv[5] || 0), policy = process.argv[6] || 'skilled', REPS = +(process.argv[7] || 3), maxAct = +(process.argv[8] || 0);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.argv[2]); await p.waitForTimeout(200);
  await p.click('#tNew'); await p.click('#crNext'); await p.click(`[data-race="${race}"]`); await p.click('#crNext'); await p.click('#crGo');
  await p.evaluate(meta => {
    P.intro = true; SV.settings.sound = false;
    // sim clock: gameplay timers follow simulated time
    window.__simT = 0; window.__q = []; const rt = window.setTimeout.bind(window); window.__rt = rt;
    window.setTimeout = (f, ms) => { __q.push({ t: __simT + (ms || 0) / 1000, f }); return 0; };
    window.__adv = dt => { __simT += dt; const due = __q.filter(q => q.t <= __simT); __q = __q.filter(q => q.t > __simT); for (const q of due) { try { q.f(); } catch (e) {} } };
    cancelAnimationFrame = () => {}; requestAnimationFrame = () => 0;
    window.__policy = '__POLICY__';
    botInput = function () { const p = E.p, e = E.boss && E.boss.hp > 0 ? E.boss : nearestEnemy(p.x, p.y, 2000); if (!e) return { x: 0, y: 0, atk: false };
      const d = dist(e, p), a = Math.atan2(e.y - p.y, e.x - p.x); let x = 0, y = 0;
      if (__policy === 'spam') { if (d > 40) { x = Math.cos(a); y = Math.sin(a); } if (E.tick % 8 === 0) dodge(); if (E.tick % 45 === 0) special(); if (p.ult >= 100) ultimate(); return { x, y, atk: true }; }
      if (__policy === 'novice') { const thz = E.zones.find(z => z.from === 'e' && z.delay > 0 && z.delay < 0.3 && ((z.kind === 'circle' && dist(p, z) < z.r + p.r) || (z.kind === 'line' && lineHit(z, p, p.r)))); if (d > 45) { x = Math.cos(a); y = Math.sin(a); }
        if (thz && (E.tick + (p.x | 0)) % 3) { const o = Math.atan2(p.y - thz.y, p.x - thz.x) + 0.5; x = Math.cos(o); y = Math.sin(o); if (E.tick % 9 === 0) dodge(); }
        if (E.tick % 60 === 0) special(); if (p.ult >= 100) ultimate(); return { x, y, atk: d < 100 }; }
      // skilled: respect telegraphs, time dashes onto the hit, back off before a pressure burst, punish openings
      const inZone = z => z.from === 'e' && z.delay > 0 && ((z.kind === 'circle' && dist(p, z) < z.r + p.r + 4) || (z.kind === 'line' && lineHit(z, p, p.r + 4)));
      const thr = E.zones.filter(inZone).sort((u, v) => u.delay - v.delay)[0];
      const open = e.boss && e.state === 'tired';
      const want = open ? 34 : (e.boss && (e.hitLog || []).length >= 5 ? 150 : 60);
      if (d > want + 15) { x = Math.cos(a); y = Math.sin(a); } else if (d < want - 25) { x = -Math.cos(a); y = -Math.sin(a); }
      if (thr) { const out = thr.kind === 'line' ? thr.ang + Math.PI / 2 * (((p.x - thr.x) * Math.sin(thr.ang) - (p.y - thr.y) * Math.cos(thr.ang)) > 0 ? -1 : 1) : Math.atan2(p.y - thr.y, p.x - thr.x); x = Math.cos(out); y = Math.sin(out);
        if (thr.delay < 0.12 && p.dodgeCh > 0) { E.joy.on = true; E.joy.x = x; E.joy.y = y; dodge(); E.joy.on = false; } }
      if (E.tick % 50 === 0 && d < 200) special(); if (p.ult >= 100) ultimate();
      return { x, y, atk: d < (open ? 120 : 90) && !thr }; };
    // meta progression of ~N runs
    P.coins += 300 * meta; P.shards += 180 * meta;
    let go = true; while (go) { go = false; const t = Object.keys(TRACKS).sort((a, b) => P.track[a] - P.track[b])[0]; const c = trackCost(P.track[t]); if (P.track[t] < 20 && P.shards >= c) { P.shards -= c; P.track[t]++; go = true; }
      const n = TREES[P.race].filter(n => !P.tree[n.id] && (!n.req || P.tree[n.req])).sort((a, b) => a.cost - b.cost)[0]; if (n && P.shards >= n.cost) { P.shards -= n.cost; P.tree[n.id] = 1; go = true; } }
  }, meta);
  await p.evaluate(pol => { window.__policy = pol; }, policy);
  const ids = await p.evaluate(([only, maxAct]) => { const L = []; for (const g of REGIONS) for (const id of (ACT_BOSSES[g.a] || [ACT_BOSS[g.a]])) if (!L.find(x => x.id === id)) L.push({ id, act: g.act, area: g.a }); return (only ? L.filter(x => only.includes(x.id)) : L).filter(x => x.act <= maxAct); }, [only, maxAct]);
  const out = [];
  for (const { id, act, area } of ids) {
    const runs = [];
    for (let rep = 0; rep < REPS; rep++) {
      const r = await p.evaluate(([id, act, area]) => {
        const power = () => { const s = calcStats(); return s.melee * (1 + s.crit * (s.critDmg - 1)) * s.atkSpd * Math.sqrt(s.maxHp / (1 - s.armor)); };
        R = { act: 0, rank: 0, acts: [area, area, area, area, area], mods: runMods(), ups: [], attr: {}, gold: 0, kills: 0, hp: 999, map: null };
        for (let a = 0; a <= act; a++) { R.act = a; for (let i = 0; i < (a < act ? 8 : 6); i++) { const opts = rollUpgrades(3, 0); let best = null, bv = -1; for (const u of opts) { const sv = JSON.stringify(R.mods); u.a(R.mods, false); const v = power(); R.mods = JSON.parse(sv); if (v > bv) { bv = v; best = u; } } if (best) applyUpgrade(best); } }
        R.act = act; window.__res = null; window.__bot = true;
        startBattle({ area, room: 'boss', boss: id, label: id, onEnd: res => (window.__res = res) });
        const maxHp = E.p.maxHp; window.__mx = E.bosses.reduce((a, q) => a + q.maxHp, 0); let t = 0; const dt = 1 / 60;
        while (!window.__res && t < 240) { if (E && !E.done) { E.p && (E.t !== undefined); step(dt); } __adv(dt); t += dt; }
        const bossLeft = E && E.bosses ? E.bosses.reduce((a, q) => a + Math.max(0, q.hp), 0) / E.bosses.reduce((a, q) => a + q.maxHp, 0) : 0;
        const res = window.__res || { won: 'timeout', dmgTaken: E ? E.dmgTaken : 0 };
        if (E) { E.done = true; try { endBattleUI(); } catch (e) {} E = null; }
        __q = [];
        return { mx: Math.round(window.__mx || 0), by: Object.entries(R.dmgBy || {}).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => k + ':' + Math.round(v)).join(','), won: res.won, t: Math.round(res.bossTime || t), taken: Math.round(res.dmgTaken / maxHp * 100), left: Math.round(bossLeft * 100), ups: R.ups.length };
      }, [id, act, area]);
      runs.push(r);
    }
    out.push({ id, act, runs });
    console.log(id.padEnd(11), 'act', act, runs.map(r => `[${r.mx} ${r.by}] ${r.won === true ? 'W' : r.won === false ? 'L' : 'T'} ${r.t}s hit${r.taken}%${r.left ? ' left' + r.left + '%' : ''}`).join(' | '));
  }
  const W = out.reduce((a, o) => a + o.runs.filter(r => r.won === true).length, 0), N = out.reduce((a, o) => a + o.runs.length, 0); console.log(`== ${race} meta${meta} ${policy}: won ${W}/${N}`);
  console.log(errs.slice(0, 5).join('\n') || 'no errors'); await b.close();
})();
