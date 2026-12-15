"""Outfit parts. Garments are built as solids around an envelope of both body types
(male/female), voxel-remeshed into one clean surface, and auto-skinned to the skeleton.
Open coats are made as double-sided shells (outer + lining) with cut planes."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402,F401
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

import kit_core as K  # noqa: E402
import anatomy as A  # noqa: E402

E = A.ENVELOPE
RACES_ALL = ["soul_reaper", "quincy", "hollow"]


# ---------------------------------------------------------------------------
# garment building blocks
# ---------------------------------------------------------------------------
def torso_solid(J, inf, z_lo, arms="upper", arm_inf=None, collar=0.0, extra=()):
    pcs = A.torso_pieces(J, E, inf)
    ai = inf if arm_inf is None else arm_inf
    if arms:
        for s in ("L", "R"):
            pcs += A.arm_pieces(J, E, s, ai, upto=arms)
    if collar:
        n0, n1 = J["neck"]
        pcs.append(K.cone(n0 - Vector((0, 0, 0.05)), n1 + Vector((0, 0, collar)),
                          E["neck_r"] + inf + 0.005, E["neck_r"] + inf + 0.012, segs=16))
    pcs += list(extra)
    bm = K.remesh(K.union(*pcs), voxel=0.01, target_tris=1900, smooth=2)
    K.bisect_keep(bm, (0, 0, z_lo), (0, 0, -1), fill=True)
    return bm


def legs_solid(J, inf, z_top, bottom_r, z_bot=0.12, flare_x=0.0, extra=()):
    hips = J["hips"][0]
    pcs = [K.ellipsoid(hips + Vector((0, 0.005, 0.03)), (E["hip_rx"] + inf, E["hip_ry"] + inf, 0.13 + inf))]
    for sx, s in ((1, "L"), (-1, "R")):
        t0 = J["thigh." + s][0]
        top = Vector((t0.x, 0, z_top - 0.05))
        bot = Vector((t0.x + flare_x * sx, 0, z_bot))
        pcs.append(K.cone(top, bot, E["thigh_r"] + inf, bottom_r, segs=16))
    pcs += list(extra)
    bm = K.remesh(K.union(*pcs), voxel=0.01, target_tris=1700, smooth=2)
    K.bisect_keep(bm, (0, 0, z_top), (0, 0, 1), fill=True)
    K.bisect_keep(bm, (0, 0, z_bot + 0.003), (0, 0, -1), fill=True)
    return bm


def skirt_cone(z_top, z_bot, r_top, r_bot, squash=0.72):
    return K.cone((0, 0.01, z_top), (0, 0.02, z_bot), r_top, r_bot, segs=24, squash=(1, squash))


def surface_pair(bm, thick=0.008):
    """outer surface (as is) + inner lining (shrunk along normals, flipped)."""
    inner = bm.copy()
    inner.normal_update()
    for v in inner.verts:
        v.co -= v.normal * thick
    for f in inner.faces:
        f.normal_flip()
    return bm, inner


def cut(bm, planes):
    for co, no in planes:
        K.bisect_keep(bm, co, no, fill=False)
    return bm


def open_shell(solid, planes_left, common=(), thick=0.008):
    """Split a closed solid into a left and mirrored right half with a front opening.
    Returns (outer_list, inner_list)."""
    outer, inner = surface_pair(solid, thick)
    res_o, res_i = [], []
    for src, res in ((outer, res_o), (inner, res_i)):
        half = cut(src.copy(), list(planes_left) + list(common))
        res.append(half)
        res.append(K.mirror_x(half))
        src.free()
    return res_o, res_i


def front_gap_plane(x_front, z_ref, tilt_back=0.25, tilt_z=0.15):
    """Plane that removes the region near the front centre-line (and the other half) for the
    left (+X) coat half. Opening half-width at the front is x_front at height z_ref and grows
    downwards with tilt_z."""
    n = Vector((-1, -tilt_back, -tilt_z)).normalized()
    return ((x_front, -0.2, z_ref), tuple(n))


def measure(surf, z, y=0.0):
    hx, _ = surf.hit((3, y, z), (-1, 0, 0))
    hy, _ = surf.hit((0, -3, z), (0, 1, 0))
    hb, _ = surf.hit((0, 3, z), (0, -1, 0))
    return (hx.x if hx else 0.2, -hy.y if hy else 0.15, hb.y if hb else 0.15)


def band(surf, z0, z1, pad=0.012, thick=0.014, seg=28):
    rings = []
    for z in (z0, z1):
        rx, fy, by = measure(surf, z)
        ry = (fy + by) / 2
        rings.append(((0, (by - fy) / 2, z), rx + pad, ry + pad))
    return K.loft(rings, seg=seg, thickness=thick, offset=1)


def wide_sleeve(J, side, length=0.72, width=0.2, droop=0.1, start_r=0.085):
    return K.arm_loft(J, side, [(0.0, start_r, start_r, 0.0), (0.2, start_r + 0.01, start_r + 0.03, 0.02),
                               (0.45, 0.1, width, droop), (length, 0.1, width, droop)], thickness=0.012)


def tube_sleeve(J, side, t0=0.0, t1=0.95, r0=0.08, r1=0.06, flare=0.0):
    rings = [(t0, r0, r0, 0.0), ((t0 + t1) / 2, (r0 + r1) / 2, (r0 + r1) / 2, 0.0),
             (t1, r1 + flare, r1 + flare, flare * 0.5)]
    return K.arm_loft(J, side, rings, thickness=0.01)


def tabi(J, inf=0.01, top=0.2):
    pcs = []
    for s in ("L", "R"):
        pcs += A.foot_pieces(J, s, inf)
        s0, s1 = J["shin." + s]
        pcs.append(K.capsule(s1, Vector((s1.x, 0, top)), E["ankle_r"] + inf, E["ankle_r"] + inf + 0.006))
    bm = K.remesh(K.union(*pcs), voxel=0.008, target_tris=700, smooth=1)
    K.bisect_keep(bm, (0, 0, top), (0, 0, 1), fill=True)
    return bm


def boots(J, inf=0.014, top=0.4):
    pcs = []
    for s in ("L", "R"):
        pcs += A.foot_pieces(J, s, inf)
        s0, s1 = J["shin." + s]
        pcs.append(K.cone(s1 - Vector((0, 0, 0.04)), s0.lerp(s1, 0.15), E["ankle_r"] + inf + 0.004,
                          E["knee_r"] + inf + 0.006, segs=12))
    bm = K.remesh(K.union(*pcs), voxel=0.008, target_tris=900, smooth=1)
    K.bisect_keep(bm, (0, 0, top), (0, 0, 1), fill=True)
    return bm


def sandals(J):
    out = []
    for s in ("L", "R"):
        a = J["foot." + s][0]
        out.append(K.box((a.x, -0.04, 0.003), (0.1, 0.235, 0.012)))
        out.append(K.box((a.x, -0.115, 0.035), (0.012, 0.03, 0.05)))  # thong strap
    return K.union(*out)


def shoes(J):
    pcs = []
    for s in ("L", "R"):
        pcs += A.foot_pieces(J, s, 0.016)
    bm = K.remesh(K.union(*pcs), voxel=0.008, target_tris=600, smooth=1)
    K.bisect_keep(bm, (0, 0, 0.085), (0, 0, 1), fill=True)
    return bm


def v_collar(surf, top_z, bot_z, w=0.026, spread=0.065, view="front"):
    pcs = []
    for sx in (1, -1):
        path = [(spread * sx, top_z), (spread * 0.55 * sx, top_z - 0.08), (0.0, bot_z)]
        pcs.append(K.ribbon(surf, path, w, view, lift=0.004, thick=0.006))
    # collar continues behind the neck
    path = [(-spread, top_z), (0, top_z + 0.01), (spread, top_z)]
    pcs.append(K.ribbon(surf, path, w, "back", lift=0.004, thick=0.006))
    return pcs


def cross_decal(surf, cx, cz, size, w, view="front"):
    a = K.ribbon(surf, [(cx, cz - size), (cx, cz + size)], w, view, thick=0.004)
    b = K.ribbon(surf, [(cx - size * 0.7, cz + size * 0.25), (cx + size * 0.7, cz + size * 0.25)], w,
                 view, thick=0.004)
    return [a, b]


def chest_z(J):
    return J["chest"][0].z


# ---------------------------------------------------------------------------
# outfits
# ---------------------------------------------------------------------------
def outfit_shihakusho(J, P):
    hz = J["hips"][0].z
    kos = torso_solid(J, 0.02, hz - 0.08, arms="upper")
    surf = K.Surface(kos)
    P.add(kos, "cloth_primary", smooth=True)
    for s in ("L", "R"):
        P.add(wide_sleeve(J, s), "cloth_primary", smooth=True)
    for pc in v_collar(surf, chest_z(J) + 0.25, chest_z(J) + 0.02):
        P.add(pc, "cloth_secondary")
    hak = legs_solid(J, 0.035, hz + 0.07, 0.19, z_bot=0.11, flare_x=0.06)
    P.add(hak, "cloth_primary", smooth=True)
    hsurf = K.Surface(hak)
    P.add(band(hsurf, hz + 0.0, hz + 0.065, pad=0.006), "cloth_secondary", ["hips", "spine"])
    P.add(tabi(J), "cloth_secondary", smooth=True)
    P.add(sandals(J), "black")


def outfit_captain_haori(J, P):
    hz = J["hips"][0].z
    solid = torso_solid(J, 0.05, 0.4, arms="upper", arm_inf=0.045,
                        extra=[skirt_cone(hz + 0.12, 0.42, 0.22, 0.34)])
    planes = [front_gap_plane(0.06, hz + 0.3, tilt_back=0.2, tilt_z=0.12)]
    outer, inner = open_shell(solid, planes, common=[((0, 0, 0.42), (0, 0, -1))])
    for b in outer + inner:
        P.add(b, "cloth_secondary", smooth=True)
    for s in ("L", "R"):
        P.add(K.arm_loft(J, s, [(0.0, 0.1, 0.1, 0.0), (0.25, 0.11, 0.16, 0.04),
                                (0.5, 0.11, 0.24, 0.12)], thickness=0.012), "cloth_secondary", smooth=True)


def outfit_long_coat(J, P):
    hz = J["hips"][0].z
    solid = torso_solid(J, 0.045, 0.1, arms="fore", arm_inf=0.03, collar=0.06,
                        extra=[skirt_cone(hz + 0.1, 0.1, 0.21, 0.42, squash=0.8)])
    planes = [front_gap_plane(0.02, hz + 0.15, tilt_back=0.3, tilt_z=0.16)]
    outer, inner = open_shell(solid, planes, common=[((0, 0, 0.1), (0, 0, -1))])
    for b in outer:
        P.add(b, "cloth_primary", smooth=True)
    for b in inner:
        P.add(b, "cloth_accent", smooth=True)
    # flared cuffs
    for s in ("L", "R"):
        P.add(tube_sleeve(J, s, 0.8, 1.0, 0.07, 0.07, flare=0.03), "cloth_primary")
    # under layer: fitted top + slim hakama trousers
    P.add(legs_solid(J, 0.025, hz + 0.07, 0.1, z_bot=0.11, flare_x=0.02), "cloth_primary", smooth=True)
    P.add(boots(J), "black", smooth=True)
    srf = K.Surface(outer[0])
    P.add(band(K.Surface(torso_solid(J, 0.03, hz - 0.05, arms=None)), hz + 0.02, hz + 0.06, pad=0.004,
               thick=0.01), "black", ["hips", "spine"])
    del srf


def outfit_quincy_uniform(J, P):
    hz = J["hips"][0].z
    solid = torso_solid(J, 0.03, 0.45, arms="fore", arm_inf=0.025, collar=0.075,
                        extra=[skirt_cone(hz + 0.05, 0.45, 0.19, 0.3, squash=0.8)])
    planes = [((0.015, -0.2, hz - 0.02), tuple(Vector((-1, -0.25, -1.2)).normalized()))]
    outer, inner = open_shell(solid, planes, common=[((0, 0, 0.46), (0, 0, -1))])
    for b in outer + inner:
        P.add(b, "cloth_primary", smooth=True)
    srf = K.Surface(outer[0])
    cz = chest_z(J)
    # blue cross accents: chest + front placket line
    for pc in cross_decal(srf, 0.07, cz + 0.12, 0.035, 0.012):
        P.add(pc, "cloth_accent")
    P.add(K.ribbon(srf, [(0.0, cz + 0.3), (0.0, hz)], 0.014, thick=0.004), "cloth_accent")
    # cuffs + belt
    for s in ("L", "R"):
        P.add(tube_sleeve(J, s, 0.88, 0.97, 0.06, 0.062), "cloth_accent")
    P.add(band(K.Surface(solid_for_belt(J)), hz + 0.02, hz + 0.06, pad=0.012, thick=0.01), "cloth_accent",
          ["hips", "spine"])
    P.add(legs_solid(J, 0.02, hz + 0.07, 0.07, z_bot=0.2), "cloth_primary", smooth=True)
    P.add(boots(J, top=0.34), "cloth_secondary", smooth=True)


def solid_for_belt(J):
    return torso_solid(J, 0.03, J["hips"][0].z - 0.05, arms=None)


def outfit_quincy_sternritter(J, P):
    hz = J["hips"][0].z
    # fitted uniform underneath
    top = torso_solid(J, 0.022, hz - 0.12, arms="fore", collar=0.05)
    P.add(top, "cloth_primary", smooth=True)
    P.add(legs_solid(J, 0.02, hz + 0.05, 0.075, z_bot=0.2), "cloth_primary", smooth=True)
    P.add(boots(J, top=0.4), "black", smooth=True)
    P.add(band(K.Surface(top), hz - 0.06, hz - 0.01, pad=0.012, thick=0.01), "black", ["hips", "spine"])
    tsrf = K.Surface(top)
    cz = chest_z(J)
    for pc in cross_decal(tsrf, 0.0, cz + 0.1, 0.045, 0.014):
        P.add(pc, "black")
    # long cloak from the shoulders, open at the front
    sh = J["upper_arm.L"][0]
    cloak_core = [K.ellipsoid((0, 0.0, cz + 0.17), (sh.x + 0.13, 0.17, 0.11)),
                  K.cone((0, 0.02, cz + 0.17), (0, 0.04, 0.22), 0.29, 0.42, segs=24, squash=(1, 0.62))]
    solid = K.remesh(K.union(*cloak_core), voxel=0.012, target_tris=1800, smooth=2)
    planes = [((0.13, -0.3, 1.0), (-1.0, 0.0, 0.0))]
    outer, inner = open_shell(solid, planes, common=[((0, 0, 0.22), (0, 0, -1))], thick=0.01)
    for b in outer:
        P.add(b, "cloth_secondary", smooth=True)
    for b in inner:
        P.add(b, "black", smooth=True)
    # hood resting on the back
    P.add(K.ellipsoid((0, 0.16, cz + 0.22), (0.13, 0.07, 0.07)), "cloth_secondary", ["chest", "neck"],
          smooth=True)


def outfit_arrancar(J, P, open_front=False):
    hz = J["hips"][0].z
    cz = chest_z(J)
    jacket = torso_solid(J, 0.026, hz - 0.12, arms="fore", arm_inf=0.024, collar=0.07 if not open_front else 0.0)
    if open_front:
        planes = [((0.035, -0.2, cz + 0.2), tuple(Vector((-1, -0.2, -0.55)).normalized()))]
        outer, inner = open_shell(jacket, planes, common=[((0, 0, hz + 0.08), (0, 0, -1))])
        for b in outer + inner:
            P.add(b, "cloth_primary", smooth=True)
        # bare-midriff hollow hole
        body = K.Surface(K.union(*A.torso_pieces(J, E)))
        hz2 = J["spine"][0].lerp(J["spine"][1], 0.6).z
        ring = [(0.04 * math.cos(a * math.pi / 8), hz2 + 0.04 * math.sin(a * math.pi / 8)) for a in range(16)]
        P.add(K.decal_poly(body, ring, lift=0.01, thick=0.006), "black", "spine")
        P.add(K.loft([((0, 0, hz + 0.13), E["waist_rx"] + 0.02, E["waist_ry"] + 0.02),
                      ((0, 0, hz + 0.17), E["waist_rx"] + 0.015, E["waist_ry"] + 0.015)],
                     thickness=0.01, seg=24), "black", ["spine", "hips"])
    else:
        P.add(jacket, "cloth_primary", smooth=True)
        srf = K.Surface(jacket)
        for pc in v_collar(srf, cz + 0.25, cz + 0.1, w=0.02, spread=0.06):
            P.add(pc, "black")
    for s in ("L", "R"):
        P.add(tube_sleeve(J, s, 0.75, 0.98, 0.07, 0.075, flare=0.015), "cloth_primary")
    hak = legs_solid(J, 0.035, hz + 0.09, 0.17, z_bot=0.11, flare_x=0.05)
    P.add(hak, "cloth_primary", smooth=True)
    # black sash with hanging ends
    P.add(band(K.Surface(hak), hz + 0.02, hz + 0.09, pad=0.008, thick=0.014), "black", ["hips", "spine"])
    P.add(K.box((0.1, -0.16, hz - 0.08), (0.05, 0.012, 0.22)), "black", ["hips", "thigh.L"])
    P.add(tabi(J), "black", smooth=True)


def outfit_arrancar_open(J, P):
    outfit_arrancar(J, P, open_front=True)


def outfit_casual(J, P):
    hz = J["hips"][0].z
    cz = chest_z(J)
    shirt = torso_solid(J, 0.018, hz - 0.06, arms="upper", collar=0.03)
    P.add(shirt, "cloth_secondary", smooth=True)
    ssrf = K.Surface(shirt)
    # tie
    P.add(K.decal_poly(ssrf, [(0, cz + 0.25), (0.02, cz + 0.23), (0.03, cz + 0.02), (0, cz - 0.03),
                              (-0.03, cz + 0.02), (-0.02, cz + 0.23)], lift=0.006, thick=0.006),
          "cloth_accent", ["chest", "spine"])
    # open blazer
    blazer = torso_solid(J, 0.04, hz - 0.12, arms="fore", arm_inf=0.032)
    planes = [((0.05, -0.2, cz + 0.2), tuple(Vector((-1, -0.25, -0.35)).normalized()))]
    outer, inner = open_shell(blazer, planes)
    for b in outer + inner:
        P.add(b, "cloth_primary", smooth=True)
    P.add(legs_solid(J, 0.022, hz + 0.06, 0.068, z_bot=0.09), "cloth_primary", smooth=True)
    P.add(shoes(J), "black", smooth=True)


OUTFITS = {
    "outfit_shihakusho": (outfit_shihakusho, ["soul_reaper"], {}),
    "outfit_captain_haori": (outfit_captain_haori, ["soul_reaper"], {}),
    "outfit_long_coat": (outfit_long_coat, ["soul_reaper", "hollow"], {}),
    "outfit_quincy_uniform": (outfit_quincy_uniform, ["quincy"],
                              {"cloth_primary": "#f2f2f0", "cloth_accent": "#2f6fd6",
                               "cloth_secondary": "#1a1a1a"}),
    "outfit_quincy_sternritter": (outfit_quincy_sternritter, ["quincy"],
                                  {"cloth_primary": "#eeeeea", "cloth_secondary": "#f8f8f6"}),
    "outfit_arrancar": (outfit_arrancar, ["hollow"], {"cloth_primary": "#f4f4f0"}),
    "outfit_arrancar_open": (outfit_arrancar_open, ["hollow"], {"cloth_primary": "#f4f4f0"}),
    "outfit_casual": (outfit_casual, RACES_ALL, {"cloth_primary": "#3a3f4a", "cloth_accent": "#b02030"}),
}

if __name__ == "__main__":
    want = K.only(sys.argv)
    for name, (fn, races, colors) in OUTFITS.items():
        if not want(name):
            continue
        K.reset_scene()
        J = K.make_joints()
        P = K.Part(name, J)
        fn(J, P)
        info = K.export_part(P, J, color_overrides=colors)
        K.update_manifest("parts", {"id": name, "file": name + ".glb", "slot": "outfit", "races": races,
                                    "materials": info["materials"], "tris": info["tris"],
                                    "default_colors": colors})
