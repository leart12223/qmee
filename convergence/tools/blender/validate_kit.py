"""Validate every glb in models/: bone names, identical rest pose (player kit), skin present,
material names, size limits. Pure python (no bpy needed)."""
import json
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, "..", "..", "models"))
MAT_NAMES = {"skin", "hair", "eye", "cloth_primary", "cloth_secondary", "cloth_accent", "metal",
             "mask_bone", "glow", "black"}


def read_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    magic, ver, length = struct.unpack_from("<III", data, 0)
    assert magic == 0x46546C67, "not a glb"
    clen, ctype = struct.unpack_from("<II", data, 12)
    js = json.loads(data[20:20 + clen])
    bin_ = b""
    off = 20 + clen
    if off < len(data):
        blen, btype = struct.unpack_from("<II", data, off)
        bin_ = data[off + 8: off + 8 + blen]
    return js, bin_


def rest_pose(js, binary):
    skin = js["skins"][0]
    acc = js["accessors"][skin["inverseBindMatrices"]]
    bv = js["bufferViews"][acc["bufferView"]]
    start = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    vals = struct.unpack_from("<%df" % (16 * acc["count"]), binary, start)
    names = [js["nodes"][j]["name"] for j in skin["joints"]]
    return {n: tuple(round(v, 4) for v in vals[i * 16:(i + 1) * 16]) for i, n in enumerate(names)}


def main():
    man = json.load(open(os.path.join(OUT, "manifest.json")))
    bones = set(man["bones"])
    ref = None
    problems = []
    kit = [(b["file"], 800) for b in man["bodies"]] + [(p["file"], 300) for p in man["parts"]]
    others = [(e["file"], None) for e in man["enemies"]] + [(p["file"], None) for p in man["presets"]]
    for fn, limit in kit + others:
        path = os.path.join(OUT, fn)
        if not os.path.exists(path):
            problems.append(f"{fn}: missing")
            continue
        kb = os.path.getsize(path) / 1024
        js, binary = read_glb(path)
        if not js.get("skins"):
            problems.append(f"{fn}: no skin")
            continue
        rp = rest_pose(js, binary)
        if set(rp) != bones:
            problems.append(f"{fn}: bone set differs {sorted(set(rp) ^ bones)}")
        mats = {m["name"] for m in js.get("materials", [])}
        if mats - MAT_NAMES:
            problems.append(f"{fn}: unexpected materials {mats - MAT_NAMES}")
        if limit and kb > limit:
            problems.append(f"{fn}: {kb:.0f} KB > {limit} KB")
        if limit:  # player kit must share the exact rest pose
            if ref is None:
                ref = rp
            elif rp != ref:
                problems.append(f"{fn}: rest pose differs from base body")
        print(f"ok  {fn:40s} {kb:7.1f} KB  mats={sorted(mats)}")
    print("\n".join(problems) if problems else "ALL OK")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
