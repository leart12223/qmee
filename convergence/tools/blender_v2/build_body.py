"""Base bodies (base_body_m / base_body_f).

Each body glb contains the shared armature and these skinned mesh nodes (all material 'skin'):
  body_torso, body_neck, body_upper_arms, body_forearms, body_thighs, body_shins, body_feet,
  body_hands, body_head
Seams between region meshes are invisible (identical positions / normals / weights), so the
game can hide regions covered by tight clothing (see manifest `hides` on each outfit).
The face (eyes, brows, mouth) is a separate part (slot 'face', see build_faces.py).
"""
import math
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
import bmesh
from mathutils import Matrix, Vector

import core as K
import anatomy as A
import sdf as S

REGIONS = {
    "torso": ("hips", "spine", "chest", "shoulder.L", "shoulder.R"),
    "neck": ("neck", "head"),
    "upper_arms": ("upper_arm.L", "upper_arm.R"),
    "forearms": ("forearm.L", "forearm.R"),
    "thighs": ("thigh.L", "thigh.R"),
    "shins": ("shin.L", "shin.R"),
    "feet": ("foot.L", "foot.R"),
}


def hand_arrays(sex):
    """Right hand (canonical) and left (mirrored) in world rest space."""
    o = K.sdf_mesh("_hand", A.hand_scene(sex), 0.0013, 400,
                   lo=(-0.04, -0.06, -0.07), hi=(0.14, 0.07, 0.03), relax=2)
    Vc, Fc, Nc = K.obj_arrays(o)
    bpy.data.objects.remove(o)
    M = np.array(K.hand_matrix("R"))
    R, t = M[:3, :3], M[:3, 3]
    VR = Vc @ R.T + t
    NR = Nc @ R.T
    VL = K.mirror_points(VR)
    NL = K.mirror_points(NR)
    FL = [tuple(reversed(f)) for f in Fc]
    n = len(VR)
    V = np.vstack([VR, VL])
    N = np.vstack([NR, NL])
    F = list(Fc) + [tuple(i + n for i in f) for f in FL]
    return V, F, N


def head_object(sex):
    """Head mesh with face normals transferred from a proxy ellipsoid (Data Transfer)."""
    sc = A.head_scene(sex)

    def protect(P):
        return 0.25 + 0.75 * A.face_mask(P)
    head = K.sdf_mesh("body_head", sc, 0.0022, 900, protect=protect)
    V, F = K.mesh_arrays(head)
    # proxy ellipsoid
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=48, radius=1.0)
    c = np.array([0, 0.02, 1.64])
    r = np.array([0.086, 0.11, 0.20])
    bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(c)) @ Matrix.Diagonal((*r, 1)),
                        verts=bm.verts)
    proxy = K.obj_from_bmesh("_face_proxy", bm)
    for p in proxy.data.polygons:
        p.use_smooth = True
    bm.free()
    g = head.vertex_groups.new(name="_facemask")
    w = A.face_mask(V)
    for i in np.nonzero(w > 0.001)[0]:
        g.add([int(i)], float(w[i]), "REPLACE")
    m = head.modifiers.new("face_normals", "DATA_TRANSFER")
    m.object = proxy
    m.use_loop_data = True
    m.data_types_loops = {"CUSTOM_NORMAL"}
    m.loop_mapping = "POLYINTERP_NEAREST"
    m.vertex_group = "_facemask"
    m.mix_mode = "REPLACE"
    m.mix_factor = 1.0
    K.select_only(head)
    try:
        bpy.ops.object.modifier_apply(modifier=m.name)
    except RuntimeError as e:
        print("[kit] data transfer failed, using analytic proxy normals", e)
        head.modifiers.remove(m)
        Ng = sc.grad(V)
        Np = A.face_proxy_normals(V, sex)
        Nb = Ng * (1 - w[:, None]) + Np * w[:, None]
        K.set_custom_normals(head, Nb / np.linalg.norm(Nb, axis=1, keepdims=True))
    head.vertex_groups.remove(head.vertex_groups["_facemask"])
    bpy.data.objects.remove(proxy)
    V, F, N = K.obj_arrays(head)
    bpy.data.objects.remove(head)
    return V, F, N, sc


def build(sex):
    K.reset_scene()
    arm = K.build_armature()
    mid = "base_body_" + sex
    # ---- body ----
    bsc = A.body_scene(sex)
    bo = K.sdf_mesh("_body", bsc, 0.005, 2750, protect=A.body_protect)
    V, F = K.mesh_arrays(bo)
    N = bsc.grad(V)
    bpy.data.objects.remove(bo)
    W = A.body_weights(V)
    # ---- head / hands ----
    HV, HF, HN, hsc = head_object(sex)
    HW = A.body_weights(HV)
    fm = A.face_mask(HV)
    HWo = np.where((fm > 0.5) & (HV[:, 1] < -0.045), 0.35, 1.0)
    inner = (np.abs(HV[:, 0]) < 0.045) & (HV[:, 1] < -0.06) & (HV[:, 2] > 1.565) & (HV[:, 2] < 1.70)
    HWo[inner] = 0.0                                    # no hull lines across nose / mouth / brows    # thin outlines on the face
    HON = hsc.grad(HV)                                  # outline normals: true shape
    KV, KF, KN = hand_arrays(sex)
    KW = A.body_weights(KV)
    # ---- split body into hideable regions by dominant bone ----
    names = list(W.keys())
    M = np.stack([W[b] for b in names], axis=1)
    dom = np.array(names)[np.argmax(M, axis=1)]
    region_of = {b: r for r, bs in REGIONS.items() for b in bs}
    vreg = np.array([region_of.get(b, "torso") for b in dom])
    freg = []
    for f in F:
        rs = [vreg[i] for i in f]
        freg.append(max(set(rs), key=rs.count))
    freg = np.array(freg)
    objs = []
    tris = 0
    for r in REGIONS:
        sv, sf, sn, sw = K.subset(V, F, freg == r, N, W)
        if not sf:
            continue
        o = K.build_mesh("body_" + r, sv, sf, N=sn, W=sw, outline_N=sn, arm=arm)
        objs.append(o)
        tris += K.tri_count(o)
    o = K.build_mesh("body_hands", KV, KF, N=KN, W=KW, outline_N=KN,
                     outline_w=np.full(len(KV), 0.6), arm=arm)
    objs.append(o)
    tris += K.tri_count(o)
    o = K.build_mesh("body_head", HV, HF, N=HN, W=HW, outline_N=HON, outline_w=HWo, arm=arm)
    objs.append(o)
    tris += K.tri_count(o)
    K.save_npz("head_" + sex, V=HV, F=np.array(HF), N=HN)
    path = os.path.join(K.OUT_DIR, mid + ".glb")
    K.export_glb(path, [arm] + objs)
    size = K.patch_glb(path)
    print(f"[kit] {mid}: {tris} tris, {size / 1024:.1f} KB")
    K.update_manifest("bodies", {
        "id": mid, "file": mid + ".glb", "tris": tris, "bytes": size, "sex": sex,
        "meshes": ["body_" + r for r in REGIONS] + ["body_hands", "body_head"],
        "default_face": "face_%s_sharp" % sex if sex == "m" else "face_f_soft",
        "materials": ["skin"],
        "recommended_root_scale": 1.0 if sex == "m" else 0.95,
    })
    return tris, size


if __name__ == "__main__":
    want = K.wanted()
    for sex in ("m", "f"):
        if want("base_body_" + sex):
            build(sex)
