"""Anatomy SDFs (body, head, hand) and the shared skin-weight field for the v2 kit."""
import math

import numpy as np

import core as K
import sdf as S
from sdf import Ellipsoid, RoundCone, Box, Plane, Scene, Chain, frame_from_axis

V3 = K.V3


def lerp(a, b, t):
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def mx(p):
    p = np.array(p, dtype=np.float64)
    p[0] *= -1
    return p


def both(scene, make, k):
    """Add a primitive for the left side and its mirror for the right side."""
    for sx in (1, -1):
        scene.add(make(sx), k)


def E_axis(c, radii, axis, hint=(0, -1, 0)):
    return Ellipsoid(c, radii, frame_from_axis(axis, hint))


# =====================================================================================
# body (torso, neck, arms to wrist, legs, feet). Head and hands are separate meshes.
# =====================================================================================
def body_scene(sex="m"):
    f = sex == "f"
    sc = Scene()
    J = K.J()
    jp = lambda b, e=0: np.array(J[b][e])
    # ---------------- torso ----------------
    sc.add(Ellipsoid((0, 0.010, 0.968), (0.132 if f else 0.120, 0.094 if f else 0.088, 0.098)), 0)
    sc.add(RoundCone((0, -0.004, 0.99), (0, -0.002, 1.17 if f else 1.20), 0.106 if f else 0.114,
                     0.096 if f else 0.120, squash=(1.0, 0.78)), 0.05)
    if not f:  # obliques: straight male flank, no waist pinch
        both(sc, lambda sx: Ellipsoid((0.088 * sx, 0.004, 1.10), (0.048, 0.07, 0.11)), 0.05)
    sc.add(Ellipsoid((0, 0.006, 1.300 if f else 1.29), (0.120 if f else 0.140, 0.092 if f else 0.100, 0.160 if f else 0.172)), 0.05)
    # upper chest / shoulder girdle mass (V-taper)
    sc.add(Ellipsoid((0, 0.012, 1.398), (0.140 if f else 0.172, 0.080, 0.068)), 0.04)
    if f:
        both(sc, lambda sx: Ellipsoid((0.056 * sx, -0.066, 1.318), (0.058, 0.052, 0.054),
                                      S.rot_xyz(-12, 0, 0)), 0.022)
    else:
        both(sc, lambda sx: Ellipsoid((0.064 * sx, -0.056, 1.338), (0.072, 0.036, 0.052),
                                      S.rot_xyz(0, 8 * sx, 0)), 0.022)
        # abdominal plane hint
        sc.add(Ellipsoid((0, -0.07, 1.14), (0.075, 0.03, 0.10)), 0.04)
    # lats / back
    both(sc, lambda sx: Ellipsoid((0.088 * sx if f else 0.104 * sx, 0.030, 1.29),
                                  (0.05 if f else 0.062, 0.062, 0.12)), 0.04)
    # shoulder blades
    both(sc, lambda sx: Ellipsoid((0.07 * sx, 0.068, 1.35), (0.055, 0.03, 0.07)), 0.03)
    # trapezius slope neck -> acromion
    both(sc, lambda sx: RoundCone((0, 0.028, 1.50), (0.150 * sx, 0.012, 1.448),
                                  0.040 if f else 0.054, 0.028), 0.035)
    # deltoids (cap over the shoulder joint, long axis following the arm)
    for sx in (1, -1):
        s = jp("upper_arm.L" if sx > 0 else "upper_arm.R")
        e = jp("forearm.L" if sx > 0 else "forearm.R")
        d = (e - s) / np.linalg.norm(e - s)
        ax = (d + np.array([0, 0, -1.0])) * 0.5
        sc.add(E_axis(s + np.array([0.010 * sx, 0.002, 0.010]) + d * 0.012,
                      (0.046 if f else 0.060, 0.052 if f else 0.064, 0.068 if f else 0.082), ax), 0.03)
    # clavicles (thin ridge)
    both(sc, lambda sx: RoundCone((0.024 * sx, -0.046, 1.452), (0.140 * sx, -0.022, 1.468),
                                  0.011, 0.010), 0.03)
    # neck + sternocleidomastoid
    sc.add(RoundCone((0, 0.016, 1.43), (0, 0.010, 1.615), 0.050 if f else 0.060,
                     0.040 if f else 0.050, squash=(1.0, 0.95)), 0.035)
    both(sc, lambda sx: RoundCone((0.040 * sx, 0.016, 1.585), (0.012 * sx, -0.034, 1.462),
                                  0.010 if f else 0.0125, 0.009 if f else 0.011), 0.02)
    # glutes / hips
    both(sc, lambda sx: Ellipsoid((0.064 * sx if f else 0.058 * sx, 0.056, 0.918), (0.078 if f else 0.066, 0.062 if f else 0.056,
                                                                 0.085 if f else 0.074)), 0.03)
    if f:
        both(sc, lambda sx: Ellipsoid((0.112 * sx, 0.004, 0.925), (0.05, 0.07, 0.10)), 0.04)
    # ---------------- arms ----------------
    for side, sx in (("L", 1), ("R", -1)):
        s, e = jp("upper_arm." + side), jp("forearm." + side)
        w = jp("hand." + side)
        d = (e - s) / np.linalg.norm(e - s)
        sc_r = 0.86 if f else 1.0
        sc.add(RoundCone(s - d * 0.01, e, 0.048 * sc_r, 0.036 * sc_r), 0.03)
        # biceps (front, -Y) and triceps (back)
        sc.add(E_axis(lerp(s, e, 0.52) + np.array([0, -0.013, 0]),
                      (0.030 * sc_r, 0.028 * sc_r, 0.085), d), 0.025)
        sc.add(E_axis(lerp(s, e, 0.40) + np.array([0, 0.014, 0]) + np.array([0, 0, 0.004]),
                      (0.032 * sc_r, 0.030 * sc_r, 0.095), d), 0.025)
        # elbow
        sc.add(Ellipsoid(e + np.array([0, 0.012, 0]), (0.030 * sc_r, 0.030 * sc_r, 0.030 * sc_r)), 0.02)
        # forearm (flattened front-back toward the wrist)
        sc.add(RoundCone(e, w + d * 0.004, 0.035 * sc_r, 0.0225 * sc_r, squash=(1.0, 0.78)), 0.02)
        up = np.array([-d[2] * sx * -1, 0, d[0] * sx]) if False else None
        # brachioradialis bulge (top/outside of forearm near the elbow)
        perp_up = np.array([0.643 * sx, 0, 0.766])
        sc.add(E_axis(lerp(e, w, 0.24) + perp_up * 0.010, (0.034 * sc_r, 0.030 * sc_r, 0.080), d), 0.03)
    # ---------------- legs ----------------
    for side, sx in (("L", 1), ("R", -1)):
        h, kn, an = jp("thigh." + side), jp("shin." + side), jp("foot." + side)
        toe = jp("foot." + side, 1)
        tr = 1.0 if not f else 1.02
        sc.add(RoundCone(h + np.array([(0.008 if f else 0.0) * sx, 0, 0.03]), kn, 0.088 if f else 0.079, 0.050), 0.04)
        sc.add(Ellipsoid(lerp(h, kn, 0.45) + np.array([0.008 * sx, -0.024, 0]),
                         (0.055 * tr, 0.048, 0.15)), 0.04)          # quadriceps
        sc.add(Ellipsoid(lerp(h, kn, 0.25) + np.array([-0.028 * sx, 0.004, 0]),
                         (0.05 * tr, 0.052, 0.12)), 0.04)            # adductors
        sc.add(Ellipsoid(lerp(h, kn, 0.40) + np.array([0, 0.022, 0]),
                         (0.05, 0.045, 0.15)), 0.04)                 # hamstrings
        sc.add(Ellipsoid(kn + np.array([0, -0.030, 0.008]), (0.030, 0.022, 0.032)), 0.02)  # patella
        sc.add(Ellipsoid(kn + np.array([0, 0.010, 0]), (0.046, 0.044, 0.05)), 0.03)
        cr = 0.92 if f else 1.0
        sc.add(Ellipsoid(lerp(kn, an, 0.28) + np.array([0.004 * sx, 0.022, 0]),
                         (0.046 * cr, 0.044 * cr, 0.115)), 0.03)    # calf
        sc.add(Ellipsoid(lerp(kn, an, 0.33) + np.array([-0.012 * sx, 0.018, -0.01]),
                         (0.036 * cr, 0.036 * cr, 0.10)), 0.03)     # medial calf
        sc.add(RoundCone(kn, an + np.array([0, 0, 0.005]), 0.046, 0.026), 0.03)
        sc.add(Ellipsoid(an + np.array([0, 0.004, -0.005]), (0.032, 0.033, 0.03)), 0.02)
        # foot
        heel = an + np.array([0, 0.035, -0.050])
        ball = toe + np.array([0, 0.025, 0.004])
        sc.add(RoundCone(heel, ball, 0.030, 0.026, squash=(1.35, 0.85), orient=(0, 0, 1)), 0.025)
        sc.add(RoundCone(an, ball + np.array([0, 0, 0.008]), 0.030, 0.022, squash=(1.3, 0.9),
                         orient=(0, 0, 1)), 0.03)
        sc.add(Ellipsoid(toe + np.array([0, -0.018, 0.0]), (0.040, 0.032, 0.018)), 0.02)
    # flat soles
    sc.inter(Plane((0, 0, 0.002), (0, 0, -1)), 0.006)
    return sc


# =====================================================================================
# head (anime proportions: large cranium, flat face, small pointed chin)
# =====================================================================================
FACE_BOX = (-0.065, 0.065, 1.570, 1.700)   # x0, x1, z0, z1 of the face texture (front projection)


def head_scene(sex="m"):
    f = sex == "f"
    sc = Scene()
    sc.add(Ellipsoid((0, 0.012, 1.680), (0.084 if f else 0.086, 0.097, 0.098)), 0)
    # lower face mass
    sc.add(Ellipsoid((0, -0.020, 1.624), (0.058 if f else 0.062, 0.066, 0.060)), 0.03)
    # cheekbones
    both(sc, lambda sx: Ellipsoid((0.048 * sx, -0.040, 1.632), (0.03, 0.03, 0.034)), 0.02)
    # jaw line chin -> gonion
    gx = 0.047 if f else 0.052
    gz = 1.598 if f else 1.594
    chin = np.array([0, -0.064, 1.548 if f else 1.545])
    both(sc, lambda sx: RoundCone(chin, (gx * sx, 0.004, gz), 0.009 if f else 0.011, 0.022), 0.02)
    sc.add(Ellipsoid(chin + np.array([0, 0.004, 0.004]), (0.011 if f else 0.014, 0.014, 0.012)), 0.012)
    # flat anime face plane
    sc.inter(Plane((0, -0.0825, 0), (0, -1, 0)), 0.018)
    # nose (small, sharp)
    sc.add(RoundCone((0, -0.079, 1.648), (0, -0.0925, 1.614), 0.0035, 0.0058 if not f else 0.0048), 0.012)
    # upper-lip / mouth plane
    sc.add(Ellipsoid((0, -0.077, 1.586), (0.017, 0.008, 0.007)), 0.008)
    # brow ridge (very soft)
    sc.add(Ellipsoid((0, -0.064, 1.672), (0.062, 0.022, 0.016)), 0.02)
    # ears
    for sx in (1, -1):
        sc.add(Ellipsoid((0.080 * sx, 0.016, 1.636), (0.010, 0.020, 0.029),
                         S.rot_xyz(-12, 18 * sx, 0)), 0.006)
        sc.sub(Ellipsoid((0.088 * sx, 0.012, 1.636), (0.004, 0.012, 0.018),
                         S.rot_xyz(-12, 18 * sx, 0)), 0.004)
    # neck stub so the jaw underside meets the body neck cleanly
    sc.add(RoundCone((0, 0.012, 1.56), (0, 0.014, 1.64), 0.040 if f else 0.046, 0.044), 0.02)
    sc.inter(Plane((0, 0, 1.556), (0, 0, -1)), 0.0)
    return sc


def body_protect(P):
    """Decimation protection: denser mesh around joints."""
    J = K.J()
    w = np.zeros(len(P)) + 0.15
    for b in ("forearm.L", "forearm.R", "shin.L", "shin.R", "upper_arm.L", "upper_arm.R",
              "hand.L", "hand.R", "foot.L", "foot.R", "thigh.L", "thigh.R", "neck"):
        c = np.array(J[b][0])
        r = 0.07 if b.startswith(("upper", "thigh")) else 0.05
        w = np.maximum(w, np.exp(-(np.linalg.norm(P - c, axis=1) / r) ** 2))
    return w


def face_proxy_normals(P, sex="m"):
    """Normals of the proxy ellipsoid used for clean anime face shading."""
    c = np.array([0, 0.03, 1.646])
    r = np.array([0.088, 0.125, 0.11])
    g = (P - c) / (r * r)
    return g / np.linalg.norm(g, axis=1, keepdims=True)


def face_mask(P):
    """1 on the face front and sides, falling to 0 toward the back / top / under the chin.
    Used as the Data Transfer mix weight for the proxy-ellipsoid normals."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    a = np.clip((0.035 - y) / 0.06, 0, 1)
    c = np.clip((1.735 - z) / 0.04, 0, 1)
    d = np.clip((z - 1.535) / 0.012, 0, 1)
    return a * c * d


# =====================================================================================
# hand (canonical RIGHT hand: +X knuckles, +Y thumb, +Z back of hand; closed grip around
# a handle along +Y through K.GRIP_CANON)
# =====================================================================================
FINGERS = {
    # name: knuckle (x, y), lengths, radius, flex (mcp, pip, dip) deg, splay deg
    "index": ((0.084, -0.026 + 0.052), (0.040, 0.025, 0.020), 0.0085, (68, 92, 50), 4),
    "middle": ((0.087, 0.009), (0.044, 0.028, 0.021), 0.0088, (72, 94, 50), 0),
    "ring": ((0.083, -0.009), (0.041, 0.026, 0.020), 0.0083, (76, 94, 50), -3),
    "pinky": ((0.075, -0.026), (0.032, 0.020, 0.018), 0.0072, (80, 92, 48), -7),
}


def _finger_pts(knuck, lens, flex, splay, zk=0.002):
    a = 0.0
    p = np.array([knuck[0], knuck[1], zk])
    pts = [p.copy()]
    sp = math.radians(splay)
    for L, fl in zip(lens, flex):
        a += math.radians(fl)
        d = np.array([math.cos(a) * math.cos(sp), math.cos(a) * math.sin(sp) * 0.6 + 0.0, -math.sin(a)])
        p = p + d * L
        pts.append(p.copy())
    return pts


def hand_scene(sex="m", handle_r=0.0):
    f = sex == "f"
    s = 0.93 if f else 1.0
    sc = Scene()
    # wrist + palm
    sc.add(RoundCone((-0.025, 0, 0.0), (0.012, 0, 0.0), 0.022, 0.024, squash=(1.0, 1.45), orient=(0, 0, 1)), 0)
    sc.add(Box((0.045, 0.0, -0.001), (0.032 * s, 0.030 * s, 0.006), rad=0.011), 0.014)
    sc.add(Ellipsoid((0.028, 0.022, -0.010), (0.030, 0.016, 0.015), S.rot_xyz(0, 0, 25)), 0.012)  # thenar
    sc.add(Ellipsoid((0.040, -0.028, -0.008), (0.032, 0.011, 0.012)), 0.012)                       # hypothenar
    # back-of-hand knuckle bumps
    fingers = Scene()
    for name, (kn, lens, r, flex, splay) in FINGERS.items():
        kn = (kn[0] * s, kn[1] * s)
        pts = _finger_pts(kn, [l * s for l in lens], flex, splay)
        rad = [r * s * 1.05, r * s, r * s * 0.92, r * s * 0.84]
        fingers.add(Chain(pts, rad), 0)
        sc.add(S.Sphere((kn[0], kn[1], 0.006), r * s * 0.9), 0.008)
    sc.add(fingers, 0.006)
    # thumb: wraps over the middle phalanges of index/middle
    th = [np.array(p) * s for p in [(0.010, 0.022, -0.006), (0.040, 0.042, -0.016), (0.064, 0.046, -0.030),
                                    (0.083, 0.030, -0.041)]]
    sc.add(Chain(th, [0.0125 * s, 0.0105 * s, 0.0095 * s, 0.0082 * s]), 0.01)
    if handle_r:
        sc.sub(RoundCone(K.GRIP_CANON + np.array([0, -0.08, 0]), K.GRIP_CANON + np.array([0, 0.08, 0]),
                         handle_r, handle_r), 0.002)
    return sc


# =====================================================================================
# skin weights (joint-plane blending; same field for body, head, hands and tight cloth)
# =====================================================================================
def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def plane_blend(P, point, normal, width):
    n = np.asarray(normal, dtype=np.float64)
    n = n / np.linalg.norm(n)
    d = (P - np.asarray(point)) @ n
    return smoothstep(-width, width, d)


def body_weights(P, legs_soft=1.0, arms_soft=1.0):
    """Return {bone: weights} for points P (N,3) in Blender rest space."""
    J = K.J()
    jp = lambda b, e=0: np.array(J[b][e])
    P = np.asarray(P, dtype=np.float64)
    n = len(P)
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    W = {b: np.zeros(n) for b in K.DEFORM}
    # ---- spine stack (by height) ----
    def band(lo, hi, w):
        return smoothstep(lo - w, lo + w, z) * (1 - smoothstep(hi - w, hi + w, z))
    t_sp = smoothstep(1.035, 1.115, z)
    t_ch = smoothstep(1.195, 1.275, z)
    t_nk = smoothstep(1.440, 1.490, z)
    t_hd = smoothstep(1.555, 1.585, z)
    spine_stack = {
        "hips": (1 - t_sp),
        "spine": t_sp * (1 - t_ch),
        "chest": t_ch * (1 - t_nk),
        "neck": t_nk * (1 - t_hd),
        "head": t_hd,
    }
    def chain_dist(bones):
        d = np.full(n, 9.0)
        for b in bones:
            dd, _ = K.seg_dist(P, jp(b, 0), jp(b, 1))
            d = np.minimum(d, dd)
        return d
    # ---- legs ----
    leg = {}
    for side, sx in (("L", 1), ("R", -1)):
        a = math.radians(42)
        nrm = np.array([math.sin(a) * sx, 0, -math.cos(a)])
        q = np.array([0.075 * sx, 0, 0.928])
        wl = plane_blend(P, q, nrm, 0.045 * legs_soft)
        wl = wl * smoothstep(-0.01, 0.025, x * sx)          # never the other side
        dl = chain_dist(["thigh." + side, "shin." + side, "foot." + side])
        da = chain_dist(["upper_arm." + side, "forearm." + side, "hand." + side])
        wl = wl * (1 - smoothstep(0.13, 0.19, dl) * legs_soft) * (da > dl * 0.8)
        kn, an = jp("shin." + side), jp("foot." + side)
        dleg = (an - kn) / np.linalg.norm(an - kn)
        t_kn = plane_blend(P, kn, dleg, 0.035)
        t_an = plane_blend(P, an + np.array([0, 0, -0.005]), (0, -0.25, -1), 0.022)
        leg[side] = (wl, {"thigh." + side: 1 - t_kn, "shin." + side: t_kn * (1 - t_an),
                          "foot." + side: t_an})
    # ---- arms ----
    arm = {}
    for side, sx in (("L", 1), ("R", -1)):
        s, e, w = jp("upper_arm." + side), jp("forearm." + side), jp("hand." + side)
        d = (e - s) / np.linalg.norm(e - s)
        # armpit-to-shoulder-top plane: tilted so the deltoid belongs to the arm
        nrm = d + np.array([0.35 * sx, 0, 0.25])
        wa = plane_blend(P, s - d * 0.030, nrm, 0.055 * arms_soft)
        wa = wa * smoothstep(0.04, 0.09, x * sx)
        da = chain_dist(["upper_arm." + side, "forearm." + side, "hand." + side])
        wa = wa * (1 - smoothstep(0.11, 0.16, da))
        t_el = plane_blend(P, e, d, 0.032)
        t_wr = plane_blend(P, w - d * 0.004, d, 0.018)
        arm[side] = (wa, {"upper_arm." + side: 1 - t_el, "forearm." + side: t_el * (1 - t_wr),
                          "hand." + side: t_wr})
    # torso with clavicle region going to shoulder bones
    torso = dict(spine_stack)
    for side, sx in (("L", 1), ("R", -1)):
        wsh = smoothstep(0.05, 0.13, x * sx) * smoothstep(1.33, 1.41, z) * (1 - t_hd)
        for b in list(torso):
            torso[b] = torso[b] * (1 - wsh) if b in ("chest", "neck", "spine") else torso[b]
        torso["shoulder." + side] = torso.get("shoulder." + side, 0) + wsh
    # compose: arms over torso, legs over torso
    rest = np.ones(n)
    for side in ("L", "R"):
        wa, parts = arm[side]
        for b, v in parts.items():
            W[b] += wa * v
        rest = rest - wa
        wl, lparts = leg[side]
        for b, v in lparts.items():
            W[b] += wl * v
        rest = rest - wl
    rest = np.clip(rest, 0, 1)
    for b, v in torso.items():
        W[b] += rest * v
    # hips keep a share of the upper thigh (pelvis follows) -- legs blend handled by plane
    return W
