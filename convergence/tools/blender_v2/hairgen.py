"""Anime hair generator: SDF scalp cap + explicit tapered locks (lens cross-section, sharp tips).

A lock is a cubic Bezier path from a root on the scalp. Its cross-section is a flattened lens
(6 verts) oriented with its flat side facing the skull; width/thickness taper to a single tip
vertex. Paths are pushed out of the (head + cap) field so locks lie on the skull and stack in
layers (layer offset grows with the lock's layer index).
"""
import math

import numpy as np

import anatomy as A
import core as K
import sdf as S

HEAD_C = np.array([0.0, 0.012, 1.672])


def _n(v):
    v = np.asarray(v, dtype=np.float64)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def az_el(az, el):
    """Direction from the head centre. az: 0 = front (-Y), +90 = character's left (+X),
    180 = back. el: elevation in degrees."""
    a, e = math.radians(az), math.radians(el)
    return np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)])


class Head:
    def __init__(self, sex="m", body=True):
        self.head_sc = A.head_scene(sex)
        self.sc = S.Scene()
        self.sc.add(self.head_sc)
        if body:
            b = A.body_scene(sex)
            # collider = head + torso (+1 cm clearance for clothes), arms excluded by the A-pose
            self.sc.add(S.Func(lambda P: b.eval(P) - 0.012, b.aabb))

    def surface(self, d, offset=0.0):
        """Ray-march from the head centre along d to the iso-surface sdf = offset."""
        d = _n(d)
        lo, hi = 0.0, 0.2
        for _ in range(40):
            mid = (lo + hi) / 2
            v = self.head_sc.eval((HEAD_C + d * mid)[None])[0]
            if v < offset:
                lo = mid
            else:
                hi = mid
        return HEAD_C + d * lo

    def push_out(self, P, margin):
        """Move points with sdf < margin out along the gradient."""
        P = np.array(P, dtype=np.float64)
        for _ in range(4):
            d = self.sc.eval(P)
            g = self.sc.grad(P)
            m = d < margin
            if not m.any():
                break
            P[m] += g[m] * (margin[m] - d[m])[:, None] if np.ndim(margin) else g[m] * (margin - d[m])[:, None]
        return P


# --------------------------------------------------------------------------------------
# hairline / cap
# --------------------------------------------------------------------------------------
def hairline_fn(table):
    """table: list of (az_deg, z) for az in [0, 180]; symmetric. Returns f(P)->signed dist
    (negative above the hairline = inside the cap)."""
    az_t = np.array([t[0] for t in table], dtype=np.float64)
    z_t = np.array([t[1] for t in table], dtype=np.float64)

    def f(P):
        az = np.degrees(np.abs(np.arctan2(P[..., 0], -(P[..., 1] - HEAD_C[1]))))
        zl = np.interp(az, az_t, z_t)
        return zl - P[..., 2]
    return f


DEFAULT_HAIRLINE = [(0, 1.703), (30, 1.700), (55, 1.680), (72, 1.640), (84, 1.645), (95, 1.668),
                    (110, 1.640), (140, 1.600), (180, 1.585)]


def cap_scene(head, thick=0.006, crown=0.012, hairline=DEFAULT_HAIRLINE, back_volume=0.008):
    hl = hairline_fn(hairline)
    sc = S.Scene()

    def capf(P):
        z = P[..., 2]
        y = P[..., 1]
        t = thick + crown * np.clip((z - 1.64) / 0.12, 0, 1) + back_volume * np.clip(y / 0.1, 0, 1)
        return head.head_sc.eval(P) - t
    lo = HEAD_C - 0.14
    hi = HEAD_C + 0.14
    sc.add(S.Func(capf, (lo, hi)))
    sc.inter(S.Func(hl, (lo, hi)), 0.004)
    return sc


# --------------------------------------------------------------------------------------
# locks
# --------------------------------------------------------------------------------------
def bez(P0, P1, P2, P3, n):
    t = np.linspace(0, 1, n)[:, None]
    return ((1 - t) ** 3) * P0 + 3 * ((1 - t) ** 2) * t * P1 + 3 * (1 - t) * t * t * P2 + t ** 3 * P3


class Lock:
    def __init__(self, path, width, thick=None, twist=0.0, segs=None, lens=6, up_hint=None):
        self.path = np.asarray(path)
        self.width = width          # callable s->half width or (w_root, w_mid)
        self.thick = thick
        self.twist = twist
        self.lens = lens
        self.up_hint = up_hint


def make_lock(head, root_az, root_el, length, tip_dir, start_dir=None, width=0.016,
              thick_ratio=0.45, bend=0.0, layer=0, segs=10, root_depth=0.004,
              hug=0.5, flat=1.0, twist=0.0, width_peak=0.25, tip_curl=None, margin0=0.004):
    """Build a lock description (path + profiles).
    tip_dir: world direction the lock travels toward its tip. start_dir: initial direction
    (defaults to tip_dir projected on the scalp tangent plane). bend: extra sideways
    curvature (world vector added to the middle control points)."""
    d0 = az_el(root_az, root_el)
    root = head.surface(d0, -root_depth)
    nrm = head.head_sc.grad(root[None])[0]
    tip_dir = _n(tip_dir)
    sd = _n(start_dir) if start_dir is not None else tip_dir
    sd = _n(sd - nrm * np.dot(sd, nrm) * hug + nrm * 0.15)
    P0 = root
    P1 = root + sd * length * 0.35
    P3 = root + sd * length * 0.25 + tip_dir * length * 0.8
    if tip_curl is not None:
        P2 = P3 - _n(tip_curl) * length * 0.3
    else:
        P2 = P3 - tip_dir * length * 0.35
    b = np.asarray(bend, dtype=np.float64) if np.ndim(bend) else np.zeros(3)
    P1 = P1 + b * 0.5
    P2 = P2 + b
    path = bez(P0, P1, P2, P3, segs + 1)
    # keep the lock on top of the scalp / lower layers
    s = np.linspace(0, 1, segs + 1)
    margin = margin0 + layer * 0.0045 + width * thick_ratio * 0.5
    margin = np.full(len(s), margin)
    margin[0] = -root_depth
    path = head.push_out(path, margin * (s > 0.02) + (-root_depth) * (s <= 0.02))
    path = _resample(path, segs + 1)
    return dict(path=path, width=width, thick=width * thick_ratio, flat=flat, twist=twist,
                peak=width_peak)


def _resample(path, n):
    seg = np.linalg.norm(np.diff(path, axis=0), axis=1)
    cum = np.concatenate([[0], np.cumsum(seg)])
    t = np.linspace(0, cum[-1], n)
    return np.stack([np.interp(t, cum, path[:, i]) for i in range(3)], axis=1)


def lock_mesh(head, L, center=HEAD_C):
    """Return V, F for a lock. Lens cross-section, tip collapses to a point, root capped."""
    path = L["path"]
    n = len(path)
    s = np.linspace(0, 1, n)
    w0 = L["width"]
    pk = L["peak"]
    # width profile: quick swell to the peak, then taper to a sharp tip
    prof = np.where(s < pk, 0.75 + 0.25 * np.sin(np.pi / 2 * s / pk), np.cos(np.pi / 2 * (s - pk) / (1 - pk)) ** 0.9)
    prof[-1] = 0.0
    hw = w0 * prof
    th = L["thick"] * np.maximum(prof, 0.0)
    V, F = [], []
    tang = np.gradient(path, axis=0)
    tang = _n(tang)
    rings = []
    for i in range(n):
        p = path[i]
        out = _n(p - center)
        g = head.head_sc.grad(p[None])[0]
        out = _n(out * 0.4 + g * 0.6)
        b = _n(np.cross(tang[i], out))
        o = _n(np.cross(b, tang[i]))
        if L["twist"]:
            a = L["twist"] * s[i]
            b, o = b * math.cos(a) + o * math.sin(a), -b * math.sin(a) + o * math.cos(a)
        if i == n - 1:
            rings.append([len(V)])
            V.append(p)
            continue
        w, t = hw[i], th[i]
        # lens: edge, top ridge (outward), edge, bottom (slightly concave towards the skull)
        sec = [(-w, 0.0), (-w * 0.5, t * 0.75), (0.0, t), (w * 0.5, t * 0.75), (w, 0.0),
               (w * 0.35, -t * 0.35), (-w * 0.35, -t * 0.35)]
        ring = []
        for (u, v) in sec:
            ring.append(len(V))
            V.append(p + b * u + o * v)
        rings.append(ring)
    k = len(rings[0])
    F.append(tuple(reversed(rings[0])))
    for i in range(n - 2):
        a, c = rings[i], rings[i + 1]
        for j in range(k):
            F.append((a[j], a[(j + 1) % k], c[(j + 1) % k], c[j]))
    tip = rings[-1][0]
    a = rings[-2]
    for j in range(k):
        F.append((a[j], a[(j + 1) % k], tip))
    return np.array(V), F


def orient_faces(V, F, center):
    """Flip faces pointing towards the centre of their lock path (keeps normals outward)."""
    return F


def hair_normals(V, F, center=HEAD_C, sphere_mix=0.55, radii=(0.12, 0.12, 0.16)):
    """Smooth hair shading: geometric normals blended with an ellipsoid around the head."""
    V = np.asarray(V)
    acc = np.zeros_like(V)
    for f in F:
        p = V[list(f)]
        if len(f) == 3:
            nn = np.cross(p[1] - p[0], p[2] - p[0])
        else:
            nn = np.cross(p[2] - p[0], p[3] - p[1])
        for i in f:
            acc[i] += nn
    Ng = _n(acc)
    Ns = _n((V - center) / np.array(radii) ** 2)
    return _n(Ng * (1 - sphere_mix) + Ns * sphere_mix), Ng


def catmull(pts, n):
    pts = np.asarray(pts, dtype=np.float64)
    P = np.vstack([pts[0] * 2 - pts[1], pts, pts[-1] * 2 - pts[-2]])
    out = []
    segs = len(pts) - 1
    for i in range(n):
        u = i / (n - 1) * segs
        k = min(int(u), segs - 1)
        t = u - k
        p0, p1, p2, p3 = P[k], P[k + 1], P[k + 2], P[k + 3]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                          + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    return np.array(out)


def path_lock(head, root_az, root_el, waypoints, width=0.03, thick_ratio=0.4, layer=0, segs=12,
              root_depth=0.004, twist=0.0, width_peak=0.2, margin0=0.004):
    """Lock through explicit world waypoints (Catmull-Rom), pushed out of head/body."""
    root = head.surface(az_el(root_az, root_el), -root_depth)
    path = catmull([root] + [np.asarray(w, dtype=np.float64) for w in waypoints], segs * 3)
    path = _resample(path, segs + 1)
    s = np.linspace(0, 1, segs + 1)
    margin = margin0 + layer * 0.0045 + width * thick_ratio * 0.5
    path = head.push_out(path, np.where(s > 0.02, margin, -root_depth))
    path = _resample(path, segs + 1)
    return dict(path=path, width=width, thick=width * thick_ratio, flat=1.0, twist=twist,
                peak=width_peak)
