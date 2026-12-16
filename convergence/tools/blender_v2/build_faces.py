"""Face parts (slot 'face'): eyes / mouth decal (material 'eye') and brows (material 'hair').

The decal meshes are copies of the matching head's front faces, lifted 0.5 mm along the head
normals, with a front-projected UV (u = (x - x0)/0.13, v = (z - z0)/0.13 over A.FACE_BOX).
Material 'eye': baseColorTexture = greyscale iris (multiplied by the eye colour) + black lines,
alpha MASK; emissiveTexture = sclera + highlights (stay white whatever the tint / lighting).
Material 'hair': white brow mask, so brows always match the hair colour.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy

import core as K
import anatomy as A
import facepaint as FP

FACES = {"face_m_sharp": "m_sharp", "face_m_soft": "m_soft", "face_f_soft": "f_soft",
         "face_f_sharp": "f_sharp"}
# rectangles (x0, x1, z0, z1) that must be covered by decal geometry
EYE_RECTS = [(-0.066, 0.066, 1.614, 1.668), (-0.016, 0.016, 1.572, 1.592), (-0.004, 0.008, 1.606, 1.620)]
BROW_RECTS = [(-0.064, 0.064, 1.656, 1.690)]


def decal(V, F, N, rects, lift):
    keep = []
    for f in F:
        pts = list(V[list(f)]) + [V[list(f)].mean(0)]
        ok = V[list(f)].mean(0)[1] < -0.03 and any(
            r[0] <= c[0] <= r[1] and r[2] <= c[2] <= r[3] for r in rects for c in pts)
        keep.append(ok)
    sv, sf, sn = K.subset(V, F, np.array(keep), N)
    sv = sv + sn * lift
    x0, x1, z0, z1 = A.FACE_BOX
    uv = np.stack([(sv[:, 0] - x0) / (x1 - x0), (sv[:, 2] - z0) / (z1 - z0)], axis=1)
    return sv, sf, sn, uv


def build(fid, style):
    sex = style[0]
    K.reset_scene()
    arm = K.build_armature()
    head = K.load_npz("head_" + sex)
    V, F, N = head["V"], head["F"], head["N"]
    eye, emis, brow = FP.paint(style, A.FACE_BOX)
    paths = {}
    for nm, arr in (("eye", eye), ("emis", emis), ("brow", brow)):
        paths[nm] = FP.to_png(arr, os.path.join(K.CACHE, f"{fid}_{nm}.png"))
    img_eye = bpy.data.images.load(paths["eye"])
    img_emis = bpy.data.images.load(paths["emis"])
    img_brow = bpy.data.images.load(paths["brow"])
    img_emis.colorspace_settings.name = "sRGB"
    m_eye = K.get_material("eye", image=img_eye, emissive_image=img_emis, alpha_from_image=True)
    m_hair = K.get_material("hair", image=img_brow, alpha_from_image=True)
    ev, ef, en, euv = decal(V, F, N, EYE_RECTS, 0.0005)
    bv, bf, bn, buv = decal(V, F, N, BROW_RECTS, 0.0007)
    objs = []
    w0 = np.zeros
    o1 = K.build_mesh("face_eyes", ev, ef, mats=["eye"], mat_objs={"eye": m_eye}, N=en,
                      W={"head": np.ones(len(ev))}, outline_N=en, outline_w=w0(len(ev)), uv=euv, arm=arm)
    o2 = K.build_mesh("face_brows", bv, bf, mats=["hair"], mat_objs={"hair": m_hair}, N=bn,
                      W={"head": np.ones(len(bv))}, outline_N=bn, outline_w=w0(len(bv)), uv=buv, arm=arm)
    objs = [o1, o2]
    tris = sum(K.tri_count(o) for o in objs)
    path = os.path.join(K.OUT_DIR, fid + ".glb")
    K.export_glb(path, [arm] + objs)
    size = K.patch_glb(path, alpha_mask=("eye", "hair"), clamp=True,
                       factors={"eye": K.DEFAULT_HEX["eye"], "hair": K.DEFAULT_HEX["hair"]})
    print(f"[kit] {fid}: {tris} tris, {size / 1024:.1f} KB")
    K.update_manifest("faces", {"id": fid, "file": fid + ".glb", "slot": "face", "fits": "base_body_" + sex,
                                "tris": tris, "bytes": size, "materials": ["eye", "hair"],
                                "style": style})


if __name__ == "__main__":
    want = K.wanted()
    for fid, st in FACES.items():
        if want(fid):
            build(fid, st)
