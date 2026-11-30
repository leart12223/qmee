// Every fighting style vs act-2 bosses and a combat room in simulated time: errors, time to kill, damage taken.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const races = (process.argv[3] || 'blade,mask,light,relic').split(',');
  for (const race of races) {
    const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' | ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
    await p.goto('file://' + process.argv[2]); await p.waitForTimeout(200);
    await p.click('#tNew'); await p.click('#crNext'); await p.click(`[data-race="${race}"]`); await p.click('#crNext'); await p.click('#crGo');
    const out = await p.evaluate(() => {
      P.intro = true; P.sawPrologue = true; SV.settings.sound = false; window.toast = () => {}; P.lvl = 20; P.xp = 0;
      if (P.race === 'mask') { P.mask.stage = 1; P.mask.path = 'brute'; }
      window.__simT = 0; window.__q = []; window.setTimeout = (f, ms) => { __q.push({ t: __simT + (ms || 0) / 1000, f }); return 0; };
      window.__adv = dt => { __simT += dt; const due = __q.filter(q => q.t <= __simT); __q = __q.filter(q => q.t > __simT); for (const q of due) { try { q.f(); } catch (e) { window.__qerr = (window.__qerr || 0) + 1; window.__qmsg = e.message; } } };
      requestAnimationFrame = () => 0; cancelAnimationFrame = () => {};
      const fight = cfg => { window.__res = null; window.__bot = true; startBattle(Object.assign({ onEnd: r => (window.__res = r) }, cfg)); const mx = E.p.maxHp; let t = 0; while (!window.__res && t < 180) { if (E && !E.done) { step(1 / 60); render && 0; } __adv(1 / 60); t += 1 / 60; }
        const r = window.__res || { won: 'T', dmgTaken: E ? E.dmgTaken : 0 }; const left = E && E.bosses && E.bosses.length ? Math.round(E.bosses.reduce((a, q) => a + Math.max(0, q.hp), 0) / E.bosses.reduce((a, q) => a + q.maxHp, 0) * 100) : 0; if (E) { E.done = true; try { endBattleUI(); } catch (e) {} E = null; } __q = []; return { w: r.won === true ? 'W' : r.won === false ? 'L' : 'T', t: Math.round(r.bossTime || t), hit: Math.round((r.dmgTaken || 0) / mx * 100), left }; };
      const res = [];
      for (const s of stylesFor(P.race)) {
        selectStyle(s.id); const row = { id: s.id, n: s.n };
        R = { act: 1, rank: 0, acts: ['lantern', 'citadel'], mods: runMods(), ups: [], attr: {}, gold: 0, kills: 0, hp: 9999, cons: [], dmgBy: {} };
        for (let i = 0; i < 9; i++) { const u = pick(upgradePool()); if (u) applyUpgrade(u); }
        const area = P.race === 'mask' ? 'bone' : P.race === 'light' ? 'shard' : P.race === 'relic' ? 'downtown' : 'lantern';
        const boss = P.race === 'mask' ? 'tide' : P.race === 'light' ? 'astra' : P.race === 'relic' ? 'tallow' : 'saye';
        row.boss = fight({ area, room: 'boss', boss, label: 'b' }); row.boss2 = fight({ area, room: 'boss', boss, label: 'b' });
        row.room = fight({ area, room: 'combat', waves: makeWaves(1, true), label: 'c' });
        row.top = Object.entries(R.dmgBy || {}).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => k).join(',');
        res.push(row);
      }
      return { res, qerr: window.__qerr || 0, qmsg: window.__qmsg || '' };
    });
    console.log(`\n== ${race}` + (out.qerr ? ` (timer errors ${out.qerr}: ${out.qmsg})` : ''));
    for (const r of out.res) console.log(`  ${r.n.padEnd(19)} boss ${r.boss.w} ${r.boss.t}s hit${r.boss.hit}%${r.boss.left ? ' left' + r.boss.left : ''} | ${r.boss2.w} ${r.boss2.t}s hit${r.boss2.hit}%${r.boss2.left ? ' left' + r.boss2.left : ''} | room ${r.room.w} ${r.room.t}s hit${r.room.hit}% | ${r.top}`);
    if (errs.length) console.log('ERRORS:', [...new Set(errs)].slice(0, 6).join('\n'));
    await p.close();
  }
  await b.close();
})();
