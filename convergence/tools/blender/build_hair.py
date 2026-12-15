"""Hair style parts (material "hair", rigidly skinned to the head bone).
Every style also carries eyebrows so brows always match the hair colour."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402,F401
from mathutils import Vector  # noqa: E402

import kit_core as K  # noqa: E402
import anatomy as A  # noqa: E402

CC, CR = A.CRANIUM  # head-local cranium centre / radii
HAIRLINE_CO = (0, -0.07, 0.205)
HAIRLINE_NO = (0, -0.75, -0.66)


def scalp(az, el, lift=0.0):
    """Point + outward normal on the cranium (head-local). az 0 = front, +90 = character's left."""
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    p = Vector(CC) + Vector((d.x * CR[0], d.y * CR[1], d.z * CR[2]))
    n = Vector((d.x / CR[0], d.y / CR[1], d.z / CR[2])).normalized()
    return p + n * lift, n


def cap(inflate=0.012, cut=HAIRLINE_CO, no=HAIRLINE_NO, bottom=None):
    bm = K.ellipsoid(CC, (CR[0] + inflate, CR[1] + inflate, CR[2] + inflate), u=20, v=14)
    K.bisect_keep(bm, cut, no)
    if bottom is not None:
        K.bisect_keep(bm, (0, 0, bottom), (0, 0, -1))
    return bm


def brows(part, J):
    H = K.head_frame(J)
    head = K.union(*A.head_pieces(J))
    surf = K.Surface(head)
    base = H.translation
    for sx in (1, -1):
        path = [(base.x + 0.028 * sx, base.z + 0.183), (base.x + 0.052 * sx, base.z + 0.19),
                (base.x + 0.078 * sx, base.z + 0.184)]
        part.add(K.ribbon(surf, path, 0.011, "front", lift=0.003, thick=0.004), "hair", "head")


def spike_ring(out, n, el, az0, az1, length, radius, outward=0.6, up=0.4, back=0.0, bend=(0, 0, 0),
               jitter=0.0, sides=5):
    for i in range(n):
        az = az0 + (az1 - az0) * (i + 0.5) / n
        p, nrm = scalp(az, el, -0.01)
        d = (nrm * outward + Vector((0, 0, up)) + Vector((0, back, 0))).normalized()
        L = length * (1 + jitter * math.sin(i * 2.3))
        out.append(K.spike(p, d, L, radius, bend, sides=sides))


def bangs(out, n, x0, x1, length, radius, el=58, down=1.0, fwd=0.35, curl=0.0):
    for i in range(n):
        t = (i + 0.5) / n
        az = x0 + (x1 - x0) * t
        p, nrm = scalp(az, el, -0.008)
        side = math.sin(math.radians(az))
        d = Vector((side * 0.25, -fwd, -down)).normalized()
        out.append(K.spike(p, d, length, radius, (side * 0.02, -0.03 - curl, 0.0)))


def finish(name, J, pieces, extra=None, slot_mats=("hair",)):
    H = K.head_frame(J)
    part = K.Part(name, J)
    for bm in pieces:
        part.add(K.transformed(bm, H), "hair", "head", smooth=False)
    for bm, mat in (extra or []):
        part.add(K.transformed(bm, H), mat, "head")
    brows(part, J)
    info = K.export_part(part, J)
    K.update_manifest("parts", {"id": name, "file": name + ".glb", "slot": "hair",
                                "races": ["soul_reaper", "quincy", "hollow"],
                                "materials": info["materials"], "tris": info["tris"]})


# ---------------------------------------------------------------------------
def hair_spiky(J):
    p = [cap(0.014)]
    spike_ring(p, 7, 70, -180, 180, 0.13, 0.05, outward=0.7, up=0.6, back=0.15, jitter=0.25)
    spike_ring(p, 9, 40, -150, 150, 0.15, 0.05, outward=1.0, up=0.15, back=0.3, jitter=0.3,
               bend=(0, 0.02, -0.03))
    spike_ring(p, 7, 10, 100, 260, 0.13, 0.045, outward=0.8, up=-0.5, back=0.3, jitter=0.2)
    spike_ring(p, 2, 15, 70, 110, 0.1, 0.04, outward=0.5, up=-0.8)
    spike_ring(p, 2, 15, -110, -70, 0.1, 0.04, outward=0.5, up=-0.8)
    p.append(K.spike(scalp(0, 85)[0], (0, -0.2, 1), 0.12, 0.05))
    bangs(p, 6, -55, 55, 0.12, 0.034, el=52, fwd=0.55)
    return p


def hair_short(J):
    p = [cap(0.02)]
    spike_ring(p, 10, 45, -160, 160, 0.05, 0.05, outward=1, up=0.3, back=0.3)
    spike_ring(p, 6, 75, -180, 180, 0.04, 0.05, outward=1, up=0.6)
    spike_ring(p, 8, 15, 95, 265, 0.05, 0.045, outward=0.6, up=-0.7)
    bangs(p, 5, -45, 45, 0.07, 0.03, el=58, fwd=0.6)
    return p


def _curtain(p, length, width=0.14, depth=0.05, waves=0, flare=1.0):
    pts, rad = [], []
    zs = [0.2, 0.08, -0.06]
    ys = [0.085, 0.12, 0.15]
    steps = 4
    for k in range(steps + 1):
        zs.append(-0.06 - length * (k + 1) / (steps + 1))
        ys.append(0.165 + 0.01 * math.sin(k * 1.7) * waves)
    for i, (y, z) in enumerate(zip(ys, zs)):
        pts.append((0, y, z))
        t = i / (len(zs) - 1)
        rad.append((width * (1 + (flare - 1) * t), depth * (1 - 0.5 * t)))
    p.append(K.tube_path(pts, rad, sides=10))


def _side_lock(p, sx, length, r=0.028, fwd=-0.075):
    pts = [(0.1 * sx, -0.03, 0.2), (0.118 * sx, -0.06, 0.1), (0.125 * sx, fwd, -0.02),
           (0.13 * sx, fwd - 0.01, -0.02 - length)]
    p.append(K.tube_path(pts, [r, r, r * 0.8, r * 0.2], sides=6))


def hair_long_straight(J):
    p = [cap(0.016, no=(0, -0.8, -0.6))]
    _curtain(p, 0.32)
    for sx in (1, -1):
        _side_lock(p, sx, 0.12)
    # straight-cut fringe
    p.append(K.bisect_keep(K.ellipsoid((0, -0.03, 0.2), (0.118, 0.1, 0.1)), (0, 0, 0.175), (0, 0, -1)))
    return p


def hair_ponytail(J):
    p = [cap(0.012)]
    tie = (0, 0.135, 0.22)
    p.append(K.ellipsoid(tie, (0.04, 0.035, 0.04)))
    pts = [(0, 0.15, 0.23), (0, 0.22, 0.17), (0, 0.245, 0.03), (0, 0.23, -0.14), (0, 0.205, -0.3)]
    p.append(K.tube_path(pts, [0.042, 0.06, 0.055, 0.04, 0.008], sides=8))
    bangs(p, 4, -40, 40, 0.08, 0.03, el=60, fwd=0.6)
    for sx in (1, -1):
        p.append(K.spike(scalp(80 * sx, 15)[0], (0.2 * sx, -0.3, -1), 0.12, 0.022))
    return p


def hair_bob_strand(J):
    p = [cap(0.012)]
    bob = K.ellipsoid((0, 0.02, 0.15), (0.14, 0.15, 0.16), u=20, v=14)
    K.bisect_keep(bob, (0, -0.075, 0.19), (0, -0.78, -0.62))
    K.bisect_keep(bob, (0, 0, 0.03), (0, -0.25, -1))
    p.append(bob)
    bangs(p, 4, -45, 45, 0.07, 0.03, el=60, fwd=0.55)
    # single strand hanging between the eyes
    p.append(K.spike(scalp(0, 50, -0.006)[0], (0, -0.25, -1), 0.155, 0.014, (0.006, -0.02, 0), sides=5))
    return p


def hair_slicked_back(J):
    p = [cap(0.01, no=(0, -0.7, -0.71))]
    for i, az in enumerate([-55, -35, -15, 5, 25, 45]):
        b, n = scalp(az, 58, -0.006)
        p.append(K.spike(b, (math.sin(math.radians(az)) * 0.3, 1, 0.25), 0.2, 0.035,
                         (0, 0.0, -0.06), sides=5))
    spike_ring(p, 6, 20, 120, 240, 0.08, 0.04, outward=0.5, up=-0.6, back=0.5)
    # one loose strand over the forehead
    p.append(K.spike(scalp(-12, 55, -0.004)[0], (-0.15, -0.35, -1), 0.13, 0.012, (0.01, -0.02, 0)))
    return p


def hair_wild_spikes(J):
    p = [cap(0.014)]
    spike_ring(p, 7, 55, -120, 120, 0.2, 0.055, outward=0.4, up=0.7, back=0.75, jitter=0.2,
               bend=(0, 0.04, 0.02))
    spike_ring(p, 6, 25, 110, 250, 0.16, 0.05, outward=0.6, up=0.1, back=0.8, jitter=0.2)
    # swept up fringe
    for az in (-40, -15, 15, 40):
        b, n = scalp(az, 52, -0.006)
        p.append(K.spike(b, (math.sin(math.radians(az)) * 0.4, -0.15, 1), 0.15, 0.04, (0, 0.06, 0)))
    for sx in (1, -1):
        p.append(K.spike(scalp(85 * sx, 25)[0], (0.4 * sx, 0.6, 0.2), 0.12, 0.04))
    return p


def hair_bald(J):
    return []


def hair_long_flowing(J):
    p = [cap(0.018, no=(0, -0.8, -0.6))]
    _curtain(p, 0.45, width=0.15, depth=0.06, waves=2, flare=1.35)
    for sx in (1, -1):
        _side_lock(p, sx, 0.22, r=0.032)
        pts = [(0.08 * sx, 0.1, 0.12), (0.13 * sx, 0.16, -0.05), (0.17 * sx, 0.18, -0.25),
               (0.17 * sx, 0.17, -0.45)]
        p.append(K.tube_path(pts, [0.04, 0.05, 0.04, 0.01], sides=7))
    bangs(p, 3, -50, -10, 0.11, 0.034, el=56, fwd=0.6)
    bangs(p, 2, 25, 50, 0.1, 0.03, el=56, fwd=0.6)
    return p


def hair_bun(J):
    p = [cap(0.012)]
    p.append(K.ellipsoid((0, 0.12, 0.27), (0.07, 0.065, 0.065)))
    bangs(p, 4, -45, 45, 0.065, 0.028, el=62, fwd=0.6)
    for sx in (1, -1):
        p.append(K.spike(scalp(78 * sx, 18)[0], (0.15 * sx, -0.25, -1), 0.14, 0.02, (0, -0.02, 0)))
    sticks = []
    for sx in (1, -1):
        sticks.append((K.cone((-0.1 * sx, 0.13, 0.22), (0.12 * sx, 0.11, 0.33), 0.006, 0.004, segs=6),
                       "metal"))
    return p, sticks


STYLES = ["hair_spiky", "hair_short", "hair_long_straight", "hair_ponytail", "hair_bob_strand",
          "hair_slicked_back", "hair_wild_spikes", "hair_bald", "hair_long_flowing", "hair_bun"]

if __name__ == "__main__":
    want = K.only(sys.argv)
    for name in STYLES:
        if not want(name):
            continue
        K.reset_scene()
        J = K.make_joints()
        res = globals()[name](J)
        extra = None
        if isinstance(res, tuple):
            res, extra = res
        finish(name, J, res, extra)
