// BLEACH: CONVERGENCE OF THE ABYSS — original story, set after the Thousand-Year Blood War.
// All dialogue is original writing. Canon characters appear in their own voices; the threat
// (Shikkoku Enra and the Four Shackles) is our own design.
//
// PREMISE
//   Two years after Yhwach fell, his sealed corpse holds the three worlds together as the new
//   linchpin. Something is wrong: the linchpin has begun to DREAM, and wherever the dream leaks, the
//   boundary between worlds thins. The Gates of Hell have started opening on their own.
//   Behind it is Shikkoku Enra, the First Condemned, who argued before the Soul King was ever
//   sealed that souls should not be sorted, judged or eaten. He was thrown into Hell for it. Now he
//   means to make the linchpin dream of a single world: no Soul Society, no Hueco Mundo, no Hell.
//   He calls it the Convergence. His four lieutenants are the Four Shackles.
//   The player carries a burning chain brand. Their arc is finding out why.
//
// FORMAT  (the director in story/director.js turns this data into camera shots)
//   scene  = { at, realm?, cast:[ids], hidden:[ids], set?:'muken', beats:[...] }
//   beat   = ['who', text, opts?]   who = cast id | 'me'; text = string | fn(ctx); {n} = player name
//          | ['cap', text]          a caption over an establishing shot
//          | { wide: true }         a two-shot / group wide shot
//          | { fx: 'crack'|'chains'|'flash'|'mono'|'monoOff'|'quake'|'gate', at?: who }
//          | { appear: id, fx? } | { leave: id, fx? } | { pose: [who, pose] }
//          | { if: fn(ctx), then: [...], else: [...] }
//          | { choice: { id, prompt, options: [{ text, tag, faction, locked: fn(ctx), hint, fx: {...effects}, reply: [...] }] } }
//   node   = { act, title, realm, at, brief, pre, post, fight?, next, merit, gate? }

export const R = (sr, q, h) => (c) => ({ soul_reaper: sr, quincy: q, hollow: h })[c.race] ?? sr;
export const F = (g, q, a) => (c) => ({ gotei: g, quincy: q, arrancar: a })[c.faction] ?? g;
const allyOf = { gotei: ['rukia', 'renji'], quincy: ['uryu', 'orihime'], arrancar: ['grimmjow', 'nel'] };
const RACE_ALLY = { soul_reaper: 'rukia', quincy: 'uryu', hollow: 'grimmjow' };
const fAlly = (c) => allyOf[c.faction || 'gotei'][0];

export const ACTS = [
  { n: 1, title: 'THE CHAIN-MARKED', kanji: '鎖の刻印', sub: 'Karakura Town · two years after the war' },
  { n: 2, title: 'THREE BANNERS', kanji: '三つの旗', sub: 'Every side has its own truth' },
  { n: 3, title: 'CONVERGENCE', kanji: '収束', sub: 'The gates of Hell stand open' },
];

// ====================================================================================
//                                     SCENES
// ====================================================================================
export const SCENES = {
  // ---------------------------------------------------------------- ACT I
  a1_open: { at: 'bridge', cast: ['ally'], hidden: ['ally', 'me'], opening: true, beats: [
    ['cap', 'Two years after the Thousand-Year Blood War.'],
    ['cap', 'The Soul King is gone. In his place, the sealed body of the Quincy who killed him holds the worlds together.'],
    ['cap', 'Something beneath that seal has begun to dream.'],
    { fx: 'gate', at: 'me' },
    { appear: 'ally' },
    ['ally', R('So you\'re the one the Thirteenth sent. {n}, right? I asked for a seated officer. They sent me a rookie with a brand-new Zanpakutō.',
      'You\'re late. I felt your Reishi gathering from across the river. Sloppy. Anyone could have tracked you.',
      'Tch. So you\'re the stray everyone in Hueco Mundo keeps whispering about. Figures. You look like you\'d break.')],
    ['me', R('Reporting for duty, Captain Kuchiki. I was told Karakura has a Hollow problem.', 'I came as soon as I felt it. The Hollows, Ishida. There are too many.', 'Who sent you to babysit me, Grimmjow?')],
    ['ally', R('"Problem" is generous. Sightings have tripled in a week, and they aren\'t only crawling out of Hueco Mundo.', 'Far too many. They\'re crossing faster than the Soul Reapers can purify them. And when the Soul Reapers fall behind, people die.', 'Nobody sends me anywhere. Something\'s dragging Hollows out of the desert by the hundreds. I want to know who has the nerve.')],
    { fx: 'crack' },
    ['ally', R('...Do you feel that? That isn\'t a Garganta. Something underneath this world is pulling at its seams.', 'That tear in the sky... it\'s red. Garganta aren\'t red.', 'Heh. Look at that sky. Whatever\'s on the other side of it is hungry.')],
    { pose: ['ally', 'guard'] },
    ['ally', R('Here they come. Show me what the Academy taught you, {n}.', 'Draw your bow. We\'ll find answers once the town is safe.', 'Kill whatever crawls out. Try to keep up.')],
  ] },

  a1_brand: { at: 'bridge', cast: ['ally', 'ichigo'], hidden: ['ichigo'], beats: [
    { fx: 'chains', at: 'me' },
    ['cap', 'A black chain lashed down out of the tear. It found {n}, and only {n}.'],
    ['me', 'Agh! My arm... it\'s burning!'],
    { fx: 'flash' },
    ['ally', R('That mark... a chain, branded into your soul. I have seen that shape only once, in the old Kidō Corps archives.', 'That is not a Hollow\'s wound. It\'s a seal. A brand. Who did this to you?', 'Hah? That stink... that\'s not Hollow. That\'s something worse.')],
    { appear: 'ichigo' },
    ['ichigo', 'Yo. Sorry I\'m late. Had a shift at the clinic.'],
    ['ally', R('Ichigo! You fool, you felt that too?', 'Kurosaki. Of course you felt it. Half of Karakura felt it.', 'Kurosaki. Tch. Thought I smelled orange.')],
    ['ichigo', 'Hard not to. The whole sky screamed.'],
    { wide: true },
    ['ichigo', 'Hey. You. {n}, right? Let me see that arm.'],
    ['ichigo', '...Yeah, that\'s not good. The last time I felt reiatsu like that, Hell was trying to drag a friend of mine back through its gate.'],
    ['ichigo', 'Hanamichi arcade. Something just like this is pooling under the roof. Let\'s go before people start getting hurt.'],
  ] },

  a1_arcade_pre: { at: 'arcade', cast: ['orihime', 'chad'], beats: [
    ['cap', 'Hanamichi Arcade. The shoppers can\'t see the Hollows, but they can feel the cold.'],
    ['orihime', 'Oh! You must be {n}! Kurosaki-kun told us you\'d come. I\'m Inoue Orihime, and this is Sado-kun!'],
    ['chad', '...Yo.'],
    ['orihime', 'Is that your arm? Oh no, it looks so sore. I can fix it! Probably! Shun Shun Rikka can reject almost anything...'],
    { fx: 'flash', at: 'me' },
    ['orihime', '...Huh? It won\'t... my shield slides right off it. Like it isn\'t really there. Like it\'s somewhere else.'],
    ['chad', 'Hollows. In the arcade. Lots of them.'],
    ['me', 'Then we deal with them first. My arm can wait.'],
    ['chad', 'Mu. ...I like this one.'],
  ] },
  a1_arcade_post: { at: 'arcade', cast: ['orihime', 'chad', 'ashina'], hidden: ['ashina'], beats: [
    { fx: 'chains', at: 'ashina' }, { appear: 'ashina' },
    ['ashina', 'So the brand found its way home.'],
    ['chad', 'Who are you?'],
    ['ashina', 'Ashina Kurōdo. Once Third Seat of the Ninth Division. Now the First of the Four Shackles.'],
    ['ashina', 'You. Brand-bearer. You carry Lord Enra\'s mark. Do you even know how long he has been waiting for you to wake up?'],
    { choice: { id: 'c_ashina1', prompt: 'Answer the Shackle', options: [
      { text: 'I don\'t know you, and I don\'t know Enra. Get out of this town.', tag: 'defiant', fx: { rep: { gotei: 1 } }, reply: [['ashina', 'Brave. They always are, at the beginning.']] },
      { text: 'Tell me what this mark is.', tag: 'curious', fx: { set: { asked_mark: true } }, reply: [['ashina', 'A key. And keys don\'t get to ask what the door is for.']] },
      { text: 'Say his name again and I\'ll cut it out of your throat.', tag: 'savage', fx: { rep: { arrancar: 1 } }, reply: [['ashina', 'Ha! There it is. The Hell in you.']] },
    ] } },
    ['ashina', 'When the sky goes black over Karakura, I will come for that arm. Run if you like.'],
    { leave: 'ashina', fx: 'chains' },
    ['orihime', 'He\'s gone. The air feels so heavy...'],
    ['chad', 'Urahara will know what that mark is.'],
  ] },

  a1_shop: { at: 'shop', cast: ['urahara', 'yoruichi', 'ichigo'], hidden: ['rukia', 'uryu', 'grimmjow', 'nel', 'renji'], extra: ['rukia', 'renji', 'uryu', 'grimmjow', 'nel'], beats: [
    ['cap', 'Urahara Shōten. Cheap candy out front. Everything else out back.'],
    ['urahara', 'Hello-o! Welcome, welcome! Mind the step, it bites. So! You must be the one with the very interesting arm.'],
    ['yoruichi', 'Stop showing off, Kisuke. The kid\'s been branded by something from the other side of a Hell gate. Tell them.'],
    ['urahara', 'Ah, Yoruichi-san, always spoiling my entrances. Very well.'],
    { pose: ['urahara', 'talk'] },
    ['urahara', 'Two years ago Yhwach fell. The worlds needed a new linchpin, so we sealed his body where the Soul King once sat. Ugly, effective, and very much asleep.'],
    ['urahara', 'Except it isn\'t asleep any more. It\'s dreaming. And where a god dreams, the walls between worlds turn soft. Garganta open without anyone opening them. Hell\'s gates creak.'],
    ['ichigo', 'And the chain on {n}\'s arm?'],
    ['urahara', 'That is a Togabito\'s brand. Hell marks what it owns.'],
    ['urahara', R('Here is the odd part. Your soul arrived in Soul Society thirty years after your body died. Thirty years nobody can account for. You were somewhere, {n}. I think you were down there.',
      'Here is the odd part. When Yhwach\'s Auswählen tore the power out of every impure Quincy, you should have died with them. Something anchored your soul. A chain, perhaps.',
      'Here is the odd part. Hollows who sinned in life go to Hell, and they do not come back. You did. You crawled out of a gate that should never have opened.')],
    ['me', R('Thirty years... I don\'t remember any of it.', 'Something kept me alive... and it wants something back.', 'I don\'t remember Hell. I remember being hungry.')],
    ['yoruichi', 'Whoever branded you wants you for something. And we have company. Three sets of footsteps, three very different reiatsu.'],
    { appear: 'rukia' }, { appear: 'renji' },
    ['rukia', 'Urahara. The Captain-Commander sends his regards, and an order. The brand-bearer is to come under Gotei 13 protection. Immediately.'],
    ['renji', 'No offence, but a Togabito brand running around the World of the Living is exactly the kind of thing we\'re supposed to stop.'],
    { appear: 'uryu' },
    ['uryu', '"Protection." Is that what Central 46 calls a cell these days?'],
    ['uryu', '{n}. The surviving Quincy have been hunted since the war ended. We know what it means to be the thing everyone fears. Come with us, and nobody will put you in a cage.'],
    { appear: 'grimmjow' }, { appear: 'nel' },
    ['grimmjow', 'Heh. Look at all of you, fighting over the new toy.'],
    ['nel', 'Grimmjow, be polite. {n}... Hueco Mundo is losing its people to those chains. Arrancar are vanishing from Las Noches every night. Whatever marked you is hunting us too.'],
    ['grimmjow', 'Come to Hueco Mundo. Nobody there will tell you what you\'re allowed to be.'],
    ['urahara', 'Oh my. Three invitations and only one guest. Well, {n}? The floor is yours. Do mind the candy.'],
    { choice: { id: 'c_allegiance', prompt: 'Choose your allegiance', options: [
      { text: 'The Gotei 13. If something is breaking the worlds, the Gotei is meant to hold them together.', faction: 'gotei', tag: 'GOTEI 13',
        fx: { faction: 'gotei', allies: ['rukia', 'renji'], trust: { gotei: 1 } },
        reply: [['rukia', 'A sound choice. Don\'t make me regret vouching for you to the Captain-Commander.'], ['uryu', '...Fine. When they turn on you, remember who offered you a door.'], ['grimmjow', 'Tch. Boring.']] },
      { text: 'The Quincy remnants. I know what it\'s like to be hunted.', faction: 'quincy', tag: 'QUINCY',
        fx: { faction: 'quincy', allies: ['uryu', 'orihime'], trust: { quincy: 1 } },
        reply: [['uryu', 'Good. We leave tonight. Inoue-san has agreed to come. She insists someone has to feed us.'], ['rukia', 'Ishida, if this goes wrong, Seireitei will hold you responsible.'], ['uryu', 'Seireitei holds me responsible for the weather, Kuchiki-san.']] },
      { text: 'The Arrancar. Hueco Mundo is losing its people. I\'ll help them hunt.', faction: 'arrancar', tag: 'ARRANCAR',
        fx: { faction: 'arrancar', allies: ['grimmjow', 'nel'], trust: { arrancar: 1 } },
        reply: [['grimmjow', 'Ha! Finally, someone with guts.'], ['nel', 'Thank you. We won\'t forget this.'], ['renji', 'You\'re going with HIM? Oi, Rukia, say something.'], ['rukia', 'It is their choice, Renji. We will be watching.']] },
    ] } },
    ['urahara', 'Wonderful. Then let\'s talk about the very large Menos currently climbing out of the sky above the station.'],
    ['ichigo', 'Seriously? Again?'],
  ] },

  a1_station_pre: { at: 'station', cast: ['fally', 'ichigo'], beats: [
    ['cap', 'Karakura Station. Every train has stopped. Above the tracks, the sky is splitting.'],
    ['fally', F('Captain\'s orders: no civilian casualties. Renji, take the platforms. {n}, with me.', 'Gillian-class, but the reiatsu is wrong. It\'s been fed. Stay behind it and aim for the mask.', 'A Menos that size used to be food back home. Let\'s see if it still tastes the same.')],
    ['ichigo', 'I\'ll keep the little ones off you. Go.'],
  ] },
  a1_station_post: { at: 'station', cast: ['fally', 'ichigo', 'ashina'], hidden: ['ashina'], beats: [
    { fx: 'chains', at: 'ashina' }, { appear: 'ashina' },
    ['ashina', 'Well fought. That one carried three hundred stolen souls in its belly. Now they\'re free, and they\'ll fall straight into Hell where they belong.'],
    ['ichigo', 'You\'re feeding Hell on purpose.'],
    ['ashina', 'I\'m filling it. Lord Enra needs it full.'],
    ['ashina', 'Tonight is the Night of Chains, Kurosaki. Every gate under this town opens at once, and the brand-bearer walks through one of them, willing or not.'],
    { leave: 'ashina', fx: 'chains' },
    ['fally', F('Downtown. We hold the centre of the town or we lose all of it.', 'Downtown. If the gates open there, the whole town is gone.', 'Downtown, then. Let\'s go and break his chains.')],
  ] },

  a1_night_pre: { at: 'hub', cast: ['fally', 'ichigo', 'kenpachi'], hidden: ['kenpachi'], beats: [
    { fx: 'mono' },
    ['cap', 'The Night of Chains.'],
    ['cap', 'Black links rise out of the asphalt, hundreds of them, swaying like reeds.'],
    { fx: 'monoOff' },
    ['ichigo', 'This is bad. These chains are anchored to something way, way down.'],
    { fx: 'quake' }, { appear: 'kenpachi' },
    ['kenpachi', 'Oi, oi. Nobody told me there was a party.'],
    ['ichigo', 'Kenpachi?! What are you doing in Karakura?'],
    ['kenpachi', 'Kyōraku said "observe." I observed. Now I\'m bored.'],
    ['kenpachi', 'You. The one with the chain. They say something from Hell wants you real bad. That makes you interesting.'],
    ['kenpachi', 'Go on. Kill the one in charge. I\'ll take whatever crawls out after.'],
  ] },
  a1_night_post: { at: 'hub', cast: ['fally', 'ichigo', 'ashina'], beats: [
    { pose: ['ashina', 'down'] },
    ['ashina', 'Heh... you\'re stronger than the brand should allow. Perhaps he chose well after all.'],
    ['fally', F('It\'s over, Ashina. You\'ll answer to the Gotei for this.', 'Give up. Your gates are closing.', 'You\'re finished. Your chains are snapping like threads.')],
    ['ashina', 'Over? I deserted the Ninth Division because I saw what the Soul Society does to souls it can\'t sort. Enra showed me another way. You will see it too.'],
    { choice: { id: 'c_ashina_fate', prompt: 'Ashina lies broken at your feet', options: [
      { text: 'Spare him. He knows the enemy. I want answers more than I want blood.', tag: 'MERCY', fx: { set: { ashina_spared: true }, trust: { gotei: 1, quincy: 1, arrancar: 1 } },
        reply: [['ashina', '...You would let me live? He said you would be cruel. He said everyone is, in the end.'], ['ashina', 'Then hear this. There are four of us, the Four Shackles. And Enra is not trying to destroy the worlds. He is trying to make the linchpin dream of ONE world.'],
          ['ashina', 'If you want the rest, ask the one person who has stood where the Soul King sat and lived. Ask the prisoner in Muken.'], ['ichigo', '...Aizen.']] },
      { text: 'End it. He\'d have dragged half the town into Hell.', tag: 'JUDGEMENT', fx: { set: { ashina_executed: true }, rep: { gotei: 1, arrancar: 1 }, merit: 40 },
        reply: [{ fx: 'flash' }, ['cap', 'The blade fell. Ashina\'s soul did not scatter into reishi. The chains caught it and pulled it down.'], { fx: 'chains', at: 'ashina' }, { leave: 'ashina' },
          ['enra', 'Thank you, little key. Every soul you send me is another stone in my gate.'], ['ichigo', 'That voice... where is it coming from?'], ['me', 'From inside the brand.']] },
    ] } },
  ] },
  a1_epilogue: { at: 'hub', cast: ['fally', 'ichigo', 'urahara'], beats: [
    ['cap', 'Dawn came grey over Karakura. The chains sank back into the earth. Not gone, only sleeping.'],
    ['urahara', 'Well! The town is still here, and so are we. Two out of two. A good night.'],
    ['urahara', 'But the gates opened because someone was standing on the other side and pushing. Enra, the First Condemned. I\'d hoped that name had stayed a story.'],
    ['ichigo', 'You know him?'],
    ['urahara', 'I know OF him. Before Yamamoto founded the Gotei, a man argued that souls should not be sorted at all. No Soul Society, no Hueco Mundo, no Hell. They threw him into the deepest pit there was, for the crime of saying so out loud.'],
    ['fally', F('Then the Gotei must hear this. The Captain-Commander will want you in Seireitei, {n}. Now.', 'The remnants are gathering in the old Wandenreich outposts in Hueco Mundo. We should go to them before the Gotei comes looking.', 'Las Noches. Nel says three more Arrancar vanished tonight. We go home.')],
    ['me', 'Then let\'s go. Whatever this brand is, I\'m done letting it decide for me.'],
  ] },

  // ---------------------------------------------------------------- ACT II (per faction)
  a2_gotei_brief: { at: 'plaza', realm: 'soul', cast: ['kyoraku', 'toshiro', 'byakuya', 'rukia'], beats: [
    ['cap', 'Seireitei. First Division barracks.'],
    ['kyoraku', 'Ah, so you\'re our brand-bearer. Sit, sit. Would you like tea? Nanao says I\'m not allowed sake before noon.'],
    ['toshiro', 'Captain-Commander. The report.'],
    ['kyoraku', 'Right, right. Hitsugaya-kun is all business. Go on.'],
    ['toshiro', 'Three Hell gates opened in the Rukongai last night. Witnesses saw a Quincy at every one of them. A woman in a Sternritter cloak.'],
    ['byakuya', 'Central 46 has ruled already. The Quincy remnants are to be found and brought to heel. All of them.'],
    ['rukia', 'Brother, Ishida fought beside us in the war. Every one of us owes him.'],
    ['byakuya', 'Debt is not innocence, Rukia.'],
    ['kyoraku', 'And there it is. Central 46 wants a strike force at the Quincy hideouts in Hueco Mundo. Hitsugaya-kun thinks the witnesses saw what someone wanted them to see.'],
    ['kyoraku', 'I am a lazy old man, {n}, and I would rather not choose. So I\'ll let you. You\'re the one the enemy wants. It might as well be you who decides where we strike.'],
  ] },
  a2_quincy_brief: { at: 'ribs', realm: 'hueco', cast: ['uryu', 'orihime'], beats: [
    ['cap', 'Hueco Mundo. A broken Wandenreich outpost, half-swallowed by sand.'],
    ['uryu', 'Welcome to what\'s left of us. Forty Quincy, two working bows, and a lot of pride.'],
    ['orihime', 'I made curry! Red bean curry with a little wasabi. For morale!'],
    ['uryu', '...Thank you, Inoue-san. Truly.'],
    ['uryu', 'Here is our problem. Something is devouring Quincy souls. Ours, the ones that went to Hueco Mundo after the war. We\'ve found the tracks. They belong to a Hollow. A big one, with a crown of bone.'],
    ['uryu', 'The elders want to strike Las Noches. They say the Arrancar are hiding it. Grimmjow would never hide anything. He\'d brag.'],
    ['orihime', 'But if we attack the Arrancar, they\'ll attack us back, and then everyone\'s hurt and nobody\'s happy!'],
    ['uryu', 'The elders will follow you, {n}. You\'re the brand-bearer. Apparently that makes you a prophecy. I hate prophecies.'],
  ] },
  a2_arrancar_brief: { at: 'citadelGate', realm: 'hueco', cast: ['grimmjow', 'nel'], beats: [
    ['cap', 'Las Noches. The white fortress stands half-empty under an eternal moon.'],
    ['nel', 'Thirty-one Arrancar gone in a month. And last night... Harribel.'],
    ['grimmjow', 'The Queen of Hueco Mundo dragged off in chains, and nobody saw a thing. That\'s not a Hollow\'s work. That\'s a Soul Reaper\'s.'],
    ['nel', 'We found this at the gate. A Ninth Division armband, burned black.'],
    ['grimmjow', 'I say we go to Soul Society and take her back. Tear the Rukongai apart until they give her up.'],
    ['nel', 'And if they didn\'t take her? We\'d start the war that whoever did is hoping for.'],
    ['grimmjow', 'Tch. Fine. Let the new blood decide. {n}. Do we hit the Soul Reapers, or not?'],
  ] },

  // decision point 2: obey (strike the other faction) or defy (hunt the truth)
  a2_decide: { at: 'here', cast: ['fally'], beats: [
    { choice: { id: 'c_strike', prompt: 'Where do you strike?', options: [
      { text: F('Follow Central 46. Strike the Quincy hideout.', 'Follow the elders. Strike Las Noches.', 'Follow Grimmjow. Strike the Rukongai.'), tag: 'OBEY',
        fx: { set: { obeyed: true }, rep: { gotei: 0 }, merit: 60 }, reply: [['fally', F('Then we move at dusk. I hope Central 46 is right.', 'So be it. Pride before peace. I hope we\'re right.', 'HA! Now we\'re talking.')]] },
      { text: F('Something is staging this. Find the woman in the Sternritter cloak.', 'The crowned Hollow is the real enemy. Hunt it, not the Arrancar.', 'A burned armband is a message, not proof. Find who sent it.'), tag: 'DEFY',
        fx: { set: { defied: true } }, reply: [['fally', F('Hitsugaya will want to come. Quietly.', 'Thank you. I needed someone to say it out loud.', 'Tch... fine. But if you\'re wrong, I\'m hitting someone.')]] },
    ] } },
  ] },

  a2_obey_pre: { at: 'here', cast: ['fally', 'rival'], beats: [
    ['rival', F('{n}. So the Gotei sent you to do its dirty work.', 'So the Quincy finally came. I\'m disappointed, {n}.', 'Arrancar in the Rukongai. You know I can\'t let you through.')],
    ['me', 'I\'m sorry. This is how it has to be.'],
    ['rival', F('Then I\'ll have to show you the Quincy don\'t break so easily.', 'Then let\'s see if your blade is as heavy as your conscience.', 'Then I\'ll stop you here. Roar, Zabimaru!')],
  ] },
  a2_obey_post: { at: 'here', cast: ['fally', 'rival', 'gerhild'], hidden: ['gerhild'], beats: [
    { appear: 'gerhild', fx: 'chains' },
    ['gerhild', 'Wonderful. Every blow you strike between yourselves is a gift. Hell thanks you.'],
    ['rival', '...So that\'s who opened the gates. We were set against each other.'],
    ['gerhild', 'Gerhild Sanft, the Second Shackle. Remember the name, Quincy. Your Emperor left me to rot. Enra did not.'],
    { leave: 'gerhild', fx: 'chains' },
    ['fally', 'We were played. All of us.'],
    ['cap', 'The strike was a victory on paper. Across the worlds, trust between the factions began to rot.'],
  ] },
  a2_defy_pre: { at: 'here', cast: ['fally', 'boss'], hidden: ['boss'], beats: [
    ['cap', 'The trail ended where the sand turned black.'],
    { appear: 'boss', fx: 'chains' },
    ['boss', F('Clever, brand-bearer. The Soul Reapers were meant to burn the Quincy for me.', 'Clever little Quincy. You were meant to blame the Arrancar.', 'You didn\'t take the bait. How disappointing.')],
    ['boss', F('Gerhild Sanft, the Second Shackle. I opened their gates in my old cloak. Fitting, don\'t you think?', 'Calavera Negra, the Third Shackle. Their souls were delicious, but yours will be better.', 'Calavera Negra, the Third Shackle. Your Queen is a fine meal. I\'ve been saving her.')],
  ] },
  a2_defy_post: { at: 'here', cast: ['fally', 'friend'], beats: [
    ['friend', F('Toshiro\'s report reached the Captain-Commander. The Quincy are cleared. Ishida sends his thanks... in his own way.', 'The Arrancar heard what you did. Grimmjow says you\'re "less useless than most Quincy." I think that\'s a compliment.', 'Harribel is alive. She\'s weak, but alive. The Gotei sent a healer. Grimmjow nearly cried. Don\'t tell him I said that.')],
    ['fally', 'For the first time since the war, the three sides are talking. Because of you.'],
  ] },

  a2_muken: { at: 'here', set: 'muken', cast: ['aizen'], beats: [
    { fx: 'mono' },
    ['cap', 'Muken. The deepest prison beneath the Central Great Underground Prison.'],
    ['cap', 'Time does not move here. One prisoner sits in the dark, bound in seals, and smiles as you arrive.'],
    { fx: 'monoOff' },
    ['aizen', 'Ah. The brand-bearer. I wondered how long it would take them to send you to me.'],
    ['me', 'You know what this mark is.'],
    ['aizen', 'I know what YOU are. That is a more interesting question.'],
    ['aizen', 'You were not dragged back out of Hell, {n}. You were sent. Enra reached up out of the pit and placed you among the living, and he left a hook in your soul.'],
    ['aizen', 'The linchpin dreams. Enra cannot touch the dream from Hell, but a soul that belongs to both worlds can walk into it. You are not his prisoner. You are his key.'],
    ['me', 'Then I\'ll break the key.'],
    ['aizen', 'Will you? Or will you listen to him first? Enra is not a madman. He looked at the system the Soul King\'s sacrifice built, the sorting, the hunger, the chains, and called it what it is. I once did the same.'],
    ['aizen', 'I can teach you to read the brand. To hear him when he speaks, and to borrow his strength without being leashed by it. In return I ask only one thing. Remember who opened the door.'],
    { choice: { id: 'c_aizen', prompt: 'Aizen\'s offer', options: [
      { text: 'Teach me. If Enra uses me, I\'ll use him right back.', tag: 'ACCEPT', fx: { set: { aizen_pact: true } },
        reply: [{ fx: 'flash' }, ['aizen', 'Good. Close your eyes. Hear the chain.'], ['cap', 'For one moment, {n} heard the dream itself: a single world, quiet, without hunger.'], ['aizen', 'There. Now you can hold the brand instead of the other way around. We will speak again, I think.']] },
      { text: 'I\'ve seen what your help costs. No.', tag: 'REFUSE', fx: { set: { aizen_refused: true }, trust: { gotei: 1 } },
        reply: [['aizen', 'A sensible answer. Dull, but sensible.'], ['aizen', 'When you stand before Enra and he offers you the same thing, I hope you remember that you refused me first.']] },
    ] } },
  ] },

  a2_haschwalth_pre: { at: 'here', cast: ['fally', 'haschwalth'], hidden: ['haschwalth'], beats: [
    { fx: 'quake' },
    ['cap', 'The sky split open, and a fourth Shackle stepped out of it.'],
    { appear: 'haschwalth', fx: 'chains' },
    ['haschwalth', 'Brand-bearer. I am Jugram Haschwalth. I died at His Majesty\'s side, and Hell caught me as I fell.'],
    ['haschwalth', 'Enra offered me a balance to keep. A world without sides. I have weighed it and found it fair.'],
    ['fally', F('Haschwalth... the Grandmaster himself. Stay sharp.', 'Haschwalth?! Then the elders were right to fear the past.', 'The Emperor\'s shadow. Heh. Never got to fight this one.')],
    ['haschwalth', 'The Balance. Whatever misfortune I suffer, I give to you.'],
  ] },
  a2_haschwalth_post: { at: 'here', cast: ['fally', 'haschwalth'], beats: [
    ['haschwalth', '...So the scales tip toward you. Interesting.'],
    ['haschwalth', 'Listen. Enra has opened the Great Gate beneath Karakura. When it is fully open, the linchpin will dream his dream, and it will come true.'],
    ['haschwalth', 'I kept the balance for a man who did not deserve it. Do better than I did.'],
    { leave: 'haschwalth' },
    ['cap', 'End of Act II.'],
  ] },

  // ---------------------------------------------------------------- ACT III
  a3_gate: { at: 'hell', realm: 'karakura', cast: ['ichigo', 'rukia', 'uryu', 'grimmjow', 'urahara'], beats: [
    ['cap', 'The Great Gate of Hell, risen from the earth at the edge of Karakura.'],
    { if: (c) => c.flags.defied, then: [
      ['ichigo', 'Look at us. Soul Reapers, Quincy and Arrancar, all standing at the same gate. Never thought I\'d see it.'],
      ['grimmjow', 'Don\'t get sentimental, Kurosaki. I\'m only here because Hell owes me a fight.'],
      ['uryu', 'For once we agree, Grimmjow.'],
    ], else: [
      ['ichigo', 'This is all of us? After everything that happened in Hueco Mundo...'],
      ['uryu', 'Some wounds don\'t close because Hell is knocking, Kurosaki.'],
      ['grimmjow', 'Tch. I\'m here for Enra. Not for any of you.'],
    ] },
    ['urahara', 'I can hold the gate open for an hour. After that, whoever is still inside stays inside.'],
    ['rukia', '{n}. Whatever he says to you down there, remember who you came with.'],
  ] },
  a3_shackle_pre: { at: 'here', realm: 'hell', cast: ['fally', 'boss'], hidden: ['boss'], beats: [
    { appear: 'boss', fx: 'chains' },
    { if: (c) => c.flags.ashina_executed, then: [['boss', 'Remember me, brand-bearer? You sent me here. Hell has been... generous.']],
      else: [['boss', 'The last Shackle. You won\'t reach him.']] },
  ] },
  a3_enra_pre: { at: 'here', realm: 'hell', cast: ['enra', 'fally', 'ally2'], hidden: ['enra'], beats: [
    ['cap', 'The heart of Hell. A throne made of every chain ever forged.'],
    { appear: 'enra', fx: 'chains' },
    ['enra', 'At last. Come closer, {n}. I have watched you through that brand since the day I set you free.'],
    ['enra', 'Do you know what the worlds are? A machine for sorting the dead. The worthy go up, the hungry go out, the sinners come down here. And at the centre, a god nailed in place so that the machine keeps turning.'],
    ['enra', 'I don\'t want to rule it. I want to switch it off. One world. No judgement. No hunger. No chains.'],
    ['me', 'And everyone who lives in those worlds now?'],
    ['enra', 'Will wake up in a better one. Stand aside, or stand with me. Either way, the key comes home.'],
    { if: (c) => c.flags.aizen_pact, then: [['enra', 'Ah... I can smell Aizen on your brand. He taught you to hold it. Clever man. It won\'t be enough.']] },
  ] },
  a3_final: { at: 'here', realm: 'hell', cast: ['enra', 'fally', 'ally2'], beats: [
    { pose: ['enra', 'down'] },
    ['enra', 'Hah... so the key turns on its own...'],
    ['cap', 'The brand blazed. Through it, {n} could feel the linchpin\'s dream, vast and unfinished, waiting for someone to finish it.'],
    { choice: { id: 'c_ending', prompt: 'The dream waits', options: [
      { text: 'Seal Hell. Chain the gates shut, and Enra with them.', tag: 'SEAL', fx: { set: { ending: 'seal' } } },
      { text: 'Take the linchpin\'s place. Let the dream be mine, so it stays quiet forever.', tag: 'PILLAR', fx: { set: { ending: 'pillar' } } },
      { text: 'Finish Enra\'s dream. One world, without chains.', tag: 'CONVERGE', locked: (c) => !(c.flags.aizen_pact || c.flags.obeyed), hint: 'Requires Aizen\'s pact, or a path of obedience', fx: { set: { ending: 'converge' } } },
      { text: 'Rewrite it together. Three races, one balance. No god nailed in place.', tag: 'BALANCE', locked: (c) => !(c.flags.defied && (c.flags.ashina_spared || (c.trust.gotei + c.trust.quincy + c.trust.arrancar) >= 4)), hint: 'Requires defying the strike, plus sparing Ashina or winning wide trust', fx: { set: { ending: 'balance' } } },
    ] } },
  ] },
  end_seal: { at: 'here', cast: ['rukia', 'ichigo'], ending: 'seal', beats: [
    { fx: 'flash' },
    ['cap', 'ENDING: THE CHAINS HOLD'],
    ['cap', 'The gates of Hell slammed shut, and Enra\'s voice went silent beneath ten thousand links.'],
    ['rukia', 'You did it. The Gotei will build a new seal on top of the old one, and nobody will speak of this again.'],
    ['ichigo', 'Same as always. We patch it, and we wait for the next crack.'],
    ['cap', 'The machine kept turning. Somewhere below, something began to dream again.'],
  ] },
  end_pillar: { at: 'here', cast: ['ichigo', 'urahara'], ending: 'pillar', beats: [
    { fx: 'flash' },
    ['cap', 'ENDING: THE NEW PILLAR'],
    ['cap', '{n} walked into the dream and did not walk out. The linchpin stopped dreaming of anything but quiet.'],
    ['urahara', 'Brave. Terribly, stupidly brave. The worlds are stable for a thousand years, give or take.'],
    ['ichigo', '...Then in a thousand years, I\'ll go get them back.'],
  ] },
  end_converge: { at: 'here', cast: ['enra', 'aizen'], ending: 'converge', beats: [
    { fx: 'mono' },
    ['cap', 'ENDING: WORLD WITHOUT DEATH'],
    ['cap', 'The walls came down. Soul Society, Hueco Mundo and Hell poured into one grey sky.'],
    ['enra', 'Look. No judgement. No hunger. Is it not beautiful?'],
    ['aizen', 'Beautiful, and entirely unguarded. Thank you, {n}. I did say to remember who opened the door.'],
    ['cap', 'In the new world, the first new god had already chosen a throne.'],
  ] },
  end_balance: { at: 'here', cast: ['ichigo', 'uryu', 'grimmjow', 'rukia'], ending: 'balance', beats: [
    { fx: 'flash' },
    ['cap', 'ENDING: THE BALANCE OF SOULS'],
    ['cap', 'Soul Reaper, Quincy and Hollow reiatsu flowed into the linchpin together. No single god, no single race. Three.'],
    ['uryu', 'The cycle still turns, but nobody is nailed to the centre any more. Nobody is sacrificed.'],
    ['grimmjow', 'And Hell?'],
    ['rukia', 'Hell keeps its sinners. But it judges them now. It doesn\'t just swallow them.'],
    ['ichigo', 'Not bad, {n}. Not bad at all.'],
    ['cap', 'For the first time in a million years, the worlds were held together by a promise instead of a corpse.'],
  ] },
};

// ====================================================================================
//                                   NODES (missions)
// ====================================================================================
// `fight.boss` uses a cast id for a story boss (spawned as a humanoid boss with that look).
// `next` may be a function of ctx for branching. `who` remaps scene roles: ally, fally, rival, boss, friend, ally2.
const W = (text, ...spawn) => ({ text, spawn });
export const NODES = {
  // ------------------------------------------------ ACT I
  a1_open: { act: 1, chapter: 1, title: 'Tear over the river', realm: 'karakura', at: 'bridge', brief: 'Hollows are breaking through the sky. Purify them.', tutorial: true,
    pre: 'a1_open', post: 'a1_brand', merit: 20,
    fight: { waves: [W('Hollows are breaking through the sky. Purify them.', ['grunt', 4]), W('More are coming, and an Adjuchas leads them.', ['grunt', 3], ['adjuchas', 2])] },
    next: 'a1_arcade' },
  a1_arcade: { act: 1, chapter: 2, title: 'Shadows in Hanamichi', realm: 'karakura', at: 'arcade', brief: 'Meet Ichigo\'s friends at the arcade. Something is feeding there.', pre: 'a1_arcade_pre', post: 'a1_arcade_post', merit: 30,
    fight: { waves: [W('Hollows are feeding on the arcade crowd.', ['grunt', 3], ['adjuchas', 1]), W('Chain-bound Hollows drop from the roof!', ['adjuchas', 2], ['brute', 1])] },
    next: 'a1_shop' },
  a1_shop: { act: 1, chapter: 3, title: 'Urahara Shōten', realm: 'karakura', at: 'shop', brief: 'Take your branded arm to the candy shop by the river. Urahara will know.', pre: 'a1_shop', merit: 20, sceneOnly: true, next: 'a1_station' },
  a1_station: { act: 1, chapter: 4, title: 'Menos at the station', realm: 'karakura', at: 'station', brief: 'A fed Menos is pushing through above the tracks.', pre: 'a1_station_pre', post: 'a1_station_post', merit: 40,
    fight: { waves: [W('The sky tears open: a Menos Grande!', ['menos', 1], ['grunt', 2]), W('Chain-bound Hollows swarm the platforms.', ['adjuchas', 2], ['grunt', 2])] },
    next: 'a1_night' },
  a1_night: { act: 1, chapter: 5, title: 'Night of Chains', realm: 'karakura', at: 'hub', brief: 'The sky over Karakura is black. Stop Ashina downtown.', pre: 'a1_night_pre', post: 'a1_night_post', merit: 80, checkpoint: true,
    fight: { waves: [W('Black chains burst from the asphalt!', ['grunt', 4], ['adjuchas', 2]), W('Ashina Kurōdo descends. The First Shackle!', ['adjuchas', 1])],
      boss: { cast: 'ashina', type: 'espada', hp: 5200, title: 'FIRST SHACKLE · THE DESERTER', kanji: '第一の鎖' } },
    next: 'a1_end' },
  a1_end: { act: 1, chapter: 6, title: 'Dawn over Karakura', realm: 'karakura', at: 'hub', auto: true, pre: 'a1_epilogue', merit: 40, actEnd: 1,
    next: (c) => 'a2_' + (c.faction || 'gotei') + '_brief' },

  // ------------------------------------------------ ACT II
  a2_gotei_brief: { act: 2, chapter: 1, title: 'The Captain-Commander', realm: 'soul', at: 'plaza', brief: 'Report to Captain-Commander Kyōraku in Seireitei.', pre: 'a2_gotei_brief', sceneOnly: true, merit: 30, then: 'a2_decide', next: (c) => c.flags.obeyed ? 'a2_obey' : 'a2_defy' },
  a2_quincy_brief: { act: 2, chapter: 1, title: 'The Last Archers', realm: 'hueco', at: 'ribs', brief: 'Find the Quincy remnants in the Wandenreich ruins of Hueco Mundo.', pre: 'a2_quincy_brief', sceneOnly: true, merit: 30, then: 'a2_decide', next: (c) => c.flags.obeyed ? 'a2_obey' : 'a2_defy' },
  a2_arrancar_brief: { act: 2, chapter: 1, title: 'The Empty Throne', realm: 'hueco', at: 'citadelGate', brief: 'Return to Las Noches with Grimmjow and Nel.', pre: 'a2_arrancar_brief', sceneOnly: true, merit: 30, then: 'a2_decide', next: (c) => c.flags.obeyed ? 'a2_obey' : 'a2_defy' },
  // OBEY: fight a canon character from the wronged faction
  a2_obey: { act: 2, chapter: 2, title: (c) => F('Strike on the Quincy', 'Strike on Las Noches', 'Raid on the Rukongai')(c), realm: (c) => F('hueco', 'hueco', 'soul')(c), at: (c) => F('ribs', 'citadelGate', 'village')(c),
    brief: (c) => F('Central 46 wants the Quincy hideout broken.', 'The elders march on Las Noches.', 'Grimmjow wants Harribel back, whatever it costs.')(c),
    roles: { rival: (c) => F('uryu', 'nel', 'renji')(c) }, pre: 'a2_obey_pre', post: 'a2_obey_post', merit: 90, checkpoint: true,
    fight: { waves: [(c) => W('Defenders hold the line.', ...F([['arrancar', 2, { name: 'Quincy Soldat' }]], [['arrancar', 2]], [['arrancar', 2, { name: 'Gotei Officer', rogue: true }]])(c))],
      boss: { cast: (c) => F('uryu', 'nel', 'renji')(c), type: 'espada', hp: 6200, title: (c) => F('THE LAST QUINCY', 'TERCERA ESPADA', 'LIEUTENANT · 6TH DIVISION')(c) } },
    after: (c) => { const wronged = F('quincy', 'arrancar', 'gotei')(c); c.trust[wronged] -= 2; },
    next: 'a2_muken' },
  // DEFY: unmask a Shackle
  a2_defy: { act: 2, chapter: 2, title: (c) => F('The Woman in the Cloak', 'The Crowned Hollow', 'The Burned Armband')(c), realm: (c) => F('soul', 'hueco', 'hueco')(c), at: (c) => F('village', 'grove', 'grove')(c),
    brief: (c) => F('Track the false Quincy to the outer Rukongai with Hitsugaya.', 'Hunt the crowned Hollow through the quartz groves.', 'Follow the trail of the burned armband into the groves.')(c),
    roles: { boss: (c) => F('gerhild', 'calavera', 'calavera')(c), friend: (c) => F('rukia', 'uryu', 'nel')(c) }, pre: 'a2_defy_pre', post: 'a2_defy_post', merit: 70, checkpoint: true,
    fight: { waves: [W('Chain-bound sinners guard the trail.', ['grunt', 3], ['adjuchas', 2])],
      boss: { cast: (c) => F('gerhild', 'calavera', 'calavera')(c), type: 'espada', hp: 6600, title: (c) => F('SECOND SHACKLE · THE UNFORGIVEN', 'THIRD SHACKLE · THE HUNGERING CROWN', 'THIRD SHACKLE · THE HUNGERING CROWN')(c) } },
    after: (c) => { c.trust.gotei++; c.trust.quincy++; c.trust.arrancar++; c.flags['beat_' + F('gerhild', 'calavera', 'calavera')(c)] = true; },
    next: 'a2_muken' },
  a2_muken: { act: 2, chapter: 3, title: 'The Prisoner of Muken', realm: 'soul', at: 'plaza', brief: (c) => F('Kyōraku has granted you an audience in Muken.', 'Urahara has smuggled open a path into Muken. Go to Seireitei.', 'Aizen has been calling to you in your dreams. Go to Seireitei.')(c),
    pre: 'a2_muken', sceneOnly: true, merit: 40, next: 'a2_haschwalth' },
  a2_haschwalth: { act: 2, chapter: 4, title: 'The Fourth Shackle', realm: 'karakura', at: 'school', brief: 'A fourth Shackle has torn open the sky over Karakura High.', pre: 'a2_haschwalth_pre', post: 'a2_haschwalth_post', merit: 120, checkpoint: true, actEnd: 2,
    fight: { waves: [W('Sternritter shades pour from the tear.', ['arrancar', 2, { name: 'Shade Soldat' }], ['adjuchas', 2])],
      boss: { cast: 'haschwalth', type: 'espada', hp: 8200, title: 'FOURTH SHACKLE · THE BALANCE', kanji: '第四の鎖' } },
    next: 'a3_gate' },

  // ------------------------------------------------ ACT III
  a3_gate: { act: 3, chapter: 1, title: 'The Great Gate', realm: 'karakura', at: 'hell', brief: 'Everyone is gathering at the Great Gate of Hell.', pre: 'a3_gate', sceneOnly: true, merit: 30, gate: 'hell', next: 'a3_descent' },
  a3_descent: { act: 3, chapter: 2, title: 'Sinners at the chains', realm: 'hell', at: 'front', brief: 'Fight through the damned.', merit: 60,
    fight: { waves: [W('Sinners claw at their chains.', ['grunt', 4], ['adjuchas', 2]), W('A Togabito breaks loose!', ['togabito', 1])] }, next: 'a3_shackle' },
  a3_shackle: { act: 3, chapter: 3, title: 'The Last Shackle', realm: 'hell', at: 'gate', brief: 'The last Shackle guards the road to the throne.',
    roles: { boss: (c) => c.flags.ashina_executed ? 'ashina' : c.flags.beat_gerhild ? 'calavera' : 'gerhild' }, pre: 'a3_shackle_pre', merit: 100, checkpoint: true,
    fight: { waves: [], boss: { cast: (c) => c.flags.ashina_executed ? 'ashina' : c.flags.beat_gerhild ? 'calavera' : 'gerhild', type: 'espada', hp: (c) => c.flags.ashina_executed ? 9000 : 7600, title: (c) => c.flags.ashina_executed ? 'ASHINA UNBOUND' : 'THE LAST SHACKLE' } },
    next: 'a3_enra' },
  a3_enra: { act: 3, chapter: 4, title: 'The First Condemned', realm: 'hell', at: 'gate', brief: 'Face Shikkoku Enra on his throne of chains.', roles: { ally2: (c) => c.flags.ashina_spared ? 'ashina' : 'ichigo' },
    pre: 'a3_enra_pre', post: 'a3_final', merit: 200, checkpoint: true, final: true,
    fight: { waves: [], boss: { cast: 'enra', type: 'espada', hp: (c) => c.flags.ashina_executed ? 14000 : 11000, title: 'THE FIRST CONDEMNED', kanji: '漆黒閻羅' } },
    next: (c) => 'end_' + (c.flags.ending || 'seal') },
  end_seal: { act: 3, title: 'The Chains Hold', auto: true, pre: 'end_seal', ending: 'seal', next: null },
  end_pillar: { act: 3, title: 'The New Pillar', auto: true, pre: 'end_pillar', ending: 'pillar', next: null },
  end_converge: { act: 3, title: 'World Without Death', auto: true, pre: 'end_converge', ending: 'converge', next: null },
  end_balance: { act: 3, title: 'The Balance of Souls', auto: true, pre: 'end_balance', ending: 'balance', next: null },
};
export const ENDINGS = { seal: 'The Chains Hold', pillar: 'The New Pillar', converge: 'World Without Death', balance: 'The Balance of Souls' };
export { RACE_ALLY, allyOf, fAlly };
