// Canon cast + original story characters, built from the player's own customisation / VRM system
// (hair style + colour, eyes, outfit, haori, accessories, weapon). No ripped assets: every look is a
// combination of our own options tuned to read as the character at a glance.
// Also holds the canon ASSIST definitions (summoned allies on T / G) keyed by cast id.
import { defaultCustom } from './character.js';

// look: overrides merged over defaultCustom(race); colors merged over the race palette.
export const CAST = {
  // ---------------- Gotei 13 ----------------
  ichigo: { name: 'Kurosaki Ichigo', short: 'ICHIGO', color: '#ff8a2a', faction: 'gotei',
    look: { race: 'soul_reaper', height: 1.04, build: 0.6, hair: 'hair_spiky', outfit: 'outfit_shihakusho', weapon: 'wpn_zangetsu_cleaver',
      face: { eyes: 'fierce', eyeSize: 0.95, brows: 'angled', mouth: 'frown', marks: 'none' },
      colors: { hair: '#ff8a2a', eye: '#6a3c1c', glow: '#8ad4ff', cloth_primary: '#1d1c26' } } },
  rukia: { name: 'Kuchiki Rukia', short: 'RUKIA', color: '#bfe9ff', faction: 'gotei', title: 'Captain, 13th Division',
    look: { race: 'soul_reaper', body: 'f', height: 0.86, hair: 'hair_bob_strand', outfit: 'outfit_captain_haori', weapon: 'wpn_sode_white',
      face: { eyes: 'round', eyeSize: 1.12, brows: 'thin', mouth: 'neutral', marks: 'none' },
      colors: { hair: '#14131a', eye: '#5a4aa8', glow: '#bfe9ff' } } },
  renji: { name: 'Abarai Renji', short: 'RENJI', color: '#ff5a3a', faction: 'gotei', title: 'Lieutenant, 6th Division',
    look: { race: 'soul_reaper', height: 1.1, build: 0.65, hair: 'hair_ponytail', outfit: 'outfit_shihakusho', weapon: 'wpn_nodachi', accessories: ['acc_headband', 'acc_badge'],
      face: { eyes: 'sharp', eyeSize: 0.95, brows: 'none', mouth: 'grin', marks: 'tattoo_brow' },
      colors: { hair: '#c8202a', eye: '#5a3a22', glow: '#ff5a3a' } } },
  byakuya: { name: 'Kuchiki Byakuya', short: 'BYAKUYA', color: '#ffb0d0', faction: 'gotei', title: 'Captain, 6th Division',
    look: { race: 'soul_reaper', height: 1.06, build: 0.45, hair: 'hair_long_straight', outfit: 'outfit_captain_haori', weapon: 'wpn_katana', accessories: ['acc_scarf', 'acc_hairpins'],
      face: { eyes: 'narrow', eyeSize: 0.9, brows: 'thin', mouth: 'neutral', marks: 'none' },
      colors: { hair: '#121117', eye: '#3a3448', glow: '#ffb0d0' } } },
  kenpachi: { name: 'Zaraki Kenpachi', short: 'KENPACHI', color: '#ffe24a', faction: 'gotei', title: 'Captain, 11th Division',
    look: { race: 'soul_reaper', height: 1.2, build: 0.9, hair: 'hair_long_spikes', outfit: 'outfit_captain_haori', weapon: 'wpn_nodachi', accessories: ['acc_eyepatch'],
      face: { eyes: 'fierce', eyeSize: 0.85, brows: 'thick', mouth: 'grin', marks: 'scar_eye' },
      colors: { hair: '#141218', eye: '#3a2a1a', skin: '#e4bf9c', glow: '#ffe24a', cloth_primary: '#22202a' } } },
  toshiro: { name: 'Hitsugaya Tōshirō', short: 'TŌSHIRŌ', color: '#9fe6ff', faction: 'gotei', title: 'Captain, 10th Division',
    look: { race: 'soul_reaper', height: 0.84, build: 0.4, hair: 'hair_wild_spikes', outfit: 'outfit_captain_haori', weapon: 'wpn_katana', accessories: ['acc_scarf'],
      face: { eyes: 'sharp', eyeSize: 1.05, brows: 'angled', mouth: 'frown', marks: 'none' },
      colors: { hair: '#eef2f6', eye: '#18a8a0', glow: '#9fe6ff' } } },
  kyoraku: { name: 'Kyōraku Shunsui', short: 'KYŌRAKU', color: '#ff9ac8', faction: 'gotei', title: 'Captain-Commander',
    look: { race: 'soul_reaper', height: 1.12, build: 0.6, hair: 'hair_messy_mid', outfit: 'outfit_captain_haori', weapon: 'wpn_dual_blades', accessories: ['acc_eyepatch', 'acc_hairpins'],
      face: { eyes: 'droopy', eyeSize: 0.9, brows: 'thick', mouth: 'smirk', marks: 'none' },
      colors: { hair: '#3a2a22', eye: '#4a3020', glow: '#ff9ac8', cloth_secondary: '#f4e6ee' } } },
  urahara: { name: 'Urahara Kisuke', short: 'URAHARA', color: '#ff4a6a', faction: 'neutral', title: 'Shopkeeper',
    look: { race: 'soul_reaper', height: 1.08, build: 0.45, hair: 'hair_messy_mid', outfit: 'outfit_captain_haori', weapon: 'wpn_katana',
      face: { eyes: 'droopy', eyeSize: 0.9, brows: 'normal', mouth: 'smirk', marks: 'none' },
      colors: { hair: '#e6d58a', eye: '#5a5040', glow: '#ff4a6a', cloth_primary: '#2f3f2c', cloth_secondary: '#dfe6d8' } } },
  yoruichi: { name: 'Shihōin Yoruichi', short: 'YORUICHI', color: '#ffe080', faction: 'neutral',
    look: { race: 'soul_reaper', body: 'f', height: 0.98, build: 0.5, hair: 'hair_ponytail', outfit: 'outfit_shihakusho', weapon: 'wpn_gauntlets', accessories: ['acc_wraps'],
      face: { eyes: 'sharp', eyeSize: 1.05, brows: 'thin', mouth: 'smirk', marks: 'none' },
      colors: { hair: '#4a2e7a', eye: '#e8c040', skin: '#8f5f3e', glow: '#ffe080', cloth_primary: '#1e1e26' } } },
  // ---------------- humans / Quincy ----------------
  uryu: { name: 'Ishida Uryū', short: 'URYŪ', color: '#8fe3ff', faction: 'quincy', title: 'Last Quincy of the Ishida line',
    look: { race: 'quincy', fan: 'fan_uryu', height: 1.02, build: 0.4, hair: 'hair_side_part', outfit: 'outfit_quincy_uniform', weapon: 'wpn_quincy_bow', accessories: ['acc_glasses', 'acc_pendant'],
      face: { eyes: 'narrow', eyeSize: 0.95, brows: 'thin', mouth: 'neutral', marks: 'none' },
      colors: { hair: '#1a1d2a', eye: '#2a3a6a', glow: '#8fe3ff' } } },
  orihime: { name: 'Inoue Orihime', short: 'ORIHIME', color: '#ffd24a', faction: 'neutral',
    look: { race: 'soul_reaper', body: 'f', height: 0.96, hair: 'hair_long_straight', outfit: 'outfit_casual', weapon: 'wpn_gauntlets', accessories: ['acc_hairpins'],
      face: { eyes: 'wide', eyeSize: 1.15, brows: 'raised', mouth: 'neutral', marks: 'none' },
      colors: { hair: '#ff8a3a', eye: '#7a5a42', glow: '#ffd24a' } } },
  chad: { name: 'Sado Yasutora', short: 'CHAD', color: '#ff6a2a', faction: 'neutral',
    look: { race: 'soul_reaper', height: 1.24, build: 0.95, hair: 'hair_messy_mid', outfit: 'outfit_casual', weapon: 'wpn_gauntlets', accessories: ['acc_pendant'],
      face: { eyes: 'narrow', eyeSize: 0.8, brows: 'thick', mouth: 'neutral', marks: 'none' },
      colors: { hair: '#2a1e18', eye: '#2a1e18', skin: '#a8744a', glow: '#ff6a2a' } } },
  haschwalth: { name: 'Jugram Haschwalth', short: 'HASCHWALTH', color: '#8fe3ff', faction: 'quincy', title: 'Revenant of the Balance',
    look: { race: 'quincy', fan: 'fan_jugram', height: 1.04, build: 0.5, hair: 'hair_long_straight', outfit: 'outfit_quincy_sternritter', weapon: 'wpn_katana', accessories: ['acc_pendant'],
      face: { eyes: 'narrow', eyeSize: 0.9, brows: 'thin', mouth: 'neutral', marks: 'none' },
      colors: { hair: '#eadca8', eye: '#3a5a8a', cloth_primary: '#f2f3f6', cloth_secondary: '#dfe3ec', cloth_accent: '#1d2230', glow: '#a8dcff' } } },
  // ---------------- Arrancar ----------------
  grimmjow: { name: 'Grimmjow Jaegerjaquez', short: 'GRIMMJOW', color: '#4ab8ff', faction: 'arrancar', title: 'Former Sexta Espada',
    look: { race: 'hollow', height: 1.08, build: 0.65, hair: 'hair_wild_spikes', outfit: 'outfit_arrancar_open', weapon: 'wpn_katana', mask: 'mask_jaw_fragment', accessories: ['acc_hole'],
      face: { eyes: 'fierce', eyeSize: 0.95, brows: 'angled', mouth: 'grin', marks: 'tear_lines' },
      colors: { hair: '#4ab8ff', eye: '#3ac8ff', glow: '#4ab8ff' } } },
  nel: { name: 'Nelliel Tu Odelschwanck', short: 'NEL', color: '#ff5aa8', faction: 'arrancar', title: 'Former Tercera Espada',
    look: { race: 'hollow', body: 'f', height: 1.0, hair: 'hair_long_flowing', outfit: 'outfit_arrancar', weapon: 'wpn_katana', mask: 'mask_horn_fragment', accessories: [],
      face: { eyes: 'round', eyeSize: 1.1, brows: 'normal', mouth: 'neutral', marks: 'face_paint' },
      colors: { hair: '#3ed2a8', eye: '#7a5a3a', glow: '#ff5aa8' } } },
  // ---------------- Muken ----------------
  aizen: { name: 'Aizen Sōsuke', short: 'AIZEN', color: '#b08aff', faction: 'none', title: 'Prisoner of Muken',
    look: { race: 'soul_reaper', height: 1.08, build: 0.5, hair: 'hair_slicked_back', outfit: 'outfit_arrancar', weapon: 'wpn_katana',
      face: { eyes: 'narrow', eyeSize: 0.92, brows: 'thin', mouth: 'smirk', marks: 'none' },
      colors: { hair: '#3a2a1e', eye: '#5a3a22', glow: '#b08aff', cloth_primary: '#f1efe8', cloth_secondary: '#e6e2da' } } },
  // ---------------- ORIGINAL characters (this story) ----------------
  enra: { name: 'Shikkoku Enra', short: 'ENRA', color: '#ff3a1a', faction: 'hell', title: 'The First Condemned',
    look: { race: 'soul_reaper', height: 1.14, build: 0.6, hair: 'hair_long_flowing', outfit: 'outfit_tensa_coat', weapon: 'wpn_nodachi', mask: 'mask_helmet',
      face: { eyes: 'sharp', eyeSize: 0.9, brows: 'thin', mouth: 'neutral', marks: 'tattoo_cheek' },
      colors: { hair: '#e8e4ee', eye: '#ff3a1a', skin: '#e2cbbb', glow: '#ff3a1a', cloth_primary: '#140c10' } } },
  ashina: { name: 'Ashina Kurōdo', short: 'ASHINA', color: '#ff7a3a', faction: 'hell', title: 'First Shackle · The Deserter',
    look: { race: 'soul_reaper', height: 1.06, build: 0.6, hair: 'hair_undercut', outfit: 'outfit_shihakusho', weapon: 'wpn_spear', mask: 'mask_jaw_fragment',
      face: { eyes: 'sharp', eyeSize: 0.9, brows: 'angled', mouth: 'frown', marks: 'scar_cheek' },
      colors: { hair: '#7a7a86', eye: '#ff7a3a', glow: '#ff7a3a', cloth_primary: '#2a1416' } } },
  gerhild: { name: 'Gerhild Sanft', short: 'GERHILD', color: '#ff8aa0', faction: 'hell', title: 'Second Shackle · The Unforgiven',
    look: { race: 'quincy', body: 'f', height: 1.0, hair: 'hair_hime', outfit: 'outfit_quincy_sternritter', weapon: 'wpn_seele_schneider',
      face: { eyes: 'narrow', eyeSize: 1, brows: 'thin', mouth: 'neutral', marks: 'tear_lines' },
      colors: { hair: '#c8c0d8', eye: '#c02040', glow: '#ff8aa0', cloth_accent: '#8a1a2a' } } },
  calavera: { name: 'Calavera Negra', short: 'CALAVERA', color: '#ff2a4a', faction: 'hell', title: 'Third Shackle · The Hungering Crown',
    look: { race: 'hollow', height: 1.16, build: 0.7, hair: 'hair_long_spikes', outfit: 'outfit_arrancar', weapon: 'wpn_arrancar_claws', mask: 'mask_full_hollow', accessories: ['acc_hole'],
      face: { eyes: 'fierce', eyeSize: 0.9, brows: 'none', mouth: 'fang', marks: 'none' },
      colors: { hair: '#101014', eye: '#ff2a4a', glow: '#ff2a4a', cloth_primary: '#1a1a1e', cloth_secondary: '#a01020' } } },
};

// full custom for buildCharacter / spawnEnemy({custom})
export function castCustom(id) {
  const d = CAST[id]; if (!d) return defaultCustom('soul_reaper');
  const c = defaultCustom(d.look.race); const base = c.colors;
  Object.assign(c, JSON.parse(JSON.stringify(d.look)));
  c.colors = { ...base, ...(d.look.colors || {}) };
  c.face = { ...defaultCustom(d.look.race).face, ...(d.look.face || {}) };
  if (!c.accessories) c.accessories = [];
  c.name = d.name;
  return c;
}
export const castColor = (id) => (CAST[id] || {}).color || '#ffd24a';
export const castShort = (id) => (CAST[id] || {}).short || String(id).toUpperCase();

// ---------------- canon assists (T / G) ----------------
// Each entry is in the shape main.js's assist handler expects: { short, name, quote, custom, ability, heal? }
const ASSIST = {
  rukia: { quote: 'Tsugi no Mai: Hakuren!', ability: { id: 'ast_hakuren', name: 'Tsugi no Mai: Hakuren', kanji: '次の舞 白漣', gameplay: { type: 'aoe', damage: 260, radius: 7, range: 10, element: 'ice', status: 'freeze', duration: 3 }, vfx: { color: '#bfe9ff', shape: 'pillar' } } },
  renji: { quote: 'Hihiō Zabimaru!', ability: { id: 'ast_zabimaru', name: 'Hikotsu Taihō', kanji: '狒骨大砲', gameplay: { type: 'beam', damage: 300, range: 40, radius: 2, element: 'fire' }, vfx: { color: '#ff5a3a', color2: '#ffd0a0', shape: 'beam' } } },
  ichigo: { quote: 'Getsuga... Tenshō!', ability: { id: 'ast_getsuga', name: 'Getsuga Tenshō', kanji: '月牙天衝', gameplay: { type: 'projectile', damage: 320, range: 40, radius: 2.6, speed: 34, hits: 2 }, vfx: { color: '#8ad4ff', color2: '#101018', shape: 'crescent' } } },
  byakuya: { quote: 'Scatter, Senbonzakura.', ability: { id: 'ast_senbon', name: 'Senbonzakura', kanji: '千本桜', gameplay: { type: 'aoe', damage: 300, hits: 6, radius: 8, range: 12 }, vfx: { color: '#ffb0d0', shape: 'petals' } } },
  kenpachi: { quote: 'Ha! Don\'t hog the fun!', ability: { id: 'ast_kenpachi', name: 'Kendō: Tsuki', kanji: '剣道', gameplay: { type: 'aoe', damage: 360, radius: 6, range: 8 }, vfx: { color: '#ffe24a', shape: 'ring' } } },
  toshiro: { quote: 'Sit upon the frozen heavens, Hyōrinmaru!', ability: { id: 'ast_hyorin', name: 'Ryūsenka', kanji: '竜霰架', gameplay: { type: 'aoe', damage: 280, radius: 6, range: 12, element: 'ice', status: 'freeze', duration: 2.5 }, vfx: { color: '#9fe6ff', shape: 'pillar' } } },
  yoruichi: { quote: 'Shunkō!', ability: { id: 'ast_shunko', name: 'Shunkō', kanji: '瞬閧', gameplay: { type: 'aoe', damage: 280, radius: 6, range: 10, element: 'lightning', status: 'stun' }, vfx: { color: '#ffe080', shape: 'ring' } } },
  urahara: { quote: 'Nake, Benihime.', ability: { id: 'ast_benihime', name: 'Benihime: Nake', kanji: '啼け紅姫', gameplay: { type: 'projectile', damage: 260, range: 36, radius: 2.2, speed: 30 }, vfx: { color: '#ff4a6a', shape: 'crescent' } } },
  uryu: { quote: 'Licht Regen!', ability: { id: 'ast_licht', name: 'Licht Regen', kanji: '光の雨', gameplay: { type: 'aoe', damage: 280, hits: 8, radius: 8, range: 20 }, vfx: { color: '#8fe3ff', shape: 'arrows' } } },
  orihime: { quote: 'Sōten Kisshun — I reject!', heal: true, ability: { id: 'ast_soten', name: 'Sōten Kisshun', kanji: '双天帰盾', gameplay: { type: 'heal', damage: 400, duration: 3 }, vfx: { color: '#ffd24a', shape: 'dome' } } },
  chad: { quote: 'El Directo!', ability: { id: 'ast_directo', name: 'El Directo', kanji: '巨人の右腕', gameplay: { type: 'beam', damage: 300, range: 30, radius: 2.2 }, vfx: { color: '#ff6a2a', color2: '#ffffff', shape: 'beam' } } },
  grimmjow: { quote: 'Gran Rey Cero!', ability: { id: 'ast_granrey', name: 'Gran Rey Cero', kanji: '王虚の閃光', gameplay: { type: 'beam', damage: 340, range: 45, radius: 2.4 }, vfx: { color: '#4ab8ff', color2: '#ffffff', shape: 'beam' } } },
  nel: { quote: 'Cero Doble!', ability: { id: 'ast_doble', name: 'Cero Doble', kanji: '虚閃 二重', gameplay: { type: 'beam', damage: 300, range: 40, radius: 2 }, vfx: { color: '#ff5aa8', color2: '#ffffff', shape: 'beam' } } },
  ashina: { quote: 'Fine. One debt repaid.', ability: { id: 'ast_ashina', name: 'Chain Spear', kanji: '鎖槍', gameplay: { type: 'beam', damage: 300, range: 30, radius: 1.8 }, vfx: { color: '#ff7a3a', shape: 'beam' } } },
};
export function assistDef(id) {
  const d = CAST[id], a = ASSIST[id]; if (!d || !a) return null;
  return { id, short: d.short, name: d.name, quote: a.quote, ability: a.ability, heal: !!a.heal, custom: { ...castCustom(id) } };
}
// starting allies per race (before an allegiance is chosen)
export const RACE_ALLIES = { soul_reaper: ['rukia', 'renji'], quincy: ['uryu', 'orihime'], hollow: ['grimmjow', 'nel'] };
