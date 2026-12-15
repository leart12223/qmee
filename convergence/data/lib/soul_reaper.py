"""Soul Reaper (Shinigami) abilities, trees and race metadata.

Incantations: canon Kidō chants are copyrighted translation text, so the
database never reproduces them. `incantation` is always null; the `lore`
field notes when a canon chant exists ("Has a canon incantation").
"""
from .helpers import maker

M = maker("soul_reaper")
INC = " Has a canon incantation (chanted in full for maximum power; omitted here)."

RACE = {
    "name": "Soul Reaper",
    "kanji": "死神",
    "resource": "Reiatsu",
    "movement": {"id": "shunpo", "name": "Shunpo",
                 "description": "Flash Step: a burst of high-speed movement powered by reiatsu, crossing several metres in an instant."},
    "description": "Guardians of the balance of souls. Soul Reapers wield a Zanpakutō, purify Hollows, perform Konsō to send Pluses to Soul Society and master the four combat arts of Zanjutsu, Hakuda, Hohō and Kidō.",
    "lore": "Soul Reapers are souls with high spiritual power who trained at the Shin'ō Academy (Shinigami Academy) and joined the Gotei 13 or another Soul Society organisation. Each carries a Zanpakutō whose spirit mirrors its owner's soul; learning its name grants Shikai, and materialising and subjugating the spirit grants Bankai. The four basic combat arts (Zanjutsu, Hakuda, Hohō, Kidō) are often summarised as Zan-Ken-Sō-Ki.",
    "releases": [
        {"id": "sealed", "name": "Asauchi / Sealed State", "kanji": "浅打", "unlockLevel": 1,
         "description": "Every Zanpakutō begins as a nameless Asauchi forged by Ōetsu Nimaiya; it takes on its owner's soul over time. Sealed state is an ordinary katana."},
        {"id": "jinzen", "name": "Jinzen", "kanji": "刃禅", "unlockLevel": 5,
         "description": "Sword meditation: the blade rests on the lap and the wielder enters their inner world to converse with the Zanpakutō spirit."},
        {"id": "shikai", "name": "Shikai", "kanji": "始解", "unlockLevel": 10,
         "description": "Initial Release. Learning and calling the spirit's name with a release command transforms the blade and unlocks its core ability."},
        {"id": "bankai", "name": "Bankai", "kanji": "卍解", "unlockLevel": 50,
         "description": "Final Release. Requires materialising the spirit in the outer world and subjugating it; traditionally ten years of training. Raises power roughly five to ten times."},
        {"id": "hollowfication", "name": "Hollowfication (Visored)", "kanji": "虚化", "unlockLevel": 35,
         "description": "Hybrid unlock: a Soul Reaper who conquers an inner Hollow can don a Hollow mask for a time-limited power surge, as the Visored do."},
    ],
}

TREES = [
    ("zanjutsu", "Zanjutsu", "斬術", "Swordsmanship: the art of fighting with the Zanpakutō itself."),
    ("hakuda", "Hakuda", "白打", "Unarmed close combat, perfected by the Onmitsukidō."),
    ("hoho", "Hohō", "歩法", "Footwork: high-speed movement, headed by Shunpo."),
    ("hado", "Hadō", "破道", "Way of Destruction: numbered offensive Kidō, #1 to #99."),
    ("bakudo", "Bakudō", "縛道", "Way of Binding: numbered sealing, binding, barrier and utility Kidō, #1 to #99."),
    ("kido_arts", "Advanced & Forbidden Kidō", "鬼道", "Unnumbered, forbidden and technique-level Kidō: incantation skipping, chaining, counter-kidō and the Kidō Corps' forbidden arts."),
    ("kaido", "Kaidō", "回道", "Healing Kidō, the specialty of the 4th Division."),
    ("shikai", "Shikai", "始解", "Initial Release techniques. Each is a canon technique used as an archetype template for the player's own Zanpakutō."),
    ("bankai", "Bankai", "卍解", "Final Release techniques, modelled on canon Bankai."),
    ("visored", "Hollowfication", "虚化", "Hybrid unlock: Visored powers gained by mastering an inner Hollow."),
]

A = []


def add(*a, **k):
    A.append(M(*a, **k))


# ---------------------------------------------------------------- Zanjutsu
add("zan_kesagiri", "Kesagiri", "袈裟斬り", "Diagonal Cut", "zanjutsu", "zanjutsu", None, "melee", 35, 1,
    "Basic diagonal Zanpakutō slash; fast three-hit chain.", "The fundamental cut drilled at the Shin'ō Academy; every Soul Reaper learns Zanjutsu basics first.",
    el="none", col="#d8dde6", shape="slash", src="game", hits=3)
add("zan_tsuki", "Tsuki", "突き", "Thrust", "zanjutsu", "zanjutsu", None, "melee", 45, 3,
    "Lunging thrust that pierces guards and briefly staggers.", "Thrusts are a staple of canon Zanjutsu; Byakuya and Gin favour precise piercing strikes.",
    el="none", st="stun", col="#d8dde6", shape="slash", src="game", range=5)
add("zan_iai", "Iaidō: Battō Strike", "居合道", "Quick-Draw Cut", "zanjutsu", "zanjutsu", None, "melee", 90, 8,
    "Sheathed charge-up that releases a single lightning-fast draw cut.", "Quick-draw swordsmanship; Shunsui and Ichibē display blinding draw cuts. Iai is a recognised branch of Zanjutsu.",
    el="none", col="#f2f4f8", shape="crescent", src="game", cast=0.6, range=6)
add("zan_reiatsu_edge", "Reiatsu Blade Coat", "霊圧刃", "Spirit-Pressure Edge", "zanjutsu", "zanjutsu", None, "buff", 0, 12,
    "Coats the blade in compressed reiatsu: +25% melee damage, attacks cut spiritual armour.", "High-level fighters reinforce slashes with reiatsu; Kenpachi's raw reiatsu lets his sealed blade cut through Hierro.",
    col="#9fd3ff", shape="aura", src="game", duration=15)
add("zan_nitoryu", "Nitōryū", "二刀流", "Twin-Sword Style", "zanjutsu", "zanjutsu", None, "buff", 0, 20,
    "Stance for dual-blade Zanpakutō: extra hit on every combo, faster attacks.", "Shunsui Kyōraku and Jūshirō Ukitake are noted as the only captains (at the time) with paired Zanpakutō.",
    el="none", col="#e8c7ff", shape="aura", src="manga", duration=20)
add("zan_kendo", "Kendō (Two-Handed Strike)", "剣道", "Way of the Sword", "zanjutsu", "zanjutsu", None, "melee", 320, 40,
    "Grip the hilt with both hands for one devastating overhead blow.", "Kenpachi Zaraki rediscovers two-handed swordsmanship ('Kendō') against Nnoitra and later wields it with full force; Unohana taught him the art.",
    el="none", col="#ffe26a", col2="#2b2b2b", shape="slash", src="manga", cast=0.5, range=8)
add("zan_parry", "Riposte", "返し刃", "Returning Blade", "zanjutsu", "zanjutsu", None, "buff", 0, 15,
    "A 0.6s parry window; a successful parry reflects 50% damage and opens a free counter.", "Skilled captains turn defence into offence; game rendition of canon counter-cutting.",
    el="none", col="#ffffff", shape="ring", src="game", duration=0.6, cd=6)
add("zan_kenpachi_rush", "Unrestrained Cleave", "無限斬", "Endless Cleaving", "zanjutsu", "zanjutsu", None, "aoe", 180, 30,
    "Spinning cleave flurry hitting everything nearby; damage grows with missing HP.", "Modelled on the 11th Division's joy of battle and Kenpachi's unrefined cleaving style.",
    el="none", col="#ffd23f", shape="ring", src="game", radius=5, hits=4)

# ---------------------------------------------------------------- Hakuda
add("hak_strike", "Hakuda Combo", "白打", "White Strike", "hakuda", "hakuda", None, "melee", 30, 1,
    "Four-hit palm, knee and kick combo usable while the blade is sheathed.", "Hakuda is the unarmed art of the Gotei 13, strongest among the 2nd Division and Onmitsukidō.",
    el="none", col="#ffe9c9", shape="wave", src="manga", hits=4)
add("hak_throw", "Shoulder Throw", "投げ", "Throw", "hakuda", "hakuda", None, "melee", 60, 6,
    "Grab and throw; target is grounded and stunned briefly.", "Grappling is part of Hakuda; Yoruichi frequently uses throws and joint locks.",
    el="none", st="stun", col="#ffe9c9", shape="wave", src="game")
add("hak_onmitsu_strike", "Onmitsukidō Pressure-Point Strike", "隠密機動", "Stealth Force Strike", "hakuda", "hakuda", None, "melee", 70, 14,
    "Precise nerve strike that silences (blocks Kidō) for 3s.", "The Onmitsukidō train to disable targets quietly; a game rendition of their assassination Hakuda.",
    el="none", st="stun", col="#5b5b7a", shape="bolt", src="game")
add("hak_shunko", "Shunkō", "瞬閧", "Flash War Cry", "hakuda", "hakuda", None, "buff", 0, 45,
    "Wraps back and shoulders in high-density Kidō: Hakuda attacks gain wind-lightning explosions, +40% speed.", "Combines Hakuda and Kidō; developed over a century by the Onmitsukidō. Yoruichi Shihōin and Suì-Fēng use it; the back and shoulders of the uniform are bare to channel it.",
    el="lightning", col="#c7f0ff", col2="#ffffff", shape="aura", src="manga", duration=25)
add("hak_shunko_blast", "Shunkō Burst", "瞬閧", "Flash War Cry Burst", "hakuda", "hakuda", None, "aoe", 260, 50,
    "Releases stored Shunkō energy in a shockwave around the user.", "Suì-Fēng and Yoruichi release Shunkō in destructive blasts during the Arrancar and Thousand-Year Blood War arcs.",
    el="wind", col="#c7f0ff", shape="ring", src="manga", radius=10)
add("hak_raijin_senkei", "Shunkō: Raijin Senkei", "瞬閧・雷神戦形", "Thunder God War Form", "hakuda", "hakuda", None, "transform", 0, 75,
    "Lightning-armoured war form: huge speed, chained thunder punches, cat-like agility.", "Yoruichi's advanced Shunkō shown against Askin Nakk Le Vaar, granting a feline lightning form.",
    el="lightning", col="#7fe3ff", col2="#2f6bff", shape="aura", src="manga", duration=40)
add("hak_kido_palm", "Kidō Palm", "鬼掌", "Demon Palm", "hakuda", "hakuda", None, "melee", 110, 22,
    "Point-blank palm strike that detonates a small Hadō on contact.", "Game technique bridging Hakuda and Kidō; canon fighters often fire Hadō at point blank.",
    el="spirit", col="#ffb36b", shape="orb", src="game")

# ---------------------------------------------------------------- Hohō
add("shunpo", "Shunpo", "瞬歩", "Flash Step", "hoho", "hoho", None, "movement", 0, 1,
    "Instant dash of up to 15 m; chains up to 3 times.", "The core Hohō technique used by all trained Soul Reapers; Yoruichi was called the 'Flash Goddess' for her mastery.",
    col="#e0f4ff", shape="mist", src="manga", cost=10, cd=1.5)
add("hoho_air_step", "Reishi Footing", "霊子足場", "Standing on Air", "hoho", "hoho", None, "passive", 0, 4,
    "Walk, run and fight in mid-air by solidifying reishi beneath the feet.", "Soul Reapers of sufficient skill stand in the air by gathering reishi under their feet.",
    col="#e0f4ff", shape="mist", src="manga")
add("hoho_senka", "Senka", "閃花", "Flash Blossom", "hoho", "hoho", None, "melee", 220, 32,
    "Shunpo behind the target and strike the Saketsu and Hakusui in one motion, crippling Kidō.", "Used by Byakuya Kuchiki against Ichigo; it severs the Saketsu (chain binding) and Hakusui (soul sleep) from behind. Yoruichi also knows it.",
    el="none", st="stun", col="#ffd1e8", shape="slash", src="manga")
add("hoho_utsusemi", "Utsusemi", "空蝉", "Cicada Shell", "hoho", "hoho", None, "movement", 0, 38,
    "Leave a decoy afterimage that absorbs the next hit while you reappear behind the attacker.", "Yoruichi's technique, also used by Byakuya: an afterimage that leaves behind only the outer layer of clothing.",
    col="#ffffff", shape="mist", src="manga", cd=10)
add("hoho_zanzo", "Afterimage Clones", "残像", "Afterimage", "hoho", "hoho", None, "summon", 0, 55,
    "Shunpo so fast that 3-5 afterimage clones appear and distract enemies.", "Suì-Fēng's speed creates multiple afterimages against Yoruichi; Yoruichi does the same.",
    col="#e0f4ff", shape="mist", src="manga", duration=6)
add("hoho_shunshin", "Shunshin", "瞬神", "Flash God Pursuit", "hoho", "hoho", None, "buff", 0, 70,
    "Master Hohō state: Shunpo costs nothing and leaves a damaging slipstream for 10s.", "'Shunshin' (Flash Goddess) was Yoruichi Shihōin's epithet; game state honouring peak Hohō.",
    col="#e0f4ff", col2="#9fd3ff", shape="aura", src="game", duration=10)

# ---------------------------------------------------------------- Hadō
H = [
    (1, "sho", "Shō", "衝", "Thrust", "projectile", 20, 1, "Invisible push that shoves the target back.", "spirit", "none", "#e6f0ff", "wave", "manga", "The lowest-numbered Hadō: a short-range push used to knock opponents or objects away."),
    (4, "byakurai", "Byakurai", "白雷", "Pale Lightning", "beam", 60, 3, "Thin piercing lightning beam from the fingertip.", "lightning", "none", "#f5f7ff", "beam", "manga", "Byakuya Kuchiki fires it without incantation; also used by Aizen and others. A narrow beam rather than a blast."),
    (11, "tsuzuri_raiden", "Tsuzuri Raiden", "綴雷電", "Bound Lightning", "melee", 70, 6, "Electrifies whatever the caster is touching; shocks a gripping or grappled foe.", "lightning", "stun", "#ffe66b", "bolt", "manga", "Channels lightning through an object or the caster's body for close-quarters shocks."),
    (31, "shakkaho", "Shakkahō", "赤火砲", "Red Fire Cannon", "projectile", 80, 5, "Fireball that explodes on impact.", "fire", "burn", "#ff4a2a", "orb", "manga", "One of the most common Hadō, taught at the Shin'ō Academy and used by many Soul Reapers including Rukia and Momo." + INC),
    (32, "okasen", "Ōkasen", "黄火閃", "Yellow Fire Flash", "beam", 90, 9, "Wide yellow arc of fire energy.", "fire", "burn", "#ffd23a", "crescent", "manga", "A sweeping yellow flash of fire; a low-to-mid tier Hadō."),
    (33, "sokatsui", "Sōkatsui", "蒼火墜", "Blue Fire, Crash Down", "beam", 140, 12, "Torrent of blue flame from the palm.", "fire", "burn", "#3aa8ff", "beam", "manga", "Rukia Kuchiki's signature offensive spell in the early manga; also used by Aizen without incantation." + INC),
    (54, "haien", "Haien", "廃炎", "Abolishing Flames", "projectile", 170, 20, "Purple flame bolt that incinerates on contact, burning through barriers.", "fire", "burn", "#a050ff", "orb", "manga", "Mid-tier destructive flame that erases the target it touches."),
    (57, "daichi_tenyo", "Daichi Tenyō", "大地転踊", "Land Turning Dance", "aoe", 120, 22, "Lifts debris from the ground and hurls it at the target.", "earth", "none", "#a0784a", "spikes", "anime", "Anime-only Hadō from the filler arcs; levitates rubble as projectiles."),
    (58, "tenran", "Tenran", "闐嵐", "Orchid Tempest", "aoe", 150, 24, "Spinning tornado launched from the blade or palm.", "wind", "slow", "#b8f0d2", "wave", "manga", "A whirlwind Hadō that can be channelled through a Zanpakutō."),
    (63, "raikoho", "Raikōhō", "雷吼炮", "Thunder Roar Cannon", "beam", 260, 34, "Massive lightning blast with a heavy shockwave.", "lightning", "stun", "#ffe04a", "beam", "manga", "A powerful lightning cannon; a staple of high-level Kidō users." + INC),
    (73, "soren_sokatsui", "Sōren Sōkatsui", "双蓮蒼火墜", "Twin Lotus Blue Fire, Crash Down", "beam", 340, 42, "Two-handed, much larger Sōkatsui that sears a wide line.", "fire", "burn", "#1f86ff", "beam", "manga", "The stronger, twin-handed form of Sōkatsui; Rukia uses it in combination Kidō." + INC),
    (78, "zangerin", "Zangerin", "斬華輪", "Slashing Flower Wheel", "projectile", 220, 40, "Flower-shaped spinning cutter of spiritual energy.", "spirit", "none", "#ff8fb8", "ring", "anime", "Anime-only Hadō; a disc of cutting energy."),
    (88, "hiryu_gekizoku_shinten_raiho", "Hiryū Gekizoku Shinten Raihō", "飛竜撃賊震天雷炮", "Flying Dragon Striking Bandit Heaven-Shaking Thunder Cannon", "beam", 520, 58, "Colossal lightning beam that tears through terrain.", "lightning", "stun", "#fff06b", "beam", "manga", "A top-tier Hadō associated with Tessai Tsukabishi, former Kidō Corps commander." + INC),
    (90, "kurohitsugi", "Kurohitsugi", "黒棺", "Black Coffin", "bind", 600, 66, "Encloses the target in a black box of gravity that crushes it with countless spears.", "gravity", "bind", "#141018", "dome", "manga", "Sōsuke Aizen's showcase: even an incantation-less Kurohitsugi nearly kills Komamura. Aizen notes the full chant version can warp space-time." + INC),
    (91, "senju_koten_taiho", "Senjū Kōten Taihō", "千手皎天汰炮", "Thousand Hands Pale Heaven Great Cannon", "projectile", 560, 70, "Summons a halo of light spears that rain on the target from all sides.", "light", "none", "#ffe9a8", "arrows", "manga", "A very high-level Hadō of countless light arrows; a Kidō-master technique." + INC),
    (96, "itto_kaso", "Ittō Kasō", "一刀火葬", "Single-Blade Cremation", "beam", 950, 85, "Forbidden-tier: sacrifice part of your body (costs 30% max HP) to fire a giant flaming blade.", "fire", "burn", "#ff3c00", "pillar", "manga", "Genryūsai Shigekuni Yamamoto uses it against Aizen, sacrificing his left arm. It requires an offering of the caster's own flesh."),
    (99, "goryu_tenmetsu", "Goryū Tenmetsu", "五龍転滅", "Five Dragon Destruction", "aoe", 1100, 95, "Five dragons of spiritual energy devour everything in a huge area.", "spirit", "none", "#ff5a2a", "wave", "novel", "The highest-numbered Hadō named in supplementary material; commonly associated with elite Kidō masters such as Kisuke Urahara. (Source attribution uncertain.)"),
]
for n, sid, nm, kj, tr, typ, dmg, lvl, desc, el, st, col, shp, src, lore in H:
    kw = {}
    if n == 96:
        kw = dict(res="hp", cost=300)
    if n == 90:
        kw = dict(radius=3, duration=4)
    add(f"hado_{n:02d}_{sid}", f"Hadō #{n}: {nm}", kj, tr, "hado", "hado", n, typ, dmg, lvl, desc, lore,
        el=el, st=st, col=col, shape=shp, src=src, **kw)

# ---------------------------------------------------------------- Bakudō
B = [
    (1, "sai", "Sai", "塞", "Restrain", "bind", 0, 1, "Locks the target's arms behind their back.", "bind", "#e0e6ff", "chains", "manga", "Rukia uses it on Ichigo at their first meeting."),
    (4, "hainawa", "Hainawa", "這縄", "Crawling Rope", "bind", 10, 4, "Rope of light that ties the target's arms.", "bind", "#ffe680", "chains", "manga", "A basic rope-binding spell taught at the Academy."),
    (8, "seki", "Seki", "斥", "Repel", "barrier", 0, 6, "Palm-sized deflecting disc that repels an incoming strike.", "none", "#bfe0ff", "ring", "manga", "A small repelling orb used to parry a blow; a basic defensive spell of skilled captains."),
    (9, "geki", "Geki", "撃", "Strike", "bind", 0, 8, "Red light that paralyses the target's body.", "stun", "#ff4040", "aura", "manga", "Freezes a target in place with red spirit light; a low-tier paralysis spell."),
    (9, "horin", "Hōrin", "崩輪", "Collapsing Wheel", "bind", 0, 10, "Rope-like coil of energy that wraps and pulls the target.", "bind", "#ffb060", "chains", "anime", "Anime-only Bakudō from filler arcs."),
    (12, "fushibi", "Fushibi", "伏火", "Crouching Fire", "debuff", 40, 12, "Lays a net of spiritual threads that detonate when the target moves.", "burn", "#ff7a30", "chains", "manga", "A trap-type Bakudō of spiritual threads; Kidō specialists layer it with other spells."),
    (21, "sekienton", "Sekienton", "赤煙遁", "Red Smoke Escape", "movement", 0, 14, "Explodes a cloud of red smoke for a quick getaway.", "blind", "#d03030", "mist", "manga", "A smoke-screen escape spell for breaking line of sight."),
    (26, "kyokko", "Kyokkō", "曲光", "Bending Light", "buff", 0, 18, "Bends light around a target to make it invisible; also hides reiatsu.", "none", "#e0ffff", "mist", "manga", "A concealment spell that bends light (and masks presence); useful for scouting and ambushes."),
    (30, "shitotsu_sansen", "Shitotsu Sansen", "嘴突三閃", "Beak-Piercing Three Flashes", "bind", 30, 22, "Three triangular light beaks pin the target's limbs to a surface.", "bind", "#ffef9a", "spikes", "manga", "Rukia pins Aaroniero Arruruerie with it in Las Noches." + INC),
    (37, "tsuriboshi", "Tsuriboshi", "吊星", "Suspending Star", "barrier", 0, 24, "Elastic net anchored in the air that catches falling bodies.", "none", "#aee5ff", "chains", "manga", "A floating net used to catch or cushion falling allies." + INC),
    (39, "enkosen", "Enkōsen", "円閘扇", "Round Lock Fan", "barrier", 0, 26, "Spinning disc shield that blocks frontal attacks.", "none", "#bfe0ff", "ring", "manga", "A defensive shield used in Hueco Mundo and the Soul Society."),
    (58, "kakushitsuijaku", "Kakushitsuijaku", "掴趾追雀", "Grasping Sparrow Tracking", "debuff", 0, 30, "Locates a person by their reiatsu and reveals them on the map.", "none", "#d6ffd6", "ring", "manga", "A tracking spell that maps a target's reiatsu onto a coordinate grid; useful for locating people across a city." + INC),
    (61, "rikujokoro", "Rikujōkōrō", "六杖光牢", "Six-Rod Light Restraint", "bind", 0, 34, "Six beams of light slam into the target's torso and freeze it.", "bind", "#fff4b0", "spikes", "manga", "Six beams of light pinning the torso; one of the most frequently seen binding spells in Bleach." + INC),
    (62, "hyapporankan", "Hyapporankan", "百歩欄干", "Hundred Steps Railing", "projectile", 60, 38, "Hurls a volley of light rods that pin the target to the ground.", "bind", "#fff4b0", "spikes", "manga", "Light rods hurled to nail the target down; a mid-tier binding-attack hybrid."),
    (63, "sajo_sabaku", "Sajō Sabaku", "鎖条鎖縛", "Locking Bondage Stripe", "bind", 0, 42, "Thick chain of energy wraps the target's arms and torso.", "bind", "#f0c060", "chains", "manga", "A strong chain bind; Rukia uses binding Kidō like this in her Las Noches battle." + INC),
    (73, "tozansho", "Tozanshō", "倒山晶", "Inverted Mountain Crystal", "barrier", 0, 46, "Inverted crystal pyramid barrier that shelters allies inside.", "none", "#9fe8ff", "dome", "manga", "A sturdy inverted-pyramid barrier; barrier Kidō is the specialty of Hachigen Ushōda." + INC),
    (75, "gochutekkan", "Gochūtekkan", "五柱鉄貫", "Quintuple Iron Pillars", "bind", 120, 52, "Five massive pillars crash down and pin the target.", "bind", "#7a7a88", "pillar", "manga", "Five iron pillars that pin a foe; high-level Kidō users can cast it." + INC),
    (77, "tenteikura", "Tenteikūra", "天挺空羅", "Heavenly Rickshaw in the Air", "buff", 0, 48, "Broadcast a message to every allied player in range.", "none", "#e0f4ff", "ring", "manga", "Isane Kotetsu uses it to broadcast the truth about Aizen to captains and lieutenants during the Soul Society arc." + INC),
    (79, "kuyo_shibari", "Kuyō Shibari", "九曜縛", "Nine Planets Binding", "bind", 0, 60, "Nine black orbs surround and paralyse the target.", "bind", "#202030", "orb", "manga", "Nine black orbs that encircle and lock down the opponent; a high-level bind."),
    (81, "danku", "Dankū", "断空", "Splitting Void", "barrier", 0, 64, "A barrier wall that stops any Hadō up to #89.", "none", "#e8f8ff", "dome", "manga", "A wall barrier said to stop Hadō up to #89; a favourite defensive spell of Kidō masters such as Tessai."),
    (99, "kin", "Kin", "禁", "Prohibition", "bind", 0, 88, "First song: straps and iron studs bind the target's entire body.", "bind", "#303030", "chains", "manga", "Part one of Bakudō #99; one of the highest-level binding spells, associated with Kidō masters such as Kisuke Urahara." + INC),
    (99, "bankin", "Bankin", "卍禁", "Great Prohibition", "bind", 300, 92, "Second song: cloth wrap, iron spike rain and a final crushing block.", "bind", "#303030", "pillar", "manga", "The second, multi-stage part of Bakudō #99; its stages layer binding cloth, iron studs and a crushing final seal." + INC),
]
for n, sid, nm, kj, tr, typ, dmg, lvl, desc, st, col, shp, src, lore in B:
    add(f"bakudo_{n:02d}_{sid}", f"Bakudō #{n}: {nm}", kj, tr, "bakudo", "bakudo", n, typ, dmg, lvl, desc, lore,
        el="spirit", st=st, col=col, shape=shp, src=src)

# ---------------------------------------------------------------- Advanced / forbidden Kidō
add("kido_eishohaki", "Eishōhaki", "詠唱破棄", "Incantation Abandonment", "kido_arts", "kido_technique", None, "passive", 0, 15,
    "Cast Hadō/Bakudō without chanting: no cast time, 30% less power (reduced by mastery).", "Skilled casters skip the chant at a power cost; Byakuya, Aizen and Urahara regularly cast without incantation.",
    col="#d0d8ff", shape="aura", src="manga")
add("kido_nijueisho", "Nijū Eishō", "二重詠唱", "Double Incantation", "kido_arts", "kido_technique", None, "buff", 0, 40,
    "Queue two spells: the next Bakudō instantly releases a pre-chanted Hadō after it.", "Chanting one spell's incantation while casting another; Rukia (Sajō Sabaku + Sōren Sōkatsui) and Momo use it.",
    col="#ffd0f0", shape="aura", src="manga", duration=10)
add("kido_kojutsu_eisho", "Kōjutsu Eishō", "後述詠唱", "Post-Incantation", "kido_arts", "kido_technique", None, "buff", 0, 55,
    "Cast a spell instantly, then chant afterwards to raise it to full power.", "Chanting after the spell has already been released; shown by Momo Hinamori against Tōshirō.",
    col="#ffd0f0", shape="aura", src="manga", duration=6)
add("kido_hankisosai", "Hankisōsai", "反鬼相殺", "Reverse Demon Offsetting", "kido_arts", "kido_technique", None, "barrier", 0, 62,
    "Counter-kidō: nullify an incoming Kidō by firing its exact opposite.", "A counter-Kidō that cancels an opponent's spell with an opposite one; associated with Kisuke Urahara's Kidō mastery.",
    col="#ffffff", col2="#000000", shape="ring", src="manga", duration=1)
add("kido_hakufuku", "Hakufuku", "白伏", "White Crawl", "kido_arts", "kido_technique", None, "debuff", 0, 36,
    "Clouds the target's consciousness, putting it to sleep for 6s.", "A Kidō that knocks a target unconscious by suppressing their awareness; used on characters who must be quietly incapacitated.",
    st="stun", col="#f0f0f0", shape="mist", src="manga", duration=6)
add("kido_kyomon", "Kyōmon", "鏡門", "Mirror Gate", "kido_arts", "barrier", None, "barrier", 0, 44,
    "Reflective box barrier: impenetrable from outside, though it can be broken from within.", "A barrier technique of the Kidō Corps; the Seireitei walls and Kidō barriers use similar principles.",
    col="#d8f0ff", shape="dome", src="manga", radius=6)
add("kido_kukanteni", "Kūkanten'i", "空間転移", "Spatial Displacement", "kido_arts", "forbidden", None, "movement", 0, 90,
    "Forbidden: teleport yourself and nearby allies a long distance.", "One of two forbidden Kidō Tessai used to save the hollowfied Visored a century before the story; banned by Central 46.",
    col="#c0a0ff", shape="ring", src="manga", range=200, cd=180)
add("kido_jikanteishi", "Jikanteishi", "時間停止", "Time Stop", "kido_arts", "forbidden", None, "debuff", 0, 97,
    "Forbidden: halts time in a small area for 3 seconds.", "The other forbidden art Tessai used to rescue the Visored, leading to his exile from Soul Society.",
    st="stun", col="#a0c0ff", shape="dome", src="manga", radius=12, duration=3, cd=180)

# ---------------------------------------------------------------- Kaidō
add("kaido_heal", "Kaidō", "回道", "Way of Return", "kaido", "kaido", None, "heal", 0, 2,
    "Channel healing reiatsu into an ally: heal 25 HP/s.", "Healing Kidō taught to all, mastered by the 4th Division; Hanatarō, Isane and Unohana are notable users.",
    col="#8affb0", shape="aura", src="manga", duration=5)
add("kaido_transfuse", "Reiatsu Transfusion", "霊力譲渡", "Spirit Power Transfer", "kaido", "kaido", None, "heal", 0, 16,
    "Transfers your reiatsu to an ally, restoring their resource.", "Healers and allies share reiryoku in canon; e.g. reiatsu donated to restore Rukia's power.",
    col="#8affdc", shape="aura", src="manga", duration=3)
add("kaido_antidote", "Detoxify", "解毒", "Antidote", "kaido", "kaido", None, "heal", 0, 20,
    "Purges poison, burn and slow from an ally.", "4th Division staff neutralise poisons; inspired by countering Mayuri's poisons and Askin's toxins.",
    col="#b0ffb0", shape="aura", src="game", duration=1)
add("kaido_field", "Triage Field", "救護陣", "Relief Formation", "kaido", "kaido", None, "heal", 0, 30,
    "Healing circle: allies inside regenerate 12 HP/s.", "The 4th Division's battlefield relief role, as at the Fake Karakura Town; game rendition.",
    col="#8affb0", shape="dome", src="game", radius=7, duration=10)
add("kaido_regenerate", "Organ Reconstruction", "臓器再生", "Organ Regeneration", "kaido", "kaido", None, "heal", 0, 60,
    "Large instant heal that also restores a lost limb debuff.", "Unohana and Isane perform surgery-grade Kaidō, restoring severe wounds such as Ichigo's and Sajin's injuries.",
    col="#4affa0", shape="aura", src="manga", duration=1, cd=60)
add("kaido_reversal", "Last Rescue", "起死回生", "Revival", "kaido", "kaido", None, "heal", 0, 80,
    "Revive a downed ally at 40% HP.", "Game ability modelled on Unohana and Orihime-level rescues; canon healers bring warriors back from the brink.",
    col="#ffffff", col2="#8affb0", shape="pillar", src="game", duration=1, cd=180)

# ---------------------------------------------------------------- Shikai
add("shikai_release", "Shikai Release", "始解", "Initial Release", "shikai", "release", None, "transform", 0, 10,
    "Call your Zanpakutō's name and command; transforms the blade and unlocks your Shikai skill set.", "Shikai requires learning the spirit's name through dialogue. Each Zanpakutō has its own command (Byakuya: 'Scatter', Renji: 'Howl', Tōshirō: 'Sit upon the frosted heavens').",
    col="#ffffff", shape="aura", src="manga", duration=180)
S = [
    ("getsuga_tensho", "Getsuga Tenshō", "月牙天衝", "Moon Fang Heaven-Piercer", "projectile", 160, 12, "Fires a crescent of compressed reiatsu from the blade.", "light", "none", "#a8d8ff", "crescent", "Ichigo Kurosaki's Zangetsu technique, taught by Zangetsu (and first shown by Kisuke Urahara's training). Zangetsu's Shikai is constant-release."),
    ("tsukishiro", "Some no Mai: Tsukishiro", "初の舞・月白", "First Dance: White Moon", "aoe", 170, 14, "Freezes a circle on the ground and everything in it, then shatters.", "ice", "freeze", "#e8f8ff", "pillar", "Rukia Kuchiki's Sode no Shirayuki, an ice-type Zanpakutō called the most beautiful in Soul Society."),
    ("hakuren", "Tsugi no Mai: Hakuren", "次の舞・白漣", "Next Dance: White Ripple", "beam", 230, 18, "Avalanche wave of ice that freezes a cone.", "ice", "freeze", "#e8f8ff", "wave", "Sode no Shirayuki's second dance, used against Aaroniero and Di Roy."),
    ("shirafune", "San no Mai: Shirafune", "参の舞・白刀", "Third Dance: White Sword", "melee", 140, 22, "Extends the blade with ice to repair or lengthen it.", "ice", "freeze", "#e8f8ff", "slash", "Rukia's third dance, extending a broken blade with ice."),
    ("ryusenka", "Ryūsenka", "竜霰架", "Ice Dragon Hail Frame", "melee", 180, 20, "Stab that freezes the target in a cross-shaped ice crystal.", "ice", "freeze", "#7fd0ff", "spikes", "Tōshirō Hitsugaya's Hyōrinmaru technique; Hyōrinmaru is the strongest ice-type Zanpakutō."),
    ("hyoryu", "Hyōryū", "氷竜", "Ice Dragon", "projectile", 200, 16, "Launches an ice dragon that freezes what it bites.", "ice", "freeze", "#7fd0ff", "bolt", "Hyōrinmaru's Shikai swings out a dragon of ice and water (its release: 'Sit upon the frosted heavens')."),
    ("senbonzakura_scatter", "Senbonzakura Scatter", "千本桜", "Thousand Cherry Blossoms", "aoe", 150, 18, "Blade disperses into countless tiny blades that swirl through enemies.", "none", "none", "#ffb8d8", "mist", "Byakuya Kuchiki's Senbonzakura breaks into a thousand petal-like blades on the command 'Scatter'."),
    ("zabimaru_whip", "Zabimaru Snake-Fang", "蛇尾丸", "Snake Tail", "melee", 130, 14, "Segmented whip-blade lashes out up to 15 m.", "none", "none", "#ff5050", "slash", "Renji Abarai's Zabimaru extends into a segmented whip on 'Howl'.",),
    ("haineko", "Haineko Ash Cloud", "灰猫", "Ash Cat", "aoe", 110, 16, "Blade turns to ash that slices anything it surrounds.", "wind", "none", "#c8c0b0", "mist", "Rangiku Matsumoto's Haineko becomes a cloud of cutting ash on 'Growl'."),
    ("tobiume", "Tobiume Burst", "飛梅", "Flying Plum Tree", "projectile", 120, 12, "Fires explosive fireballs from the blade's prongs.", "fire", "burn", "#ff7a4a", "orb", "Momo Hinamori's Kidō-type Zanpakutō released with 'Snap'."),
    ("wabisuke", "Wabisuke Weight", "侘助", "The Apologetic One", "debuff", 60, 24, "Each hit doubles the target's weight; stacks slow until they are pinned.", "gravity", "slow", "#a0a0a0", "slash", "Izuru Kira's hook-shaped Zanpakutō, released with 'Raise your head'."),
    ("buto_renjin", "Butō Renjin", "舞踏連刃", "Dancing Linked Blades", "projectile", 160, 20, "Rapid barrage of extending blade thrusts.", "none", "none", "#d0e0ff", "bolt", "Gin Ichimaru's Shinsō extends at great speed on 'Shoot to kill'; Butō Renjin is its rapid-fire form."),
    ("nigeki_kessatsu", "Nigeki Kessatsu", "弐撃決殺", "Death in Two Steps", "debuff", 90, 26, "Hits leave a butterfly mark; a second hit on the mark instantly kills (heavy damage to bosses).", "poison", "poison", "#ffd23a", "slash", "Suì-Fēng's Suzumebachi, released with 'Sting all enemies to death'."),
    ("ashisogi_paralysis", "Ashisogi Jizō Paralysis", "疋殺地蔵", "Leg-Cutting Jizō", "debuff", 70, 28, "Slash cuts the signal from brain to limbs, paralysing them.", "poison", "stun", "#c080ff", "slash", "Mayuri Kurotsuchi's Shikai, released with 'Rip'."),
    ("kazeshini", "Kazeshini Reap", "風死", "Wind Death", "projectile", 150, 22, "Hurl two chained sickles that spin around the target.", "wind", "none", "#606070", "crescent", "Shūhei Hisagi's Kazeshini, released with 'Reap'; a weapon whose shape he fears."),
    ("hozukimaru", "Hōzukimaru Extend", "鬼灯丸", "Demon Lantern", "melee", 120, 14, "Spear thrust that extends, then splits into a three-section staff combo.", "none", "none", "#ffa040", "slash", "Ikkaku Madarame's spear, released with 'Extend'; splits into a sansetsukon."),
    ("jokaku_enjo", "Jōkaku Enjō", "城郭炎上", "Flaming Castle Wall", "barrier", 0, 45, "Surrounds an area in towering walls of flame.", "fire", "burn", "#ff4a00", "dome", "Genryūsai Yamamoto's Ryūjin Jakka, the oldest and strongest fire-type Zanpakutō, traps Aizen's party in fire walls."),
    ("takaoni", "Takaoni", "高鬼", "High Demon", "debuff", 180, 46, "Game rule: whoever stands higher wins. Strikes from above deal triple damage.", "dark", "none", "#ff80c0", "slash", "Shunsui Kyōraku's Katen Kyōkotsu turns children's games into binding rules ('Iro Oni', 'Kageoni', 'Takaoni', 'Daruma-san ga Koronda')."),
    ("kageoni", "Kageoni", "影鬼", "Shadow Demon", "movement", 160, 48, "Step into a shadow and emerge from another to strike.", "dark", "none", "#301030", "mist", "Another of Katen Kyōkotsu's games, used against Stark."),
    ("sogyo_reflect", "Sōgyo no Kotowari Return", "双魚理", "Twin Fish Principle", "barrier", 0, 40, "Absorb an incoming attack with one blade and return it from the other.", "lightning", "none", "#80e0ff", "chains", "Jūshirō Ukitake's twin blades linked by a rope that absorbs and returns energy."),
    ("kanzen_saimin", "Kanzen Saimin", "完全催眠", "Complete Hypnosis", "debuff", 0, 65, "Illusion: enemies who saw your release lose track of your true position for 8s.", "dark", "blind", "#80ffd8", "mist", "Sōsuke Aizen's Kyōka Suigetsu controls all five senses of anyone who has seen its release (command 'Shatter')."),
    ("benihiko", "Benihiko", "紅飛蝗", "Crimson Locusts", "projectile", 180, 36, "Launches a swarm of blades that rain down on the target.", "none", "none", "#ff5050", "arrows", "Kaname Tōsen's Suzumushi Nishiki; Suzumushi is released with 'Cry'."),
    ("sakanade", "Sakanade Inversion", "逆撫", "Stroke the Wrong Way", "debuff", 0, 42, "Releases a scent that inverts the target's directions and senses.", "dark", "slow", "#ffe0a0", "mist", "Shinji Hirako's Sakanade, released with 'Collapse'; inverts up/down, left/right and even attack direction."),
    ("minazuki_heal", "Minazuki Manta", "肉雫唼", "Flesh Drop Sip", "heal", 0, 30, "Summons a flying manta that swallows allies and heals them.", "spirit", "none", "#a0ffc0", "aura", "Retsu Unohana's Zanpakutō: a giant manta that heals by swallowing patients."),
    ("tenken_arm", "Tenken Giant Arm", "天譴", "Heavenly Punishment", "melee", 260, 36, "A giant spectral arm mirrors your swing.", "none", "none", "#c0a070", "slash", "Sajin Komamura's Tenken, released with 'Roar', summons gigantic armoured body parts."),
]
for sid, nm, kj, tr, typ, dmg, lvl, desc, el, st, col, shp, lore in S:
    add(f"shikai_{sid}", nm, kj, tr, "shikai", "shikai_technique", None, typ, dmg, lvl, desc, lore,
        el=el, st=st, col=col, shape=shp, src="manga")

# ---------------------------------------------------------------- Bankai
add("bankai_release", "Bankai Release", "卍解", "Final Release", "bankai", "release", None, "transform", 0, 50,
    "Final Release: 5-10x power multiplier and access to Bankai techniques for 60s.", "Bankai requires materialising and subjugating the spirit. Only captains and a few others achieve it; Ichigo forced it in three days with Urahara's Tenshintai.",
    col="#ffffff", col2="#000000", shape="pillar", src="manga", duration=60, cd=180)
K = [
    ("tensa_getsuga", "Tensa Zangetsu: Black Getsuga", "天鎖斬月", "Heaven Chain Slaying Moon", "projectile", 420, 50, "Compressed Bankai speed and a black-and-red Getsuga Tenshō.", "dark", "none", "#101010", "#ff2020", "crescent", "Ichigo's Tensa Zangetsu compresses Bankai into a slim black blade, giving extreme speed."),
    ("mugetsu", "Mugetsu", "無月", "Moonless", "beam", 1200, 98, "Become Getsuga itself: a wave of darkness that erases everything ahead. Afterwards you lose most power for a while.", "dark", "none", "#000000", "#202020", "wave", "Ichigo's Final Getsuga Tenshō used against Aizen, at the cost of all his Soul Reaper powers."),
    ("hakka_no_togame", "Hakka no Togame", "白霞罸", "White Haze Punishment", "aoe", 700, 70, "Absolute-zero mist freezes everything around you; you must thaw before moving.", "ice", "freeze", "#ffffff", "#c0f0ff", "mist", "Rukia's Bankai, revealed against As Nödt; it lowers her body to absolute zero."),
    ("guncho_tsurara", "Guncho Tsurara", "群鳥氷柱", "Flock of Icicle Birds", "projectile", 360, 55, "Volley of ice spears from the wings.", "ice", "freeze", "#7fd0ff", "#ffffff", "arrows", "Daiguren Hyōrinmaru technique: a barrage of icicles."),
    ("sennen_hyoro", "Sennen Hyōrō", "千年氷牢", "Thousand-Year Ice Prison", "bind", 520, 62, "Pillars of ice rise around the target and crush it.", "ice", "freeze", "#7fd0ff", "#ffffff", "pillar", "Tōshirō's Bankai technique used against Aizen and Harribel."),
    ("hyoten_hyakkaso", "Hyōten Hyakkasō", "氷天百華葬", "Hundred Flowers Ice Funeral", "aoe", 650, 72, "Snowflake flowers fall; each one that touches the target blooms into ice.", "ice", "freeze", "#e0f8ff", "#ffffff", "mist", "Tōshirō's most powerful Bankai attack, used on Aizen, drawn from a hole in the clouds."),
    ("senkei", "Senbonzakura Kageyoshi: Senkei", "殲景・千本桜景厳", "Annihilation Scenery", "summon", 600, 70, "Encloses you and a target in rows of 1,000 blades; your sword power multiplies.", "none", "none", "#ff9fc8", "#ffffff", "pillar", "Byakuya's Bankai form he vows to use only to personally kill an enemy; used on Ichigo."),
    ("gokei", "Gōkei", "吭景", "Throat Scenery", "aoe", 480, 60, "Wrap the target in a sphere of blades that collapse inward.", "none", "none", "#ff9fc8", "#ffffff", "dome", "A Senbonzakura Kageyoshi technique used against Ichigo and the Espada."),
    ("hikotsu_taiho", "Hikotsu Taihō", "狒骨大砲", "Baboon Bone Cannon", "beam", 450, 55, "Fires a huge reiatsu blast from the serpent skull's mouth.", "spirit", "none", "#ff3030", "#ffffff", "beam", "Renji's Hihiō Zabimaru Bankai technique; Bankai later becomes Sōō Zabimaru."),
    ("higa_zekko", "Sōō Zabimaru: Higa Zekkō", "狒牙絶咬", "Baboon Fang Bite", "bind", 400, 66, "Detached fangs surround the target and bite from every angle.", "none", "bind", "#ff3030", "#ffffff", "spikes", "Renji's true Bankai shown in the Thousand-Year Blood War."),
    ("zanka_no_tachi", "Zanka no Tachi: Zanjitsu Gokui", "残火の太刀・西 残日獄衣", "Flame of the Blade: West, Remnant Sun Prison Robe", "buff", 0, 92, "Cloak of 15 million °C: nothing can touch you; aura burns attackers.", "fire", "burn", "#ffb000", "#ff3000", "aura", "Yamamoto's Bankai condenses Ryūjin Jakka's flames into the blade; Zanjitsu Gokui made him untouchable."),
    ("kyokujitsujin", "Zanka no Tachi: Kyokujitsujin", "残火の太刀・東 旭日刃", "East: Rising Sun Blade", "melee", 950, 90, "Flame concentrated on the edge erases what it touches.", "fire", "burn", "#ffb000", "#ff3000", "slash", "Eastern Zanka no Tachi technique used on the false Yhwach."),
    ("kokujo_tengen", "Kokujō Tengen Myō'ō", "黒縄天譴明王", "Black Rope Heavenly Punishment Wisdom King", "summon", 520, 60, "Summons a colossal armoured giant that copies your movements; damage to it reaches you.", "none", "none", "#202020", "#c0a070", "pillar", "Sajin Komamura's Bankai; injuries to the giant are shared by Komamura."),
    ("jakuho_raikoben", "Jakuhō Raikōben", "雀蜂雷公鞭", "Hornet Thunder Whip", "beam", 800, 78, "Shoulder-mounted missile that detonates massively; heavy self knock-back.", "spirit", "none", "#ffd23a", "#ff8000", "pillar", "Suì-Fēng's Bankai, which she dislikes as unsuited to assassination."),
    ("konjiki_ashisogi", "Konjiki Ashisogi Jizō", "金色疋殺地蔵", "Golden Leg-Cutting Jizō", "summon", 300, 64, "Giant baby-faced caterpillar exhales a lethal poison mist.", "poison", "poison", "#ffd000", "#a040ff", "mist", "Mayuri's Bankai; its poison adapts after each use."),
    ("kamishini_no_yari", "Kamishini no Yari", "神殺鎗", "God-Killing Spear", "projectile", 700, 80, "Blade extends 13 km at extreme speed; can leave a cell-dissolving poison inside.", "poison", "poison", "#e0e0ff", "#ffffff", "beam", "Gin Ichimaru's Bankai, used on Aizen; he had hidden a fragment inside Aizen's body."),
    ("karamatsu_shinju", "Katen Kyōkotsu: Karamatsu Shinjū", "花天狂骨枯松心中", "Withered Pine Lovers' Suicide", "debuff", 700, 88, "A dark play unfolds in four acts; both you and the target share wounds and despair.", "dark", "none", "#301030", "#ff80c0", "mist", "Shunsui's Bankai, used against Lille Barro; a tragic play its wielder cannot easily control."),
    ("enma_korogi", "Suzumushi Tsuishiki: Enma Kōrogi", "清虫終式・閻魔蟋蟀", "Final Form: King of Hell Cricket", "debuff", 0, 68, "Dome that strips sight, hearing, smell and spiritual sense from all but you.", "dark", "blind", "#101020", "#5050a0", "dome", "Kaname Tōsen's Bankai."),
    ("ryumon_hozukimaru", "Ryūmon Hōzukimaru", "龍紋鬼灯丸", "Dragon Crest Demon Lantern", "buff", 0, 56, "Power grows as the dragon crest fills red; at full charge, a massive blow.", "none", "none", "#ff6020", "#ffd000", "aura", "Ikkaku Madarame's hidden Bankai."),
    ("kinshara_butodan", "Kinshara Butōdan", "金沙羅舞踏団", "Golden Sāla Dance Troupe", "debuff", 400, 70, "A stage performance whose sound is heard as illusory damage by the listener.", "sound", "stun", "#ffd700", "#ffffff", "ring", "Rōjūrō Ōtoribashi's Bankai; damage occurs through what the target hears."),
    ("tekken_tachikaze", "Tekken Tachikaze", "鐵拳断風", "Iron Fist Wind Cutter", "melee", 450, 62, "Knuckle-duster blades charge every punch with explosive cutting wind.", "wind", "none", "#c0c0c0", "#ffffff", "wave", "Kensei Muguruma's Bankai."),
    ("shirafude_ichimonji", "Shirafude Ichimonji", "しら筆一文字", "White Brush Straight Line", "debuff", 500, 96, "Paints over the name of a power, erasing it; later renames it to anything you wish.", "dark", "none", "#000000", "#ffffff", "slash", "Ichibē Hyōsube's Bankai (Shikai: Ichimonji), which removes and rewrites names."),
]
for sid, nm, kj, tr, typ, dmg, lvl, desc, el, st, col, col2, shp, lore in K:
    add(f"bankai_{sid}", nm, kj, tr, "bankai", "bankai_technique", None, typ, dmg, lvl, desc, lore,
        el=el, st=st, col=col, col2=col2, shape=shp, src="manga")

# ---------------------------------------------------------------- Visored
add("vis_mask", "Hollow Mask", "虚の仮面", "Hollow Mask", "visored", "hollowfication", None, "transform", 0, 35,
    "Don your Hollow mask: +50% damage and speed; a meter limits how long it holds.", "The Visored hollowfy by pulling their mask on. Ichigo's initial limit was about 11 seconds; Hiyori's was the shortest among them.",
    el="dark", col="#ffffff", col2="#000000", shape="aura", src="manga", duration=30)
add("vis_cero", "Visored Cero", "虚閃", "Hollow Flash", "visored", "hollowfication", None, "beam", 300, 40,
    "While masked, fire a Cero from the mouth of the mask or the blade.", "Masked Visored such as Shinji, Love and Hiyori fire Ceros; Ichigo's Hollow fires a black-red Cero.",
    el="dark", col="#ff2020", col2="#000000", shape="beam", src="manga")
add("vis_getsuga", "Hollowfied Getsuga Tenshō", "月牙天衝", "Black Moon Fang", "visored", "hollowfication", None, "projectile", 480, 52,
    "A masked, darkened Getsuga crescent with heavier damage.", "Ichigo's masked Getsuga overwhelms Grimmjow and Ulquiorra's first form.",
    el="dark", col="#000000", col2="#ff2020", shape="crescent", src="manga")
add("vis_regen", "Hollow Regeneration", "超速再生", "Instant Regeneration", "visored", "hollowfication", None, "heal", 0, 45,
    "Masked only: regenerate HP quickly.", "Inner Hollows grant regeneration; Ichigo's Hollow regenerates instantly in Vasto Lorde form.",
    el="dark", col="#ffffff", shape="aura", src="manga", duration=5)
add("vis_inner_hollow", "Inner Hollow Dominance", "内なる虚", "Inner Hollow", "visored", "hollowfication", None, "passive", 0, 60,
    "Mask meter drains 40% slower; at 0 HP you may berserk for 5s instead of dying.", "Subduing the inner Hollow is the Visored's core ritual; the Visored use their training warehouse to fight inner Hollows.",
    el="dark", col="#ffffff", shape="aura", src="manga")
add("vis_full_hollow", "Full Hollowfication", "完全虚化", "Complete Hollowfication", "visored", "hollowfication", None, "transform", 0, 85,
    "Berserk Vasto Lorde-like form: horns, Cero, massive power; you lose some control.", "Ichigo's Hollow transformation against Ulquiorra, after Ulquiorra 'killed' him.",
    el="dark", col="#ffffff", col2="#000000", shape="aura", src="manga", duration=30)

ABILITIES = A
