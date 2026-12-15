"""Build base_body_m.glb and base_body_f.glb (rigged, materials: skin, eye)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402,F401
from mathutils import Vector  # noqa: E402

import kit_core as K  # noqa: E402
import anatomy as A  # noqa: E402


def eye_shape(cx, cz, w, h, slant, n=14):
    import math
    pts = []
    for k in range(n):
        a = 2 * math.pi * k / n
        x = math.cos(a) * w / 2
        z = math.sin(a) * h / 2
        # flatten the top a little (anime eye) and slant
        if z > 0:
            z *= 0.85
        pts.append((cx + x, cz + z + x * slant))
    return pts


def add_face(part, J, body_bm, female):
    """Large flat anime eyes (+ brows are part of hair_bald) projected onto the face."""
    surf = K.Surface(body_bm)
    H = K.head_frame(J)
    base = H.translation
    ez = base.z + 0.132
    w, h = (0.042, 0.054) if female else (0.040, 0.046)
    for sx in (1, -1):
        cx = base.x + 0.05 * sx
        pts = eye_shape(cx, ez, w, h, slant=0.25 * sx)
        part.add(K.decal_poly(surf, pts, "front", lift=0.0025), "eye", "head")
        # pupil highlight ring-less: a smaller darker centre would need another material, so skip


def build_body(name, P, female):
    K.reset_scene()
    J = K.make_joints()
    bm = K.remesh(A.body_union(J, P, female), voxel=0.007, target_tris=6000, smooth=2)
    part = K.Part(name, J)
    part.add(bm, "skin", None, smooth=True)
    add_face(part, J, bm, female)
    info = K.export_part(part, J)
    K.update_manifest("bodies", {"id": name, "file": name + ".glb", "sex": "f" if female else "m",
                                 "height": 1.8, "materials": info["materials"], "tris": info["tris"]})


if __name__ == "__main__":
    want = K.only(sys.argv)
    if want("base_body_m"):
        build_body("base_body_m", A.MALE, False)
    if want("base_body_f"):
        build_body("base_body_f", A.FEMALE, True)
