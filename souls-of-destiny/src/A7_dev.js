// ================= DEVELOPER MODE & MOD CONSOLE =================
// Turn on: tap the logo on the title screen 5 times, or Settings > Developer mode with the code SOULDEV.
// A DEV button then floats in the corner (hub and battle). The console has one-tap tools for every system plus a
// command line (type "help").
const DEV = { god: false, oneshot: false, infinite: false, hitbox: false, fps: false, speed: 1, open: false };
const devOn = () => !!(SV && SV.dev);
function devToast(m) { toast('DEV · ' + m); }
// ----- hooks -----
{ const hp = hurtPlayer; hurtPlayer = function (d, src, srcPos, o) { if (DEV.god && devOn()) return; return hp(d, src, srcPos, o); }; }
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) { if (DEV.oneshot && devOn() && e && !o.dot) base *= 5000; return he(e, base, kind, o); }; }
{ const st = step; step = function (dt) { if (!devOn()) return st(dt); st(dt * DEV.speed); if (DEV.infinite && E && E.p && E.cfg.room !== 'hub') { const p = E.p; p.res = p.resMax; p.spCd = 0; p.dodgeCh = p.dodgeMax; if (!p.form) p.ult = 100; if (P.hyb && P.hyb.unlocked && !(p.hybT > 0)) p.hyb = 100; } }; }
{ const de = drawEnemy; drawEnemy = function (x, e, t) { de(x, e, t); if (DEV.hitbox && devOn()) { x.strokeStyle = e.boss ? '#ff0' : '#0f0'; x.lineWidth = 1; x.beginPath(); x.arc(e.x, e.y, e.r, 0, 7); x.stroke(); } }; }
{ const dp = drawPlayer; drawPlayer = function (x) { dp(x); if (DEV.hitbox && devOn() && E && E.p) { x.strokeStyle = '#0ff'; x.lineWidth = 1; x.beginPath(); x.arc(E.p.x, E.p.y, E.p.r, 0, 7); x.stroke(); for (const z of E.zones) if (z.kind === 'circle') { x.strokeStyle = z.from === 'e' ? '#f00' : '#0f0'; x.beginPath(); x.arc(z.x, z.y, z.r, 0, 7); x.stroke(); } } }; }
{ const dh = drawHUD; drawHUD = function (x) { dh(x); if (!devOn() || !DEV.fps || !E) return; DEV.ft = DEV.ft || []; const n = performance.now(); DEV.ft.push(n); while (DEV.ft.length && n - DEV.ft[0] > 1000) DEV.ft.shift();
  x.textAlign = 'left'; x.font = '700 11px monospace'; x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(8, innerHeight * 0.45, 150, 62); x.fillStyle = '#0f0'; x.fillText(`FPS ${DEV.ft.length}`, 14, innerHeight * 0.45 + 14); x.fillText(`enemies ${E.enemies.filter(e => e.hp > 0).length}  fx ${E.fx.length}`, 14, innerHeight * 0.45 + 28); x.fillText(`projs ${E.projs.length}  zones ${E.zones.length}`, 14, innerHeight * 0.45 + 42); x.fillText(`allies ${(E.allies || []).length}  speed x${DEV.speed}`, 14, innerHeight * 0.45 + 56); }; }
// ----- turning it on -----
function enableDev() { SV.dev = true; save(); devButton(); devToast('Developer mode on'); }
function devButton() { if (!devOn() || document.getElementById('devBtn')) return; const b = document.createElement('button'); b.id = 'devBtn'; b.textContent = 'DEV'; b.onclick = e => { e.stopPropagation(); openDev(); }; document.body.appendChild(b); }
{ const st = showTitle; showTitle = function () { st(); devButton(); const logo = document.querySelector('#app .logo'); if (!logo) return; let n = 0, t0 = 0; logo.style.cursor = 'pointer'; logo.onclick = () => { const now = Date.now(); if (now - t0 > 1500) n = 0; t0 = now; n++; if (n >= 5 && !devOn()) { enableDev(); } }; }; }
{ const hs = hubSettings; hubSettings = function (b) { hs(b); const d = document.createElement('div'); d.innerHTML = `<h3 class="h3">Developer mode</h3>${devOn() ? `<p class="muted">On. Use the DEV button in the corner.</p>${btn('devOff', 'Turn developer mode off', 'btn-ghost wide')}` : `<div class="row2"><input id="devCode" class="bk" style="min-height:44px" placeholder="Code" autocomplete="off"><button class="btn" id="devGo">Unlock</button></div>`}`; b.appendChild(d);
  on('devGo', () => { if (($('#devCode').value || '').trim().toUpperCase() === 'SOULDEV') { enableDev(); openStation('settings'); } else toast('Wrong code'); });
  on('devOff', () => { SV.dev = false; Object.assign(DEV, { god: false, oneshot: false, infinite: false, hitbox: false, fps: false, speed: 1 }); save(); const x = document.getElementById('devBtn'); if (x) x.remove(); closeDev(); openStation('settings'); }); }; }
// ----- the console -----
function devRun(area, cfg) { closeDev(); $('#scr').hidden = true; if (E && E.cfg.room === 'hub') leaveHubWorld(); else if (E) { E.done = true; endBattleUI(); E = null; } hideScreens(); startBattle(Object.assign({ area, label: 'DEV', onEnd: () => { setTimeout(() => showHub(), 300); } }, cfg)); }
function devMockRun(act) { R = { act: act || 0, rank: 0, acts: ['lantern', 'citadel', 'spire', 'ember', 'throne'], mods: runMods(), ups: [], attr: {}, gold: 500, kills: 0, hp: calcStats().maxHp, rooms: 0, shards: 0, start: Date.now(), cons: [], essence: 0, map: null, dev: true }; }
function giveEcho(id) { if (!R) devMockRun(0); const u = UPGRADES.find(x => x.id === id); if (!u) return devToast('No Echo ' + id); applyUpgrade(u); if (E && E.p) { const st = calcStats(); E.st = st; E.m = st.m; } devToast('Echo: ' + u.n); }
const DEVCMDS = {
  help: () => Object.keys(DEVCMDS).join(', '),
  coins: n => { P.coins += +n || 100000; save(); return 'coins ' + P.coins; },
  shards: n => { P.shards += +n || 100000; save(); return 'shards ' + P.shards; },
  hybshards: n => { hyb().shards += +n || 5000; save(); return 'hybrid shards ' + P.hyb.shards; },
  level: n => { P.lvl = Math.max(1, Math.min(LV_MAX, +n || 40)); P.xp = 0; save(); return 'Soul Level ' + P.lvl; },
  xp: n => { gainXp(+n || 1000); return 'xp added'; },
  god: () => (DEV.god = !DEV.god) ? 'god mode ON' : 'god mode off',
  oneshot: () => (DEV.oneshot = !DEV.oneshot) ? 'one-shot ON' : 'one-shot off',
  infinite: () => (DEV.infinite = !DEV.infinite) ? 'infinite resources ON' : 'infinite off',
  hitbox: () => (DEV.hitbox = !DEV.hitbox) ? 'hitboxes ON' : 'hitboxes off',
  fps: () => (DEV.fps = !DEV.fps) ? 'fps ON' : 'fps off',
  speed: n => { DEV.speed = Math.max(0.1, Math.min(4, +n || 1)); return 'game speed x' + DEV.speed; },
  echo: id => { giveEcho(id); return ''; },
  allechoes: () => { if (!R) devMockRun(0); for (const u of upgradePool()) applyUpgrade(u); return 'all Echoes applied (' + R.ups.length + ')'; },
  item: id => { if (!ITEMS.find(i => i.id === id)) return 'no item ' + id; if (!P.items.includes(id)) P.items.push(id); save(); return 'got ' + id; },
  allitems: () => { P.items = ITEMS.filter(i => !i.race || i.race === P.race).map(i => i.id); save(); return P.items.length + ' items'; },
  forge: n => { P.itemLv = P.itemLv || {}; for (const id of P.items) P.itemLv[id] = Math.min(7, +n || 5); save(); return 'all gear forged +' + (+n || 5); },
  cosmetics: () => { P.cos.owned = COSMETICS.map(c => c.id); save(); return 'all cosmetics'; },
  chests: n => { P.chests = (P.chests || 0) + (+n || 10); save(); return 'chests ' + P.chests; },
  styles: () => { P.lvl = Math.max(P.lvl || 1, 22); save(); return 'all styles unlocked (Soul Level ' + P.lvl + ')'; },
  style: id => { if (!S_[id] || S_[id].race !== P.race) return 'styles: ' + stylesFor(P.race).map(s => s.id).join(' '); selectStyle(id); return 'style ' + S_[id].n; },
  awaken: () => { for (let i = 0; i < 10; i++) { const s = awakeningPath().find(x => !x.done); if (!s) break; if (P.race === 'blade') { P.blade.stage = Math.min(2, P.blade.stage + 1); P.blade.bond = 9; } if (P.race === 'mask') { if (s.id === 'eclipse') P.mask.eclipse = true; else { P.mask.path = P.mask.path || 'brute'; P.mask.essence = 9999; P.mask.stage = nextMaskStage(); } } if (P.race === 'light') { if (!P.light.mark) P.light.mark = 'prob'; else P.light.stage = 2; } if (P.race === 'relic') P.relic.stage = Math.min(3, P.relic.stage + 1); } save(); return 'fully awakened'; },
  hybrid: () => { const h = hyb(); h.unlocked = true; h.rank = 5; save(); return HYBRIDS[P.race].n + ' unlocked, mastery 5'; },
  acts: () => { P.actsCleared = [true, true, true, true, true]; save(); return 'all acts cleared (all regions open)'; },
  bosses: () => { for (const id in BOSSES) P.defeated[id] = true; save(); return 'all bosses marked defeated'; },
  faction: f => { if (!FACTIONS[f]) return 'factions: ' + Object.keys(FACTIONS).join(' '); P.faction = f; P.metEnvoys = true; save(); return 'joined ' + FACTIONS[f].n; },
  rep: n => { if (P.faction) rep()[P.faction] = +n || 50; save(); return 'reputation ' + (P.faction ? rep()[P.faction] : 'n/a'); },
  lore: () => { P.frags = FRAGMENTS.length; P.seen = Object.fromEntries(Object.keys(REGION_LORE).map(k => [k, 1])); save(); return 'all lore unlocked'; },
  heal: () => { if (E && E.p) E.p.hp = E.p.maxHp; if (R) R.hp = calcStats().maxHp; return 'healed'; },
  ult: () => { if (E && E.p) E.p.ult = 100; return 'ultimate full'; },
  killall: () => { if (!E) return 'not in battle'; for (const e of E.enemies.slice()) if (e.hp > 0 && e.t !== 'decoy') { e.inv = 0; hitEnemy(e, 1e9, 'spirit', { raw: true }); } return 'all enemies killed'; },
  spawn: (t, n) => { if (!E || E.cfg.room === 'hub') return 'start a battle first'; if (!ENEMY_T[t]) return 'types: ' + Object.keys(ENEMY_T).join(' '); for (let i = 0; i < (+n || 1); i++) { const e = spawnEnemy(t); e.spawnT = 0.3; } return 'spawned ' + (n || 1) + ' ' + t; },
  elite: t => { if (!E || E.cfg.room === 'hub') return 'start a battle first'; spawnEnemy(ENEMY_T[t] ? t : 'brute', { elite: true, mods: shuffle(Object.keys(ELITE_MODS)).slice(0, 2) }); return 'elite spawned'; },
  boss: id => { if (!BOSSES[id]) return 'bosses: ' + Object.keys(BOSSES).join(' '); devMockRun(typeof bossAct === 'function' ? Math.min(4, bossAct(id) || 1) : 1); devRun(BOSSES[id].area, { room: 'boss', boss: id }); return 'fighting ' + BOSSES[id].n; },
  room: (area, act) => { if (!AREAS[area]) return 'areas: ' + Object.keys(AREAS).filter(k => !k.startsWith('hub_')).join(' '); devMockRun(+act || 0); devRun(area, { room: 'combat', waves: makeWaves(+act || 0, false) }); return 'room in ' + AREAS[area].n; },
  elitearea: (area, act) => { if (!AREAS[area]) return 'unknown area'; devMockRun(+act || 1); devRun(area, { room: 'elite', waves: makeWaves(+act || 1, true) }); return 'elite room'; },
  practice: () => { closeDev(); startPractice(); return ''; },
  run: () => { closeDev(); $('#scr').hidden = true; leaveHubWorld(); startRun(P.rank || 0); return 'expedition started'; },
  foray: k => { if (!REGIONS.find(g => g.a === k)) return 'regions: ' + REGIONS.map(g => g.a).join(' '); closeDev(); $('#scr').hidden = true; leaveHubWorld(); startForay(k); return ''; },
  hunt: () => { closeDev(); $('#scr').hidden = true; leaveHubWorld(); startHunt(shuffle(Object.keys(BOSSES).filter(id => !BOSSES[id].trial && !BOSSES[id].rival && !/^h_/.test(id))).slice(0, 3)); return ''; },
  contract: () => { if (!P.faction) return 'join a faction first (faction oath)'; closeDev(); $('#scr').hidden = true; leaveHubWorld(); startContract(); return ''; },
  skipact: () => { if (!R || !R.map) return 'not in an expedition'; afterBoss({ won: true, hp: R.hp || 100, bossTime: 30 }, actBoss(R.acts[R.act])); closeDev(); return 'act skipped'; },
  cons: k => { if (!R) devMockRun(0); if (!CONS[k]) return 'consumables: ' + Object.keys(CONS).join(' '); R.cons = R.cons || []; R.cons.push(k); if (typeof updConsBtn === 'function') updConsBtn(); return 'got ' + CONS[k].n; },
  scene: k => { closeDev(); if (k === 'opening') { P.sawPrologue = false; introScene(); } else if (k === 'envoys') envoyScene(); else if (k === 'throne') bossIntro('aurelion', () => showHub()); else if (k === 'ending') { if (!P.faction) P.faction = 'oath'; devMockRun(4); R.map = { rows: [] }; runOver(true); } else return 'scenes: opening envoys throne ending'; return ''; },
  reset: () => { const n = P.name, r = P.race; return 'use the Soul Registry to delete characters (' + n + ', ' + r + ')'; },
  hub: () => { closeDev(); showHub(); return ''; },
};
function devExec(line) { const [c, ...a] = String(line || '').trim().split(/\s+/); if (!c) return ''; const f = DEVCMDS[c.toLowerCase()]; if (!f) return 'unknown command "' + c + '" (type help)'; try { return f(...a) || ''; } catch (e) { return 'error: ' + e.message; } }
function closeDev() { const p = document.getElementById('devPanel'); if (p) p.remove(); DEV.open = false; if (E && E.cfg.room !== 'hub' && E.devPaused) { E.paused = false; E.devPaused = false; E.last = performance.now(); } }
function openDev(tab) {
  closeDev(); DEV.open = true; DEV.tab = tab || DEV.tab || 'cheats'; if (E && !E.paused) { E.paused = true; E.devPaused = true; }
  const T = DEV.tab, tog = (k, n) => `<button class="chip ${DEV[k] ? 'on' : ''}" data-dt="${k}">${n}</button>`;
  const tabs = [['cheats', 'Cheats'], ['progress', 'Progress'], ['battle', 'Battle'], ['echoes', 'Echoes'], ['content', 'Content'], ['console', 'Console']];
  let body = '';
  if (T === 'cheats') body = `<div class="chips">${tog('god', 'God mode')}${tog('oneshot', 'One-shot')}${tog('infinite', 'Infinite resources')}${tog('hitbox', 'Hitboxes')}${tog('fps', 'FPS / stats')}</div>
    <h4>Game speed</h4><div class="chips">${[0.25, 0.5, 1, 2, 3].map(s => `<button class="chip ${DEV.speed === s ? 'on' : ''}" data-ds="${s}">x${s}</button>`).join('')}</div>
    <h4>Currency</h4><div class="chips">${['coins 100000', 'shards 100000', 'hybshards 5000', 'chests 10'].map(c => `<button class="chip" data-dc="${c}">+${c}</button>`).join('')}</div>
    <h4>In battle</h4><div class="chips">${['heal', 'ult', 'killall', 'skipact'].map(c => `<button class="chip" data-dc="${c}">${c}</button>`).join('')}</div>`;
  if (T === 'progress') body = `<p class="muted">${esc(P.name)} · ${esc(RACES[P.race].n)} · Soul Level ${P.lvl || 1}</p>
    <h4>Soul Level</h4><div class="chips">${[1, 5, 10, 15, 20, 30, 40].map(l => `<button class="chip ${P.lvl === l ? 'on' : ''}" data-dc="level ${l}">${l}</button>`).join('')}</div>
    <h4>Unlock</h4><div class="chips">${[['styles', 'All styles'], ['awaken', 'Full awakening'], ['hybrid', 'Hybrid + mastery'], ['acts', 'All acts/regions'], ['bosses', 'All bosses beaten'], ['allitems', 'All gear'], ['forge 5', 'Forge all +5'], ['cosmetics', 'All cosmetics'], ['lore', 'All lore']].map(([c, n]) => `<button class="chip" data-dc="${c}">${n}</button>`).join('')}</div>
    <h4>Faction</h4><div class="chips">${Object.keys(FACTIONS).map(f => `<button class="chip ${P.faction === f ? 'on' : ''}" data-dc="faction ${f}">${esc(FACTIONS[f].n)}</button>`).join('')}<button class="chip" data-dc="rep 50">Rep 50</button></div>
    <h4>Style</h4><div class="chips">${stylesFor(P.race).map(s => `<button class="chip ${curStyle() === s ? 'on' : ''}" data-dc="style ${s.id}">${esc(s.n)}</button>`).join('')}</div>`;
  if (T === 'battle') body = `<h4>Fight a boss</h4><select id="dvBoss" class="bk">${Object.keys(BOSSES).map(id => `<option value="${id}">${esc(BOSSES[id].n)}${BOSSES[id].trial ? ' (trial)' : BOSSES[id].rival ? ' (rival)' : ''}</option>`).join('')}</select><button class="btn btn-sm btn-pri" id="dvBossGo">Fight</button>
    <h4>Room</h4><select id="dvArea" class="bk">${Object.keys(AREAS).filter(k => !k.startsWith('hub_')).map(k => `<option value="${k}">${esc(AREAS[k].n)}</option>`).join('')}</select><select id="dvAct" class="bk">${[0, 1, 2, 3, 4].map(a => `<option value="${a}">Act ${a + 1}</option>`).join('')}</select><div class="chips"><button class="chip" id="dvRoom">Combat room</button><button class="chip" id="dvElite">Elite room</button></div>
    <h4>Spawn (in battle)</h4><div class="chips">${Object.keys(ENEMY_T).filter(t => t !== 'dummy').map(t => `<button class="chip" data-dc="spawn ${t} 3">${t} ×3</button>`).join('')}<button class="chip" data-dc="elite brute">Elite</button></div>
    <h4>Consumables</h4><div class="chips">${Object.keys(CONS).map(k => `<button class="chip" data-dc="cons ${k}">${CONS[k].ic} ${esc(CONS[k].n)}</button>`).join('')}</div>`;
  if (T === 'echoes') body = `<input id="dvEq" class="bk" placeholder="Search Echoes (name, trigger, race)" autocomplete="off"><div class="chips"><button class="chip" data-dc="allechoes">Apply every Echo</button></div><div id="dvEl" class="dvlist"></div><p class="fine">Echoes apply to the current expedition (a test run is created if needed).</p>`;
  if (T === 'content') body = `<h4>Expeditions</h4><div class="chips">${[['run', 'Main expedition'], ['hunt', 'Boss hunt'], ['contract', 'Faction contract'], ['practice', 'Practice']].map(([c, n]) => `<button class="chip" data-dc="${c}">${n}</button>`).join('')}</div>
    <h4>Foray into</h4><select id="dvReg" class="bk">${REGIONS.map(g => `<option value="${g.a}">${esc(AREAS[g.a].n)} (act ${g.act + 1})</option>`).join('')}</select><button class="btn btn-sm" id="dvForay">Foray</button>
    <h4>Cutscenes</h4><div class="chips">${['opening', 'envoys', 'throne', 'ending'].map(k => `<button class="chip" data-dc="scene ${k}">${k}</button>`).join('')}</div>
    <h4>Screens</h4><div class="chips">${['gate', 'skills', 'power', 'gear', 'forge', 'hall', 'codex', 'shop', 'chest', 'records'].map(s => `<button class="chip" data-dst="${s}">${s}</button>`).join('')}<button class="chip" id="dvMap">World map</button></div>`;
  if (T === 'console') body = `<div id="dvOut" class="dvout">${esc((DEV.log || []).join('\n')) || 'Type help for commands.'}</div><div class="row2"><input id="dvIn" class="bk" placeholder="command" autocomplete="off" autocapitalize="off"><button class="btn btn-sm btn-pri" id="dvRun">Run</button></div>`;
  const el = document.createElement('div'); el.id = 'devPanel'; el.className = 'devpanel';
  el.innerHTML = `<div class="dv-h"><b>DEV CONSOLE</b><button class="btn btn-sm btn-ghost" id="dvClose">Close</button></div><div class="chips dv-tabs">${tabs.map(([k, n]) => `<button class="chip ${T === k ? 'on' : ''}" data-dtab="${k}">${n}</button>`).join('')}</div><div class="dv-b">${body}</div>`;
  document.body.appendChild(el);
  const say = r => { if (r) { (DEV.log = DEV.log || []).push('> ' + r); devToast(r); } };
  el.querySelector('#dvClose').onclick = () => closeDev();
  el.querySelectorAll('[data-dtab]').forEach(b => b.onclick = () => openDev(b.dataset.dtab));
  el.querySelectorAll('[data-dt]').forEach(b => b.onclick = () => { say(devExec(b.dataset.dt)); openDev(T); });
  el.querySelectorAll('[data-ds]').forEach(b => b.onclick = () => { say(devExec('speed ' + b.dataset.ds)); openDev(T); });
  el.querySelectorAll('[data-dc]').forEach(b => b.onclick = () => { const r = devExec(b.dataset.dc); say(r); if (document.getElementById('devPanel')) openDev(T); });
  el.querySelectorAll('[data-dst]').forEach(b => b.onclick = () => { closeDev(); if (!E || E.cfg.room !== 'hub') showHub(); setTimeout(() => openStation(b.dataset.dst), 350); });
  const g = id => el.querySelector('#' + id);
  if (g('dvBossGo')) g('dvBossGo').onclick = () => say(devExec('boss ' + g('dvBoss').value));
  if (g('dvRoom')) g('dvRoom').onclick = () => say(devExec('room ' + g('dvArea').value + ' ' + g('dvAct').value));
  if (g('dvElite')) g('dvElite').onclick = () => say(devExec('elitearea ' + g('dvArea').value + ' ' + g('dvAct').value));
  if (g('dvForay')) g('dvForay').onclick = () => say(devExec('foray ' + g('dvReg').value));
  if (g('dvMap')) g('dvMap').onclick = () => { closeDev(); if (!E || E.cfg.room !== 'hub') showHub(); setTimeout(() => openWorldMap(), 350); };
  if (g('dvEq')) { const draw = () => { const q = g('dvEq').value.toLowerCase(); const L = UPGRADES.filter(u => (!u.race || u.race === P.race) && (!q || (u.n + ' ' + u.d + ' ' + (u.t || '') + ' ' + (u.race || '')).toLowerCase().includes(q))).slice(0, 60);
    g('dvEl').innerHTML = L.map(u => `<button class="dvrow" data-de="${u.id}"><b style="color:${RAR[u.r].col}">${esc(u.n)}</b><span>${esc(u.d)}</span></button>`).join('') || '<p class="muted">No match</p>'; g('dvEl').querySelectorAll('[data-de]').forEach(b => b.onclick = () => { giveEcho(b.dataset.de); b.classList.add('got'); }); }; g('dvEq').oninput = draw; draw(); }
  if (g('dvIn')) { const run = () => { const v = g('dvIn').value; const r = devExec(v); (DEV.log = DEV.log || []).push('$ ' + v, r); g('dvIn').value = ''; if (document.getElementById('dvOut')) { g('dvOut').textContent = DEV.log.slice(-40).join('\n'); g('dvOut').scrollTop = 1e9; } }; g('dvRun').onclick = run; g('dvIn').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') run(); }; g('dvIn').focus(); }
  el.addEventListener('keydown', e => e.stopPropagation());
}
// show the DEV button on load when developer mode is already on
setTimeout(devButton, 500);
