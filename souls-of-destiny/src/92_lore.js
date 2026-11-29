// ================= LORE: prologue, race origins, regions, bosses, act narration, fragments, endings, Lore Stone =================
const PROLOGUE = [
  ['Before', 'Once there was one world. The living walked in daylight, and the dead walked beside them in a softer light, and neither was afraid of the other. Between them stood a crown, and the one who wore it kept the two halves in balance.'],
  ['The Sundering', 'The last to wear it was Aurelion. He loved the world so much that he could not bear to watch anything in it end. So he tried to stop death itself. The crown shattered in his hands, and the world broke along the line where the living and the dead had met.'],
  ['The Veil', 'What remains is the Veil: a frayed border of realms, each one a shard of the old world, stitched badly together. Souls that should pass on get caught in it. Some turn hungry. Some turn cruel. Some just get lost. And at the centre, on a throne made of broken pieces, Aurelion is still holding on.'],
  ['You', 'You are standing at the Threshold, the last quiet place before the Veil. Four peoples learned to survive here, each in their own way. Every expedition takes you deeper. Every soul you free loosens his grip. Somewhere past the final realm is the throne, and the answer to whether the world can be made whole again.'],
];
const RACE_LORE = {
  blade: 'The Bladebound are souls who refused to fade. In the first days after the Sundering they found that a spirit, held tightly enough, could be given an edge. Each of them carries a blade with a living spirit inside it: a partner, a teacher, sometimes a rival. The Spirit Court in the Lantern Districts is where they train, argue, drink tea and keep the old oaths. Master Oren has buried more students than he likes to count, and he still believes every new one could be the one to reach the throne.',
  mask: 'The Maskborn were souls the Veil swallowed. Hunger hollowed them out and bone grew over their faces like armour. Most stay that way forever. A few, by eating and eating and refusing to lose themselves, crawl back to something like a mind. They gather in the Bone Hollow under the white desert, led by the Bone Crone, who was the first to remember her own name. They say that if you climb high enough, the mask comes off and you see what you really are.',
  light: 'The Lightwrights are the living. Their ancestors were the last humans to see the Veil form, and they learned to pull the spirit particles drifting in the air together and shape them into bows, guns and blades of light. They built the Crystal Citadel in the Shard Fields as a fortress against what crawls out of the Veil. Archmaster Selene teaches that precision beats power. She also keeps a list of every Lightwright who went past the fourth realm and did not come back.',
  relic: 'The Relickin are ordinary people who held on to one thing. A watch from a grandfather. A ring. A phone with messages nobody will ever answer. When the Veil touched them, that object woke up, full of everything they had felt for it, and now it fights beside them. They live in the Rooftop Den above Rainy Downtown, where Tess the Tinker fixes their gear and tells them, firmly, that the bond matters more than the object.',
};
const ACT_LORE = [
  'The outer realms. The Veil is thin here and the souls are restless, not yet cruel. Learn their patterns. Something is watching how you fight.',
  'Deeper in, the shards of the old world grind against each other. Wardens and kings who survived the Sundering rule these places and do not want them fixed.',
  'The middle realms remember the crown. Everything here was built to serve Aurelion, and everything here knows you are coming for him.',
  'The last realms before the throne. The ground is made of memories now. The guardians here were heroes once. Some of them were people just like you.',
  'The Shattered Throne. There is nothing left beyond it. Whatever you have become, it is time to find out if it is enough.',
];
const REGION_LORE = {
  lantern: 'Paper lanterns that never go out, streets that loop back on themselves. The souls here still think it is the night of a festival that ended centuries ago.',
  bamboo: 'A shrine where the wind through the bamboo sounds like a thousand blades being drawn. Master Sen still teaches here, though his students are long gone.',
  citadel: 'A fortress built to keep the Veil out, now sealed with the Veil inside it. Its captain still follows orders nobody living gave.',
  archive: 'Every name written in the old world is stored here. The water came in when the crown broke, and the librarian never left.',
  spire: 'Where the old courts passed judgement on souls. The scales still swing, and they always tip the same way now.',
  palace: 'The palace of the night. The moon was stolen from its sky during the Sundering, and the queen has never forgiven anyone for it.',
  mirror: 'Every surface shows you something you would rather not see. The longer you stay, the more of them start to move on their own.',
  frost: 'The site of the last war before the Sundering. Everyone died in the snow, and the snow kept them standing.',
  ember: 'Ground that has been burning since the crown broke. Something enormous walks through the fire and does not notice it.',
  sky: 'Towers that drifted up when the world split and never came back down. The wind up here has a name, and an opinion.',
  drowned: 'A temple at the bottom of a sea that should not exist. A bell rings in the deep, and every ring pulls another soul under.',
  throne: 'The centre of the Veil, assembled from pieces of every other realm. Aurelion sits here, holding the broken crown together with his bare hands.',
  bone: 'A white desert of old bones. The Maskborn were born here, and the hungriest of them never left.',
  ribs: 'A canyon formed by the ribcage of something that died before the Sundering. It is not entirely dead.',
  underwood: 'Trees so big that whole realms rest in their branches. Things the size of hills live in the dark under the roots.',
  abyss: 'Black sand that slides downward forever. At the bottom, a tide rises that has no ocean.',
  port: 'Every ship lost in the old world ended up here, wrecked on the same rocks. Their captain still counts them.',
  shard: 'Fields of crystal grown from spirit particles. The Lightwrights mine them, and things in the Veil come to eat them.',
  foundry: 'Where the Lightwrights once forged weapons of light. The forge was never shut down. Neither was its master.',
  bastion: 'The outer wall of the Crystal Citadel, lost during the first great breach. Two hunters still guard it.',
  sanctum: 'A cathedral of light that turned on its own worshippers. Its choir sings without mouths.',
  observatory: 'Built to watch the sky of the old world. The stars it charts are falling now, one by one.',
  downtown: 'It always rains here. The streetlights flicker in patterns, and the alleys are full of things that collect what people lose.',
  market: 'A night market where you can buy anything, including your own memories back. The prices are always higher than they look.',
  rooftops: 'Rooftops stretching to the horizon. Someone very fast lives up here and does not like visitors.',
  subway: 'The last train never arrived. Its passengers are still waiting, and so is the conductor.',
  tower: 'A broadcast tower that sends a signal into the Veil. Someone is listening on the other end.',
  rift: 'A wound in the Threshold itself. Whatever crawls out of it gets stronger every time.',
  threshold: 'The last quiet place before the Veil.',
};
const BOSS_BIO = {
  gorrow: 'A swordsman who loved fighting so much he refused to pass on when he finally lost. He has been looking for a better opponent for three hundred years.',
  iren: 'A storyteller who told a hundred ghost stories on the night of the Sundering. Each lantern she lights is one of them coming true.',
  sen: 'The greatest teacher of the Bladebound. When his last student died he stayed at the shrine, cutting at the wind, waiting for someone worth teaching.',
  saye: 'Captain of the gate wardens. She was ordered to hold the gate until relieved. Nobody ever came to relieve her.',
  seraphine: 'A puppeteer who made dolls of the people she loved so they could never leave. She has a lot of dolls now.',
  librarian: 'The keeper of every name ever written. When the archive flooded he chose to drown with the books rather than lose one page.',
  morrow: 'An archivist who believed the future could be written in advance. He has written yours. He did not give it a happy ending.',
  vesper: 'Queen of the Moonless Palace. Someone stole the moon from her sky, and she has decided that everyone is guilty.',
  reflection: 'Not a soul at all. The Hall of Mirrors copied the first visitor who ever stood in it, and it has been copying everyone since.',
  marshal: 'Commander of the last army before the Sundering. His soldiers froze in formation and he still drills them every morning.',
  pyre: 'A giant made of everything that burned when the crown broke. It is not angry. It is simply on fire, and so is everything near it.',
  zephyra: 'The wind of the Cloud Citadel, given a body by the Sundering. She is bored, and fighting you is the most interesting thing to happen in years.',
  bell: 'A temple bell that rang to call the faithful. Now every ring calls the drowned, and it cannot stop ringing.',
  aurelion: 'The last king of the united world. He broke everything trying to save everyone. He still believes he is saving them.',
  gnash: 'Alpha of the white sands, the hungriest hound in the Bone Desert. The pack follows him because he always finds something to eat.',
  gorgath: 'A sand wyrm that swallowed a city before the Sundering. Some of the city is still inside it, still lit.',
  marrowmaw: 'The canyon itself, or something that lives in it, or both. The Maskborn walk around it.',
  elder: 'The oldest of the giants under the great trees. It remembers the old world and does not believe it ended.',
  tide: 'A tide with no ocean, rising out of the black sand. It is made of everything the abyss has pulled down.',
  brine: 'Captain of the first ship to be wrecked on the stormy rocks. He claims every ship that came after as his fleet.',
  ilse: 'Captain of the Shard Field scouts. She never misses, and she has never forgiven herself for the one time she did.',
  twins: 'Two hunters who guarded the outer wall together during the breach. They died back to back and are still standing that way.',
  kael: 'The smith who forged the first weapons of light. He kept working after the foundry fell and his creations became something else.',
  auren: 'High Templar of the Radiant Sanctum. He thought the light would judge the Veil. Instead it judged him, and he agreed with the verdict.',
  choir: 'The sanctum choir, fused into one voice when the light turned. It sings the same note forever.',
  astra: 'An astronomer who charted every star of the old sky. Now she pulls them down, one at a time, to see if she was right about them.',
  vex: 'A collector of lost things in the rain-soaked alleys. If you lost it, he has it. If you are lost, he wants you too.',
  madame: 'Owner of the night market. She will sell you anything, and she always collects.',
  kite: 'A courier who outran the Sundering itself. He never stopped running and never came down from the roofs.',
  tallow: 'Conductor of the last train. It never arrived, and she will not let anyone leave the station until it does.',
  crane: 'An engineer who built the broadcast tower to talk to the dead. They answered, and they taught him things.',
  ratchet: 'A doctor who repairs anything, including people, including people who did not want repairing.',
  duelist: 'A wandering swordmaster who has fought in every realm. She is old, she is tired, and she is still faster than you.',
  sovereign: 'Something that plays chess against the Veil itself. Every piece on its board is a person you have fought.',
  apexw: 'The greatest of the dune wyrms. The desert moves when it moves.',
  spirit: 'The spirit inside your own blade. It will not give you its true name until you prove you can carry it.',
  spirit2: 'Your blade spirit, unsealed. This is what it really is, and it wants to know if you can hold it.',
  molt: 'The husk of who you were. You have to tear it off to grow.',
  pale: 'What you become if you lose yourself completely. It has your face.',
  examiner: 'The one who tests every Lightwright before their Mark awakens. Nobody knows who examined the Examiner.',
  seraph: 'The last of the old light-bearers, waiting to see if anyone deserves to inherit the wings.',
  hollowself: 'An echo of you, made of everything you threw away. It is stronger than you would like.',
  bondkeeper: 'The spirit that guards every bond between a person and the thing they love. It is testing whether yours is real.',
  oneheart: 'Your bond, given a body. To become one, you first have to beat yourself.',
};
const FRAGMENTS = [
  'Page 1. Aurelion was not born a king. He was a gardener\'s son who could hear the dead, and he was kind to them.',
  'Page 2. The old crown chose him because he wanted nothing for himself. That was the reason. It was also the problem.',
  'Page 3. His sister fell ill in the spring of his ninth year as king. The dead told him she would join them soon, and gently, and that it was all right.',
  'Page 4. He did not think it was all right.',
  'Page 5. He asked the crown to hold her soul in the world. The crown said no. He asked again. He asked for a hundred days.',
  'Page 6. On the hundred and first day he took the crown off, held it in both hands, and squeezed.',
  'Page 7. It broke along the line where the living and the dead had met. The world broke with it.',
  'Page 8. His sister did not die. She also did not live. She is somewhere in the Veil, and he has been holding the pieces together so he does not lose her.',
  'Page 9. Every realm in the Veil is a piece of the crown. Every soul trapped there is held by the same grip.',
  'Page 10. The four peoples were born from the Sundering. The Bladebound, the Maskborn, the Lightwrights, the Relickin. Each one is a way of holding on.',
  'Page 11. The prophecy the mentors do not like to repeat: someone who has learned how to hold on will have to teach the king how to let go.',
  'Page 12. If the king lets go, the crown will finally finish breaking, and the world will be allowed to heal. Nobody knows what happens to the king. Nobody knows what happens to his sister.',
];
const ENDINGS = {
  blade: 'Your blade spirit is quiet for a long time after the throne falls. Then it says its true name again, softly, as if it is saying goodbye to someone. Aurelion lets go. The crown finishes breaking, and for the first time since the Sundering the lanterns of the Spirit Court go out on their own, because morning has come. Master Oren does not say anything. He just pours two cups of tea.',
  mask: 'The mask falls from your face on the steps of the throne, and you see what you really are. Aurelion sees it too, and something in him remembers being kind to the dead. He lets go. Across the Bone Desert, masks crack and fall, and the hungry ones look up, confused, at the stars. The Bone Crone laughs until she cries.',
  light: 'Every particle of light in the Veil turns toward the throne at once. You do not aim. You do not need to. Aurelion lets go, and the light carries the pieces of the crown back to where they belong. In the Crystal Citadel, Archmaster Selene crosses a name off her list of the lost, and then another, and then she stops counting.',
  relic: 'Your relic grows warm in your hand, the way it did the first time you held it. Aurelion stares at it. He had something like that once. He lets go. On the rooftops above Rainy Downtown the rain stops for the first time anyone can remember. Tess the Tinker says she always knew. She did not.',
};
// ----- prologue before the first fight -----
{ const isn = introScene; introScene = function () { if (P.sawPrologue) return isn(); let i = 0; const page = () => { const [h, t] = PROLOGUE[i];
  setApp(`<div class="intro lore"><div class="eyebrow">Prologue · ${i + 1} / ${PROLOGUE.length + 1}</div><h1 class="h1 brush">${esc(h)}</h1><p class="lore-p">${esc(t)}</p>${btn('plNext', 'Continue', 'btn-pri wide')}${btn('plSkip', 'Skip', 'btn-ghost wide')}</div>`);
  on('plNext', () => { i++; if (i < PROLOGUE.length) page(); else racePage(); }); on('plSkip', () => { P.sawPrologue = true; save(); isn(); }); };
  const racePage = () => { setApp(`<div class="intro lore" style="--rc:${RACES[P.race].col}"><div class="eyebrow">Prologue · ${PROLOGUE.length + 1} / ${PROLOGUE.length + 1}</div><h1 class="h1 brush">The ${esc(RACES[P.race].n)}</h1><p class="lore-p">${esc(RACE_LORE[P.race])}</p>${btn('plGo', 'Begin', 'btn-pri wide')}</div>`); on('plGo', () => { P.sawPrologue = true; save(); isn(); }); };
  page(); }; }
INTRO.blade = '"Your sword is talking. You can\'t hear it yet. Cut, dash, survive. One day it will answer."';
// ----- act narration on the region choice screen -----
{ const cr = chooseRegion; chooseRegion = function (act, cb) { cr(act, cb); const h = document.querySelector('#app .cre .muted'); if (h && ACT_LORE[act]) h.insertAdjacentHTML('beforebegin', `<p class="lore-p small">${esc(ACT_LORE[act])}</p>`);
  document.querySelectorAll('#app [data-rg]').forEach(b => { const L = REGION_LORE[b.dataset.rg]; if (L && !b.disabled) b.insertAdjacentHTML('beforeend', `<em class="rg-lore">${esc(L)}</em>`); }); }; }
// ----- boss bios on the intro card -----
{ const bi = bossIntro; bossIntro = function (id, go) { bi(id, go); const q = document.querySelector('#app .bossi .quote'); if (q && BOSS_BIO[id]) q.insertAdjacentHTML('afterend', `<p class="bio">${esc(BOSS_BIO[id])}</p>`); }; }
// ----- remember where you have been -----
{ const sb = startBattle; startBattle = function (cfg) { if (P && cfg && REGION_LORE[cfg.area] && cfg.room !== 'hub') { P.seen = P.seen || {}; P.seen[cfg.area] = 1; } return sb(cfg); }; }
// ----- fragments of the story: found after bosses and in treasure -----
function findFragment(why) { P.frags = P.frags || 0; if (P.frags >= FRAGMENTS.length) return null; const t = FRAGMENTS[P.frags]; P.frags++; save(); setTimeout(() => toast(`Lore fragment found (${P.frags}/${FRAGMENTS.length}). Read it at the Lore Stone.`), 1200); return t; }
{ const ab = afterBoss; afterBoss = function (res, id) { if (res.won && chance(0.6)) findFragment('boss'); return ab(res, id); }; }
{ const tr = showTreasure; showTreasure = function () { tr(); if (chance(0.25)) { const t = findFragment('treasure'); const b = document.getElementById('trGo'); if (t && b) b.insertAdjacentHTML('beforebegin', `<div class="card lorecard"><h3>A torn page</h3><p class="lore-p small">${esc(t)}</p></div>`); } }; }
// ----- the ending -----
{ const ro = runOver; runOver = function (won) { if (won && R && R.act === 4 && !R.endless && !R.sawEnding) { R.sawEnding = true; const race = P.race; P.endings = P.endings || {}; const first = !P.endings[race]; P.endings[race] = (P.endings[race] || 0) + 1; save();
  setApp(`<div class="intro lore ending" style="--rc:${RACES[race].col}"><div class="eyebrow">Epilogue${first ? '' : ' · again'}</div><h1 class="h1 brush">The crown lets go</h1><p class="lore-p">${esc(ENDINGS[race])}</p><p class="fine">${first ? 'You have seen the ' + esc(RACES[race].n) + ' ending. Each race has its own.' : 'The Veil always knits itself back together. It will need you again.'}</p>${btn('enGo', 'Continue', 'btn-pri wide')}</div>`);
  on('enGo', () => ro(won)); return; } return ro(won); }; }
// ----- Lore Stone -----
function hubCodex(b) {
  P.seen = P.seen || {}; const tab = window.CODEX_TAB || 'world';
  const regs = Object.keys(REGION_LORE).filter(k => k !== 'threshold'), bosses = Object.keys(BOSS_BIO);
  const cnt = PROLOGUE.length + 4 + regs.length + bosses.length + FRAGMENTS.length, have = PROLOGUE.length + 1 + regs.filter(k => P.seen[k]).length + bosses.filter(k => P.defeated[k]).length + (P.frags || 0) + Object.keys(P.endings || {}).length;
  const tabs = [['world', 'World'], ['races', 'Peoples'], ['regions', 'Realms'], ['bosses', 'Souls'], ['frags', 'The Sundering']];
  let body = '';
  if (tab === 'world') body = PROLOGUE.map(([h, t]) => `<div class="card lorecard"><h3>${esc(h)}</h3><p class="lore-p small">${esc(t)}</p></div>`).join('') + Object.keys(ENDINGS).map(r => `<div class="card lorecard ${P.endings && P.endings[r] ? '' : 'locked'}"><h3>Ending · ${esc(RACES[r].n)}</h3><p class="lore-p small">${P.endings && P.endings[r] ? esc(ENDINGS[r]) : 'Defeat Aurelion as a ' + esc(RACES[r].n) + ' to read this.'}</p></div>`).join('');
  if (tab === 'races') body = Object.keys(RACE_LORE).map(r => `<div class="card lorecard" style="--rc:${RACES[r].col}"><h3>${esc(RACES[r].n)}</h3><p class="lore-p small">${r === P.race || SV.chars.some(c => c.race === r) ? esc(RACE_LORE[r]) : 'Create a ' + esc(RACES[r].n) + ' character to learn their story.'}</p></div>`).join('');
  if (tab === 'regions') body = regs.map(k => `<div class="card lorecard ${P.seen[k] ? '' : 'locked'}"><h3>${P.seen[k] ? esc(AREAS[k].n) : '???'}</h3><p class="lore-p small">${P.seen[k] ? esc(REGION_LORE[k]) : 'Visit this realm to learn about it.'}</p></div>`).join('');
  if (tab === 'bosses') body = bosses.map(k => `<div class="card lorecard ${P.defeated[k] ? '' : 'locked'}"><h3>${P.defeated[k] ? esc(BOSSES[k].n) + ' · <small>' + esc(BOSSES[k].t) + '</small>' : '???'}</h3><p class="lore-p small">${P.defeated[k] ? esc(BOSS_BIO[k]) : 'Defeat this soul to learn their story.'}</p></div>`).join('');
  if (tab === 'frags') body = FRAGMENTS.map((t, i) => `<div class="card lorecard ${i < (P.frags || 0) ? '' : 'locked'}"><p class="lore-p small">${i < (P.frags || 0) ? esc(t) : `Page ${i + 1}: not found yet. Pages turn up after bosses and in treasure.`}</p></div>`).join('');
  b.innerHTML = `<p class="quote" style="--rc:#9fe8ff">A stone that remembers everything the Veil forgot. ${have} of ${cnt} entries.</p><div class="chips">${tabs.map(([k, n]) => `<button class="chip ${tab === k ? 'on' : ''}" data-ct="${k}">${n}</button>`).join('')}</div>${body}`;
  onAll('[data-ct]', e => { window.CODEX_TAB = e.dataset.ct; openStation('codex'); });
}
// ----- Soul Level in the hub HUD -----
{ const hh = hubHUD; hubHUD = function (x, W, top) { hh(x, W, top); if (typeof migrateLevel === 'function') migrateLevel(); const w = 120, X = 14, Y = top + 40; x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(X, Y, w, 6); x.fillStyle = '#ffc24a'; x.fillRect(X, Y, w * (P.lvl >= LV_MAX ? 1 : P.xp / xpNeed(P.lvl)), 6);
  x.textAlign = 'left'; x.font = '700 10px "Chakra Petch", sans-serif'; x.fillStyle = '#ffd36b'; x.fillText(`Soul Lv ${P.lvl}`, X + w + 6, Y + 6); }; }
