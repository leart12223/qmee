"""Garment toolkit: parametric cloth tubes shrink-wrapped onto the union of both base bodies,
ribbons (collars / ties / straps), hem facings, and skinning helpers for loose cloth."""
import math

import numpy as np

import anatomy as A
import core as K
import sdf as S


def _n(v):
    v = np.asarray(v, dtype=np.float64)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


_BODY = None


def body_sdf():
    """Union of the male and female bodies (garments must fit both) + both heads."""
    global _BODY
    if _BODY is None:
        sc = S.Scene()
        for sex in ("m", "f"):
            sc.add(A.body_scene(sex))
        sc.add(A.head_scene("m"))
        _BODY = sc
    return _BODY


def polyline_eval(pts, t):
    """Piecewise-linear centreline (arc-length param) evaluated at t (array 0..1)."""
    pts = np.asarray(pts, dtype=np.float64)
    seg = np.linalg.norm(np.diff(pts, axis=0), axis=1)
    cum = np.concatenate([[0], np.cumsum(seg)]) / seg.sum()
    out = np.stack([np.interp(t, cum, pts[:, i]) for i in range(3)], axis=1)
    return out


def smooth_curve(pts, n):
    import hairgen as H
    return H.catmull(pts, n)


class Tube:
    """Cloth tube around a centreline.

    centre: (nT,3) points; front: (nT,3) reference 'front' vectors (perp. to the tangent);
    angle 0 = front, increasing toward the character's LEFT side vector (tangent x front sign
    chosen so that for a vertical up-going tube the side vector is +X).
    radius(t, a) -> (nT, nA) design radius (may be ellipse/pleats); ease(t, a) -> wrap offset.
    a0..a1 angular range in degrees (360 closed)."""

    def __init__(self, centre, front, a0=0, a1=360, nA=24, radius=None, ease=0.015, wrap=True,
                 smooth_wrap=2, up_axis=None):
        self.C = np.asarray(centre, dtype=np.float64)
        nT = len(self.C)
        T = np.gradient(self.C, axis=0)
        T = _n(T)
        F = _n(np.asarray(front, dtype=np.float64) * np.ones((nT, 3)))
        F = _n(F - T * (F * T).sum(1, keepdims=True))
        Sd = _n(np.cross(F, T))      # side vector
        if up_axis is not None:
            pass
        self.T, self.F, self.Sd = T, F, Sd
        self.closed = (a1 - a0) >= 359.9
        self.nA = nA
        nAv = nA if self.closed else nA + 1
        self.ang = np.radians(a0 + (a1 - a0) * np.arange(nAv) / nA)
        self.t = np.linspace(0, 1, nT)
        D = (np.cos(self.ang)[None, :, None] * F[:, None, :] + np.sin(self.ang)[None, :, None] * Sd[:, None, :])
        self.D = D
        R = np.zeros((nT, nAv))
        if radius is not None:
            R = np.asarray(radius(self.t[:, None], np.degrees(self.ang)[None, :]), dtype=np.float64) * np.ones((nT, nAv))
        if wrap:
            e = ease(self.t[:, None], np.degrees(self.ang)[None, :]) if callable(ease) else ease
            e = np.asarray(e, dtype=np.float64) * np.ones((nT, nAv))
            Rw = wrap_radius(self.C, D, e)
            if smooth_wrap:
                Rw = smooth_grid(Rw, smooth_wrap, self.closed)
            R = np.maximum(R, Rw)
        self.R = R
        self.G = self.C[:, None, :] + D * R[..., None]

    def proxy_points(self, depth=0.05):
        """Points near the skeleton (for robust skin weights of loose cloth)."""
        return self.C[:, None, :] + self.D * np.minimum(self.R, depth)[..., None]


def wrap_radius(C, D, ease, rmax=0.45, step=0.004):
    """Largest radius along each ray (from the centreline) where body sdf == ease, marching in
    from outside. Returns (nT, nA)."""
    sc = body_sdf()
    nT, nA = D.shape[:2]
    P0 = C[:, None, :]
    r = np.full((nT, nA), rmax)
    found = np.zeros((nT, nA), dtype=bool)
    # coarse march inward
    rr = rmax
    while rr > 0:
        P = P0 + D * rr
        d = sc.eval(P.reshape(-1, 3)).reshape(nT, nA)
        hit = (~found) & (d < ease)
        r[hit] = rr + step
        found |= hit
        if found.all():
            break
        rr -= step
    r[~found] = 0.0
    # refine by bisection between r-step and r
    lo = np.maximum(r - step, 0)
    hi = r.copy()
    for _ in range(6):
        mid = (lo + hi) / 2
        d = sc.eval((P0 + D * mid[..., None]).reshape(-1, 3)).reshape(nT, nA)
        inside = d < ease
        lo = np.where(inside, mid, lo)
        hi = np.where(inside, hi, mid)
    return np.where(found, hi, 0.0)


def smooth_grid(R, it, closed):
    """Cloth bridges hollows: iterated neighbour average, keeping the max (fills concavities
    between pecs, under the bust, along the spine...)."""
    R = R.copy()
    for _ in range(it):
        if closed:
            a = (np.roll(R, 1, 1) + np.roll(R, -1, 1) + 2 * R) / 4
        else:
            a = R.copy()
            a[:, 1:-1] = (R[:, :-2] + R[:, 2:] + 2 * R[:, 1:-1]) / 4
        b = a.copy()
        b[1:-1] = (a[:-2] + a[2:] + 2 * a[1:-1]) / 4
        R = np.maximum(R, b)
    return R


def grid_mesh(G, closed, flip=False):
    nT, nA = G.shape[:2]
    V = G.reshape(-1, 3)
    F = []
    na = nA if closed else nA - 1
    for i in range(nT - 1):
        for j in range(na):
            j2 = (j + 1) % nA
            a, b, c, d = i * nA + j, i * nA + j2, (i + 1) * nA + j2, (i + 1) * nA + j
            F.append((a, d, c, b) if not flip else (a, b, c, d))
    return V, F


def facing(G, closed, depth_rows=2, thick=0.006, at="end", inward=None):
    """Hem facing: fold the last row inward (thickness) and back up inside the garment.
    Returns V, F of the facing strip (to be merged; shares positions with the hem row)."""
    rows = list(range(G.shape[0]))
    if at == "end":
        e, p1, p2 = G[-1], G[-2], G[max(-3, -G.shape[0])]
    else:
        e, p1, p2 = G[0], G[1], G[min(2, G.shape[0] - 1)]
    nA = G.shape[1]
    # inward direction: towards the centre of the ring
    c = e.mean(0)
    if inward is None:
        inn = _n(c - e)
    else:
        inn = _n(inward)
    r1 = e + inn * thick
    up = p1 - e
    r2 = r1 + up * 0.9
    H = np.stack([e, r1, r2], axis=0)
    V, F = grid_mesh(H, closed, flip=(at == "end"))
    return V, F


def ribbon(path, width, normal, thick=0.004, twist=None, n=None, closed=False, taper=None):
    """Band along a path. normal: (n,3) or (3,) the band's surface normal (out of the band
    plane). Width runs along normal x tangent. Returns a closed thin box strip V, F."""
    P = np.asarray(path, dtype=np.float64)
    n = len(P)
    Tg = _n(np.gradient(P, axis=0)) if not closed else _n(np.roll(P, -1, 0) - np.roll(P, 1, 0))
    N = _n(np.asarray(normal, dtype=np.float64) * np.ones((n, 3)))
    N = _n(N - Tg * (N * Tg).sum(1, keepdims=True))
    B = _n(np.cross(Tg, N))
    w = np.asarray(width, dtype=np.float64) * np.ones(n)
    if taper is not None:
        w = w * taper
    h = thick / 2
    ring = [(-1, -1), (1, -1), (1, 1), (-1, 1)]   # (width side, thickness side)
    V = []
    for i in range(n):
        for (u, v) in ring:
            V.append(P[i] + B[i] * u * w[i] / 2 + N[i] * v * h)
    V = np.array(V)
    F = []
    m = n if closed else n - 1
    for i in range(m):
        i2 = (i + 1) % n
        for k in range(4):
            k2 = (k + 1) % 4
            F.append((i * 4 + k, i2 * 4 + k, i2 * 4 + k2, i * 4 + k2))
    if not closed:
        F.append((3, 2, 1, 0))
        F.append(((n - 1) * 4 + 0, (n - 1) * 4 + 1, (n - 1) * 4 + 2, (n - 1) * 4 + 3))
    return V, F


def push_out(P, margin):
    """Push points out of the union body to at least `margin`."""
    sc = body_sdf()
    P = np.array(P, dtype=np.float64)
    for _ in range(4):
        d = sc.eval(P)
        m = d < margin
        if not m.any():
            break
        g = sc.grad(P[m])
        P[m] += g * (margin - d[m])[:, None]
    return P


# --------------------------------------------------------------------------------------
# skin weights for cloth
# --------------------------------------------------------------------------------------
def skirt_weights(P, top=1.0, bottom=0.3, hips_keep=0.25):
    """Long skirt / coat tail: hips at the waist fading into both thighs by side, with the thigh
    share growing downward (falloff), never more than (1-hips_keep) to keep the hem calm."""
    P = np.asarray(P)
    x, z = P[:, 0], P[:, 2]
    tdown = np.clip((top - z) / (top - bottom), 0, 1)
    side = np.clip(0.5 + x / 0.16, 0, 1)                  # 0 = right, 1 = left
    legshare = (1 - hips_keep) * A.smoothstep(0.0, 1.0, tdown)
    W = {b: np.zeros(len(P)) for b in K.DEFORM}
    W["hips"] = 1 - legshare
    W["thigh.L"] = legshare * side
    W["thigh.R"] = legshare * (1 - side)
    return W


def blend_weights(Wa, Wb, t):
    keys = set(Wa) | set(Wb)
    n = len(t)
    return {k: Wa.get(k, np.zeros(n)) * (1 - t) + Wb.get(k, np.zeros(n)) * t for k in keys}


class Builder:
    """Collects pieces (V, F, material, weights, outline width) and builds one skinned mesh."""

    def __init__(self, name):
        self.name = name
        self.V, self.F, self.fm, self.W, self.OW = [], [], [], [], []
        self.mats = []
        self.n = 0

    def add(self, V, F, mat, W=None, weight_points=None, ow=1.0, rigid=None):
        V = np.asarray(V, dtype=np.float64)
        if mat not in self.mats:
            self.mats.append(mat)
        mi = self.mats.index(mat)
        if rigid is not None:
            W = {rigid: np.ones(len(V))}
        elif W is None:
            W = A.body_weights(V if weight_points is None else np.asarray(weight_points).reshape(-1, 3))
        self.V.append(V)
        self.F += [tuple(i + self.n for i in f) for f in F]
        self.fm += [mi] * len(F)
        self.W.append(W)
        self.OW.append(np.full(len(V), ow) if np.ndim(ow) == 0 else np.asarray(ow))
        self.n += len(V)

    def build(self, arm, colors=None):
        V = np.vstack(self.V)
        keys = set()
        for w in self.W:
            keys |= set(w)
        W = {k: np.concatenate([w.get(k, np.zeros(len(v))) for w, v in zip(self.W, self.V)]) for k in keys}
        o = K.build_mesh(self.name, V, self.F, mats=self.mats, fmat=self.fm, W=W,
                         outline_w=np.concatenate(self.OW), arm=arm, colors=colors)
        return o
