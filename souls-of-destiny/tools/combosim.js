const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' | ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  await p.goto('file://' + process.argv[2]); await p.waitForTimeout(200);
  await p.click('#tNew'); await p.click('#crNext'); await p.click('[data-race="blade"]'); await p.click('#crNext'); await p.click('#crGo');
  const out = await p.evaluate(() => {
    P.intro = true; P.sawPrologue = true; SV.settings.sound = false; window.toast = () => {}; P.lvl = 20;
    window.__simT = 0; window.__q = []; window.setTimeout = (f, ms) => { __q.push({ t: __simT + (ms || 0) / 1000, f }); return 0; };
    window.__adv = dt => { __simT += dt; const due = __q.filter(q => q.t <= __simT); __q = __q.filter(q => q.t > __simT); for (const q of due) { try { q.f(); } catch (e) { window.__qerr = e.message; } } };
    requestAnimationFrame = () => 0;
    const run = (ids, cfg, label) => { R = { act: 2, rank: 0, acts: ['lantern', 'citadel', 'spire'], mods: runMods(), ups: [], attr: {}, gold: 0, kills: 0, hp: 9999, cons: [], dmgBy: {} };
      for (const id of ids) { const u = UPGRADES.find(x => x.id === id); if (u) applyUpgrade(u); }
      window.__res = null; window.__bot = true; startBattle(Object.assign({ onEnd: r => (window.__res = r) }, cfg)); E.p.maxHp = 99999; E.p.hp = 99999;
      let t = 0, maxProj = 0, worst = 0; while (!window.__res && t < 120) { const t0 = performance.now(); if (E && !E.done) step(1 / 60); __adv(1 / 60); worst = Math.max(worst, performance.now() - t0); if (E) maxProj = Math.max(maxProj, E.projs.length + E.zones.length + (E.allies || []).length); t += 1 / 60; }
      const r = { label, won: window.__res && window.__res.won, t: Math.round((window.__res && window.__res.bossTime) || t), fired: E ? E.comboFired || 0 : 'n/a', reactions: E ? E.reactions || 0 : 'n/a', maxObjects: maxProj, worstStepMs: +worst.toFixed(1), by: Object.entries(R.dmgBy).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => k + ':' + Math.round(v)).join(', ') };
      const fired = E && E.comboFired, reac = E && E.reactions; if (E) { r.fired = fired || 0; r.reactions = reac || 0; E.done = true; endBattleUI(); E = null; } __q = []; return r; };
    const all = COMBOS.map(c => c.id).concat(Object.keys(RULES));
    const res = [];
    res.push(run(all, { area: 'spire', room: 'combat', waves: makeWaves(2, true), label: 'x' }, 'EVERYTHING, combat room'));
    res.push(run(all, { area: 'spire', room: 'boss', boss: 'morrow', label: 'x' }, 'EVERYTHING, boss'));
    res.push(run(['ce_hitburn', 'ce_hitchill', 'ce_hitshock', 'cr_react', 'ce_critnova', 'ce_killseek', 'cr_spread', 'cr_attune'], { area: 'spire', room: 'boss', boss: 'morrow', label: 'x' }, 'Reaction build, boss'));
    res.push(run([], { area: 'spire', room: 'boss', boss: 'morrow', label: 'x' }, 'No Echoes, boss'));
    return { res, qerr: window.__qerr || '' };
  });
  for (const r of out.res) console.log(JSON.stringify(r));
  if (out.qerr) console.log('timer error:', out.qerr);
  console.log([...new Set(errs)].slice(0, 5).join('\n') || 'no errors'); await b.close();
})();
