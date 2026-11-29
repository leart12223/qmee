const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('file://' + process.argv[2]); await p.waitForTimeout(200);
  await p.click('#tNew'); await p.click('#crNext'); await p.click('[data-race="' + (process.argv[3] || 'blade') + '"]'); await p.click('#crNext'); await p.click('#crGo');
  const out = await p.evaluate(() => {
    P.intro = true;
    const power = () => { const s = calcStats(), m = s.m; const off = s.melee * (1 + Math.min(1, s.crit) * (s.critDmg - 1)) * s.atkSpd * (1 + softCap((m.bossDmg || 0) * 0.5 + (m.statusDmg || 0) * 0.4 + (m.comboDmg || 0) * 0.6 + (m.firstHit || 0) * 0.1, 0.6)); const def = s.maxHp / (1 - s.armor) * (1 + (m.lifesteal || 0) * 4 + (m.regen || 0) * 0.02); return { off: +off.toFixed(2), def: Math.round(def), hp: s.maxHp }; };
    const res = [];
    const runSim = label => { R = { act: 0, rank: 0, acts: ['lantern'], mods: runMods(), ups: [], attr: {}, gold: 0, kills: 0, hp: 999 }; const row = { label, acts: [] };
      for (let a = 0; a < 5; a++) { R.act = a; const pw = power(); row.acts.push(`${pw.off}/${pw.def}`); for (let i = 0; i < 8; i++) { const opts = rollUpgrades(3, i === 7 ? 2 : 0); let best = null, bv = -1; for (const u of opts) { const save = JSON.stringify(R.mods); u.a(R.mods, false); const q = power(); const v = q.off * Math.sqrt(q.def); R.mods = JSON.parse(save); if (v > bv) { bv = v; best = u; } } if (best) applyUpgrade(best); } }
      const pw = power(); row.acts.push(`end ${pw.off}/${pw.def}`); row.ups = R.ups.length; res.push(row); };
    runSim('fresh');
    // meta: k runs of income, spent greedily on tracks + tree
    const spend = () => { let go = true; while (go) { go = false; const t = Object.keys(TRACKS).sort((a, b) => P.track[a] - P.track[b])[0]; const c = trackCost(P.track[t]); if (P.coins >= c) { P.coins -= c; P.track[t]++; go = true; }
      const n = TREES[P.race].filter(n => !P.tree[n.id] && (!n.req || P.tree[n.req])).sort((a, b) => a.cost - b.cost)[0]; if (n && P.shards >= n.cost) { P.shards -= n.cost; P.tree[n.id] = 1; go = true; } } };
    for (const k of [5, 15, 40]) { P.coins += 300 * k; P.shards += 180 * k; spend(); runSim('after ~' + k + ' runs (tracks ' + JSON.stringify(P.track) + ', tree ' + Object.keys(P.tree).length + ')'); }
    const sc = a => ({ hp: 1 + a * 0.42, dmg: 1 + a * 0.24 });
    return { res, enemy: [0, 1, 2, 3, 4].map(a => sc(a)), bossHp: Object.fromEntries(REGIONS.map(g => [g.a + '(a' + g.act + ')', (ACT_BOSSES[g.a] || [ACT_BOSS[g.a]]).map(id => BOSSES[id].hp).join('/')])) };
  });
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();
