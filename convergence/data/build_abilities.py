#!/usr/bin/env python3
"""Assemble and validate data/abilities.json from the per-race modules in data/lib."""
import json
import os
import re
import sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from lib import soul_reaper, quincy, hollow, shared, world  # noqa: E402

RACES = {"soul_reaper": soul_reaper, "quincy": quincy, "hollow": hollow}
TYPES = {"projectile", "beam", "melee", "aoe", "buff", "debuff", "bind", "movement", "heal",
         "summon", "barrier", "transform", "passive"}
ELEMENTS = {"fire", "ice", "lightning", "wind", "earth", "light", "dark", "spirit", "poison",
            "sound", "gravity", "space", "none"}
STATUS = {"burn", "freeze", "stun", "bind", "slow", "poison", "blind", "none"}
SHAPES = {"orb", "bolt", "beam", "ring", "wave", "chains", "pillar", "slash", "arrows", "dome",
          "aura", "crescent", "spikes", "mist"}
RESOURCES = {"reiatsu", "reishi", "hunger", "hp", "none"}
SOURCES = {"manga", "anime", "novel", "game"}
HEX = re.compile(r"^#[0-9a-f]{6}$")


def tree_obj(t, abilities):
    tid, name, kanji, desc = t
    return {"id": tid, "name": name, "kanji": kanji, "description": desc,
            "abilityIds": [a["id"] for a in abilities if a["tree"] == tid]}


def build():
    abilities = []
    for mod in (soul_reaper, quincy, hollow, shared):
        abilities.extend(mod.ABILITIES)

    races = {}
    for rid, mod in RACES.items():
        meta = dict(mod.RACE)
        own = [a for a in abilities if a["race"] == rid]
        sh = [a for a in abilities if a["race"] == "shared"]
        trees = [tree_obj(t, own) for t in mod.TREES] + [tree_obj(t, sh) for t in shared.TREES]
        races[rid] = {
            "name": meta["name"], "kanji": meta["kanji"], "resource": meta["resource"],
            "movement": meta["movement"], "description": meta["description"], "lore": meta["lore"],
            "skillTrees": trees, "releases": meta["releases"],
        }

    sternritter = [{"letter": L, "name": owner, "schrift": title, "ability": ab}
                   for (L, owner, title, ab) in quincy.SCHRIFT_TABLE]

    custom = json.loads(json.dumps(world.CUSTOMIZATION))
    custom["quincy"]["schriftChoices"] = [
        {"id": a["id"].replace("schrift_", ""), "name": a["name"], "description": a["description"]}
        for a in abilities if a["tree"] == "schrift"]

    zanpakuto = [{"owner": o, "name": n, "shikaiCommand": c, "shikaiAbility": sa, "bankai": b,
                  "bankaiAbility": ba, "type": t} for (o, n, c, sa, b, ba, t) in world.ZANPAKUTO]

    data = {
        "version": 1,
        "races": races,
        "abilities": abilities,
        "hollowEvolution": hollow.EVOLUTION,
        "espada": hollow.ESPADA,
        "sternritter": sternritter,
        "gotei13": world.GOTEI13,
        "zanpakutoArchetypes": zanpakuto,
        "customization": custom,
    }
    return data


def validate(data):
    errs = []
    ids = Counter(a["id"] for a in data["abilities"])
    errs += [f"duplicate id {i}" for i, c in ids.items() if c > 1]
    race_trees = {r: {t["id"] for t in v["skillTrees"]} for r, v in data["races"].items()}
    all_trees = set().union(*race_trees.values())
    for a in data["abilities"]:
        i = a["id"]
        r = a["race"]
        if r == "shared":
            if a["tree"] not in all_trees:
                errs.append(f"{i}: tree {a['tree']} missing")
        elif r not in race_trees or a["tree"] not in race_trees[r]:
            errs.append(f"{i}: tree {a['tree']} not in race {r}")
        g = a["gameplay"]
        if g["type"] not in TYPES: errs.append(f"{i}: type {g['type']}")
        if g["element"] not in ELEMENTS: errs.append(f"{i}: element {g['element']}")
        if g["status"] not in STATUS: errs.append(f"{i}: status {g['status']}")
        if a["vfx"]["shape"] not in SHAPES: errs.append(f"{i}: shape {a['vfx']['shape']}")
        for c in ("color", "color2"):
            if not HEX.match(a["vfx"][c]): errs.append(f"{i}: {c} {a['vfx'][c]}")
        if a["cost"]["resource"] not in RESOURCES: errs.append(f"{i}: resource")
        if a["source"] not in SOURCES: errs.append(f"{i}: source {a['source']}")
        if not 1 <= a["unlockLevel"] <= 100: errs.append(f"{i}: unlockLevel")
        if not isinstance(g["hits"], int): errs.append(f"{i}: hits")
        if a["incantation"] is not None and not isinstance(a["incantation"], str): errs.append(f"{i}: incantation")
    for r, v in data["races"].items():
        for t in v["skillTrees"]:
            if not t["abilityIds"]:
                errs.append(f"{r}: empty tree {t['id']}")
    return errs


def main():
    data = build()
    errs = validate(data)
    out = os.path.join(HERE, "abilities.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    json.load(open(out, encoding="utf-8"))  # parse check

    by_race = Counter(a["race"] for a in data["abilities"])
    by_tree = defaultdict(Counter)
    for a in data["abilities"]:
        by_tree[a["race"]][a["tree"]] += 1
    print(f"wrote {out}: {len(data['abilities'])} abilities")
    for r in ("soul_reaper", "quincy", "hollow", "shared"):
        print(f"  {r:12s} {by_race[r]:4d}  " + ", ".join(f"{t}={n}" for t, n in by_tree[r].items()))
    print(f"  espada={len(data['espada'])} sternritter={len(data['sternritter'])} gotei13={len(data['gotei13'])} "
          f"zanpakuto={len(data['zanpakutoArchetypes'])} evolution={len(data['hollowEvolution'])}")
    if errs:
        print("VALIDATION ERRORS:")
        for e in errs:
            print("  ", e)
        sys.exit(1)
    print("validation OK")


if __name__ == "__main__":
    main()
