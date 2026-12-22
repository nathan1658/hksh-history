"""Leaf atlas (2 x 2 branch clusters), grass strip and palm frond.

Every leaf is a curved, veined surface placed on a grown twig, rasterised at 3 x 3
supersampling into geometry buffers and only then coloured, so albedo, normal,
translucency and alpha agree exactly. Nothing is lit; only a soft depth tint
separates the inner from the outer leaves."""
import sys

from lib import *

CELL = 1024
S = 3
Q = CELL * S
SRC, LIC = 'procedural (modelled leaves)', 'CC0-1.0'


def lin(*h):
    return np.stack([hexlin(x) for x in h])


def profile(kind, k=72):
    t = np.linspace(0, 1, k)
    c = lambda a, b: np.clip(t, 1e-9, 1) ** a * np.clip(1 - t, 0, 1) ** b
    if kind == 'elliptic':                                     # Ficus microcarpa: blunt, widest in the middle
        p = c(0.62, 0.55)
    elif kind == 'ovate':                                      # camphor / hackberry: widest low, drawn-out tip
        p = c(0.55, 1.15) * (1 - 0.35 * sstep(0.72, 0.95, t)) + 0.030 * sstep(0.7, 0.9, t) * (1 - t) ** 0.5
    elif kind == 'obovate':                                    # hedge plants: spoon shaped
        p = c(0.95, 0.42)
    elif kind == 'lobe':                                       # half of a Bauhinia leaf
        p = c(0.42, 0.42)
    elif kind == 'petal':
        p = np.clip(t, 1e-9, 1) ** 1.25 * np.clip(1 - t, 0, 1) ** 0.50 + 0.10 * np.clip(1 - t, 0, 1) ** 2 * (t > 0)
    elif kind == 'lance':
        p = c(0.45, 1.0)
    p = p / p.max()
    p[0], p[-1] = max(p[0], 0.03), 0.0
    return p


KINDS = ['elliptic', 'ovate', 'obovate', 'lobe', 'petal', 'lance']
PROF = np.stack([profile(k) for k in KINDS])


class Plant:
    def __init__(self, seed, size=Q):
        self.rng = np.random.default_rng(seed)
        self.n = size
        self.leaf = []
        self.twig = []

    def line(self, p, heading, length, z, rise, wander, step=16.0, hold=0.0):
        """Wandering twig axis from p; returns points and headings. hold pulls it back to its first heading."""
        r = self.rng
        k = max(4, int(length / step))
        pts, hd = [np.array([p[0], p[1], z])], [heading]
        h, w = heading, 0.0
        for i in range(k):
            w = w * 0.8 + r.normal(0, wander) - hold * (h - heading)
            h += w
            t = (i + 1) / k
            pts.append(np.array([pts[-1][0] + np.cos(h) * length / k, pts[-1][1] + np.sin(h) * length / k, z + rise * t - 0.35 * abs(rise) * t * t]))
            hd.append(h)
        return np.array(pts), np.array(hd)

    def add(self, **k):
        k['stalk'] = len(self.twig) - 1 if self.twig and len(self.twig[-1][0]) < 4 else None
        self.leaf.append(k)


def grow(pl, prim, sub, leaf, layers):
    """Twigs radiating from the cell centre in a few storeys, side twigs, leaves on nodes."""
    r = pl.rng
    c = pl.n / 2
    for ly in layers:
        k = ly['n']
        a0 = r.random() * 6.283
        for i in range(k):
            h = a0 + (i + r.uniform(-0.30, 0.30)) * 6.283 / k
            L = pl.n * r.uniform(*ly['len'])
            z = ly['z'] + r.uniform(-20, 20)
            pts, hd = pl.line((c + r.normal(0, 26), c + r.normal(0, 26)), h, L, z, ly['rise'], prim['wander'], hold=0.012)
            R = np.linspace(prim['r'], prim['r'] * 0.32, len(pts))
            pl.twig.append((pts, R))
            leaf(pl, pts, hd, ly, 0, 0.16)
            ns = r.integers(*sub['n'])
            side = r.choice([-1, 1])
            for j in range(ns):
                f = (j + r.uniform(0.35, 0.85)) / ns * 0.80 + 0.12
                m = int(f * (len(pts) - 1))
                side = -side
                h2 = hd[m] + side * r.uniform(*sub['ang'])
                L2 = L * (1 - 0.62 * f) * r.uniform(*sub['len'])
                p2, d2 = pl.line(pts[m], h2, L2, pts[m][2], ly['rise'] * 0.6 + r.uniform(-30, 30), prim['wander'] * 1.3)
                pl.twig.append((p2, np.linspace(R[m] * 0.66, prim['r'] * 0.24, len(p2))))
                leaf(pl, p2, d2, ly, 1, 0.05)


def along(pts, hd, s):
    """Point, heading at arc fraction s."""
    x = s * (len(pts) - 1)
    i = min(int(x), len(pts) - 2)
    f = x - i
    return pts[i] * (1 - f) + pts[i + 1] * f, hd[i] * (1 - f) + hd[i + 1] * f


def raster(pl, margin=0.486):
    n = pl.n
    buf = leafbuf(n, n)

    def inside(q):                                              # keep a gutter between the cells
        a = np.array(q['o'][:2]) / n - 0.5
        b = a + np.array([np.cos(q['yaw']), np.sin(q['yaw'])]) * q['L'] / n * 0.96
        return max(np.abs(a).max(), np.abs(b).max()) < margin - 0.25 * q['W'] / n
    out = {q['stalk'] for q in pl.leaf if not inside(q)}
    pl.leaf = [q for q in pl.leaf if inside(q)]
    keep = []
    for j, (p, r) in enumerate(pl.twig):
        m = np.abs(p[:, :2] / n - 0.5).max(1) < margin - 0.030
        k = len(m) if m.all() else int(np.argmin(m))
        if k >= 2 and not (j in out and len(p) < 4):
            keep.append((p[:k], r[:k]))
    pl.twig = keep
    L = pl.leaf
    get = lambda k, d=0.0: np.array([q.get(k, d) for q in L], float)
    O = np.array([q['o'] for q in L], float)
    F = frames(get('yaw'), get('pitch'), get('roll'))
    for j, q in enumerate(L):                                   # whole flowers are turned as one body
        if 'turn' in q:
            F[j] = F[j] @ q['turn'].T
    leaves(buf, O, F, get('L'), get('W'), np.array([KINDS.index(q['kind']) for q in L]), PROF, get('bend'), get('fold'), get('cup'),
           get('wave'), get('wfr', 2.0), get('wph'), get('twist'), base=0, step=0.66)
    tubes(buf, pl.twig, base=len(L), step=0.6)
    return buf


def finish(pl, buf, colour, dome=0.42, vein=0.10, tint=0.42, density=1.0):
    """Colour the buffers. colour(pl, i, u, v, back) -> rgb, translucency, bump."""
    n = pl.n
    Z, ID, U, V, NX, NY, NZ, _, CNT = buf
    a = ID >= 0
    k = len(pl.leaf)
    lf = a & (ID < k)
    rgb = np.zeros((n, n, 3), f32)
    thin = np.zeros((n, n), f32)
    bump = np.zeros((n, n), f32)
    c, t, b = colour(pl, ID[lf], U[lf], V[lf], NZ[lf] < 0)
    rgb[lf], thin[lf], bump[lf] = c, t, b
    tw = a & ~lf
    j = ID[tw] - k
    rng = np.random.default_rng(1)
    rough = rng.normal(0, 0.12, (n, n)).astype(f32)[tw]
    young = np.clip(np.array([1.35 - np.max(r) / (3.1 * S) for _, r in pl.twig]), 0, 1).astype(f32)[j]
    wood = np.array([0.105, 0.082, 0.056], f32)
    grn = np.array([0.110, 0.130, 0.048], f32)
    rgb[tw] = (wood * (1 - young[:, None]) + grn * young[:, None]) * (1 + rough - 0.22 * np.abs(V[tw]))[:, None]
    # several layers of leaf let less light through
    thin = thin * (0.46 + 0.54 * np.exp(-0.42 * np.clip(CNT - 1, 0, 12)))
    # depth tint: inner leaves sit in their neighbours' shade
    zf = np.where(a, Z, -260).astype(f32)
    w = a.astype(f32)
    near = cv2.dilate(zf, np.ones((9, 9), np.uint8))
    loc = cv2.GaussianBlur(near, (0, 0), 15 * S)
    occ = np.clip((loc - zf) / (62 * S), 0, 1)
    rgb = rgb * (1 - tint * occ)[..., None]
    # veins bulge the blade a little: tilt the normal by the bump gradient
    bs = cv2.GaussianBlur(bump, (0, 0), 0.8)
    gx = cv2.Sobel(bs, cv2.CV_32F, 1, 0, ksize=3) / 8
    gy = cv2.Sobel(bs, cv2.CV_32F, 0, 1, ksize=3) / 8
    nz = np.maximum(np.abs(NZ), 0.30)
    sx, sy = NX / nz - gx * vein * 10 * lf, NY / nz - gy * vein * 10 * lf
    m = np.hypot(sx, sy)
    q = 1.35 * np.tanh(m / 1.35) / np.maximum(m, 1e-6)
    sx, sy = sx * q, sy * q
    # area average with coverage weights
    A = down(w, n // S)
    d = lambda f: down((f * (w[..., None] if f.ndim == 3 else w)).astype(f32), n // S)
    A1 = np.maximum(A, 1e-5)
    rgb, thin = d(rgb) / A1[..., None], d(thin) / A1
    sx, sy = d(sx) / A1, d(sy) / A1
    g = np.arange(n // S, dtype=f32)
    xx, yy = np.meshgrid((g + .5) / (n // S) * 2 - 1, (g + .5) / (n // S) * 2 - 1)
    sx, sy = sx * 0.85 + dome * xx, sy * 0.85 + dome * yy
    return rgb.astype(f32), A.astype(f32), sx.astype(f32), (-sy).astype(f32), thin.astype(f32)


# ---------------------------------------------------------------- blade colouring
def pinnate(u, v, count, slant, r1, soft=0.11):
    """Mid-rib and side veins as 0..1 masks; side veins arch towards the tip."""
    mid = np.exp(-(v / (0.050 + 0.045 * (1 - u))) ** 2) * (1 - 0.55 * u)
    x = u * count - np.abs(v) ** 1.25 * slant + np.where(v > 0, 0.5, 0.0) + r1
    s = np.abs(x - np.round(x))
    side = np.exp(-(s / soft) ** 2) * np.clip(1.15 - np.abs(v), 0, 1) * np.clip(u * 9, 0, 1) * np.clip((1 - u) * 5, 0, 1)
    pillow = np.cos(2 * np.pi * x) * -0.5 + 0.5
    return mid, side, pillow * np.clip(1.1 - np.abs(v), 0, 1)


def hashf(i, k, seed):
    return np.random.default_rng(seed).random(k).astype(f32)[i]


def blade_colour(palette, weights, count=(7, 10), slant=2.4, back=(0.80, 0.90, 0.95), blemish=0.05, gloss=0.0, young=0.10, seed=5, thick=0.86):
    pal = np.asarray(palette, f32)

    def f(pl, i, u, v, bk):
        k = len(pl.leaf)
        rng = np.random.default_rng(seed)
        c0 = pal[rng.choice(len(pal), k, p=np.array(weights) / np.sum(weights))]
        c1 = pal[rng.choice(len(pal), k, p=np.array(weights) / np.sum(weights))]
        m = rng.random((k, 1))
        col = (c0 * (1 - m) + c1 * m) * rng.lognormal(0, 0.13, (k, 1)) * rng.lognormal(0, 0.045, (k, 3))
        tip = np.array([q.get('young', 0.0) for q in pl.leaf])[:, None]
        yc = np.array([0.150, 0.215, 0.050])
        col = col * (1 - tip) + yc * rng.lognormal(0, 0.10, (k, 1)) * tip
        c = col.astype(f32)[i]
        r1, r2, r3 = (rng.random(k).astype(f32)[i] for _ in range(3))
        n = count[0] + (count[1] - count[0]) * r2
        mid, side, pil = pinnate(u, v, n, slant, r1)
        w1 = np.sin(u * 13 + r1 * 60 + 2 * np.sin(v * 4 + r2 * 20)) * np.sin(v * 5.5 + r3 * 50 + 1.3 * np.sin(u * 7))
        w2 = np.sin(u * 47 + r2 * 80 + 1.5 * np.sin(v * 17)) * np.sin(v * 21 + r1 * 70)
        val = 1 + 0.075 * w1 + 0.040 * w2 - 0.055 * pil + 0.10 * (u - 0.45) * (r3 - 0.3)
        c = c * val[:, None]
        rib = np.array([0.185, 0.235, 0.085], f32)
        c = c * (1 - 0.34 * mid)[:, None] + rib * (0.34 * mid)[:, None]
        c = c * (1 - 0.095 * side)[:, None] + rib * (0.095 * side)[:, None]
        # sunburnt rims, insect specks
        rim = sstep(0.80, 1.0, np.abs(v)) * (r3 > 0.62) * 0.35 + sstep(0.86, 1.0, u) * (r2 > 0.70) * 0.45
        c = c * (1 - rim[:, None]) + np.array([0.185, 0.160, 0.050], f32) * rim[:, None]
        sp = (np.sin(u * 61 + r1 * 200) * np.sin(v * 27 + r2 * 200) > 0.955) * (r3 < blemish * 6)
        c = np.where(sp[:, None], np.array([0.110, 0.080, 0.038], f32), c)
        b = np.array(back, f32)
        pale = c * 0.62 + np.array([0.090, 0.125, 0.062], f32) * 0.62
        c = np.where(bk[:, None], pale * b * (1 + 0.10 * side + 0.16 * mid)[:, None], c)
        th = thick - 0.42 * mid - 0.20 * side + 0.10 * tip[i, 0] - 0.10 * rim
        h = (0.55 * pil - 0.75 * mid - 0.35 * side) * np.where(bk, -1.0, 1.0)
        return c, np.clip(th, 0.05, 1).astype(f32), h.astype(f32)
    return f


# ---------------------------------------------------------------- the four clusters
def broad():
    """Chinese banyan / camphor: glossy elliptic leaves in alternate ranks."""
    pl = Plant(11)
    r = pl.rng

    def leaf(pl, pts, hd, ly, level, first):
        L0 = pl.n * 0.082
        arc = np.linalg.norm(np.diff(pts[:, :2], axis=0), axis=1).sum()
        k = max(3, int(arc / (L0 * 0.43)))
        side = r.choice([-1, 1])
        for j in range(k + 2):
            s = min(first + (1 - first) * j / k, 1.0)
            p, h = along(pts, hd, s)
            side = -side
            end = j >= k
            yaw = h + (r.normal(0, 0.22) if end else side * r.uniform(0.62, 1.15))
            Lf = L0 * r.uniform(0.72, 1.18) * (0.86 if end else 1) * (0.80 + 0.35 * min(1, 2.2 * (1 - s) + 0.35))
            pet = Lf * r.uniform(0.13, 0.22)
            pit = r.normal(0.10, 0.28)
            q = p + np.array([np.cos(yaw) * pet, np.sin(yaw) * pet, pet * 0.5 + r.uniform(4, 60)])
            pl.twig.append((np.stack([p, (p + q) / 2 + [0, 0, 6], q]), np.array([1.6, 1.3, 1.2]) * S * 0.62))
            pl.add(o=q, yaw=yaw + r.normal(0, 0.12), pitch=pit, roll=r.normal(0, 0.42) + (np.pi if r.random() < 0.055 else 0), L=Lf,
                   W=Lf * r.uniform(0.42, 0.56), kind='elliptic' if r.random() < 0.72 else 'ovate', bend=r.normal(0.42, 0.30), fold=r.uniform(0.02, 0.34),
                   cup=r.normal(-0.05, 0.14), wave=r.uniform(0, 0.05), wph=r.random() * 6, twist=r.normal(0, 0.22),
                   young=max(0.0, r.normal(0.62, 0.25)) if (end and r.random() < 0.55) else 0.0)

    grow(pl, dict(r=3.6 * S, wander=0.045), dict(n=(3, 5), ang=(0.55, 0.95), len=(0.42, 0.66)), leaf,
         [dict(n=12, z=-230, rise=-110, len=(0.40, 0.47)), dict(n=8, z=-60, rise=-90, len=(0.29, 0.40)), dict(n=4, z=90, rise=-40, len=(0.12, 0.22))])
    pal = [[0.026, 0.062, 0.017], [0.038, 0.088, 0.022], [0.056, 0.118, 0.028], [0.078, 0.140, 0.034], [0.150, 0.150, 0.036]]
    return pl, blade_colour(pal, [.30, .36, .22, .10, .02], count=(8, 12), slant=1.5, seed=21, thick=0.80)


def fine():
    """Hackberry / Chinese elm: small pointed leaves in flat two-ranked sprays."""
    pl = Plant(23)
    r = pl.rng

    def leaf(pl, pts, hd, ly, level, first):
        L0 = pl.n * 0.046
        arc = np.linalg.norm(np.diff(pts[:, :2], axis=0), axis=1).sum()
        k = max(4, int(arc / (L0 * 0.34)))
        side = r.choice([-1, 1])
        lay = r.normal(0, 0.28)
        for j in range(k + 1):
            s = min(first + (1 - first) * j / k, 1.0)
            p, h = along(pts, hd, s)
            side = -side
            end = j == k
            yaw = h + (r.normal(0, 0.2) if end else side * r.uniform(0.72, 1.12))
            Lf = L0 * r.uniform(0.70, 1.22) * (0.72 + 0.40 * min(1, 2.6 * (1 - s) + 0.2))
            pet = Lf * 0.10
            q = p + np.array([np.cos(yaw) * pet, np.sin(yaw) * pet, r.uniform(2, 34)])
            pl.twig.append((np.stack([p, q]), np.array([1.0, 0.8]) * S * 0.62))
            pl.add(o=q, yaw=yaw + r.normal(0, 0.16), pitch=r.normal(0.0, 0.30), roll=side * lay + r.normal(0, 0.36) + (np.pi if r.random() < 0.06 else 0), L=Lf,
                   W=Lf * r.uniform(0.40, 0.54), kind='ovate' if r.random() < 0.8 else 'lance', bend=r.normal(0.45, 0.35), fold=r.uniform(0.0, 0.36),
                   cup=r.normal(0, 0.12), wave=r.uniform(0, 0.06), wph=r.random() * 6, twist=r.normal(0, 0.25),
                   young=max(0.0, r.normal(0.45, 0.25)) if (s > 0.86 and r.random() < 0.5) else 0.0)

    grow(pl, dict(r=2.8 * S, wander=0.05), dict(n=(5, 8), ang=(0.60, 1.0), len=(0.42, 0.72)), leaf,
         [dict(n=15, z=-230, rise=-130, len=(0.43, 0.50)), dict(n=9, z=-70, rise=-90, len=(0.32, 0.43)), dict(n=5, z=80, rise=-40, len=(0.13, 0.25))])
    pal = [[0.034, 0.075, 0.020], [0.048, 0.102, 0.025], [0.070, 0.132, 0.032], [0.096, 0.160, 0.040], [0.170, 0.160, 0.040]]
    return pl, blade_colour(pal, [.20, .36, .28, .14, .02], count=(5, 7), slant=1.9, seed=31, thick=0.90)


def bauhinia():
    """Hong Kong orchid tree: two-lobed leaves, a few magenta flowers."""
    pl = Plant(37)
    r = pl.rng

    def leaf(pl, pts, hd, ly, level, first):
        L0 = pl.n * 0.078
        arc = np.linalg.norm(np.diff(pts[:, :2], axis=0), axis=1).sum()
        k = max(2, int(arc / (L0 * 0.60)))
        side = r.choice([-1, 1])
        for j in range(k + 1):
            s = min(first + (1 - first) * j / k, 1.0)
            p, h = along(pts, hd, s)
            side = -side
            yaw = h + (r.normal(0, 0.25) if j == k else side * r.uniform(0.7, 1.35))
            Lf = L0 * r.uniform(0.72, 1.20) * (0.82 + 0.3 * min(1, 2 * (1 - s)))
            pet = Lf * r.uniform(0.32, 0.55)
            q = p + np.array([np.cos(yaw) * pet, np.sin(yaw) * pet, r.uniform(8, 70)])
            pl.twig.append((np.stack([p, (p + q) / 2 + [0, 0, 8], q]), np.array([1.7, 1.4, 1.4]) * S * 0.62))
            yaw += r.normal(0, 0.25)
            pit, rol, y = r.normal(0.04, 0.26), r.normal(0, 0.34) + (np.pi if r.random() < 0.05 else 0), r.random()
            bd, tw = r.normal(0.35, 0.25), r.normal(0, 0.12)
            hinge = r.uniform(-0.05, 0.38)                      # the leaf closes along the middle at noon
            yg = max(0.0, r.normal(0.5, 0.2)) if (s > 0.85 and r.random() < 0.4) else 0.0
            tone = r.random()
            for sd in (-1, 1):
                pl.add(o=q + np.array([-np.sin(yaw), np.cos(yaw), 0]) * sd * Lf * 0.050, yaw=yaw + sd * 0.235, pitch=pit, roll=rol + sd * hinge, L=Lf, W=Lf * 0.62,
                       kind='lobe', bend=bd, fold=0.04, cup=-0.10, wave=0.03, wph=y * 6, twist=tw, young=yg, pair=tone, sd=sd)

    grow(pl, dict(r=3.4 * S, wander=0.05), dict(n=(3, 5), ang=(0.55, 1.0), len=(0.42, 0.68)), leaf,
         [dict(n=11, z=-230, rise=-110, len=(0.38, 0.45)), dict(n=8, z=-60, rise=-80, len=(0.27, 0.38)), dict(n=4, z=70, rise=-40, len=(0.10, 0.20))])
    # flowers: five clawed petals, the standard darker; curved pale stamens; every flower nods its own way
    for ang, rad in [(0.45, 0.17), (1.75, 0.30), (2.85, 0.15), (3.65, 0.31), (4.75, 0.20), (5.55, 0.33), (0.98, 0.37), (2.45, 0.36)]:
        a = ang + r.normal(0, 0.1)
        c = np.array([pl.n * (0.5 + rad * np.cos(a)), pl.n * (0.5 + rad * np.sin(a)), r.uniform(120, 250)])
        face = r.random() * 6.283
        Lp = pl.n * r.uniform(0.046, 0.060)
        nod, az = r.uniform(0.10, 0.85), a + r.normal(0, 0.9)    # they mostly look outwards
        ax = np.array([-np.sin(az), np.cos(az), 0.0])
        K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
        turn = np.eye(3) + np.sin(nod) * K + (1 - np.cos(nod)) * K @ K
        cupd = r.uniform(0.10, 0.62)                             # half open ... wide open
        for p in range(5):
            yw = face + (p - 2) * 1.10 + r.normal(0, 0.12)
            pl.add(o=c + turn @ np.array([0, 0, 4.0 * p]), yaw=yw, pitch=cupd + r.normal(0, 0.08), roll=r.normal(0, 0.30),
                   L=Lp * r.uniform(0.88, 1.10) * (0.90 if p == 2 else 1), W=Lp * r.uniform(0.40, 0.54), kind='petal', bend=r.uniform(0.55, 1.35), fold=r.uniform(-0.08, 0.14),
                   cup=0.12, wave=0.16, wfr=r.uniform(2, 3.4), wph=r.random() * 6, twist=r.normal(0, 0.32), petal=1.0 + (p == 2), turn=turn)
        for p in range(4):
            yw = face + np.pi * 0.96 + (p - 1.5) * 0.30
            pl.add(o=c + turn @ np.array([0, 0, 26.0]), yaw=yw, pitch=0.62, roll=0, L=Lp * r.uniform(0.40, 0.58), W=2.4 * S, kind='lance', bend=-0.6, petal=3.0, turn=turn)
    for _ in range(7):                                          # buds
        a, rad = r.random() * 6.283, r.uniform(0.12, 0.34)
        pl.add(o=np.array([pl.n * (0.5 + rad * np.cos(a)), pl.n * (0.5 + rad * np.sin(a)), 215.0]), yaw=a + r.normal(0, 0.5), pitch=0.2, roll=0, L=pl.n * 0.026, W=pl.n * 0.0085,
               kind='elliptic', bend=0.5, fold=0.5, petal=4.0)
    pal = [[0.050, 0.098, 0.028], [0.068, 0.126, 0.033], [0.092, 0.152, 0.040], [0.120, 0.176, 0.050], [0.170, 0.170, 0.048]]
    base = blade_colour(pal, [.18, .34, .30, .16, .02], count=(4, 6), slant=2.6, seed=41, thick=0.92)

    def colour(pl, i, u, v, bk):
        c, t, h = base(pl, i, u, v, bk)
        P = np.array([q.get('petal', 0.0) for q in pl.leaf], f32)
        tone = np.array([q.get('pair', 0.5) for q in pl.leaf], f32)
        # both halves of a leaf share one tone
        g0, g1 = np.array([0.058, 0.110, 0.030], f32), np.array([0.118, 0.178, 0.050], f32)
        pr = P[i]
        yg = np.array([q.get('young', 0.0) for q in pl.leaf], f32)[i]
        lf = pr == 0
        own = lum(c)
        k = tone[i][:, None]
        tgt = (g0 * (1 - k) + g1 * k) * (1 + 0.8 * yg[:, None])
        blend = c * 0.35 + tgt * (own / 0.105)[:, None] ** 0.5 * 0.65
        c = np.where(lf[:, None], blend, c)
        pal2 = pr > 0
        uu, vv = u, np.abs(v)
        deep, pink, pale = np.array([0.230, 0.016, 0.105], f32), np.array([0.400, 0.066, 0.225], f32), np.array([0.560, 0.270, 0.420], f32)
        pc = deep * (1 - sstep(0.0, 0.55, uu))[:, None] + pink * sstep(0.0, 0.55, uu)[:, None]
        pc = pc * (1 - 0.38 * sstep(0.5, 1.0, vv) - 0.0)[:, None] + pale * (0.38 * sstep(0.5, 1.0, vv))[:, None]
        ve = np.exp(-(np.abs(((v * 3.4 * (1.25 - 0.35 * uu)) % 1) - 0.5) / 0.13) ** 2) * (1 - uu) ** 0.5
        pc = pc * (1 - 0.32 * ve)[:, None]
        pc = np.where((pr == 2)[:, None], pc * (0.62 + 0.38 * uu)[:, None] * np.array([1.0, 0.6, 1.0], f32), pc)
        pc = np.where((pr == 3)[:, None], np.array([0.560, 0.360, 0.420], f32) * (0.75 + 0.35 * uu)[:, None], pc)
        pc = np.where((pr == 4)[:, None], np.array([0.200, 0.120, 0.105], f32) * (0.8 + 0.5 * uu)[:, None], pc)
        c = np.where(pal2[:, None], pc, c)
        t = np.where(pal2, 0.95 - 0.12 * ve, t).astype(f32)
        h = np.where(pal2, -0.5 * ve, h).astype(f32)
        return c.astype(f32), t, h
    return pl, colour


def hedge():
    """Clipped shrub (Murraya / Fukien tea / privet): small spoon-shaped leaves in tight rosettes."""
    pl = Plant(53)
    r = pl.rng

    def leaf(pl, pts, hd, ly, level, first):
        L0 = pl.n * 0.040
        arc = np.linalg.norm(np.diff(pts[:, :2], axis=0), axis=1).sum()
        k = max(3, int(arc / (L0 * 0.40)))
        a = r.random() * 6.283
        for j in range(k + 1):
            s = min(first + (1 - first) * j / k, 1.0)
            p, h = along(pts, hd, s)
            end = j == k
            m = r.integers(6, 9) if end else 2
            for q_ in range(m):
                a += 2.399
                if end:
                    yaw, pit, zz = a, r.uniform(0.15, 0.75) * (0.55 + 0.45 * q_ / m), 26 + 5 * q_
                else:
                    yaw, pit, zz = h + (1 if q_ else -1) * r.uniform(0.6, 1.3), r.normal(0.10, 0.32), r.uniform(2, 44)
                Lf = L0 * r.uniform(0.72, 1.20) * ((0.62 + 0.40 * (1 - q_ / m)) if end else 1)
                o = p + np.array([np.cos(yaw) * Lf * 0.06, np.sin(yaw) * Lf * 0.06, zz])
                pl.add(o=o, yaw=yaw + r.normal(0, 0.1), pitch=pit, roll=r.normal(0, 0.34) + (np.pi if r.random() < 0.04 else 0), L=Lf, W=Lf * r.uniform(0.46, 0.60),
                       kind='obovate' if r.random() < 0.8 else 'elliptic', bend=r.normal(0.40, 0.30), fold=r.uniform(0.02, 0.36), cup=r.normal(0, 0.12), wave=r.uniform(0, 0.04),
                       wph=r.random() * 6, twist=r.normal(0, 0.18), young=np.clip(r.normal(0.55, 0.28), 0, 1) * (q_ / m) if end and r.random() < 0.75 else 0.0)

    grow(pl, dict(r=2.6 * S, wander=0.06), dict(n=(5, 8), ang=(0.55, 1.05), len=(0.40, 0.70)), leaf,
         [dict(n=16, z=-230, rise=-110, len=(0.42, 0.50)), dict(n=10, z=-80, rise=-80, len=(0.31, 0.43)), dict(n=6, z=70, rise=-40, len=(0.13, 0.26))])
    pal = [[0.030, 0.072, 0.019], [0.046, 0.102, 0.024], [0.066, 0.132, 0.030], [0.092, 0.158, 0.038], [0.160, 0.150, 0.040]]
    return pl, blade_colour(pal, [.24, .36, .26, .12, .02], count=(4, 6), slant=1.6, seed=61, thick=0.80)


CELLS = [('broad', broad, 0, 0), ('fine', fine, 1, 0), ('bauhinia', bauhinia, 0, 1), ('hedge', hedge, 1, 1)]


def cell(name):
    f = dict((c[0], c[1]) for c in CELLS)[name]
    pl, col = f()
    buf = raster(pl)
    out = finish(pl, buf, col)
    os.makedirs(TMP, exist_ok=True)
    np.savez(os.path.join(TMP, 'cell_' + name + '.npz'), rgb=out[0], a=out[1], sx=out[2], sy=out[3], t=out[4])
    print(name, 'leaves', len(pl.leaf), 'twigs', len(pl.twig), 'coverage %.3f' % out[1].mean())


def atlas():
    R, A = np.zeros((2 * CELL, 2 * CELL, 3), f32), np.zeros((2 * CELL, 2 * CELL), f32)
    X, Y, T = np.zeros_like(A), np.zeros_like(A), np.zeros_like(A)
    cov, info = {}, {}
    for name, _, cx, cy in CELLS:
        z = np.load(os.path.join(TMP, 'cell_' + name + '.npz'))
        s = (slice(cy * CELL, (cy + 1) * CELL), slice(cx * CELL, (cx + 1) * CELL))
        a = z['a']
        rgb = bleed(z['rgb'], a)                              # filled per cell, nothing leaks across
        nrm = bleed(np.stack([z['sx'], z['sy'], z['t']], -1), a)
        R[s], A[s], X[s], Y[s], T[s] = rgb, a, nrm[..., 0], nrm[..., 1], nrm[..., 2]
        cov[name] = round(float(a.mean()), 3)
        info[name] = dict(cell=[cx, cy], coverage=cov[name], mean_albedo=[round(float(v), 4) for v in (rgb * a[..., None]).sum((0, 1)) / a.sum()])
    os.makedirs(MANIFEST_PARTS, exist_ok=True)
    rgba = np.concatenate([lin2srgb(R), A[..., None]], -1)
    k1 = webp(os.path.join(OUT, 'leaves.webp'), rgba, 90, alpha_quality=100, exact=True)
    k = 1 / np.sqrt(1 + X * X + Y * Y)
    k2 = webp(os.path.join(OUT, 'leaves_n.webp'), np.stack([.5 + .5 * X * k, .5 + .5 * Y * k, np.clip(T, 0, 1)], -1), 91)
    with open(os.path.join(MANIFEST_PARTS, 'leaves.json'), 'w') as f:
        json.dump(dict(kind='atlas', files=['leaves.webp', 'leaves_n.webp'], cells=info, source=SRC, licence=LIC,
                       note='cell = [column, row] counted from the top left of the image; clusters are centred on the cell centre; leaves_n: RG = normal xy (+Y up), B = translucency, 1 = thin'), f, indent=1)
    print('leaves', k1 // 1024, 'kB  leaves_n', k2 // 1024, 'kB', cov)


if __name__ == '__main__':
    for w in sys.argv[1:]:
        atlas() if w == 'atlas' else cell(w)
