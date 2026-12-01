// ================= INTERFACE =================
function toast(msg) { const box = $('#toasts'); if (!box) return; while (box.children.length >= 3) box.firstChild.remove(); const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; box.appendChild(t); setTimeout(() => t.classList.add('out'), 2400); setTimeout(() => t.remove(), 2900); }
function leaveHubWorld() { if (E && E.cfg.room === 'hub') { endBattleUI(); E = null; SFX.stopAmbient(); } }
function setApp(html) { leaveHubWorld(); $('#scr').hidden = true; const a = $('#app'); a.hidden = false; a.innerHTML = html; window.scrollTo(0, 0); bindPreviews(a); }
function setScr(html) { const s = $('#scr'); s.hidden = false; s.innerHTML = `<div class="scr-in">${html}</div>`; bindPreviews(s); }
function hideScreens() { $('#app').hidden = true; $('#scr').hidden = true; }
const btn = (id, label, cls = '') => `<button class="btn ${cls}" id="${id}">${label}</button>`;
function on(id, f) { const e = document.getElementById(id); if (e) e.onclick = () => { SFX.init(); SFX.click(); f(); }; }
function onAll(sel, f) { document.querySelectorAll(sel).forEach(e => (e.onclick = () => { SFX.init(); SFX.click(); f(e); })); }
// ----- live character previews -----
function previewCanvas(id, w = 180, h = 200, form = '') { return `<canvas class="pv" id="${id}" width="${w * 2}" height="${h * 2}" style="width:${w}px;height:${h}px" data-form="${form}"></canvas>`; }
function bindPreviews(root) {
  root.querySelectorAll('canvas.pv').forEach(cv => {
    if (cv._bound) return; cv._bound = true;
    const x = cv.getContext('2d'); let t = 0;
    const loop = () => { if (!cv.isConnected) return; t += 1 / 60; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
      const g = x.createRadialGradient(cv.width / 2, cv.height * 0.6, 10, cv.width / 2, cv.height * 0.6, cv.width * 0.6); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, cv.width, cv.height);
      const ch = cv._ch || P; if (ch) { const sc = cv.height / 70; drawHero(x, cv.width / 2, cv.height * 0.68, sc, { ch, face: Math.sin(t * 0.8) * 0.3, t, form: cv.dataset.form || null, moving: false }); }
      requestAnimationFrame(loop); };
    loop();
  });
}
// ----- title -----
function showTitle() {
  load();
  const has = SV.chars.length > 0;
  setApp(`<div class="title"><div class="title-art">${previewCanvas('pvTitle', 220, 220, 'ascend')}</div>
    <h1 class="logo">Souls<br><span>of</span> Destiny</h1>
    <p class="lede">A roguelike action RPG for your phone. Create a fighter, choose one of four races, and push deeper into the spirit realms every run.</p>
    ${has ? btn('tCont', `Continue · ${esc(P.name)}`, 'btn-pri wide') : ''}
    ${SV.chars.length < SV.slots ? btn('tNew', 'Create a character', `wide ${has ? '' : 'btn-pri'}`) : ''}
    ${has ? btn('tChars', 'Characters', 'wide btn-ghost') : ''}
    <p class="fine tc">Original world and characters. Best played in portrait.</p></div>`);
  const cv = $('#pvTitle'); if (cv && !has) cv._ch = demoChar();
  on('tCont', () => showHub()); on('tNew', () => creationLook()); on('tChars', () => showHub('chars'));
}
function demoChar() { const c = newCharacter({ gender: 'Female', hair: 'Long', hairCol: '#ece6d2', eyeCol: '#2f6fbf', skin: '#eebf9d', face: 'Clean', outfit: 'Robe', outfitCol: '#1a1a24', acc: 'None', build: 'Average' }, 'Demo'); setRace(c, 'blade'); c.blade.stage = 2; c.blade.element = 'ice'; c.blade.ascForm = 'wings'; c.blade.ascCol = '#9fe8ff'; return c; }
// ----- character creation -----
let DRAFT = null;
function optRow(label, key, list, cur, sw) {
  return `<div class="opt"><label>${label}</label><div class="${sw ? 'sw' : 'chips'}">${list.map(v => sw ? `<button class="swatch ${cur === v ? 'on' : ''}" style="background:${v}" data-k="${key}" data-v="${v}" aria-label="${label} ${v}"></button>` : `<button class="chip ${cur === v ? 'on' : ''}" data-k="${key}" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div></div>`;
}
function creationLook(editing) {
  if (!editing) { DRAFT = newCharacter({ gender: 'Male', hair: 'Spiky', hairCol: '#1b1b22', eyeCol: '#4b3a2a', skin: '#eebf9d', face: 'Clean', outfit: 'Robe', outfitCol: '#1a1a24', acc: 'None', build: 'Average', aura: '#79b6ff' }, ''); setRace(DRAFT, 'blade'); }
  const ch = editing ? P : DRAFT, L = ch.look;
  const draw = () => {
    setApp(`<div class="cre"><div class="eyebrow">${editing ? 'Appearance' : 'Step 1 of 3 · Appearance'}</div><h1 class="h1">${editing ? 'Change your look' : 'Who are you?'}</h1>
      <div class="cre-grid"><div class="cre-pv">${previewCanvas('pvCre', 170, 200)}</div><div class="cre-opts">
      ${editing ? '' : `<div class="opt"><label for="crName">Name</label><input id="crName" maxlength="16" value="${esc(ch.name)}" placeholder="Your name" autocomplete="off"></div>`}
      ${optRow('Gender', 'gender', LOOK.gender, L.gender)}${optRow('Body', 'build', LOOK.build, L.build)}${optRow('Hairstyle', 'hair', LOOK.hair, L.hair)}${optRow('Hair colour', 'hairCol', LOOK.hairCol, L.hairCol, true)}
      ${optRow('Eye colour', 'eyeCol', LOOK.eyeCol, L.eyeCol, true)}${optRow('Skin tone', 'skin', LOOK.skin, L.skin, true)}${optRow('Face', 'face', LOOK.face, L.face)}
      ${optRow('Clothing', 'outfit', LOOK.outfit, L.outfit)}${optRow('Clothing colour', 'outfitCol', LOOK.outfitCol, L.outfitCol, true)}${optRow('Accessory', 'acc', LOOK.acc, L.acc)}
      ${editing ? optRow('Aura (cosmetic)', 'aura', AURA_COLS, L.aura, true) : ''}</div></div>
      <div class="row2">${btn('crBack', 'Back', 'btn-ghost')}${btn('crNext', editing ? 'Done' : 'Next: race', 'btn-pri')}</div></div>`);
    $('#pvCre')._ch = ch;
    const nm = $('#crName'); if (nm) nm.oninput = e => (ch.name = e.target.value.trim());
    onAll('[data-k]', b => { const k = b.dataset.k; L[k] = b.dataset.v; if (k === 'gender' && !editing) { L.hair = b.dataset.v === 'Female' ? 'Long' : b.dataset.v === 'Male' ? 'Spiky' : 'Messy'; } const y = scrollY; draw(); scrollTo(0, y); if (editing) save(); });
    on('crBack', () => (editing ? showHub() : showTitle()));
    on('crNext', () => { if (editing) { save(); return showHub(); } if (!ch.name) { ch.name = pick(['Akira', 'Rin', 'Kaede', 'Soren', 'Mio', 'Daichi', 'Yue', 'Ren']); } creationRace(); });
  };
  draw();
}
function creationRace() {
  const ch = DRAFT;
  const draw = () => {
    setApp(`<div class="cre"><div class="eyebrow">Step 2 of 3 · Race</div><h1 class="h1">Choose your race</h1><p class="muted">Your race is permanent for this character. You can unlock more character slots later.</p>
      <div class="races">${RACE_IDS.map(r => { const c = JSON.parse(JSON.stringify(ch)); setRace(c, r); return `<button class="race ${ch.race === r ? 'on' : ''}" data-race="${r}" style="--rc:${RACES[r].col}">${previewCanvas('pvR' + r, 110, 120)}<b>${RACES[r].n}</b><small>Resource: ${RACES[r].res}</small></button>`; }).join('')}</div>
      <div class="card race-desc" style="--rc:${RACES[ch.race].col}"><h2>${RACES[ch.race].n}</h2><p>${esc(RACES[ch.race].blurb)}</p><p class="muted">Starts in: ${esc(RACES[ch.race].home)} · Mentor: ${esc(RACES[ch.race].mentor)}</p>
      <div class="statline">${ATTR.map(k => `<span>${ATTR_N[k].split(' ')[0]} <b>${RACES[ch.race].base[k]}</b></span>`).join('')}</div></div>
      <div class="row2">${btn('crBack', 'Back', 'btn-ghost')}${btn('crNext', 'Next: powers', 'btn-pri')}</div></div>`);
    RACE_IDS.forEach(r => { const c = JSON.parse(JSON.stringify(ch)); setRace(c, r); $('#pvR' + r)._ch = c; });
    onAll('[data-race]', b => { setRace(ch, b.dataset.race); draw(); });
    on('crBack', () => creationLook(false)); on('crNext', () => creationPower());
  };
  draw();
}
function powerFields(ch, step) {
  const r = ch.race;
  const txt = (id, label, val, max = 28) => `<div class="opt"><label for="${id}">${label}</label><input id="${id}" maxlength="${max}" value="${esc(val)}" autocomplete="off"></div>`;
  const sel = (key, label, obj, cur, sub) => `<div class="opt"><label>${label}</label><div class="chips">${Object.keys(obj).map(k => `<button class="chip ${cur === k ? 'on' : ''}" data-pk="${key}" data-v="${k}">${esc(obj[k].n || obj[k])}</button>`).join('')}</div>${sub ? `<p class="fine">${esc(sub)}</p>` : ''}</div>`;
  const list = (key, label, arr, cur) => `<div class="opt"><label>${label}</label><div class="chips">${arr.map(v => `<button class="chip ${cur === v ? 'on' : ''}" data-pk="${key}" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div></div>`;
  const cols = (key, label, cur, arr = AURA_COLS) => `<div class="opt"><label>${label}</label><div class="sw">${arr.map(v => `<button class="swatch ${cur === v ? 'on' : ''}" style="background:${v}" data-pk="${key}" data-v="${v}" aria-label="${label} ${v}"></button>`).join('')}</div></div>`;
  if (r === 'blade') { const B = ch.blade; return `${txt('pfName', 'Sword name', B.name, 20)}${txt('pfCry', 'Release cry (what you shout when you release it)', B.cry, 36)}
    ${step ? sel('element', 'Ability concept (permanent)', ELEMENTS, B.element, ELEMENTS[B.element].tech + ': ' + ELEMENTS[B.element].td) : `<p class="muted">Ability concept: <b>${ELEMENTS[B.element].n}</b></p>`}
    ${sel('persona', 'Blade spirit personality', SPIRIT_PERSONAS, B.persona)}${cols('spiritCol', 'Blade spirit colour', B.spiritCol)}
    ${list('hilt', 'Sealed sword guard', HILTS, B.hilt)}${cols('bladeCol', 'Sealed blade colour', B.bladeCol, ['#dfe8ff', '#c9a24a', '#2a2a33', '#ff5470', '#9fe8ff', '#b07bff'])}
    ${sel('shape', 'Unsheathed blade shape (changes how you attack after release)', BLADE_SHAPES, B.shape, BLADE_SHAPES[B.shape].d)}
    ${sel('ascForm', 'Ascension form', ASC_FORMS, B.ascForm)}${cols('ascCol', 'Ascension colour', B.ascCol)}`; }
  if (r === 'mask') { const M = ch.mask; return `${list('mask', 'Mask shape', MASKS, M.mask)}${list('marks', 'Mask markings', MARKS, M.marks)}${cols('markCol', 'Marking colour', M.markCol)}
    ${list('horns', 'Horns', HORNS, M.horns)}${list('claws', 'Claws', CLAWS, M.claws)}${cols('bodyCol', 'Body colour', M.bodyCol, ['#1e1b22', '#3a3530', '#2b2f3a', '#4a1f2a', '#1f3a2a', '#e8e2d0'])}
    ${cols('beamCol', 'Beam colour', M.beamCol)}${cols('auraCol', 'Spirit aura', M.auraCol)}
    ${M.stage >= 5 || step === 'unmasked' ? `${txt('pfRel', 'Release name', M.relName, 20)}${txt('pfRelCry', 'Release command', M.relCry, 30)}${sel('form', 'Release form (shaped by your hunt)', MASK_FORMS, M.form, MASK_FORMS[M.form].d)}${cols('bladeCol', 'Sealed blade colour', M.bladeCol, ['#d8d2c0', '#1a1a24', '#ff5470', '#79b6ff', '#ffc24a'])}` : ''}`; }
  if (r === 'light') { const L = ch.light; return `${sel('weapon', 'Spirit weapon', LIGHT_WEAPONS, L.weapon, LIGHT_WEAPONS[L.weapon].d)}${cols('col', 'Weapon colour', L.col)}${list('shape', 'Projectile shape', PROJ_SHAPES, L.shape)}
    ${sel('fire', 'Firing mechanic', FIRE_MODES, L.fire)}${list('wings', 'Halcyon wings', WINGS, L.wings)}${list('halo', 'Halcyon halo', HALOS, L.halo)}${cols('auraCol', 'Spirit aura', L.auraCol)}`; }
  const Rl = ch.relic; return `${step ? sel('object', 'Personal object (permanent: it decides your powers)', RELICS, Rl.object, RELICS[Rl.object].d + ' Weakness: ' + RELICS[Rl.object].w) : `<p class="muted">Personal object: <b>${RELICS[Rl.object].n}</b> · ${esc(RELICS[Rl.object].d)}</p>`}
    ${cols('col', 'Object glow colour', Rl.col)}${txt('pfPhrase', 'Activation phrase', Rl.phrase, 36)}${list('construct', 'Construct style', CONSTRUCT, Rl.construct)}`;
}
function bindPowerFields(ch, redraw) {
  const r = ch.race, obj = ch[r];
  onAll('[data-pk]', b => { obj[b.dataset.pk] = b.dataset.v; redraw(); });
  const t = (id, k) => { const e = document.getElementById(id); if (e) e.oninput = ev => (obj[k] = ev.target.value.trim() || obj[k]); };
  t('pfName', 'name'); t('pfCry', 'cry'); t('pfRel', 'relName'); t('pfRelCry', 'relCry'); t('pfPhrase', 'phrase');
}
function creationPower() {
  const ch = DRAFT;
  const titles = { blade: 'Forge your sword', mask: 'Shape your mask', light: 'Craft your spirit weapon', relic: 'Choose your relic' };
  const draw = () => {
    const y = scrollY;
    setApp(`<div class="cre"><div class="eyebrow">Step 3 of 3 · ${RACES[ch.race].n}</div><h1 class="h1">${titles[ch.race]}</h1>
      <div class="cre-grid"><div class="cre-pv">${previewCanvas('pvPow', 170, 200, ch.race === 'blade' ? 'unsheathe' : ch.race === 'light' ? '' : '')}</div><div class="cre-opts">${powerFields(ch, true)}</div></div>
      <div class="row2">${btn('crBack', 'Back', 'btn-ghost')}${btn('crGo', 'Begin', 'btn-pri')}</div></div>`);
    scrollTo(0, y); $('#pvPow')._ch = ch;
    bindPowerFields(ch, draw);
    on('crBack', () => creationRace());
    on('crGo', () => { SV.chars.push(ch); SV.active = SV.chars.length - 1; P = ch; if (SV.chars.length >= 2) unlockAch('slot2'); save(); introScene(); });
  };
  draw();
}
// ----- intro encounter -----
const INTRO = {
  blade: '"Your sword is talking. You can\'t hear it yet. Cut, block, survive — and one day it will answer."',
  mask: '"Hungry little thing. Eat what you kill, and you\'ll become something worth fearing."',
  light: '"The air is full of light. Draw it in, shape it, loose it. Precision first, power later."',
  relic: '"That thing in your pocket? It\'s been waiting for you to notice it. Grab something heavy and throw it. Trust me."',
};
function introScene() {
  const r = P.race;
  setApp(`<div class="intro" style="--rc:${RACES[r].col}"><div class="eyebrow">${esc(RACES[r].home)}</div><h1 class="h1">${esc(RACES[r].mentor)}</h1><p class="quote">${esc(INTRO[r])}</p>
    <div class="card"><h3>Controls</h3><p><b>Left side:</b> drag anywhere to move.</p><p><b>Attack:</b> hold to keep attacking the nearest enemy.</p><p><b>${esc(specialName())}:</b> your race special.</p><p><b>Dash</b> makes you invincible for a moment. Dash right as a hit lands for a <b>Flash</b>: time slows, your hits crit, and you get the dash back. Attack straight out of a dash for a <b>dash strike</b>.</p><p><b>${esc(ultName())}:</b> fills as you fight.</p>
    ${r === 'mask' ? '<p>Stand on a fallen enemy and press Special to <b>devour</b> it. Devouring heals you and builds the essence you need to evolve.</p>' : ''}${r === 'light' ? '<p>Walk through floating spirit particles to collect <b>Motes</b>.</p>' : ''}${r === 'relic' ? '<p>Glowing outlines mark objects you can <b>Hurl</b> with your special.</p>' : ''}</div>
    ${btn('inGo', 'Fight', 'btn-pri wide')}</div>`);
  on('inGo', () => { hideScreens(); R = null; startBattle({ area: RACE_ACTS[r][0], room: 'intro', waves: [[{ t: 'grunt' }, { t: 'runner' }, { t: 'grunt' }], [{ t: 'shooter' }, { t: 'grunt' }, { t: 'runner' }, { t: 'grunt' }]], label: 'First steps', onEnd: res => { P.intro = true; if (res.won) P.shards += 40; save(); setApp(`<div class="intro"><h1 class="h1">${res.won ? 'Well fought.' : 'Get up.'}</h1><p class="quote">${esc(RACES[r].mentor)}: "${res.won ? 'Good. Now the real work starts. Take these shards and train.' : 'Everyone falls the first time. Here, take these and train.'}"</p><p>+40 Spirit Shards</p>${btn('inHub', 'Go to the Threshold', 'btn-pri wide')}</div>`); if (!res.won) P.shards += 40; on('inHub', () => showHub()); } }); });
}
// ----- hub -----
let HUB_TAB = 'home';
function showHub(tab) {
  if (!P) return showTitle();
  R = null;
  if (!E || E.cfg.room !== 'hub') { hideScreens(); startBattle({ area: 'hub_' + P.race, room: 'hub', label: HUB_NAMES[P.race], onEnd: () => {} }); }
  if (tab && tab !== 'home') openStation(tab);
}
const STATION_TITLES = { shop: 'Emporium', chest: 'Spirit Chests', gate: 'Expedition Gate', status: 'Mentor · Training', skills: 'Skill Shrine', power: 'Altar of Awakening', gear: 'Armory', records: 'Record Obelisk', ach: 'Record Obelisk', chars: 'Soul Registry', settings: 'Settings', rift: 'The Rift', practice: 'Practice Yard', look: 'Mirror Pool' };
function openStation(id) {
  if (!E || E.cfg.room !== 'hub') return showHub(id);
  E.paused = true; E.joy = { on: false }; E.btn.atk = false;
  HUB_TAB = id;
  setScr(`<div class="ph" style="--rc:${RACES[P.race].col}"><button class="btn btn-sm btn-ghost" id="stClose">‹ Back</button><h2>${esc(STATION_TITLES[id] || '')}</h2><div class="wallet"><b>${P.coins}</b><span>coins</span><b class="sh">${P.shards}</b><span>shards</span></div></div><main id="hubBody"></main>`);
  on('stClose', closeStation);
  const body = $('#hubBody');
  const fn = { shop: hubShop, chest: hubChest, look: hubWardrobe, gate: hubHome, status: hubStatus, skills: hubSkills, power: hubPower, gear: hubGear, records: b => { hubRecords(b); const d = document.createElement('div'); b.appendChild(d); d.innerHTML = '<h3 class="h3">Trophies</h3>'; const e2 = document.createElement('div'); b.appendChild(e2); hubAch(e2); }, ach: hubAch, chars: hubChars, settings: hubSettings,
    rift: b => { b.innerHTML = `<p class="quote" style="--rc:#ff6fd0">A wound in the world. Things keep crawling out of it, stronger every time.</p><div class="statgrid"><div><span>Your best wave</span><b>${P.stats.endlessWave}</b></div><div><span>Rift kills</span><b>${P.stats.endlessKills}</b></div></div><p class="muted">Endless waves. Elites every 5 waves, a boss every 10. You pick an Echo every second wave.</p>${btn('rfGo', 'Enter the Rift', 'btn-pri wide')}`; on('rfGo', () => startEndless()); },
    practice: b => { b.innerHTML = `<p class="muted">Training dummies and weak enemies. You can't be hurt here. Leave from the pause menu.</p>${btn('prGo', 'Start practising', 'btn-pri wide')}`; on('prGo', () => startPractice()); } }[id];
  if (fn) fn(body);
  bindPreviews($('#scr'));
}
function closeStation() { $('#scr').hidden = true; $('#scr').innerHTML = ''; if (E && E.cfg.room === 'hub') { E.paused = false; E.last = performance.now(); } else showHub(); }
function stageLabel() {
  if (P.race === 'blade') return ['Sealed blade', 'Unsheathe', 'Ascension'][P.blade.stage];
  if (P.race === 'mask') return MASK_STAGES[P.mask.stage].n + (P.mask.eclipse ? ' · Eclipse' : '') + (P.mask.path ? ' · ' + MASK_PATHS[P.mask.path].n : '');
  if (P.race === 'light') return P.light.stage >= 2 ? 'Halcyon' : P.light.mark ? 'Mark: ' + MARK_POWERS[P.light.mark].n : 'Apprentice';
  return RELIC_STAGES[P.relic.stage].n;
}
const MENTOR_TIPS = {
  blade: ['Perfect blocks open enemies up. Learn Riposte.', 'Defeat the boss of the Lantern Districts and your blade spirit will call you to a trial.', 'Your blade shape only matters once you can Unsheathe.'],
  mask: ['Devour everything. Essence is never lost, even when you fall.', 'When you have enough essence, a Molt Trial waits in the Power tab.', 'Elite bodies give more essence. Bosses give the most.'],
  light: ['Fight near spirit particles. The Shard Fields are full of them.', 'Defeat an act-two boss and the Examiner will test you for your Mark.', 'Long shots hurt more with Precision.'],
  relic: ['Glowing outlines mean you can throw it. Cars hit hardest.', 'Beat your first act boss and your Shadow Echo will challenge you.', 'Your object decides your style. Lean into it.'],
};
function hubHome(b) {
  const r = P.race, ranks = P.maxRank || 0;
  b.innerHTML = `<div class="hero-card" style="--rc:${RACES[r].col}"><div><div class="eyebrow">${esc(RACES[r].mentor)}</div><p class="quote">"${esc(pick(MENTOR_TIPS[r]))}"</p></div></div>
    <div class="actions">
      <button class="act act-main" id="hRun"><b>Begin Expedition</b><span>Five acts · ${REGIONS.filter(g => (g.races === 'all' || g.races.includes(r)) && regionOk(g)).length} of ${REGIONS.filter(g => g.races === 'all' || g.races.includes(r)).length} regions unlocked</span></button>
      ${ranks ? `<div class="opt"><label>Danger rank</label><div class="chips">${[0, 1, 2, 3, 4].filter(k => k <= ranks).map(k => `<button class="chip ${(P.rank || 0) === k ? 'on' : ''}" data-rank="${k}">${k === 0 ? 'Normal' : 'Rank ' + k}</button>`).join('')}</div><p class="fine">Higher ranks: tougher enemies, more shards.</p></div>` : ''}
      <button class="act" id="hEnd"><b>The Rift</b><span>Endless waves · best: wave ${P.stats.endlessWave}</span></button>
      <button class="act" id="hPrac"><b>Practice</b><span>Dummies and weak enemies, no damage taken</span></button>
    </div>
    <div class="card"><h3>Your build</h3><p>${Object.entries(TRACKS).map(([k, T]) => `${T.n} <b>Lv ${P.track[k]}</b>`).join(' · ')}</p><p class="muted">Special: ${esc(SPECIALS[r][P.special])} · Ultimate: ${esc(ultName())}</p></div>`;
  on('hRun', () => { $('#scr').hidden = true; leaveHubWorld(); startRun(P.rank || 0); }); on('hEnd', () => startEndless()); on('hPrac', () => startPractice());
  onAll('[data-rank]', e => { P.rank = +e.dataset.rank; save(); openStation('gate'); });
}
function hubStatus(b) {
  const st = calcStats();
  b.innerHTML = `<p class="quote" style="--rc:${RACES[P.race].col}">${esc(RACES[P.race].mentor)}: "Three things win fights. Power, Vitality, Spirit. Pick one and I'll drill you."</p>
    <div class="tracks">${Object.entries(TRACKS).map(([k, T]) => { const lv = P.track[k], c = trackCost(lv); return `<div class="track" style="--tc:${T.col}"><div class="tr-ic">${T.icon}</div><div class="tr-b"><b>${T.n} <span>Lv ${lv}</span></b><small>${T.d}</small><div class="pips">${[...Array(10)].map((_, i) => `<i class="${i < lv % 10 || (lv >= 10 && lv % 10 === 0) ? 'on' : ''}"></i>`).join('')}</div></div><button class="btn btn-sm btn-pri" data-tr="${k}" ${P.shards < c ? 'disabled' : ''}>Train · ${c}</button></div>`; }).join('')}</div>
    <p class="fine">Training costs Spirit Shards and is permanent.</p>
    <div class="statgrid"><div><span>Max HP</span><b>${st.maxHp}</b></div><div><span>Move speed</span><b>${Math.round(st.spd)}</b></div><div><span>Melee power</span><b>${Math.round(st.melee * 100)}%</b></div><div><span>Ranged power</span><b>${Math.round(st.ranged * 100)}%</b></div>
    <div><span>Spirit power</span><b>${Math.round(st.spirit * 100)}%</b></div><div><span>Crit chance</span><b>${Math.round(st.crit * 100)}%</b></div><div><span>${RACES[P.race].res}</span><b>${st.resMax}</b></div><div><span>Cooldowns</span><b>-${Math.round(st.cdr * 100)}%</b></div></div>`;
  onAll('[data-tr]', e => { const k = e.dataset.tr, c = trackCost(P.track[k]); if (P.shards >= c) { P.shards -= c; P.track[k]++; SFX.confirm(); save(); showHub('status'); } });
}
function hubSkills(b) {
  const tree = TREES[P.race], specs = SPECIALS[P.race];
  const unlockedSpec = k => k === Object.keys(specs)[0] || (P.race === 'blade' ? tree.some(n => n.sigil === k && P.tree[n.id]) : P.race === 'mask' && k === 'maw' ? P.mask.stage >= 1 : tree.some(n => n.spec === k && P.tree[n.id]));
  b.innerHTML = `<h3 class="h3">Special ability</h3><div class="chips">${Object.keys(specs).map(k => `<button class="chip ${P.special === k ? 'on' : ''}" data-sp="${k}" ${unlockedSpec(k) ? '' : 'disabled'}>${esc(specs[k])}${unlockedSpec(k) ? '' : ' 🔒'}</button>`).join('')}</div>
    <p class="fine">${P.race === 'blade' ? esc(SIGILS[P.special].d) : P.race === 'mask' ? 'Standing on a body always devours it, whatever special you pick. Maw Beam unlocks at the Stalker stage.' : ''}</p>
    <h3 class="h3">${RACES[P.race].n} skill tree</h3><div class="tree">${tree.map(n => { const own = !!P.tree[n.id], ok = !n.req || P.tree[n.req]; return `<div class="node ${own ? 'own' : ''}"><div><b>${esc(n.n)}</b><small>${esc(n.d)}${n.req ? ` · needs ${esc(tree.find(q => q.id === n.req).n)}` : ''}</small></div>${own ? '<em>Learned</em>' : `<button class="btn btn-sm" data-node="${n.id}" ${!ok || P.shards < n.cost ? 'disabled' : ''}>${n.cost}</button>`}</div>`; }).join('')}</div>`;
  onAll('[data-sp]', e => { P.special = e.dataset.sp; save(); showHub('skills'); });
  onAll('[data-node]', e => { const n = tree.find(q => q.id === e.dataset.node); if (P.shards >= n.cost) { P.shards -= n.cost; P.tree[n.id] = 1; if (n.sigil || n.spec) P.special = n.sigil || n.spec; save(); toast('Learned ' + n.n); showHub('skills'); } });
}
// ----- transformations -----
function trialBlock(title, desc, ready, why, id, cb, done) {
  return `<div class="trial ${done ? 'done' : ''}"><div><b>${esc(title)}</b><small>${esc(desc)}</small>${done ? '<em>Unlocked</em>' : ready ? '' : `<small class="req">${esc(why)}</small>`}</div>${!done && ready ? `<button class="btn btn-sm btn-pri" data-trial="${id}">Begin trial</button>` : ''}</div>`;
}
const beatAny = ids => ids.some(id => P.defeated[id]);
function hubPower(b) {
  const r = P.race; let html = '', trials = {};
  if (r === 'blade') {
    const B = P.blade, act1 = beatAny(['gorrow', 'gnash', 'ilse', 'vex']);
    html += `<div class="pw-top">${previewCanvas('pvPw1', 120, 140, B.stage >= 1 ? 'unsheathe' : '')}${B.stage >= 2 ? previewCanvas('pvPw2', 120, 140, 'ascend') : ''}</div>
      ${trialBlock('Unsheathe', `Hear your blade spirit and release ${B.name}. Your attacks take on ${ELEMENTS[B.element].n.toLowerCase()}, your sword changes shape, and your special becomes ${ELEMENTS[B.element].tech}.`, act1, 'Defeat the boss of your first act.', 'spirit', null, B.stage >= 1)}
      ${trialBlock('Ascension', `The final release. A living domain: ${ELEMENTS[B.element].asc}`, B.stage >= 1 && P.stats.wins > 0 && B.bond >= 3, `Needs Unsheathe, a finished expedition and Spirit Bond 3 (now ${B.bond}). Bond grows each boss you beat after Unsheathe.`, 'spirit2', null, B.stage >= 2)}
      <h3 class="h3">Your sword</h3>${powerFields(P, false)}`;
    trials = { spirit: () => { P.blade.stage = 1; P.special = P.special; unlockAch('unsheathe'); celebrate(`${B.name} answers: "${B.cry}"`); }, spirit2: () => { P.blade.stage = 2; unlockAch('ascend'); celebrate(`ASCENSION · ${B.name}`); } };
  }
  if (r === 'mask') {
    const M = P.mask, next = nextMaskStage(), ns = next != null ? MASK_STAGES[next] : null, need = ns ? ns.need + (M.path === 'swift' && ns.id === 'apex' ? 40 : 0) : 0;
    const ready = ns && M.essence >= need && (!ns.win || P.stats.wins > 0);
    html += `<div class="pw-top">${previewCanvas('pvPw1', 140, 140, '')}</div>
      <div class="card"><h3>${MASK_STAGES[M.stage].n}</h3><p>${esc(MASK_STAGES[M.stage].d)}</p><div class="bar"><i style="width:${ns ? clamp(M.essence / need * 100, 0, 100) : 100}%"></i></div><p class="muted">Essence ${M.essence}${ns ? ` / ${need} for ${ns.n}` : ''} · Path: ${M.path ? MASK_PATHS[M.path].n : 'chosen at Stalker'}</p>
      ${M.mutations.length ? `<p>Mutations: ${M.mutations.map(k => `<span class="tag">${esc(MUTATIONS[k].n)}</span>`).join(' ')}</p>` : ''}</div>
      ${ns ? trialBlock('Molt Trial: ' + ns.n, ns.d, ready, ns.win ? `Needs ${need} essence and a finished expedition.` : `Needs ${need} essence. Devour enemies to gain it.`, 'molt', null, false) : ''}
      ${M.stage >= 5 ? trialBlock('Eclipse', 'A rare second awakening. Your release form darkens, grows, and burns everything near you.', P.stats.wins >= 2, 'Needs two finished expeditions as an Unmasked.', 'pale', null, M.eclipse) : ''}
      <h3 class="h3">Your mask</h3>${powerFields(P, false)}`;
    trials = { molt: () => evolveMask(), pale: () => { P.mask.eclipse = true; unlockAch('eclipse'); celebrate('ECLIPSE'); } };
  }
  if (r === 'light') {
    const L = P.light, act2 = beatAny(['saye', 'elder', 'twins', 'tallow']);
    html += `<div class="pw-top">${previewCanvas('pvPw1', 120, 140, '')}${L.stage >= 2 ? previewCanvas('pvPw2', 120, 140, 'halcyon') : ''}</div>
      ${trialBlock('The Mark', 'Awaken a power that belongs only to you. Every Mark has a weakness.', act2, 'Defeat an act-two boss.', 'examiner', null, !!L.mark)}
      ${L.mark ? `<div class="card"><h3>Mark: ${MARK_POWERS[L.mark].n}</h3><p>${esc(MARK_POWERS[L.mark].d)}</p><p class="muted">Weakness: ${esc(MARK_POWERS[L.mark].w)}</p></div>` : ''}
      ${trialBlock('Halcyon', 'Your final form. Wings and halo of pure light: you hover over hazards, homing shots pour out, and particles flow to you.', !!L.mark && P.stats.wins > 0, 'Needs your Mark and a finished expedition.', 'seraph', null, L.stage >= 2)}
      <h3 class="h3">Your weapon</h3>${powerFields(P, false)}`;
    trials = { examiner: () => chooseMark(), seraph: () => { L.stage = 2; unlockAch('halcyon'); celebrate('HALCYON'); } };
  }
  if (r === 'relic') {
    const Rl = P.relic, a1 = beatAny(['gorrow', 'gnash', 'ilse', 'vex']), a2 = beatAny(['saye', 'elder', 'twins', 'tallow']);
    html += `<div class="pw-top">${previewCanvas('pvPw1', 120, 140, Rl.stage >= 3 ? 'total' : Rl.stage >= 2 ? 'over' : '')}</div>
      <div class="card"><h3>${RELIC_STAGES[Rl.stage].n}</h3><p>${esc(RELIC_STAGES[Rl.stage].d)}</p></div>
      ${trialBlock('Resonance', RELIC_STAGES[1].d, a1, 'Defeat an act-one boss.', 'hollowself', null, Rl.stage >= 1)}
      ${trialBlock('Overbind', RELIC_STAGES[2].d, Rl.stage >= 1 && a2, 'Needs Resonance and an act-two boss.', 'bondkeeper', null, Rl.stage >= 2)}
      ${trialBlock('Total Bond', RELIC_STAGES[3].d, Rl.stage >= 2 && P.stats.wins > 0, 'Needs Overbind and a finished expedition.', 'oneheart', null, Rl.stage >= 3)}
      <h3 class="h3">Your relic</h3>${powerFields(P, false)}`;
    trials = { hollowself: () => { Rl.stage = 1; unlockAch('reson'); celebrate('RESONANCE'); }, bondkeeper: () => { Rl.stage = 2; celebrate(`OVERBIND · "${Rl.phrase}"`); }, oneheart: () => { Rl.stage = 3; unlockAch('total'); celebrate('TOTAL BOND'); } };
  }
  b.innerHTML = html;
  bindPowerFields(P, () => { save(); showHub('power'); });
  document.querySelectorAll('input').forEach(i => i.addEventListener('change', save));
  onAll('[data-trial]', e => { const id = e.dataset.trial; startTrial(id, () => { trials[id](); save(); }); });
}
function celebrate(t) { SFX.win(); setApp(`<div class="intro celebrate"><div class="eyebrow">Transformation unlocked</div><h1 class="h1 big">${esc(t)}</h1>${previewCanvas('pvCel', 200, 220, P.race === 'blade' ? (P.blade.stage >= 2 ? 'ascend' : 'unsheathe') : P.race === 'light' && P.light.stage >= 2 ? 'halcyon' : P.race === 'relic' && P.relic.stage >= 2 ? (P.relic.stage >= 3 ? 'total' : 'over') : P.race === 'mask' && P.mask.stage >= 5 ? 'release' : '')}${btn('celGo', 'Continue', 'btn-pri wide')}</div>`); on('celGo', () => showHub('power')); }
function nextMaskStage() { const s = P.mask.stage; if (s >= 5) return null; let n = s + 1; if (n === 2 && P.mask.path === 'swift') n = 3; return n; }
function evolveMask() {
  const M = P.mask, n = nextMaskStage(); M.stage = n; unlockAch('stalker');
  if (n === 5) unlockAch('unmasked');
  const pickMut = () => { const opts = shuffle(Object.keys(MUTATIONS).filter(k => !M.mutations.includes(k))).slice(0, 3);
    setApp(`<div class="intro"><div class="eyebrow">Evolution</div><h1 class="h1">You became ${MASK_STAGES[n].n}</h1><p>${esc(MASK_STAGES[n].d)}</p>${previewCanvas('pvEvo', 160, 170, '')}<h3 class="h3">Choose a mutation</h3>
      <div class="cards">${opts.map(k => `<button class="ucard" data-mut="${k}"><b>${esc(MUTATIONS[k].n)}</b><span>${esc(MUTATIONS[k].d)}</span></button>`).join('')}</div></div>`);
    onAll('[data-mut]', e => { M.mutations.push(e.dataset.mut); save(); if (n === 5) { setApp(`<div class="cre"><h1 class="h1">Name your release</h1><p class="muted">As an Unmasked you carry a sealed blade. Releasing it reveals the beast you became.</p>${powerFields(P, 'unmasked')}${btn('unGo', 'Done', 'btn-pri wide')}</div>`); bindPowerFields(P, () => {}); onAll('[data-pk]', e2 => { P.mask[e2.dataset.pk] = e2.dataset.v; e2.parentNode.querySelectorAll('.chip,.swatch').forEach(c => c.classList.toggle('on', c === e2)); }); on('unGo', () => { save(); celebrate('UNMASKED'); }); } else showHub('power'); });
  };
  if (n === 1) { setApp(`<div class="intro"><div class="eyebrow">Evolution</div><h1 class="h1">Choose your path</h1><p>How you hunt decides how you grow.</p><div class="cards">${Object.keys(MASK_PATHS).map(k => `<button class="ucard" data-path="${k}"><b>${esc(MASK_PATHS[k].n)}</b><span>${esc(MASK_PATHS[k].d)}</span></button>`).join('')}</div></div>`);
    onAll('[data-path]', e => { M.path = e.dataset.path; save(); pickMut(); }); }
  else pickMut();
}
function chooseMark() {
  setApp(`<div class="intro"><div class="eyebrow">The Examiner</div><h1 class="h1">Name your Mark</h1><p class="quote">"Every power has a price. Choose the one you can afford."</p>
    <div class="cards">${Object.keys(MARK_POWERS).map(k => `<button class="ucard" data-mark="${k}"><b>${esc(MARK_POWERS[k].n)}</b><span>${esc(MARK_POWERS[k].d)}</span><small>Weakness: ${esc(MARK_POWERS[k].w)}</small></button>`).join('')}</div></div>`);
  onAll('[data-mark]', e => { P.light.mark = e.dataset.mark; P.light.stage = Math.max(1, P.light.stage); unlockAch('mark'); save(); celebrate('MARK: ' + MARK_POWERS[P.light.mark].n.toUpperCase()); });
}
function hubGear(b) {
  const slots = [['armor', 'Armour'], ['weapon', 'Race weapon'], ['charm', 'Charm'], ['relic', 'Artefact']];
  b.innerHTML = slots.map(([s, n]) => { const own = ITEMS.filter(i => i.slot === s && P.items.includes(i.id) && (!i.race || i.race === P.race));
    return `<h3 class="h3">${n}</h3><div class="gear">${own.length ? own.map(i => `<button class="gitem ${P.equip[s] === i.id ? 'on' : ''}" data-eq="${s}:${i.id}"><b>${esc(i.n)}</b><span>${esc(i.d)}</span>${i.set ? `<small class="setinfo">${esc(setInfo(i))}</small>` : ''}</button>`).join('') : '<p class="muted">Nothing yet. Find gear on expeditions, buy it at the Emporium or win it from Spirit Chests.</p>'}</div>`; }).join('')
    + `<p class="fine">Tap equipped gear again to unequip. Found ${P.items.length} of ${ITEMS.filter(i => !i.race || i.race === P.race).length} pieces.</p>`;
  onAll('[data-eq]', e => { const [s, id] = e.dataset.eq.split(':'); P.equip[s] = P.equip[s] === id ? null : id; save(); showHub('gear'); });
}
function hubRecords(b) {
  const S = P.stats, fb = Object.entries(S.fastBoss);
  b.innerHTML = `<div class="statgrid"><div><span>Expeditions</span><b>${S.runs}</b></div><div><span>Completed</span><b>${S.wins}</b></div><div><span>Deaths</span><b>${S.deaths}</b></div><div><span>Furthest act</span><b>${S.bestAct}</b></div>
    <div><span>Furthest room</span><b>${S.bestRoom}</b></div><div><span>Enemies defeated</span><b>${S.kills}</b></div><div><span>Bosses defeated</span><b>${S.bossKills}</b></div><div><span>Rift best wave</span><b>${S.endlessWave}</b></div><div><span>Rift kills</span><b>${S.endlessKills}</b></div></div>
    <h3 class="h3">Fastest boss kills</h3>${fb.length ? `<div class="list">${fb.map(([id, s]) => `<div><span>${esc(BOSSES[id].n)}</span><b>${s}s</b></div>`).join('')}</div>` : '<p class="muted">No bosses beaten yet.</p>'}
    <h3 class="h3">Best winning build</h3><p>${S.bestBuild.length ? S.bestBuild.map(n => `<span class="tag">${esc(n)}</span>`).join(' ') : '<span class="muted">Finish an expedition to record it.</span>'}</p>
    <h3 class="h3">All characters</h3><div class="list">${SV.chars.map(c => `<div><span>${esc(c.name)} · ${RACES[c.race].n}</span><b>${c.stats.wins} wins · wave ${c.stats.endlessWave}</b></div>`).join('')}</div>`;
}
function hubAch(b) {
  const n = Object.keys(SV.ach).length;
  b.innerHTML = `<p class="muted">${n} of ${ACHIEVEMENTS.length} unlocked. Each one pays Spirit Shards to the character who earns it.</p><div class="achs">${ACHIEVEMENTS.map(a => `<div class="ach ${SV.ach[a.id] ? 'on' : ''}"><b>${esc(a.n)}</b><span>${esc(a.d)}</span><em>+${a.sh}</em></div>`).join('')}</div>`;
}
function hubChars(b) {
  b.innerHTML = `<p class="muted">${SV.chars.length} of ${SV.slots} slots used. New slots open as you defeat bosses and finish expeditions.</p>
    <div class="chars">${SV.chars.map((c, i) => `<button class="charc ${i === SV.active ? 'on' : ''}" data-ch="${i}" style="--rc:${RACES[c.race].col}">${previewCanvas('pvC' + i, 70, 80)}<b>${esc(c.name)}</b><small>${RACES[c.race].n}</small></button>`).join('')}</div>
    ${SV.chars.length < SV.slots ? btn('chNew', 'Create a new character', 'btn-pri wide') : ''}`;
  SV.chars.forEach((c, i) => { const cv = $('#pvC' + i); if (cv) cv._ch = c; });
  onAll('[data-ch]', e => { SV.active = +e.dataset.ch; P = SV.chars[SV.active]; save(); $('#scr').hidden = true; leaveHubWorld(); showHub(); });
  on('chNew', () => { $('#scr').hidden = true; creationLook(false); });
}
function hubSettings(b) {
  const S = SV.settings;
  b.innerHTML = `<div class="opt"><label>Sound</label><div class="chips"><button class="chip ${S.sound ? 'on' : ''}" data-set="sound:1">On</button><button class="chip ${!S.sound ? 'on' : ''}" data-set="sound:0">Off</button></div></div>
    <div class="opt"><label>Music</label><div class="chips"><button class="chip ${S.music !== false ? 'on' : ''}" data-set="music:1">On</button><button class="chip ${S.music === false ? 'on' : ''}" data-set="music:0">Off</button></div></div>
    <div class="opt"><label>Screen shake</label><div class="chips"><button class="chip ${S.shake ? 'on' : ''}" data-set="shake:1">On</button><button class="chip ${!S.shake ? 'on' : ''}" data-set="shake:0">Off</button></div></div>
    <h3 class="h3">Danger zone</h3><p class="muted">Deletes every character, unlock and record on this device.</p>${btn('rsBtn', 'Reset all progress', 'btn-hot')}<p id="rsNote" class="fine"></p>`;
  onAll('[data-set]', e => { const [k, v] = e.dataset.set.split(':'); S[k] = v === '1'; save(); if (k === 'sound' && !S[k]) { SFX.stopAmbient(); SFX.stopSong(); } if (k === 'music') { if (!S[k]) SFX.stopSong(); else if (E) SFX.play(E.cfg.area, 0); } openStation('settings'); });
  b.insertAdjacentHTML('beforeend', btn('toTitle', 'Title screen', 'btn-ghost wide'));
  on('toTitle', () => { $('#scr').hidden = true; leaveHubWorld(); showTitle(); });
  let armed = false; on('rsBtn', () => { if (!armed) { armed = true; $('#rsBtn').textContent = 'Tap again to delete everything'; $('#rsNote').textContent = 'This cannot be undone.'; return; } $('#scr').hidden = true; leaveHubWorld(); resetSave(); showTitle(); });
}
// ----- map -----
function showMap() {
  const M = R.map, av = availableNodes().map(n => n.id), area = AREAS[R.acts[R.act]], st = calcStats();
  const rowsHTML = M.rows.slice().reverse().map(row => `<div class="mrow">${[0, 1, 2, 3].map(c => { const nd = row.find(n => Math.abs(n.col - c) < 0.01 || (n.col === 1.5 && c === 1)); if (!nd) return '<div class="mcell"></div>'; if (nd.col === 1.5 && c !== 1) return '<div class="mcell"></div>';
    const T = NODE[nd.type], hidden = nd.type === 'rare' && !hasFlag('echo') && P.race === 'mask' ? false : false, show = nd.type === 'rare' && !(P.race === 'mask' && hasFlag('echo')) ? NODE.event : T;
    const can = av.includes(nd.id), cur = R.at === nd.id;
    return `<div class="mcell ${nd.col === 1.5 ? 'wide' : ''}"><button class="mnode ${can ? 'can' : ''} ${nd.done ? 'done' : ''} ${cur ? 'cur' : ''}" style="--nc:${show[2]}" data-node="${nd.id}" ${can ? '' : 'disabled'} aria-label="${show[1]}"><i>${show[0]}</i><span>${show[1]}</span></button></div>`; }).join('')}</div>`).join('');
  setApp(`<div class="map" style="--ac:${area.acc}"><div class="map-h"><div><div class="eyebrow">Act ${R.act + 1} of 5 · ${ACT_NAMES[R.act]}${R.rank ? ' · Rank ' + R.rank : ''}</div><h1 class="h1">${esc(area.n)}</h1></div><button class="btn btn-sm btn-ghost" id="mBuild">Build</button></div>
    <div class="runbar"><span>HP <b>${Math.ceil(R.hp)}/${st.maxHp}</b></span><span>Gold <b>${R.gold}</b></span><span>Echoes <b>${R.ups.length}</b></span>${P.race === 'mask' ? `<span>Essence <b>+${R.essence}</b></span>` : ''}</div>
    <div class="mgrid">${rowsHTML}</div>
    <p class="fine tc">Pick a connected room. Elites are harder but drop better rewards.</p>
    <div class="row2">${P.race === 'mask' && hasFlag('riftgate') && !R.riftUsed ? btn('mRift', 'Riftgate: skip next room', 'btn-ghost') : ''}${btn('mQuit', 'Abandon expedition', 'btn-ghost')}</div></div>`);
  onAll('[data-node]', e => enterNode(nodeById(e.dataset.node)));
  on('mBuild', () => showBuild(() => showMap()));
  on('mRift', () => { const n = availableNodes().find(x => x.type !== 'boss'); if (!n) return toast('Nothing to skip here'); R.riftUsed = true; R.at = n.id; n.done = true; toast('You slip through a rift'); showMap(); });
  let armed = false; on('mQuit', () => { if (!armed) { armed = true; $('#mQuit').textContent = 'Tap again to abandon'; return; } runOver(false); });
}
function showBuild(back, inScr) {
  const html = `<div class="eyebrow">Current build</div><h1 class="h1">Echoes</h1>${R && R.ups.length ? `<div class="list">${R.ups.map(u => `<div><span style="color:${RAR[u.r].col}">${esc(u.n)}${u.lvl > 1 ? ' ×' + u.lvl : ''}</span><b>${RAR[u.r].n}</b></div>`).join('')}</div>` : '<p class="muted">No Echoes yet.</p>'}
    ${R && Object.keys(R.attr).length ? `<p class="muted">Run training is active.</p>` : ''}${btn('bdBack', 'Back', 'btn-pri wide')}`;
  inScr ? setScr(html) : setApp(`<div class="cre">${html}</div>`); on('bdBack', back);
}
// ----- rewards -----
function offerUpgrades(boost, cb, title, inBattle) {
  const opts = rollUpgrades(3, boost);
  const html = `<div class="eyebrow">${esc(title || 'Choose an Echo')}</div><h1 class="h1">Choose an Echo</h1><p class="muted">Echoes last for this expedition. ${R && R.gold != null ? `Gold: ${R.gold}` : ''}</p>
    <div class="cards">${opts.map((u, i) => { const ex = R.ups.find(x => x.id === u.id); return `<button class="ucard r-${u.r}" data-up="${i}" style="--rr:${RAR[u.r].col}"><small>${RAR[u.r].n}${u.race ? ' · ' + RACES[u.race].n : ''}${ex ? ' · owned ×' + ex.lvl : ''}</small><b>${esc(u.n)}</b><span>${esc(u.d)}</span></button>`; }).join('')}</div>
    ${btn('upSkip', 'Skip (+20 gold)', 'btn-ghost wide')}`;
  inBattle ? setScr(html) : setApp(`<div class="cre">${html}</div>`);
  // one choice per screen: later taps (or a failed next step) can never stack extra Echoes
  let done = false; const once = f => e => { if (done) return; done = true; document.querySelectorAll('[data-up],#upSkip').forEach(b => b.disabled = true); f(e); };
  onAll('[data-up]', once(e => { applyUpgrade(opts[+e.dataset.up]); save(); cb(); }));
  on('upSkip', once(() => { R.gold += 20; cb(); }));
}
function showShop() {
  const st = calcStats(), price = { c: 45, r: 80, e: 130, l: 210 };
  const items = rollUpgrades(3, 0.6).map(u => ({ u, cost: price[u.r] }));
  const draw = () => {
    setApp(`<div class="cre"><div class="eyebrow">Merchant Bao's stall</div><h1 class="h1">Shop</h1><p class="quote">"Everything's for sale. Even this rock. Especially this rock."</p><p>Gold: <b>${R.gold}</b> · HP ${Math.ceil(R.hp)}/${st.maxHp}</p>
      <div class="cards">${items.map((it, i) => it.sold ? `<div class="ucard sold"><b>Sold</b></div>` : `<button class="ucard r-${it.u.r}" data-buy="${i}" style="--rr:${RAR[it.u.r].col}" ${R.gold < it.cost ? 'disabled' : ''}><small>${RAR[it.u.r].n}</small><b>${esc(it.u.n)}</b><span>${esc(it.u.d)}</span><em>${it.cost} gold</em></button>`).join('')}</div>
      <div class="row2">${btn('shHeal', 'Heal 30% · 35 gold', '')}${btn('shGear', 'Mystery gear · 150 gold', '')}</div>${btn('shLeave', 'Leave', 'btn-pri wide')}</div>`);
    onAll('[data-buy]', e => { const it = items[+e.dataset.buy]; if (R.gold < it.cost) return; R.gold -= it.cost; applyUpgrade(it.u); it.sold = true; draw(); });
    on('shHeal', () => { if (R.gold < 35) return toast('Not enough gold'); R.gold -= 35; heal(st.maxHp * 0.3); draw(); });
    on('shGear', () => { if (R.gold < 150) return toast('Not enough gold'); R.gold -= 150; grantItem(); draw(); });
    on('shLeave', () => showMap());
  };
  draw();
}
function showRest() {
  const st = calcStats();
  setApp(`<div class="cre"><div class="eyebrow">A quiet spring</div><h1 class="h1">Rest</h1><p>HP ${Math.ceil(R.hp)}/${st.maxHp}</p><div class="cards">
    <button class="ucard" id="rsHeal"><b>Recover</b><span>Heal 35% of your max HP.</span></button>
    <button class="ucard" id="rsSharp" ${R.ups.length ? '' : 'disabled'}><b>Hone</b><span>Strengthen an Echo you already have.</span></button></div></div>`);
  on('rsHeal', () => { heal(st.maxHp * 0.35); showMap(); });
  on('rsSharp', () => { const own = R.ups.map(u => UPGRADES.find(x => x.id === u.id)).filter(u => u && !(u.max && R.ups.find(x => x.id === u.id).lvl >= u.max));
    if (!own.length) return toast('Nothing can be honed');
    setApp(`<div class="cre"><h1 class="h1">Hone an Echo</h1><div class="cards">${own.slice(0, 8).map((u, i) => `<button class="ucard" data-h="${i}" style="--rr:${RAR[u.r].col}"><b>${esc(u.n)}</b><span>${esc(u.d)}</span></button>`).join('')}</div></div>`);
    onAll('[data-h]', e => { applyUpgrade(own[+e.dataset.h]); showMap(); }); });
}
function showTraining() {
  setApp(`<div class="cre"><div class="eyebrow">Training grounds</div><h1 class="h1">Train</h1><p class="muted">Two levels in one track for the rest of this expedition.</p><div class="cards">${Object.entries(TRACKS).map(([k, T]) => `<button class="ucard" data-at="${k}" style="--rr:${T.col}"><b>${T.icon} ${T.n} +2</b><span>${T.d}</span></button>`).join('')}</div></div>`);
  onAll('[data-at]', e => { const k = e.dataset.at; TRACKS[k].a.forEach(a => (R.attr[a] = (R.attr[a] || 0) + 2)); if (k === 'vitality') R.hp += 16; showMap(); });
}
function showTreasure() {
  const it = grantItem(); const g = randi(40, 90); R.gold += g; R.shards += 6;
  setApp(`<div class="cre"><div class="eyebrow">Treasure</div><h1 class="h1">A spirit cache</h1>${it ? `<div class="card"><h3>${esc(it.n)}</h3><p>${esc(it.d)}</p><p class="muted">Permanent unlock. Equip it in the Gear tab.</p></div>` : ''}<p>+${g} gold · +6 shards</p>${btn('trGo', 'Continue', 'btn-pri wide')}</div>`);
  on('trGo', () => showMap());
}
function showEvent(ev, rare) {
  if (rare) unlockAch('rare');
  setApp(`<div class="cre event"><div class="eyebrow">${rare ? 'Rare encounter' : 'Event'}</div><h1 class="h1">${esc(ev.n)}</h1><p class="quote">${esc(ev.d)}</p><div class="cards">${ev.ch.map((c, i) => `<button class="ucard" data-ev="${i}"><b>${esc(c[0])}</b></button>`).join('')}</div></div>`);
  onAll('[data-ev]', e => eventOutcome(ev.ch[+e.dataset.ev][1], ev));
}
function eventOutcome(code, ev) {
  const st = calcStats(), done = msg => { if (msg) toast(msg); showMap(); };
  switch (code) {
    case 'heal40': heal(st.maxHp * 0.4); return done('Healed');
    case 'heal20': heal(st.maxHp * 0.2); return done('Healed');
    case 'heal25': heal(st.maxHp * 0.25); return done('Healed');
    case 'heal30': heal(st.maxHp * 0.3); return done('Healed');
    case 'maxhp15': R.mods.maxHp += 15; R.hp += 15; return done('+15 max HP');
    case 'rareForHp': R.hp = Math.max(1, R.hp - 15); return offerUpgrades(2, () => showMap(), 'The wanderer thanks you');
    case 'robGold': R.gold += 80; R.mods.frail += 0.1; return done('+80 gold. You feel watched.');
    case 'bloodEpic': R.mods.maxHpPct -= 0.2; R.hp = Math.min(R.hp, calcStats().maxHp); return offerUpgrades(4, () => showMap(), 'The altar accepts');
    case 'gamble': if (R.gold < 40) return done('You cannot afford the bet'); if (chance(0.5)) { R.gold += 40; return done('You win! +40 gold'); } R.gold -= 40; return done('You lose 40 gold');
    case 'trainAttr': { const k = pick(Object.keys(TRACKS)); TRACKS[k].a.forEach(a => (R.attr[a] = (R.attr[a] || 0) + 2)); return done(`${TRACKS[k].n} +2`); }
    case 'cacheFight': hideScreens(); return startBattle({ area: R.acts[R.act], room: 'combat', waves: [[{ t: 'brute', elite: true, mods: ['shielded'] }, { t: 'grunt' }, { t: 'shooter' }]], label: 'Cache guards', onEnd: res => { R.hp = res.hp; if (!res.won) return runOver(false); grantItem(); R.gold += 60; offerUpgrades(1, () => showMap(), 'Cache opened'); } });
    case 'dupe': { if (!R.ups.length) return done('The mirror shows nothing'); const u = UPGRADES.find(x => x.id === pick(R.ups).id); if (u && !(u.max && R.ups.find(x => x.id === u.id).lvl >= u.max)) applyUpgrade(u); return done(u ? u.n + ' strengthened' : ''); }
    case 'gold60': R.gold += 60; return done('+60 gold');
    case 'gold50': R.gold += 50; return done('+50 gold');
    case 'bond': P.blade.bond += 3; R.carryUlt = 100; save(); return done('Spirit Bond +3');
    case 'resmax': R.mods.maxHp += 0; R.attr.rei = (R.attr.rei || 0) + 2; return done('Spirit Power +2');
    case 'essence': P.mask.essence += 35; R.essence += 35; R.hp = Math.max(1, R.hp - 10); save(); return done('+35 essence');
    case 'moteStorm': R.moteStorm = true; return done('Motes flow to you');
    case 'keepsake': R.keepsake = true; R.mods.resGain += 0.3; return done('Your relic hums louder');
    case 'swiftLesson': P.trained.spd++; R.mods.dodgeCharges += 1; save(); return done('Speed +1 permanently');
    case 'freeItem': grantItem(); return done();
    case 'rareBoss': return bossIntro(ev.boss, () => { hideScreens(); startBattle({ area: BOSSES[ev.boss].area, room: 'boss', boss: ev.boss, label: BOSSES[ev.boss].t, onEnd: res => { R.hp = res.hp; if (!res.won) return runOver(false);
      P.defeated[ev.boss] = true; if (ev.boss === 'duelist') { unlockAch('duel'); if (!P.items.includes('duelbell')) P.items.push('duelbell'); } if (ev.boss === 'sovereign') { unlockAch('secret'); if (!P.items.includes('crownbit')) P.items.push('crownbit'); } R.shards += 60; save(); offerUpgrades(4, () => showMap(), 'Legendary victory'); } }); });
    default: return done();
  }
}
// ----- boss intro, end screens, pause -----
function bossIntro(id, go) {
  const B = BOSSES[id];
  setApp(`<div class="bossi" style="--bc:${B.col2}"><canvas id="bossPort" width="720" height="560"></canvas><div class="bossi-t"><div class="eyebrow">${esc(B.t)}</div><h1 class="h1 big">${esc(B.n)}</h1><p class="quote">"${esc(B.q)}"</p>${B.sig ? `<p class="sig">${esc(B.sig)}</p>` : ''}<p class="fine">Three phases. Red areas show where attacks will land.</p>${btn('biGo', 'Fight', 'btn-hot wide')}</div></div>`);
  drawBossPortrait($('#bossPort'), id); SFX.roar();
  on('biGo', go);
}
function showRunEnd(s) {
  SFX[s.won || s.endless ? 'win' : 'hurt']();
  const title = s.endless ? 'The Rift closes' : s.won ? 'Destiny claimed' : 'You fell';
  setApp(`<div class="cre end"><div class="eyebrow">${s.endless ? 'Endless' : s.won ? 'Expedition complete' : `Act ${s.act} · ${esc(s.area)}`}</div><h1 class="h1 big">${title}</h1>
    <div class="statgrid">${s.endless ? `<div><span>Best wave</span><b>${s.best}</b></div><div><span>Bosses</span><b>${s.bosses}</b></div>` : `<div><span>Rooms cleared</span><b>${s.rooms}</b></div><div><span>Time</span><b>${Math.floor(s.time / 60)}m</b></div>`}<div><span>Enemies</span><b>${s.kills}</b></div><div><span>Shards earned</span><b>${s.shards}</b></div><div><span>Coins earned</span><b>${s.coins || 0}</b></div>${s.essence ? `<div><span>Essence kept</span><b>${s.essence}</b></div>` : ''}</div>
    <p class="muted">${s.won ? 'Your build is recorded. Harder danger ranks are now open.' : 'Echoes and gold are lost. Shards, gear, essence and unlocks are kept.'}</p>
    <h3 class="h3">Build</h3><p>${s.ups.length ? s.ups.map(u => `<span class="tag" style="border-color:${RAR[u.r].col}">${esc(u.n)}${u.lvl > 1 ? ' ×' + u.lvl : ''}</span>`).join(' ') : '<span class="muted">No Echoes</span>'}</p>
    ${btn('reHub', 'Return to the Threshold', 'btn-pri wide')}</div>`);
  on('reHub', () => showHub('home'));
}
function openPause() {
  if (!E) return; E.paused = true;
  const practice = E.cfg.room === 'practice', trial = E.cfg.room === 'trial' || E.cfg.room === 'intro';
  setScr(`<div class="eyebrow">Paused</div><h1 class="h1">${esc(E.cfg.label || '')}</h1>${R && R.ups ? `<div class="list">${R.ups.map(u => `<div><span style="color:${RAR[u.r].col}">${esc(u.n)}${u.lvl > 1 ? ' ×' + u.lvl : ''}</span><b>${RAR[u.r].n}</b></div>`).join('') || '<div><span class="muted">No Echoes yet</span></div>'}</div>` : ''}
    ${btn('psRes', 'Resume', 'btn-pri wide')}${btn('psSnd', `Sound: ${SV.settings.sound ? 'on' : 'off'}`, 'btn-ghost wide')}${btn('psQuit', practice ? 'Leave practice' : trial ? 'Give up' : 'Abandon', 'btn-ghost wide')}`);
  on('psRes', () => { $('#scr').hidden = true; E.paused = false; E.last = performance.now(); });
  on('psSnd', () => { SV.settings.sound = !SV.settings.sound; save(); openPause(); });
  let armed = practice; on('psQuit', () => { if (!armed) { armed = true; $('#psQuit').textContent = 'Tap again to confirm'; return; } $('#scr').hidden = true; E.paused = false; if (practice) { endBattleUI(); E = null; showHub('home'); } else { E.p.hp = 0; endBattle(false); } });
}

// ----- Emporium -----
let SHOP_TAB = 'armor';
function hubShop(b) {
  const tabs = [['armor', 'Armour'], ['charm', 'Charms'], ['hat', 'Headwear'], ['cape', 'Capes'], ['trail', 'Trails'], ['aura', 'Auras']];
  const isCos = !['armor', 'charm'].includes(SHOP_TAB);
  const list = isCos ? COSMETICS.filter(c => c.slot === SHOP_TAB) : ITEMS.filter(i => i.slot === SHOP_TAB && !i.secret && (!i.race || i.race === P.race));
  b.innerHTML = `<p class="quote" style="--rc:#ffc24a">Merchant Bao: "Coins in, power out. Or at least a very nice hat."</p>
    <div class="chips sh-tabs">${tabs.map(([k, l]) => `<button class="chip ${SHOP_TAB === k ? 'on' : ''}" data-st="${k}">${l}</button>`).join('')}</div>
    ${isCos ? `<div class="cos-pv">${previewCanvas('pvShop', 120, 130)}</div>` : ''}
    <div class="wares">${list.map(it => { const r = isCos ? it.r : itemRar(it), price = isCos ? it.price : itemPrice(it), own = isCos ? P.cos.owned.includes(it.id) : P.items.includes(it.id), eq = isCos ? P.cos[it.slot] === it.id : P.equip[it.slot] === it.id;
      return `<div class="ware" style="--rr:${RAR[r].col}"><div class="w-b"><small>${RAR[r].n}</small><b>${esc(it.n)}</b><span>${esc(isCos ? 'Cosmetic' : it.d)}</span></div>
      ${own ? `<button class="btn btn-sm ${eq ? '' : 'btn-pri'}" data-eqs="${it.id}">${eq ? 'Equipped' : 'Equip'}</button>` : `<button class="btn btn-sm" data-buy="${it.id}" ${P.coins < price ? 'disabled' : ''}>${price} c</button>`}
      ${isCos && !own ? `<button class="btn btn-sm btn-ghost" data-try="${it.id}">Try</button>` : ''}</div>`; }).join('')}</div>`;
  const pv = $('#pvShop'); if (pv) pv._ch = Object.assign({}, P, { cos: Object.assign({}, P.cos) });
  onAll('[data-st]', e => { SHOP_TAB = e.dataset.st; openStation('shop'); });
  onAll('[data-try]', e => { const c = cosById(e.dataset.try); if (pv) pv._ch.cos[c.slot] = c.id; });
  onAll('[data-buy]', e => { const id = e.dataset.buy, cos = cosById(id), it = cos || ITEMS.find(i => i.id === id), price = cos ? cos.price : itemPrice(it); if (P.coins < price) return; P.coins -= price;
    if (cos) { P.cos.owned.push(id); P.cos[cos.slot] = id; } else { P.items.push(id); P.equip[it.slot] = id; } SFX.win(); toast(`Bought ${it.n}`); save(); openStation('shop'); });
  onAll('[data-eqs]', e => { const id = e.dataset.eqs, cos = cosById(id); if (cos) P.cos[cos.slot] = P.cos[cos.slot] === id ? null : id; else { const it = ITEMS.find(i => i.id === id); P.equip[it.slot] = P.equip[it.slot] === id ? null : id; } save(); openStation('shop'); });
}
// ----- Spirit Chests -----
function hubChest(b) {
  b.innerHTML = `<p class="muted">Every chest holds one prize: armour, charms, gear for your race, cosmetics, coins or shards. Duplicates turn into shards. Bosses drop free chests.</p>
    ${P.chests ? `<div class="card free-chest"><b>${P.chests} free Spirit Chest${P.chests > 1 ? 's' : ''}</b>${btn('chFree', 'Open one', 'btn-pri')}</div>` : ''}
    <div class="chests">${Object.entries(CHESTS).map(([k, C]) => `<div class="chestc" style="--cc:${C.col}">${chestSVG(C.col, 64)}<b>${C.n}</b><small>${C.d}</small><div class="odds-row">${['c', 'r', 'e', 'l'].map(r => `<span style="color:${RAR[r].col}">${C.w[r]}%</span>`).join('')}</div><button class="btn btn-sm" data-chest="${k}" ${P.coins < C.price ? 'disabled' : ''}>${C.price} coins</button></div>`).join('')}</div>
    <p class="fine">Odds shown are common / rare / epic / legendary. Chests cost in-game coins only.</p>`;
  on('chFree', () => { P.chests--; openChest('basic'); });
  onAll('[data-chest]', e => { const k = e.dataset.chest; if (P.coins < CHESTS[k].price) return; P.coins -= CHESTS[k].price; openChest(k); });
}
function chestSVG(col, w) { return `<svg viewBox="0 0 64 56" width="${w}" height="${w * 0.875}" aria-hidden="true"><rect x="8" y="24" width="48" height="28" rx="3" fill="#3a2418"/><path d="M6 26 Q32 2 58 26 Z" fill="#5a3a22"/><rect x="6" y="24" width="52" height="4" fill="${col}"/><rect x="29" y="22" width="6" height="12" rx="1" fill="${col}"/><rect x="8" y="40" width="48" height="2" fill="rgba(0,0,0,.35)"/></svg>`; }
function openChest(type) {
  save(); SFX.init();
  const res = rollChest(type), C = CHESTS[type], rc = RAR[res.r].col; save();
  setScr(`<div class="chest-open" style="--cc:${C.col};--rc:${rc}"><div class="eyebrow">${esc(C.n)}</div><div class="chest-stage"><div class="chest-shake">${chestSVG(C.col, 150)}</div><div class="chest-burst"></div>
    <div class="loot-card r-${res.r}"><small>${RAR[res.r].n}</small>${res.kind === 'cos' ? previewCanvas('pvLoot', 120, 130) : `<div class="loot-ic">${res.kind === 'coins' ? '🪙' : res.kind === 'shards' ? '💠' : res.slot === 'armor' ? '🛡' : '✦'}</div>`}
    <b>${esc(res.n)}${res.amt ? ' · ' + res.amt : ''}</b><span>${res.kind === 'item' ? esc(ITEMS.find(i => i.id === res.id).d) : res.kind === 'cos' ? 'Cosmetic · ' + res.slot : res.kind === 'coins' ? 'Coins added' : 'Shards added'}</span>${res.dupe ? `<em>Duplicate · +${res.dupe} shards</em>` : ''}</div></div>
    <div class="row2">${btn('lcAgain', 'Open another', '')}${btn('lcDone', 'Done', 'btn-pri')}</div></div>`);
  if (res.kind === 'cos') { const pv = $('#pvLoot'); pv._ch = Object.assign({}, P, { cos: Object.assign({}, P.cos, { [res.slot]: res.id }) }); }
  [0, 250, 500, 750].forEach(t => setTimeout(() => SFX.click(), t));
  setTimeout(() => { res.r === 'l' || res.r === 'e' ? SFX.ult() : SFX.win(); }, 1100);
  on('lcDone', () => openStation('chest'));
  on('lcAgain', () => { if (P.chests > 0) { P.chests--; openChest('basic'); } else if (P.coins >= C.price) { P.coins -= C.price; openChest(type); } else toast('Not enough coins'); });
}
// ----- Mirror Pool: wardrobe -----
function hubWardrobe(b) {
  const slots = [['hat', 'Headwear'], ['cape', 'Cape'], ['trail', 'Trail'], ['aura', 'Aura']];
  b.innerHTML = `<div class="cos-pv">${previewCanvas('pvWard', 150, 170)}</div>${btn('wdLook', 'Change face, hair and clothes', 'btn-ghost wide')}
    ${slots.map(([k, l]) => { const own = COSMETICS.filter(c => c.slot === k && P.cos.owned.includes(c.id)); return `<h3 class="h3">${l}</h3><div class="chips"><button class="chip ${!P.cos[k] ? 'on' : ''}" data-wd="${k}:">None</button>${own.map(c => `<button class="chip ${P.cos[k] === c.id ? 'on' : ''}" data-wd="${k}:${c.id}" style="border-color:${RAR[c.r].col}">${esc(c.n)}</button>`).join('')}${own.length ? '' : '<span class="fine">Buy at the Emporium or win from chests.</span>'}</div>`; }).join('')}`;
  on('wdLook', () => { $('#scr').hidden = true; creationLook(true); });
  onAll('[data-wd]', e => { const [k, id] = e.dataset.wd.split(':'); P.cos[k] = id || null; save(); openStation('look'); });
}
