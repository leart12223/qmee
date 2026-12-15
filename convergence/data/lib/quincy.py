"""Quincy abilities, trees and race metadata."""
from .helpers import maker

M = maker("quincy")

RACE = {
    "name": "Quincy",
    "kanji": "滅却師",
    "resource": "Reishi",
    "movement": {"id": "hirenkyaku", "name": "Hirenkyaku",
                 "description": "Flying Screen Step: the Quincy rides a current of reishi gathered under the feet, matching Shunpo for speed."},
    "description": "Human spiritualists who absorb reishi from their surroundings and shape it into weapons of light. Unlike Soul Reapers, Quincy destroy Hollows outright rather than purifying them.",
    "lore": "The Quincy descend from Yhwach, the sealed father of the Quincy, who could share his soul with others. Their destruction of Hollow souls threatened the balance between worlds, leading the Gotei 13 to wage a war of extermination about 200 years before the story. Survivors live among humans (the Ishida family) or hid within the Seireitei's shadows as the Wandenreich (Vandenreich), whose elite Sternritter each bear a Schrift letter granted by Yhwach.",
    "releases": [
        {"id": "heilig_bogen", "name": "Heilig Bogen", "kanji": "神聖滅矢弓", "unlockLevel": 1,
         "description": "Manifest a spirit weapon (usually a bow) from reishi gathered through the Quincy cross."},
        {"id": "sanrei_glove", "name": "Sanrei Glove Removal", "kanji": "散霊手套", "unlockLevel": 25,
         "description": "Training gauntlet that scatters absorbed reishi; removing it after training greatly increases power."},
        {"id": "letzt_stil", "name": "Quincy: Letzt Stil", "kanji": "滅却師最終形態", "unlockLevel": 30,
         "description": "Final Form: absorbs reishi without limit for a massive power spike, but historically burns out the Quincy's powers."},
        {"id": "vollstandig", "name": "Quincy: Vollständig", "kanji": "滅却師完聖体", "unlockLevel": 55,
         "description": "Complete Holy Form of the Wandenreich: a halo and wings of reishi, with a personal name and enhanced abilities. Replaces Letzt Stil."},
        {"id": "schrift", "name": "Schrift", "kanji": "聖文字", "unlockLevel": 40,
         "description": "Holy Letter: a power granted by Yhwach and named after a letter of the alphabet. Players choose one Schrift."},
    ],
}

TREES = [
    ("heilig_bogen", "Heilig Bogen", "神聖滅矢", "Spirit weapons and Heilig Pfeil arrow techniques."),
    ("hirenkyaku", "Hirenkyaku", "飛廉脚", "Quincy high-speed movement and reishi footing."),
    ("blut", "Blut", "血装", "Reishi channelled into the bloodstream: Blut Vene (defence) and Blut Arterie (offence)."),
    ("ginto", "Gintō", "銀筒", "Silver tubes filled with liquid reishi, used to cast Quincy spells and Kirchenlied hymns."),
    ("quincy_arts", "Quincy Arts", "滅却師技", "Reishi manipulation: Seele Schneider, Ransōtengai, Sklaverei, Schatten and the Wandenreich's arts."),
    ("vollstandig", "Letzt Stil & Vollständig", "最終形態・完聖体", "Final and holy forms, including canon named Vollständig."),
    ("schrift", "Schrift", "聖文字", "Sternritter powers, A to Z. The player selects one Schrift as their signature ability."),
]

A = []


def add(*a, **k):
    A.append(M(*a, **k))


# ---------------------------------------------------------------- Heilig Bogen
add("quincy_reishi_absorb", "Reishi Absorption", "霊子吸収", "Spirit Particle Absorption", "heilig_bogen", "fundamental", None, "passive", 0, 1,
    "Passively regenerate reishi; regenerates faster in reishi-dense areas (Soul Society, Hueco Mundo).", "Quincy fight by gathering ambient reishi rather than relying only on their own power; in Soul Society and Hueco Mundo they grow stronger.",
    col="#bfe6ff", shape="aura")
add("heilig_bogen_manifest", "Heilig Bogen", "神聖滅矢弓", "Holy Bow", "heilig_bogen", "weapon", None, "summon", 0, 1,
    "Form your spirit weapon; its shape comes from the character creator (bow, crossbow, sword-bow...).", "Quincy shape reishi into a bow via their Quincy cross; Uryū's Kojaku, his Ginrei Kojaku and Ryūken's handgun-shaped bow are examples.",
    col="#9fd8ff", shape="bolt", duration=None)
add("heilig_pfeil", "Heilig Pfeil", "神聖滅矢", "Holy Arrow", "heilig_bogen", "arrow", None, "projectile", 40, 1,
    "Basic reishi arrow; high speed, chargeable.", "The fundamental Quincy attack; Sternritter arrows are far denser than those of Uryū's early days.",
    el="light", col="#9fd8ff", shape="arrows", speed=90, range=60)
add("heilig_rapid", "Rapid Volley", "連射", "Rapid Fire", "heilig_bogen", "arrow", None, "projectile", 25, 5,
    "Fire a stream of 8 arrows in 1.5 seconds.", "Uryū fires hundreds of arrows in moments during his Hollow-hunting contest with Ichigo.",
    el="light", col="#9fd8ff", shape="arrows", speed=90, hits=8, src="manga")
add("heilig_charged", "Charged Pfeil", "溜め撃ち", "Charged Shot", "heilig_bogen", "arrow", None, "projectile", 220, 15,
    "Hold to compress reishi into one piercing shot.", "Uryū charges single overwhelming arrows against Mayuri and Ichigo.",
    el="light", col="#e0f4ff", shape="arrows", speed=140, cast=1.2, range=90)
add("licht_regen", "Licht Regen", "光の雨", "Rain of Light", "heilig_bogen", "arrow", None, "aoe", 280, 28,
    "Fires 1,200 arrows in an instant, saturating an area.", "Uryū's named technique of roughly 1,200 arrows fired at once; Sternritter such as Quilge also use it.",
    el="light", col="#c8ecff", shape="arrows", radius=12, hits=12, src="manga")
add("ginrei_kojaku", "Ginrei Kojaku", "銀嶺弧雀", "Silver Ridge Lone Sparrow", "heilig_bogen", "weapon", None, "buff", 0, 30,
    "Large ornate bow: +40% arrow damage, Licht Regen cooldown halved.", "The bow named after Sōken Ishida (Uryū's grandfather), which forms in Uryū's Letzt Stil.",
    col="#e0f4ff", shape="aura", duration=30)
add("heilig_shotgun", "Spread Pfeil", "散弾矢", "Scatter Arrow", "heilig_bogen", "arrow", None, "projectile", 90, 10,
    "Fan of 5 arrows at short range.", "Game technique; Sternritter use various reishi weapons (e.g. Bazz-B's finger blasts, Ryūken's handgun bow).",
    el="light", col="#9fd8ff", shape="arrows", hits=5, range=20, src="game")
add("heilig_homing", "Holy Pursuit", "追尾矢", "Tracking Arrow", "heilig_bogen", "arrow", None, "projectile", 70, 18,
    "Arrows curve toward the nearest Hollow-type enemy.", "Game technique; Quincy are specialists in Hollow-hunting, tracking spiritual signatures.",
    el="light", col="#b0e8ff", shape="arrows", src="game")
add("heilig_sniper", "Wandenreich Longshot", "遠射", "Long Shot", "heilig_bogen", "arrow", None, "projectile", 340, 38,
    "Long-range sniper arrow that ignores the first 30% of barriers.", "Game technique modelled on Uryū's long-range sniping of Ichigo and Mayuri from cover.",
    el="light", col="#ffffff", shape="arrows", speed=160, range=150, cast=1.5, src="game")
add("pfeil_heiliger", "Heiliger Pfeil", "神聖矢", "Holy Barrage", "heilig_bogen", "arrow", None, "aoe", 480, 60,
    "Sternritter-grade storm of dense arrows focused on a point.", "Elite Sternritter loose arrow storms many times denser than Licht Regen, as with Quilge and Haschwalth.",
    el="light", col="#ffffff", col2="#9fd8ff", shape="arrows", radius=8, hits=20, src="game")

# ---------------------------------------------------------------- Hirenkyaku
add("hirenkyaku", "Hirenkyaku", "飛廉脚", "Flying Screen Step", "hirenkyaku", "movement", None, "movement", 0, 1,
    "High-speed glide on a reishi current; chains up to 3 times.", "The Quincy equivalent of Shunpo; Uryū learns it from his grandfather's teachings and uses it in Hueco Mundo.",
    col="#e0f4ff", shape="mist", cost=10, cd=1.5)
add("reishi_platform", "Reishi Platform", "霊子足場", "Spirit Particle Platform", "hirenkyaku", "movement", None, "passive", 0, 4,
    "Stand and fight in mid-air on condensed reishi.", "Quincy can gather reishi under their feet to stand in the air.",
    col="#e0f4ff", shape="mist")
add("hirenkyaku_feint", "Hirenkyaku Afterimage", "飛廉脚残像", "Step Feint", "hirenkyaku", "movement", None, "movement", 0, 24,
    "Dash leaving a lingering decoy of reishi.", "Game technique representing Sternritter-level Hirenkyaku mastery.",
    col="#e0f4ff", shape="mist", cd=8, src="game")
add("schatten", "Schatten", "影", "Shadow", "hirenkyaku", "movement", None, "movement", 0, 50,
    "Sink into a shadow and reappear in another within 60 m.", "The Wandenreich hid inside the Seireitei's shadows (the Schatten Bereich) and move through them; Sternritter use shadows to invade and retreat.",
    el="dark", col="#101020", shape="mist", range=60, cd=20)

# ---------------------------------------------------------------- Blut
add("blut_vene", "Blut Vene", "静血装", "Still Blood Armour", "blut", "blut", None, "buff", 0, 20,
    "Reishi in the veins hardens the body: -50% damage taken. Cannot be combined with Blut Arterie.", "Wandenreich technique: Sternritter shrug off Bankai attacks with it. Blut Vene and Blut Arterie cannot be used at once, except by Yhwach.",
    col="#5080ff", col2="#2040a0", shape="aura", duration=10)
add("blut_arterie", "Blut Arterie", "動血装", "Moving Blood Armour", "blut", "blut", None, "buff", 0, 22,
    "Reishi in the arteries boosts attack: +50% damage. Cannot be combined with Blut Vene.", "The offensive counterpart of Blut Vene; Quincy switch between the two in combat.",
    col="#ff4060", col2="#a02040", shape="aura", duration=10)
add("blut_switch", "Blut Shift", "血装転換", "Blood Armour Shift", "blut", "blut", None, "passive", 0, 34,
    "Switching between Vene and Arterie is instant and refreshes duration.", "Skilled Sternritter like Haschwalth switch Blut instantly; game passive.",
    col="#a060ff", shape="aura", src="game")
add("blut_vene_anhaben", "Blut Vene Anhaben", "静血装 アンハーベン", "Still Blood Armour: Clothed", "blut", "blut", None, "barrier", 0, 65,
    "Extend Blut Vene outward into a protective shell that shields allies and damages attackers.", "Yhwach's extended Blut Vene, which surrounds his body as an outer layer; it can protect others.",
    col="#2040a0", col2="#000000", shape="dome", radius=4, duration=8)
add("blut_heart", "Blut Herz", "血装心", "Blood Heart", "blut", "blut", None, "passive", 0, 45,
    "Blut costs 30% less and lasts longer at low HP.", "Game passive representing a Quincy's growing mastery over reishi in the blood.",
    col="#ff4060", shape="aura", src="game")

# ---------------------------------------------------------------- Gintō
add("ginto_vial", "Gintō", "銀筒", "Silver Tube", "ginto", "ginto", None, "passive", 0, 8,
    "Carry up to 5 Gintō charges; Gintō spells consume them instead of reishi.", "Gintō are silver tubes holding liquid reishi; old-fashioned tools Uryū relies on for spells, poured out to form magic circles.",
    col="#c0c0d0", shape="orb")
add("ginto_gritz", "Gritz", "グリッツ", "Gravel", "ginto", "ginto_spell", None, "bind", 120, 18,
    "Pour a Gintō and seal the target in a pentacle of light that bursts.", "A Gintō spell that forms a pentacle-shaped binding; documented in the Arrancar-era Quincy arts.",
    el="light", st="bind", col="#e0f4ff", shape="ring")
add("ginto_heizen", "Heizen", "ハイゼン", "Sacred Pillar", "ginto", "ginto_spell", None, "aoe", 260, 26,
    "Gintō forms a cross-shaped pillar of light that erupts beneath the target.", "A Gintō spell that raises a column of light from a cross mark; one of Uryū's spell arsenal.",
    el="light", col="#ffffff", shape="pillar", radius=4)
add("ginto_wolke", "Wolke", "ヴォルケ", "Cloud", "ginto", "ginto_spell", None, "barrier", 0, 22,
    "Reishi cloud that shields allies and absorbs projectiles.", "A defensive Gintō spell.",
    el="light", col="#e8f0ff", shape="mist", radius=5)
add("ginto_sprenger", "Sprenger", "ゼーレシュナイダー・スプレンガー", "Blaster", "ginto", "ginto_spell", None, "aoe", 520, 42,
    "Plant 4 Seele Schneider + 1 Gintō in a pentacle around the target: huge explosion.", "Uryū plants Seele Schneider around the enemy in Las Noches and triggers Sprenger with Gintō liquid; the blades act as reishi accumulators.",
    el="light", col="#ffffff", col2="#9fd8ff", shape="pillar", radius=8, cast=1.5)
add("ginto_sankt_zwinger", "Kirchenlied: Sankt Zwinger", "聖唱・サンクト・ツヴィンガー", "Hymn: Holy Cage", "ginto", "kirchenlied", None, "aoe", 380, 52,
    "Hymn barrier: enemies caught inside are torn apart by holy light.", "A Kirchenlied (church hymn) spell requiring a chant; a pentagram cage whose light shreds those within.",
    el="light", col="#fff8d0", shape="dome", radius=7, duration=4)
add("ginto_heilig_kafig", "Kirchenlied: Heilig Käfig", "聖唱・ハイリッヒ・ケーフィヒ", "Hymn: Holy Cage of Light", "ginto", "kirchenlied", None, "bind", 0, 48,
    "Binding hymn that cages a target and drains its reishi.", "Game Kirchenlied in the style of the canon hymn spells (Sankt Zwinger).",
    el="light", st="bind", col="#fff8d0", shape="dome", src="game", radius=3, duration=5)
add("ginto_sankt_bogen", "Gintō: Lichtkreuz", "光十字", "Cross of Light", "ginto", "ginto_spell", None, "heal", 0, 30,
    "Gintō circle that heals allies standing on it.", "Game spell: Quincy Gintō arts include supportive uses; Ryūken is a surgeon who uses Quincy knowledge medically.",
    el="light", col="#d0ffd0", shape="ring", radius=5, duration=8, src="game")

# ---------------------------------------------------------------- Quincy arts
add("seele_schneider", "Seele Schneider", "魂を切り裂くもの", "Soul Cutter", "quincy_arts", "weapon", None, "melee", 150, 20,
    "Reishi chainsaw-blade: vibrating edge of reishi particles slices through spiritual matter.", "A hilt-like device that forms a blade of reishi vibrating at high frequency; it can also be fired as an arrow. Uryū uses it from the Hueco Mundo arc.",
    el="light", col="#9fd8ff", shape="slash")
add("seele_schneider_arrow", "Seele Schneider Shot", "魂を切り裂くもの", "Soul Cutter Arrow", "quincy_arts", "arrow", None, "projectile", 240, 26,
    "Fire a Seele Schneider from the bow as a piercing arrow.", "Seele Schneider can be nocked and fired; Uryū pierces Cirucci and Szayel's attacks this way.",
    el="light", col="#9fd8ff", shape="arrows", speed=110)
add("ransotengai", "Ransōtengai", "乱装天傀", "Unruly Celestial Puppet", "quincy_arts", "support", None, "buff", 0, 32,
    "Reishi threads attached to your limbs move your body: ignore stun and lost-limb debuffs for 20s.", "An advanced technique of Sōken Ishida's lineage; Uryū uses it to keep fighting despite injuries against Mayuri, and it can move incapacitated or even elderly fighters.",
    col="#d0e8ff", shape="chains", duration=20)
add("sklaverei", "Sklaverei", "聖隷", "Holy Slavery", "quincy_arts", "absorption", None, "debuff", 200, 58,
    "Forcibly absorb reishi from the area and spiritual bodies inside it, draining enemies and feeding you.", "Wandenreich technique that enslaves reishi, even that which makes up Hollows and Soul Society; Quilge Opie uses it on Hueco Mundo and the Arrancar.",
    el="light", col="#ffffff", col2="#6080ff", shape="wave", radius=12, duration=6)
add("medallion", "Medallion", "メダリオン", "Medallion", "quincy_arts", "theft", None, "debuff", 0, 70,
    "Steal the target's ultimate (Bankai-type) ability for 30s; resisted by Hollow-infused foes.", "Sternritter carry medallions that steal Bankai; Hollowfied Soul Reapers (Ichigo, Visored) resist the theft, and Bankai stolen this way can be reclaimed.",
    el="dark", col="#303040", col2="#ffffff", shape="ring", duration=30, cd=120)
add("quincy_zeichen", "Quincy Zeichen", "滅却十字", "Quincy Cross", "quincy_arts", "fundamental", None, "passive", 0, 2,
    "Your Quincy cross focuses reishi: +10% weapon damage. Variant chosen in creator.", "Quincy crosses (pendants, bracelets) channel reishi; Uryū's pentacle cross, the Wandenreich's five-pointed emblem.",
    col="#e0e0ff", shape="aura")
add("quincy_reishi_blade", "Reishi Sabre", "霊子剣", "Spirit Particle Sword", "quincy_arts", "weapon", None, "melee", 110, 12,
    "Form a sword of reishi for close combat.", "Many Sternritter use reishi swords, such as Haschwalth and Quilge.",
    el="light", col="#cfe8ff", shape="slash")
add("quincy_reishi_manip", "Reishi Manipulation", "霊子操作", "Reishi Control", "quincy_arts", "fundamental", None, "passive", 0, 14,
    "Absorbing reishi from enemy constructs: shields and summoned objects decay when you're near.", "Quincy break down spirit-made objects into reishi; Uryū and the Sternritter pull reishi from Soul Society's own buildings.",
    col="#bfe6ff", shape="mist")
add("gemischt", "Gemischt Bloodline", "混血統", "Mixed Blood", "quincy_arts", "bloodline", None, "passive", 0, 1,
    "Creator choice: balanced stats, +reishi regeneration; vulnerable to Auswählen-type drain effects.", "Gemischt (mixed-blood) Quincy have non-Quincy ancestry. Yhwach's Auswählen 200 years after his sealing (nine years before the story) stripped Gemischt of their power and life; Uryū and Ryūken are Gemischt.",
    col="#c0e0ff", shape="aura")
add("echt", "Echt Bloodline", "純血統", "Pure Blood", "quincy_arts", "bloodline", None, "passive", 0, 1,
    "Creator choice: +15% arrow damage; resistant to drain effects.", "Echt (pure-blooded) Quincy are of unbroken Quincy lineage; Masaki Kurosaki (née Kurosaki) was an Echt Quincy whose Hollow-tainted power was still taken by Auswählen.",
    col="#ffffff", shape="aura")
add("sankt_altar", "Sankt Altar", "簒奪聖壇", "Usurpation Altar", "quincy_arts", "absorption", None, "debuff", 0, 98,
    "Endgame: strip a target of its abilities for 20s and grant them to you.", "Yhwach's technique that steals the powers of others; used on Ichibē and the Royal Guard.",
    el="dark", col="#000000", col2="#ffffff", shape="pillar", duration=20, cd=180)
add("auswahlen", "Auswählen", "聖別", "Holy Selection", "quincy_arts", "absorption", None, "aoe", 800, 100,
    "Ultimate: drain the power and life of selected targets in a huge radius to restore yourself.", "Yhwach's Holy Selection, which took power from 'impure' Quincy (Gemischt) — killing Masaki Kurosaki and Kanae Katagiri — and later the Sternritter, to restore him.",
    el="light", col="#ffffff", col2="#e0e8ff", shape="pillar", radius=40, cd=180)

# ---------------------------------------------------------------- Letzt Stil & Vollständig
add("letzt_stil", "Quincy: Letzt Stil", "滅却師最終形態", "Quincy Final Form", "vollstandig", "release", None, "transform", 0, 30,
    "Unlimited reishi absorption: x3 damage for 60s; afterwards your powers are sealed for a long time.", "Uryū releases it by removing the Sanrei Glove at its limit against Mayuri; the Quincy lose their powers after use (Ryūken later restored his).",
    el="light", col="#ffffff", col2="#9fd8ff", shape="aura", duration=60, cd=180)
add("vollstandig_release", "Quincy: Vollständig", "滅却師完聖体", "Quincy Complete Holy Form", "vollstandig", "release", None, "transform", 0, 55,
    "Halo and wings of reishi: flight, Sklaverei, +damage. Name and appearance set in creator.", "The Wandenreich replacement for Letzt Stil; each Sternritter's form bears a German name, often referring to an angel.",
    el="light", col="#ffffff", col2="#ffe0a0", shape="aura", duration=90, cd=120)
add("vollstandig_flight", "Heilig Flügel", "聖翼", "Holy Wings", "vollstandig", "vollstandig", None, "passive", 0, 56,
    "While in Vollständig, fly freely and Hirenkyaku costs half.", "Vollständig wings allow Sternritter flight; game passive.",
    col="#ffffff", shape="aura", src="game")
add("vollstandig_halo", "Heiligenschein", "光輪", "Halo", "vollstandig", "vollstandig", None, "aoe", 300, 62,
    "Discharge your halo as a ring of light that blasts nearby foes.", "Game technique based on the halos above every Vollständig.",
    el="light", col="#ffe0a0", shape="ring", radius=10, src="game")
add("biskiel", "Biskiel", "ビスキエル", "Vollständig: Biskiel", "vollstandig", "vollstandig_named", None, "transform", 0, 70,
    "Quilge Opie's form: huge wings, Sklaverei aura and Die Heilig Pfeil.", "Quilge Opie's Vollständig, used against Ichigo in Las Noches.",
    el="light", col="#ffffff", col2="#a0d0ff", shape="aura", duration=60)
add("die_heilig_pfeil", "Die Heilig Pfeil", "神聖矢", "The Holy Arrow", "vollstandig", "vollstandig_named", None, "projectile", 650, 72,
    "Biskiel's enormous arrow fired from Vollständig wings.", "Quilge Opie's Vollständig arrow attack.",
    el="light", col="#ffffff", shape="arrows", speed=120)
add("tatarforas", "Tatarforas", "タタルフォラス", "Vollständig: Tatarforas", "vollstandig", "vollstandig_named", None, "transform", 0, 72,
    "Äs Nödt's form: eyes on spiked wings induce overwhelming fear in anyone who sees them.", "Äs Nödt's Vollständig, used against Rukia, who defeats him with Hakka no Togame.",
    el="dark", st="stun", col="#202030", col2="#ff4060", shape="spikes", duration=60)
add("freund_schild", "Freund Schild", "フロイント・シルト", "Vollständig: Friend Shield", "vollstandig", "vollstandig_named", None, "transform", 0, 80,
    "Jugram Haschwalth's form: a shield that reflects misfortune back onto attackers.", "Haschwalth's Vollständig, used against Uryū; his shield turns misfortune ('The Balance') on the enemy.",
    el="light", col="#ffffff", col2="#c0a050", shape="dome", duration=60)
add("jilliel", "Jilliel", "ジリエル", "Vollständig: Jilliel", "vollstandig", "vollstandig_named", None, "transform", 0, 82,
    "Lille Barro's form: become an invulnerable angel-like being whose light pierces all.", "Lille Barro's Vollständig, used against Shunsui Kyōraku; it ascends to further stages when struck.",
    el="light", col="#ffffff", col2="#ffffe0", shape="aura", duration=60)

# ---------------------------------------------------------------- Schrift (A-Z)
SCH = [
    ("a_antithesis", "A", "The Antithesis", "アンチサーシス", "Uryū Ishida", "Swap: exchange damage states between two targets (or yourself and an enemy).", "Uryū's Schrift, granted by Yhwach as his successor; it reverses events between two targets.", "debuff", 0, "space", "#ffffff", "ring"),
    ("a_almighty", "A", "The Almighty", "全知全能", "Yhwach", "Foresight: briefly see and choose futures; reduces incoming damage and lets you rewrite one hit.", "Yhwach's power to see and alter the future; it awakens after he absorbs the Soul King.", "buff", 0, "dark", "#000000", "aura"),
    ("b_balance", "B", "The Balance", "世界調和", "Jugram Haschwalth", "Redistribute misfortune: reflect a share of damage taken back to the attacker.", "Haschwalth's Schrift: misfortune is distributed to others; while Yhwach sleeps, Haschwalth holds The Almighty.", "barrier", 0, "light", "#c0a050", "dome"),
    ("c_compulsory", "C", "The Compulsory", "強制執行", "Pernida Parnkgjas", "Nerves spread into the target; force its limbs to bend and break.", "Pernida, the Left Arm of the Soul King, controls bodies through its nerves.", "debuff", 220, "spirit", "#ffe0b0", "chains"),
    ("d_deathdealing", "D", "The Deathdealing", "致死量", "Askin Nakk Le Vaar", "Build immunity to any harm after taking it; Gift Ball/Bar/Ring poison foes with lethal doses.", "Askin learns the lethal dose of anything that hurts him and becomes resistant; fought Urahara and Yoruichi.", "debuff", 200, "poison", "#c0ff80", "orb"),
    ("e_explode", "E", "The Explode", "爆撃", "Bambietta Basterbine", "Anything your reishi touches becomes a bomb.", "Bambietta turns struck objects into explosives; she stole Sajin Komamura's Bankai.", "aoe", 320, "fire", "#ff8040", "orb"),
    ("f_fear", "F", "The Fear", "恐怖", "Äs Nödt", "Thorns inject terror: targets flinch, lose accuracy and may freeze.", "Äs Nödt's spikes instil fear in anyone who perceives them; stole Byakuya's Bankai.", "debuff", 120, "dark", "#ff4060", "spikes"),
    ("g_glutton", "G", "The Glutton", "大食漢", "Liltotto Lamperd", "Your mouth expands to devour anything; healing on consumption.", "Liltotto can eat almost anything, including Soul Reapers and reishi constructs.", "melee", 300, "none", "#ffc0e0", "wave"),
    ("h_heat", "H", "The Heat", "灼熱", "Bazz-B", "Burner Finger 1-4: flames from fingers, from beam to giant blade; Burner Field.", "Bazz-B fires burning reishi from his fingers (Burner Finger 1 to 4) and fought Tōshirō and Haschwalth.", "beam", 380, "fire", "#ff4000", "beam"),
    ("i_iron", "I", "The Iron", "鋼鉄", "Cang Du", "Skin becomes steel: heavy damage reduction, iron claws.", "Cang Du's body becomes as hard as iron; he stole Tōshirō's Bankai.", "buff", 0, "earth", "#808090", "aura"),
    ("j_jail", "J", "The Jail", "監獄", "Quilge Opie", "Imprison a target in an unbreakable cage for 6s.", "Quilge traps targets in an inescapable jail; only those with a key or overwhelming power break it.", "bind", 0, "light", "#e0e0ff", "dome"),
    ("k_unrevealed", "K", "(Unrevealed)", "", "BG9", "Creator wildcard: analysis-type ability; scan and track any target's position and stats.", "BG9's Schrift was never revealed in the manga; this entry is a game-defined interpretation.", "debuff", 0, "lightning", "#80ffe0", "ring"),
    ("l_love", "L", "The Love", "愛", "PePe Waccabrada", "Heart beams charm the target, turning it against its allies briefly.", "PePe's Schrift forces love on the target, making Soul Reapers fight for him.", "debuff", 0, "spirit", "#ff80c0", "orb"),
    ("m_miracle", "M", "The Miracle", "奇跡", "Gérard Valkyrie", "The more you are hurt, the bigger and stronger you become; wounds heal into growth.", "Gérard is a fragment of the Soul King's heart; damage turns into miraculous growth.", "transform", 0, "light", "#ffd700", "aura"),
    ("n_nightmare", "N", "The Nightmare", "悪夢", "Robert Accutrone", "Pinned enemies are tormented by nightmares (game interpretation).", "Robert Accutrone's Schrift; manga detail is minimal, so effects are partly game-defined.", "debuff", 80, "dark", "#401060", "mist"),
    ("o_overkill", "O", "The Overkill", "大量虐殺", "Driscoll Berci", "Power grows with each kill; massive Heilig Pfeil bursts.", "Driscoll grows stronger the more he kills; he stole Chōjirō Sasakibe's Bankai.", "buff", 0, "light", "#ff4040", "aura"),
    ("p_power", "P", "The Power", "力", "Meninas McAllon", "Monstrous strength: heavy blows and throws with enormous force.", "Meninas has superhuman strength; she survives the war alongside Liltotto.", "melee", 420, "none", "#ffb0d0", "wave"),
    ("q_question", "Q", "The Question", "疑問", "Berenice Gabrielli", "Asking questions inflicts doubt: target's abilities fail randomly.", "Berenice causes doubt in her opponents' minds.", "debuff", 0, "sound", "#c0c0ff", "wave"),
    ("r_roar", "R", "The Roar", "咆哮", "Jerome Guizbatt", "Roaring sound waves and a beast transformation.", "Jerome turns into an ape-like beast and attacks with sonic roars; defeated by Ikkaku and Iba.", "aoe", 300, "sound", "#a06040", "wave"),
    ("s_superstar", "S", "The Superstar", "英雄", "Mask De Masculine", "Cheering empowers you; Star Spark and Shooting Star attacks.", "Mask De Masculine grows stronger when cheered by his sidekick James; fought Renji.", "buff", 0, "light", "#ffe000", "aura"),
    ("t_thunderbolt", "T", "The Thunderbolt", "雷霆", "Candice Catnipp", "Galvano Blast and Galvano Javelin: lightning strikes and spears.", "Candice commands lightning (Galvano Blast, Galvano Javelin).", "projectile", 360, "lightning", "#ffe040", "bolt"),
    ("u_underbelly", "U", "The Underbelly", "弱点", "NaNaNa Najahkoop", "Reveal weak points and paralyse the target by striking them.", "NaNaNa sees an opponent's weak points and reiatsu flow, freezing them; he used it to paralyse Byakuya Kuchiki.", "debuff", 0, "spirit", "#b080ff", "ring"),
    ("v_visionary", "V", "The Visionary", "夢想家", "Gremmy Thoumeaux", "Imagine it and it becomes real: summon a meteor, boulders or weapons.", "Gremmy, a brain in a jar, makes his imagination reality; fought Kenpachi.", "summon", 500, "space", "#80e0ff", "orb"),
    ("w_wind", "W", "The Wind", "風", "Nianzol Weizol", "Wind and agility: bend around attacks, deflect them away.", "Nianzol's Schrift is The Wind; game interpretation as evasion and deflection.", "buff", 0, "wind", "#c0ffe0", "wave"),
    ("x_x_axis", "X", "The X-Axis", "貫通", "Lille Barro", "Rifle shots pierce everything between you and the target.", "Lille Barro's shots penetrate all intervening matter; he is Yhwach's most senior guard.", "beam", 520, "light", "#ffffff", "beam"),
    ("y_yourself", "Y", "The Yourself", "汝自身", "Royd & Loyd Lloyd", "Copy the appearance, abilities and memories of a target (not their mind beyond what is known).", "The twins copy anyone; Royd copied Yamamoto as a decoy.", "transform", 0, "dark", "#606060", "mist"),
    ("z_zombie", "Z", "The Zombie", "死者", "Giselle Gewelle", "Your blood turns those it infects into obedient zombies.", "Giselle zombifies Soul Reapers (e.g. Tōshirō) and Sternritter.", "summon", 0, "poison", "#80a060", "mist"),
]
for i, (sid, L, title, kj, owner, desc, lore, typ, dmg, el, col, shp) in enumerate(SCH):
    lvl = 40 + (i * 2) % 40
    if L == "A":
        lvl = 95 if "Almighty" in title else 85
    add(f"schrift_{sid}", f"Schrift {L}: {title}", kj, f"Holy Letter {L}", "schrift", "schrift", None, typ, dmg, lvl, desc,
        f"{lore} (Bearer: {owner}.)", el=el, col=col, shape=shp, src="manga" if L != "K" else "game")

ABILITIES = A
SCHRIFT_TABLE = [(s[1], s[4], s[2], s[5]) for s in SCH]
