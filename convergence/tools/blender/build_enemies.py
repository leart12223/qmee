"""Complete enemy models (same bone names as the player skeleton, rest pose scaled/hunched)."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402,F401
from mathutils import Matrix, Vector  # noqa: E402

import kit_core as K  # noqa: E402
import anatomy as A  # noqa: E402

V = Vector


def creature(J, r, tris=5000, head=True):
    """Capsule-chain body. r: dict of radii in metres (already scaled)."""
    s = J["_scale"]
    pcs = []
    hips = J["hips"][0]
    ch0, ch1 = J["chest"]
    rot = Matrix.Rotation(math.radians(J["_hunch"]), 4, "X")
    pcs.append(K.ellipsoid(hips + V((0, 0, 0.04 * s)), (r["hip"], r["hip"] * 0.8, r["hip"] * 0.85)))
    pcs.append(K.capsule(hips + V((0, 0, 0.05 * s)), ch0.lerp(ch1, 0.5), r["waist"], r["chest"] * 0.85, 14))
    pcs.append(K.ellipsoid(ch0.lerp(ch1, 0.6), (r["chest"] * 1.15, r["chest"] * 0.85, r["chest"]), rot))
    n0, n1 = J["neck"]
    pcs.append(K.capsule(n0, n1 + (n1 - n0) * 0.5, r["neck"], r["neck"]))
    for sd in ("L", "R"):
        u0, u1 = J["upper_arm." + sd]
        f0, f1 = J["forearm." + sd]
        h0, h1 = J["hand." + sd]
        pcs.append(K.ellipsoid(u0, (r["shoulder"],) * 3))
        pcs.append(K.capsule(u0, u1, r["arm"], r["fore"]))
        pcs.append(K.capsule(f0, f1, r["fore"], r["wrist"]))
        d = (h1 - h0).normalized()
        pcs.append(K.ellipsoid(h0.lerp(h1, 0.5), (r["hand"] * 0.6, r["hand"], r["hand"] * 1.2), K.align_z(d)))
        t0, t1 = J["thigh." + sd]
        s0, s1 = J["shin." + sd]
        pcs.append(K.capsule(t0, t1, r["thigh"], r["knee"]))
        pcs.append(K.capsule(s0, s1, r["knee"], r["ankle"]))
        a = J["foot." + sd][0]
        pcs.append(K.ellipsoid(V((a.x, -0.05 * s, r["foot"] * 0.9)), (r["foot"], r["foot"] * 2.2, r["foot"])))
    if head:
        H = K.head_frame(J)
        pcs.append(K.transformed(K.ellipsoid((0, 0, 0.14), (0.11, 0.12, 0.13)), H))
    return K.remesh(K.union(*pcs), voxel=0.012 * s, target_tris=tris, smooth=2)


def bone_mask(J, length=0.0, inf=0.02, tris=900):
    """White mask on the head front (head-local, then transformed); optional long snout."""
    pcs = [K.ellipsoid((0, -0.01, 0.15), (0.12 + inf, 0.13 + inf, 0.14 + inf), u=20, v=14),
           K.ellipsoid((0, -0.03, 0.07), (0.085 + inf, 0.1 + inf, 0.075 + inf))]
    if length:
        pcs.append(K.cone((0, -0.08, 0.1), (0, -0.1 - length, 0.06), 0.06, 0.018, segs=12))
    bm = K.remesh(K.union(*pcs), voxel=0.006, target_tris=tris, smooth=1)
    K.bisect_keep(bm, (0, -0.0, 0), (0, 1, 0))
    return bm


def mask_details(P, J, bm_local, eye_y=0.15, eye_mat="glow", teeth=True, eye_w=0.05):
    H = K.head_frame(J)
    surf = K.Surface(bm_local)
    P.add(K.transformed(bm_local, H), "mask_bone", "head", smooth=True)
    for sx in (1, -1):
        e = [(0.05 * sx + math.cos(a) * eye_w / 2, eye_y + math.sin(a) * 0.017 - math.cos(a) * 0.012 * sx)
             for a in [2 * math.pi * k / 12 for k in range(12)]]
        P.add(K.transformed(K.decal_poly(surf, e, lift=0.003, thick=0.004), H), eye_mat, "head")
    if teeth:
        z = 0.05
        P.add(K.transformed(K.ribbon(surf, [(-0.06, z), (0.06, z)], 0.006, thick=0.003), H), "black", "head")
        for i in range(9):
            x = -0.06 + 0.12 * i / 8
            P.add(K.transformed(K.ribbon(surf, [(x, z - 0.018), (x, z + 0.018)], 0.005, thick=0.003), H),
                  "black", "head")


def chest_hole(P, J, body_bm, r, z_t=0.4):
    surf = K.Surface(body_bm)
    c = J["chest"][0].lerp(J["chest"][1], z_t)
    # project along the chest's forward direction (hunched)
    rot = Matrix.Rotation(math.radians(J["_hunch"]), 3, "X")
    fwd = rot @ V((0, -1, 0))
    up = rot @ V((0, 0, 1))
    loc, nor = surf.hit(c - fwd * 3, fwd)
    if loc is None:
        return
    from mathutils import Matrix as M3
    x = V((1, 0, 0))
    for mat, rad, lift in (("eye", r, 0.004), ("mask_bone", r * 1.15, 0.002)):
        pts = []
        for k in range(20):
            a = 2 * math.pi * k / 20
            o = c - fwd * 3 + x * math.cos(a) * rad + up * math.sin(a) * rad
            l2, n2 = surf.hit(o, fwd)
            if l2 is None:
                l2, n2 = loc, nor
            pts.append(l2 + n2 * lift)
        import bmesh
        bm = bmesh.new()
        cv = bm.verts.new(loc + nor * lift)
        ring = [bm.verts.new(p) for p in pts]
        for k in range(20):
            f = bm.faces.new((cv, ring[k], ring[(k + 1) % 20]))
            f.normal_update()
            if f.normal.dot(nor) < 0:
                f.normal_flip()
        P.add(bm, mat, ["chest", "spine"])


ENEMY_COLORS = {"black": "#1b1a22", "glow": "#ffcc33", "eye": "#000000", "mask_bone": "#f1ece0"}


def hollow_grunt():
    J = K.make_joints(scale=1.0, hunch_deg=28, arm=1.35, shoulder_w=1.25)
    J = scale_joints(J, 1.55)
    s = J["_scale"]
    r = {k: v * s for k, v in dict(hip=0.19, waist=0.2, chest=0.27, neck=0.09, shoulder=0.11, arm=0.09, fore=0.085,
                                    wrist=0.06, hand=0.075, thigh=0.13, knee=0.09, ankle=0.065, foot=0.06).items()}
    P = K.Part("hollow_grunt", J)
    body = creature(J, r, tris=5000)
    P.add(body, "black", smooth=True)
    mask_details(P, J, bone_mask(J, length=0.05))
    chest_hole(P, J, body, 0.06 * s)
    # claws
    for sd in ("L", "R"):
        h0, h1 = J["hand." + sd]
        d = (h1 - h0).normalized()
        for k in (-1, 0, 1):
            P.add(K.spike(h1 + V((0, 0.03 * k * s, 0)), d, 0.16 * s, 0.014 * s, V((0, 0, -0.03 * s)), sides=5),
                  "mask_bone", "hand." + sd)
    # bone spikes along the spine
    for i in range(4):
        c = J["chest"][0].lerp(J["chest"][1], 0.2 + 0.25 * i)
        rot = Matrix.Rotation(math.radians(J["_hunch"]), 3, "X")
        P.add(K.spike(c + rot @ V((0, 0.17 * s, 0)), rot @ V((0, 1, 0.6)), 0.12 * s, 0.03 * s, sides=5),
              "mask_bone", "chest")
    return P, J


def scale_joints(J, s):
    out = {b: (ht[0] * s, ht[1] * s) for b, ht in J.items() if not b.startswith("_")}
    out["_hunch"] = J["_hunch"]
    out["_scale"] = J["_scale"] * s
    return out


def menos_grande():
    J = scale_joints(K.make_joints(arm=0.8, apose_deg=60), 3.33)
    s = J["_scale"]
    P = K.Part("menos_grande", J)
    ch0, ch1 = J["chest"]
    # huge cloak-like body from shoulders to the ground with a spiky hem
    pcs = [K.ellipsoid(ch1 - V((0, 0, 0.02 * s)), (0.2 * s, 0.15 * s, 0.11 * s)),
           K.cone(ch1, V((0, 0, 0.02 * s)), 0.2 * s, 0.32 * s, segs=28, squash=(1, 0.85)),
           K.capsule(J["neck"][0], J["neck"][1], 0.07 * s, 0.07 * s)]
    H = K.head_frame(J)
    pcs.append(K.transformed(K.ellipsoid((0, 0.0, 0.14), (0.11, 0.12, 0.14)), H))
    body = K.remesh(K.union(*pcs), voxel=0.03, target_tris=3600, smooth=2)
    P.add(body, "black", smooth=True)
    for k in range(18):
        a = 2 * math.pi * k / 18
        base = V((math.sin(a) * 0.3 * s, -math.cos(a) * 0.26 * s, 0.1 * s))
        P.add(K.spike(base, (math.sin(a) * 0.6, -math.cos(a) * 0.6, -0.4), 0.12 * s, 0.05 * s, sides=4),
              "black", None)
    # small arms poking out of the cloak
    for sd in ("L", "R"):
        f0, f1 = J["forearm." + sd]
        h0, h1 = J["hand." + sd]
        u0, u1 = J["upper_arm." + sd]
        P.add(K.capsule(u0, u1, 0.035 * s, 0.03 * s, 8), "black", ["upper_arm." + sd, "shoulder." + sd])
        P.add(K.capsule(f0, f1, 0.03 * s, 0.025 * s, 8), "black", "forearm." + sd)
        P.add(K.ellipsoid(h0.lerp(h1, 0.5), (0.03 * s, 0.03 * s, 0.045 * s), K.align_z(h1 - h0)), "black",
              "hand." + sd)
    m = bone_mask(J, length=0.22, inf=0.015, tris=900)
    mask_details(P, J, m, eye_y=0.17, eye_mat="glow", teeth=True)
    # spiky collar
    for k in range(12):
        a = 2 * math.pi * k / 12
        base = ch1 + V((math.sin(a) * 0.17 * s, -math.cos(a) * 0.13 * s, 0))
        P.add(K.spike(base, (math.sin(a), -math.cos(a), 0.5), 0.07 * s, 0.025 * s, sides=4), "black", "chest")
    return P, J


def togabito():
    J = K.make_joints(hunch_deg=8)
    P = K.Part("togabito", J)
    body = K.remesh(A.body_union(J, A.MALE), voxel=0.008, target_tris=4500, smooth=2)
    P.add(body, "skin", smooth=True)
    surf = K.Surface(body)
    H = K.head_frame(J)
    for sx in (1, -1):
        e = [(0.05 * sx + math.cos(a) * 0.022, H.translation.z + 0.13 + math.sin(a) * 0.009 - math.cos(a) * 0.01 * sx)
             for a in [2 * math.pi * k / 10 for k in range(10)]]
        P.add(K.decal_poly(surf, e, lift=0.003), "glow", "head")
        P.add(K.transformed(K.spike((0.07 * sx, -0.02, 0.25), (0.5 * sx, 0.2, 0.8), 0.2, 0.028,
                                    (0.0, 0.1, 0.05), sides=7, segs=5), H), "mask_bone", "head")
    # tattered robe from the waist down, jagged hem
    hz = J["hips"][0].z
    import build_outfits as O
    skirt = O.legs_solid(J, 0.04, hz + 0.08, 0.15, z_bot=0.3, flare_x=0.05)
    P.add(skirt, "cloth_primary", smooth=True)
    for k in range(16):
        a = 2 * math.pi * k / 16
        base = V((math.sin(a) * 0.2 + (0.11 if math.sin(a) > 0 else -0.11) * 0.3, -math.cos(a) * 0.13, 0.34))
        P.add(K.spike(base, (math.sin(a) * 0.2, -math.cos(a) * 0.2, -1), 0.1 + 0.06 * (k % 3), 0.04, sides=4),
              "cloth_primary", None)
    P.add(O.band(K.Surface(skirt), hz + 0.02, hz + 0.08, pad=0.01), "black", ["hips", "spine"])
    # chains: diagonal across the torso and around the wrists
    def chain(points, link=0.035):
        pts = [V(p) for p in points]
        i = 0
        for a, b in zip(pts, pts[1:]):
            L = (b - a).length
            n = max(1, int(L / (link * 1.6)))
            for k in range(n):
                c = a.lerp(b, (k + 0.5) / n)
                d = (b - a).normalized()
                ax = d.cross(V((0, 0, 1)) if i % 2 else V((0, 1, 0))).normalized() if d.cross(V((0, 0, 1))).length > 0.1 else V((1, 0, 0))
                bm = K.torus(V((0, 0, 0)), link * 0.55, link * 0.16, axis=(0, 0, 1), seg=8, rseg=4, squash=(1.5, 1))
                Rm = Matrix((d, ax.cross(d).normalized(), ax)).transposed().to_4x4()
                if i % 2:
                    Rm = Rm @ Matrix.Rotation(math.radians(90), 4, "X")
                P.add(K.transformed(bm, Matrix.Translation(c) @ Rm), "metal", None)
                i += 1
    cz = J["chest"][0].z
    ring = []
    for k in range(13):
        a = 2 * math.pi * k / 12
        ring.append((math.sin(a) * 0.2, -math.cos(a) * 0.15, cz + 0.12 + 0.18 * math.cos(a) * 0.5 - 0.2 * math.sin(a) * 0.5))
    chain(ring)
    for sd in ("L", "R"):
        f0, f1 = J["forearm." + sd]
        d = (f1 - f0).normalized()
        u = d.cross(V((0, 1, 0))).normalized()
        w = d.cross(u)
        c = f0.lerp(f1, 0.8)
        chain([c + (u * math.cos(2 * math.pi * k / 8) + w * math.sin(2 * math.pi * k / 8)) * 0.06 for k in range(9)],
              link=0.03)
        # dangling chain end
        chain([c + V((0, 0, -0.06)), c + V((0, 0.02, -0.3))], link=0.03)
    return P, J


def adjuchas():
    J = scale_joints(K.make_joints(hunch_deg=55, arm=1.5, shoulder_w=1.2, leg=0.95, apose_deg=70), 1.35)
    s = J["_scale"]
    r = {k: v * s for k, v in dict(hip=0.14, waist=0.13, chest=0.17, neck=0.07, shoulder=0.075, arm=0.06, fore=0.05,
                                    wrist=0.04, hand=0.055, thigh=0.095, knee=0.06, ankle=0.045, foot=0.05).items()}
    P = K.Part("adjuchas", J)
    body = creature(J, r, tris=4500)
    P.add(body, "black", smooth=True)
    m = bone_mask(J, length=0.16, inf=0.02)
    mask_details(P, J, m, eye_y=0.17, eye_mat="glow", teeth=True, eye_w=0.04)
    rot = Matrix.Rotation(math.radians(J["_hunch"]), 3, "X")
    # armour plates + dorsal spikes
    for i in range(5):
        c = J["spine"][0].lerp(J["chest"][1], 0.1 + 0.2 * i)
        rr = rot if i > 1 else Matrix()
        P.add(K.ellipsoid(c + rr @ V((0, 0.12 * s, 0)), (0.15 * s, 0.05 * s, 0.07 * s), rr.to_4x4()), "mask_bone",
              ["spine", "chest"], smooth=True)
        P.add(K.spike(c + rr @ V((0, 0.16 * s, 0)), rr @ V((0, 1, 0.4)), 0.13 * s, 0.03 * s, sides=5), "mask_bone",
              ["spine", "chest"])
    for sd in ("L", "R"):
        h0, h1 = J["hand." + sd]
        d = (h1 - h0).normalized()
        for k in (-1, 0, 1):
            P.add(K.spike(h1 + V((0, 0.025 * k * s, 0)), d + V((0, -0.4, 0)), 0.1 * s, 0.012 * s, sides=4),
                  "mask_bone", "hand." + sd)
        u0, u1 = J["upper_arm." + sd]
        P.add(K.ellipsoid(u0 + V((0, 0, 0.03 * s)), (0.09 * s, 0.09 * s, 0.06 * s)), "mask_bone", "upper_arm." + sd,
              smooth=True)
    # tail-like spikes off the hips
    P.add(K.spike(J["hips"][0] + V((0, 0.1 * s, 0)), (0, 1, -0.3), 0.6 * s, 0.07 * s, (0, 0.1 * s, -0.15 * s),
                  sides=7, segs=6), "black", "hips")
    return P, J


ENEMIES = {"hollow_grunt": hollow_grunt, "menos_grande": menos_grande, "togabito": togabito,
           "adjuchas": adjuchas}
EXTRA_COLORS = {"togabito": {"skin": "#5b5566", "cloth_primary": "#3a1414", "glow": "#ff3b1f",
                             "metal": "#55585e"}}

if __name__ == "__main__":
    want = K.only(sys.argv)
    for name, fn in ENEMIES.items():
        if not want(name):
            continue
        K.reset_scene()
        P, J = fn()
        colors = dict(ENEMY_COLORS)
        colors.update(EXTRA_COLORS.get(name, {}))
        info = K.export_part(P, J, color_overrides=colors)
        zmax = max((P.obj.matrix_world @ v.co).z for v in P.obj.data.vertices)
        K.update_manifest("enemies", {"id": name, "file": name + ".glb", "height": round(zmax, 2),
                                      "materials": info["materials"], "tris": info["tris"],
                                      "default_colors": {k: v for k, v in colors.items() if k in info["materials"]}})
