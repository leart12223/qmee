"""Procedural anime face textures (numpy, anti-aliased 2D distance fields).

Face space: x (character's left = +x) and z (up) in metres, covering A.FACE_BOX.
Images are returned bottom-up (row 0 = lowest z) as Blender expects.

eye texture (material 'eye'):   RGB = greyscale iris (tinted by the material colour),
                                lashes / lines / mouth / pupil black; A = feature mask.
emissive texture:               sclera white (with lid shadow band) + iris highlights.
brow texture (material 'hair'): RGB white, A = brow mask (tinted with the hair colour).
"""
import math

import numpy as np

RES = 512


class Canvas:
    def __init__(self, box, res=RES):
        x0, x1, z0, z1 = box
        self.px = (x1 - x0) / res
        xs = x0 + (np.arange(res) + 0.5) * self.px
        zs = z0 + (np.arange(res) + 0.5) * self.px
        X, Z = np.meshgrid(xs, zs)
        self.P = np.stack([X, Z], axis=-1)
        self.res = res

    def cov(self, d, soft=1.0, scale=1.0):
        return np.clip(0.5 - d * scale / (self.px * soft), 0, 1)


def bezier(p0, p1, p2, p3, n=24):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2, p3 = map(np.asarray, (p0, p1, p2, p3))
    return ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3


def seg_dist(P, a, b):
    ab = b - a
    t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-14), 0, 1)
    return np.linalg.norm(P - (a + t[..., None] * ab), axis=-1), t


def stroke(P, pts, widths):
    """Distance to a variable-width polyline (widths = full width per point)."""
    pts = np.asarray(pts, dtype=np.float64)
    widths = np.asarray(widths, dtype=np.float64)
    d = np.full(P.shape[:-1], 1.0)
    for i in range(len(pts) - 1):
        di, t = seg_dist(P, pts[i], pts[i + 1])
        w = (widths[i] * (1 - t) + widths[i + 1] * t) * 0.5
        d = np.minimum(d, di - w)
    return d


def polygon(P, pts):
    """Signed distance to a closed polygon (negative inside)."""
    pts = np.asarray(pts, dtype=np.float64)
    n = len(pts)
    d = np.full(P.shape[:-1], 1.0)
    inside = np.zeros(P.shape[:-1], dtype=bool)
    x, y = P[..., 0], P[..., 1]
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        di, _ = seg_dist(P, a, b)
        d = np.minimum(d, di)
        cond = (a[1] > y) != (b[1] > y)
        xint = (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] + 1e-18) + a[0]
        inside ^= cond & (x < xint)
    return np.where(inside, -d, d)


def ellipse(P, c, rx, rz, ang=0.0):
    q = P - np.asarray(c)
    ca, sa = math.cos(ang), math.sin(ang)
    u = q[..., 0] * ca + q[..., 1] * sa
    v = -q[..., 0] * sa + q[..., 1] * ca
    k = np.sqrt((u / rx) ** 2 + (v / rz) ** 2)
    return (k - 1) * min(rx, rz)


def taper(n, w0, w1, power=1.0, end_taper=0.0):
    t = np.linspace(0, 1, n)
    w = w0 + (w1 - w0) * t ** power
    if end_taper:
        w = w * np.clip((1 - t) / end_taper, 0, 1) ** 0.6 + 1e-5
    return w


# --------------------------------------------------------------------------------------
# styles
# --------------------------------------------------------------------------------------
STYLES = {
    # cx, cz: eye centre; inner/outer corner (ex outward, ez); upper lid control pts;
    # lower lid control pts; iris (dx, dz, rx, rz); lash widths (inner, outer); wing; brow
    "m_sharp": dict(cx=0.0318, cz=1.6405, inner=(-0.0128, -0.0012), outer=(0.0150, 0.0032),
                    up=((-0.0095, 0.0068), (0.0045, 0.0096)), low=((0.0100, -0.0048), (-0.0040, -0.0068)),
                    iris=(0.0008, 0.0004, 0.0064, 0.0083), pupil=(0.0023, 0.0040),
                    lash=(0.0007, 0.0024), wing=(0.0036, 0.0026), crease=0.0030,
                    brow=dict(pts=((0.0105, 1.6588), (0.022, 1.6620), (0.036, 1.6652), (0.0505, 1.6650)),
                              w=(0.0026, 0.0009), lift=0.0)),
    "m_soft": dict(cx=0.0316, cz=1.6400, inner=(-0.0128, -0.0018), outer=(0.0150, 0.0012),
                   up=((-0.0100, 0.0085), (0.0040, 0.0108)), low=((0.0105, -0.0060), (-0.0040, -0.0078)),
                   iris=(0.0006, 0.0003, 0.0071, 0.0091), pupil=(0.0025, 0.0043),
                   lash=(0.0007, 0.0021), wing=(0.0024, 0.0012), crease=0.0032,
                   brow=dict(pts=((0.0110, 1.6630), (0.022, 1.6672), (0.036, 1.6690), (0.0495, 1.6660)),
                             w=(0.0021, 0.0008), lift=0.0)),
    "f_soft": dict(cx=0.0312, cz=1.6395, inner=(-0.0130, -0.0020), outer=(0.0160, 0.0020),
                   up=((-0.0105, 0.0098), (0.0040, 0.0122)), low=((0.0110, -0.0068), (-0.0040, -0.0088)),
                   iris=(0.0006, 0.0002, 0.0078, 0.0100), pupil=(0.0027, 0.0047),
                   lash=(0.0007, 0.0026), wing=(0.0040, 0.0026), crease=0.0034, flicks=True,
                   brow=dict(pts=((0.0120, 1.6655), (0.022, 1.6698), (0.035, 1.6712), (0.0480, 1.6680)),
                             w=(0.0015, 0.0006), lift=0.0)),
    "f_sharp": dict(cx=0.0314, cz=1.6400, inner=(-0.0130, -0.0014), outer=(0.0158, 0.0042),
                    up=((-0.0100, 0.0080), (0.0050, 0.0110)), low=((0.0110, -0.0052), (-0.0040, -0.0078)),
                    iris=(0.0008, 0.0004, 0.0071, 0.0092), pupil=(0.0024, 0.0044),
                    lash=(0.0006, 0.0024), wing=(0.0046, 0.0036), crease=0.0032, flicks=True,
                    brow=dict(pts=((0.0115, 1.6625), (0.022, 1.6662), (0.036, 1.6690), (0.0490, 1.6672)),
                              w=(0.0017, 0.0006), lift=0.0)),
}
MOUTH = {
    "m": dict(pts=((-0.0078, 1.5822), (-0.003, 1.5816), (0.003, 1.5816), (0.0078, 1.5822)), w=0.0009),
    "f": dict(pts=((-0.0058, 1.5824), (-0.002, 1.5818), (0.002, 1.5818), (0.0058, 1.5824)), w=0.0008),
}


EYE_SCALE = 1.32   # anime-size eyes


def paint(style, box):
    st = STYLES[style]
    sex = style[0]
    cv = Canvas(box)
    P = cv.P
    H = cv.res
    base = np.zeros((H, H, 3))            # base colour (iris greyscale, else black)
    alpha = np.zeros((H, H))
    emis = np.zeros((H, H, 3))
    brow = np.zeros((H, H))
    ecov = lambda d, soft=1.0: cv.cov(d, soft, EYE_SCALE)
    for sx in (1, -1):
        # local eye coordinates: ex outward, ez up
        E = np.stack([(P[..., 0] - st["cx"] * sx) * sx, P[..., 1] - st["cz"]], axis=-1) / EYE_SCALE
        inner, outer = np.array(st["inner"]), np.array(st["outer"])
        upper = bezier(inner, st["up"][0], st["up"][1], outer, 32)
        lower = bezier(outer, st["low"][0], st["low"][1], inner, 32)
        opening = polygon(E, np.vstack([upper[:-1], lower[:-1]]))
        o_cov = ecov(opening)
        # iris
        ix, iz, rx, rz = st["iris"]
        d_iris = ellipse(E, (ix * sx * sx, iz), rx, rz)
        i_cov = ecov(d_iris) * o_cov
        rel = np.clip((E[..., 1] - (iz - rz)) / (2 * rz), 0, 1)       # 0 bottom .. 1 top
        iris_val = 0.95 - 0.62 * rel ** 1.3
        # lighter crescent at the bottom
        cres = ecov(ellipse(E, (ix, iz - rz * 0.45), rx * 0.62, rz * 0.38), 3.0)
        iris_val = iris_val + 0.25 * cres
        # darker rim
        rim = np.clip(1 - np.abs(d_iris + 0.0004) / 0.0006, 0, 1)
        iris_val = iris_val * (1 - 0.65 * rim)
        # pupil
        pr, pz = st["pupil"]
        p_cov = ecov(ellipse(E, (ix, iz + 0.0004), pr, pz))
        iris_val = iris_val * (1 - 0.88 * p_cov)
        # shadow cast by the upper lid
        lid_sh = ecov(polygon(E, np.vstack([upper, upper[::-1] - np.array([0, 0.0032])])), 2.0)
        iris_val = iris_val * (1 - 0.45 * lid_sh)
        iris_val = np.clip(iris_val, 0, 1)
        # sclera emissive (white, with lid shadow band), only where not iris
        scl = o_cov * (1 - i_cov)
        sc_col = np.array([0.97, 0.97, 1.0]) * (1 - lid_sh[..., None]) + np.array([0.74, 0.76, 0.88]) * lid_sh[..., None]
        emis += scl[..., None] * sc_col
        base = base * (1 - i_cov[..., None]) + iris_val[..., None] * i_cov[..., None]
        alpha = np.maximum(alpha, o_cov)
        # highlights (same screen side for both eyes: toward character's right, -x)
        hx = -0.0027 * sx  # in local ex coordinates (ex = x*sx) -> world -x
        h1 = ecov(ellipse(E, (ix + hx, iz + rz * 0.42), rx * 0.32, rz * 0.28)) * o_cov
        h2 = ecov(ellipse(E, (ix - hx * 0.9, iz - rz * 0.42), rx * 0.15, rz * 0.13)) * o_cov
        hl = np.maximum(h1, h2)
        emis = emis * (1 - hl[..., None]) + hl[..., None]
        base = base * (1 - hl[..., None])
        # lines (black, in alpha with base 0)
        lw0, lw1 = st["lash"]
        n = len(upper)
        wl = taper(n, lw0, lw1, 1.6)
        lines = ecov(stroke(E, upper - np.array([0, -0.0003]), wl))
        wx, wz = st["wing"]
        wing = np.array([outer, outer + np.array([wx * 0.55, wz * 0.45]), outer + np.array([wx, wz])])
        lines = np.maximum(lines, ecov(stroke(E, wing, [lw1, lw1 * 0.6, 0.0002])))
        if st.get("flicks"):
            for k, (a, L) in enumerate([(0.15, 0.0022), (0.45, 0.0019)]):
                p0 = outer + np.array([wx * a, wz * a])
                p1 = p0 + np.array([L * 0.55, L * 0.9])
                lines = np.maximum(lines, ecov(stroke(E, [p0, p1], [lw1 * 0.55, 0.0002])))
        # lower lid line (outer part)
        lo = lower[:int(n * 0.55)]
        lines = np.maximum(lines, ecov(stroke(E, lo, taper(len(lo), 0.00055, 0.0001))))
        # upper lid crease (double eyelid)
        cr = upper[int(n * 0.35):int(n * 0.92)] + np.array([0.0006, st["crease"]])
        lines = np.maximum(lines, 0.85 * ecov(stroke(E, cr, taper(len(cr), 0.0001, 0.00045, 1.0, 0.25))))
        base = base * (1 - lines[..., None])
        emis = emis * (1 - lines[..., None])
        alpha = np.maximum(alpha, lines)
        # brow (hair coloured)
        b = st["brow"]
        bp = bezier(*[np.array(p) * np.array([sx, 1]) + np.array([0.004 * sx, 0.0045]) for p in b["pts"]], 24)
        bw = taper(24, b["w"][0], b["w"][1], 0.8, 0.12)
        brow = np.maximum(brow, cv.cov(stroke(P, bp, bw)))
    # mouth + nose (black)
    m = MOUTH[sex]
    mp = bezier(*[np.array(p) for p in m["pts"]], 20)
    mw = np.sin(np.linspace(0.15, math.pi - 0.15, 20)) ** 0.6 * m["w"] + 0.0001
    mouth = cv.cov(stroke(P, mp, mw))
    if sex == "f":
        mouth = np.maximum(mouth, 0.6 * cv.cov(stroke(P, [(-0.0022, 1.5788), (0.0022, 1.5788)], [0.0001, 0.00045])))
    nose = 0.8 * cv.cov(stroke(P, [(0.0012, 1.6152), (0.0036, 1.6128)], [0.0006, 0.0002]))
    feat = np.maximum(mouth, nose)
    base = base * (1 - feat[..., None])
    emis = emis * (1 - feat[..., None])
    alpha = np.maximum(alpha, feat)
    eye_rgba = np.dstack([base, alpha])
    brow_rgba = np.dstack([np.ones((H, H, 3)), brow])
    return eye_rgba, np.clip(emis, 0, 1), brow_rgba


def to_png(arr, path):
    from PIL import Image
    a = np.clip(arr, 0, 1)
    a = (a[::-1] * 255 + 0.5).astype(np.uint8)   # bottom-up -> PNG top-down
    Image.fromarray(a).save(path, optimize=True)
    return path
