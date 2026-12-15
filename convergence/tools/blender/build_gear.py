"""Masks / hollow parts, weapons and accessories."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402,F401
from mathutils import Matrix, Vector  # noqa: E402

import kit_core as K  # noqa: E402
import anatomy as A  # noqa: E402

ALL = ["soul_reaper", "quincy", "hollow"]
REG = {}


def part(name, slot, races=ALL, colors=None):
    def deco(fn):
        REG[name] = (fn, slot, races, colors or {})
        return fn
    return deco


# ---------------------------------------------------------------------------
# masks (head local space, rigid to head)
# ---------------------------------------------------------------------------
def face_shell(inf=0.014, back=-0.03, top=None, bottom=None):
    c, r = A.CRANIUM
    j, jr = A.JAW
    bm = K.union(K.ellipsoid(c, (r[0] + inf, r[1] + inf, r[2] + inf), u=20, v=14),
                 K.ellipsoid(j, (jr[0] + inf, jr[1] + inf, jr[2] + inf), u=16, v=10),
                 K.ellipsoid((0, -0.112, 0.105), (0.012 + inf, 0.014 + inf, 0.022 + inf)))
    bm = K.remesh(bm, voxel=0.006, target_tris=1400, smooth=1)
    K.bisect_keep(bm, (0, back, 0), (0, 1, 0))
    if top is not None:
        K.bisect_keep(bm, (0, 0, top), (0, 0, 1))
    if bottom is not None:
        K.bisect_keep(bm, (0, 0, bottom), (0, 0, -1))
    return bm


def ellipse(cx, cz, w, h, n=12, slant=0.0):
    return [(cx + math.cos(2 * math.pi * k / n) * w / 2,
             cz + math.sin(2 * math.pi * k / n) * h / 2 + math.cos(2 * math.pi * k / n) * w / 2 * slant)
            for k in range(n)]


def head_part(P, J, pieces):
    H = K.head_frame(J)
    for bm, mat in pieces:
        P.add(K.transformed(bm, H), mat, "head", smooth=(mat == "mask_bone"))


def teeth_row(surf, z, x0, x1, n, h, w=0.006):
    out = [K.ribbon(surf, [(x0, z), (x1, z)], w, thick=0.003)]
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        out.append(K.ribbon(surf, [(x, z - h / 2), (x, z + h / 2)], w * 0.8, thick=0.003))
    return out


@part("mask_full_hollow", "mask")
def mask_full_hollow(J, P):
    sh = face_shell()
    surf = K.Surface(sh)
    pcs = [(sh, "mask_bone")]
    for sx in (1, -1):
        pcs.append((K.decal_poly(surf, ellipse(0.05 * sx, 0.135, 0.045, 0.036, slant=-0.4 * sx), lift=0.003),
                    "black"))
    for t in teeth_row(surf, 0.05, -0.05, 0.05, 7, 0.03):
        pcs.append((t, "black"))
    head_part(P, J, pcs)


@part("mask_visored", "mask", colors={"cloth_accent": "#c01818"})
def mask_visored(J, P):
    sh = face_shell(inf=0.012, top=0.26)
    surf = K.Surface(sh)
    pcs = [(sh, "mask_bone")]
    for sx in (1, -1):
        pcs.append((K.decal_poly(surf, ellipse(0.05 * sx, 0.135, 0.048, 0.03, slant=-0.3 * sx), lift=0.003),
                    "black"))
        # vertical war stripes through the eyes
        pcs.append((K.ribbon(surf, [(0.05 * sx, 0.24), (0.05 * sx, 0.16)], 0.014, thick=0.003), "cloth_accent"))
        pcs.append((K.ribbon(surf, [(0.05 * sx, 0.11), (0.045 * sx, 0.02)], 0.014, thick=0.003), "cloth_accent"))
        pcs.append((K.ribbon(surf, [(0.085 * sx, 0.2), (0.08 * sx, 0.06)], 0.01, thick=0.003), "black"))
    for t in teeth_row(surf, 0.045, -0.04, 0.04, 6, 0.024):
        pcs.append((t, "black"))
    head_part(P, J, pcs)


@part("mask_jaw_fragment", "mask")
def mask_jaw_fragment(J, P):
    sh = face_shell(inf=0.013, top=0.085)
    surf = K.Surface(sh)
    pcs = [(sh, "mask_bone")]
    for t in teeth_row(surf, 0.055, -0.055, 0.055, 8, 0.028):
        pcs.append((t, "black"))
    head_part(P, J, pcs)


@part("mask_horn_fragment", "mask")
def mask_horn_fragment(J, P):
    sh = face_shell(inf=0.014, bottom=0.11)
    K.bisect_keep(sh, (0.0, 0, 0), (-1, 0, 0))  # keep character's left half only
    surf = K.Surface(sh)
    pcs = [(sh, "mask_bone")]
    pcs.append((K.decal_poly(surf, ellipse(0.05, 0.14, 0.045, 0.032, slant=-0.4), lift=0.003), "black"))
    pcs.append((K.spike((0.08, -0.07, 0.24), (0.5, -0.2, 0.9), 0.17, 0.028, (0.05, 0.05, 0), sides=7, segs=5),
                "mask_bone"))
    head_part(P, J, pcs)


@part("horns_long", "hollow")
def horns_long(J, P):
    pcs = []
    for sx in (1, -1):
        pcs.append((K.spike((0.075 * sx, -0.02, 0.255), (0.75 * sx, 0.1, 0.6), 0.3, 0.035,
                            (0.02 * sx, 0.12, 0.14), sides=8, segs=7), "mask_bone"))
    head_part(P, J, pcs)


@part("hollow_hole_chest", "hollow")
def hollow_hole_chest(J, P):
    body = K.Surface(K.union(*A.torso_pieces(J, A.ENVELOPE)))
    cz = J["chest"][0].lerp(J["chest"][1], 0.35).z
    P.add(K.decal_poly(body, ellipse(0, cz, 0.1, 0.1, n=20), lift=0.006, thick=0.008), "black", "chest")
    rim = [(0.055 * math.cos(a * math.pi / 10), cz + 0.055 * math.sin(a * math.pi / 10)) for a in range(21)]
    P.add(K.ribbon(body, rim, 0.012, lift=0.012, thick=0.006), "black", "chest")


# ---------------------------------------------------------------------------
# weapons (weapon-local: origin = grip centre, blade along +Z, edge towards -Y)
# ---------------------------------------------------------------------------
BLADE_ROT = Matrix.Rotation(math.radians(-90), 4, "Z") @ Matrix.Rotation(math.radians(90), 4, "X")


def wmat(J, bone="weapon", flip=False):
    g = J[bone][0] if bone == "weapon" else J[bone][0].lerp(J[bone][1], 0.5)
    M = Matrix.Translation(g)
    if flip:
        M = M @ Matrix.Diagonal((-1, 1, 1, 1))
    return M


def katana_blade(z0, length, width=0.032, curve=0.03, tip=0.06, n=10):
    """profile in (x=back/forward, y=up). edge at negative x."""
    back, edge = [], []
    for i in range(n + 1):
        t = i / n
        z = z0 + length * t
        off = curve * t * t
        w = width * (1 - 0.25 * t)
        back.append((w / 2 + off, z))
        edge.append((-w / 2 + off, z))
    tipp = (curve + width * 0.35, z0 + length + tip)
    pts = edge + [tipp] + list(reversed(back))
    flags = [True] * len(edge) + [True] + [False] * len(back)
    return pts, flags


def make_katana(P, J, bone="weapon", blade_len=0.75, handle=(-0.13, 0.13), blade_mat="metal",
                guard="round", handle_mat="black", flip=False, guard_mat="metal"):
    M = wmat(J, bone, flip)
    h0, h1 = handle
    P.add(K.transformed(K.cone((0, 0, h0), (0, 0, h1), 0.016, 0.017, segs=8, squash=(0.8, 1)), M),
          handle_mat, bone)
    P.add(K.transformed(K.ellipsoid((0, 0, h0), (0.017, 0.02, 0.012), u=8, v=6), M), "metal", bone)
    if guard == "round":
        P.add(K.transformed(K.cone((0, 0, h1), (0, 0, h1 + 0.012), 0.045, 0.045, segs=12, squash=(1, 1.2)), M),
              guard_mat, bone)
    elif guard == "star":
        pts = []
        for k in range(16):
            a = 2 * math.pi * k / 16
            r = 0.07 if k % 4 == 0 else (0.03 if k % 2 == 0 else 0.038)
            pts.append((math.cos(a + 0.25 * (k % 2)) * r, math.sin(a + 0.25 * (k % 2)) * r))
        P.add(K.transformed(K.prism(pts, 0.012, Matrix.Translation((0, 0, h1 + 0.006))), M), guard_mat, bone)
    elif guard == "ring":
        P.add(K.transformed(K.torus((0, 0, h1 + 0.01), 0.035, 0.008, axis=(0, 0, 1), seg=14, rseg=6), M),
              guard_mat, bone)
    P.add(K.transformed(K.cone((0, 0, h1 + 0.01), (0, 0, h1 + 0.04), 0.017, 0.015, segs=8), M), "metal", bone)
    pts, flags = katana_blade(h1 + 0.03, blade_len)
    P.add(K.transformed(K.blade(pts, 0.008, flags, BLADE_ROT), M), blade_mat, bone)


@part("wpn_katana", "weapon", ALL)
def wpn_katana(J, P):
    make_katana(P, J)


@part("sheath_katana", "sheath", ["soul_reaper"])
def sheath_katana(J, P):
    a = Vector((0.235, -0.2, 1.02))
    b = Vector((0.25, 0.36, 0.5))
    P.add(K.cone(a, b, 0.02, 0.017, segs=10, squash=(0.75, 1)), "black", "hips", smooth=True)
    P.add(K.cone(b, b + (b - a).normalized() * 0.02, 0.018, 0.012, segs=10), "metal", "hips")
    P.add(K.torus(a + (b - a) * 0.12, 0.023, 0.005, axis=b - a, seg=10, rseg=4), "cloth_accent", "hips")
    # cord to the belt
    P.add(K.tube_path([a + (b - a) * 0.12, Vector((0.17, -0.12, 0.98)), Vector((0.12, -0.15, 0.99))], 0.006,
                      sides=5), "cloth_accent", "hips")


@part("wpn_cleaver", "weapon", ["soul_reaper"])
def wpn_cleaver(J, P):
    M = wmat(J)
    P.add(K.transformed(K.cone((0, 0, -0.18), (0, 0, 0.12), 0.019, 0.02, segs=8), M), "black", "weapon")
    P.add(K.transformed(K.ellipsoid((0, 0, -0.19), (0.02, 0.02, 0.015), u=8, v=6), M), "metal", "weapon")
    # trailing cloth wrap from the pommel
    P.add(K.transformed(K.tube_path([(0, 0, -0.18), (0.02, 0.05, -0.3), (0.0, 0.08, -0.45), (0.03, 0.1, -0.6)],
                                    [(0.012, 0.004)] * 4, sides=4), M), "cloth_secondary", "weapon")
    # big flat cleaver: wide slab, straight back, slanted tip, square cut-out near the guard
    L, W = 1.25, 0.2
    pts = [(-W * 0.55, 0.12), (-W * 0.55, 0.12 + L - 0.12), (W * 0.45, 0.12 + L), (W * 0.45, 0.16),
           (0.04, 0.16), (0.04, 0.12)]
    flags = [True, True, False, False, False, False]
    P.add(K.transformed(K.blade(pts, 0.014, flags, BLADE_ROT), M), "metal", "weapon")
    # collar where the tang meets the blade
    P.add(K.transformed(K.box((0, 0.02, 0.12), (0.024, 0.08, 0.04)), M), "black", "weapon")


@part("wpn_black_daito", "weapon", ["soul_reaper", "hollow"])
def wpn_black_daito(J, P):
    make_katana(P, J, blade_len=0.85, blade_mat="black", guard="star", handle_mat="black", guard_mat="metal")
    M = wmat(J)
    # short chain from the pommel
    for i in range(6):
        axis = (1, 0, 0) if i % 2 else (0, 1, 0)
        P.add(K.transformed(K.torus((0, 0, -0.15 - i * 0.03), 0.014, 0.004, axis=axis, seg=8, rseg=4), M),
              "metal", "weapon")


@part("wpn_white_katana_ribbon", "weapon", ["soul_reaper"], colors={"metal": "#e9f1fa"})
def wpn_white_katana_ribbon(J, P):
    make_katana(P, J, blade_len=0.75, blade_mat="metal", guard="ring", handle_mat="cloth_secondary")
    M = wmat(J)
    pts = [(0, 0, -0.13)]
    for i in range(1, 12):
        t = i / 11
        pts.append((0.06 * math.sin(t * 6), 0.05 + 0.1 * t, -0.13 - 0.8 * t))
    P.add(K.transformed(K.tube_path(pts, [(0.012, 0.002)] * len(pts), sides=4), M), "cloth_secondary", "weapon")


@part("wpn_nodachi", "weapon", ALL)
def wpn_nodachi(J, P):
    make_katana(P, J, blade_len=1.1, handle=(-0.2, 0.16))


def dual_blade(P, J, bone, flip=False):
    make_katana(P, J, bone=bone, blade_len=0.5, handle=(-0.08, 0.08), flip=flip, guard="round")


@part("wpn_dual_blades", "weapon", ALL)
def wpn_dual_blades(J, P):
    dual_blade(P, J, "weapon")


@part("wpn_dual_blades_offhand", "offhand", ALL)
def wpn_dual_blades_offhand(J, P):
    dual_blade(P, J, "hand.L", flip=True)


@part("wpn_spear", "weapon", ALL)
def wpn_spear(J, P):
    M = wmat(J)
    P.add(K.transformed(K.cone((0, 0, -0.9), (0, 0, 1.05), 0.016, 0.016, segs=8), M), "black", "weapon")
    P.add(K.transformed(K.cone((0, 0, 1.05), (0, 0, 1.12), 0.024, 0.02, segs=8), M), "metal", "weapon")
    pts = [(-0.035, 1.12), (-0.04, 1.2), (0.0, 1.45), (0.04, 1.2), (0.035, 1.12)]
    P.add(K.transformed(K.blade(pts, 0.012, [False, True, True, True, False], BLADE_ROT), M), "metal", "weapon")
    P.add(K.transformed(K.tube_path([(0, 0, 1.07), (0.03, 0.04, 0.95), (0.02, 0.07, 0.85)],
                                    [(0.015, 0.003)] * 3, sides=4), M), "cloth_accent", "weapon")
    P.add(K.transformed(K.cone((0, 0, -0.9), (0, 0, -0.97), 0.018, 0.005, segs=8), M), "metal", "weapon")


@part("wpn_quincy_bow", "weapon", ["quincy"])
def wpn_quincy_bow(J, P):
    M = wmat(J)
    R = 0.5
    pts, rad = [], []
    n = 16
    for i in range(n + 1):
        a = math.radians(-65 + 130 * i / n)
        pts.append((0, R * (1 - math.cos(a)) - 0.02, R * math.sin(a)))
        rad.append(0.018 * (1 - 0.7 * abs(i - n / 2) / (n / 2)) + 0.004)
    # arc bows away from the archer (towards -Y = forward); string near the hand
    pts = [(x, -y, z) for x, y, z in pts]
    P.add(K.transformed(K.tube_path(pts, rad, sides=6), M), "glow", "weapon")
    top, bot = Vector(pts[-1]), Vector(pts[0])
    P.add(K.transformed(K.cone(bot, top, 0.003, 0.003, segs=4), M), "glow", "weapon")
    P.add(K.transformed(K.cone((0, 0, -0.06), (0, 0, 0.06), 0.02, 0.02, segs=8), M), "metal", "weapon")


@part("wpn_glow_saber", "weapon", ["quincy"])
def wpn_glow_saber(J, P):
    M = wmat(J)
    P.add(K.transformed(K.cone((0, 0, -0.09), (0, 0, 0.09), 0.017, 0.017, segs=10), M), "metal", "weapon")
    P.add(K.transformed(K.cone((0, 0, 0.09), (0, 0, 0.11), 0.03, 0.022, segs=10, squash=(1.6, 0.8)), M),
          "metal", "weapon")
    pts = [(-0.014, 0.11), (-0.016, 0.8), (0.0, 0.92), (0.016, 0.8), (0.014, 0.11)]
    P.add(K.transformed(K.blade(pts, 0.006, [False, True, True, True, False], BLADE_ROT), M), "glow", "weapon")


@part("wpn_arrancar_claws", "weapon", ["hollow"])
def wpn_arrancar_claws(J, P):
    for s in ("L", "R"):
        h0, h1 = J["hand." + s]
        d = (h1 - h0).normalized()
        fwd = Vector((0, -1, 0))
        n = d.cross(fwd).normalized()
        for k in (-1, 0, 1):
            base = h0 + d * 0.085 + fwd * (0.022 * k)
            P.add(K.spike(base, d, 0.17, 0.012, n * -0.03, sides=5, segs=4), "mask_bone", "hand." + s)
        P.add(K.ellipsoid(h0 + d * 0.07, (0.03, 0.03, 0.02), K.align_z(d)), "mask_bone", "hand." + s)


@part("wpn_gauntlets", "weapon", ALL)
def wpn_gauntlets(J, P):
    for s in ("L", "R"):
        f0, f1 = J["forearm." + s]
        pcs = [K.capsule(f0.lerp(f1, 0.35), f1, A.ENVELOPE["fore_r"] + 0.018, A.ENVELOPE["wrist_r"] + 0.02)]
        pcs += A.hand_pieces(J, s, inflate=0.012)
        bm = K.remesh(K.union(*pcs), voxel=0.008, target_tris=900, smooth=1)
        P.add(bm, "metal", ["forearm." + s, "hand." + s], smooth=True)
        P.add(K.torus(f0.lerp(f1, 0.4), A.ENVELOPE["fore_r"] + 0.022, 0.007, axis=f1 - f0, seg=14, rseg=5),
              "cloth_accent", "forearm." + s)


# ---------------------------------------------------------------------------
# accessories
# ---------------------------------------------------------------------------
@part("acc_glasses", "accessory", colors={"metal": "#30343a"})
def acc_glasses(J, P):
    pcs = []
    y = -0.142
    for sx in (1, -1):
        pcs.append((K.torus((0.05 * sx, y, 0.135), 0.026, 0.0035, axis=(0, 1, 0), seg=16, rseg=4,
                            squash=(1.15, 0.8)), "metal"))
        pcs.append((K.cone((0.08 * sx, y + 0.005, 0.14), (0.112 * sx, 0.02, 0.145), 0.003, 0.003, segs=4), "metal"))
        pcs.append((K.cone((0.112 * sx, 0.02, 0.145), (0.105 * sx, 0.07, 0.12), 0.003, 0.003, segs=4), "metal"))
    pcs.append((K.cone((-0.02, y, 0.14), (0.02, y, 0.14), 0.0035, 0.0035, segs=4), "metal"))
    head_part(P, J, pcs)


@part("acc_scarf_kenseikan", "accessory", ["soul_reaper"], colors={"cloth_secondary": "#d8e0e6"})
def acc_scarf_kenseikan(J, P):
    n0, n1 = J["neck"]
    z = n0.z + 0.02
    ring = [((0, 0.0, z - 0.03), 0.095, 0.085), ((0, 0.0, z + 0.04), 0.085, 0.075)]
    P.add(K.loft(ring, seg=20, thickness=0.02, offset=1), "cloth_secondary", ["neck", "chest"], smooth=True)
    # long scarf tail down the back
    pts = [(0.02, 0.09, z), (0.05, 0.17, z - 0.15), (0.07, 0.2, z - 0.4), (0.06, 0.2, z - 0.65)]
    P.add(K.tube_path(pts, [(0.05, 0.008), (0.06, 0.006), (0.065, 0.006), (0.07, 0.006)], sides=6),
          "cloth_secondary", ["chest", "spine"], smooth=True)
    # hair ornament tubes clipped to the side of the head
    H = K.head_frame(J)
    for i in range(3):
        bm = K.cone((-0.06 - 0.025 * i, 0.03, 0.29 - 0.01 * i), (-0.11 - 0.025 * i, 0.05, 0.19 - 0.01 * i),
                    0.012, 0.012, segs=8)
        P.add(K.transformed(bm, H), "mask_bone", "head", smooth=True)


@part("acc_lieutenant_badge", "accessory", ["soul_reaper"], colors={"cloth_accent": "#c9b48a"})
def acc_lieutenant_badge(J, P):
    a0, a1 = J["upper_arm.L"]
    c = a0.lerp(a1, 0.5)
    d = (a1 - a0).normalized()
    r = A.ENVELOPE["arm_r"] + 0.03
    P.add(K.cone(c - d * 0.03, c + d * 0.03, r, r, segs=14, cap=False), "cloth_secondary", "upper_arm.L")
    P.add(K.solidify(K.cone(c - d * 0.03, c + d * 0.03, r, r - 0.002, segs=14, cap=False), 0.006),
          "cloth_secondary", "upper_arm.L")
    out = Vector((0, -1, 0))
    plate = K.box(c + out * (r + 0.008), (0.05, 0.01, 0.075), K.align_z(d).to_3x3().to_4x4())
    P.add(plate, "cloth_accent", "upper_arm.L")
    P.add(K.box(c + out * (r + 0.015), (0.02, 0.006, 0.04), K.align_z(d).to_3x3().to_4x4()), "black",
          "upper_arm.L")


@part("acc_quincy_cross_pendant", "accessory", ["quincy"], colors={"metal": "#cfd6de"})
def acc_quincy_cross_pendant(J, P):
    n0, n1 = J["neck"]
    cz = J["chest"][0].z
    pts = []
    for k in range(13):
        a = math.radians(-180 + 360 * k / 12)
        y = -math.cos(a) * 0.09
        z = n0.z - 0.03 - (0.16 if abs(a) < 0.6 else 0.0) * math.cos(a) ** 6
        pts.append((math.sin(a) * 0.08, y - 0.03 * (abs(a) < 1), z))
    P.add(K.tube_path(pts, 0.0035, sides=4, cap=False), "metal", ["neck", "chest"])
    c = Vector((0, -0.165, cz + 0.08))
    P.add(K.box(c, (0.012, 0.01, 0.07)), "metal", "chest")
    P.add(K.box(c + Vector((0, 0, 0.012)), (0.05, 0.01, 0.012)), "metal", "chest")


if __name__ == "__main__":
    want = K.only(sys.argv)
    for name, (fn, slot, races, colors) in REG.items():
        if not want(name):
            continue
        K.reset_scene()
        J = K.make_joints()
        P = K.Part(name, J)
        fn(J, P)
        info = K.export_part(P, J, color_overrides=colors)
        e = {"id": name, "file": name + ".glb", "slot": slot, "races": races,
             "materials": info["materials"], "tris": info["tris"]}
        if colors:
            e["default_colors"] = colors
        K.update_manifest("parts", e)
