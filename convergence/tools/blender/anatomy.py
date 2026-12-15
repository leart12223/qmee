"""Body shapes (male / female) expressed relative to the skeleton joints.
Also used by the outfit builders to make garments that envelop either body."""
import math
from mathutils import Matrix, Vector

import kit_core as K

MALE = dict(chest_rx=0.165, chest_ry=0.11, waist_rx=0.135, waist_ry=0.1, hip_rx=0.15, hip_ry=0.11,
            arm_r=0.056, fore_r=0.047, wrist_r=0.036, thigh_r=0.09, knee_r=0.06, ankle_r=0.04,
            neck_r=0.056, bust=0.0, shoulder_r=0.066, trap=0.07)
FEMALE = dict(chest_rx=0.14, chest_ry=0.095, waist_rx=0.11, waist_ry=0.088, hip_rx=0.16, hip_ry=0.115,
              arm_r=0.046, fore_r=0.04, wrist_r=0.031, thigh_r=0.088, knee_r=0.055, ankle_r=0.035,
              neck_r=0.047, bust=0.058, shoulder_r=0.054, trap=0.055)
ENVELOPE = {k: max(MALE[k], FEMALE[k]) for k in MALE}


def torso_pieces(J, P, inflate=0.0, z_min=None, z_max=None):
    """Pelvis/abdomen/chest ellipsoids. inflate adds to every radius."""
    i = inflate
    out = []
    hips = J["hips"][0]
    sp0, sp1 = J["spine"]
    ch0, ch1 = J["chest"]
    out.append(K.ellipsoid(hips + Vector((0, 0.005, 0.03)), (P["hip_rx"] + i, P["hip_ry"] + i, 0.12 + i)))
    out.append(K.ellipsoid(sp0.lerp(sp1, 0.5), (P["waist_rx"] + i, P["waist_ry"] + i, 0.13 + i)))
    rot = Matrix.Rotation(math.radians(J.get("_hunch", 0)), 4, "X")
    out.append(K.ellipsoid(ch0.lerp(ch1, 0.55), (P["chest_rx"] + i, P["chest_ry"] + i, 0.135 + i), rot))
    # trunk capsule smooths the chest/waist/pelvis transitions
    out.append(K.capsule(hips + Vector((0, 0, 0.06)), ch0.lerp(ch1, 0.5), P["waist_rx"] * 0.95 + i,
                         P["chest_rx"] * 0.85 + i, segs=16))
    # trapezius / shoulder line
    sh = J["upper_arm.L"][0]
    tz = ch0.lerp(ch1, 0.85)
    out.append(K.ellipsoid(tz, (sh.x + 0.01 + i, P["trap"] + i, P["trap"] * 0.9 + i), rot))
    if P["bust"]:
        for sx in (1, -1):
            c = ch0.lerp(ch1, 0.45) + rot @ Vector((0.062 * sx, -P["chest_ry"] + 0.035, 0))
            out.append(K.ellipsoid(c, (P["bust"] + i, P["bust"] + i, P["bust"] * 0.95 + i)))
    return out


def arm_pieces(J, P, side, inflate=0.0, upto="hand"):
    i = inflate
    out = []
    ua0, ua1 = J["upper_arm." + side]
    fa0, fa1 = J["forearm." + side]
    out.append(K.ellipsoid(ua0 + Vector((0, 0, -0.01)), (P["shoulder_r"] + i,) * 3))
    out.append(K.capsule(ua0, ua1, P["arm_r"] + i, P["fore_r"] + i, segs=10))
    if upto in ("forearm", "hand", "fore"):
        out.append(K.capsule(fa0, fa1, P["fore_r"] + i, P["wrist_r"] + i, segs=10))
    return out


def hand_pieces(J, side, inflate=0.0, scale=1.0):
    h0, h1 = J["hand." + side]
    d = (h1 - h0).normalized()
    fwd = Vector((0, -1, 0))
    n = d.cross(fwd).normalized()  # palm normal-ish
    M = Matrix((n, fwd, d)).transposed().to_4x4()
    c = h0 + d * 0.045 * scale
    out = [K.ellipsoid(c, ((0.026 + inflate) * scale, (0.046 + inflate) * scale, (0.062 + inflate) * scale), M)]
    # thumb (mitten)
    t0 = h0 + d * 0.02 * scale + fwd * 0.03 * scale
    t1 = t0 + (d * 0.6 + fwd * 0.4).normalized() * 0.04 * scale
    out.append(K.capsule(t0, t1, 0.017 * scale + inflate, 0.014 * scale + inflate, segs=8))
    return out


def leg_pieces(J, P, side, inflate=0.0, foot=True):
    i = inflate
    out = []
    t0, t1 = J["thigh." + side]
    s0, s1 = J["shin." + side]
    out.append(K.capsule(t0, t1, P["thigh_r"] + i, P["knee_r"] + i, segs=12))
    out.append(K.capsule(s0, s1, P["knee_r"] + i, P["ankle_r"] + i, segs=10))
    # calf
    out.append(K.ellipsoid(s0.lerp(s1, 0.3) + Vector((0, 0.012, 0)),
                           (P["knee_r"] + 0.004 + i, P["knee_r"] + 0.008 + i, 0.11 + i)))
    if foot:
        out += foot_pieces(J, side, i)
    return out


def foot_pieces(J, side, inflate=0.0):
    a = J["foot." + side][0]
    sc = J.get("_scale", 1.0)
    c = Vector((a.x, -0.04 * sc, 0.042 * sc))
    return [K.ellipsoid(c, (0.045 * sc + inflate, 0.105 * sc + inflate, 0.042 * sc + inflate))]


def neck_piece(J, P, inflate=0.0):
    n0, n1 = J["neck"]
    return K.capsule(n0 - (n1 - n0) * 0.3, n1 + (n1 - n0) * 0.3, P["neck_r"] + inflate, P["neck_r"] + inflate)


# head-local shapes (origin at head base, face towards -Y)
CRANIUM = ((0, 0.0, 0.16), (0.11, 0.126, 0.138))
JAW = ((0, -0.026, 0.085), (0.078, 0.088, 0.075))


def head_pieces(J, female=False, inflate=0.0):
    H = K.head_frame(J)
    i = inflate
    out = []
    c, r = CRANIUM
    out.append(K.transformed(K.ellipsoid(c, (r[0] + i, r[1] + i, r[2] + i), u=20, v=14), H))
    c, r = JAW
    jr = (r[0] * (0.92 if female else 1.0) + i, r[1] + i, r[2] + i)
    out.append(K.transformed(K.ellipsoid(c, jr, u=16, v=10), H))
    if not inflate:
        # nose
        out.append(K.transformed(K.ellipsoid((0, -0.118, 0.108), (0.008, 0.011, 0.016)), H))
        # ears
        for sx in (1, -1):
            out.append(K.transformed(K.ellipsoid((0.108 * sx, 0.005, 0.13), (0.014, 0.026, 0.036)), H))
    return out


def body_union(J, P, female=False):
    pieces = torso_pieces(J, P) + [neck_piece(J, P)] + head_pieces(J, female)
    for s in ("L", "R"):
        pieces += arm_pieces(J, P, s) + hand_pieces(J, s) + leg_pieces(J, P, s)
    return K.union(*pieces)
