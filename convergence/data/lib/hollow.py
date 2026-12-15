"""Hollow / Arrancar abilities, trees, evolution ladder and Espada table."""
from .helpers import maker

M = maker("hollow")

RACE = {
    "name": "Hollow",
    "kanji": "虚",
    "resource": "Hunger",
    "movement": {"id": "sonido", "name": "Sonído",
                 "description": "Sound Ceremony: the Arrancar high-speed step, a match for Shunpo and Hirenkyaku. Pre-Arrancar Hollows use a cruder leap-dash."},
    "description": "Souls that lost their hearts and became monsters that devour other souls. Through cannibalism they climb from Hollow to Menos, and by tearing off their masks they become Arrancar with Soul Reaper-like powers.",
    "lore": "A Plus whose Chain of Fate erodes (Encroachment) loses its heart; the hole in a Hollow's chest marks the lost heart and a mask forms from it. Hollows live in Hueco Mundo, an endless night desert of white sand and quartz trees. Hollows that devour each other merge into Menos Grande (Gillian); a Gillian whose consciousness wins out becomes an Adjuchas, and the rarest become Vasto Lorde. Removing the mask grants Soul Reaper-like powers: these are Arrancar, whose true power is sealed in a Zanpakutō and released through Resurrección. Sōsuke Aizen used the Hōgyoku to mass-produce Arrancar and ranked the ten strongest as the Espada.",
    "releases": [
        {"id": "menos", "name": "Menos Grande", "kanji": "大虚", "unlockLevel": 25,
         "description": "Evolve into the Menos class (Gillian, then Adjuchas, then Vasto Lorde) by devouring Hollows."},
        {"id": "arrancar", "name": "Arrancamiento", "kanji": "破面化", "unlockLevel": 40,
         "description": "Tear off the mask to become an Arrancar: humanoid form, Zanpakutō, Hierro, Sonído and the Arrancar arts. A mask fragment remains."},
        {"id": "resurreccion", "name": "Resurrección", "kanji": "帰刃", "unlockLevel": 45,
         "description": "Return Blade: speak the release command and name to restore the Hollow's true form and power sealed in the Zanpakutō."},
        {"id": "segunda_etapa", "name": "Resurrección: Segunda Etapa", "kanji": "刀剣解放第二階層", "unlockLevel": 80,
         "description": "Second Stage: a further release beyond Resurrección. Canonically only Ulquiorra Cifer has shown it, hidden even from Aizen."},
    ],
}

TREES = [
    ("devour", "Devouring & Evolution", "捕食", "Hunger, devouring souls and climbing the evolution ladder."),
    ("hollow_body", "Hollow Physiology", "虚の体", "Natural Hollow powers: claws, acid, regeneration, lures and beastly attacks."),
    ("cero", "Cero", "虚閃", "Hollow Flash: concentrated spirit-energy beams and their canon variants."),
    ("bala", "Bala & Arrancar Combat", "虚弾", "Hollow Bullets and Arrancar close combat."),
    ("sonido", "Sonído", "響転", "Arrancar high-speed movement techniques."),
    ("hierro", "Hierro & Pesquisa", "鋼皮・探査回路", "Steel skin, sensing, regeneration and other Arrancar body arts."),
    ("garganta", "Garganta & Negación", "黒腔・反膜", "Space-tearing travel and the Negación light that protects Hollows."),
    ("resurreccion", "Resurrección", "帰刃", "Release forms. Canon Espada and Arrancar releases act as archetype templates."),
]

A = []


def add(*a, **k):
    A.append(M(*a, **k))


# ---------------------------------------------------------------- Devour & evolution
add("devour", "Devour", "捕食", "Predation", "devour", "devour", None, "melee", 80, 1,
    "Bite a weakened soul or Hollow to consume it: restores Hunger and grants evolution XP.", "Hollows feed on souls; Adjuchas must keep eating Hollows or they regress and lose their minds.",
    el="dark", col="#600010", shape="wave")
add("hunger", "Endless Hunger", "飢餓", "Starvation", "devour", "devour", None, "passive", 0, 1,
    "Hunger resource: drains over time; above 50% boosts damage, at 0 you take damage.", "A Hollow's emptiness is a constant hunger for souls, which drives them to attack Pluses and humans with high spiritual power.",
    el="dark", col="#600010", shape="aura")
add("soul_lure", "Soul Lure", "疑似餌", "Decoy Bait", "devour", "hunting", None, "summon", 0, 8,
    "Spawn a decoy human-shaped lure that attracts enemies and explodes.", "Grand Fisher hides in the shadows and lures spiritually aware souls with a human-shaped decoy on his head; he killed Masaki Kurosaki.",
    el="dark", col="#d0b080", shape="orb", src="manga", duration=15)
add("hollow_howl", "Hollow Howl", "咆哮", "Roar", "devour", "hunting", None, "debuff", 30, 3,
    "Terrifying roar that slows and weakens nearby humans and Pluses.", "Hollows announce themselves with an unnerving cry heard by the spiritually aware.",
    el="sound", st="slow", col="#ffffff", shape="wave", radius=10)
add("menos_merge", "Gillian Merge", "大虚化", "Menos Grande Merge", "devour", "evolution", None, "transform", 0, 25,
    "Become a towering Gillian: huge HP and Cero, but slow.", "Hundreds of Hollows devour one another and merge into a single Gillian, the lowest Menos class; most lose their individuality.",
    el="dark", col="#101010", col2="#ffffff", shape="aura", duration=60)
add("adjuchas_ascent", "Adjuchas Ascent", "中級大虚化", "Adjuchas Evolution", "devour", "evolution", None, "passive", 0, 35,
    "Your mind wins out inside the Gillian: unique beast form, high intelligence, +speed.", "A dominant consciousness within a Gillian becomes an Adjuchas; Grimmjow and Ulquiorra were Adjuchas and Vasto Lorde respectively before becoming Arrancar.",
    el="dark", col="#a0a0a0", shape="aura")
add("vasto_lorde_ascent", "Vasto Lorde Ascent", "最上級大虚化", "Vasto Lorde Evolution", "devour", "evolution", None, "passive", 0, 60,
    "Human-sized, the strongest Menos: all stats massively increased.", "Aizen considered Vasto Lorde stronger than captains; Harribel, Stark, Barragan and Ulquiorra were Vasto Lorde.",
    el="dark", col="#ffffff", shape="aura")
add("cannibal_feast", "Cannibal Feast", "共食い", "Cannibalism", "devour", "devour", None, "aoe", 260, 30,
    "Rip into all nearby weakened foes at once, devouring them and restoring Hunger.", "Adjuchas survive by cannibalism; Grimmjow's pack hunted other Adjuchas to grow stronger.",
    el="dark", col="#600010", shape="wave", radius=6)
add("absorb_soul", "Soul Absorption", "魂吸", "Soul Suction", "devour", "devour", None, "debuff", 60, 14,
    "Draw souls from a distance through a vortex: drains enemy HP and resource.", "Menos Grande suck in souls from Karakura; some Hollows absorb souls from afar.",
    el="dark", col="#200030", shape="wave", range=20, duration=3)

# ---------------------------------------------------------------- Hollow body
add("hollow_claw", "Hollow Claw", "虚爪", "Hollow Claw", "hollow_body", "beast", None, "melee", 40, 1,
    "Three-hit claw rake.", "The basic weapon of beast-form Hollows; many early Hollows maul their prey.",
    el="none", col="#ffffff", shape="slash", hits=3)
add("hollow_acid", "Acid Spit", "酸液", "Acid", "hollow_body", "beast", None, "projectile", 60, 5,
    "Corrosive spittle that burns and poisons.", "Several Hollows fight with corrosive fluids, such as Acidwire's acid in Ichigo's early battles.",
    el="poison", st="poison", col="#a0ff40", shape="orb")
add("hollow_tentacle", "Tendril Lash", "触手", "Tentacle", "hollow_body", "beast", None, "bind", 50, 10,
    "Whip-like tendril snatches the target and holds it.", "Many Hollows grab prey with tongues, tails or tentacles (e.g. Fishbone D, Shrieker).",
    el="none", st="bind", col="#806060", shape="chains")
add("hollow_leeches", "Spawn Brood", "眷属", "Minions", "hollow_body", "beast", None, "summon", 0, 18,
    "Release 4 lesser Hollow spawn that harry enemies.", "Hollows like Shrieker and the Grand Fisher use minions; Shrieker's leeches explode.",
    el="dark", col="#404040", shape="orb", duration=20)
add("hollow_camouflage", "Hollow Camouflage", "擬態", "Mimicry", "hollow_body", "beast", None, "buff", 0, 15,
    "Blend into surroundings; first strike from camouflage deals double damage.", "Hollows such as the chameleon-like Bulbous G and Grand Fisher hide their presence from Soul Reapers.",
    el="dark", col="#506050", shape="mist", duration=15)
add("hollow_regen", "High-Speed Regeneration", "超速再生", "Ultra-Fast Regeneration", "hollow_body", "regen", None, "heal", 0, 20,
    "Regrow damaged tissue rapidly: heal 40 HP/s for 4s (weaker after Arrancar).", "Most Hollows can regenerate lost limbs; many Arrancar give it up for power, though some (Ulquiorra) retain it except for brain and organs.",
    el="dark", col="#ffffff", shape="aura", duration=4)
add("hollow_mask_armor", "Mask Plating", "仮面装甲", "Mask Armour", "hollow_body", "beast", None, "passive", 0, 6,
    "Bone plating reduces physical damage; the mask is your weak point (crit vulnerability).", "A Hollow's mask is its identity; destroying it purifies the Hollow, which is why Soul Reapers aim for it.",
    el="none", col="#ffffff", shape="aura")
add("hollow_berserk", "Hollow Rampage", "暴走", "Berserk", "hollow_body", "beast", None, "buff", 0, 28,
    "Lose control: +60% damage and speed, but you cannot use abilities other than claws.", "Uncontrolled Hollows (and Ichigo's inner Hollow) rampage mindlessly.",
    el="dark", col="#ff2020", shape="aura", duration=10)
add("hollow_tail", "Bone Tail Sweep", "骨尾", "Bone Tail", "hollow_body", "beast", None, "aoe", 120, 12,
    "Spin and sweep everything around you with a bone tail.", "Beast-form Hollows such as Grimmjow's Adjuchas panther form and many Menos use their tails as weapons.",
    el="none", col="#ffffff", shape="ring", radius=5, src="game")

# ---------------------------------------------------------------- Cero
C = [
    ("cero", "Cero", "虚閃", "Hollow Flash", "beam", 140, 14, "Charge and fire a beam of concentrated energy from mouth, hand or finger.", "Used by Menos Grande and all Arrancar; it scales with the user's power and differs in colour per user.", "#ff3030", "beam", "manga"),
    ("cero_menos", "Menos Cero", "大虚の虚閃", "Menos Flash", "beam", 280, 25, "Gillian-class Cero from the mouth: huge but slow to charge.", "Menos Grande fire Ceros from their mouths; Ichigo deflected one in his first encounter with a Menos.", "#ff3030", "beam", "manga"),
    ("cero_rapid", "Finger Cero", "指先虚閃", "Fingertip Flash", "beam", 110, 30, "Quick Cero from a fingertip with little charge.", "Arrancar like Ulquiorra and Grimmjow fire Ceros from a fingertip or palm.", "#30ff60", "beam", "manga"),
    ("gran_rey_cero", "Gran Rey Cero", "王虚の閃光", "Royal Hollow Flash", "beam", 520, 50, "Cut your hand on your Zanpakutō and fire a spiralling Cero that distorts space.", "Usable only by the Espada, who mix their blood into the Cero; Grimmjow fires it at Ichigo.", "#40a0ff", "beam", "manga"),
    ("cero_oscuras", "Cero Oscuras", "黒虚閃", "Black Hollow Flash", "beam", 680, 70, "Black Cero with a green edge, far denser than Gran Rey Cero.", "Ulquiorra Cifer fires it in Resurrección; it hit Ichigo and blasted through the dome of Las Noches.", "#101010", "beam", "manga"),
    ("cero_metralleta", "Cero Metralleta", "無限装弾虚閃", "Machine-Gun Flash", "beam", 450, 66, "Fire up to a thousand Ceros at once in a sweeping barrage.", "Coyote Stark's technique in Resurrección; it overwhelmed Shunsui and the Visored.", "#60a0ff", "arrows", "manga"),
    ("cero_doble", "Cero Doble", "虚閃・二重", "Double Flash", "beam", 0, 40, "Swallow an incoming Cero or beam and fire it back combined with your own.", "Nelliel Tu Odelschwanck swallows an enemy Cero and returns it with her own power added.", "#ff40c0", "beam", "manga"),
    ("cero_sincretico", "Cero Sincrético", "虚閃・融合", "Fused Flash", "beam", 420, 45, "Combo: two allies combine Ceros into one stronger blast (solo: fire twin Ceros).", "Pesche Guatiche and Dondochakka Birstanne combine their Ceros into one blast.", "#c040ff", "beam", "manga"),
    ("cero_lengua", "Tongue Cero", "舌虚閃", "Tongue Flash", "beam", 300, 42, "Cero fired from the tongue at close range.", "Nnoitra Gilga fires Cero from his tongue, where his Espada tattoo is.", "#ffd000", "beam", "manga"),
    ("cero_visored", "Black-Red Cero", "黒赤虚閃", "Black-Red Flash", "beam", 480, 58, "A dark Cero with a crimson core.", "Ichigo's hollowfied form fires a black-and-red Cero; the colour reflects the user.", "#200000", "beam", "manga"),
    ("cero_cornea", "Cero Cornea", "虚閃・角膜", "Corneal Flash", "beam", 360, 48, "A thin, focused eye-beam Cero.", "Listed variant from supplementary/game material; canon attribution is unclear.", "#ffffff", "beam", "game"),
    ("cero_charge", "Cero Overcharge", "溜め虚閃", "Charged Flash", "beam", 380, 34, "Hold to charge; damage scales up to x2 at 2s.", "Charging time increases Cero power; Yammy and the Menos visibly gather energy first.", "#ff3030", "beam", "game"),
    ("cero_ring", "Cero Ring", "環虚閃", "Ring Flash", "aoe", 300, 52, "Detonate a Cero around yourself in all directions.", "Game variant; Arrancar such as Dordoni and Yammy fire Ceros from various body parts.", "#ff3030", "ring", "game"),
    ("cero_grande_yammy", "Gran Cero (Ira)", "大虚閃", "Great Flash", "beam", 700, 78, "Giant-form Cero from the mouth, wide and devastating.", "Yammy Llargo's colossal released form fires enormous Ceros and Bala.", "#ff3030", "beam", "manga"),
]
for sid, nm, kj, tr, typ, dmg, lvl, desc, lore, col, shp, src in C:
    kw = {"radius": 8} if typ == "aoe" else {}
    if sid == "cero_metralleta":
        kw = {"hits": 20}
    add(sid, nm, kj, tr, "cero", "cero", None, typ, dmg, lvl, desc, lore, el="dark", col=col, shape=shp, src=src, **kw)

# ---------------------------------------------------------------- Bala & combat
add("bala", "Bala", "虚弾", "Hollow Bullet", "bala", "bala", None, "projectile", 50, 15,
    "Fast fist-fired bullet of hardened reiatsu; 20x the speed of Cero, weaker.", "Arrancar fire Bala by hardening their reiatsu; Yammy and Grimmjow use it.",
    el="dark", col="#ff6040", shape="orb", speed=140)
add("bala_barrage", "Bala Barrage", "虚弾連射", "Bullet Barrage", "bala", "bala", None, "projectile", 30, 24,
    "Rapid stream of 10 Bala.", "Yammy pummels opponents with Bala; Grimmjow fires a barrage at Ichigo.",
    el="dark", col="#ff6040", shape="orb", speed=140, hits=10)
add("arrancar_zanpakuto", "Arrancar Zanpakutō", "斬魄刀", "Sealed Blade", "bala", "zanjutsu", None, "melee", 60, 40,
    "Sealed-state sword combo; Arrancar swordsmanship.", "Arrancar Zanpakutō hold their Hollow power in sealed form; many Espada are fine swordsmen.",
    el="none", col="#d0d0d0", shape="slash", hits=3)
add("desgarron", "Desgarrón", "豹王の爪", "Tear", "bala", "resurreccion_tech", None, "melee", 520, 60,
    "Release: ten giant energy claws rake the target.", "Grimmjow's strongest technique in Pantera, used on Ichigo; giant blue claws of energy.",
    el="dark", col="#40c0ff", shape="slash", hits=10, range=20)
add("garra_pantera", "Garra de la Pantera", "豹窟の爪", "Panther's Claw", "bala", "resurreccion_tech", None, "projectile", 280, 55,
    "Released: fire elbow-blade needles in a barrage.", "Grimmjow fires darts from his forearm blades in Resurrección.",
    el="dark", col="#40c0ff", shape="spikes", hits=6)
add("arrancar_grapple", "Arrancar Brawl", "格闘", "Hand-to-Hand", "bala", "bala", None, "melee", 70, 18,
    "Brutal punch-kick-throw chain backed by Hierro.", "Arrancar such as Grimmjow and Yammy fight with fists as much as blades.",
    el="none", col="#ffffff", shape="wave", hits=3)

# ---------------------------------------------------------------- Sonído
add("sonido", "Sonído", "響転", "Sound Ceremony", "sonido", "movement", None, "movement", 0, 40,
    "Instant reiatsu-powered dash; the Arrancar equivalent of Shunpo.", "All Arrancar use Sonído; it makes a distinctive sound when used.",
    col="#e0e0e0", shape="mist", cost=10, cd=1.5)
add("hollow_leap", "Predator Lunge", "跳躍", "Lunge", "sonido", "movement", None, "movement", 40, 1,
    "Pre-Arrancar dash-pounce that damages what it lands on.", "Beast-form Hollows pounce on prey; a crude precursor of Sonído (game rendition).",
    el="none", col="#ffffff", shape="mist", src="game")
add("gemelos_sonido", "Gemelos Sonído", "双児響転", "Twin Sound Ceremony", "sonido", "movement", None, "summon", 0, 55,
    "Create up to 4 solid clones for a short time.", "Zommari Rureaux's technique; he claims to be the fastest Espada and creates five clones.",
    col="#ffffff", shape="mist", duration=6)
add("sonido_afterimage", "Sonído Feint", "響転残像", "Sonído Afterimage", "sonido", "movement", None, "movement", 0, 48,
    "Dash leaving a lingering afterimage that draws attacks.", "High-level Arrancar leave afterimages through sheer speed (game rendition).",
    col="#ffffff", shape="mist", cd=8, src="game")
add("hollow_air_walk", "Reishi Stride", "空中歩行", "Air Walk", "sonido", "movement", None, "passive", 0, 26,
    "Walk and fight in mid-air.", "Arrancar and strong Hollows stand in the air the same way Soul Reapers do.",
    col="#e0e0e0", shape="mist")

# ---------------------------------------------------------------- Hierro & Pesquisa
add("hierro", "Hierro", "鋼皮", "Steel Skin", "hierro", "hierro", None, "passive", 0, 40,
    "Reiatsu-dense skin: -30% physical damage from weaker blades.", "Arrancar skin hardened by spiritual pressure; Nnoitra had the toughest Hierro among the Espada, and Ichigo couldn't cut Grimmjow's at first.",
    col="#d0d0d0", shape="aura")
add("hierro_harden", "Hierro Focus", "鋼皮強化", "Focused Steel Skin", "hierro", "hierro", None, "buff", 0, 46,
    "Concentrate reiatsu: -60% damage taken for 4s, cannot move.", "Game technique representing concentrating Hierro to block a blade barehanded, as Ulquiorra and Grimmjow do.",
    col="#d0d0d0", shape="aura", duration=4, src="game")
add("pesquisa", "Pesquisa", "探査回路", "Inquiry Circuit", "hierro", "sensing", None, "debuff", 0, 40,
    "Sonar-like sensing: reveals hidden enemies and their reiatsu level.", "Arrancar radar for detecting reiatsu; like a Soul Reaper's sensing but more precise.",
    col="#80ffc0", shape="ring", radius=60, duration=8)
add("arrancar_regen", "Instant Regeneration", "超速再生", "Ultra-Fast Regeneration (Arrancar)", "hierro", "regen", None, "heal", 0, 60,
    "Regrow a limb instantly (once per minute); does not heal brain or core damage.", "Ulquiorra retains high-speed regeneration, regrowing an arm in front of Ichigo, but cannot regenerate brain or organs.",
    el="dark", col="#ffffff", shape="aura", duration=1, cd=60)
add("reiatsu_suppression_hollow", "Hollow Presence Mask", "霊圧遮断", "Spirit Pressure Concealment", "hierro", "sensing", None, "buff", 0, 30,
    "Hide your reiatsu from sensing; Pesquisa and spiritual sense fail on you.", "Some Arrancar and Aizen's Arrancar uniforms concealed their reiatsu.",
    col="#606060", shape="mist", duration=20, src="game")

# ---------------------------------------------------------------- Garganta & Negación
add("garganta", "Garganta", "黒腔", "Black Cavity", "garganta", "space", None, "movement", 0, 25,
    "Tear open a portal between worlds; walk a reishi path through it.", "Hollows and Arrancar open Garganta to travel between Hueco Mundo and the World of the Living; travellers must form their own footing.",
    el="space", col="#000000", col2="#202020", shape="ring", range=100, cd=60)
add("negacion", "Negación", "反膜", "Opposing Membrane", "garganta", "space", None, "barrier", 0, 35,
    "Beam of light surrounds an ally and pulls them to safety; nothing can reach them inside.", "Menos Grande rescue fellow Hollows with Negación, a light that separates its target from other dimensions; used to rescue Grimmjow and Aizen's party.",
    el="light", col="#ffe080", shape="pillar", radius=3, duration=5, cd=90)
add("caja_negacion", "Caja Negación", "反膜の匪", "Negation Box", "garganta", "space", None, "bind", 0, 58,
    "Throw a cube that seals the target in a separate dimension for 6s.", "A punishment device given to Espada fracción; Grimmjow traps Ulquiorra with it to fight Ichigo.",
    el="space", st="bind", col="#202020", col2="#ffe080", shape="dome", duration=6)
add("garganta_ambush", "Garganta Ambush", "黒腔奇襲", "Cavity Ambush", "garganta", "space", None, "movement", 180, 50,
    "Open a short-range Garganta behind the target and strike out of it.", "Game technique inspired by Arrancar arriving through Garganta for surprise attacks.",
    el="space", col="#000000", shape="ring", range=40, src="game")
add("hollow_menos_call", "Menos Summon", "大虚召喚", "Call of the Menos", "garganta", "space", None, "summon", 0, 65,
    "Call a Gillian through a Garganta to fight for you (or fire Negación).", "Hollow bait and Arrancar commands can bring Menos through Garganta; Uryū's bait summoned a Menos.",
    el="dark", col="#101010", shape="pillar", duration=30)

# ---------------------------------------------------------------- Resurrección
add("resurreccion_release", "Resurrección", "帰刃", "Return Blade", "resurreccion", "release", None, "transform", 0, 45,
    "Speak your command and Zanpakutō name to restore your Hollow form: x3 power, unique form set in creator.", "Arrancar seal their Hollow powers in their sword; releasing it returns them to their true form, as with Grimmjow's 'Grind, Pantera'.",
    el="dark", col="#ffffff", col2="#202020", shape="pillar", duration=90, cd=120)
add("segunda_etapa", "Segunda Etapa", "刀剣解放第二階層", "Second Stage", "resurreccion", "release", None, "transform", 0, 80,
    "A second release beyond Resurrección: x2 again, demonic form, black wings.", "Ulquiorra's Resurrección: Segunda Etapa, which only he possesses; he never showed it to Aizen.",
    el="dark", col="#000000", col2="#40ff80", shape="aura", duration=60, cd=180)
R = [
    ("lanza_del_relampago", "Lanza del Relámpago", "雷霆の槍", "Lightning Lance", "projectile", 900, 85, "Throw a green lightning lance that explodes with enormous force.", "Ulquiorra's Segunda Etapa javelin; its explosion is huge, and he calls it hard to control.", "lightning", "none", "#40ff80", "bolt"),
    ("luz_de_la_luna", "Luz de la Luna", "月の光", "Moonlight", "melee", 380, 72, "Green energy lances in hand for melee or throwing.", "Ulquiorra's spear of light in Murciélago.", "light", "none", "#40ff80", "bolt"),
    ("pantera", "Pantera", "豹王", "Panther King", "buff", 0, 50, "Panther form: claws, speed and ferocity: +speed, +melee.", "Grimmjow's release with 'Grind'.", "none", "none", "#40c0ff", "aura"),
    ("santa_teresa", "Santa Teresa", "聖哭螳螂", "Holy Weeping Mantis", "melee", 420, 62, "Six arms with six scythes; relentless multi-hit slashes.", "Nnoitra Gilga's release with 'Pray'.", "none", "none", "#ffd000", "slash"),
    ("los_lobos", "Los Lobos", "群狼", "The Wolves", "summon", 300, 75, "Summon spirit wolves that explode on contact.", "Coyote Stark's release with 'Kick about'; Lilynette becomes his pistols and wolf pack.", "dark", "none", "#60a0ff", "orb"),
    ("respira", "Respira", "死の息吹", "Breath of Death", "aoe", 500, 76, "Breath of decay: everything it touches ages and rots.", "Barragan Louisenbairn's Arrogante aging aura; it eventually turned against Barragan himself.", "dark", "poison", "#6030a0", "mist"),
    ("gran_caida", "Gran Caída", "髑髏大帝の斧", "Great Fall", "melee", 360, 70, "Throw or swing a giant axe; returns to you.", "Barragan's weapon in sealed form and the axe of Arrogante.", "none", "none", "#c0a060", "slash"),
    ("ola_azul", "Ola Azul", "蒼の波", "Blue Wave", "projectile", 300, 60, "Fire a slicing wave of energy from the blade.", "Tier Harribel's technique.", "ice", "none", "#40a0ff", "crescent"),
    ("cascada", "Cascada", "大瀑布", "Waterfall", "aoe", 540, 72, "Unleash a massive waterfall that crushes the target.", "Harribel's Tiburón technique used against Tōshirō.", "ice", "none", "#2080ff", "pillar"),
    ("la_gota", "La Gota", "水滴", "The Drop", "projectile", 320, 66, "Fire highly pressurised water drops from the blade.", "Harribel's Tiburón technique.", "ice", "none", "#80c0ff", "orb"),
    ("tiburon", "Tiburón", "皇鮫后", "Imperial Shark Queen", "buff", 0, 64, "Shark form: control water; boiling attacks (Hirviendo-type) on contact.", "Harribel's release; it lets her generate and manipulate water.", "ice", "none", "#2080ff", "aura"),
    ("murcielago", "Murciélago", "黒翼大魔", "Black-Winged Great Demon", "buff", 0, 68, "Bat-winged form: flight, Cero Oscuras, Luz de la Luna.", "Ulquiorra's first release, with 'Enclose'.", "dark", "none", "#101010", "aura"),
    ("ira", "Ira", "憤獣", "Wrath", "transform", 0, 78, "Become a colossal beast; size and power grow with rage.", "Yammy Llargo, the 0 Espada once released; his power keeps climbing as he rages.", "none", "none", "#ff3030", "aura"),
    ("brujeria_amor", "Amor", "愛", "Love", "debuff", 0, 60, "Eyes across your body mark targets' limbs and take control of them.", "Zommari's Brujería: any body part he gazes upon obeys him.", "dark", "stun", "#ffd0a0", "ring"),
    ("fornicaras", "Fornicarás", "邪淫妃", "Lascivious Consort", "debuff", 200, 74, "Release doll copies of enemies and inflict damage on their organs through the dolls.", "Szayel Aporro Granz's release used against Renji and Uryū.", "poison", "none", "#ff80ff", "mist"),
    ("glotoneria", "Glotonería", "喰虚", "Gluttony", "transform", 0, 66, "Absorb defeated foes' abilities into your form (one at a time).", "Aaroniero Arruruerie's release; he devours Hollows and gains their power (33,650 Hollows).", "dark", "none", "#802040", "aura"),
    ("extinguir", "Extinguir", "滅火皇子", "Extinguish", "debuff", 0, 82, "Seal fire-type power of a target.", "Wonderweiss Margela's release, made to seal Yamamoto's Ryūjin Jakka.", "fire", "none", "#ffffff", "aura"),
    ("giralda", "Giralda", "暴風男爵", "Tornado Baron", "aoe", 260, 52, "Cyclones from the legs whip around the target.", "Dordoni Alessandro Del Socaccio's release (Privaron Espada) with 'Whirl'.", "wind", "none", "#c0ffe0", "wave"),
    ("golondrina", "Golondrina", "車輪鉄燕", "Wheel Iron Swallow", "projectile", 240, 48, "Swallow-feather blades launched from wings.", "Cirucci Sanderwicci's release (Privaron Espada).", "wind", "none", "#c080ff", "arrows"),
    ("trepadora", "Trepadora", "蔦嬢", "Climbing Vine", "bind", 200, 50, "Eight tentacles grab and crush.", "Luppi Antenor's release (former 6th Espada) with 'Strangle'.", "none", "bind", "#ff80c0", "chains"),
    ("gamuza", "Gamuza", "羚騎士", "Gazelle Knight", "melee", 420, 70, "Centaur-like form; charge with a lance.", "Nelliel Tu Odelschwanck's release; her lance technique is Lanzador Verde.", "none", "none", "#40ff80", "slash"),
    ("lanzador_verde", "Lanzador Verde", "翠の射槍", "Green Lance Thrower", "projectile", 600, 74, "Throw a spinning lance that drills through anything.", "Nel's lance throw in Gamuza, used against Nnoitra.", "wind", "none", "#40ff80", "bolt"),
]
for sid, nm, kj, tr, typ, dmg, lvl, desc, lore, el, st, col, shp in R:
    add(f"res_{sid}", nm, kj, tr, "resurreccion", "resurreccion_tech", None, typ, dmg, lvl, desc, lore,
        el=el, st=st, col=col, shape=shp, src="manga")

ABILITIES = A

EVOLUTION = [
    {"stage": "plus", "name": "Plus (Whole)", "description": "A normal human soul with a Chain of Fate. As the chain is eaten away (Encroachment), the soul approaches hollowfication.", "levelRange": [1, 5],
     "perks": ["Chain of Fate", "Spirit sense of the living", "Encroachment meter"]},
    {"stage": "demi_hollow", "name": "Demi-Hollow", "description": "The Chain of Fate is nearly gone; the hole begins to open in the chest.", "levelRange": [5, 10],
     "perks": ["Hunger unlocked", "Devour (weak)", "Hollow Howl"]},
    {"stage": "hollow", "name": "Hollow", "description": "A heartless soul with a mask and a hole in its chest; a monster that devours souls.", "levelRange": [10, 25],
     "perks": ["Hollow Claw", "Acid Spit", "High-Speed Regeneration", "Mask Plating", "Hollow Camouflage"]},
    {"stage": "gillian", "name": "Gillian (Menos Grande)", "description": "Hundreds of Hollows merged into a towering black-robed giant. Most lose individuality.", "levelRange": [25, 35],
     "perks": ["Menos Cero", "Negación", "Garganta", "Huge HP"]},
    {"stage": "adjuchas", "name": "Adjuchas", "description": "A Gillian whose single mind won out: smaller, smarter and individually shaped. Must keep devouring or regress.", "levelRange": [35, 50],
     "perks": ["Unique beast form", "Cero", "Cannibal Feast", "Pack hunting"]},
    {"stage": "vasto_lorde", "name": "Vasto Lorde", "description": "The rarest, human-sized Menos, said to surpass captains. Harribel, Stark, Barragan and Ulquiorra were Vasto Lorde.", "levelRange": [50, 60],
     "perks": ["Captain-level reiatsu", "Advanced Cero", "Instant Regeneration"]},
    {"stage": "arrancar", "name": "Arrancar", "description": "A Hollow that removed its mask (naturally or via the Hōgyoku), gaining a humanoid form, Zanpakutō and Soul Reaper-like abilities. A mask remnant and a Hollow hole remain.", "levelRange": [40, 100],
     "perks": ["Sonído", "Hierro", "Pesquisa", "Bala", "Resurrección", "Gran Rey Cero (Espada)", "Segunda Etapa (rare)"]},
]

ESPADA = [
    {"number": 0, "name": "Yammy Llargo", "aspectOfDeath": "Rage", "resurreccion": "Ira", "command": "Enrage (Ikare)",
     "abilities": ["Bala", "Cero", "Gran Cero", "Growth through rage", "Hierro"]},
    {"number": 1, "name": "Coyote Stark", "aspectOfDeath": "Solitude", "resurreccion": "Los Lobos", "command": "Kick about (Kechirase)",
     "abilities": ["Cero Metralleta", "Los Lobos wolves", "Soul splitting with Lilynette Gingerbuck", "Twin pistols"]},
    {"number": 2, "name": "Barragan Louisenbairn", "aspectOfDeath": "Old Age (Time)", "resurreccion": "Arrogante", "command": "Rot (Kuchiro)",
     "abilities": ["Senescencia (aging)", "Respira", "Gran Caída", "Former King of Hueco Mundo"]},
    {"number": 3, "name": "Tier Harribel", "aspectOfDeath": "Sacrifice", "resurreccion": "Tiburón", "command": "Hunt / Destroy (Ute)",
     "abilities": ["Ola Azul", "Cascada", "La Gota", "Hirviendo", "Water manipulation"]},
    {"number": 4, "name": "Ulquiorra Cifer", "aspectOfDeath": "Nihilism", "resurreccion": "Murciélago", "command": "Enclose (Tozase)",
     "abilities": ["Cero Oscuras", "Luz de la Luna", "Lanza del Relámpago", "Segunda Etapa", "Instant Regeneration", "Solidification of vision (shares memories by crushing his eye)"]},
    {"number": 5, "name": "Nnoitra Gilga", "aspectOfDeath": "Despair", "resurreccion": "Santa Teresa", "command": "Pray (Inore)",
     "abilities": ["Tongue Cero", "Strongest Hierro", "Six scythe arms", "Regeneration in release"]},
    {"number": 6, "name": "Grimmjow Jaegerjaquez", "aspectOfDeath": "Destruction", "resurreccion": "Pantera", "command": "Grind (Kishire)",
     "abilities": ["Gran Rey Cero", "Desgarrón", "Garra de la Pantera", "Bala", "Caja Negación"]},
    {"number": 7, "name": "Zommari Rureaux", "aspectOfDeath": "Intoxication", "resurreccion": "Brujería", "command": "Unconfirmed in English sources",
     "abilities": ["Gemelos Sonído", "Amor (control of marked body parts)"]},
    {"number": 8, "name": "Szayel Aporro Granz", "aspectOfDeath": "Madness", "resurreccion": "Fornicarás", "command": "Sip (Susure)",
     "abilities": ["Voodoo doll copies", "Gabriel (rebirth through another body)", "Research and analysis", "Fracción consumption for healing"]},
    {"number": 9, "name": "Aaroniero Arruruerie", "aspectOfDeath": "Greed", "resurreccion": "Glotonería", "command": "Devour (Kurae)",
     "abilities": ["Absorbing Hollows", "Kaien Shiba's form and Nejibana (stolen)", "Sunlight vulnerability"]},
]
