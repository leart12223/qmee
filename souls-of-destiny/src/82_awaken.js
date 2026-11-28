// ================= PATH OF AWAKENING =================
// One ordered list of steps per race. Each step says exactly what it needs, shows progress,
// and can be started from the Altar or appears as a trial room inside an expedition when ready.
function actCleared(n) { return !!(P.actsCleared && P.actsCleared[n]); }
function reqLine(ok, text) { return { ok: !!ok, text }; }
function awakeningPath(ch) {
  const c = ch || P, r = c.race, steps = [];
  const A1 = reqLine(actCleared(0), 'Defeat an act 1 boss'), A2 = reqLine(actCleared(1), 'Defeat an act 2 boss'), A3 = reqLine(actCleared(2), 'Defeat an act 3 boss'), A5 = reqLine(actCleared(4), 'Defeat the final boss of an expedition');
  if (r === 'blade') {
    const B = c.blade;
    steps.push({ id: 'unsheathe', n: 'Unsheathe', d: `Hear your blade spirit and release ${B.name}. Your attacks take on ${ELEMENTS[B.element].n.toLowerCase()}, the blade changes shape, and your special becomes ${ELEMENTS[B.element].tech}.`, done: B.stage >= 1, reqs: [A1], trial: 'spirit',
      win: cb => { B.stage = 1; unlockAch('unsheathe'); celebrate(`${B.name} answers: "${B.cry}"`, cb); } });
    steps.push({ id: 'ascension', n: 'Ascension', d: `Your blade's final release. A living domain: ${ELEMENTS[B.element].asc}`, done: B.stage >= 2, reqs: [reqLine(B.stage >= 1, 'Unlock Unsheathe'), A3, reqLine(B.bond >= 3, `Spirit Bond ${Math.min(B.bond, 3)}/3 (beat bosses with Unsheathe unlocked)`)], trial: 'spirit2',
      win: cb => { B.stage = 2; unlockAch('ascend'); celebrate(`ASCENSION · ${B.name}`, cb); } });
  }
  if (r === 'mask') {
    const M = c.mask;
    for (let s = 1; s <= 5; s++) {
      if (s === 2 && M.path === 'swift') continue;
      const st = MASK_STAGES[s], need = st.need + (M.path === 'swift' && s === 3 ? 40 : 0);
      const reqs = [reqLine(M.stage >= s - 1 || (s === 3 && M.path === 'swift' && M.stage >= 1), s === 1 ? 'Start as a Husk' : `Become ${MASK_STAGES[s === 3 && M.path === 'swift' ? 1 : s - 1].n}`), reqLine(M.essence >= need, `Essence ${Math.min(M.essence, need)}/${need} (devour enemies)`)];
      if (st.win) reqs.push(A3);
      steps.push({ id: 'molt' + s, n: st.n, d: st.d + (s === 1 ? ' You choose your evolution path here.' : ''), done: M.stage >= s, reqs, trial: 'molt', win: cb => evolveMask(cb) });
    }
    steps.push({ id: 'eclipse', n: 'Eclipse', d: 'A rare second awakening. Your release form darkens, grows, and burns everything near you.', done: M.eclipse, reqs: [reqLine(M.stage >= 5, 'Become Unmasked'), A5], trial: 'pale',
      win: cb => { M.eclipse = true; unlockAch('eclipse'); celebrate('ECLIPSE', cb); } });
  }
  if (r === 'light') {
    const L = c.light;
    steps.push({ id: 'mark', n: 'The Mark', d: 'Awaken a power that belongs only to you. Seven to choose from, and every one has a weakness.', done: !!L.mark, reqs: [A2], trial: 'examiner', win: cb => chooseMark(cb) });
    steps.push({ id: 'halcyon', n: 'Halcyon', d: 'Wings and a halo of pure light. You hover over hazards, homing shots pour out, and particles flow to you.', done: L.stage >= 2, reqs: [reqLine(!!L.mark, 'Awaken your Mark'), A3], trial: 'seraph',
      win: cb => { L.stage = 2; unlockAch('halcyon'); celebrate('HALCYON', cb); } });
  }
  if (r === 'relic') {
    const Rl = c.relic;
    steps.push({ id: 'reson', n: 'Resonance', d: RELIC_STAGES[1].d, done: Rl.stage >= 1, reqs: [A1], trial: 'hollowself', win: cb => { Rl.stage = 1; unlockAch('reson'); celebrate('RESONANCE', cb); } });
    steps.push({ id: 'over', n: 'Overbind', d: RELIC_STAGES[2].d, done: Rl.stage >= 2, reqs: [reqLine(Rl.stage >= 1, 'Reach Resonance'), A2], trial: 'bondkeeper', win: cb => { Rl.stage = 2; celebrate(`OVERBIND · "${Rl.phrase}"`, cb); } });
    steps.push({ id: 'total', n: 'Total Bond', d: RELIC_STAGES[3].d, done: Rl.stage >= 3, reqs: [reqLine(Rl.stage >= 2, 'Reach Overbind'), A3], trial: 'oneheart', win: cb => { Rl.stage = 3; unlockAch('total'); celebrate('TOTAL BOND', cb); } });
  }
  steps.forEach(s => (s.ready = !s.done && s.reqs.every(q => q.ok)));
  return steps;
}
function nextAwakening() { return awakeningPath().find(s => !s.done) || null; }
function hubPower(b) {
  const r = P.race, path = awakeningPath(), nx = path.find(s => !s.done);
  const pvForm = r === 'blade' ? (P.blade.stage >= 2 ? 'ascend' : P.blade.stage >= 1 ? 'unsheathe' : '') : r === 'light' && P.light.stage >= 2 ? 'halcyon' : r === 'relic' && P.relic.stage >= 2 ? (P.relic.stage >= 3 ? 'total' : 'over') : r === 'mask' && P.mask.stage >= 5 ? 'release' : '';
  const extra = r === 'mask' ? `<p class="muted">Essence: <b>${P.mask.essence}</b> · Path: ${P.mask.path ? MASK_PATHS[P.mask.path].n : 'chosen at your first molt'}${P.mask.mutations.length ? ' · Mutations: ' + P.mask.mutations.map(k => MUTATIONS[k].n).join(', ') : ''}</p>`
    : r === 'light' && P.light.mark ? `<p class="muted">Mark: <b>${MARK_POWERS[P.light.mark].n}</b>. ${esc(MARK_POWERS[P.light.mark].d)} Weakness: ${esc(MARK_POWERS[P.light.mark].w)}</p>` : '';
  b.innerHTML = `<div class="pw-top">${previewCanvas('pvPw1', 130, 150, pvForm)}</div>
    <h3 class="h3">Path of Awakening</h3>${extra}
    <div class="path">${path.map((s, i) => `<div class="pstep ${s.done ? 'done' : s.ready ? 'ready' : ''} ${s === nx ? 'next' : ''}"><div class="pnum">${s.done ? '✓' : i + 1}</div><div class="pbody"><b>${esc(s.n)}</b><small>${esc(s.d)}</small>
      ${s.done ? '<em>Unlocked</em>' : `<ul>${s.reqs.map(q => `<li class="${q.ok ? 'ok' : ''}">${q.ok ? '✓' : '○'} ${esc(q.text)}</li>`).join('')}</ul>`}
      ${s.ready ? `<button class="btn btn-sm btn-pri" data-trial="${s.id}">Begin trial</button><small class="fine">This trial can also appear as a room during an expedition.</small>` : ''}</div></div>`).join('')}</div>
    <h3 class="h3">Customise</h3>${powerFields(P, false)}`;
  bindPowerFields(P, () => { save(); showHub('power'); });
  document.querySelectorAll('#hubBody input').forEach(i => i.addEventListener('change', save));
  onAll('[data-trial]', e => { const s = path.find(q => q.id === e.dataset.trial); startTrial(s.trial, () => { s.win(() => showHub('power')); save(); }); });
}
function celebrate(t, cb) {
  SFX.win(); SFX.ult();
  const f = P.race === 'blade' ? (P.blade.stage >= 2 ? 'ascend' : 'unsheathe') : P.race === 'light' && P.light.stage >= 2 ? 'halcyon' : P.race === 'relic' && P.relic.stage >= 2 ? (P.relic.stage >= 3 ? 'total' : 'over') : P.race === 'mask' && P.mask.stage >= 5 ? 'release' : '';
  setApp(`<div class="intro celebrate"><div class="eyebrow">Awakening</div><h1 class="h1 big brush">${esc(t)}</h1>${previewCanvas('pvCel', 200, 220, f)}${btn('celGo', 'Continue', 'btn-pri wide')}</div>`);
  on('celGo', () => (cb ? cb() : showHub('power')));
}
function evolveMask(cb) {
  const M = P.mask, n = nextMaskStage(); M.stage = n; unlockAch('stalker'); if (n === 5) unlockAch('unmasked');
  const fin = () => (cb ? cb() : showHub('power'));
  const pickMut = () => { const opts = shuffle(Object.keys(MUTATIONS).filter(k => !M.mutations.includes(k))).slice(0, 3);
    setApp(`<div class="intro"><div class="eyebrow">Evolution</div><h1 class="h1 brush">You became ${MASK_STAGES[n].n}</h1><p>${esc(MASK_STAGES[n].d)}</p>${previewCanvas('pvEvo', 160, 170, '')}<h3 class="h3">Choose a mutation</h3>
      <div class="cards">${opts.map(k => `<button class="ucard" data-mut="${k}"><b>${esc(MUTATIONS[k].n)}</b><span>${esc(MUTATIONS[k].d)}</span></button>`).join('')}</div></div>`);
    onAll('[data-mut]', e => { M.mutations.push(e.dataset.mut); save(); if (n === 5) { setApp(`<div class="cre"><h1 class="h1">Name your release</h1><p class="muted">As an Unmasked you carry a sealed blade. Releasing it reveals the beast you became.</p>${powerFields(P, 'unmasked')}${btn('unGo', 'Done', 'btn-pri wide')}</div>`); bindPowerFields(P, () => {}); onAll('[data-pk]', e2 => { P.mask[e2.dataset.pk] = e2.dataset.v; e2.parentNode.querySelectorAll('.chip,.swatch').forEach(c => c.classList.toggle('on', c === e2)); }); on('unGo', () => { save(); celebrate('UNMASKED', cb); }); } else fin(); });
  };
  if (n === 1) { setApp(`<div class="intro"><div class="eyebrow">Evolution</div><h1 class="h1">Choose your path</h1><p>How you hunt decides how you grow.</p><div class="cards">${Object.keys(MASK_PATHS).map(k => `<button class="ucard" data-path="${k}"><b>${esc(MASK_PATHS[k].n)}</b><span>${esc(MASK_PATHS[k].d)}</span></button>`).join('')}</div></div>`);
    onAll('[data-path]', e => { M.path = e.dataset.path; save(); pickMut(); }); }
  else pickMut();
}
function chooseMark(cb) {
  setApp(`<div class="intro"><div class="eyebrow">The Examiner</div><h1 class="h1">Name your Mark</h1><p class="quote">"Every power has a price. Choose the one you can afford."</p>
    <div class="cards">${Object.keys(MARK_POWERS).map(k => `<button class="ucard" data-mark="${k}"><b>${esc(MARK_POWERS[k].n)}</b><span>${esc(MARK_POWERS[k].d)}</span><small>Weakness: ${esc(MARK_POWERS[k].w)}</small></button>`).join('')}</div></div>`);
  onAll('[data-mark]', e => { P.light.mark = e.dataset.mark; P.light.stage = Math.max(1, P.light.stage); unlockAch('mark'); save(); celebrate('MARK: ' + MARK_POWERS[P.light.mark].n.toUpperCase(), cb); });
}
