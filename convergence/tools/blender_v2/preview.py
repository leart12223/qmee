"""Posed toon previews of kit glbs (imported exactly like the game would load them).

Poses are authored as world-space aims (Blender space: +X character's left, -Y forward, +Z up):
  bone -> (direction of the bone axis head->tail, reference for the bone's local +Z)
For arm bones local +Z is the thumb side; for hand.R it is also the blade direction of the
held weapon. Bones not listed keep their rest orientation relative to the parent.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from mathutils import Matrix, Vector

import core as K
import toon as T

FWD = (0, -1, 0)
UP = (0, 0, 1)


def _n(v):
    v = Vector(v)
    return v.normalized()


POSES = {
    "rest": {},
    "idle": {
        "_hips": (0, 0, -0.01),
        "spine": ((0, -0.04, 1), FWD), "chest": ((0, 0.02, 1), FWD),
        "upper_arm.L": ((0.30, 0.04, -0.95), FWD), "forearm.L": ((0.16, -0.22, -0.96), FWD),
        "hand.L": ((0.10, -0.25, -0.96), (0.2, -1, 0)),
        "upper_arm.R": ((-0.30, 0.02, -0.95), FWD), "forearm.R": ((-0.12, -0.40, -0.91), FWD),
        "hand.R": ((-0.08, -0.30, -0.95), (0.25, -0.9, 0.35)),
        "thigh.L": ((0.07, 0.02, -1), FWD), "shin.L": ((0.04, 0.03, -1), FWD),
        "thigh.R": ((-0.09, -0.06, -1), (0.15, -1, 0)), "shin.R": ((-0.05, 0.02, -1), (0.15, -1, 0)),
        "foot.R": ((-0.25, -1, -0.2), UP),
        "head": ((0, -0.02, 1), (0.12, -1, 0)),
    },
    "slash": {   # wide horizontal follow-through slash in a deep stance
        "_hips": (0.0, -0.02, -0.19),
        "hips": ((0, 0.04, 1), (0.42, -0.9, 0)),
        "spine": ((0.02, -0.22, 0.97), (0.55, -0.83, 0)),
        "chest": ((0.04, -0.22, 0.97), (0.75, -0.66, 0)),
        "neck": ((0, -0.02, 1), (0.35, -0.94, 0)), "head": ((0, 0.04, 1), (0.05, -1, 0)),
        "upper_arm.R": ((0.35, -0.92, 0.15), (0.2, 0.1, 1)),
        "forearm.R": ((0.55, -0.83, 0.05), (0.1, 0.1, 1)),
        "hand.R": ((0.62, -0.75, -0.2), (0.95, 0.25, 0.15)),
        "upper_arm.L": ((0.62, 0.55, -0.55), (0, -1, 0)),
        "forearm.L": ((0.35, 0.75, -0.55), (0, -1, 0)),
        "hand.L": ((0.25, 0.8, -0.55), (0, -1, 0)),
        "thigh.R": ((-0.20, -0.78, -0.59), (0, -0.6, 0.8)), "shin.R": ((-0.08, -0.12, -0.99), (0, -1, 0)),
        "foot.R": ((-0.25, -0.97, -0.1), UP),
        "thigh.L": ((0.20, 0.55, -0.81), FWD), "shin.L": ((0.10, 0.62, -0.78), FWD),
        "foot.L": ((0.12, -0.45, -0.88), (0, -0.88, 0.45)),
    },
    "overhead": {   # leaping two-handed overhead strike, sword raised behind the head
        "_hips": (0, 0.0, 0.04),
        "hips": ((0, 0.10, 1), FWD),
        "spine": ((0, 0.16, 0.99), (0.1, -1, 0)), "chest": ((0.02, 0.22, 0.97), (0.15, -1, 0)),
        "neck": ((0, -0.05, 1), FWD), "head": ((0, -0.12, 0.99), FWD),
        "shoulder.L": ((0.9, 0.0, 0.42), FWD), "shoulder.R": ((-0.9, 0.0, 0.42), FWD),
        "upper_arm.R": ((-0.32, -0.30, 0.90), (0.8, 0, 0.2)),
        "forearm.R": ((0.30, 0.35, 0.89), (0.8, 0, 0.3)),
        "hand.R": ((0.35, 0.50, 0.79), (0.2, 0.75, -0.6)),
        "upper_arm.L": ((0.32, -0.30, 0.90), (-0.8, 0, 0.2)),
        "forearm.L": ((-0.42, 0.30, 0.86), (-0.8, 0, 0.3)),
        "hand.L": ((-0.30, 0.45, 0.84), (0.2, 0.75, -0.6)),
        "thigh.R": ((-0.04, -0.75, -0.66), FWD), "shin.R": ((-0.02, 0.45, -0.89), FWD),
        "foot.R": ((0, -0.5, -0.86), (0, -0.86, 0.5)),
        "thigh.L": ((0.08, 0.25, -0.97), FWD), "shin.L": ((0.05, 0.75, -0.66), FWD),
        "foot.L": ((0.05, 0.2, -0.98), (0, -0.98, 0.2)),
    },
    "arms_up": {   # deformation test: both arms straight up, deep squat
        "_hips": (0, 0.05, -0.30),
        "spine": ((0, -0.2, 0.98), FWD), "chest": ((0, -0.05, 1), FWD),
        "shoulder.L": ((0.88, 0.0, 0.48), FWD), "shoulder.R": ((-0.88, 0.0, 0.48), FWD),
        "upper_arm.L": ((0.2, 0.0, 0.98), FWD), "forearm.L": ((0.1, 0.0, 1), FWD),
        "upper_arm.R": ((-0.2, 0.0, 0.98), FWD), "forearm.R": ((-0.1, 0.0, 1), FWD),
        "thigh.L": ((0.35, -0.8, -0.48), FWD), "shin.L": ((0.1, 0.45, -0.89), FWD),
        "thigh.R": ((-0.35, -0.8, -0.48), FWD), "shin.R": ((-0.1, 0.45, -0.89), FWD),
    },
}


def aim_matrix(d, z):
    Y = _n(d)
    Z = Vector(z)
    Z = (Z - Y * Z.dot(Y)).normalized()
    X = Y.cross(Z).normalized()
    return Matrix((X, Y, Z)).transposed()


def apply_pose(arm, pose):
    bpy.context.view_layer.update()
    Rinv = arm.matrix_world.to_3x3().inverted()   # world (character) space -> armature space
    pb = arm.pose.bones
    for b in pb:
        b.rotation_mode = "QUATERNION"
        b.rotation_quaternion = (1, 0, 0, 0)
        b.location = (0, 0, 0)
    bpy.context.view_layer.update()
    if "_hips" in pose:
        pb["hips"].location = Vector((0, 0, 0))
        M = pb["hips"].matrix.copy()
        M.translation = M.translation + Rinv @ Vector(pose["_hips"])
        pb["hips"].matrix = M
        bpy.context.view_layer.update()
    for b in K.BONES:
        if b not in pose:
            continue
        d, z = pose[b]
        R = aim_matrix(Rinv @ Vector(d), Rinv @ Vector(z))
        M = R.to_4x4()
        M.translation = pb[b].matrix.translation
        pb[b].matrix = M
        bpy.context.view_layer.update()


def import_glb(path):
    # Blender 4.2's importer mis-pairs multiple custom attributes (it zips a set with a list),
    # so previews import a temp copy that keeps only _OUTLINE_WIDTH. (three.js is unaffected.)
    js, binary = K.read_glb(path)
    for m in js.get("meshes", []):
        for p in m["primitives"]:
            p["attributes"].pop("_OUTLINE_NORMAL", None)
    tmp = os.path.join(K.CACHE, "_import_tmp.glb")
    K.write_glb(tmp, js, binary)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=tmp, bone_heuristic="BLENDER")
    return [o for o in bpy.data.objects if o not in before]


def load_character(files, pose, loc=(0, 0, 0), rot_z=0.0, colors=None, scale=1.0):
    objs = []
    for f in files:
        p = f if os.path.isabs(f) else os.path.join(K.OUT_DIR, f)
        objs += import_glb(p)
    arms = [o for o in objs if o.type == "ARMATURE"]
    for a in arms:
        apply_pose(a, POSES[pose] if isinstance(pose, str) else pose)
    roots = [o for o in objs if o.parent is None]
    for o in roots:
        o.matrix_world = (Matrix.Translation(loc) @ Matrix.Rotation(math.radians(rot_z), 4, "Z")
                          @ Matrix.Scale(scale, 4) @ o.matrix_world)
    return objs


def outline_all(objs, base=0.0045):
    for o in objs:
        if o.type != "MESH":
            continue
        a = o.data.attributes.get("_OUTLINE_WIDTH")
        if a is not None:
            w = np.zeros(len(o.data.vertices), dtype=np.float32)
            a.data.foreach_get("value", w)
            if w.max() <= 0.0:
                continue
            g = o.vertex_groups.new(name="_ow")
            for i in range(len(w)):
                if w[i] > 0:
                    g.add([i], float(w[i]), "REPLACE")
            T.add_outline(o, base)
            m = o.modifiers["outline"]
            m.vertex_group = "_ow"
            m.thickness_vertex_group = 0.0
        else:
            T.add_outline(o, base)


def sheet(path, panels, res=(1800, 900), cam_h=0.95, ortho=None, colors=None, outline=0.0045,
          spacing=1.25):
    """panels: list of (files, pose, rot_z). Lays them out left to right."""
    K.reset_scene()
    T.setup(res)
    n = len(panels)
    allo = []
    for i, (files, pose, rz) in enumerate(panels):
        x = (i - (n - 1) / 2) * spacing
        allo += load_character(files, pose, (x, 0, 0), rz)
    T.toonify_all(colors)
    outline_all(allo, outline)
    if ortho is None:
        ortho = max(n * spacing * 1.0, 2.3 * res[0] / res[1]) * 1.0
    T.camera((0, -20, cam_h), (0, 0, cam_h), ortho=ortho)
    T.render(path)
    return path


def head_sheet(path, files, colors=None, res=(1500, 560), views=(-25, -90, 160)):
    K.reset_scene()
    T.setup(res)
    allo = []
    sp = 0.38
    for i, rz in enumerate(views):
        x = (i - (len(views) - 1) / 2) * sp
        allo += load_character(files, "rest", (x, 0, 0), rz)
    T.toonify_all(colors)
    outline_all(allo, 0.0018)
    T.camera((0, -20, 1.64), (0, 0, 1.64), ortho=sp * len(views) * 1.0)
    T.render(path)
    return path


STANDARD = [("idle", -28), ("idle", -90), ("slash", -15), ("overhead", -35)]


def char_sheet(path, files, colors=None, poses=STANDARD, **kw):
    return sheet(path, [(files, p, r) for p, r in poses], colors=colors, **kw)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = args[0]
    files = args[1:]
    char_sheet(out, files)


def grid_heads(path, items, colors=None, res=(1800, 520), views=(-30, 150)):
    """items: list of file lists; one row per view, rows rendered separately and stacked."""
    from PIL import Image
    rows = []
    for r, rz in enumerate(views):
        K.reset_scene()
        T.setup(res)
        allo = []
        sp = 0.36
        n = len(items)
        for i, files in enumerate(items):
            x = (i - (n - 1) / 2) * sp
            allo += load_character(files, "rest", (x, 0, 0), rz)
        T.toonify_all(colors)
        outline_all(allo, 0.0018)
        T.camera((0, -20, 1.62), (0, 0, 1.62), ortho=sp * n * 1.02)
        rp = path + ".row%d.png" % r
        T.render(rp)
        rows.append(Image.open(rp))
    W = rows[0].width
    out = Image.new("RGB", (W, sum(im.height for im in rows)))
    y = 0
    for im in rows:
        out.paste(im, (0, y))
        y += im.height
    out.save(path)
    for r in range(len(rows)):
        os.remove(path + ".row%d.png" % r)
