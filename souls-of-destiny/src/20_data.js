// ================= DATA (all names, characters and places are original) =================
const ATTR = ['str', 'spd', 'end', 'rei', 'tec', 'ctl'];
const ATTR_N = { str: 'Strength', spd: 'Speed', end: 'Endurance', rei: 'Spirit Power', tec: 'Technique', ctl: 'Spirit Control' };
const ATTR_D = { str: 'Melee damage', spd: 'Move and attack speed', end: 'Max HP and guard', rei: 'Ability damage and resource size', tec: 'Crit chance and ranged damage', ctl: 'Resource regen and cooldowns' };

const RACES = {
  blade: { id: 'blade', n: 'Bladebound', col: '#79b6ff', res: 'Focus', resCol: '#79b6ff', home: 'Lantern Districts',
    blurb: 'Sword fighters bound to a spirit sleeping inside their blade. Fast combos, spells called Sigils, perfect-block counters, and two sword releases.',
    base: { str: 6, spd: 6, end: 5, rei: 5, tec: 6, ctl: 5 }, mentor: 'Master Oren' },
  mask: { id: 'mask', n: 'Maskborn', col: '#ff5470', res: 'Hunger', resCol: '#ff5470', home: 'Bone Desert',
    blurb: 'Masked predators that devour the fallen to evolve. Claws, bites, mouth beams, regeneration, and an evolution path you shape.',
    base: { str: 7, spd: 5, end: 7, rei: 5, tec: 5, ctl: 4 }, mentor: 'The Bone Crone' },
  light: { id: 'light', n: 'Lightwright', col: '#7ff0ff', res: 'Motes', resCol: '#7ff0ff', home: 'Shard Fields',
    blurb: 'Disciplined fighters who forge weapons from spirit particles in the air. Precision, mobility, barriers, and a power unique to you.',
    base: { str: 4, spd: 6, end: 5, rei: 6, tec: 7, ctl: 5 }, mentor: 'Archmaster Selene' },
  relic: { id: 'relic', n: 'Relickin', col: '#ffc24a', res: 'Resonance', resCol: '#ffc24a', home: 'Rainy Downtown',
    blurb: 'Humans who wake the soul inside a cherished object. Your object decides your powers, and the battlefield is your weapon.',
    base: { str: 5, spd: 6, end: 5, rei: 5, tec: 5, ctl: 7 }, mentor: 'Tess the Tinker' },
};
const RACE_IDS = ['blade', 'mask', 'light', 'relic'];

const LOOK = {
  gender: ['Male', 'Female', 'Neutral'],
  hair: ['Spiky', 'Long', 'Bob', 'Ponytail', 'Buzz', 'Messy', 'Twin tails', 'Swept back'],
  hairCol: ['#1b1b22', '#5a3a22', '#c8a26a', '#ece6d2', '#ff7a2e', '#d23a3a', '#3f7cff', '#8a4fff', '#2fbf71', '#ff6fa8', '#9aa3b5', '#ffd23f'],
  eyeCol: ['#4b3a2a', '#2f6fbf', '#2fa36b', '#9a9a9a', '#c43030', '#8a3fd0', '#ffcf3f', '#00c2c2'],
  skin: ['#f6d7c3', '#eebf9d', '#d79f7a', '#b97c4e', '#8d5a36', '#5e3b22'],
  face: ['Clean', 'Scar', 'Freckles', 'Markings', 'Stern', 'Bright'],
  outfit: ['Robe', 'Long coat', 'Hoodie', 'Uniform', 'Jacket', 'Wrap top'],
  outfitCol: ['#1a1a24', '#f2f2f2', '#2b3f73', '#6b1f2b', '#2f5a3a', '#5a3d82', '#c8a26a', '#3a3a44', '#0f4c5c', '#7a2f12'],
  acc: ['None', 'Headband', 'Glasses', 'Scarf', 'Earring', 'Eyepatch', 'Hairpin', 'Bandages'],
  build: ['Slim', 'Average', 'Broad'],
};
const AURA_COLS = ['#79b6ff', '#ff5470', '#d0233a', '#7ff0ff', '#ffc24a', '#a07bff', '#2fbf71', '#ffffff', '#ff8a2e', '#111111', '#ff6fd0'];

// ----- Bladebound -----
const ELEMENTS = {
  fire: { n: 'Fire', col: '#ff7a2e', st: 'burn', tech: 'Cinder Arc', td: 'Hurl a burning crescent that ignites everything it passes.', asc: 'Your steps scorch the ground and burning enemies spread flames when they fall.' },
  ice: { n: 'Ice', col: '#9fe8ff', st: 'chill', tech: 'Frost Bloom', td: 'A ring of frost bursts around you, chilling and freezing.', asc: 'A freezing field surrounds you. Frozen enemies shatter for triple damage.' },
  lightning: { n: 'Lightning', col: '#fff36b', st: 'shock', tech: 'Thunder Lance', td: 'Fire a lance of lightning in a line.', asc: 'Lightning strikes a nearby enemy every half second.' },
  gravity: { n: 'Gravity', col: '#a07bff', st: 'pull', tech: 'Crush Well', td: 'Open a well that drags enemies in, then crushes them.', asc: 'Enemies are dragged toward you. Hits on dragged enemies crush for bonus damage.' },
  shadow: { n: 'Shadow', col: '#6b5a8a', st: 'blind', tech: 'Shade Step', td: 'Vanish and reappear behind your target with a heavy strike.', asc: 'A shadow double copies every attack you make.' },
  blood: { n: 'Blood', col: '#d0233a', st: 'bleed', tech: 'Crimson Lash', td: 'Spend HP to lash a wide cone. Heals you per enemy hit.', asc: 'Bleeding enemies feed you life. Your hits cost a little HP but strike far harder.' },
  space: { n: 'Space', col: '#4fd2c8', st: 'rift', tech: 'Rift Cut', td: 'Slice open space at a distant enemy.', asc: 'Every slash leaves a rift that cuts again a moment later.' },
  time: { n: 'Time', col: '#e8d7a8', st: 'slow', tech: 'Still Moment', td: 'Freeze enemies near you in time for two seconds.', asc: 'Enemies move at half speed and your cooldowns recover twice as fast.' },
  illusion: { n: 'Illusion', col: '#ff8ad8', st: 'confuse', tech: 'Mirror Veil', td: 'Leave a decoy that enemies chase while you vanish.', asc: 'Two mirror images fight beside you. Confused enemies attack each other.' },
  sound: { n: 'Sound', col: '#ffd08a', st: 'stagger', tech: 'Resonant Toll', td: 'A shockwave ring that interrupts and knocks back.', asc: 'Every third hit releases a shockwave.' },
  wind: { n: 'Wind', col: '#b8ffd0', st: 'push', tech: 'Gale Fang', td: 'A piercing wind blade that knocks enemies away.', asc: 'A cyclone surrounds you, shredding enemies and destroying projectiles.' },
  plant: { n: 'Plant', col: '#5fd65f', st: 'root', tech: 'Thorn Snare', td: 'Thorns erupt in a wide area, rooting enemies.', asc: 'Vines erupt under enemies, rooting them and draining life to you.' },
  energy: { n: 'Energy', col: '#7fffd4', st: 'pierce', tech: 'Radiant Edge', td: 'A sweeping beam of pure energy.', asc: 'Each swing fires an energy wave. Your attacks ignore armor.' },
};
const BLADE_SHAPES = {
  longblade: { n: 'Longblade', d: 'Balanced arcs.', arc: 1.9, range: 64, dmg: 1, rate: 1, hits: 1 },
  twin: { n: 'Twin blades', d: 'Two fast cuts per swing, short reach.', arc: 1.6, range: 52, dmg: 0.62, rate: 1.15, hits: 2 },
  scythe: { n: 'Scythe', d: 'Huge sweeping arc, slower.', arc: 3.6, range: 72, dmg: 1.05, rate: 0.8, hits: 1 },
  chain: { n: 'Chain blade', d: 'Narrow whip with very long reach.', arc: 0.9, range: 118, dmg: 0.95, rate: 0.95, hits: 1 },
  greatsword: { n: 'Greatsword', d: 'Slow, crushing swings with shockwaves.', arc: 2.2, range: 74, dmg: 1.7, rate: 0.62, hits: 1, wave: true },
};
const SPIRIT_PERSONAS = { proud: 'Proud warrior', gentle: 'Gentle sage', wild: 'Wild beast', cold: 'Cold monarch', trick: 'Laughing trickster' };
const HILTS = ['Ring guard', 'Square guard', 'Flower guard', 'No guard', 'Cross guard'];
const ASC_FORMS = { armor: 'Spirit armor', wings: 'Blade wings', giant: 'Towering spirit', domain: 'Living domain' };
const SIGILS = {
  spark: { n: 'Spark Sigil', d: 'A fast bolt of spirit lightning.', cost: 22, cd: 0.6 },
  bind: { n: 'Binding Sigil', d: 'Chains that root enemies in an area.', cost: 30, cd: 3 },
  lance: { n: 'Flame Lance Sigil', d: 'A piercing lance of red fire.', cost: 34, cd: 2 },
  ward: { n: 'Ward Sigil', d: 'A barrier that blocks projectiles and heals you a little.', cost: 30, cd: 6 },
};
// ----- Maskborn -----
const MASK_STAGES = [
  { id: 'husk', n: 'Husk', d: 'A starving beast on all fours.', need: 0, size: 13, hp: 0, dmg: 0 },
  { id: 'stalker', n: 'Stalker', d: 'Leaner and faster. Unlocks the Maw Beam.', need: 40, size: 14, hp: 15, dmg: 0.1 },
  { id: 'colossus', n: 'Colossus', d: 'A towering giant. Huge HP and regeneration.', need: 110, size: 22, hp: 70, dmg: 0.15 },
  { id: 'apex', n: 'Apex', d: 'Sleek and armored. Unlocks Shadowstep.', need: 200, size: 15, hp: 45, dmg: 0.3 },
  { id: 'sovereign', n: 'Sovereign', d: 'A near-human beast lord. Unlocks Grand Maw.', need: 320, size: 15, hp: 70, dmg: 0.45 },
  { id: 'unmasked', n: 'Unmasked', d: 'You tear off most of your mask and take a human shape, with a sealed blade and a release form.', need: 460, size: 14, hp: 90, dmg: 0.6, win: true },
];
const MASK_PATHS = {
  swift: { n: 'Swift hunter', d: '+20% speed, faster claws. Skips the Colossus stage (needs more essence).', skip: 'colossus' },
  brute: { n: 'Brute', d: '+30% HP, heavier claws with knockback.' },
  mender: { n: 'Mender', d: 'Strong regeneration and bigger heals from devouring.' },
  beam: { n: 'Beam maw', d: 'Cheaper, wider, stronger Maw Beams.' },
};
const MASKS = ['Skull', 'Beak', 'Fang', 'Plate', 'Crescent'];
const MARKS = ['None', 'Stripes', 'Teardrops', 'Spirals', 'Jagged'];
const HORNS = ['None', 'Ram', 'Spike', 'Crown', 'Single'];
const CLAWS = ['Short', 'Long', 'Hooked'];
const MASK_FORMS = {
  panther: { n: 'Panther', d: 'Lunges that leave claw waves.' }, bat: { n: 'Bat', d: 'Hover over hazards and fire dark orbs.' },
  mantis: { n: 'Mantis', d: 'Scythe arms with huge sweeping cuts.' }, serpent: { n: 'Serpent', d: 'Venom pools and poison bites.' },
  ram: { n: 'Ram', d: 'Charging rams that hurl enemies.' }, moth: { n: 'Moth', d: 'Scale clouds that confuse and burn.' },
};
const MUTATIONS = {
  barbs: { n: 'Barbed Hide', d: 'Attackers take 30% of the damage back.' }, quills: { n: 'Quill Spray', d: 'Dodging fires a spray of quills.' },
  acid: { n: 'Acid Blood', d: 'When hurt, splash acid that burns nearby enemies.' }, twinmaw: { n: 'Twin Maw', d: 'Maw Beam fires two beams.' },
  longclaw: { n: 'Long Claws', d: '+35% claw reach.' }, eye: { n: "Hunter's Eye", d: '+12% crit chance on wounded enemies.' },
  gorge: { n: 'Gorge', d: 'Devouring gives a 6s frenzy: +30% damage.' }, shell: { n: 'Bone Shell', d: 'Take 15% less damage.' },
};
// ----- Lightwright -----
const LIGHT_WEAPONS = {
  bow: { n: 'Spirit bow', d: 'Balanced, piercing arrows.', rate: 2.6, dmg: 11, spd: 620, pierce: 1, range: 470 },
  gun: { n: 'Twin pistols', d: 'Rapid fire, low damage, slight spread.', rate: 6, dmg: 5, spd: 680, pierce: 0, range: 380, spread: 0.12 },
  blade: { n: 'Light saber', d: 'Close-range light blade that fires short waves.', rate: 2.3, dmg: 14, spd: 420, pierce: 9, range: 130, melee: true },
  cannon: { n: 'Long cannon', d: 'Slow, devastating long-range shots.', rate: 0.95, dmg: 34, spd: 900, pierce: 3, range: 620 },
};
const PROJ_SHAPES = ['Arrow', 'Orb', 'Needle', 'Star'];
const FIRE_MODES = { single: 'Single shot', split: 'Split into three (weaker)', burst: 'Two-shot burst', homing: 'Slow homing shots' };
const MARK_POWERS = {
  prob: { n: 'Probability', d: 'Crits deal triple damage.', w: 'Non-crit hits deal 15% less.' },
  accel: { n: 'Acceleration', d: 'Each hit in a row adds 4% attack speed, up to 60%.', w: 'The stack resets whenever you are hit.' },
  absorb: { n: 'Absorption', d: 'Perfect dodges through projectiles refund Motes and heal you.', w: 'Your Mote regeneration is halved.' },
  percept: { n: 'Perception', d: 'Enemy warnings last 50% longer for you; perfect dodges slow time.', w: '-10% max HP.' },
  space: { n: 'Spatial fold', d: 'Your dodge becomes a teleport that leaves an exploding echo.', w: 'Dodge cooldown +40%.' },
  element: { n: 'Prism', d: 'Shots cycle burn, chill and shock.', w: '-10% base damage.' },
  adapt: { n: 'Adaptation', d: 'Each hit from the same enemy type hurts less (to -50%).', w: 'The first hit from a new type deals +25%.' },
};
const WINGS = ['Feather', 'Shard', 'Ribbon', 'Ring'];
const HALOS = ['Ring', 'Crown', 'Cross', 'Star'];
// ----- Relickin -----
const RELICS = {
  watch: { n: 'Watch', d: 'Time. Dodging slows enemies around you.', atk: 'melee', w: 'Shorter reach.' },
  necklace: { n: 'Necklace', d: 'Protection. Orbiting shields absorb hits; perfect dodges add another.', atk: 'melee', w: 'Lower damage.' },
  ring: { n: 'Ring', d: 'Telekinesis. Attacks fling debris; you can lift objects from far away.', atk: 'ranged', w: 'Weak up close.' },
  phone: { n: 'Phone', d: 'Signals. Pulse attacks and a decoy echo that draws enemies.', atk: 'ranged', w: 'Low HP.' },
  sword: { n: 'Heirloom sword', d: 'Constructs. A soul blade grows longer as Resonance builds.', atk: 'melee', w: 'Slow to build Resonance.' },
  bracelet: { n: 'Bracelet', d: 'Force. Heavy punches that send out shockwaves.', atk: 'melee', w: 'Slow attacks.' },
  shoes: { n: 'Shoes', d: 'Speed. Extra dodges, faster movement, and dashes that hit.', atk: 'melee', w: 'Light hits.' },
  glasses: { n: 'Glasses', d: 'Insight. Marks weak points: hits on marked enemies always crit.', atk: 'ranged', w: 'Slower Resonance gain.' },
};
const CONSTRUCT = ['Chrome', 'Crystal', 'Shadow', 'Neon'];
const RELIC_STAGES = [
  { id: 'spark', n: 'Spark', d: 'Your first awakening. Throw objects and fight with your relic.' },
  { id: 'reson', n: 'Resonance', d: 'Lift bigger objects, throw two at once, and reinforce terrain into walls.' },
  { id: 'over', n: 'Overbind', d: 'Your relic becomes armor and weapon. A full transformation.' },
  { id: 'total', n: 'Total Bond', d: 'Your soul and object are one. Overbind becomes stronger, and you keep a permanent echo of it.' },
];

// ----- Areas -----
const AREAS = {
  lantern: { n: 'Lantern Districts', race: 'blade', floor: '#251f2c', floor2: '#2b2433', line: '#3a3046', acc: '#ff9b5a', obst: '#3d3149', obst2: '#57476a', hazard: 'fire', motes: 0.4, props: 0.4,
    en: { grunt: ['Pale Wraith', '#d7d3e8'], runner: ['Wisp Hound', '#b8b0ff'], shooter: ['Lantern Shade', '#ffb36b'], brute: ['Gatebreaker', '#8d7aa8'], charger: ['Rogue Duelist', '#c9c2d8'], caster: ['Hex Monk', '#ff6b6b'], swarm: ['Ember Wisp', '#ffcf7a'] } },
  citadel: { n: 'Sealed Citadel', race: 'blade', floor: '#1d2731', floor2: '#212c37', line: '#2f3e4d', acc: '#79b6ff', obst: '#334457', obst2: '#4b6178', hazard: 'seal', motes: 0.5, props: 0.3,
    en: { grunt: ['Seal Warden', '#c7d6e8'], runner: ['Paper Familiar', '#e8e4d4'], shooter: ['Arrow Sentry', '#79b6ff'], brute: ['Iron Gatekeeper', '#7d8da0'], charger: ['Lancer Ghost', '#a8c4ff'], caster: ['Seal Weaver', '#ffd36b'], swarm: ['Wisp Lantern', '#ffe7a8'] } },
  spire: { n: 'Spire of Judgement', race: 'blade', floor: '#2a1d1d', floor2: '#301f20', line: '#4a2a2c', acc: '#ff5470', obst: '#4a2c2f', obst2: '#6a3a3e', hazard: 'fire', motes: 0.6, props: 0.2,
    en: { grunt: ['Judgement Knight', '#e8c7c7'], runner: ['Crimson Hound', '#ff7a8a'], shooter: ['Verdict Archer', '#ffb0b0'], brute: ['Executioner', '#8a4b52'], charger: ['Spear Saint', '#ffd0d0'], caster: ['Inquisitor', '#ff5470'], swarm: ['Ash Moth', '#e8a08a'] } },
  bone: { n: 'Bone Desert', race: 'mask', floor: '#cfc8b4', floor2: '#c7bfa9', line: '#b8af97', acc: '#ff5470', obst: '#ebe6d8', obst2: '#a89f86', hazard: 'pit', motes: 0.3, props: 0.25, light: true,
    en: { grunt: ['Sand Ghoul', '#3a3530'], runner: ['Dune Jackal', '#5a4a3a'], shooter: ['Spitting Lizard', '#6a7a3a'], brute: ['Bone Tortoise', '#ece6d2'], charger: ['Horn Beast', '#4a3a3a'], caster: ['Mask Seer', '#8a3a5a'], swarm: ['Skitter Mite', '#2a2520'] } },
  underwood: { n: 'Underwood of Giants', race: 'mask', floor: '#1a1f1a', floor2: '#1d231d', line: '#2b342b', acc: '#9aff6b', obst: '#2f3a2c', obst2: '#3f5a3a', hazard: 'acid', motes: 0.5, props: 0.3,
    en: { grunt: ['Root Fiend', '#7a8a5a'], runner: ['Shadow Hound', '#3a3a4a'], shooter: ['Spore Spitter', '#b8ff6b'], brute: ['Lesser Giant', '#cfc8b4'], charger: ['Tusk Boar', '#6a4a3a'], caster: ['Moss Witch', '#5fd65f'], swarm: ['Gnat Swarm', '#a8a86a'] } },
  palace: { n: 'Moonless Palace', race: 'mask', floor: '#e8e6e0', floor2: '#dedbd2', line: '#c9c5ba', acc: '#3a3a4a', obst: '#f6f4ee', obst2: '#a7a397', hazard: 'pit', motes: 0.6, props: 0.2, light: true,
    en: { grunt: ['Palace Guard', '#2a2a33'], runner: ['Pale Hound', '#7a7a88'], shooter: ['Moon Archer', '#4a4a7a'], brute: ['Throne Brute', '#3a3a3a'], charger: ['Lance Courtier', '#5a5a6a'], caster: ['Night Oracle', '#7a3a9a'], swarm: ['Night Bat', '#1a1a22'] } },
  shard: { n: 'Shard Fields', race: 'light', floor: '#1b2333', floor2: '#1f283a', line: '#2c3a52', acc: '#7ff0ff', obst: '#3a5a7a', obst2: '#7fc8ff', hazard: 'shard', motes: 1.1, props: 0.25,
    en: { grunt: ['Crystal Husk', '#a8d8ff'], runner: ['Prism Fox', '#d0f0ff'], shooter: ['Shard Turret', '#7ff0ff'], brute: ['Geode Golem', '#5a7a9a'], charger: ['Glass Stag', '#c8e8ff'], caster: ['Refractor', '#ff9bff'], swarm: ['Glint Mote', '#ffffff'] } },
  bastion: { n: 'Crystal Bastion', race: 'light', floor: '#e3e9f2', floor2: '#d8e0eb', line: '#c3cddb', acc: '#3a6aff', obst: '#9fb7d6', obst2: '#5a7aa8', hazard: 'shard', motes: 0.9, props: 0.2, light: true,
    en: { grunt: ['Bastion Footman', '#2a3a5a'], runner: ['Courier Sprite', '#4a6aff'], shooter: ['Rifle Sentinel', '#1a2a4a'], brute: ['Shield Bearer', '#5a6a8a'], charger: ['Lance Rider', '#3a4a7a'], caster: ['Glyph Scribe', '#7a3aff'], swarm: ['Spark Drone', '#3a6aff'] } },
  sanctum: { n: 'Radiant Sanctum', race: 'light', floor: '#2a2618', floor2: '#2f2b1b', line: '#4a432a', acc: '#ffe27a', obst: '#5a5230', obst2: '#b8a85a', hazard: 'shard', motes: 1.4, props: 0.15,
    en: { grunt: ['Sanctum Paladin', '#ffe7a8'], runner: ['Halo Wisp', '#fff6c8'], shooter: ['Choir Archer', '#ffd36b'], brute: ['Bell Golem', '#b8a85a'], charger: ['Judicator', '#fff0b0'], caster: ['High Cantor', '#ff9b5a'], swarm: ['Seraph Mote', '#ffffff'] } },
  downtown: { n: 'Rainy Downtown', race: 'relic', floor: '#22262b', floor2: '#262b31', line: '#353b43', acc: '#ffc24a', obst: '#3a414b', obst2: '#5a6470', hazard: 'wire', motes: 0.35, props: 1.0,
    en: { grunt: ['Street Shade', '#9aa3b5'], runner: ['Stray Phantom', '#c8d0de'], shooter: ['Neon Spirit', '#ff6fd0'], brute: ['Rust Hulk', '#8a5a3a'], charger: ['Moto Wraith', '#ffc24a'], caster: ['Graffiti Hex', '#7aff9b'], swarm: ['Coin Swarm', '#ffd36b'] } },
  subway: { n: 'Derelict Subway', race: 'relic', floor: '#1e1d1a', floor2: '#23211d', line: '#38342c', acc: '#ff8a2e', obst: '#3a362c', obst2: '#5a5240', hazard: 'wire', motes: 0.4, props: 1.0,
    en: { grunt: ['Platform Ghoul', '#a8a090'], runner: ['Tunnel Rat', '#7a6a5a'], shooter: ['Signal Wisp', '#ff8a2e'], brute: ['Train Hulk', '#5a5a5a'], charger: ['Rail Rider', '#c8b08a'], caster: ['Fuse Witch', '#ffe36b'], swarm: ['Spark Bugs', '#ffd36b'] } },
  tower: { n: 'Resonant Tower', race: 'relic', floor: '#1a1a26', floor2: '#1e1e2c', line: '#2c2c40', acc: '#a07bff', obst: '#2f2f48', obst2: '#5a5a8a', hazard: 'wire', motes: 0.6, props: 0.8,
    en: { grunt: ['Echo Servant', '#c8c8ff'], runner: ['Glass Doll', '#ffe7ff'], shooter: ['Ledger Shade', '#a07bff'], brute: ['Clock Golem', '#8a7a5a'], charger: ['Cane Butler', '#3a3a5a'], caster: ['Ink Witch', '#5a3aff'], swarm: ['Paper Cranes', '#ffffff'] } },
  threshold: { n: 'The Threshold', race: null, floor: '#2a2a36', floor2: '#2e2e3b', line: '#3a3a4a', acc: '#ffc24a', obst: '#3a3a4a', obst2: '#5a5a6e', hazard: 'seal', motes: 0.4, props: 0, en: {} },
  rift: { n: 'The Rift', race: null, floor: '#151320', floor2: '#191626', line: '#2a2540', acc: '#ff6fd0', obst: '#2a2540', obst2: '#4a3f70', hazard: 'fire', motes: 0.8, props: 0.6,
    en: { grunt: ['Rift Walker', '#c8b8ff'], runner: ['Rift Hound', '#ff6fd0'], shooter: ['Rift Eye', '#7ff0ff'], brute: ['Rift Titan', '#6a5a9a'], charger: ['Rift Lancer', '#ffc24a'], caster: ['Rift Seer', '#ff5470'], swarm: ['Rift Mites', '#ffffff'] } },
};
const RACE_ACTS = { blade: ['lantern', 'citadel', 'spire'], mask: ['bone', 'underwood', 'palace'], light: ['shard', 'bastion', 'sanctum'], relic: ['downtown', 'subway', 'tower'] };

const ENEMY_T = {
  grunt: { hp: 42, spd: 72, dmg: 10, r: 13, ai: 'melee', reach: 24, wind: 0.42, cd: 1.1, gold: 4 },
  runner: { hp: 24, spd: 128, dmg: 7, r: 10, ai: 'melee', reach: 18, wind: 0.28, cd: 0.8, gold: 3 },
  shooter: { hp: 30, spd: 62, dmg: 9, r: 12, ai: 'ranged', range: 240, wind: 0.5, cd: 1.9, gold: 5 },
  brute: { hp: 120, spd: 46, dmg: 18, r: 20, ai: 'slam', reach: 90, wind: 0.85, cd: 2.3, gold: 9 },
  charger: { hp: 56, spd: 62, dmg: 14, r: 14, ai: 'charge', range: 300, wind: 0.62, cd: 2.7, gold: 6 },
  caster: { hp: 36, spd: 56, dmg: 12, r: 12, ai: 'caster', range: 270, wind: 1.0, cd: 3.2, gold: 6 },
  crystal: { hp: 90, spd: 0, dmg: 0, r: 14, ai: 'none', reach: 0, wind: 1, cd: 99, gold: 0 },
  swarm: { hp: 14, spd: 112, dmg: 5, r: 8, ai: 'melee', reach: 15, wind: 0.22, cd: 0.7, gold: 1 },
};
const ELITE_MODS = { shielded: 'Shielded', hasted: 'Hasted', volatile: 'Volatile', regen: 'Regenerating', giant: 'Giant' };

// ----- Bosses (original characters) -----
const BOSSES = {
  gorrow: { n: 'Gorrow', t: 'The Unbound Blade', q: 'Finally, someone worth cutting.', area: 'lantern', hp: 900, r: 24, spd: 120, col: '#c9c2d8', col2: '#ff9b5a', kind: 'sword',
    phases: [['dash', 'spin', 'slam'], ['dash3', 'bladestorm', 'waves', 'slam'], ['dash3', 'bladestorm', 'waves', 'spin', 'fan']], sig: 'Blade Storm: spinning swords orbit him. Keep your distance.' },
  saye: { n: 'Captain Saye Venn', t: 'Warden of the Frozen Gate', q: 'Stand still. It will hurt less.', area: 'citadel', hp: 1250, r: 20, spd: 110, col: '#9fe8ff', col2: '#2b3f73', kind: 'sword',
    phases: [['fan', 'icefloor', 'dash'], ['ring', 'icefloor', 'rain', 'dash'], ['spiral', 'icefloor', 'ring', 'beam']], sig: 'Frozen Ground: ice patches slow you to a crawl.' },
  morrow: { n: 'Archivist Morrow', t: 'Keeper of Forbidden Seals', q: 'Every move you make is already written.', area: 'spire', hp: 1650, r: 20, spd: 100, col: '#e8d7a8', col2: '#d0233a', kind: 'caster',
    phases: [['beam', 'seal', 'fan'], ['clones', 'seal', 'rain', 'teleport'], ['sweep', 'clones', 'seal', 'spiral', 'pull']], sig: 'Seal: locks your special ability for a few seconds.' },
  gnash: { n: 'Gnash', t: 'Alpha of the White Sands', q: '*a hungry, rattling howl*', area: 'bone', hp: 950, r: 26, spd: 140, col: '#ece6d2', col2: '#3a3530', kind: 'beast',
    phases: [['dash', 'pack', 'slam'], ['dash3', 'pack', 'waves'], ['dash3', 'fan', 'pack', 'beam']], sig: 'The Pack: hounds circle you, then strike together.' },
  elder: { n: 'The Elder Colossus', t: 'Shadow Under the Canopy', q: '...SMALL...THING...', area: 'underwood', hp: 1500, r: 40, spd: 55, col: '#2a2a33', col2: '#f6f4ee', kind: 'giant',
    phases: [['slam', 'beam', 'debris'], ['sweep', 'waves', 'debris', 'summon'], ['sweep', 'debris', 'slam', 'pull']], sig: 'Canopy Fall: branches crash down all over the arena.' },
  vesper: { n: 'Queen Vesper', t: 'Sovereign of the Moonless Palace', q: 'Kneel, and I may let you serve.', area: 'palace', hp: 1750, r: 19, spd: 150, col: '#f6f4ee', col2: '#7a3a9a', kind: 'sword',
    phases: [['dash', 'fan', 'afterimage'], ['afterimage', 'waves', 'teleport', 'fan'], ['transform', 'spiral', 'afterimage', 'sweep']], sig: 'Afterimages: every step she takes leaves a copy that explodes.' },
  ilse: { n: 'Captain Ilse Harrow', t: 'First Bow of the Bastion', q: 'Your stance is sloppy. Let me correct it.', area: 'shard', hp: 900, r: 18, spd: 120, col: '#7ff0ff', col2: '#f4f4f4', kind: 'archer',
    phases: [['fan', 'arrowwall', 'teleport'], ['rain', 'arrowwall', 'zone', 'teleport'], ['spiral', 'arrowwall', 'fan', 'beam']], sig: 'Arrow Wall: a wall of arrows sweeps the arena. Find the gap.' },
  twins: { n: 'Rook & Wren', t: 'The Crossfire Twins', q: 'Left or right? Wrong answer.', area: 'bastion', hp: 1300, r: 18, spd: 130, col: '#2a3a5a', col2: '#ffd23f', kind: 'archer', twin: true,
    phases: [['fan', 'dash', 'ring'], ['fan', 'dash3', 'rain'], ['spiral', 'fan', 'dash3', 'ring']] },
  auren: { n: 'High Templar Auren', t: 'Voice of the Radiant Choir', q: 'Light does not forgive.', area: 'sanctum', hp: 1700, r: 22, spd: 90, col: '#fff6c8', col2: '#b8a85a', kind: 'caster',
    phases: [['beam', 'rain', 'ring'], ['sweep', 'rain', 'crystals', 'summon'], ['sweep', 'spiral', 'rain', 'crystals']], sig: 'Choir Crystals: he is untouchable until you break his crystals.' },
  vex: { n: 'Vex', t: 'The Scrapyard Magnet', q: 'Ooh, shiny. Mine now.', area: 'downtown', hp: 950, r: 22, spd: 110, col: '#ffc24a', col2: '#3a414b', kind: 'collector',
    phases: [['throw', 'magnet', 'dash'], ['throw', 'magnet', 'waves', 'summon'], ['throw', 'spiral', 'magnet', 'dash3']], sig: 'Magnet: drags you and every object in the arena toward him.' },
  tallow: { n: 'Ms. Tallow', t: 'The Clockwork Governess', q: 'You are late. Again.', area: 'subway', hp: 1350, r: 18, spd: 150, col: '#3a3a5a', col2: '#ffe7a8', kind: 'sword',
    phases: [['dash', 'clockstop', 'fan'], ['dash3', 'clockstop', 'waves'], ['clones', 'dash3', 'clockstop', 'spiral']], sig: 'Clockstop: when the clock chimes, dodge — or freeze in place.' },
  crane: { n: 'Silas Crane', t: 'The Tower Architect', q: 'Every soul is a brick in my tower.', area: 'tower', hp: 1750, r: 21, spd: 110, col: '#a07bff', col2: '#1a1a26', kind: 'collector',
    phases: [['throw', 'beam', 'boxin'], ['mirror', 'boxin', 'rain', 'pull'], ['mirror', 'sweep', 'boxin', 'throw']], sig: 'Masonry: builds walls around you, then fills the box with attacks.' },
  iren: { n: 'Iren of a Hundred Lanterns', t: 'Keeper of the Night Market', q: 'Walk carefully. The dark here is hungry.', area: 'lantern', hp: 950, r: 20, spd: 115, col: '#ffb36b', col2: '#2a1f30', kind: 'caster', deco: 'lanterns',
    phases: [['fan', 'darkness', 'rain'], ['darkness', 'spiral', 'teleport', 'pack'], ['darkness', 'sweep', 'spiral', 'rain']], sig: 'Lights Out: the arena goes dark except around you.' },
  seraphine: { n: 'Seraphine Holt', t: 'The Paper Puppeteer', q: 'Dance with my dolls. They never tire.', area: 'citadel', hp: 1300, r: 18, spd: 120, col: '#efe8d4', col2: '#c43030', kind: 'caster', deco: 'strings',
    phases: [['puppets', 'fan', 'teleport'], ['puppets', 'boxin', 'rain'], ['puppets', 'spiral', 'boxin', 'sweep']], sig: 'Puppets: she takes half damage while her dolls stand.' },
  gorgath: { n: 'Gorgath', t: 'Leviathan of the Dunes', q: '*the ground trembles*', area: 'bone', hp: 1000, r: 34, spd: 90, col: '#b89a6a', col2: '#3a2a1e', kind: 'giant', deco: 'spines',
    phases: [['burrow', 'waves', 'fan'], ['burrow', 'debris', 'pack'], ['burrow', 'burrow', 'spiral', 'waves']], sig: 'Burrow: it swims under the sand and erupts beneath you.' },
  choir: { n: 'The Choirless', t: 'A Silence Given Form', q: '...', area: 'sanctum', hp: 1700, r: 22, spd: 100, col: '#f4f4f4', col2: '#111111', kind: 'caster', deco: 'blank',
    phases: [['arrowwall', 'ring', 'teleport'], ['arrowwall', 'pillars', 'clockstop'], ['pillars', 'arrowwall', 'spiral', 'clockstop']], sig: 'Pillars of Silence: four beams turn around it like clock hands.' },
  ratchet: { n: 'Doc Ratchet', t: 'The Junkyard Golem', q: 'Spare parts! Everywhere! Wonderful!', area: 'subway', hp: 1400, r: 28, spd: 80, col: '#8a7a5a', col2: '#ff8a2e', kind: 'giant', deco: 'junk',
    phases: [['assemble', 'throw', 'slam'], ['magnet', 'assemble', 'throw', 'waves'], ['magnet', 'bladestorm', 'throw', 'assemble']], sig: 'Rebuild: it heals by absorbing objects. Smash them first.' },
  // trials & rares
  spirit: { n: 'Your Blade Spirit', t: 'Trial of Unsheathing', q: 'Prove you can hear me.', area: 'citadel', hp: 1000, r: 20, spd: 130, col: '#79b6ff', col2: '#ffffff', kind: 'sword', trial: true,
    phases: [['dash', 'fan', 'spin'], ['dash3', 'ring', 'waves'], ['spiral', 'dash3', 'beam']] },
  spirit2: { n: 'Your Blade Spirit, Unsealed', t: 'Trial of Ascension', q: 'Now show me everything.', area: 'spire', hp: 2000, r: 22, spd: 140, col: '#ffffff', col2: '#79b6ff', kind: 'sword', trial: true,
    phases: [['dash3', 'spiral', 'spin'], ['sweep', 'rain', 'dash3', 'clones'], ['spiral', 'sweep', 'pull', 'rain']] },
  molt: { n: 'The Molting', t: 'Evolution Trial', q: 'Your old body fights to keep you.', area: 'bone', hp: 900, r: 24, spd: 120, col: '#3a3530', col2: '#ff5470', kind: 'beast', trial: true,
    phases: [['dash', 'summon', 'slam'], ['dash3', 'beam', 'summon'], ['dash3', 'beam', 'waves', 'summon']] },
  pale: { n: 'Pale Reflection', t: 'Trial of the Second Eclipse', q: 'Become what you were always becoming.', area: 'palace', hp: 2100, r: 20, spd: 160, col: '#111111', col2: '#ff5470', kind: 'sword', trial: true,
    phases: [['dash3', 'beam', 'spin'], ['transform', 'spiral', 'dash3', 'sweep'], ['sweep', 'spiral', 'rain', 'dash3']] },
  examiner: { n: 'The Examiner', t: 'Trial of the Mark', q: 'Show me the power that is only yours.', area: 'shard', hp: 1100, r: 20, spd: 120, col: '#ffffff', col2: '#7ff0ff', kind: 'archer', trial: true,
    phases: [['fan', 'rain', 'teleport'], ['spiral', 'ring', 'teleport'], ['sweep', 'spiral', 'rain']] },
  seraph: { n: 'The Last Seraph', t: 'Trial of Halcyon', q: 'Wings are earned in the light.', area: 'sanctum', hp: 2000, r: 22, spd: 120, col: '#fff6c8', col2: '#7ff0ff', kind: 'caster', trial: true,
    phases: [['beam', 'ring', 'rain'], ['sweep', 'spiral', 'shield'], ['sweep', 'spiral', 'rain', 'ring']] },
  hollowself: { n: 'Your Shadow Echo', t: 'Trial of Resonance', q: 'You are only borrowing that power.', area: 'downtown', hp: 1000, r: 20, spd: 130, col: '#ffc24a', col2: '#222222', kind: 'collector', trial: true,
    phases: [['throw', 'dash', 'fan'], ['throw', 'dash3', 'pull'], ['spiral', 'throw', 'dash3']] },
  bondkeeper: { n: 'The Bondkeeper', t: 'Trial of Overbind', q: 'Let the object hold your soul.', area: 'subway', hp: 1500, r: 22, spd: 120, col: '#a07bff', col2: '#ffc24a', kind: 'collector', trial: true,
    phases: [['throw', 'waves', 'pull'], ['mirror', 'throw', 'rain'], ['mirror', 'spiral', 'sweep', 'throw']] },
  oneheart: { n: 'One Heart', t: 'Trial of Total Bond', q: 'There is no object. There is only you.', area: 'tower', hp: 2100, r: 22, spd: 140, col: '#ffffff', col2: '#ffc24a', kind: 'collector', trial: true,
    phases: [['throw', 'dash3', 'beam'], ['mirror', 'spiral', 'pull', 'rain'], ['sweep', 'spiral', 'dash3', 'throw']] },
  duelist: { n: 'Old Haldis', t: 'Wandering Swordmaster (rare)', q: 'Sixty years of steel. Show me yours.', area: 'lantern', hp: 2600, r: 26, spd: 135, col: '#2a2a2a', col2: '#ffd23f', kind: 'sword', rare: true,
    phases: [['dash3', 'spin', 'slam'], ['dash3', 'waves', 'spin', 'slam'], ['dash3', 'waves', 'spiral', 'spin']] },
  sovereign: { n: 'The Mirrored Archon', t: 'Keeper of the Hidden Board (secret)', q: 'Check. Your move.', area: 'spire', hp: 3200, r: 20, spd: 140, col: '#f2f2f2', col2: '#6b5a8a', kind: 'caster', rare: true,
    phases: [['teleport', 'beam', 'fan'], ['clones', 'sweep', 'spiral', 'teleport'], ['pull', 'sweep', 'spiral', 'rain', 'clones']] },
  apexw: { n: 'Kesra the Dune Wyrm', t: 'Wandering Apex (rare)', q: '*the sand itself begins to hiss*', area: 'bone', hp: 2400, r: 22, spd: 160, col: '#6b4a2a', col2: '#ffb347', kind: 'beast', rare: true,
    phases: [['dash3', 'beam', 'fan'], ['dash3', 'sweep', 'waves'], ['transform', 'spiral', 'dash3', 'beam']] },
};
const ACT_BOSSES = { lantern: ['gorrow', 'iren'], citadel: ['saye', 'seraphine'], bone: ['gnash', 'gorgath'], sanctum: ['auren', 'choir'], subway: ['tallow', 'ratchet'] };
const ACT_BOSS = { lantern: 'gorrow', citadel: 'saye', spire: 'morrow', bone: 'gnash', underwood: 'elder', palace: 'vesper', shard: 'ilse', bastion: 'twins', sanctum: 'auren', downtown: 'vex', subway: 'tallow', tower: 'crane' };

// ----- Equipment (permanent unlocks) -----
const ITEMS = [
  { id: 'oak', n: 'Oaken Charm', slot: 'charm', d: '+20 max HP', m: { maxHp: 20 } },
  { id: 'cord', n: 'Swiftcord', slot: 'charm', d: '+8% move speed', m: { moveSpd: 0.08 } },
  { id: 'lens', n: 'Hunter Lens', slot: 'charm', d: '+6% crit chance', m: { crit: 0.06 } },
  { id: 'coin', n: 'Lucky Coin', slot: 'charm', d: '+25% gold from enemies', m: { gold: 0.25 } },
  { id: 'heart', n: 'Ember Heart', slot: 'relic', d: 'Killing an enemy heals 2 HP', m: { killHeal: 2 } },
  { id: 'feather', n: 'Storm Feather', slot: 'relic', d: 'Dodging releases a shock burst', m: { dodgeNova: 1 } },
  { id: 'hourglass', n: 'Cracked Hourglass', slot: 'relic', d: 'Ultimate gauge fills 25% faster', m: { ultGain: 0.25 } },
  { id: 'thorn', n: 'Thorn Seed', slot: 'relic', d: 'Attackers take 8 damage', m: { thorns: 8 } },
  { id: 'tsuba', n: 'Ember Guard', slot: 'weapon', race: 'blade', d: 'Sword hits have a 15% chance to burn', m: { burn: 0.15 } },
  { id: 'silk', n: 'Silk-wrapped Hilt', slot: 'weapon', race: 'blade', d: '+12% attack speed', m: { atkSpd: 0.12 } },
  { id: 'moonsteel', n: 'Moonsteel Edge', slot: 'weapon', race: 'blade', d: '+15% melee damage, perfect dodges heal 5', m: { meleeDmg: 0.15, parryHeal: 5 } },
  { id: 'fangcap', n: 'Iron Fangcaps', slot: 'weapon', race: 'mask', d: 'Bites heal 50% more and claws bleed', m: { biteHeal: 0.5, bleed: 0.12 } },
  { id: 'ivory', n: 'Ivory Plating', slot: 'weapon', race: 'mask', d: '+12% damage reduction', m: { armor: 0.12 } },
  { id: 'maw', n: 'Glutton Maw', slot: 'weapon', race: 'mask', d: 'Devouring grants +40% essence', m: { essence: 0.4 } },
  { id: 'string', n: 'Starlit String', slot: 'weapon', race: 'light', d: 'Shots pierce one more enemy', m: { pierce: 1 } },
  { id: 'prismcore', n: 'Prism Core', slot: 'weapon', race: 'light', d: '+30% Mote gain', m: { moteGain: 0.3 } },
  { id: 'scope', n: 'Silver Scope', slot: 'weapon', race: 'light', d: '+15% ranged damage, +10% range', m: { rangedDmg: 0.15, range: 0.1 } },
  { id: 'polish', n: 'Keepsake Polish', slot: 'weapon', race: 'relic', d: 'Thrown objects deal +30% damage', m: { propDmg: 0.3 } },
  { id: 'magnet', n: 'Pocket Magnet', slot: 'weapon', race: 'relic', d: 'Lift objects from 50% farther', m: { propRange: 0.5 } },
  { id: 'chain', n: 'Charm Chain', slot: 'weapon', race: 'relic', d: '+25% Resonance gain', m: { resGain: 0.25 } },
  { id: 'crownbit', n: "Archon's Piece", slot: 'relic', d: '+12% all damage (from a secret boss)', m: { dmg: 0.12 }, secret: true },
  { id: 'duelbell', n: "Swordmaster's Token", slot: 'charm', d: '+10% damage, +10% damage taken (from a rare duel)', m: { dmg: 0.1, frail: 0.1 }, secret: true },
];

// ----- Permanent skill trees -----
const TREES = {
  blade: [
    { id: 'combo1', n: 'Sword Mastery I', d: '+10% sword damage', cost: 40, m: { meleeDmg: 0.1 } },
    { id: 'flash', n: 'Flash Step', d: 'Dodge goes 40% farther and gets a second charge', cost: 70, m: { dodgeCharges: 1, dodgeDist: 0.4 } },
    { id: 'riposte', n: 'Riposte', d: 'A perfect dodge counters with a heavy slash', cost: 50, flag: 'riposte' },
    { id: 'bind', n: 'Binding Sigil', d: 'Unlock the Binding Sigil', cost: 60, sigil: 'bind' },
    { id: 'lance', n: 'Flame Lance Sigil', d: 'Unlock the Flame Lance Sigil', cost: 80, sigil: 'lance', req: 'bind' },
    { id: 'ward', n: 'Ward Sigil', d: 'Unlock the Ward Sigil', cost: 80, sigil: 'ward', req: 'bind' },
    { id: 'palm', n: 'Hand Arts', d: 'Dash strikes hit twice, harder, and stagger', cost: 60, flag: 'palm', req: 'riposte' },
    { id: 'pressure', n: 'Pressure Control', d: '+40% Focus regen', cost: 60, m: { resRegen: 0.4 } },
    { id: 'combo2', n: 'Sword Mastery II', d: 'Every fourth swing releases a spirit wave', cost: 120, flag: 'wave4', req: 'combo1' },
    { id: 'bond', n: 'Spirit Bond', d: 'Release gauge fills 30% faster', cost: 90, m: { ultGain: 0.3 } },
  ],
  mask: [
    { id: 'claw1', n: 'Predator Claws', d: '+10% claw damage', cost: 40, m: { meleeDmg: 0.1 } },
    { id: 'bone', n: 'Bone Shot', d: 'Unlock Bone Shot: rapid small blasts', cost: 60, spec: 'boneshot' },
    { id: 'iron', n: 'Iron Hide', d: 'Take 12% less damage', cost: 60, m: { armor: 0.12 } },
    { id: 'echo', n: 'Echo Sense', d: 'See elite and treasure rooms ahead; wounded enemies show weak spots (+8% crit)', cost: 50, flag: 'echo' },
    { id: 'regen', n: 'Regrowth', d: 'Regenerate 1 HP per second', cost: 80, m: { regen: 1 } },
    { id: 'hunger', n: 'Bottomless Hunger', d: '+30% Hunger gain', cost: 60, m: { resGain: 0.3 } },
    { id: 'pounce', n: 'Savage Pounce', d: 'Pounce deals double damage and refunds Hunger', cost: 60, flag: 'pounce2' },
    { id: 'rift', n: 'Riftgate', d: 'Once per expedition, tear open a gate to skip a room', cost: 100, flag: 'riftgate' },
    { id: 'claw2', n: 'Rending Frenzy', d: 'Every third claw hit bites for bonus damage and heals', cost: 110, flag: 'frenzy', req: 'claw1' },
    { id: 'apetite', n: 'Glutton', d: '+20% essence from devouring', cost: 80, m: { essence: 0.2 } },
  ],
  light: [
    { id: 'aim1', n: 'Steady Aim', d: '+10% ranged damage', cost: 40, m: { rangedDmg: 0.1 } },
    { id: 'drift', n: 'Driftstep II', d: 'A second dodge charge', cost: 70, m: { dodgeCharges: 1 } },
    { id: 'glass', n: 'Glassvein', d: 'Perfect dodges harden your skin: the next hit is absorbed', cost: 60, flag: 'glassvein' },
    { id: 'seal', n: 'Starburst Seal', d: 'Unlock the Starburst Seal: thrown explosive seals', cost: 60, spec: 'seal' },
    { id: 'siphon', n: 'Siphon Field', d: 'Unlock Siphon Field: drain Motes and life from enemies in an area', cost: 90, spec: 'siphon', req: 'seal' },
    { id: 'breath', n: 'Particle Breath', d: '+40% Mote gain', cost: 60, m: { moteGain: 0.4 } },
    { id: 'split', n: 'Split Shot', d: 'Every fifth shot splits into three', cost: 80, flag: 'split5' },
    { id: 'zone', n: 'Firing Zone', d: 'Standing still for 1s grants +20% damage', cost: 70, flag: 'zone' },
    { id: 'aim2', n: 'Eagle Eye', d: '+8% crit and +25% crit damage', cost: 110, m: { crit: 0.08, critDmg: 0.25 }, req: 'aim1' },
    { id: 'lance2', n: 'Overcharged Lance', d: 'Lumen Lance deals +50% damage and leaves a burning trail', cost: 90, flag: 'lance2' },
  ],
  relic: [
    { id: 'grip', n: 'Firm Grip', d: '+10% relic attack damage', cost: 40, m: { meleeDmg: 0.1, rangedDmg: 0.1 } },
    { id: 'throw2', n: 'Kinetic Storm', d: 'Thrown objects explode on impact', cost: 70, m: { propExplode: 1 } },
    { id: 'wall', n: 'Reinforce', d: 'Dashing past an object turns it into a wall that blocks shots', cost: 60, flag: 'reinforce' },
    { id: 'forge', n: 'Forge Weapon', d: 'Unlock Forge: build a spinning construct blade', cost: 60, spec: 'forge' },
    { id: 'shell', n: 'Echo Shell', d: 'Unlock Echo Shell: a decoy that taunts and explodes', cost: 80, spec: 'shell', req: 'forge' },
    { id: 'step', n: 'Bringer Step', d: 'Dodges travel farther and leave a damaging trail', cost: 70, m: { dodgeDist: 0.3, dodgeDmg: 12 } },
    { id: 'recycle', n: 'Recycler', d: 'Destroyed objects reform after 6s', cost: 60, flag: 'recycle' },
    { id: 'tune', n: 'Fine Tuning', d: '+30% Resonance gain', cost: 60, m: { resGain: 0.3 } },
    { id: 'multi', n: 'Juggler', d: 'Hurl one extra object', cost: 110, m: { propMulti: 1 }, req: 'throw2' },
    { id: 'heart', n: 'Heartfelt Bond', d: 'Overbind gauge fills 30% faster', cost: 90, m: { ultGain: 0.3 } },
  ],
};
const SPECIALS = {
  blade: { spark: 'Spark Sigil', bind: 'Binding Sigil', lance: 'Flame Lance Sigil', ward: 'Ward Sigil' },
  mask: { pounce: 'Pounce', maw: 'Maw Beam', boneshot: 'Bone Shot' },
  light: { lumen: 'Lumen Lance', seal: 'Starburst Seal', siphon: 'Siphon Field' },
  relic: { hurl: 'Hurl', forge: 'Forge Weapon', shell: 'Echo Shell' },
};

// ----- Run upgrades ("Echoes") -----
const RAR = { c: { n: 'Common', col: '#c9cfe8', w: 60 }, r: { n: 'Rare', col: '#79b6ff', w: 26 }, e: { n: 'Epic', col: '#b07bff', w: 11 }, l: { n: 'Legendary', col: '#ffc24a', w: 3 } };
const has = (m, k) => (m[k] || 0) > 0;
const UPGRADES = [
  // universal
  { id: 'might', n: 'Might', d: '+12% damage', r: 'c', a: m => (m.dmg += 0.12) },
  { id: 'vigor', n: 'Vigor', d: '+20 max HP and heal 20', r: 'c', a: (m, g) => { m.maxHp += 20; g && heal(20); } },
  { id: 'quick', n: 'Quickening', d: '+10% attack speed', r: 'c', a: m => (m.atkSpd += 0.1) },
  { id: 'fleet', n: 'Fleet Foot', d: '+10% move speed', r: 'c', a: m => (m.moveSpd += 0.1) },
  { id: 'keen', n: 'Keen Edge', d: '+7% crit chance', r: 'c', a: m => (m.crit += 0.07) },
  { id: 'brutal', n: 'Brutality', d: '+40% crit damage', r: 'r', a: m => (m.critDmg += 0.4) },
  { id: 'leech', n: 'Soul Leech', d: 'Heal 3% of damage dealt', r: 'r', a: m => (m.lifesteal += 0.03) },
  { id: 'ward', n: 'Inner Ward', d: '-10% damage taken', r: 'r', a: m => (m.armor += 0.1) },
  { id: 'evade', n: 'Second Wind', d: '+1 dodge charge', r: 'r', a: m => (m.dodgeCharges += 1) },
  { id: 'surge', n: 'Surge', d: 'Ultimate gauge fills 30% faster', r: 'r', a: m => (m.ultGain += 0.3) },
  { id: 'focus', n: 'Clear Mind', d: 'Special cooldowns -20%, resource +25%', r: 'r', a: m => { m.specialCdr += 0.2; m.resGain += 0.25; } },
  { id: 'burn', n: 'Kindling', d: 'Hits have a 20% chance to burn', r: 'c', t: 'burn', a: m => (m.burn += 0.2) },
  { id: 'chill', n: 'Frostbite', d: 'Hits have a 20% chance to chill (3 chills freeze)', r: 'c', t: 'chill', a: m => (m.chill += 0.2) },
  { id: 'shock', n: 'Static', d: 'Hits have a 18% chance to shock, which jumps to a nearby enemy', r: 'c', t: 'shock', a: m => (m.shock += 0.18) },
  { id: 'bleed', n: 'Serrated', d: 'Hits have a 22% chance to bleed', r: 'c', t: 'bleed', a: m => (m.bleed += 0.22) },
  { id: 'wildfire', n: 'Wildfire', d: 'Burning enemies spread burn to others when they die', r: 'e', q: m => has(m, 'burn'), a: m => (m.wildfire = 1) },
  { id: 'shatter', n: 'Shatter', d: 'Frozen enemies take triple damage', r: 'e', q: m => has(m, 'chill'), a: m => (m.shatter = 1) },
  { id: 'overload', n: 'Overload', d: 'Shocked enemies explode when they die', r: 'e', q: m => has(m, 'shock'), a: m => (m.overload = 1) },
  { id: 'storm', n: 'Storm Chain', d: 'Shock jumps to 2 more enemies', r: 'r', q: m => has(m, 'shock'), a: m => (m.chain += 2) },
  { id: 'hemo', n: 'Hemorrhage', d: 'At 5 bleed stacks, enemies burst for big damage', r: 'e', q: m => has(m, 'bleed'), a: m => (m.hemo = 1) },
  { id: 'stormstep', n: 'Storm Step', d: 'Dodging releases a shock burst', r: 'r', q: m => has(m, 'shock'), a: m => (m.dodgeNova = (m.dodgeNova || 0) + 1) },
  { id: 'ashstep', n: 'Ash Step', d: 'Dodging leaves a burning trail', r: 'r', q: m => has(m, 'burn'), a: m => (m.fireTrail = 1) },
  { id: 'explode', n: 'Volatile Souls', d: 'Enemies explode on death for 20 damage', r: 'r', a: m => (m.explodeOnKill += 20) },
  { id: 'feast', n: 'Feast', d: 'Killing an enemy heals 2 HP', r: 'c', a: m => (m.killHeal += 2) },
  { id: 'greed', n: 'Greed', d: '+40% gold', r: 'c', a: m => (m.gold += 0.4) },
  { id: 'thorns', n: 'Spite', d: 'Attackers take 12 damage', r: 'c', a: m => (m.thorns += 12) },
  { id: 'parry', n: 'Flash Mastery', d: 'Perfect-dodge window much wider; perfect dodges heal 4', r: 'r', a: m => { m.parryWindow += 0.15; m.parryHeal += 4; } },
  { id: 'reflect', n: 'Afterimage', d: 'Every dash leaves an afterimage that explodes for 30', r: 'r', a: m => (m.afterBoom = (m.afterBoom || 0) + 30) },
  { id: 'glass', n: 'Glass Cannon', d: '+35% damage, +20% damage taken', r: 'e', a: m => { m.dmg += 0.35; m.frail += 0.2; } },
  { id: 'phoenix', n: 'Phoenix Ember', d: 'Once per expedition, revive at 40% HP', r: 'l', a: m => (m.revive = 1), max: 1 },
  { id: 'avatar', n: 'Avatar', d: 'Your ultimate lasts 50% longer', r: 'e', a: m => (m.ultDur += 0.5) },
  { id: 'execute', n: 'Executioner', d: 'Hits on enemies under 25% HP deal double damage', r: 'e', a: m => (m.execute = 1), max: 1 },
  { id: 'momentum', n: 'Momentum', d: 'Killing an enemy grants +25% speed for 3s', r: 'r', a: m => (m.momentum = 1), max: 1 },
  { id: 'cataclysm', n: 'Cataclysm', d: 'Every 8 seconds, a spirit blast hits all nearby enemies', r: 'l', a: m => (m.cataclysm += 1) },
  // Bladebound
  { id: 'b_combo', n: 'Flowing Cuts', d: 'Sword combos are 15% faster', r: 'c', race: 'blade', a: m => (m.atkSpd += 0.15) },
  { id: 'b_wave', n: 'Moon Crescent', d: 'Your third swing fires a cutting wave', r: 'r', race: 'blade', a: m => (m.wave3 = 1), max: 1 },
  { id: 'b_sigil', n: 'Sigil Echo', d: 'Sigils cast twice', r: 'e', race: 'blade', a: m => (m.sigilTwice = 1), max: 1 },
  { id: 'b_counter', n: "Counter Stance", d: 'Riposte deals triple damage and resets your dodge', r: 'r', race: 'blade', a: m => (m.riposteMul += 1.5) },
  { id: 'b_press', n: 'Crushing Pressure', d: 'Enemies near you take 6 damage per second', r: 'r', race: 'blade', a: m => (m.aura += 6) },
  { id: 'b_elem', n: 'Spirit Whisper', d: 'Your element applies on hits even while sealed (25% chance)', r: 'e', race: 'blade', a: m => (m.sealedElem = 0.25) },
  { id: 'b_rel1', n: 'Lingering Release', d: 'Unsheathe lasts 6 seconds longer', r: 'r', race: 'blade', q: () => P.blade.stage >= 1, a: m => (m.relDur += 6) },
  { id: 'b_rel2', n: 'Twin Technique', d: 'Your release technique fires twice', r: 'e', race: 'blade', q: () => P.blade.stage >= 1, a: m => (m.techTwice = 1), max: 1 },
  { id: 'b_asc', n: 'Absolute Domain', d: 'Ascension domain radius +50% and damage +50%', r: 'l', race: 'blade', q: () => P.blade.stage >= 2, a: m => (m.domain += 0.5) },
  // Maskborn
  { id: 'm_regen', n: 'Rapid Regrowth', d: 'Regenerate 2 HP per second', r: 'r', race: 'mask', a: m => (m.regen += 2) },
  { id: 'm_devour', n: 'Ravenous', d: 'Devouring heals 50% more and grants +20% damage for 5s', r: 'r', race: 'mask', a: m => { m.devourHeal += 0.5; m.devourBuff = 1; } },
  { id: 'm_beam', n: 'Wide Maw', d: 'Beams are 60% wider and deal 30% more', r: 'r', race: 'mask', a: m => { m.beamW += 0.6; m.beamDmg += 0.3; } },
  { id: 'm_claw', n: 'Razor Claws', d: 'Claws hit 20% harder and bleed', r: 'c', race: 'mask', a: m => { m.meleeDmg += 0.2; m.bleed += 0.15; } },
  { id: 'm_hunger', n: 'Starving', d: '+40% Hunger gain', r: 'c', race: 'mask', a: m => (m.resGain += 0.4) },
  { id: 'm_eat', n: 'Swallow Whole', d: 'Devour is instant and also hits nearby enemies', r: 'e', race: 'mask', a: m => (m.fastDevour = 1), max: 1 },
  { id: 'm_carrion', n: 'Carrion Burst', d: 'Devoured bodies explode for 40 damage', r: 'r', race: 'mask', a: m => (m.devourBlast += 40) },
  { id: 'm_rampage', n: 'Endless Rampage', d: 'Kills extend your ultimate by 1s', r: 'e', race: 'mask', a: m => (m.ultExtend = 1), max: 1 },
  { id: 'm_form', n: 'Primal Release', d: 'Your release form gains +30% damage and lifesteal', r: 'l', race: 'mask', q: () => P.mask.stage >= 5, a: m => (m.formPower += 0.3) },
  // Lightwright
  { id: 'l_pierce', n: 'Piercing Light', d: 'Shots pierce 1 more enemy', r: 'c', race: 'light', a: m => (m.pierce += 1) },
  { id: 'l_multi', n: 'Fan of Light', d: '+1 projectile per shot', r: 'e', race: 'light', a: m => (m.projectiles += 1) },
  { id: 'l_boom', n: 'Particle Burst', d: 'Shots explode on hit for 40% damage', r: 'r', race: 'light', a: m => (m.shotBoom += 0.4) },
  { id: 'l_motes', n: 'Particle Harvest', d: '+50% Mote gain; Motes heal 1 HP each pickup', r: 'r', race: 'light', a: m => { m.moteGain += 0.5; m.moteHeal = 1; } },
  { id: 'l_drift', n: 'Radiant Drift', d: 'Driftstep leaves a line of light that damages', r: 'r', race: 'light', a: m => (m.dodgeDmg += 14) },
  { id: 'l_charge', n: 'Overcharge', d: 'Lumen Lance and seals deal +60% damage', r: 'r', race: 'light', a: m => (m.specialDmg += 0.6) },
  { id: 'l_barrier', n: 'Prism Step', d: 'Perfect dodges fire a fan of light', r: 'e', race: 'light', a: m => (m.blockShots = 1), max: 1 },
  { id: 'l_precise', n: 'Precision', d: 'Hits from over 250px deal +35%', r: 'r', race: 'light', a: m => (m.farDmg += 0.35) },
  { id: 'l_wing', n: 'Choir of Wings', d: 'Halcyon fires twice as many homing shots', r: 'l', race: 'light', q: () => P.light.stage >= 2, a: m => (m.wingShots += 1) },
  // Relickin
  { id: 'r_prop', n: 'Heavy Toss', d: 'Thrown objects deal +40% damage', r: 'c', race: 'relic', a: m => (m.propDmg += 0.4) },
  { id: 'r_multi', n: 'Extra Hand', d: 'Hurl one extra object', r: 'e', race: 'relic', a: m => (m.propMulti += 1) },
  { id: 'r_boom', n: 'Explosive Bond', d: 'Thrown objects explode', r: 'r', race: 'relic', a: m => (m.propExplode += 1) },
  { id: 'r_res', n: 'Deep Resonance', d: '+40% Resonance gain', r: 'c', race: 'relic', a: m => (m.resGain += 0.4) },
  { id: 'r_relic', n: 'Polished Relic', d: '+20% relic attack damage', r: 'c', race: 'relic', a: m => { m.meleeDmg += 0.2; m.rangedDmg += 0.2; } },
  { id: 'r_range', n: 'Long Reach', d: 'Lift objects from twice as far', r: 'r', race: 'relic', a: m => (m.propRange += 1) },
  { id: 'r_orbit', n: 'Orbiting Debris', d: 'Two pieces of debris orbit you, hitting enemies', r: 'e', race: 'relic', a: m => (m.orbit += 2) },
  { id: 'r_make', n: 'Everything Is Ammo', d: 'Kills drop a small object you can throw', r: 'r', race: 'relic', a: m => (m.killProp = 1), max: 1 },
  { id: 'r_over', n: 'Unbreakable Bond', d: 'Overbind lasts longer and you take 30% less damage during it', r: 'l', race: 'relic', q: () => P.relic.stage >= 2, a: m => { m.ultDur += 0.4; m.formArmor = 0.3; } },
];

const EVENTS = [
  { id: 'spring', n: 'Spirit Spring', d: 'Warm light rises from a cracked stone basin.', ch: [['Drink deeply (heal 40%)', 'heal40'], ['Bathe in it (+15 max HP)', 'maxhp15']] },
  { id: 'wanderer', n: 'Wounded Wanderer', d: 'A traveler slumps against a wall, clutching a glowing bundle.', ch: [['Give them your strength (-15 HP, gain a rare Echo)', 'rareForHp'], ['Take the bundle (+80 gold, enemies hit harder this act)', 'robGold'], ['Walk on', 'none']] },
  { id: 'altar', n: 'Hungry Altar', d: 'An altar offers power, for a price.', ch: [['Offer blood (-20% max HP, gain an epic Echo)', 'bloodEpic'], ['Leave', 'none']] },
  { id: 'gambler', n: "Gambler's Lantern", d: 'A lantern spirit offers a game of chance.', ch: [['Bet 40 gold (double or nothing)', 'gamble'], ['Decline', 'none']] },
  { id: 'teacher', n: 'Wandering Instructor', d: 'An old fighter offers a quick lesson.', ch: [['Train hard (+2 to a random attribute this run)', 'trainAttr'], ['Rest instead (heal 20%)', 'heal20']] },
  { id: 'cache', n: 'Forgotten Cache', d: 'A sealed chest hums with spirit energy.', ch: [['Break the seal (fight guards, then loot)', 'cacheFight'], ['Leave it', 'none']] },
  { id: 'mirror', n: 'Shard of Self', d: 'A mirror shows you, stronger.', ch: [['Reach for it (upgrade a random Echo you hold)', 'dupe'], ['Shatter it (+60 gold)', 'gold60']] },
];
const RACE_EVENTS = {
  blade: { id: 'whisper', n: 'Whispering Blade', d: 'Your sword hums. Your blade spirit wants to talk.', ch: [['Listen (+3 Spirit Bond, fill your release gauge)', 'bond'], ['Meditate (+40 Focus permanently this run)', 'resmax']] },
  mask: { id: 'carcass', n: 'Ancient Carcass', d: 'The corpse of something enormous lies half-buried.', ch: [['Devour it (+35 essence, -10 HP)', 'essence'], ['Gnaw the marrow (heal 30%)', 'heal30']] },
  light: { id: 'storm', n: 'Particle Storm', d: 'Spirit particles swirl in a blinding storm.', ch: [['Absorb the storm (+50% Mote gain this run)', 'moteStorm'], ['Shelter (heal 25%)', 'heal25']] },
  relic: { id: 'keepsake', n: 'Lost Keepsake', d: 'Someone dropped a charm that still holds a memory.', ch: [['Resonate with it (+30% Resonance and +1 object thrown this run)', 'keepsake'], ['Return it (+50 gold)', 'gold50']] },
};
const RARE_EVENTS = [
  { id: 'duel', n: 'A Wandering Swordmaster', d: 'An old woman in a straw cloak sits on a broken pillar, a plain sword across her knees. "Draw."', boss: 'duelist', ch: [['Accept the duel', 'rareBoss'], ['Run (he lets you go, laughing)', 'none']], w: 5 },
  { id: 'secret', n: 'The Hidden Board', d: 'A figure in mirrored armor plays chess against no one. Every piece looks like someone you have fought.', boss: 'sovereign', ch: [['Sit down', 'rareBoss'], ['Leave quietly', 'none']], w: 1 },
  { id: 'apex', n: 'Wandering Apex', d: 'The dunes ripple. Something huge is swimming through the sand toward you.', boss: 'apexw', ch: [['Hunt it', 'rareBoss'], ['Back away', 'none']], w: 4 },
  { id: 'mentor', n: 'The Old Courier', d: 'A wiry old messenger jogs past, then circles back. "Your footwork is awful. Keep up."', ch: [['Train with her (+1 Speed permanently, +1 dodge charge this run)', 'swiftLesson']], w: 6 },
  { id: 'smith', n: 'The Night Smith', d: 'A smith who forges for spirits offers you a free piece of gear.', ch: [['Take the gear', 'freeItem']], w: 6 },
];

const ACHIEVEMENTS = [
  { id: 'first', n: 'First Blood', d: 'Defeat your first enemy', sh: 10 },
  { id: 'boss1', n: 'Giant Slayer', d: 'Defeat an act boss', sh: 25 },
  { id: 'win', n: 'Destiny Claimed', d: 'Finish a full expedition', sh: 80 },
  { id: 'win_all', n: 'Four Paths', d: 'Finish an expedition with every race', sh: 300 },
  { id: 'kills500', n: 'Unstoppable', d: 'Defeat 500 enemies in total', sh: 60 },
  { id: 'legend', n: 'Legendary Find', d: 'Take a legendary Echo', sh: 30 },
  { id: 'unsheathe', n: 'I Hear You', d: 'Unlock Unsheathe', sh: 40 },
  { id: 'ascend', n: 'Ascended', d: 'Unlock Ascension', sh: 100 },
  { id: 'stalker', n: 'Molting', d: 'Evolve past Husk', sh: 30 },
  { id: 'unmasked', n: 'Unmasked', d: 'Become Unmasked', sh: 100 },
  { id: 'eclipse', n: 'Second Eclipse', d: 'Unlock Eclipse', sh: 150 },
  { id: 'mark', n: 'Only Mine', d: 'Unlock your Lightwright Mark', sh: 40 },
  { id: 'halcyon', n: 'On Wings of Light', d: 'Unlock Halcyon', sh: 100 },
  { id: 'reson', n: 'Resonating', d: 'Reach the Resonance stage', sh: 40 },
  { id: 'total', n: 'Total Bond', d: 'Reach Total Bond', sh: 100 },
  { id: 'rare', n: 'Lucky Encounter', d: 'Meet a rare encounter', sh: 30 },
  { id: 'duel', n: 'Student Surpasses', d: 'Defeat the Wandering Swordmaster', sh: 120 },
  { id: 'secret', n: 'Checkmate', d: 'Defeat the Mirrored Archon', sh: 250 },
  { id: 'wave20', n: 'Into the Rift', d: 'Reach wave 20 in The Rift', sh: 80 },
  { id: 'nohit', n: 'Untouchable', d: 'Clear a combat room without taking damage', sh: 20 },
  { id: 'rich', n: 'Hoarder', d: 'Hold 400 gold in one expedition', sh: 25 },
  { id: 'slot2', n: 'A New Soul', d: 'Create a second character', sh: 20 },
];
