"""Tiny numpy signed-distance-field modeller used for every organic shape in the v2 kit.

A Scene is an ordered list of operations. Each operation combines a primitive with the running
field: smooth union (k = blend radius), smooth subtraction or smooth intersection. Fields are
evaluated on a voxel grid (restricted to each primitive's padded bounding box, which keeps the
sign exact everywhere and the value exact near the final surface) and meshed with marching
cubes. The same Scene can be evaluated at arbitrary points, which is used to project remeshed
vertices back onto the exact surface and to compute analytic (perfectly smooth) normals.

All coordinates are Blender world space (+Z up, character faces -Y, character's left is +X).
"""
import math

import numpy as np

BIG = 1.0


def _v(x):
    return np.asarray(x, dtype=np.float64)


def _norm(v):
    v = _v(v)
    return v / (np.linalg.norm(v) + 1e-12)


def frame_from_axis(axis, up_hint=(0, -1, 0)):
    """3x3 matrix whose columns are (u, v, w) with w = axis (normalised)."""
    w = _norm(axis)
    h = _v(up_hint)
    if abs(np.dot(h, w)) > 0.95:
        h = _v((1, 0, 0)) if abs(w[0]) < 0.9 else _v((0, 0, 1))
    u = _norm(np.cross(h, w))
    v = np.cross(w, u)
    return np.stack([u, v, w], axis=1)


def rot_xyz(rx=0, ry=0, rz=0):
    """Rotation matrix from Euler XYZ degrees."""
    rx, ry, rz = (math.radians(a) for a in (rx, ry, rz))
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


# --------------------------------------------------------------------------------------
# primitives: each has .aabb (lo, hi) and .eval(P) for P of shape (..., 3)
# --------------------------------------------------------------------------------------
class Prim:
    aabb = None

    def eval(self, P):
        raise NotImplementedError


class Sphere(Prim):
    def __init__(self, c, r):
        self.c, self.r = _v(c), float(r)
        self.aabb = (self.c - r, self.c + r)

    def eval(self, P):
        return np.linalg.norm(P - self.c, axis=-1) - self.r


class Ellipsoid(Prim):
    """Approximate ellipsoid distance (iq). R: 3x3 rotation (columns = local axes in world)."""

    def __init__(self, c, radii, R=None):
        self.c, self.r = _v(c), _v(radii)
        self.R = np.eye(3) if R is None else _v(R)
        ext = np.abs(self.R) @ self.r
        self.aabb = (self.c - ext, self.c + ext)

    def eval(self, P):
        q = (P - self.c) @ self.R
        k0 = np.linalg.norm(q / self.r, axis=-1)
        k1 = np.linalg.norm(q / (self.r * self.r), axis=-1)
        return k0 * (k0 - 1.0) / (k1 + 1e-12)


class RoundCone(Prim):
    """Capsule with different end radii (exact, iq). Optional elliptical cross-section via
    squash=(su, sv) applied in a frame around the axis (orient = hint vector for su axis)."""

    def __init__(self, a, b, ra, rb, squash=None, orient=(0, -1, 0)):
        self.a, self.b, self.ra, self.rb = _v(a), _v(b), float(ra), float(rb)
        self.squash = squash
        self.F = frame_from_axis(self.b - self.a, orient)
        r = max(ra, rb) * (max(squash) if squash else 1.0)
        lo = np.minimum(self.a, self.b) - r
        hi = np.maximum(self.a, self.b) + r
        self.aabb = (lo, hi)

    def eval(self, P):
        a, b = self.a, self.b
        s = 1.0
        if self.squash:
            su, sv = self.squash
            q = (P - a) @ self.F
            q = q / np.array([su, sv, 1.0])
            L = np.linalg.norm(b - a)
            a = np.zeros(3)
            b = np.array([0, 0, L])
            P = q
            s = min(su, sv, 1.0)
        ba = b - a
        l2 = float(np.dot(ba, ba))
        rr = self.ra - self.rb
        a2 = l2 - rr * rr
        il2 = 1.0 / l2
        pa = P - a
        y = pa @ ba
        z = y - l2
        xv = pa * l2 - y[..., None] * ba
        x2 = (xv * xv).sum(-1)
        y2 = y * y * l2
        z2 = z * z * l2
        k = np.sign(rr) * rr * rr * x2
        d3 = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - self.ra
        d1 = np.sqrt(x2 + z2) * il2 - self.rb
        d2 = np.sqrt(x2 + y2) * il2 - self.ra
        out = np.where(np.sign(y) * a2 * y2 < k, d2, d3)
        out = np.where(np.sign(z) * a2 * z2 > k, d1, out)
        return out * s


class Chain(Prim):
    """Poly-line of round cones (hard-unioned): points + radii. Good for tails, fingers, horns."""

    def __init__(self, pts, radii, squash=None, orient=(0, -1, 0)):
        self.parts = [RoundCone(pts[i], pts[i + 1], radii[i], radii[i + 1], squash, orient)
                      for i in range(len(pts) - 1)]
        lo = np.min([p.aabb[0] for p in self.parts], axis=0)
        hi = np.max([p.aabb[1] for p in self.parts], axis=0)
        self.aabb = (lo, hi)

    def eval(self, P):
        d = self.parts[0].eval(P)
        for p in self.parts[1:]:
            d = np.minimum(d, p.eval(P))
        return d


class Box(Prim):
    """Rounded box. half = half extents, R rotation, rad = rounding radius."""

    def __init__(self, c, half, R=None, rad=0.0):
        self.c, self.h = _v(c), _v(half)
        self.R = np.eye(3) if R is None else _v(R)
        self.rad = rad
        ext = np.abs(self.R) @ (self.h + rad)
        self.aabb = (self.c - ext, self.c + ext)

    def eval(self, P):
        q = np.abs((P - self.c) @ self.R) - self.h
        out = np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(np.max(q, axis=-1), 0)
        return out - self.rad


class Plane(Prim):
    """Half space: negative on the side opposite to n (n points outward)."""

    def __init__(self, p, n):
        self.p, self.n = _v(p), _norm(n)
        self.aabb = None

    def eval(self, P):
        return (P - self.p) @ self.n


class Torus(Prim):
    def __init__(self, c, R, r, axis=(0, 0, 1)):
        self.c, self.Rr, self.r = _v(c), R, r
        self.F = frame_from_axis(axis)
        self.aabb = (self.c - (R + r), self.c + (R + r))

    def eval(self, P):
        q = (P - self.c) @ self.F
        xy = np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2) - self.Rr
        return np.sqrt(xy ** 2 + q[..., 2] ** 2) - self.r


class Func(Prim):
    """Arbitrary field function f(P) with a given aabb (or None for global)."""

    def __init__(self, f, aabb=None):
        self.f = f
        self.aabb = None if aabb is None else (_v(aabb[0]), _v(aabb[1]))

    def eval(self, P):
        return self.f(P)


class Shell(Prim):
    """|d| - t of another primitive or scene (a thin skin around a surface)."""

    def __init__(self, inner, t, offset=0.0):
        self.inner, self.t, self.off = inner, t, offset
        if inner.aabb is not None:
            pad = abs(offset) + t
            self.aabb = (inner.aabb[0] - pad, inner.aabb[1] + pad)

    def eval(self, P):
        return np.abs(self.inner.eval(P) - self.off) - self.t


# --------------------------------------------------------------------------------------
# blending
# --------------------------------------------------------------------------------------
def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


class Scene(Prim):
    """Ordered CSG. ops: (mode, prim, k) with mode in add/sub/int. Also usable as a primitive."""

    def __init__(self):
        self.ops = []
        self.aabb = None

    def add(self, prim, k=0.0):
        self.ops.append(("add", prim, k))
        self._grow(prim, k)
        return self

    def sub(self, prim, k=0.0):
        self.ops.append(("sub", prim, k))
        return self

    def inter(self, prim, k=0.0):
        self.ops.append(("int", prim, k))
        return self

    def _grow(self, prim, k):
        if prim.aabb is None:
            return
        lo, hi = prim.aabb[0] - k, prim.aabb[1] + k
        if self.aabb is None:
            self.aabb = (lo.copy(), hi.copy())
        else:
            self.aabb = (np.minimum(self.aabb[0], lo), np.maximum(self.aabb[1], hi))

    # point evaluation (exact composition, no bbox restriction)
    def eval(self, P):
        P = _v(P)
        d = np.full(P.shape[:-1], BIG)
        for mode, prim, k in self.ops:
            e = prim.eval(P)
            if mode == "add":
                d = smin(d, e, k)
            elif mode == "sub":
                d = smax(d, -e, k)
            else:
                d = smax(d, e, k)
        return d

    def grad(self, P, eps=4e-4):
        P = _v(P)
        g = np.zeros_like(P)
        for i in range(3):
            o = np.zeros(3)
            o[i] = eps
            g[..., i] = self.eval(P + o) - self.eval(P - o)
        n = np.linalg.norm(g, axis=-1, keepdims=True)
        return g / (n + 1e-12)

    # grid evaluation with bbox restriction
    def grid(self, lo, hi, h):
        lo, hi = _v(lo), _v(hi)
        n = np.ceil((hi - lo) / h).astype(int) + 1
        d = np.full(n, BIG, dtype=np.float32)
        axes = [lo[i] + h * np.arange(n[i]) for i in range(3)]

        def sl(prim, pad):
            if prim.aabb is None:
                return (slice(0, n[0]), slice(0, n[1]), slice(0, n[2]))
            a = np.floor((prim.aabb[0] - pad - lo) / h).astype(int)
            b = np.ceil((prim.aabb[1] + pad - lo) / h).astype(int) + 1
            a = np.clip(a, 0, n)
            b = np.clip(b, 0, n)
            return tuple(slice(a[i], b[i]) for i in range(3))

        for mode, prim, k in self.ops:
            pad = 2 * k + 3 * h
            s = sl(prim, pad) if mode != "int" else (slice(0, n[0]), slice(0, n[1]), slice(0, n[2]))
            if any(x.start >= x.stop for x in s):
                continue
            X, Y, Z = np.meshgrid(axes[0][s[0]], axes[1][s[1]], axes[2][s[2]], indexing="ij")
            P = np.stack([X, Y, Z], axis=-1)
            e = prim.eval(P).astype(np.float32)
            cur = d[s]
            if mode == "add":
                d[s] = smin(cur, e, k)
            elif mode == "sub":
                d[s] = smax(cur, -e, k)
            else:
                d[s] = smax(cur, e, k)
        return d, lo


def marching_cubes(scene, h, lo=None, hi=None, pad=0.02):
    """Mesh the zero level set. Returns verts (N,3) float64 world coords and faces (M,3)."""
    from skimage import measure
    if lo is None:
        lo, hi = scene.aabb
    lo = _v(lo) - pad
    hi = _v(hi) + pad
    d, origin = scene.grid(lo, hi, h)
    # close the volume so the surface is watertight even if it touches the bounds
    d[0, :, :] = d[-1, :, :] = BIG
    d[:, 0, :] = d[:, -1, :] = BIG
    d[:, :, 0] = d[:, :, -1] = BIG
    verts, faces, _, _ = measure.marching_cubes(d, level=0.0, spacing=(h, h, h))
    verts = verts + origin
    # skimage returns faces with inward winding for SDF (negative inside); flip
    faces = faces[:, ::-1]
    return verts.astype(np.float64), faces.astype(np.int64)


def project(scene, P, iters=4):
    """Newton-project points onto the zero level set."""
    P = _v(P).copy()
    for _ in range(iters):
        d = scene.eval(P)
        g = scene.grad(P)
        P = P - d[:, None] * g
    return P
