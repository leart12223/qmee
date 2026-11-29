// ================= CONTENT EXPANSION =================
// New modifier keys, ~150 extra Echoes (element/mark/object/path specific, form-only, duo), ~110 extra gear pieces
// (sets with bonuses, legendaries that change how you fight, boss-exclusive drops) and 3-branch skill trees.
const NEW_MODS = { bossDmg: 0, eliteDmg: 0, statusDmg: 0, lowHpDmg: 0, fullHpDmg: 0, firstHit: 0, critHeal: 0, critBoom: 0, dashHeal: 0, dashGuard: 0, dashBurn: 0, dashChill: 0, dashShock: 0, dashBleed: 0,
  killUlt: 0, killRes: 0, roomHeal: 0, flashLong: 0, flashDmg: 0, formDmg: 0, goldDmg: 0, comboDmg: 0, frostNova: 0, chainShock: 0, stormcall: 0, echoStrike: 0, bladeWave: 0, afterBoom: 0, crowdDmg: 0, soloDmg: 0, startShield: 0 };
{ const bm = baseMods; baseMods = function () { return Object.assign(bm(), NEW_MODS); }; }
const hasUp = id => !!(R && R.ups && R.ups.some(u => u.id === id));
const awakened = () => P.race === 'blade' ? P.blade.stage >= 1 : P.race === 'mask' ? P.mask.stage >= 5 : P.race === 'light' ? P.light.stage >= 2 : P.relic.stage >= 2;
function U(id, n, d, r, mods, o = {}) { UPGRADES.push(Object.assign({ id, n, d, r, a: (m, g) => { for (const k in mods) m[k] = (m[k] || 0) + mods[k]; if (o.heal && g) heal(o.heal); } }, o)); }

// ----- universal -----
U('giant', 'Giantslayer', '+20% damage to bosses', 'c', { bossDmg: 0.2 }, { t: 'boss' });
U('elitek', 'Elite Hunter', '+30% damage to elites', 'c', { eliteDmg: 0.3 });
U('opport', 'Opportunist', '+18% damage to enemies with any status effect', 'c', { statusDmg: 0.18 }, { t: 'status' });
U('desper', 'Desperation', '+35% damage while under 40% HP', 'r', { lowHpDmg: 0.35 }, { t: 'risk' });
U('pristine', 'Pristine', '+25% damage while at full HP', 'r', { fullHpDmg: 0.25 });
U('ambush', 'Ambush', 'The first hit on each enemy deals +60%', 'c', { firstHit: 0.6 });
U('bloodcrit', 'Red Crits', 'Critical hits heal 2 HP', 'r', { critHeal: 2 }, { t: 'crit' });
U('critboom', 'Critical Mass', 'Critical hits burst for 12 damage around the target', 'e', { critBoom: 12 }, { t: 'crit' });
U('dashmend', 'Mending Step', 'Every dash heals 2 HP', 'c', { dashHeal: 2 }, { t: 'dash' });
U('dashguard', 'Guarded Step', 'Take 40% less damage for 1s after you dash', 'r', { dashGuard: 0.4 }, { t: 'dash' });
U('emberdash', 'Ember Dash', 'Enemies near where you dash from start burning', 'c', { dashBurn: 1 }, { t: 'dash' });
U('frostdash', 'Frost Dash', 'Enemies near where you dash from are chilled', 'c', { dashChill: 1 }, { t: 'dash' });
U('voltdash', 'Volt Dash', 'Enemies near where you dash from are shocked', 'c', { dashShock: 1 }, { t: 'dash' });
U('razordash', 'Razor Dash', 'Enemies near where you dash from bleed', 'c', { dashBleed: 1 }, { t: 'dash' });
U('afterb', 'Phantom Step', 'Every dash leaves a mark that explodes for 26', 'r', { afterBoom: 26 }, { t: 'dash' });
U('reaper', 'Reaper\'s Due', 'Kills fill 4% of your ultimate', 'r', { killUlt: 4 }, { t: 'kill' });
U('feed', 'Spirit Feed', 'Kills restore 8 resource', 'c', { killRes: 8 }, { t: 'kill' });
U('breather', 'Breather', 'Heal 8 HP after every cleared room', 'c', { roomHeal: 8 });
U('breather2', 'Second Breath', 'Heal 18 HP after every cleared room', 'r', { roomHeal: 18 });
U('longflash', 'Long Flash', 'Flash (after a perfect dodge) lasts 60% longer', 'r', { flashLong: 0.6 }, { t: 'dash' });
U('flashblade', 'Flash Fury', '+30% damage during Flash', 'r', { flashDmg: 0.3 }, { t: 'dash' });
U('formfury', 'Released Fury', '+20% damage while transformed', 'r', { formDmg: 0.2 }, { t: 'form' });
U('miser', 'Miser\'s Edge', '+1% damage per 100 gold carried (max +25%)', 'r', { goldDmg: 1 });
U('rhythm', 'Rhythm', 'Hitting continuously builds up to +30% damage', 'r', { comboDmg: 0.3 }, { t: 'combo' });
U('frostnova', 'Frost Nova', 'Frozen enemies shatter in an icy burst when killed', 'e', { frostNova: 30 }, { t: 'chill' });
U('arc', 'Arc Lightning', 'Hitting a shocked enemy arcs 8 damage to another', 'r', { chainShock: 8 }, { t: 'shock' });
U('stormc', 'Stormcaller', 'Every 4s, lightning strikes the nearest enemy for 30', 'e', { stormcall: 30 }, { t: 'shock' });
U('echoes', 'Resounding Blows', 'Every 5th hit repeats for 50% damage', 'r', { echoStrike: 5 }, { t: 'combo' });
U('crowd', 'Crowd Control', '+4% damage per nearby enemy (max +24%)', 'c', { crowdDmg: 0.04 });
U('lone', 'Lone Wolf', '+25% damage when only one enemy remains', 'c', { soloDmg: 0.25 });
U('bulwark', 'Bulwark', 'Start each fight with a shield that absorbs 25 damage', 'r', { startShield: 25 });
U('vig2', 'Great Vigor', '+40 max HP and heal 40', 'r', { maxHp: 40 }, { heal: 40 });
U('might2', 'Overwhelming Might', '+22% damage', 'r', { dmg: 0.22 });
U('swift2', 'Wind Runner', '+15% move speed, dash 20% farther', 'r', { moveSpd: 0.15, dodgeDist: 0.2 }, { t: 'dash' });
U('ironskin', 'Iron Skin', '-15% damage taken', 'e', { armor: 0.15 });
U('hunter', 'Hunter\'s Mark', '+10% crit chance, +20% crit damage', 'r', { crit: 0.1, critDmg: 0.2 }, { t: 'crit' });
U('vamp', 'Vampiric', 'Heal 5% of damage dealt', 'e', { lifesteal: 0.05 });
U('caster', 'Spellweaver', '+30% special damage, -15% special cooldown', 'r', { specialDmg: 0.3, specialCdr: 0.15 });
U('ultstr', 'Overflowing', 'Ultimate fills 40% faster', 'e', { ultGain: 0.4 }, { t: 'form' });
U('trinity', 'Trinity', 'Burn, chill and shock chances +10% each', 'e', { burn: 0.1, chill: 0.1, shock: 0.1 }, { t: 'status' });
U('bloodlet', 'Bloodletter', 'Bleed chance +25%', 'c', { bleed: 0.25 }, { t: 'bleed' });
U('ember2', 'Inferno', 'Burn chance +30%', 'r', { burn: 0.3 }, { t: 'burn' });
U('frost2', 'Deep Freeze', 'Chill chance +30%', 'r', { chill: 0.3 }, { t: 'chill' });
U('volt2', 'High Voltage', 'Shock chance +28%', 'r', { shock: 0.28 }, { t: 'shock' });
U('lucky', 'Lucky Star', '+60% gold and +5% crit', 'c', { gold: 0.6, crit: 0.05 });
U('ward2', 'Spirit Barrier', 'Start each fight with a 50 damage shield', 'e', { startShield: 50 });
U('reaper2', 'Harvest', 'Kills heal 4 and fill 3% ultimate', 'e', { killHeal: 4, killUlt: 3 }, { t: 'kill' });
U('godspeed', 'Godspeed', '+1 dash charge, dashes heal 3 and leave explosions', 'l', { dodgeCharges: 1, dashHeal: 3, afterBoom: 40 }, { t: 'dash' });
U('apex', 'Apex Predator', '+40% damage to bosses and elites', 'l', { bossDmg: 0.4, eliteDmg: 0.4 }, { t: 'boss' });
U('limitless', 'Limitless', '+30% damage, +30% attack speed, +30 max HP', 'l', { dmg: 0.3, atkSpd: 0.3, maxHp: 30 });

// ----- duo Echoes (need two specific Echoes) -----
const DUO = [
  ['steam', 'Scalding Steam', 'burn', 'chill', 'Burning AND chilled enemies take +50% damage', { statusDmg: 0.3, burn: 0.1, chill: 0.1 }],
  ['plasma', 'Plasma', 'burn', 'shock', 'Shocks arc 12 and burns spread on death', { chainShock: 12, wildfire: 1 }],
  ['superc', 'Superconductor', 'chill', 'shock', 'Shocked enemies freeze faster; frozen ones arc lightning', { chill: 0.15, chainShock: 10 }],
  ['hemorr', 'Crimson Storm', 'bleed', 'shock', 'Bleeds and shocks stack: +25% status damage', { statusDmg: 0.25, bleed: 0.1 }],
  ['phoenixd', 'Phoenix Step', 'ashstep', 'dashmend', 'Burning trail and dashes heal 5', { dashHeal: 3, dashBurn: 1 }],
  ['tempest', 'Tempest', 'stormstep', 'stormc', 'Lightning strikes twice as hard', { stormcall: 30, dodgeNova: 1 }],
  ['execu2', 'Guillotine', 'execute', 'brutal', 'Executions also crit for +60% crit damage', { critDmg: 0.6, execute: 1 }],
  ['bloodpact', 'Blood Pact', 'leech', 'glass', 'Lifesteal doubles while you take extra damage', { lifesteal: 0.05 }],
  ['gilded', 'Gilded Blade', 'greed', 'miser', 'Gold makes you even stronger (+1% per 100 more)', { goldDmg: 1, gold: 0.3 }],
  ['tornado', 'Whirlwind', 'quick', 'rhythm', 'Combos build faster and hit faster', { atkSpd: 0.15, comboDmg: 0.2 }],
  ['juggern', 'Juggernaut', 'ward', 'vigor', '-10% damage taken and +40 max HP', { armor: 0.1, maxHp: 40 }],
  ['shadowf', 'Shadow Flash', 'parry', 'longflash', 'Flash lasts even longer and heals 6 on trigger', { flashLong: 0.5, parryHeal: 6 }],
  ['deathw', 'Death Wave', 'explode', 'reaper', 'Kill explosions deal +30 and fill ultimate', { explodeOnKill: 30, killUlt: 2 }],
  ['avalanche', 'Avalanche', 'shatter', 'frostnova', 'Shatter bursts are twice as big', { frostNova: 40 }],
  ['stormlord', 'Storm Lord', 'storm', 'overload', 'Overload explosions chain', { chainShock: 15, shock: 0.1 }],
  ['ascetic', 'Ascetic', 'pristine', 'bulwark', 'Shields last and full-HP damage +20%', { fullHpDmg: 0.2, startShield: 30 }],
  ['berserk', 'Berserker', 'desper', 'momentum', 'Low HP: +25% more damage and speed', { lowHpDmg: 0.25, moveSpd: 0.1 }],
  ['ritual', 'Ritual Circle', 'caster', 'focus', 'Special cooldowns -25%', { specialCdr: 0.25 }],
  ['ascend2', 'Transcendent', 'avatar', 'formfury', 'Transformed: +30% damage, ultimate lasts longer', { formDmg: 0.3, ultDur: 0.3 }],
  ['hydra', 'Hydra', 'echoes', 'critboom', 'Crits burst harder and land more often', { crit: 0.05, critBoom: 15 }],
];
for (const [id, n, a, b, d, m] of DUO) { const na = (UPGRADES.find(u => u.id === a) || {}).n || a, nb = (UPGRADES.find(u => u.id === b) || {}).n || b; U(id, 'Duo · ' + n, d + ` (needs ${na} + ${nb})`, 'e', m, { q: () => hasUp(a) && hasUp(b), t: 'duo', max: 1 }); }

// ----- Bladebound: element sets, shapes, release-only -----
for (const el in ELEMENTS) {
  const E_ = ELEMENTS[el];
  U('el_' + el + '1', E_.n + ' Attunement', `Your sealed blade applies ${E_.n.toLowerCase()} more often (+20%) and +15% damage to affected enemies`, 'r', { sealedElem: 0.2, statusDmg: 0.15 }, { race: 'blade', q: () => P.blade.element === el, t: 'elem' });
  U('el_' + el + '2', E_.n + ' Mastery', `${E_.tech} deals +40% damage and recharges 20% faster`, 'e', { specialDmg: 0.4, specialCdr: 0.2 }, { race: 'blade', q: () => P.blade.element === el && P.blade.stage >= 1, t: 'elem' });
}
U('b_draw', 'Quick Draw', 'The first swing of each combo deals +40%', 'c', { firstHit: 0.3, atkSpd: 0.05 }, { race: 'blade' });
U('b_iai', 'Iaido', 'Dash strikes deal +50% and crit more often', 'r', { dodgeDmg: 0.5, crit: 0.05 }, { race: 'blade', t: 'dash' });
U('b_flow', 'Flowing Water', 'Dashing restores 10 Focus', 'c', { dashHeal: 1, killRes: 4 }, { race: 'blade', t: 'dash' });
U('b_sigil2', 'Sigil Scholar', 'Sigils deal +35% and cost less', 'r', { specialDmg: 0.35, resGain: 0.2 }, { race: 'blade' });
U('b_twinb', 'Twin Fang', 'Swings are 20% faster and bleed', 'r', { atkSpd: 0.2, bleed: 0.12 }, { race: 'blade', q: () => P.blade.shape === 'twin' });
U('b_reap', 'Harvest Moon', 'Scythe arcs heal on kill and reach farther', 'r', { killHeal: 3, clawReach: 0.2 }, { race: 'blade', q: () => P.blade.shape === 'scythe' });
U('b_heavy', 'Mountain Cleaver', 'Greatsword hits +30% and stagger bosses longer', 'r', { meleeDmg: 0.3 }, { race: 'blade', q: () => P.blade.shape === 'greatsword' });
U('b_chainw', 'Coiled Chain', 'Chain blade reaches farther and shocks', 'r', { clawReach: 0.25, shock: 0.12 }, { race: 'blade', q: () => P.blade.shape === 'chain' });
U('b_long', 'Perfect Form', 'Longblade crits +12%', 'r', { crit: 0.12 }, { race: 'blade', q: () => P.blade.shape === 'longblade' });
U('b_unsh1', 'Released Edge', 'While Unsheathed: +25% damage', 'r', { formDmg: 0.25 }, { race: 'blade', q: () => P.blade.stage >= 1, t: 'form' });
U('b_unsh2', 'Blade Spirit\'s Favour', 'While Unsheathed: kills extend it by 1s', 'e', { ultExtend: 1 }, { race: 'blade', q: () => P.blade.stage >= 1, t: 'form' });
U('b_asc2', 'Living Domain', 'Ascension domain +40% damage and +30% duration', 'l', { domain: 0.4, ultDur: 0.3 }, { race: 'blade', q: () => P.blade.stage >= 2, t: 'form' });
U('b_press2', 'Spirit Pressure', 'Crushing pressure grows: nearby enemies take more', 'e', { aura: 6 }, { race: 'blade' });
U('b_focus', 'Calm Mind', '+50% Focus regen', 'c', { resRegen: 0.5 }, { race: 'blade' });
// ----- Maskborn: paths, mutations, release-only -----
U('m_swift', 'Hunting Sprint', 'Swift path: +15% speed and claws +15%', 'r', { moveSpd: 0.15, meleeDmg: 0.15 }, { race: 'mask', q: () => P.mask.path === 'swift' });
U('m_swift2', 'Blur', 'Swift path: +1 dash and dashes bleed', 'e', { dodgeCharges: 1, dashBleed: 1 }, { race: 'mask', q: () => P.mask.path === 'swift', t: 'dash' });
U('m_brute', 'Bulk', 'Brute path: +50 max HP', 'r', { maxHp: 50 }, { race: 'mask', q: () => P.mask.path === 'brute', heal: 50 });
U('m_brute2', 'Earthshaker', 'Brute path: -15% damage taken, +20% damage to bosses', 'e', { armor: 0.15, bossDmg: 0.2 }, { race: 'mask', q: () => P.mask.path === 'brute' });
U('m_mend', 'Regenerator', 'Mender path: +2 HP/s', 'r', { regen: 2 }, { race: 'mask', q: () => P.mask.path === 'mender' });
U('m_mend2', 'Symbiosis', 'Mender path: devouring heals double', 'e', { devourHeal: 1, biteHeal: 0.5 }, { race: 'mask', q: () => P.mask.path === 'mender' });
U('m_pack', 'Pack Instinct', '+5% damage per nearby enemy', 'c', { crowdDmg: 0.05 }, { race: 'mask' });
U('m_scent', 'Blood Scent', '+30% damage to bleeding enemies', 'r', { statusDmg: 0.3, bleed: 0.1 }, { race: 'mask', t: 'bleed' });
U('m_maw2', 'Abyssal Maw', 'Beams +50% damage', 'e', { beamDmg: 0.5 }, { race: 'mask' });
U('m_gorge', 'Gorger', 'Devour gives +50% essence and heals', 'r', { essence: 0.5, devourHeal: 0.5 }, { race: 'mask' });
U('m_hide', 'Hardened Hide', '-10% damage taken, attackers take 10', 'c', { armor: 0.1, thorns: 10 }, { race: 'mask' });
U('m_acid', 'Caustic', 'Claws inflict burn', 'c', { burn: 0.2 }, { race: 'mask', t: 'burn' });
U('m_rel1', 'Unleashed', 'Released form: +30% damage', 'e', { formPower: 0.3 }, { race: 'mask', q: () => P.mask.stage >= 5, t: 'form' });
U('m_rel2', 'Insatiable', 'Released form: kills heal 4', 'r', { killHeal: 4, formDmg: 0.1 }, { race: 'mask', q: () => P.mask.stage >= 5, t: 'form' });
U('m_ecl', 'Black Sun', 'Eclipse: burn everything near you harder', 'l', { formPower: 0.4, aura: 10 }, { race: 'mask', q: () => P.mask.eclipse, t: 'form' });
U('m_stalk', 'Stalker\'s Patience', '+40% damage on the first hit', 'r', { firstHit: 0.4 }, { race: 'mask', q: () => P.mask.stage >= 1 });
U('m_frenzy', 'Feeding Frenzy', 'Kills restore 12 Hunger', 'c', { killRes: 12 }, { race: 'mask', t: 'kill' });
// ----- Lightwright: weapons, marks, Halcyon-only -----
for (const w in LIGHT_WEAPONS) U('lw_' + w, LIGHT_WEAPONS[w].n + ' Expert', `${LIGHT_WEAPONS[w].n}: +20% ranged damage and +10% attack speed`, 'r', { rangedDmg: 0.2, atkSpd: 0.1 }, { race: 'light', q: () => P.light.weapon === w });
for (const k in MARK_POWERS) {
  U('mk_' + k + '1', MARK_POWERS[k].n + ' Focus', `Mark of ${MARK_POWERS[k].n}: +15% damage and +10% crit`, 'r', { dmg: 0.15, crit: 0.1 }, { race: 'light', q: () => P.light.mark === k, t: 'mark' });
  U('mk_' + k + '2', MARK_POWERS[k].n + ' Ascendant', `Mark of ${MARK_POWERS[k].n}: ultimate fills 30% faster, +20% damage to bosses`, 'e', { ultGain: 0.3, bossDmg: 0.2 }, { race: 'light', q: () => P.light.mark === k, t: 'mark' });
}
U('l_volley', 'Volley', '+1 projectile, -10% damage per shot', 'r', { projectiles: 1, rangedDmg: -0.1 }, { race: 'light' });
U('l_sniper', 'Long Watch', 'Hits from far away deal +25%', 'c', { farDmg: 0.25 }, { race: 'light' });
U('l_dashshot', 'Running Fire', 'Dashes fire a fan of light', 'r', { dodgeNova: 1, afterBoom: 18 }, { race: 'light', t: 'dash' });
U('l_mote2', 'Mote Engine', 'Motes heal 2 and grant resource', 'r', { moteHeal: 1, moteGain: 0.3 }, { race: 'light' });
U('l_halo', 'Halo', 'Halcyon: +30% damage and homing shots', 'e', { formDmg: 0.3, wingShots: 1 }, { race: 'light', q: () => P.light.stage >= 2, t: 'form' });
U('l_seraph', 'Seraphic', 'Halcyon lasts 40% longer', 'l', { ultDur: 0.4, formDmg: 0.2 }, { race: 'light', q: () => P.light.stage >= 2, t: 'form' });
U('l_prism', 'Prismatic', 'Shots burn, chill and shock (+8% each)', 'r', { burn: 0.08, chill: 0.08, shock: 0.08 }, { race: 'light', t: 'status' });
U('l_pierce2', 'Lance of Dawn', 'Shots pierce 2 more enemies', 'e', { pierce: 2 }, { race: 'light' });
// ----- Relickin: objects, Overbind-only -----
for (const k in RELICS) {
  U('ro_' + k + '1', RELICS[k].n + ' Keepsake', `${RELICS[k].n}: +20% relic damage and +20% Resonance`, 'r', { meleeDmg: 0.2, resGain: 0.2 }, { race: 'relic', q: () => P.relic.object === k, t: 'object' });
  U('ro_' + k + '2', RELICS[k].n + ' Heirloom', `${RELICS[k].n}: -10% damage taken, +15% damage`, 'e', { armor: 0.1, dmg: 0.15 }, { race: 'relic', q: () => P.relic.object === k, t: 'object' });
}
U('r_juggle', 'Juggler', 'Lift one more object and throw it 30% harder', 'r', { propMulti: 1, propDmg: 0.3 }, { race: 'relic' });
U('r_shrap', 'Shrapnel', 'Thrown objects explode for more', 'r', { propExplode: 1, propDmg: 0.2 }, { race: 'relic' });
U('r_guard', 'Guardian Bond', 'Start each fight with a 40 shield', 'r', { startShield: 40 }, { race: 'relic' });
U('r_orbit2', 'Satellite', 'One more orbiting piece', 'e', { orbit: 1 }, { race: 'relic' });
U('r_over2', 'Overflowing Bond', 'Overbind: +30% damage', 'e', { formDmg: 0.3 }, { race: 'relic', q: () => P.relic.stage >= 2, t: 'form' });
U('r_total', 'One Soul', 'Total Bond: +25% damage and kills heal', 'l', { formDmg: 0.25, killHeal: 4 }, { race: 'relic', q: () => P.relic.stage >= 3, t: 'form' });
U('r_scrap', 'Scrapper', 'Kills drop throwable objects more often', 'c', { killProp: 1, killRes: 5 }, { race: 'relic' });
U('r_bond', 'Unbroken', '+30 max HP, +10% Resonance', 'c', { maxHp: 30, resGain: 0.1 }, { race: 'relic', heal: 30 });

// ----- GEAR: sets, legendaries, boss drops -----
const SETS = {
  wolf: { n: 'Grey Wolf', b2: { d: '+10% move speed', m: { moveSpd: 0.1 } }, b3: { d: 'Dashes bleed nearby enemies and heal 2', m: { dashBleed: 1, dashHeal: 2 } } },
  ember: { n: 'Emberforged', b2: { d: '+15% burn chance', m: { burn: 0.15 } }, b3: { d: 'Burning enemies take +30% damage', m: { statusDmg: 0.3, wildfire: 1 } } },
  frost: { n: 'Winterbound', b2: { d: '+15% chill chance', m: { chill: 0.15 } }, b3: { d: 'Frozen enemies shatter for 40', m: { frostNova: 40, shatter: 1 } } },
  storm: { n: 'Stormwake', b2: { d: '+15% shock chance', m: { shock: 0.15 } }, b3: { d: 'Lightning strikes every 4s for 35', m: { stormcall: 35 } } },
  warden: { n: 'Warden\'s Oath', b2: { d: '-8% damage taken', m: { armor: 0.08 } }, b3: { d: 'Start fights with a 60 shield', m: { startShield: 60 } } },
  duel: { n: 'Duelist', b2: { d: '+8% crit chance', m: { crit: 0.08 } }, b3: { d: 'Flash lasts longer and hits +30%', m: { flashLong: 0.5, flashDmg: 0.3 } } },
  reaper: { n: 'Grave Reaper', b2: { d: 'Kills heal 2', m: { killHeal: 2 } }, b3: { d: 'Kills fill 5% ultimate', m: { killUlt: 5 } } },
  sun: { n: 'Sunlit', b2: { d: '+20% ultimate gain', m: { ultGain: 0.2 } }, b3: { d: '+30% damage while transformed', m: { formDmg: 0.3 } } },
  hunter: { n: 'Bounty Hunter', b2: { d: '+40% gold', m: { gold: 0.4 } }, b3: { d: '+30% damage to bosses and elites', m: { bossDmg: 0.3, eliteDmg: 0.3 } } },
};
const SET_PIECES = { wolf: ['Wolf Fang Charm', 'Wolf Pelt Totem', 'Wolfhide Coat'], ember: ['Ember Locket', 'Smouldering Coal', 'Emberforged Mail'], frost: ['Rime Pendant', 'Frozen Tear', 'Winterbound Coat'],
  storm: ['Storm Bead', 'Thunder Shard', 'Stormwake Cloak'], warden: ['Warden\'s Seal', 'Oath Stone', 'Warden\'s Bulwark'], duel: ['Duelist\'s Ribbon', 'Crossed Swords Pin', 'Duelist\'s Coat'],
  reaper: ['Grave Bell', 'Reaper\'s Hourglass', 'Gravecloth'], sun: ['Sun Disc', 'Dawn Crystal', 'Sunlit Robes'], hunter: ['Bounty Badge', 'Tracker\'s Compass', 'Hunter\'s Duster'] };
const SET_STATS = { wolf: [{ moveSpd: 0.05 }, { dodgeDist: 0.2 }, { maxHp: 20 }], ember: [{ burn: 0.08 }, { dmg: 0.06 }, { maxHp: 20, thorns: 6 }], frost: [{ chill: 0.08 }, { armor: 0.05 }, { maxHp: 25 }], storm: [{ shock: 0.08 }, { atkSpd: 0.06 }, { moveSpd: 0.05, maxHp: 15 }],
  warden: [{ maxHp: 20 }, { regen: 0.5 }, { armor: 0.08 }], duel: [{ crit: 0.05 }, { critDmg: 0.2 }, { atkSpd: 0.06 }], reaper: [{ lifesteal: 0.02 }, { killHeal: 1 }, { maxHp: 20 }], sun: [{ ultGain: 0.1 }, { resGain: 0.1 }, { maxHp: 20 }], hunter: [{ gold: 0.2 }, { crit: 0.04 }, { maxHp: 20 }] };
const descM = m => Object.keys(m).map(k => ({ maxHp: v => `+${v} max HP`, moveSpd: v => `+${Math.round(v * 100)}% move speed`, dodgeDist: v => `dash +${Math.round(v * 100)}% farther`, burn: v => `+${Math.round(v * 100)}% burn chance`, chill: v => `+${Math.round(v * 100)}% chill chance`, shock: v => `+${Math.round(v * 100)}% shock chance`,
  dmg: v => `+${Math.round(v * 100)}% damage`, armor: v => `-${Math.round(v * 100)}% damage taken`, atkSpd: v => `+${Math.round(v * 100)}% attack speed`, regen: v => `+${v} HP/s`, crit: v => `+${Math.round(v * 100)}% crit chance`, critDmg: v => `+${Math.round(v * 100)}% crit damage`,
  lifesteal: v => `heal ${Math.round(v * 100)}% of damage`, killHeal: v => `kills heal ${v}`, ultGain: v => `+${Math.round(v * 100)}% ultimate gain`, resGain: v => `+${Math.round(v * 100)}% resource gain`, gold: v => `+${Math.round(v * 100)}% gold`, thorns: v => `attackers take ${v}` }[k] || (() => k))(m[k])).join(', ');
for (const s in SET_PIECES) ['charm', 'relic', 'armor'].forEach((slot, i) => { const m = SET_STATS[s][i]; ITEMS.push({ id: 'set_' + s + i, n: SET_PIECES[s][i], slot, set: s, d: descM(m) + ` · ${SETS[s].n} set`, m, r: i === 2 ? 'e' : 'r', col: slot === 'armor' ? { wolf: '#6a6a72', ember: '#a0401e', frost: '#9fd8ff', storm: '#3a4a7a', warden: '#8a8f9a', duel: '#a01e2a', reaper: '#2a2a32', sun: '#e8c86a', hunter: '#6a4a2a' }[s] : undefined }); });
// stat gear
const GEAR = [
  ['c', 'charm', 'Traveler\'s Knot', { maxHp: 15, moveSpd: 0.04 }], ['c', 'charm', 'Whetstone', { meleeDmg: 0.08 }], ['c', 'charm', 'Prayer Beads', { resGain: 0.15 }], ['c', 'charm', 'Hare\'s Foot', { dodgeDist: 0.25 }],
  ['c', 'relic', 'Cracked Mask Shard', { dmg: 0.05, maxHp: 10 }], ['c', 'relic', 'River Pebble', { regen: 0.4 }], ['c', 'relic', 'Old Coin Purse', { gold: 0.35 }], ['c', 'relic', 'Bent Nail', { thorns: 10 }],
  ['c', 'armor', 'Quilted Vest', { maxHp: 22 }], ['c', 'armor', 'Runner\'s Wraps', { moveSpd: 0.07, dodgeDist: 0.1 }], ['c', 'armor', 'Scout Leathers', { crit: 0.04, moveSpd: 0.04 }],
  ['r', 'charm', 'Moonlit Bell', { ultGain: 0.2 }], ['r', 'charm', 'Hunter\'s Eye', { crit: 0.08 }], ['r', 'charm', 'Leech Tooth', { lifesteal: 0.025 }], ['r', 'charm', 'Iron Rosary', { armor: 0.07 }], ['r', 'charm', 'Spark Plug', { shock: 0.12 }],
  ['r', 'relic', 'Giant\'s Knuckle', { bossDmg: 0.15 }], ['r', 'relic', 'Assassin\'s Vial', { firstHit: 0.5 }], ['r', 'relic', 'Ember Jar', { burn: 0.12, dmg: 0.04 }], ['r', 'relic', 'Ice Lily', { chill: 0.12, armor: 0.04 }], ['r', 'relic', 'Lucky Die', { crit: 0.06, gold: 0.2 }],
  ['r', 'armor', 'Bladeguard Coat', { armor: 0.1, maxHp: 10 }], ['r', 'armor', 'Monk\'s Robe', { regen: 1, resGain: 0.1 }], ['r', 'armor', 'Spiked Pauldrons', { thorns: 14, maxHp: 15 }], ['r', 'armor', 'Featherweight Mail', { moveSpd: 0.08, armor: 0.06 }],
  ['e', 'charm', 'Executioner\'s Token', { execute: 1, dmg: 0.05 }], ['e', 'charm', 'Twin Moon Earring', { dodgeCharges: 1 }], ['e', 'charm', 'Rhythm Drum', { comboDmg: 0.25 }], ['e', 'charm', 'Desperado Ring', { lowHpDmg: 0.4 }],
  ['e', 'relic', 'Jar of Lightning', { stormcall: 25 }], ['e', 'relic', 'Phantom Feather', { afterBoom: 30, dodgeDist: 0.15 }], ['e', 'relic', 'Bloodstone', { critHeal: 2, crit: 0.05 }], ['e', 'relic', 'Frost Heart', { frostNova: 30, chill: 0.1 }],
  ['e', 'armor', 'Duelist\'s Lamellar', { flashDmg: 0.35, armor: 0.06 }], ['e', 'armor', 'Thornmail', { thorns: 22, armor: 0.08 }], ['e', 'armor', 'Ghostweave', { dodgeCharges: 1, dashGuard: 0.3 }],
];
GEAR.forEach(([r, slot, n, m], i) => ITEMS.push({ id: 'g' + i, n, slot, d: descM(m) || ({ bossDmg: '+15% damage to bosses', firstHit: 'First hit on each enemy +50%', execute: 'Double damage under 25% HP, +5% damage', comboDmg: 'Continuous hits build to +25% damage', lowHpDmg: '+40% damage under 40% HP', stormcall: 'Lightning strikes every 4s', afterBoom: 'Dashes leave exploding marks', critHeal: 'Crits heal 2, +5% crit', frostNova: 'Frozen enemies shatter on death', flashDmg: '+35% damage during Flash, -6% damage taken', dashGuard: '+1 dash, take 30% less right after dashing', dodgeCharges: '+1 dash charge' }[Object.keys(m)[0]]), m, r }));
// legendaries that change how you fight
ITEMS.push(
  { id: 'lg_wave', n: 'Crescent Moonblade', slot: 'charm', r: 'l', d: 'Every third attack releases a cutting wave', m: { bladeWave: 3, dmg: 0.05 }, price: 1600 },
  { id: 'lg_echo', n: 'Bell of Echoes', slot: 'relic', r: 'l', d: 'Every 4th hit repeats for 50% damage', m: { echoStrike: 4 }, price: 1600 },
  { id: 'lg_storm', n: 'Heart of the Storm', slot: 'relic', r: 'l', d: 'Lightning strikes every 4s for 45 and shocks', m: { stormcall: 45, shock: 0.1 }, price: 1700 },
  { id: 'lg_ghost', n: 'Ghost Step Sandals', slot: 'armor', r: 'l', d: '+1 dash, dashes heal 3 and explode for 35', m: { dodgeCharges: 1, dashHeal: 3, afterBoom: 35 }, price: 1700 },
  { id: 'lg_crown', n: 'Glass Crown', slot: 'charm', r: 'l', d: '+45% damage, +25% damage taken', m: { dmg: 0.45, frail: 0.25 }, price: 1500 },
  { id: 'lg_phoenix', n: 'Phoenix Plume', slot: 'relic', r: 'l', d: 'Revive once per expedition; burn chance +15%', m: { revive: 1, burn: 0.15 }, price: 1800 },
  { id: 'lg_vamp', n: 'Crimson Chalice', slot: 'charm', r: 'l', d: 'Heal 6% of damage dealt; crits heal 3', m: { lifesteal: 0.06, critHeal: 3 }, price: 1700 },
  { id: 'lg_titan', n: 'Titan\'s Aegis', slot: 'armor', r: 'l', d: '-20% damage taken, +50 max HP, start fights shielded', m: { armor: 0.2, maxHp: 50, startShield: 40 }, price: 1900 },
);
// boss-exclusive drops (first time you beat that boss)
const BOSS_DROPS = {
  gorrow: ['bd_gorrow', 'Gorrow\'s Notched Blade', 'charm', 'Every third attack fires a wave; +8% attack speed', { bladeWave: 3, atkSpd: 0.08 }],
  saye: ['bd_saye', 'Frozen Gate Key', 'relic', 'Chill +20%, frozen enemies shatter', { chill: 0.2, frostNova: 35 }],
  sen: ['bd_sen', 'Sen\'s Reed Hat Cord', 'charm', '+12% crit, first hits +40%', { crit: 0.12, firstHit: 0.4 }],
  gnash: ['bd_gnash', 'Alpha\'s Collar', 'armor', '+30 max HP, +6% per nearby enemy damage', { maxHp: 30, crowdDmg: 0.06 }],
  tide: ['bd_tide', 'Pearl of the Hollow Tide', 'relic', 'Heal 12 after each room, regen 1', { roomHeal: 12, regen: 1 }],
  kael: ['bd_kael', 'Forgemaster\'s Apron', 'armor', '-12% damage taken, burn +15%', { armor: 0.12, burn: 0.15 }],
  astra: ['bd_astra', 'Fallen Star Fragment', 'relic', 'Ultimate fills 40% faster', { ultGain: 0.4 }],
  vesper: ['bd_vesper', 'Moonless Tiara', 'charm', '+20% damage to bosses, +10% crit', { bossDmg: 0.2, crit: 0.1 }],
  iren: ['bd_iren', 'The Hundredth Lantern', 'relic', 'Kills fill 4% ultimate and heal 2', { killUlt: 4, killHeal: 2 }],
  marshal: ['bd_marshal', 'Marshal\'s Greatcoat', 'armor', '-15% damage taken, chill +10%', { armor: 0.15, chill: 0.1 }],
  kite: ['bd_kite', 'Kite\'s Scarf', 'charm', '+1 dash charge, +10% speed', { dodgeCharges: 1, moveSpd: 0.1 }],
  pyre: ['bd_pyre', 'Pyreheart Ember', 'relic', 'Burning enemies spread fire; +25% status damage', { wildfire: 1, statusDmg: 0.25 }],
  aurelion: ['bd_aurelion', 'Crown of the Throne', 'charm', '+25% damage, +25 max HP, +10% crit', { dmg: 0.25, maxHp: 25, crit: 0.1 }],
};
for (const b in BOSS_DROPS) { const [id, n, slot, d, m] = BOSS_DROPS[b]; ITEMS.push({ id, n, slot, d: d + ` (dropped by ${BOSSES[b].n})`, m, r: b === 'aurelion' ? 'l' : 'e', secret: true, boss: b }); }
{ const od = onBossDown; onBossDown = function (b) { od(b); if (!E.bosses.every(q => q.hp <= 0) || !R || BOSSES[b.bid].trial) return; const dr = BOSS_DROPS[b.bid]; if (dr && !P.items.includes(dr[0])) { P.items.push(dr[0]); save(); setTimeout(() => toast(`Boss drop: ${dr[1]}!`), 900); } }; }
// set bonuses on top of permanent mods
{ const pm = permMods; permMods = function () { const m = pm(); const cnt = {}; for (const slot of ['weapon', 'charm', 'relic', 'armor']) { const it = ITEMS.find(i => i.id === P.equip[slot]); if (it && it.set) cnt[it.set] = (cnt[it.set] || 0) + 1; }
  for (const s in cnt) { const S = SETS[s]; const add = b => { for (const k in b.m) m[k] = (m[k] || 0) + b.m[k]; }; if (cnt[s] >= 2) add(S.b2); if (cnt[s] >= 3) add(S.b3); } return m; }; }
function setInfo(it) { if (!it.set) return ''; const S = SETS[it.set], have = ['charm', 'relic', 'armor'].filter(sl => { const e = ITEMS.find(i => i.id === P.equip[sl]); return e && e.set === it.set; }).length; return `${S.n} (${have}/3): 2 · ${S.b2.d}. 3 · ${S.b3.d}.`; }

// ----- 3-branch skill trees (10 existing nodes are spread across the branches, 20 new per race) -----
const BRANCHES = { blade: ['Swordplay', 'Flash Arts', 'Sigils & Spirit'], mask: ['Claw & Fang', 'Hide & Blood', 'Hunger & Maw'], light: ['Marksman', 'Driftstep', 'Radiance'], relic: ['Bond', 'Object Mastery', 'Guardian'] };
const OLD_BR = { combo1: 0, combo2: 0, palm: 1, riposte: 1, flash: 1, bind: 2, lance: 2, ward: 2, pressure: 2, bond: 2, claw1: 0, claw2: 0, pounce: 0, iron: 1, regen: 1, echo: 1, bone: 2, hunger: 2, rift: 2, apetite: 2 };
for (const r in TREES) TREES[r].forEach((n, i) => { n.br = OLD_BR[n.id] != null ? OLD_BR[n.id] : i % 3; });
function T(race, br, id, n, d, cost, o) { TREES[race].push(Object.assign({ id, n, d, cost, br }, o)); }
const TN = (race, br, list) => { let prev = null; list.forEach(([id, n, d, cost, m]) => { T(race, br, id, n, d, cost, Object.assign({ m }, prev ? { req: prev } : {})); prev = id; }); };
TN('blade', 0, [['bsw1', 'Clean Cuts', '+8% sword damage', 60, { meleeDmg: 0.08 }], ['bsw2', 'Swift Hands', '+10% attack speed', 90, { atkSpd: 0.1 }], ['bsw3', 'Vital Points', '+8% crit chance', 120, { crit: 0.08 }], ['bsw4', 'Deep Wounds', '+30% crit damage', 160, { critDmg: 0.3 }], ['bsw5', 'Thousand Folds', '+15% sword damage', 220, { meleeDmg: 0.15 }], ['bsw6', 'Master\'s Rhythm', 'Continuous hits build to +20% damage', 300, { comboDmg: 0.2 }], ['bsw7', 'Final Cut', 'Double damage to enemies under 25% HP', 420, { execute: 1 }]]);
TN('blade', 1, [['bfl1', 'Light Feet', '+6% move speed', 60, { moveSpd: 0.06 }], ['bfl2', 'Shunpo Drill', 'Dash 20% farther', 90, { dodgeDist: 0.2 }], ['bfl3', 'Afterimage Step', 'Dashes leave a mark that explodes for 20', 140, { afterBoom: 20 }], ['bfl4', 'Lightning Reflex', 'Flash lasts 40% longer', 180, { flashLong: 0.4 }], ['bfl5', 'Flash Cut', '+25% damage during Flash', 240, { flashDmg: 0.25 }], ['bfl6', 'Third Step', '+1 dash charge', 340, { dodgeCharges: 1 }]]);
TN('blade', 2, [['bsp1', 'Spirit Sense', '+15% Focus gain', 60, { resGain: 0.15 }], ['bsp2', 'Binding Words', '+20% special damage', 100, { specialDmg: 0.2 }], ['bsp3', 'Quick Chant', '-15% special cooldown', 150, { specialCdr: 0.15 }], ['bsp4', 'Blade Whisper', 'Your element applies 15% of the time while sealed', 200, { sealedElem: 0.15 }], ['bsp5', 'Resolve', '+20% ultimate gain', 260, { ultGain: 0.2 }], ['bsp6', 'Spirit Unity', '+20% damage while released', 340, { formDmg: 0.2 }], ['bsp7', 'Overwhelming Spirit', 'Nearby enemies take 5 damage per second', 440, { aura: 5 }]]);
TN('mask', 0, [['mcl1', 'Sharpened Claws', '+8% claw damage', 60, { meleeDmg: 0.08 }], ['mcl2', 'Rake', '+12% bleed chance', 90, { bleed: 0.12 }], ['mcl3', 'Predator\'s Eye', '+7% crit chance', 130, { crit: 0.07 }], ['mcl4', 'Long Reach', 'Claws reach 20% farther', 170, { clawReach: 0.2 }], ['mcl5', 'Savage', '+15% claw damage', 230, { meleeDmg: 0.15 }], ['mcl6', 'Bloodfrenzy', '+25% damage to bleeding enemies', 320, { statusDmg: 0.25 }], ['mcl7', 'Apex Claws', '+35% crit damage', 420, { critDmg: 0.35 }]]);
TN('mask', 1, [['mhd1', 'Thick Hide', '+20 max HP', 60, { maxHp: 20 }], ['mhd2', 'Bone Plates', '-6% damage taken', 100, { armor: 0.06 }], ['mhd3', 'Spined Back', 'Attackers take 10', 140, { thorns: 10 }], ['mhd4', 'Fast Healing', '+0.8 HP/s', 190, { regen: 0.8 }], ['mhd5', 'Scar Tissue', '+35 max HP', 250, { maxHp: 35 }], ['mhd6', 'Last Stand', '+30% damage under 40% HP', 340, { lowHpDmg: 0.3 }]]);
TN('mask', 2, [['mhu1', 'Empty Stomach', '+15% Hunger gain', 60, { resGain: 0.15 }], ['mhu2', 'Big Bites', 'Devouring heals 30% more', 100, { devourHeal: 0.3 }], ['mhu3', 'Maw Focus', 'Beams +20% damage', 150, { beamDmg: 0.2 }], ['mhu4', 'Essence Hoard', '+20% essence', 200, { essence: 0.2 }], ['mhu5', 'Feral Release', 'Ultimate fills 25% faster', 260, { ultGain: 0.25 }], ['mhu6', 'Primal Power', 'Released form +15% damage', 340, { formPower: 0.15 }], ['mhu7', 'Eater of Worlds', 'Kills restore 10 Hunger', 440, { killRes: 10 }]]);
TN('light', 0, [['lmk1', 'Trained Eye', '+8% ranged damage', 60, { rangedDmg: 0.08 }], ['lmk2', 'Fletching', 'Shots travel 10% farther', 90, { range: 0.1 }], ['lmk3', 'Weak Points', '+7% crit chance', 130, { crit: 0.07 }], ['lmk4', 'Deadeye', 'Long-range hits +20%', 170, { farDmg: 0.2 }], ['lmk5', 'Piercer', 'Shots pierce 1 more', 240, { pierce: 1 }], ['lmk6', 'Rapid Fire', '+12% attack speed', 320, { atkSpd: 0.12 }], ['lmk7', 'Barrage', '+1 projectile', 460, { projectiles: 1 }]]);
TN('light', 1, [['ldr1', 'Footwork', '+6% move speed', 60, { moveSpd: 0.06 }], ['ldr2', 'Long Drift', 'Dash 20% farther', 100, { dodgeDist: 0.2 }], ['ldr3', 'Static Step', 'Dashes shock enemies near where you started', 150, { dashShock: 1 }], ['ldr4', 'Flash Sight', 'Flash lasts 40% longer', 200, { flashLong: 0.4 }], ['ldr5', 'Light Feet', 'Dashes heal 2', 260, { dashHeal: 2 }], ['ldr6', 'Untouchable', 'Take 35% less damage right after a dash', 340, { dashGuard: 0.35 }]]);
TN('light', 2, [['lrd1', 'Mote Magnet', '+20% Mote gain', 60, { moteGain: 0.2 }], ['lrd2', 'Radiant Shots', '+10% burn chance', 100, { burn: 0.1 }], ['lrd3', 'Halo Light', 'Ultimate fills 20% faster', 150, { ultGain: 0.2 }], ['lrd4', 'Lumen Core', '+20% special damage', 200, { specialDmg: 0.2 }], ['lrd5', 'Blessed', '+0.6 HP/s', 260, { regen: 0.6 }], ['lrd6', 'Wings of Light', '+20% damage in Halcyon', 340, { formDmg: 0.2 }], ['lrd7', 'Judgement', '+20% damage to bosses', 440, { bossDmg: 0.2 }]]);
TN('relic', 0, [['rbd1', 'Warm Memory', '+15% Resonance gain', 60, { resGain: 0.15 }], ['rbd2', 'Familiar Grip', '+10% relic damage', 100, { meleeDmg: 0.1 }], ['rbd3', 'Shared Pulse', 'Kills restore 6 Resonance', 150, { killRes: 6 }], ['rbd4', 'Old Promise', 'Ultimate fills 20% faster', 200, { ultGain: 0.2 }], ['rbd5', 'Bonded Strength', '+20% damage while bonded', 270, { formDmg: 0.2 }], ['rbd6', 'Unbreakable', '+40 max HP', 340, { maxHp: 40 }], ['rbd7', 'Soul Sync', '+12% damage', 440, { dmg: 0.12 }]]);
TN('relic', 1, [['rob1', 'Strong Arm', 'Thrown objects +15%', 60, { propDmg: 0.15 }], ['rob2', 'Wide Grasp', 'Lift from 25% farther', 100, { propRange: 0.25 }], ['rob3', 'Volatile Junk', 'Thrown objects explode', 160, { propExplode: 1 }], ['rob4', 'Second Hand', 'Lift one more object', 220, { propMulti: 1 }], ['rob5', 'Scrap Collector', 'Kills drop objects', 280, { killProp: 1 }], ['rob6', 'Orbit', 'One object orbits you', 380, { orbit: 1 }]]);
TN('relic', 2, [['rgd1', 'Steady', '-5% damage taken', 60, { armor: 0.05 }], ['rgd2', 'Shield of Memories', 'Start fights with a 25 shield', 100, { startShield: 25 }], ['rgd3', 'Spiteful', 'Attackers take 10', 150, { thorns: 10 }], ['rgd4', 'Mending', '+0.8 HP/s', 200, { regen: 0.8 }], ['rgd5', 'Bastion', '-8% damage taken', 260, { armor: 0.08 }], ['rgd6', 'Second Wind', 'Heal 10 after each room', 340, { roomHeal: 10 }], ['rgd7', 'Guardian Spirit', 'Start fights with a 50 shield', 440, { startShield: 50 }]]);
// tree UI grouped into branches
function hubSkills(b) {
  const tree = TREES[P.race], specs = SPECIALS[P.race];
  const unlockedSpec = k => k === Object.keys(specs)[0] || (P.race === 'blade' ? tree.some(n => n.sigil === k && P.tree[n.id]) : P.race === 'mask' && k === 'maw' ? P.mask.stage >= 1 : tree.some(n => n.spec === k && P.tree[n.id]));
  const learned = tree.filter(n => P.tree[n.id]).length;
  b.innerHTML = `<h3 class="h3">Special ability</h3><div class="chips">${Object.keys(specs).map(k => `<button class="chip ${P.special === k ? 'on' : ''}" data-sp="${k}" ${unlockedSpec(k) ? '' : 'disabled'}>${esc(specs[k])}${unlockedSpec(k) ? '' : ' 🔒'}</button>`).join('')}</div>
    <p class="fine">${P.race === 'blade' ? esc(SIGILS[P.special].d) : P.race === 'mask' ? 'Standing on a body always devours it, whatever special you pick. Maw Beam unlocks at the Stalker stage.' : ''}</p>
    <h3 class="h3">${RACES[P.race].n} skill tree · ${learned}/${tree.length}</h3>
    <div class="branches">${BRANCHES[P.race].map((bn, bi) => `<div class="branch"><h4>${esc(bn)}</h4>${tree.filter(n => n.br === bi).map(n => { const own = !!P.tree[n.id], ok = !n.req || P.tree[n.req]; return `<div class="node ${own ? 'own' : ''} ${ok ? '' : 'lock'}"><div><b>${esc(n.n)}</b><small>${esc(n.d)}${n.req && !ok ? ` · needs ${esc(tree.find(q => q.id === n.req).n)}` : ''}</small></div>${own ? '<em>✓</em>' : `<button class="btn btn-sm" data-node="${n.id}" ${!ok || P.shards < n.cost ? 'disabled' : ''}>${n.cost}</button>`}</div>`; }).join('')}</div>`).join('')}</div>`;
  onAll('[data-sp]', e => { P.special = e.dataset.sp; save(); showHub('skills'); });
  onAll('[data-node]', e => { const n = tree.find(q => q.id === e.dataset.node); if (P.shards >= n.cost) { P.shards -= n.cost; P.tree[n.id] = 1; if (n.sigil || n.spec) P.special = n.sigil || n.spec; save(); toast('Learned ' + n.n); showHub('skills'); } });
}

// ----- engine hooks for the new mods -----
{ const he = hitEnemy; hitEnemy = function (e, base, kind, o = {}) {
  if (!E || !e || e.hp <= 0 || e.t === 'decoy') return he(e, base, kind, o);
  if (o.dot) return he(e, base, kind, o);
  const m = E.m, p = E.p; let k = 1;
  if (e.boss) k += m.bossDmg; if (e.elite) k += m.eliteDmg;
  if (m.statusDmg && e.st && (e.st.burn > 0 || e.st.chill > 0 || e.st.shock > 0 || e.st.bleed > 0 || e.st.frozen > 0)) k += m.statusDmg;
  if (m.lowHpDmg && p.hp < p.maxHp * 0.4) k += m.lowHpDmg; if (m.fullHpDmg && p.hp >= p.maxHp - 0.5) k += m.fullHpDmg;
  if (m.firstHit && !e.touched) k += m.firstHit; e.touched = true;
  if (m.flashDmg && p.flashT > 0) k += m.flashDmg; if (m.formDmg && p.form) k += m.formDmg;
  if (m.goldDmg && R) k += Math.min(0.25, R.gold / 100 * 0.01 * m.goldDmg);
  if (m.comboDmg) { p.rhythm = E.t - (p.rhythmT || 0) < 1.2 ? Math.min(10, (p.rhythm || 0) + 1) : 0; p.rhythmT = E.t; k += m.comboDmg * p.rhythm / 10; }
  if (m.crowdDmg) { let c = 0; for (const q of E.enemies) if (q.hp > 0 && !q.boss && dist(q, p) < 160) c++; k += Math.min(6, c) * m.crowdDmg; }
  if (m.soloDmg && E.enemies.filter(q => q.hp > 0 && q.t !== 'decoy').length === 1) k += m.soloDmg;
  k = 1 + softCap(k - 1, 0.6); E._crit = false; const d = he(e, base * k, kind, o); const crit = E._crit;
  if (d && crit) { if (m.critHeal) heal(m.critHeal); if (m.critBoom && !o.noBoom) { for (const q of E.enemies) if (q !== e && q.hp > 0 && dist(q, e) < 70) hitEnemy(q, m.critBoom, 'spirit', { sfx: false, noBoom: true, noGain: true, src: 'Critical bursts' }); fxRing(e.x, e.y, 70, '#ffd23f', 0.25, 2); } }
  if (d && m.chainShock && e.st && e.st.shock > 0 && !o.noChain) { const t = nearestEnemy(e.x, e.y, 160, q => q !== e); if (t) { fxLine(e.x, e.y, t.x, t.y, '#fff36b', 2, 0.12); hitEnemy(t, m.chainShock, 'spirit', { sfx: false, noChain: true, noGain: true, src: 'Lightning arcs' }); } }
  if (d && m.echoStrike && !o.echo) { p.echoN = (p.echoN || 0) + 1; if (p.echoN >= m.echoStrike) { p.echoN = 0; setTimeout(() => { if (E && e.hp > 0) { hitEnemy(e, base * k * 0.5, kind, { echo: true, sfx: false, noGain: true, src: 'Repeated blows' }); fxRing(e.x, e.y, e.r + 10, '#c9cfe8', 0.2, 2); } }, 120); } }
  return d;
}; }
{ const ft = fxText; fxText = function (x, y, t, col, big) { if (big && typeof t === 'string' && t.endsWith('!') && E) E._crit = true; return ft(x, y, t, col, big); }; }
{ const ad = afterDodge; afterDodge = function (sx, sy) { ad(sx, sy); const m = E.m, p = E.p;
  if (m.dashHeal) heal(m.dashHeal); if (m.dashGuard) p.guardT = 1;
  const els = [['dashBurn', 'burn', '#ff7a2e'], ['dashChill', 'chill', '#9fe8ff'], ['dashShock', 'shock', '#fff36b'], ['dashBleed', 'bleed', '#ff3b5c']].filter(q => m[q[0]]);
  if (els.length) { for (const e of E.enemies) if (e.hp > 0 && e.t !== 'decoy' && dist(e, { x: sx, y: sy }) < 90) for (const q of els) applySt(e, q[1]); fxRing(sx, sy, 90, els[0][2], 0.3, 2); } }; }
{ const hp = hurtPlayer; hurtPlayer = function (d, src, srcPos, o = {}) { const p = E && E.p; if (p) { if (p.guardT > 0 && E.t) d *= 1 - E.m.dashGuard; if (p.shieldHp > 0 && d > 0 && p.iframe <= 0) { const t = Math.min(p.shieldHp, d); p.shieldHp -= t; d -= t; fxText(p.x, p.y - 30, 'SHIELD', '#a0dcff'); if (d <= 0) { p.iframe = 0.3; return; } } } return hp(d, src, srcPos, o); }; }
{ const ke = killEnemy; killEnemy = function (e) { const frozen = e.st && e.st.frozen > 0; ke(e); if (!E) return; const m = E.m, p = E.p;
  if (m.killUlt && !p.form) p.ult = Math.min(100, p.ult + m.killUlt); if (m.killRes) p.res = Math.min(p.resMax, p.res + m.killRes);
  if (m.frostNova && frozen) { for (const q of E.enemies) if (q.hp > 0 && dist(q, e) < 90) { hitEnemy(q, m.frostNova, 'spirit', { sfx: false, noGain: true, src: 'Frost nova' }); applySt(q, 'chill'); } fxRing(e.x, e.y, 90, '#cff6ff', 0.4, 4); } }; }
{ const pd = perfectDodge; perfectDodge = function (src, o) { const r = pd(src, o); if (E && E.m.flashLong) E.p.flashT *= 1 + E.m.flashLong; return r; }; }
{ const eb = endBattle; endBattle = function (won) { if (E && !E.done && won && E.m.roomHeal && E.cfg.room !== 'hub') heal(E.m.roomHeal); return eb(won); }; }
{ const st = step; step = function (dt) { st(dt); if (!E || E.done || E.cfg.room === 'hub') return; const m = E.m, p = E.p;
  if (p.guardT > 0) p.guardT -= dt;
  if (!E._init2) { E._init2 = true; if (m.startShield) p.shieldHp = m.startShield; }
  if (m.stormcall) { E.stormT = (E.stormT == null ? 4 : E.stormT) - dt; if (E.stormT <= 0) { E.stormT = 4; const t = nearestEnemy(p.x, p.y, 420); if (t) { fxLine(t.x, t.y - 300, t.x, t.y, '#fff36b', 4, 0.2); fxRing(t.x, t.y, 40, '#fff36b', 0.3, 3); hitEnemy(t, m.stormcall, 'spirit', { sfx: false, noGain: true, src: 'Stormcall' }); applySt(t, 'shock'); if (SFX.elem) SFX.elem('lightning'); } } }
}; }
{ const at = attack; attack = function () { const cd0 = E && E.p ? E.p.atkCd : 0; const r = at(); if (E && E.m.bladeWave && E.p && !E.done && E.cfg.room !== 'hub' && E.p.atkCd > cd0 + 0.01) { const p = E.p; p.bwN = (p.bwN || 0) + 1; if (p.bwN >= E.m.bladeWave) { p.bwN = 0; fireShot(p.face, { dmg: 16, spd: 520, r: 10, kind: 'wave', col: '#e8f0ff', life: 0.6, pierce: 3, kindDmg: 'melee' }); } } return r; }; }
// shield ring on the player
{ const dp = drawPlayer; drawPlayer = function (x) { dp(x); const p = E.p; if (p.shieldHp > 0) { x.strokeStyle = 'rgba(160,220,255,.7)'; x.lineWidth = 2; x.beginPath(); x.arc(p.x, p.y - 10, 26, 0, 7); x.stroke(); } }; }
// race weapons (6 more per race)
const RACE_WEAPONS = {
  blade: [['c', 'Practice Hilt Wrap', { meleeDmg: 0.08 }], ['c', 'Lacquered Scabbard', { atkSpd: 0.08 }], ['r', 'Cloudsteel Edge', { crit: 0.08, meleeDmg: 0.06 }], ['r', 'Spirit Tassel', { resGain: 0.25, ultGain: 0.1 }], ['e', 'Moonlit Guard', { flashDmg: 0.3, dodgeDist: 0.15 }], ['l', 'Thousandfold Steel', { meleeDmg: 0.25, comboDmg: 0.2, crit: 0.05 }]],
  mask: [['c', 'Bone Spurs', { meleeDmg: 0.08 }], ['c', 'Hunger Charm', { resGain: 0.2 }], ['r', 'Serrated Fangs', { bleed: 0.15, critDmg: 0.2 }], ['r', 'Chitin Gauntlets', { armor: 0.08, thorns: 8 }], ['e', 'Maw Lens', { beamDmg: 0.4, beamW: 0.3 }], ['l', 'Crown of Teeth', { meleeDmg: 0.2, lifesteal: 0.04, firstHit: 0.4 }]],
  light: [['c', 'Feather Fletching', { rangedDmg: 0.08 }], ['c', 'Light Grip', { atkSpd: 0.08 }], ['r', 'Prism Sight', { crit: 0.08, farDmg: 0.15 }], ['r', 'Twin Strings', { pierce: 1, rangedDmg: 0.06 }], ['e', 'Sunburst Core', { shotBoom: 0.4, burn: 0.1 }], ['l', 'Halo Engine', { projectiles: 1, rangedDmg: 0.15, ultGain: 0.2 }]],
  relic: [['c', 'Sturdy Strap', { propDmg: 0.12 }], ['c', 'Memory Locket', { resGain: 0.2 }], ['r', 'Weighted Core', { propDmg: 0.25, propRange: 0.15 }], ['r', 'Keepsake Polish II', { meleeDmg: 0.12, crit: 0.05 }], ['e', 'Gravity Charm', { propMulti: 1, propExplode: 1 }], ['l', 'Heart of the Bond', { formDmg: 0.3, ultGain: 0.3, maxHp: 30 }]],
};
const rwDesc = m => descM(m).replace(/meleeDmg/g, '').replace(/^, /, '') ;
const MDESC2 = { meleeDmg: v => `+${Math.round(v * 100)}% melee damage`, rangedDmg: v => `+${Math.round(v * 100)}% ranged damage`, flashDmg: v => `+${Math.round(v * 100)}% damage during Flash`, comboDmg: v => `combos build to +${Math.round(v * 100)}%`, bleed: v => `+${Math.round(v * 100)}% bleed chance`, beamDmg: v => `beams +${Math.round(v * 100)}%`, beamW: v => `beams ${Math.round(v * 100)}% wider`, firstHit: v => `first hits +${Math.round(v * 100)}%`, farDmg: v => `long-range hits +${Math.round(v * 100)}%`, pierce: v => `shots pierce +${v}`, shotBoom: v => 'shots explode', projectiles: v => `+${v} projectile`, propDmg: v => `thrown objects +${Math.round(v * 100)}%`, propRange: v => `lift ${Math.round(v * 100)}% farther`, propMulti: v => `lift +${v} object`, propExplode: v => 'thrown objects explode', formDmg: v => `+${Math.round(v * 100)}% damage transformed`, dodgeDist: v => `dash +${Math.round(v * 100)}% farther` };
const descAll = m => Object.keys(m).map(k => MDESC2[k] ? MDESC2[k](m[k]) : descM({ [k]: m[k] })).join(', ');
for (const race in RACE_WEAPONS) RACE_WEAPONS[race].forEach(([r, n, m], i) => ITEMS.push({ id: 'rw_' + race + i, n, slot: 'weapon', race, r, d: descAll(m), m }));
