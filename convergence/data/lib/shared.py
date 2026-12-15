"""Shared abilities: spiritual-power basics and hybrid Fullbring / human-power unlocks.

Shared trees are appended to every race's skillTrees so any build can learn them.
"""
from .helpers import maker

M = maker("shared")

TREES = [
    ("spirit", "Spiritual Power", "霊力", "Reiryoku and reiatsu basics shared by every spiritual being."),
    ("fullbring", "Fullbring", "完現術", "Hybrid unlock: human powers that draw out the soul of objects, plus other human spiritual powers (Chad, Orihime)."),
]

A = []


def add(*a, **k):
    A.append(M(*a, **k))


# ---------------------------------------------------------------- Spirit basics
add("reiatsu_release", "Reiatsu Release", "霊圧解放", "Spirit Pressure Release", "spirit", "reiatsu", None, "aoe", 40, 1,
    "Flare your spiritual pressure: knocks back and briefly slows weaker enemies.", "Strong beings can crush the weak with reiatsu alone; Kenpachi and Aizen overwhelm opponents by pressure.",
    el="spirit", st="slow", col="#ffffff", shape="ring", radius=8)
add("reiatsu_crush", "Spiritual Pressure Crush", "霊圧", "Crushing Pressure", "spirit", "reiatsu", None, "debuff", 0, 45,
    "Enemies much weaker than you are pinned to the ground for 3s.", "Aizen's reiatsu forces captains to their knees; weaker souls cannot even breathe near Kenpachi.",
    el="gravity", st="stun", col="#ffffff", shape="dome", radius=12, duration=3)
add("reiatsu_conceal", "Reiatsu Concealment", "霊圧遮断", "Spirit Pressure Concealment", "spirit", "reiatsu", None, "buff", 0, 12,
    "Hide your presence from sensing for 20s.", "Fighters mask reiatsu to ambush; Urahara's cloak and Aizen's Arrancar hide spiritual pressure.",
    el="none", col="#606060", shape="mist", duration=20)
add("spirit_sense", "Spirit Sense", "霊覚", "Spiritual Awareness", "spirit", "sensing", None, "debuff", 0, 3,
    "Sense nearby spiritual beings and their approximate power.", "Sensing reiatsu is a basic skill; Orihime, Ichigo and others sense Hollows and Soul Reapers at a distance.",
    col="#c0ffff", shape="ring", radius=40, duration=6)
add("reishi_sight", "Reiraku", "霊絡", "Spirit Ribbons", "spirit", "sensing", None, "debuff", 0, 22,
    "Visualise the reiraku ribbons of nearby souls: mark one target to track it anywhere.", "Rukia teaches Ichigo to see reiraku; a Soul Reaper's ribbon is red.",
    col="#ff4040", shape="chains", duration=30)
add("second_wind", "Fighting Spirit", "闘志", "Will to Fight", "spirit", "reiatsu", None, "passive", 0, 30,
    "Once per fight, survive a lethal hit with 1 HP and gain a reiatsu surge.", "Bleach heroes repeatedly rise again through resolve; game passive.",
    col="#ffd000", shape="aura", src="game")

# ---------------------------------------------------------------- Fullbring & human powers
add("fb_awaken", "Fullbring Awakening", "完現術", "Complete Manifestation", "fullbring", "fullbring", None, "passive", 0, 20,
    "Draw out the soul of a beloved object to manipulate it; one object chosen in the creator.", "Fullbringers are humans whose mothers were attacked by Hollows before their birth; Xcution teaches Ichigo to draw out the soul in objects.",
    col="#40ff80", shape="aura")
add("fb_bringer_light", "Bringer Light", "完現術・歩法", "Bringer Light", "fullbring", "fullbring", None, "movement", 0, 22,
    "Draw out the soul of the ground to bounce off it at high speed.", "The Fullbring equivalent of Shunpo; Ichigo learns it from Kūgo Ginjō.",
    col="#40ff80", shape="mist", cd=1.5)
add("fb_ichigo", "Fullbring Armour", "完現術・死神代行証", "Substitute Badge Armour", "fullbring", "fullbring", None, "transform", 0, 40,
    "Armour of reiatsu around the body with a sword of light; +speed and Getsuga-style blasts.", "Ichigo's Fullbring formed from his Substitute Soul Reaper Badge, evolving into a Bankai-like form.",
    el="light", col="#40ff80", col2="#101010", shape="aura", duration=60)
add("fb_cross_of_scaffold", "Cross of Scaffold", "クロス・オブ・スキャッフォルド", "Cross of Scaffold", "fullbring", "fullbring", None, "melee", 220, 46,
    "A broadsword of liquid reiatsu that can absorb and steal others' Fullbring.", "Kūgo Ginjō's Fullbring from his cross necklace; it also took Ichigo's Fullbring power.",
    el="spirit", col="#40ff80", shape="slash")
add("fb_book_of_the_end", "Book of the End", "ブック・オブ・ジ・エンド", "Book of the End", "fullbring", "fullbring", None, "debuff", 120, 52,
    "Cut a target to insert yourself into their past; allies forget your hostility for 10s.", "Shūkurō Tsukishima's Fullbring bookmark-blade rewrites the past of those it cuts.",
    el="dark", col="#806040", shape="slash", duration=10)
add("fb_dollhouse", "Dollhouse", "ドールハウス", "Dollhouse", "fullbring", "fullbring", None, "bind", 0, 32,
    "Shrink the target into a dollhouse (trap) for 5s.", "Riruka Dokugamine's Fullbring traps anything she likes in miniature items.",
    el="space", st="bind", col="#ff80c0", shape="dome", duration=5)
add("fb_invaders_must_die", "Invaders Must Die", "インヴェイダーズ・マスト・ダイ", "Invaders Must Die", "fullbring", "fullbring", None, "barrier", 0, 38,
    "Pull a target into a game-world space you control.", "Yukio Hans Vorarlberna's Fullbring traps people inside his game console's virtual space.",
    el="space", col="#80c0ff", shape="dome", duration=8)
add("fb_dirty_boots", "Dirty Boots", "ダーティ・ブーツ", "Dirty Boots", "fullbring", "fullbring", None, "buff", 0, 30,
    "The dirtier you are, the harder your kicks hit.", "Jackie Tristan's boot Fullbring grows stronger as her boots get dirtier.",
    el="earth", col="#806040", shape="aura", duration=20)
add("fb_time_tells_no_lies", "Time Tells No Lies", "タイム・テルズ・ノー・ライズ", "Time Tells No Lies", "fullbring", "fullbring", None, "buff", 0, 42,
    "Make a timed vow: gain power if the condition is met within the time limit.", "Giriko Kutsuzawa's pocket-watch Fullbring enforces contracts with time limits.",
    el="none", col="#c0a060", shape="ring", duration=15)
add("chad_brazo_derecha", "Brazo Derecha de Gigante", "巨人の右腕", "Right Arm of the Giant", "fullbring", "chad", None, "melee", 260, 24,
    "Armoured right arm; a reiatsu punch that pierces defences.", "Yasutora 'Chad' Sado's power, later revealed as a Fullbring; a defensive right arm.",
    el="spirit", col="#202020", col2="#ff4040", shape="wave")
add("chad_el_directo", "El Directo", "エル・ディレクト", "The Direct", "fullbring", "chad", None, "projectile", 220, 26,
    "Fire a blast of reiatsu from the fist.", "Chad's long-range punch technique.",
    el="spirit", col="#ffffff", shape="orb")
add("chad_brazo_izquierda", "Brazo Izquierda del Diablo", "悪魔の左腕", "Left Arm of the Devil", "fullbring", "chad", None, "melee", 420, 44,
    "Devilish left arm: La Muerte, a skull-shaped impact that explodes.", "Chad's offensive left arm awakened in Hueco Mundo; La Muerte is its signature blow.",
    el="dark", col="#ffffff", col2="#ff4040", shape="wave")
add("orihime_soten_kisshun", "Sōten Kisshun", "双天帰盾", "Twin Heavens Returning Shield", "fullbring", "shun_shun_rikka", None, "heal", 0, 28,
    "Reject damage: rewind an ally's injuries to before they happened.", "Orihime Inoue's Shun Shun Rikka power that 'rejects' events, even restoring Ichigo from near death.",
    el="light", col="#ffd060", shape="dome", radius=3, duration=6)
add("orihime_santen_kesshun", "Santen Kesshun", "三天結盾", "Three Heavens Linked Shield", "fullbring", "shun_shun_rikka", None, "barrier", 0, 20,
    "Triangle shield rejecting incoming attacks.", "Orihime's barrier formed by three Shun Shun Rikka spirits.",
    el="light", col="#ffd060", shape="dome", radius=2, duration=6)
add("orihime_koten_zanshun", "Koten Zanshun", "孤天斬盾", "Lone Heaven Slicing Shield", "fullbring", "shun_shun_rikka", None, "projectile", 150, 18,
    "Tsubaki flies out and cuts the target by rejecting its integrity.", "Orihime's only offensive technique, using the fairy Tsubaki.",
    el="light", col="#ffd060", shape="bolt")

ABILITIES = A
