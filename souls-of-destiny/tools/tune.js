// Fast simulated boss fights: a typical build for each act vs every boss of that act.
const { chromium } = require('playwright');
(async () => {
  const race = process.argv[3] || 'blade', only = process.argv[4] ? process.argv[4].split(',') : null, meta = +(process.argv[5] || 5);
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
    // meta progression of ~N runs
    P.coins += 300 * meta; P.shards += 180 * meta;
    let go = true; while (go) { go = false; const t = Object.keys(TRACKS).sort((a, b) => P.track[a] - P.track[b])[0]; const c = trackCost(P.track[t]); if (P.track[t] < 20 && P.shards >= c) { P.shards -= c; P.track[t]++; go = true; }
      const n = TREES[P.race].filter(n => !P.tree[n.id] && (!n.req || P.tree[n.req])).sort((a, b) => a.cost - b.cost)[0]; if (n && P.shards >= n.cost) { P.shards -= n.cost; P.tree[n.id] = 1; go = true; } }
  }, meta);
  const ids = await p.evaluate(only => { const L = []; for (const g of REGIONS) for (const id of (ACT_BOSSES[g.a] || [ACT_BOSS[g.a]])) if (!L.find(x => x.id === id)) L.push({ id, act: g.act, area: g.a }); return only ? L.filter(x => only.includes(x.id)) : L; }, only);
  const out = [];
  for (const { id, act, area } of ids) {
    const runs = [];
    for (let rep = 0; rep < 2; rep++) {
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
  require('fs').writeFileSync(`tune-${race}.json`, JSON.stringify(out));
  console.log(errs.slice(0, 5).join('\n') || 'no errors'); await b.close();
})();
