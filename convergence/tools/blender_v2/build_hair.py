"""Hair parts (slot 'hair', material 'hair'): cap + tapered locks. All styles fit both heads
(the female head is within the male head's volume; caps are built on the male head + 1 mm)."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy

import core as K
import anatomy as A
import hairgen as H
import sdf as S

az_el = H.az_el


def V(*a):
    return np.array(a, dtype=np.float64)


DOWN = V(0, 0, -1)
UPV = V(0, 0, 1)
FWD = V(0, -1, 0)
BACK = V(0, 1, 0)


def side(az, sx):
    return az * sx


# ======================================================================================
# styles: each returns (cap kwargs, [lock dicts], weight mode)
# ======================================================================================
def bangs(head, n, az_span, el, length, width, spread=0.25, tip_z=-1.0, fwd=0.35, layer=1,
          tilt=0.0, seed=0, lens_scale=None, curve=0.0):
    out = []
    rng = np.random.RandomState(seed)
    for i in range(n):
        t = i / max(n - 1, 1) - 0.5
        az = t * 2 * az_span
        L = length * (1.0 - 0.18 * abs(t) * 2) * (0.92 + 0.16 * rng.rand())
        tip = V(t * spread + tilt, -fwd, tip_z)
        out.append(H.make_lock(head, az, el + rng.uniform(-3, 3), L, tip, start_dir=V(math.sin(math.radians(az)) * 0.4, -1, 0.15),
                               width=width * (0.9 + 0.2 * rng.rand()), layer=layer, bend=V(curve * t, 0, 0),
                               segs=10, hug=0.8))
    return out


def front_bangs(head, spec, width=0.024, layer=2, hug=0.9):
    """spec: list of (az, el, length, tip_x) -> pointed bangs over the forehead."""
    out = []
    for az, el, ln, tx in spec:
        out.append(H.make_lock(head, az, el, ln, V(tx, -0.55, -1.0), start_dir=V(tx * 0.3, -1, 0.3),
                               width=width, layer=layer, hug=hug, bend=V(tx * 0.02, -0.01, 0)))
    return out


def side_locks(head, length=0.12, width=0.02, az=64, el=22, tip=(0.15, -0.35, -1), layer=1):
    out = []
    for sx in (1, -1):
        out.append(H.make_lock(head, az * sx, el, length, V(tip[0] * sx, tip[1], tip[2]),
                               start_dir=V(0.2 * sx, -0.6, -0.6), width=width, layer=layer, hug=0.95))
    return out


def style_spiky(head):
    """Hero spikes: chunky swept-back crown spikes, split pointed bangs, sharp nape."""
    L = front_bangs(head, [(-34, 40, 0.105, -0.55), (-17, 44, 0.12, -0.3), (0, 46, 0.122, 0.05),
                           (16, 44, 0.115, 0.35), (32, 40, 0.10, 0.6)])
    L += side_locks(head)
    for sx in (1, -1):
        L.append(H.make_lock(head, 82 * sx, 30, 0.105, V(0.35 * sx, 0.15, -1), width=0.022, layer=1, hug=0.9))
        for az, el, ln, d in [(38, 66, 0.125, V(0.30, 0.55, 1.0)), (75, 56, 0.125, V(0.75, 0.75, 0.55)),
                              (112, 45, 0.13, V(0.75, 1.0, 0.25)), (145, 48, 0.135, V(0.35, 1.0, 0.35)),
                              (95, 76, 0.12, V(0.3, 0.9, 1.0))]:
            dd = d * V(sx, 1, 1)
            L.append(H.make_lock(head, az * sx, el, ln, dd, start_dir=dd * V(1, 1, 0.5) + V(0, 0.5, 0),
                                 width=0.03, layer=0, hug=0.45, thick_ratio=0.5))
    L.append(H.make_lock(head, 0, 72, 0.13, V(0, 0.7, 1.0), width=0.032, layer=0, hug=0.45))
    L.append(H.make_lock(head, 180, 66, 0.14, V(0, 1.0, 0.45), width=0.032, layer=0, hug=0.4))
    for sx in (1, -1):
        for az, el, ln, d in [(150, 22, 0.12, V(0.35, 1.0, -0.35)), (125, 8, 0.11, V(0.7, 0.8, -0.6)),
                              (165, -6, 0.10, V(0.15, 0.6, -1.0))]:
            dd = d * V(sx, 1, 1)
            L.append(H.make_lock(head, az * sx, el, ln, dd, width=0.026, layer=1, hug=0.6))
    L.append(H.make_lock(head, 180, 18, 0.11, V(0, 0.9, -0.6), width=0.028, layer=1, hug=0.6))
    return dict(thick=0.007, crown=0.012), L, "short"


def style_wild(head):
    """Wild swept spikes: long jagged spikes all swept toward the character's right/back."""
    L = []
    rng = np.random.RandomState(7)
    sweep = V(-0.55, 0.75, 0.25)
    for i in range(16):
        az = -160 + i * 21 + rng.uniform(-6, 6)
        el = 35 + 35 * rng.rand()
        ln = 0.14 + 0.07 * rng.rand()
        out = H.az_el(az, el * 0.5)
        d = H._n(out * 0.6 + sweep)
        L.append(H.make_lock(head, az, el, ln, d, start_dir=d + V(0, 0.2, 0.3), width=0.03,
                             layer=0, hug=0.4, thick_ratio=0.45, bend=V(-0.02, 0.01, 0.02)))
    # long jagged bangs swept across
    for az, el, ln, tx in [(-30, 38, 0.13, -0.9), (-10, 44, 0.15, -0.8), (10, 44, 0.15, -0.6),
                           (28, 40, 0.13, -0.3), (42, 34, 0.12, 0.1)]:
        L.append(H.make_lock(head, az, el, ln, V(tx, -0.6, -0.8), start_dir=V(-0.5, -1, 0.3), width=0.026,
                             layer=2, hug=0.85))
    L += side_locks(head, 0.13, 0.022)
    for sx in (1, -1):
        L.append(H.make_lock(head, 150 * sx, 10, 0.13, V(0.4 * sx, 1.0, -0.6), width=0.028, layer=1, hug=0.5))
    L.append(H.make_lock(head, 180, 5, 0.13, V(0, 1.0, -0.8), width=0.03, layer=1, hug=0.5))
    return dict(thick=0.008, crown=0.014), L, "short"


def style_short_neat(head):
    """Short neat: side part, tidy layered locks lying close to the head."""
    L = []
    # side-parted fringe sweeping to the character's left
    for az, el, ln, tx in [(-38, 50, 0.075, 0.9), (-22, 56, 0.085, 1.0), (-6, 60, 0.09, 1.1),
                           (10, 58, 0.08, 1.2), (26, 52, 0.065, 1.2)]:
        L.append(H.make_lock(head, az, el, ln, V(tx, -0.45, -0.45), start_dir=V(1.0, -0.6, 0.3),
                             width=0.028, layer=2, hug=0.9, thick_ratio=0.4, bend=V(0, -0.008, 0.01)))
    # a few short tufts on the crown for texture
    for az, el in [(-60, 70), (40, 75), (160, 70)]:
        L.append(H.make_lock(head, az, el, 0.07, V(0.3, 0.6, 0.4), width=0.026, layer=2, hug=0.7))
    for sx in (1, -1):
        for az, el, ln in [(60, 40, 0.08), (85, 30, 0.07), (110, 25, 0.07), (140, 20, 0.07)]:
            L.append(H.make_lock(head, az * sx, el, ln, V(0.2 * sx, 0.3, -1.0), width=0.03, layer=1,
                                 hug=0.97, thick_ratio=0.35))
        L.append(H.make_lock(head, 70 * sx, 62, 0.09, V(0.6 * sx, 0.6, -0.6), width=0.032, layer=1, hug=0.97))
        L.append(H.make_lock(head, 130 * sx, 55, 0.09, V(0.3 * sx, 0.8, -0.7), width=0.032, layer=1, hug=0.97))
    L.append(H.make_lock(head, 180, 30, 0.08, V(0, 0.4, -1), width=0.034, layer=1, hug=0.97))
    L.append(H.make_lock(head, 175, 65, 0.09, V(0, 0.8, -0.6), width=0.034, layer=1, hug=0.97))
    return dict(thick=0.006, crown=0.008), L, "short"


def style_slicked(head):
    """Slicked back with a single loose strand over the forehead."""
    L = []
    for i, az in enumerate(np.linspace(-60, 60, 7)):
        L.append(H.make_lock(head, az, 32, 0.20, V(math.sin(math.radians(az)) * 0.3, 1.0, -0.15),
                             start_dir=V(math.sin(math.radians(az)) * 0.2, 0.3, 1.0), width=0.03,
                             layer=1, hug=1.0, thick_ratio=0.35, segs=12))
    for sx in (1, -1):
        for az in (90, 120, 150):
            L.append(H.make_lock(head, az * sx, 40, 0.14, V(0.15 * sx, 1.0, -0.5), width=0.032, layer=0,
                                 hug=1.0, thick_ratio=0.35))
    # back flicks
    for sx in (1, -1, 0):
        L.append(H.make_lock(head, (165 if sx else 180) * (sx or 1), 10, 0.10, V(0.3 * sx, 1.0, -0.4),
                             width=0.03, layer=2, hug=0.6))
    # the loose strand
    L.append(H.path_lock(head, 8, 52, [V(0.004, -0.098, 1.73), V(-0.012, -0.102, 1.685), V(-0.02, -0.098, 1.645),
                                       V(-0.012, -0.096, 1.615)], width=0.012, layer=3, segs=10))
    return dict(thick=0.005, crown=0.006, back_volume=0.004), L, "short"


def style_bob(head):
    """Bob to the jaw with pointed tips curling in, blunt fringe, one strand across the face."""
    L = []
    for sx in (1, -1):
        for az, el in [(50, 45), (75, 40), (100, 38), (125, 36), (150, 34)]:
            a = math.radians(az * sx)
            tip = V(math.sin(a) * 0.25, -math.cos(a) * 0.25, -1.0)
            L.append(H.path_lock(head, az * sx, el, [H.HEAD_C + H.az_el(az * sx, 10) * 0.115 + V(0, 0, 0.0),
                                                     H.HEAD_C + H.az_el(az * sx, -25) * 0.12 + V(0, 0, -0.035),
                                                     H.HEAD_C + H.az_el(az * sx * 0.92, -45) * 0.095 + V(0, 0, -0.04)],
                                 width=0.036, layer=1, segs=10))
    L.append(H.path_lock(head, 180, 40, [H.HEAD_C + V(0, 0.12, 0.0), H.HEAD_C + V(0, 0.115, -0.07),
                                         H.HEAD_C + V(0, 0.085, -0.115)], width=0.04, layer=1, segs=10))
    for az, el in [(-28, 48), (-10, 52), (10, 52), (28, 48)]:
        L.append(H.make_lock(head, az, el, 0.09, V(az / 120, -0.35, -1), start_dir=V(0, -1, 0.2),
                             width=0.026, layer=2, hug=0.95, thick_ratio=0.35))
    # strand across the face (from the left parting, crossing between the eyes)
    L.append(H.path_lock(head, 25, 55, [V(0.02, -0.10, 1.70), V(0.004, -0.102, 1.665), V(-0.012, -0.10, 1.632),
                                        V(-0.022, -0.096, 1.598)], width=0.013, layer=3, segs=10))
    return dict(thick=0.007, crown=0.012, back_volume=0.008), L, "short"


def back_curtain(head, n, length_z, width, az_span=150, el=35, wave=0.0, spread=1.0, layer=0, segs=12,
                 seed=3):
    """Long hair falling behind the back."""
    rng = np.random.RandomState(seed)
    out = []
    for i in range(n):
        t = i / max(n - 1, 1) * 2 - 1
        az = 180 + t * az_span * 0.5
        a = math.radians(az)
        r0 = H.HEAD_C + H.az_el(az, 5) * 0.125
        x_end = t * 0.13 * spread
        zt = length_z + rng.uniform(-0.03, 0.03) + 0.06 * abs(t)
        w1 = V(r0[0] * 1.05, max(r0[1], 0.02) + 0.03, 1.52)
        pts = [r0, w1]
        nz = 4
        for k in range(1, nz + 1):
            z = 1.52 + (zt - 1.52) * k / nz
            wv = wave * math.sin(k * 1.7 + t * 2.0)
            pts.append(V(w1[0] + (x_end - w1[0]) * k / nz + wv, 0.11 + 0.02 * (k / nz), z))
        out.append(H.path_lock(head, az, el + rng.uniform(-4, 4), pts[1:], width=width * (0.9 + 0.2 * rng.rand()),
                               layer=layer, segs=segs, thick_ratio=0.35))
    return out


def style_long_straight(head):
    """Long straight hair to the waist, straight-cut fringe, face-framing locks to the chest."""
    L = back_curtain(head, 9, 1.08, 0.040, az_span=190, el=40)
    L += back_curtain(head, 5, 1.12, 0.036, az_span=120, el=60, layer=1, seed=5)
    for az, el in [(-30, 48), (-15, 52), (0, 54), (15, 52), (30, 48)]:
        L.append(H.make_lock(head, az, el, 0.10, V(0, -0.3, -1), start_dir=V(0, -1, 0.1), width=0.026,
                             layer=2, hug=0.97, thick_ratio=0.35))
    for sx in (1, -1):
        L.append(H.path_lock(head, 60 * sx, 40, [V(0.075 * sx, -0.06, 1.62), V(0.085 * sx, -0.05, 1.52),
                                                 V(0.10 * sx, -0.07, 1.40), V(0.11 * sx, -0.075, 1.30)],
                             width=0.026, layer=1, segs=12))
    return dict(thick=0.006, crown=0.010), L, "long"


def style_long_flowing(head):
    """Long voluminous wavy hair, side-swept fringe, flowing locks over the shoulders."""
    L = back_curtain(head, 9, 1.00, 0.048, az_span=210, el=40, wave=0.055, spread=1.9)
    L += back_curtain(head, 5, 1.08, 0.044, az_span=130, el=62, wave=0.045, spread=1.5, layer=1, seed=9)
    # side volume flaring out over the shoulders
    for sx in (1, -1):
        for k, (az, el) in enumerate([(95, 45), (120, 42)]):
            L.append(H.path_lock(head, az * sx, el, [V(0.11 * sx, 0.02 + 0.03 * k, 1.60), V(0.15 * sx, 0.05 + 0.03 * k, 1.47),
                                                     V(0.19 * sx, 0.07 + 0.02 * k, 1.36), V(0.17 * sx, 0.10, 1.24)],
                                 width=0.042, layer=1, segs=12, thick_ratio=0.35))
    for az, el, ln, tx in [(-36, 44, 0.11, 0.8), (-18, 50, 0.125, 0.85), (2, 52, 0.13, 0.9),
                           (20, 48, 0.12, 0.9), (36, 42, 0.10, 0.9)]:
        L.append(H.make_lock(head, az, el, ln, V(tx, -0.5, -0.8), start_dir=V(0.8, -0.8, 0.1), width=0.028,
                             layer=2, hug=0.95, bend=V(0, -0.012, 0)))
    for sx in (1, -1):
        L.append(H.path_lock(head, 66 * sx, 38, [V(0.08 * sx, -0.055, 1.60), V(0.10 * sx, -0.04, 1.50),
                                                 V(0.13 * sx, -0.075, 1.40), V(0.12 * sx, -0.085, 1.28),
                                                 V(0.14 * sx, -0.07, 1.20)], width=0.03, layer=1, segs=12))
    return dict(thick=0.008, crown=0.016, back_volume=0.01), L, "long"


def style_ponytail(head):
    """High ponytail: hair drawn back to a tie at the crown-back, long tail, swept fringe."""
    L = []
    tie = V(0, 0.095, 1.735)
    for az in np.linspace(-150, 150, 11):
        a = math.radians(az)
        L.append(H.path_lock(head, az, 22 if abs(az) < 100 else 5,
                             [H.HEAD_C + H.az_el(az, 50) * 0.118, tie + V(math.sin(a) * 0.012, -0.01, 0)],
                             width=0.034, layer=0, segs=8, thick_ratio=0.3, width_peak=0.3))
    rng = np.random.RandomState(4)
    for i in range(8):
        t = i / 7 * 2 - 1
        pts = [tie + V(t * 0.012, 0.02, 0.012), tie + V(t * 0.03, 0.08, 0.0), tie + V(t * 0.05, 0.12, -0.10),
               tie + V(t * 0.07, 0.10, -0.24), tie + V(t * 0.06 + 0.02 * rng.randn(), 0.08, -0.38)]
        L.append(H.path_lock(head, 180, 60, pts, width=0.036, layer=2, segs=12, thick_ratio=0.45))
    for az, el, ln, tx in [(-30, 42, 0.10, 0.6), (-12, 48, 0.11, 0.7), (8, 50, 0.105, 0.8), (26, 44, 0.09, 0.85)]:
        L.append(H.make_lock(head, az, el, ln, V(tx, -0.5, -0.8), start_dir=V(0.6, -0.8, 0.2), width=0.024,
                             layer=2, hug=0.95))
    L += side_locks(head, 0.14, 0.018, tip=(0.05, -0.3, -1))
    return dict(thick=0.005, crown=0.006, back_volume=0.003), L, "ponytail", tie


STYLES = {
    "hair_spiky": style_spiky,
    "hair_wild_spikes": style_wild,
    "hair_short_neat": style_short_neat,
    "hair_slicked_back": style_slicked,
    "hair_bob_strand": style_bob,
    "hair_long_straight": style_long_straight,
    "hair_long_flowing": style_long_flowing,
    "hair_ponytail": style_ponytail,
}


# ======================================================================================
def hair_weights(Vt, mode):
    z = Vt[:, 2]
    if mode == "short":
        return {"head": np.ones(len(Vt))}
    if mode == "ponytail":
        wh = A.smoothstep(1.40, 1.62, z)
        return {"head": wh, "neck": (1 - wh) * 0.4, "chest": (1 - wh) * 0.6}
    wh = A.smoothstep(1.36, 1.54, z)
    return {"head": wh, "neck": (1 - wh) * A.smoothstep(1.30, 1.42, z) * 0.5,
            "chest": (1 - wh) * (1 - 0.5 * A.smoothstep(1.30, 1.42, z))}


def build(hid):
    K.reset_scene()
    arm = K.build_armature()
    head = H.Head("m")
    res = STYLES[hid](head)
    cap_kw, locks, mode = res[:3]
    tie = res[3] if len(res) > 3 else None
    Vs, Fs, Ns, Ow = [], [], [], []
    off = 0
    # cap
    csc = H.cap_scene(head, **cap_kw)
    co = K.sdf_mesh("_cap", csc, 0.003, 420, relax=2)
    cv, cf, cn = K.obj_arrays(co)
    bpy.data.objects.remove(co)
    cn = H._n(cn * 0.5 + H._n((cv - H.HEAD_C) / np.array([0.12, 0.12, 0.16]) ** 2) * 0.5)
    Vs.append(cv); Fs += [tuple(i + off for i in f) for f in cf]; Ns.append(cn); Ow.append(np.ones(len(cv)))
    off += len(cv)
    for Ld in locks:
        lv, lf = H.lock_mesh(head, Ld)
        ln, _ = H.hair_normals(lv, lf)
        s = np.linspace(0, 1, len(lv))
        Vs.append(lv); Fs += [tuple(i + off for i in f) for f in lf]; Ns.append(ln)
        Ow.append(np.clip(1.0 - np.linspace(0, 1, len(lv)) ** 3 * 0.6, 0.35, 1))
        off += len(lv)
    mats_f = [0] * len(Fs)
    mats = ["hair"]
    if tie is not None:
        import bmesh
        from mathutils import Matrix, Vector
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.019, radius2=0.017, depth=0.016)
        bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(tie + V(0, 0.012, 0.006)))
                            @ Matrix.Rotation(math.radians(-70), 4, "X"), verts=bm.verts)
        tv = np.array([v.co[:] for v in bm.verts])
        tf = [tuple(v.index for v in f.verts) for f in bm.faces]
        bm.free()
        Vs.append(tv); Fs += [tuple(i + off for i in f) for f in tf]
        Ns.append(H._n(tv - tie)); Ow.append(np.ones(len(tv)) * 0.6)
        mats_f += [1] * len(tf)
        mats.append("cloth_accent")
        off += len(tv)
    Vt = np.vstack(Vs)
    Nt = np.vstack(Ns)
    W = hair_weights(Vt, mode)
    o = K.build_mesh(hid, Vt, Fs, mats=mats, fmat=mats_f, N=Nt, W=W, outline_w=np.concatenate(Ow), arm=arm)
    tris = K.tri_count(o)
    path = os.path.join(K.OUT_DIR, hid + ".glb")
    K.export_glb(path, [arm, o])
    size = K.patch_glb(path)
    print(f"[kit] {hid}: {tris} tris, {size / 1024:.1f} KB")
    K.update_manifest("parts", {"id": hid, "file": hid + ".glb", "slot": "hair", "tris": tris,
                                "bytes": size, "materials": mats, "fits": ["base_body_m", "base_body_f"]})


if __name__ == "__main__":
    want = K.wanted()
    for hid in STYLES:
        if want(hid):
            build(hid)
