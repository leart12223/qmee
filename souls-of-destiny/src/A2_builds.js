// ================= BUILDS: save loadouts, recommended builds, a focus that steers Echo offers =================
// A build = fighting style + gear + a FOCUS (an archetype). While a focus is set, Echo offers lean toward it,
// so a crit build actually finds crit Echoes and a summoner finds summon Echoes.
const ARCH = {
  crit: { n: 'Critical Edge', tip: 'Stack crit chance, then wire crits into effects. Find the Gap and Critical Resonance make every crit snowball.', ids: ['keen', 'brutal', 'hunter', 'ce_critwave', 'ce_critnova', 'ce_critseek', 'ce_critvuln', 'cr_crit', 'critboom', 'bloodcrit'], gear: ['lens', 'g12', 'x_gambler', 'x_comet', 'set_duel0', 'set_duel1', 'set_duel2'] },
  bleed: { n: 'Bloodletter', tip: 'Bleed everything, then cash it in. Cauterize (bleed + burn) and Hemosurge (bleed + shock) turn stacks into burst.', ids: ['bleed', 'bloodlet', 'hemo', 'ce_hitbleed', 'ce_killbleed', 'cr_spread', 'cr_react', 'ce_hitburn'], gear: ['fangcap', 'x_bloodoath', 'set_reaper0', 'set_reaper1'] },
  elemental: { n: 'Elemental Weaver', tip: 'Apply two different elements to the same enemy for reactions. Catalyst doubles them; Attunement makes every effect carry your element.', ids: ['ce_hitburn', 'ce_hitchill', 'ce_hitshock', 'cr_react', 'cr_attune', 'cr_reactheal', 'trinity', 'ce_critshock', 'ce_dashfrost', 'ce_dashember'], gear: ['set_ember0', 'set_frost0', 'set_storm0', 'g20', 'g19', 'g15'] },
  summon: { n: 'Spirit Caller', tip: 'Let others fight. Wisps from kills and specials, Gravekeeper to double their life.', ids: ['ce_killwisp', 'ce_spwisp', 'cr_summon', 'ce_spseek', 'ce_tickseek', 'feed'], gear: ['set_sun0', 'set_sun1', 'x_lantern'] },
  dash: { n: 'Phantom Step', tip: 'Every dash is an attack. Momentum Thief refunds dashes on kills; Perfect Form turns perfect dodges into everything at once.', ids: ['ce_dashwave', 'ce_dashnova', 'ce_dashseek', 'ce_dashblades', 'ce_killdash', 'cr_perfect', 'ce_pdnova', 'godspeed', 'afterb', 'swift2'], gear: ['lg_ghost', 'lg_wind', 'g26', 'x_silk', 'set_wolf0', 'set_wolf1', 'set_wolf2'] },
  tank: { n: 'Unbreakable', tip: 'Get hit and like it. Spite Burst and Retribution punish attackers; Scar Tissue and shields keep you standing.', ids: ['ward', 'ironskin', 'vig2', 'ce_hurtnova', 'ce_hurtshield', 'ce_hurtchain', 'ce_roomshield', 'bulwark', 'thorns'], gear: ['lg_titan', 'set_warden0', 'set_warden1', 'set_warden2', 'x_plate'] },
  area: { n: 'Cataclysm', tip: 'Fill the screen. Meteors on kills and timers, Amplifier for bigger blasts.', ids: ['ce_killmeteor', 'ce_tickmeteor', 'ce_killnova', 'cr_big', 'cr_power', 'explode', 'cataclysm'], gear: ['lg_storm', 'g29', 'set_storm1'] },
  speed: { n: 'Relentless', tip: 'Never stop attacking. Every-6th-hit Echoes, attack speed and rhythm.', ids: ['quick', 'rhythm', 'ce_nthwave', 'ce_nthchain', 'ce_nthmark', 'echoes', 'momentum'], gear: ['silk', 'g27', 'lg_hydra'] },
  spirit: { n: 'Spellbinder', tip: 'Your special is your weapon. Spell Echo, Feedback Loop and cooldown reduction keep it firing.', ids: ['focus', 'caster', 'ce_spseek', 'ce_spnova', 'ce_spres', 'cr_overflow', 'ritual'], gear: ['ch_focus', 'g2', 'set_sun1'] },
  risk: { n: 'Glass Fury', tip: 'Low HP, huge damage. Desperation and Berserker; heal through lifesteal.', ids: ['desper', 'glass', 'berserk', 'leech', 'vamp', 'bloodpact', 'cr_leech'], gear: ['lg_crown', 'x_bloodoath', 'lg_vamp', 'g28'] },
};
const TAG_ARCH = { crit: 'crit', bleed: 'bleed', elemental: 'elemental', burn: 'elemental', shock: 'elemental', summon: 'summon', swarm: 'summon', dash: 'dash', mobility: 'dash', tank: 'tank', counter: 'tank', thorns: 'tank', area: 'area', speed: 'speed', momentum: 'speed', combo: 'speed', caster: 'spirit', spirit: 'spirit', beam: 'spirit', risk: 'risk', lifesteal: 'risk', melee: 'crit', ranged: 'crit', balanced: 'elemental', scaling: 'tank', sustain: 'tank', adapt: 'elemental', utility: 'spirit', control: 'area', positioning: 'area', knockback: 'tank', timing: 'crit', hybrid: 'speed' };
function recommendedFor(s) { const seen = []; for (const t of s.tags) { const a = TAG_ARCH[t]; if (a && !seen.includes(a)) seen.push(a); } if (!seen.includes('elemental')) seen.push('elemental'); return seen.slice(0, 3); }
// focus steers Echo offers
{ const ru = rollUpgrades; rollUpgrades = function (n, boost) { const out = ru(n, boost); const f = R && R.focus && ARCH[R.focus]; if (!f || !chance(0.5)) return out; const pool = upgradePool().filter(u => f.ids.includes(u.id) && !out.includes(u)); if (pool.length) out[0] = pick(pool); return out; }; }
{ const sr = startRun; startRun = function (rank) { sr(rank); if (R && P.focus) R.focus = P.focus; }; }
// saving and loading
function saveBuild(name) { P.builds = P.builds || []; const b = { name: name || 'Build ' + (P.builds.length + 1), race: P.race, style: (curStyle() || stylesFor(P.race)[0]).id, equip: Object.assign({}, P.equip), focus: P.focus || null, cos: Object.assign({}, P.cos) }; P.builds.push(b); if (P.builds.length > 8) P.builds.shift(); save(); return b; }
function loadBuild(b) { if (S_[b.style] && styleUnlocked(S_[b.style])) selectStyle(b.style); for (const k in b.equip) if (!b.equip[k] || P.items.includes(b.equip[k])) P.equip[k] = b.equip[k]; P.focus = b.focus; save(); }
function gearName(id) { const it = ITEMS.find(i => i.id === id); return it ? it.n : ''; }
function openBuilds() {
  const cur = curStyle() || stylesFor(P.race)[0], recs = recommendedFor(cur);
  const owned = id => P.items.includes(id);
  setScr(`<div class="ph" style="--rc:${RACES[P.race].col}"><button class="btn btn-sm btn-ghost" id="bdBack">‹ Back</button><h2>Builds</h2><div class="wallet"><b>${(P.builds || []).length}/8</b><span>saved</span></div></div>
    <div class="card"><h3>Current</h3><p><b>${esc(cur.n)}</b> · Focus: ${P.focus ? esc(ARCH[P.focus].n) : '<span class="muted">none</span>'}</p><p class="fine">${['weapon', 'charm', 'relic', 'armor'].map(s => P.equip[s] ? esc(gearName(P.equip[s])) : '').filter(Boolean).join(' · ') || 'No gear equipped'}</p>
      <div class="row2"><input id="bdName" class="bk" style="min-height:44px" maxlength="24" placeholder="Name this build"><button class="btn btn-pri" id="bdSave">Save build</button></div></div>
    <h3 class="h3">Recommended for ${esc(cur.n)}</h3>
    ${recs.map(k => { const A = ARCH[k], gear = A.gear.filter(owned); return `<div class="card recb"><h3>${esc(A.n)} ${P.focus === k ? '<em class="plus">· focused</em>' : ''}</h3><p class="muted">${esc(A.tip)}</p>
      <p class="fine">Look for: ${A.ids.map(id => (UPGRADES.find(u => u.id === id) || {}).n).filter(Boolean).slice(0, 6).map(esc).join(', ')}</p>
      ${gear.length ? `<p class="fine">Your matching gear: ${gear.map(gearName).map(esc).join(', ')}</p>` : '<p class="fine">No matching gear yet. Check chests and the Emporium.</p>'}
      <div class="row2">${P.focus === k ? btn('bdUnf', 'Clear focus', 'btn-ghost') : `<button class="btn btn-sm btn-pri" data-focus="${k}">Focus this build</button>`}${gear.length ? `<button class="btn btn-sm" data-geq="${k}">Equip matching gear</button>` : ''}</div></div>`; }).join('')}
    <h3 class="h3">All archetypes</h3><div class="chips">${Object.keys(ARCH).map(k => `<button class="chip ${P.focus === k ? 'on' : ''}" data-focus="${k}">${esc(ARCH[k].n)}</button>`).join('')}</div><p class="fine">A focus makes Echo offers lean toward that archetype on every expedition.</p>
    <h3 class="h3">Saved builds</h3>${(P.builds || []).filter(b => b.race === P.race).map((b, i) => `<div class="node"><div><b>${esc(b.name)}</b><small>${esc((S_[b.style] || {}).n || '')} · ${b.focus ? esc(ARCH[b.focus].n) : 'no focus'} · ${Object.values(b.equip).filter(Boolean).map(gearName).map(esc).join(', ')}</small></div><div><button class="btn btn-sm btn-pri" data-ld="${P.builds.indexOf(b)}">Load</button> <button class="btn btn-sm btn-ghost" data-del="${P.builds.indexOf(b)}">✕</button></div></div>`).join('') || '<p class="muted">Nothing saved yet.</p>'}`);
  on('bdBack', () => openStation('gate'));
  on('bdSave', () => { const b = saveBuild(($('#bdName').value || '').trim()); toast('Saved ' + b.name); openBuilds(); });
  on('bdUnf', () => { P.focus = null; save(); openBuilds(); });
  onAll('[data-focus]', e => { P.focus = e.dataset.focus; save(); toast('Focus: ' + ARCH[P.focus].n); openBuilds(); });
  onAll('[data-geq]', e => { const A = ARCH[e.dataset.geq]; for (const id of A.gear) { const it = ITEMS.find(i => i.id === id); if (it && owned(id) && (!it.race || it.race === P.race)) P.equip[it.slot] = id; } save(); toast('Equipped matching gear'); openBuilds(); });
  onAll('[data-ld]', e => { const b = P.builds[+e.dataset.ld]; loadBuild(b); toast('Loaded ' + b.name); openBuilds(); });
  onAll('[data-del]', e => { P.builds.splice(+e.dataset.del, 1); save(); openBuilds(); });
}
{ const hh = hubHome; hubHome = function (b) { hh(b); const st = document.getElementById('hStyle'); if (st) st.insertAdjacentHTML('afterend', `<button class="act" id="hBuilds"><b>Builds</b><span>${P.focus ? 'Focus: ' + esc(ARCH[P.focus].n) + ' · ' : ''}save loadouts and see recommended builds</span></button>`); on('hBuilds', () => openBuilds()); }; }
// run summary shows the build's focus
{ const sm = showMap; showMap = function () { sm(); if (R && R.focus && ARCH[R.focus]) { const h = document.querySelector('.map-h'); if (h) h.insertAdjacentHTML('afterend', `<p class="fine conslist">Focus: ${esc(ARCH[R.focus].n)}</p>`); } }; }
