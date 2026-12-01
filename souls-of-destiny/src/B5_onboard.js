// ================= ONBOARDING: systems open one at a time =================
// A new soul starts with the Gate, the Practice Yard, the Mirror Pool and the Registry. Everything else opens at early
// milestones (all of it by the third expedition, never behind a grind), each with a short card saying what it is for.
const UNLOCKS = {
  status: { at: s => s.runs >= 1, req: 'after your first expedition', d: 'Your mentor turns Shards into permanent strength. Every expedition, win or lose, earns Shards to spend here.' },
  shop: { at: s => s.runs >= 1, req: 'after your first expedition', d: 'Spend Coins on cosmetics, consumables and gear between expeditions.' },
  skills: { at: s => s.runs >= 2 || s.bossKills >= 1, req: 'after a boss kill or two expeditions', d: 'Your skill tree. Pick a branch to shape how your race fights. Points come from Soul Levels.' },
  gear: { at: s => s.runs >= 2 || s.bossKills >= 1, req: 'after a boss kill or two expeditions', d: 'Equip the weapons and relics you find. Gear stays with you between expeditions.' },
  chest: { at: s => s.runs >= 2 || s.bossKills >= 1, req: 'after a boss kill or two expeditions', d: 'Bosses drop Spirit Chests. Open them here for gear and cosmetics.' },
  codex: { at: s => s.runs >= 2 || s.bossKills >= 1, req: 'after a boss kill or two expeditions', d: 'Lore fragments you find are kept here: the history of the Veil and the people in it.' },
  power: { at: s => s.runs >= 3 || s.bossKills >= 1, req: 'after a boss kill or three expeditions', d: 'Awaken your power: your release, your forms, and what your race becomes.' },
  forge: { at: s => s.runs >= 3 || s.bossKills >= 2, req: 'after three expeditions', d: 'Strengthen gear you own with Shards.' },
  hall: { at: s => s.runs >= 3 || s.bossKills >= 2, req: 'after three expeditions', d: 'The factions of the Veil. Side with one for perks, and their story.' },
  rift: { at: s => s.runs >= 3 || s.bossKills >= 2, req: 'after three expeditions', d: 'Endless waves. See how far you can go.' },
  records: { at: s => s.runs >= 1, req: 'after your first expedition', d: 'Your records, achievements and best runs.' },
};
function stOpen(id) { const u = UNLOCKS[id]; if (!u || !P || !P.stats) return true; if (P.unlockAll) return true; return u.at(P.stats); }
// existing characters who have played a while get everything at once, no cards
function onbInit() { if (!P || !P.stats) return; if (typeof devOn === 'function' && devOn()) P.unlockAll = true; if (P.onb == null) { P.onb = {}; if (P.stats.runs >= 3 || P.stats.bossKills >= 2) { for (const k in UNLOCKS) P.onb[k] = 1; } } }
{ const os = openStation; openStation = function (id) { onbInit(); if (!stOpen(id)) { const u = UNLOCKS[id]; toast(`Opens ${u.req}.`); return; } return os(id); }; }
// locked stations are dim, with a question mark
{ const ds = drawStation; drawStation = function (x, s, t) { if (P && UNLOCKS[s.id] && !stOpen(s.id)) { x.save(); x.globalAlpha = 0.28; ds(x, s, t); x.restore(); x.save(); x.fillStyle = 'rgba(244,234,214,.85)'; x.font = '700 22px "Cinzel", serif'; x.textAlign = 'center'; x.fillText('?', s.x, s.y - (s.h || 40) - 8); x.restore(); return; } return ds(x, s, t); }; }
// on returning to the hub, introduce anything that just opened, one card at a time
function onbNext() { onbInit(); if (!P || !P.onb) return; const k = Object.keys(UNLOCKS).find(k => !P.onb[k] && stOpen(k)); if (!k) return; P.onb[k] = 1; save();
  const S = STATIONS.find(s => s.id === k), name = S ? S.label : k;
  setScr(`<div class="eyebrow">Newly opened</div><h1 class="h1">${esc(name)}</h1><p class="lede">${esc(UNLOCKS[k].d)}</p>${btn('onbGo', 'Show me', 'btn-pri wide')}${btn('onbLater', 'Later', 'btn-ghost wide')}`);
  on('onbGo', () => { $('#scr').hidden = true; if (E) E.paused = false; openStation(k); });
  on('onbLater', () => { $('#scr').hidden = true; if (E) E.paused = false; setTimeout(onbNext, 250); }); }
{ const sh = showHub; showHub = function (tab) { const r = sh(tab); setTimeout(() => { if (E && E.cfg && E.cfg.room === 'hub' && !(typeof CUT !== 'undefined' && CUT) && $('#scr').hidden) onbNext(); }, 900); return r; }; }
