// Story save state ("saga"): current node, flags, allegiance, faction reputation, allies, endings.
// Lives on the profile (G.profile.saga) so it is written by writeSave with everything else.
import { G } from '../game.js';
import { writeSave } from '../data.js';
import { RACE_ALLIES } from '../cast.js';

export const FACTIONS = {
  gotei: { name: 'Gotei 13', kanji: '護廷十三隊', color: '#f4efe2', realm: 'soul' },
  quincy: { name: 'Quincy Remnants', kanji: '滅却師残党', color: '#8fe3ff', realm: 'hueco' },
  arrancar: { name: 'Arrancar of Las Noches', kanji: '破面', color: '#ff4a6a', realm: 'hueco' },
};

export function saga(p = G.profile) {
  if (!p) return null;
  if (!p.saga) p.saga = { v: 2, node: 'a1_open', act: 1, done: {}, flags: {}, faction: null, rep: { gotei: 0, quincy: 0, arrancar: 0 }, trust: { gotei: 0, quincy: 0, arrancar: 0 }, allies: [...(RACE_ALLIES[p.custom.race] || [])], merit: 0, ending: null, endings: [], choices: [], seen: {} };
  return p.saga;
}
export const flag = (k) => !!(saga() || {}).flags?.[k];
export function setFlag(k, v = true) { const s = saga(); s.flags[k] = v; }
export function save() { if (G.profile) writeSave(G.profile); }

// context passed to every script function: name, race, faction, flags...
export function ctxOf() {
  const p = G.profile, s = saga();
  return { n: p.custom.name || 'Nameless', race: p.custom.race, faction: s.faction, flags: s.flags, s, rep: s.rep, trust: s.trust };
}

// apply a choice's effects
export function applyEffects(o = {}) {
  const s = saga(); if (!o) return;
  if (o.set) Object.assign(s.flags, o.set);
  if (o.faction) { s.faction = o.faction; s.rep[o.faction] += 2; }
  if (o.rep) for (const [k, v] of Object.entries(o.rep)) s.rep[k] = (s.rep[k] || 0) + v;
  if (o.trust) for (const [k, v] of Object.entries(o.trust)) s.trust[k] = (s.trust[k] || 0) + v;
  if (o.allies) s.allies = o.allies.slice(0, 2);
  if (o.merit) s.merit += o.merit;
}
export function recordChoice(id, i, text) { const s = saga(); s.choices = (s.choices || []).filter((c) => c.id !== id); s.choices.push({ id, i, text }); }
