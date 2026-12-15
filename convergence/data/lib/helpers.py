"""Shared constructor for ability records (schema v1)."""

DEFAULTS = {
    "projectile": dict(speed=45, range=40, radius=1.5, duration=None),
    "beam": dict(speed=None, range=60, radius=2, duration=1.5),
    "melee": dict(speed=None, range=3, radius=None, duration=None),
    "aoe": dict(speed=None, range=20, radius=10, duration=None),
    "buff": dict(speed=None, range=None, radius=None, duration=20),
    "debuff": dict(speed=None, range=20, radius=None, duration=10),
    "bind": dict(speed=None, range=20, radius=2, duration=5),
    "movement": dict(speed=None, range=15, radius=None, duration=None),
    "heal": dict(speed=None, range=5, radius=None, duration=6),
    "summon": dict(speed=None, range=10, radius=None, duration=30),
    "barrier": dict(speed=None, range=5, radius=4, duration=8),
    "transform": dict(speed=None, range=None, radius=None, duration=120),
    "passive": dict(speed=None, range=None, radius=None, duration=None),
}

RESOURCE = {"soul_reaper": "reiatsu", "quincy": "reishi", "hollow": "hunger", "shared": "reiatsu"}


def make(race, id, name, kanji, tr, tree, cat, num, typ, dmg, lvl, desc, lore,
         el="spirit", st="none", col="#ffffff", col2=None, shape="orb", src="manga",
         cost=None, cd=None, inc=None, res=None, hits=1, cast=None, **g):
    d = dict(DEFAULTS[typ])
    d.update(g)
    if cost is None:
        cost = 0 if typ == "passive" else max(5, min(400, int(dmg * 0.25) + lvl // 2 + 5))
    if cd is None:
        cd = 0 if typ == "passive" else round(max(1.0, min(180.0, 1 + dmg / 25 + lvl / 10)), 1)
    if cast is None:
        cast = 0 if typ in ("passive", "movement", "melee") else round(min(4.0, 0.2 + lvl / 60), 2)
    resource = res or ("none" if typ == "passive" else RESOURCE[race])
    return {
        "id": id, "name": name, "kanji": kanji, "translation": tr,
        "race": race, "tree": tree, "category": cat, "number": num,
        "description": desc, "lore": lore, "incantation": inc,
        "unlockLevel": lvl,
        "cost": {"resource": resource, "amount": cost if resource != "none" else 0},
        "cooldown": cd,
        "gameplay": {
            "type": typ, "damage": dmg,
            "speed": d["speed"], "range": d["range"], "radius": d["radius"],
            "duration": d["duration"], "hits": hits,
            "element": el, "status": st, "castTime": cast,
        },
        "vfx": {"color": col, "color2": col2 or col, "shape": shape},
        "source": src,
    }


def maker(race):
    def f(*a, **k):
        return make(race, *a, **k)
    return f
