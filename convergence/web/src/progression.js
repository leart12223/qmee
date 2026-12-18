// Progression: XP → skill points (game.js grantXP), a hand-built skill tree per race (moves, kidō /
// techniques, release stages gated by story), and faction rank-ups driven by story merit.
// Profile fields: tree: [nodeIds], moves: [moveFlags], releaseMax: 0|1|2, merit (in saga), rank.
import * as HUD from './hud.js';
import { G, emit, on } from './game.js';
import { byId, isActive, writeSave, RACE_INFO } from './data.js';
import { sfxPlay } from './audio.js';

// ---------------------------------------------------------------- skill trees
// kind: move | kido | tech | release | passive.  story: node id that must be complete.  x,y: grid slot.
const N = (id, name, kind, desc, cost, x, y, o = {}) => ({ id, name, kind, desc, cost, x, y, req: o.req || [], story: o.story || null, grant: o.grant || {}, root: !!o.root });
export const TREES = {
  soul_reaper: [
    { id: 'zan', name: 'Zanjutsu', kanji: '斬術', nodes: [
      N('sr_z0', 'Asauchi Basics', 'move', 'Light string and heavy strike.', 0, 0, 0, { root: true }),
      N('sr_z1', 'Iron Wrist', 'passive', 'Launchers and heavies bite deeper: +2 Strength, +60 max HP.', 1, 0, 1, { req: ['sr_z0'], grant: { stats: { str: 2 }, hp: 60 } }),
      N('sr_z2', 'Tenkū Renzan', 'passive', 'Sky-cutting discipline: +3 Strength.', 1, 0, 2, { req: ['sr_z1'], grant: { stats: { str: 3 } } }),
      N('sr_z3', 'Kesagiri', 'tech', 'A fast diagonal three-hit technique.', 1, 1, 1, { req: ['sr_z0'], grant: { abilities: ['zan_kesagiri'] } }),
      N('sr_z4', 'Tsuki', 'tech', 'Guard-piercing lunge that staggers.', 1, 1, 2, { req: ['sr_z3'], grant: { abilities: ['zan_tsuki'] } }),
      N('sr_z5', 'Iaidō: Battō', 'tech', 'A sheathed charge into a lightning-fast draw cut.', 2, 1, 3, { req: ['sr_z4'], grant: { abilities: ['zan_iai'] } }),
      N('sr_z6', 'Blade Discipline', 'passive', '+4 Strength.', 1, 0, 3, { req: ['sr_z2'], grant: { stats: { str: 4 } } }),
    ] },
    { id: 'kido', name: 'Kidō', kanji: '鬼道', nodes: [
      N('sr_k1', 'Hadō #4 Byakurai', 'kido', 'A piercing bolt of white lightning from the fingertip.', 1, 0, 0, { grant: { abilities: ['hado_04_byakurai'] } }),
      N('sr_k2', 'Bakudō #4 Hainawa', 'kido', 'A crawling rope of light that binds a foe\'s arms.', 1, 1, 0, { grant: { abilities: ['bakudo_04_hainawa'] } }),
      N('sr_k3', 'Hadō #31 Shakkahō', 'kido', '"Ye lord! Mask of blood and flesh..." A red fireball.', 1, 0, 1, { req: ['sr_k1'], grant: { abilities: ['hado_31_shakkaho'] } }),
      N('sr_k4', 'Hadō #33 Sōkatsui', 'kido', 'Blue fire crashes down, a wide burning blast.', 2, 0, 2, { req: ['sr_k3'], grant: { abilities: ['hado_33_sokatsui'] } }),
      N('sr_k5', 'Bakudō #61 Rikujōkōrō', 'kido', 'Six rods of light pin a foe in place.', 2, 1, 2, { req: ['sr_k2'], story: 'a1_night', grant: { abilities: ['bakudo_61_rikujokoro'] } }),
      N('sr_k6', 'Hadō #63 Raikōhō', 'kido', 'Thunder-roar cannon: a huge lightning beam.', 3, 0, 3, { req: ['sr_k4'], story: 'a2_muken', grant: { abilities: ['hado_63_raikoho'] } }),
      N('sr_k7', 'Eishōhaki', 'passive', 'Cast without the incantation. Chants are cut short.', 2, 1, 3, { req: ['sr_k5'], grant: { abilities: ['kido_eishohaki'], moves: ['eishohaki'] } }),
    ] },
    { id: 'hoho', name: 'Hohō', kanji: '歩法', nodes: [
      N('sr_h1', 'Shunpo', 'move', 'Flash-step dodge with afterimages.', 0, 0, 0, { root: true, grant: { abilities: ['shunpo'], moves: ['dodge'] } }),
      N('sr_h2', 'Utsusemi Instinct', 'passive', 'Honed reflexes: +8 Defence.', 1, 0, 1, { req: ['sr_h1'], grant: { stats: { def: 8 } } }),
      N('sr_h3', 'Senka', 'move', 'Dodge chains: flash-step again straight out of a dodge.', 2, 0, 2, { req: ['sr_h2'], grant: { moves: ['dodge_chain'] } }),
      N('sr_h4', 'Tempered Soul', 'passive', '+12 Defence, +150 max HP.', 1, 1, 1, { req: ['sr_h1'], grant: { stats: { def: 12 }, hp: 150 } }),
    ] },
    { id: 'rel', name: 'Release', kanji: '解放', nodes: [
      N('sr_r1', 'Shikai', 'release', 'Call your Zanpakutō\'s name. A new moveset and stat boost.', 2, 0, 0, { story: 'a1_night', grant: { releaseMax: 1 } }),
      N('sr_r2', 'Getsuga Tenshō', 'tech', 'A crescent wave of compressed reiatsu.', 2, 0, 1, { req: ['sr_r1'], grant: { abilities: ['shikai_getsuga_tensho'] } }),
      N('sr_r3', 'Bankai', 'release', 'The final release. Overwhelming power, a full cut-in.', 4, 0, 2, { req: ['sr_r1'], story: 'a2_haschwalth', grant: { releaseMax: 2 } }),
      N('sr_r4', 'Tensa Getsuga', 'tech', 'A black crescent from the Bankai state.', 3, 0, 3, { req: ['sr_r3'], grant: { abilities: ['bankai_tensa_getsuga'] } }),
    ] },
  ],
  quincy: [
    { id: 'bogen', name: 'Heilig Bogen', kanji: '神聖弓', nodes: [
      N('q_b0', 'Heilig Pfeil', 'move', 'Rapid arrows and charged shots.', 0, 0, 0, { root: true, grant: { abilities: ['heilig_pfeil'] } }),
      N('q_b1', 'Rapid Volley', 'tech', 'A rapid stream of arrows.', 1, 0, 1, { req: ['q_b0'], grant: { abilities: ['heilig_rapid'] } }),
      N('q_b2', 'Scatter Shot', 'tech', 'A wide spread of Reishi arrows at close range.', 1, 1, 1, { req: ['q_b0'], grant: { abilities: ['heilig_shotgun'] } }),
      N('q_b3', 'Homing Arrows', 'tech', 'Arrows that curve toward the target.', 2, 1, 2, { req: ['q_b2'], grant: { abilities: ['heilig_homing'] } }),
      N('q_b4', 'Licht Regen', 'tech', 'A storm of a thousand arrows falls from the sky.', 3, 0, 3, { req: ['q_b1'], story: 'a1_night', grant: { abilities: ['licht_regen'] } }),
      N('q_b5', 'Reishi Absorption', 'passive', '+4 Reiryoku (Rei).', 1, 0, 2, { req: ['q_b1'], grant: { stats: { rei: 4 } } }),
    ] },
    { id: 'hiren', name: 'Hirenkyaku', kanji: '飛廉脚', nodes: [
      N('q_h0', 'Hirenkyaku', 'move', 'Glide-dash on a Reishi current.', 0, 0, 0, { root: true, grant: { abilities: ['hirenkyaku'], moves: ['dodge'] } }),
      N('q_h1', 'Reishi Platform', 'passive', 'Stand on gathered Reishi: +2 Rei, +60 max HP.', 1, 0, 1, { req: ['q_h0'], grant: { abilities: ['reishi_platform'], stats: { rei: 2 }, hp: 60 } }),
      N('q_h2', 'Perfect Evasion', 'passive', 'Honed reflexes: +8 Defence.', 1, 1, 1, { req: ['q_h0'], grant: { stats: { def: 8 } } }),
      N('q_h3', 'Schatten Step', 'move', 'Dodge chains through shadow.', 2, 1, 2, { req: ['q_h2'], story: 'a2_muken', grant: { moves: ['dodge_chain'] } }),
    ] },
    { id: 'arts', name: 'Quincy Arts', kanji: '滅却術', nodes: [
      N('q_a1', 'Seele Schneider', 'tech', 'A whirring Reishi saw-blade for close quarters.', 1, 0, 0, { grant: { abilities: ['seele_schneider'] } }),
      N('q_a2', 'Blut Vene', 'tech', 'Reishi in the veins: a defensive blood shield.', 1, 1, 0, { grant: { abilities: ['blut_vene'] } }),
      N('q_a3', 'Blut Arterie', 'tech', 'Offensive Blut: strikes hit far harder.', 2, 1, 1, { req: ['q_a2'], grant: { abilities: ['blut_arterie'] } }),
      N('q_a4', 'Gintō: Gritz', 'kido', '"Silver of five, the thorn of thrones..." A cross of light binds.', 2, 0, 1, { req: ['q_a1'], grant: { abilities: ['ginto_gritz'] } }),
      N('q_a5', 'Gintō: Heizen', 'kido', 'A pillar of holy light erupts beneath the foe.', 2, 0, 2, { req: ['q_a4'], grant: { abilities: ['ginto_heizen'] } }),
      N('q_a6', 'Hardened Will', 'passive', '+12 Defence, +150 max HP.', 1, 1, 2, { req: ['q_a3'], grant: { stats: { def: 12 }, hp: 150 } }),
    ] },
    { id: 'rel', name: 'Release', kanji: '完聖体', nodes: [
      N('q_r1', 'Letzt Stil', 'release', 'Break your limits: the first release and stat boost.', 2, 0, 0, { story: 'a1_night', grant: { releaseMax: 1 } }),
      N('q_r2', 'Vollständig', 'release', 'Wings of light and a halo. The full Quincy release.', 4, 0, 1, { req: ['q_r1'], story: 'a2_haschwalth', grant: { releaseMax: 2 } }),
      N('q_r3', 'Heiligenschein', 'tech', 'The halo strikes everything around you.', 3, 0, 2, { req: ['q_r2'], grant: { abilities: ['vollstandig_halo'] } }),
    ] },
  ],
  hollow: [
    { id: 'pred', name: 'Predator', kanji: '捕食', nodes: [
      N('h_p0', 'Hollow Claw', 'move', 'Light string and heavy rends.', 0, 0, 0, { root: true, grant: { abilities: ['hollow_claw'] } }),
      N('h_p1', 'Upheaval', 'passive', 'Heavier rending blows: +2 Strength, +60 max HP.', 1, 0, 1, { req: ['h_p0'], grant: { stats: { str: 2 }, hp: 60 } }),
      N('h_p2', 'Sky Hunt', 'passive', 'Predator\'s instinct in the air: +3 Strength.', 1, 0, 2, { req: ['h_p1'], grant: { stats: { str: 3 } } }),
      N('h_p3', 'Devour', 'tech', 'Bite and drain a staggered foe.', 1, 1, 1, { req: ['h_p0'], grant: { abilities: ['devour'] } }),
      N('h_p4', 'Tail Sweep', 'tech', 'A sweeping tail strike around you.', 2, 1, 2, { req: ['h_p3'], grant: { abilities: ['hollow_tail'] } }),
      N('h_p5', 'Hunger', 'passive', '+4 Strength.', 1, 0, 3, { req: ['h_p2'], grant: { stats: { str: 4 } } }),
    ] },
    { id: 'cero', name: 'Cero', kanji: '虚閃', nodes: [
      N('h_c1', 'Bala', 'tech', 'A fist-fast bullet of reiatsu.', 1, 0, 0, { grant: { abilities: ['bala'] } }),
      N('h_c2', 'Cero', 'tech', 'The Hollow Flash: a charged beam.', 1, 1, 0, { grant: { abilities: ['cero'] } }),
      N('h_c3', 'Bala Barrage', 'tech', 'A storm of Bala.', 2, 0, 1, { req: ['h_c1'], grant: { abilities: ['bala_barrage'] } }),
      N('h_c4', 'Cero Doble', 'tech', 'Swallow an enemy blast and fire it back, doubled.', 2, 1, 1, { req: ['h_c2'], story: 'a1_night', grant: { abilities: ['cero_doble'] } }),
      N('h_c5', 'Gran Rey Cero', 'tech', 'An Espada\'s Cero, laced with blood.', 3, 1, 2, { req: ['h_c4'], story: 'a2_muken', grant: { abilities: ['gran_rey_cero'] } }),
    ] },
    { id: 'son', name: 'Sonído', kanji: '響転', nodes: [
      N('h_s0', 'Hollow Leap', 'move', 'Burst-dodge with afterimages.', 0, 0, 0, { root: true, grant: { abilities: ['hollow_leap'], moves: ['dodge'] } }),
      N('h_s1', 'Predator Sense', 'passive', 'Honed reflexes: +8 Defence.', 1, 0, 1, { req: ['h_s0'], grant: { stats: { def: 8 } } }),
      N('h_s2', 'Gemelos Step', 'move', 'Dodge chains: Sonído again out of a dodge.', 2, 0, 2, { req: ['h_s1'], grant: { moves: ['dodge_chain'] } }),
      N('h_s3', 'Hierro', 'passive', 'Steel skin: +12 Defence, +150 max HP.', 1, 1, 1, { req: ['h_s0'], grant: { stats: { def: 12 }, hp: 150 } }),
    ] },
    { id: 'rel', name: 'Release', kanji: '帰刃', nodes: [
      N('h_r1', 'Resurrección', 'release', 'Return your Hollow power to its true form.', 2, 0, 0, { story: 'a1_night', grant: { releaseMax: 1 } }),
      N('h_r2', 'Segunda Etapa', 'release', 'The second stage, which only a few ever reached.', 4, 0, 1, { req: ['h_r1'], story: 'a2_haschwalth', grant: { releaseMax: 2 } }),
      N('h_r3', 'Lanza del Relámpago', 'tech', 'A javelin of green lightning.', 3, 0, 2, { req: ['h_r2'], grant: { abilities: ['res_lanza_del_relampago'] } }),
    ] },
  ],
};
export const CORE_MOVES = ['dodge', 'launcher', 'air_combo', 'perfect_dodge'];
export const STORY_LABEL = { a1_night: 'Complete Act I: Night of Chains', a2_muken: 'Meet the prisoner of Muken (Act II)', a2_haschwalth: 'Defeat the Fourth Shackle (end of Act II)' };

// ---------------------------------------------------------------- faction ranks
export const RANKS = {
  none: ['Unaffiliated'],
  gotei: ['Unseated Officer', '20th Seat', '10th Seat', '5th Seat', '3rd Seat', 'Lieutenant', 'Captain'],
  quincy: ['Soldat', 'Jagdarmee', 'Sternritter (unlettered)', 'Sternritter "{L}"', 'Schutzstaffel', 'Grandmaster'],
  arrancar: ['Números', 'Fracción', 'Privaron Espada', 'Espada · Novena', 'Espada · Sexta', 'Espada · Tercera', 'Espada · Primera'],
};
export const RANK_MERIT = [0, 60, 160, 300, 480, 700, 960];

function prof() { return G.profile; }
function allNodes(race) { return (TREES[race] || TREES.soul_reaper).flatMap((b) => b.nodes); }
export function ensure(p = prof()) {
  if (!p) return;
  p.moves ||= []; p.stats ||= { str: 10, rei: 10, def: 40 };
  for (const m of CORE_MOVES) if (!p.moves.includes(m)) p.moves.push(m); // core moves are always owned (migrates old saves)
  if (!p.tree) { p.tree = []; for (const n of allNodes(p.custom.race)) if (n.root) { p.tree.push(n.id); grant(n, p, true); } }
  p.moves ||= [];
  if (p.releaseMax === undefined) p.releaseMax = p.level >= 8 ? 2 : p.level >= 3 ? 1 : 0; // old saves keep what they had
  p.rank ||= 0;
}
function sagaOf(p = prof()) { return p && p.saga; }
function storyDone(id) { const s = sagaOf(); return !id || !!(s && s.done && s.done[id]); }
function grant(n, p, quiet) {
  const g = n.grant || {};
  for (const id of g.abilities || []) if (byId[id] && !p.owned.includes(id)) { p.owned.push(id); if (isActive(byId[id])) { const free = p.equipped.indexOf(null); if (free >= 0) p.equipped[free] = id; } }
  for (const m of g.moves || []) if (!p.moves.includes(m)) p.moves.push(m);
  if (g.releaseMax !== undefined) p.releaseMax = Math.max(p.releaseMax || 0, g.releaseMax);
  if (g.stats) for (const [k, v] of Object.entries(g.stats)) p.stats[k] = (p.stats[k] || 0) + v;
  if (g.hp) { p.bonusHp = (p.bonusHp || 0) + g.hp; if (G.player) { G.player.maxHp += g.hp; G.player.hp += g.hp; } }
  if (!quiet) emit('skillUnlocked', n);
}
export function nodeState(n, p = prof()) {
  if (p.tree.includes(n.id)) return 'owned';
  if (n.req.some((r) => !p.tree.includes(r)) || !storyDone(n.story)) return 'locked';
  return 'available';
}
export function unlockNode(id) {
  const p = prof(); ensure(p); const n = allNodes(p.custom.race).find((x) => x.id === id); if (!n) return 'Unknown skill';
  const st = nodeState(n, p); if (st === 'owned') return 'Already learned';
  if (st === 'locked') return !storyDone(n.story) ? (STORY_LABEL[n.story] || 'Story locked') : 'Learn the previous skill first';
  if (p.points < n.cost) return `Needs ${n.cost} skill points`;
  p.points -= n.cost; p.tree.push(n.id); grant(n, p); writeSave(p); sfxPlay('uiOk');
  if (n.kind === 'release') HUD.toast && HUD.toast(`${n.name.toUpperCase()} UNLOCKED · fill your gauge and press the release key`, false, '#ffd24a');
  return true;
}
// called by the director when a story node completes: announce any skills it opened
export function storyUnlock(nodeId) {
  const p = prof(); if (!p) return; ensure(p);
  const opened = allNodes(p.custom.race).filter((n) => n.story === nodeId);
  if (opened.length) setTimeout(() => HUD.toast && HUD.toast(`NEW SKILLS AVAILABLE · ${opened.map((n) => n.name).join(' · ')} [O]`, false, '#7fd6ff'), 2500);
}

// ---------------------------------------------------------------- merit / rank
export function rankInfo(p = prof()) {
  const s = sagaOf(p) || {}; const f = s.faction || 'none'; const list = RANKS[f]; const merit = s.merit || 0;
  let r = 0; for (let i = 0; i < list.length; i++) if (merit >= RANK_MERIT[i]) r = i;
  const L = (p.custom.name || 'X').trim()[0]?.toUpperCase() || 'X';
  const title = list[r].replace('{L}', L);
  return { faction: f, rank: r, title, next: list[r + 1] ? list[r + 1].replace('{L}', L) : null, merit, need: RANK_MERIT[r + 1] ?? null };
}
export function addMerit(n) {
  const p = prof(); const s = sagaOf(p); if (!s) return; ensure(p);
  const before = rankInfo(p).rank; s.merit = (s.merit || 0) + n; const info = rankInfo(p);
  if (s.faction && info.rank > before && info.rank > (p.rank || 0)) {
    p.rank = info.rank; p.points += 1; p.stats.str += 1; p.stats.rei += 1;
    emit('rankUp', info); sfxPlay('choirHit');
    HUD.toast && HUD.toast(`RANK UP · ${info.title.toUpperCase()} · +1 SKILL POINT`, false, '#ffd24a');
  }
  writeSave(p);
}

// ---------------------------------------------------------------- tree UI (ui2 hook or fallback)
export function treeData() {
  const p = prof(); ensure(p);
  return { race: p.custom.race, raceName: RACE_INFO[p.custom.race].name, points: p.points, level: p.level, rank: rankInfo(p),
    branches: (TREES[p.custom.race] || []).map((b) => ({ id: b.id, name: b.name, kanji: b.kanji, nodes: b.nodes.map((n) => ({ id: n.id, name: n.name, kind: n.kind, desc: n.desc, cost: n.cost, req: n.req, story: n.story ? STORY_LABEL[n.story] || n.story : null, state: nodeState(n, p), x: n.x, y: n.y })) })) };
}
export function openTree(onClose) {
  if (HUD.openSkillTree) {
    let h = null;
    const res = HUD.openSkillTree(treeData(), (id) => { const r = unlockNode(id); if (r === true && h && h.refresh) setTimeout(() => h.refresh(treeData()), 0); return r; }, onClose);
    h = res; return h;
  }
  return fallbackTree(onClose);
}
function fallbackTree(onClose) {
  const draw = () => {
    const d = treeData(), r = d.rank;
    const col = { owned: '#ffd24a', available: '#f4efe2', locked: '#5a566a' };
    const o = HUD.overlay(`<div class="top"><h2>${d.raceName} · Skill Tree</h2><div class="pts">${d.points} SKILL POINTS</div><button class="brushbtn small" id="ovClose"><span>Close [O]</span></button></div>
      <div style="margin:4px 0 12px;font:600 14px sans-serif;color:#cfc8b8">${r.faction === 'none' ? 'Unaffiliated' : r.title} · merit ${r.merit}${r.need ? ` / ${r.need} → ${r.next}` : ''} <button class="brushbtn small" id="ovTech" style="margin-left:12px"><span>Equip techniques</span></button></div>
      <div style="display:grid;grid-template-columns:repeat(${d.branches.length},1fr);gap:14px;overflow:auto;max-height:70vh">${d.branches.map((b) => `<div><h3 style="margin:0 0 8px;font:900 18px sans-serif;letter-spacing:.08em">${b.name} <span style="opacity:.6">${b.kanji}</span></h3>
        ${b.nodes.slice().sort((x, y) => x.y - y.y || x.x - y.x).map((n) => `<div class="tnode" data-id="${n.id}" style="cursor:pointer;margin:0 0 8px ${n.x * 16}px;padding:8px 10px;border-left:4px solid ${col[n.state]};background:rgba(10,8,14,.75);opacity:${n.state === 'locked' ? 0.55 : 1}">
          <b style="color:${col[n.state]}">${n.name}</b> <small style="opacity:.7">${n.kind.toUpperCase()} · ${n.state === 'owned' ? 'LEARNED' : n.cost + ' SP'}</small><div style="font-size:12px;opacity:.85">${n.desc}</div>${n.story && n.state === 'locked' ? `<div style="font-size:11px;color:#ff8a6a">🔒 ${n.story}</div>` : ''}</div>`).join('')}</div>`).join('')}</div>`);
    o.querySelector('#ovClose').onclick = () => { HUD.closeOverlay(); onClose && onClose(); };
    o.querySelector('#ovTech').onclick = () => HUD.skillsOverlay(onClose);
    o.querySelectorAll('.tnode').forEach((el) => (el.onclick = () => { const res = unlockNode(el.dataset.id); if (res !== true) HUD.toast && HUD.toast(res, true); draw(); }));
  };
  draw(); return { close: () => HUD.closeOverlay(), refresh: draw };
}

export function initProgression() {
  on('levelup', (lv) => { HUD.toast && HUD.toast(`LEVEL ${lv} · +2 SKILL POINTS [O]`, false, '#ffd24a'); });
}
if (typeof window !== 'undefined') window.__prog = { unlockNode, treeData, addMerit, rankInfo, TREES };
