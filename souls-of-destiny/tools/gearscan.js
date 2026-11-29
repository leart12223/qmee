const { chromium } = require('playwright');
(async () => {
  const race = process.argv[3] || 'mask';
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.argv[2]); await p.waitForTimeout(200);
  await p.click('#tNew'); await p.click('#crNext'); await p.click(`[data-race="${race}"]`); await p.click('#crNext'); await p.click('#crGo');
  const res = await p.evaluate(() => {
    P.intro = true; SV.settings.sound = false; window.toast = () => {}; P.lvl = 10;
    window.__simT = 0; window.__q = []; window.setTimeout = (f, ms) => { __q.push({ t: __simT + (ms || 0) / 1000, f }); return 0; };
    window.__adv = dt => { __simT += dt; const due = __q.filter(q => q.t <= __simT); __q = __q.filter(q => q.t > __simT); for (const q of due) { try { q.f(); } catch (e) {} } };
    requestAnimationFrame = () => 0; cancelAnimationFrame = () => {};
    const fight = () => { let tot = 0; for (let rep = 0; rep < 2; rep++) { R = { act: 0, rank: 0, acts: ['lantern'], map: null, gold: 0, mods: runMods(), ups: [], attr: {}, kills: 0, hp: 9999 }; window.__res = null; window.__bot = true;
      startBattle({ area: 'lantern', room: 'boss', boss: 'gorrow', label: 'x', onEnd: r => (window.__res = r) }); E.p.maxHp = 99999; E.p.hp = 99999; let t = 0; while (!window.__res && t < 200) { if (E && !E.done) { E.p.hp = 99999; step(1 / 60); } __adv(1 / 60); t += 1 / 60; }
      tot += (window.__res && window.__res.bossTime) || t; if (E) { E.done = true; try { endBattleUI(); } catch (e) {} E = null; } __q = []; } return tot / 2; };
    for (const s in P.equip) P.equip[s] = null;
    const base = fight(); const out = [];
    for (const it of ITEMS) { if (it.race && it.race !== P.race) continue; for (const s in P.equip) P.equip[s] = null; P.equip[it.slot] = it.id; const t = fight(); out.push([it.id, it.n, itemRar(it), +(base / t).toFixed(2)]); }
    P.equip = { weapon: null, charm: null, relic: null, armor: null };
    return { base, out: out.sort((a, b) => b[3] - a[3]) };
  });
  console.log('base TTK', res.base.toFixed(0)); console.log(res.out.slice(0, 25).map(x => x.join(' ')).join('\n'));
  console.log(errs.slice(0, 3).join('\n') || 'no errors'); await b.close();
})();
