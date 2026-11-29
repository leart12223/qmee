// Simulated full expeditions at different meta levels: how far do you get?
const { chromium } = require('playwright');
(async () => {
  const race = process.argv[3] || 'blade', metas = (process.argv[4] || '0,5,15,40').split(',').map(Number), reps = +(process.argv[5] || 3);
  const b = await chromium.launch();
  for (const meta of metas) {
    const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + process.argv[2]); await p.waitForTimeout(200);
    await p.click('#tNew'); await p.click('#crNext'); await p.click(`[data-race="${race}"]`); await p.click('#crNext'); await p.click('#crGo');
    const res = await p.evaluate(([meta, reps]) => {
      P.intro = true; SV.settings.sound = false; window.toast = () => {};
      window.__simT = 0; window.__q = []; window.setTimeout = (f, ms) => { __q.push({ t: __simT + (ms || 0) / 1000, f }); return 0; };
      window.__adv = dt => { __simT += dt; const due = __q.filter(q => q.t <= __simT); __q = __q.filter(q => q.t > __simT); for (const q of due) { try { q.f(); } catch (e) {} } };
      requestAnimationFrame = () => 0; cancelAnimationFrame = () => {};
      P.lvl = Math.min(40, 1 + Math.round(meta * 0.9)); P.xp = 0; P.itemLv = {};
      P.coins += 300 * meta; P.shards += 180 * meta;
      let go = true; while (go) { go = false; const t = Object.keys(TRACKS).sort((a, b) => P.track[a] - P.track[b])[0]; const c = trackCost(P.track[t]); if (P.track[t] < 20 && P.shards >= c) { P.shards -= c; P.track[t]++; go = true; }
        const n = TREES[P.race].filter(n => !P.tree[n.id] && (!n.req || P.tree[n.req])).sort((a, b) => a.cost - b.cost)[0]; if (n && P.shards >= n.cost) { P.shards -= n.cost; P.tree[n.id] = 1; go = true; } }
      // gear: ~1 piece per run found, equip best rarity per slot
      const found = ITEMS.filter(i => !i.secret && (!i.race || i.race === P.race)).sort(() => Math.random() - 0.5).slice(0, Math.round(meta * 1.2));
      for (const slot of ['weapon', 'charm', 'relic', 'armor']) { const c = found.filter(i => i.slot === slot).sort((a, b) => 'lerc'.indexOf(itemRar(a)) - 'lerc'.indexOf(itemRar(b)))[0]; P.equip[slot] = c ? c.id : null; if (c && P.lvl >= 5) P.itemLv[c.id] = Math.min(5, Math.floor(meta / 6)); }
      const power = () => { const s = calcStats(); return s.melee * (1 + s.crit * (s.critDmg - 1)) * s.atkSpd * Math.sqrt(s.maxHp / (1 - s.armor)); };
      const pickEcho = (boost) => { const opts = rollUpgrades(3, boost || 0); let best = null, bv = -1; for (const u of opts) { const sv = JSON.stringify(R.mods); u.a(R.mods, false); const v = power(); R.mods = JSON.parse(sv); if (v > bv) { bv = v; best = u; } } if (best) applyUpgrade(best); };
      const fight = cfg => { window.__res = null; window.__bot = true; startBattle(Object.assign({ onEnd: r => (window.__res = r) }, cfg)); E.p.hp = Math.min(E.p.maxHp, R.hp); let t = 0; while (!window.__res && t < 300) { if (E && !E.done) step(1 / 60); __adv(1 / 60); t += 1 / 60; }
        const r = window.__res || { won: false, hp: 0, timeout: true }; if (E) { E.done = true; try { endBattleUI(); } catch (e) {} E = null; } __q = []; return Object.assign(r, { t: Math.round(t) }); };
      const out = [];
      for (let rep = 0; rep < reps; rep++) {
        const areas = [0, 1, 2, 3, 4].map(a => { const opts = REGIONS.filter(g => g.act === a && (g.races === 'all' || g.races.includes(P.race))); return Math.random() < 0.5 ? opts[0].a : opts[Math.floor(Math.random() * opts.length)].a; });
        R = { act: 0, rank: 0, acts: areas, map: { rows: [] }, at: null, gold: 0, mods: runMods(), ups: [], attr: {}, kills: 0, essence: 0, rooms: 0, start: Date.now(), cons: [], heat: [] };
        R.hp = calcStats().maxHp; let died = null, log = [];
        outer: for (let a = 0; a < 5; a++) { R.act = a;
          for (let row = 1; row <= 6; row++) { R.map = { rows: [[{ id: 'x', row, next: [] }]] }; R.at = 'x';
            const kind = row === 6 ? 'boss' : row === 3 ? 'elite' : row === 4 ? 'rest' : 'combat';
            if (kind === 'rest') { R.hp = Math.min(calcStats().maxHp, R.hp + calcStats().maxHp * 0.35); continue; }
            const r = kind === 'boss' ? fight({ area: areas[a], room: 'boss', boss: actBoss(areas[a]), label: 'b' }) : fight({ area: areas[a], room: kind, waves: makeWaves(a, kind === 'elite'), label: 'c' });
            R.hp = r.hp; log.push(`${a + 1}.${row}${kind[0]}:${r.t}s/${Math.round(r.hp / calcStats().maxHp * 100)}%`);
            if (!r.won) { died = `act ${a + 1} ${kind}${r.timeout ? ' (timeout)' : ''}`; break outer; }
            pickEcho(kind === 'elite' ? 1 : kind === 'boss' ? 2 : 0);
            if (kind === 'boss') { pickEcho(2); R.hp = Math.min(calcStats().maxHp, R.hp + calcStats().maxHp * 0.3); }
          } }
        out.push({ died: died || 'WON', ups: R.ups.length, log: log.join(' ') });
      }
      return { lvl: P.lvl, track: P.track, tree: Object.keys(P.tree).length, gear: Object.values(P.equip).filter(Boolean).length, out };
    }, [meta, reps]);
    console.log(`\n== ${race} meta~${meta} runs  (lvl ${res.lvl}, tracks ${JSON.stringify(res.track)}, tree ${res.tree}, gear ${res.gear})`);
    for (const o of res.out) console.log(`  ${o.died.padEnd(22)} echoes ${o.ups}  | ${o.log}`);
    if (errs.length) console.log('ERRORS', errs.slice(0, 3).join(' / '));
    await p.close();
  }
  await b.close();
})();
