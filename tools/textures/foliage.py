"""grassblades.webp (tuft strip, 40 blades, wraps in U) and palm.webp (one pinnate frond along V)."""
import sys

from lib import *

SRC, LIC = 'procedural (modelled leaves)', 'CC0-1.0'


@nb.njit(fastmath=True, cache=True)
def _ribbons(h, w, wrap, P, W, T, base, step, Z, ID, U, V, NX):
    """Flat ribbons along sampled centre lines P[i, k] = x, y; W half width; Z order given by i."""
    n, m = P.shape[0], P.shape[1]
    for i in range(n):
        for s in range(m - 1):
            x0, y0, x1, y1 = P[i, s, 0], P[i, s, 1], P[i, s + 1, 0], P[i, s + 1, 1]
            dx, dy = x1 - x0, y1 - y0
            L = np.sqrt(dx * dx + dy * dy)
            if L < 1e-6:
                continue
            nx, ny = -dy / L, dx / L
            nt = int(L / step) + 2
            for a in range(nt):
                t = a / (nt - 1)
                r = W[i, s] * (1 - t) + W[i, s + 1] * t
                if r < 0.05:
                    continue
                nv = int(2 * r / step) + 2
                for k in range(nv):
                    v = 2 * k / (nv - 1) - 1
                    X, Y = x0 + dx * t + nx * v * r, y0 + dy * t + ny * v * r
                    ix, iy = int(np.floor(X)), int(np.floor(Y))
                    if wrap:
                        ix %= w
                    if ix < 0 or iy < 0 or ix >= w or iy >= h:
                        continue
                    z = T[i]
                    if z >= Z[iy, ix]:
                        Z[iy, ix] = z
                        ID[iy, ix] = base + i
                        U[iy, ix] = (s + t) / (m - 1)
                        V[iy, ix] = v
                        NX[iy, ix] = nx


def ribbons(h, w, P, W, order, wrap=False, step=0.55, buf=None, base=0):
    if buf is None:
        buf = [np.full((h, w), -1e9, f32), np.full((h, w), -1, np.int32)] + [np.zeros((h, w), f32) for _ in range(3)]
    _ribbons(h, w, wrap, P.astype(np.float64), W.astype(np.float64), order.astype(np.float64), base, step, *buf)
    return buf


def average(rgb, a, s):
    w = a.astype(f32)
    A = _box(w, s)
    return _box(rgb * w[..., None], s) / np.maximum(A, 1e-5)[..., None], A


def _box(x, s):
    h, w = x.shape[:2]
    return x.reshape((h // s, s, w // s, s) + x.shape[2:]).mean((1, 3))


def grass():
    S, H, W0 = 4, 512, 1024
    h, w = H * S, W0 * S
    r = np.random.default_rng(8)
    n, m = 78, 40                                               # 44 tall blades and 34 short ones at the foot
    tall = 44
    t = np.linspace(0, 1, m)
    # tussocks: blades share a few crowns, so that the strip has gaps and dense spots
    crowns = (np.arange(7) + r.uniform(-0.28, 0.28, 7)) / 7
    c = r.integers(0, 7, n)
    x0 = (crowns[c] + r.normal(0, 0.030, n)) % 1.0 * w
    lean = (x0 / w - crowns[c] + 0.5) % 1.0 - 0.5
    ht = np.concatenate([r.beta(2.6, 1.9, tall) * 0.60 + 0.36, r.uniform(0.16, 0.40, n - tall)])
    x0[tall:] = (np.arange(n - tall) + r.uniform(-0.45, 0.45, n - tall)) / (n - tall) * w
    lean[tall:] = r.normal(0, 0.05, n - tall)
    order = np.argsort(np.argsort(-ht + r.normal(0, 0.10, n))).astype(float)      # tall ones behind
    tilt = np.clip(lean * 7.0 + r.normal(0, 0.16, n), -0.55, 0.55)
    curl = np.clip(tilt * 1.5 + r.normal(0, 0.42, n), -1.35, 1.35)
    L = ht * h * 0.93
    P = np.zeros((n, m, 2))
    hw = np.zeros((n, m))
    for i in range(n):
        ang = tilt[i] + curl[i] * t ** 1.7 + 0.05 * np.sin(t * 9 + i)
        dx, dy = np.sin(ang), np.cos(ang)
        P[i, :, 0] = x0[i] + np.concatenate([[0], np.cumsum(dx[1:])]) * L[i] / (m - 1)
        P[i, :, 1] = h + 6 - np.concatenate([[0], np.cumsum(dy[1:])]) * L[i] / (m - 1)
        b = r.uniform(33, 58) * (0.66 + 0.5 * ht[i])
        hw[i] = 0.5 * b * np.clip(0.62 + 1.5 * t, 0, 1) * np.clip(1 - t ** 2.4, 0, 1) ** 0.82 * (0.80 + 0.20 * np.cos(t * r.uniform(2, 6) + r.random() * 6))
    P[:, :, 1] = h + 6 - (h + 6 - P[:, :, 1]) * (h * 0.972) / (h + 6 - P[:, :, 1].min())
    buf = ribbons(h, w, P, hw, order, wrap=True)
    Z, ID, U, V, NXs = buf
    a = ID >= 0
    i, u, v = ID[a], U[a], V[a]
    pal = np.array([[0.050, 0.108, 0.022], [0.070, 0.140, 0.030], [0.100, 0.165, 0.040], [0.150, 0.170, 0.056], [0.250, 0.205, 0.105]])
    k = r.choice(5, n, p=[.26, .36, .24, .10, .04])
    col = (pal[k] * r.lognormal(0, 0.12, (n, 1)) * r.lognormal(0, 0.05, (n, 3))).astype(f32)
    r1, r2 = r.random(n).astype(f32)[i], r.random(n).astype(f32)[i]
    c = col[i]
    # parallel veins, folded mid-rib, pale sheath, browning tips
    vein = 0.5 + 0.5 * np.cos(v * (19 + 8 * r1) + r2 * 6)
    c = c * (0.90 + 0.12 * vein + 0.16 * np.exp(-(v / 0.10) ** 2) + 0.05 * np.where(v > 0, 1, -1))[:, None]
    c = c * (0.66 + 0.52 * u ** 0.8)[:, None]
    she = np.exp(-(u / 0.10) ** 2) * 0.55
    c = c * (1 - she)[:, None] + np.array([0.160, 0.165, 0.085], f32) * she[:, None]
    dry = sstep(0.80 + 0.17 * r1, 1.02, u) * (r2 > 0.35)
    c = c * (1 - dry)[:, None] + np.array([0.255, 0.200, 0.105], f32) * dry[:, None]
    blot = np.sin(u * 37 + r1 * 50) * np.sin(u * 13 + r2 * 30)
    c = c * (1 + 0.06 * blot)[:, None]
    rgb = np.zeros((h, w, 3), f32)
    rgb[a] = c
    # shade where a blade in front crosses one behind: edge-near only
    zf = np.where(a, Z, -5).astype(f32)
    p = 40
    loc = cv2.GaussianBlur(np.pad(zf, ((0, 0), (p, p)), mode='wrap'), (0, 0), 9)[:, p:-p]
    rgb *= (1 - 0.26 * np.clip((loc - zf) / 14, 0, 1))[..., None]
    rgb, A = average(rgb, a, S)
    out = bleed_x(rgb, A)
    k = webp(os.path.join(OUT, 'grassblades.webp'), np.concatenate([lin2srgb(out), A[..., None]], -1), 90, alpha_quality=95, exact=True)
    part('grassblades', dict(kind='cutout', files=['grassblades.webp'], pixels=[W0, H], blades=tall, undergrowth=n - tall, size_m=[0.6, 0.3], coverage=round(float(A.mean()), 3),
                             mean_albedo=[round(float(x), 4) for x in (rgb * A[..., None]).sum((0, 1)) / A.sum()], source=SRC, licence=LIC,
                             note='roots on the lower edge, wraps in U; clamp V'))
    print('grassblades', k // 1024, 'kB coverage %.3f' % A.mean())


def bleed_x(rgb, A):
    """bleed() on a strip that wraps in U."""
    p = rgb.shape[1] // 2
    q = np.pad(rgb, ((0, 0), (p, p), (0, 0)), mode='wrap')
    b = np.pad(A, ((0, 0), (p, p)), mode='wrap')
    return bleed(q.astype(f32), b.astype(f32))[:, p:-p]


def part(name, d):
    os.makedirs(MANIFEST_PARTS, exist_ok=True)
    with open(os.path.join(MANIFEST_PARTS, name + '.json'), 'w') as f:
        json.dump(d, f, indent=1)


def palm():
    """Feather palm frond (Archontophoenix / Roystonea type), base at the bottom centre."""
    S, H = 4, 1024
    h = H * S
    r = np.random.default_rng(15)
    M = 60
    t = np.linspace(0, 1, M)
    # rachis: gentle S curve, leaves the image at the lower edge
    x = 0.5 + 0.018 * np.sin(t * 3.1) - 0.010 * t
    y = 1.004 - 0.915 * t
    R = np.stack([x, y], -1) * h
    rw = (0.0068 * (1 - t) ** 0.8 + 0.0011) * h
    n = 74
    P, W, order, side, pos = [], [], [], [], []
    m = 34
    s = np.linspace(0, 1, m)
    for sd in (-1, 1):
        for j in range(n):
            f = (j + 0.5 + r.uniform(-0.22, 0.22)) / n
            q = 0.145 + 0.850 * f ** 0.94                         # bare petiole below
            k = q * (M - 1)
            i0 = min(int(k), M - 2)
            p0 = R[i0] * (1 - k + i0) + R[i0 + 1] * (k - i0)
            tan = np.arctan2(R[i0 + 1][0] - R[i0][0], -(R[i0 + 1][1] - R[i0][1]))
            # leaflet length profile and angle to the rachis
            L = 0.475 * h * (np.sin(np.pi * (0.16 + 0.80 * f) ** 0.86) ** 0.72) * (1 - 0.30 * f) * r.uniform(0.92, 1.05)
            L = max(L, 0.055 * h)
            al = sd * (1.32 - 0.88 * f ** 1.25 + r.normal(0, 0.055))
            dr = -sd * r.uniform(0.02, 0.16) + r.normal(0, 0.05) + sd * 0.30 * (1 - f)  # tips droop towards the base
            ang = tan + al + dr * s ** 1.6
            if r.random() < 0.09:                                 # creased leaflets
                b = r.uniform(0.45, 0.8)
                ang = ang + sd * r.uniform(0.3, 0.75) * sstep(b, b + 0.05, s)
            px = p0[0] + np.concatenate([[0], np.cumsum(np.sin(ang[1:]))]) * L / (m - 1)
            py = p0[1] - np.concatenate([[0], np.cumsum(np.cos(ang[1:]))]) * L / (m - 1)
            wd = h * 0.0070 * r.uniform(0.86, 1.12) * (0.75 + 0.45 * np.sin(np.pi * min(1, f + .12)))
            prof = np.clip(0.30 + 4.2 * s, 0, 1) * np.clip(1 - s ** 2.6, 0, 1) ** 0.75
            tw = 0.62 + 0.38 * np.abs(np.cos(r.random() * 1.2 + s * r.uniform(0.2, 1.4)))   # the blade turns on its axis
            P.append(np.stack([px, py], -1))
            W.append(wd * prof * tw)
            order.append(f * 40 + r.random() * 9)
            side.append(sd)
            pos.append(f)
    P, W = np.array(P), np.array(W)
    lim = np.abs(P[:, :, 0] / h - 0.5).max()
    if lim > 0.485:                                               # keep a gutter
        P[:, :, 0] = (P[:, :, 0] / h - 0.5) * 0.485 / lim * h + 0.5 * h
    order, side, pos = np.array(order), np.array(side, f32), np.array(pos, f32)
    buf = ribbons(h, h, P, W, order)
    N1 = len(P)
    ribbons(h, h, R[None], rw[None], np.array([1e6]), buf=buf, base=N1)
    Z, ID, U, V, NX = buf
    a = ID >= 0
    lf = a & (ID < N1)
    i, u, v = ID[lf], U[lf], V[lf]
    base = np.array([0.046, 0.096, 0.021])
    col = base * r.lognormal(0, 0.13, (N1, 1)) * r.lognormal(0, 0.045, (N1, 3))
    yel = np.clip(r.normal(0.10, 0.13, N1) + 0.30 * np.clip(0.16 - pos, 0, 1) * 4, 0, 0.8)[:, None]
    col = (col * (1 - yel) + np.array([0.150, 0.165, 0.045]) * yel).astype(f32)
    r1, r2 = r.random(N1).astype(f32)[i], r.random(N1).astype(f32)[i]
    c = col[i]
    c = c * (0.92 + 0.10 * np.cos(v * 14 + r1 * 6) + 0.30 * np.exp(-(v / 0.13) ** 2) + 0.07 * np.where(v > 0, 1, -1))[:, None]
    c = c * (0.86 + 0.24 * u + 0.05 * np.sin(u * 23 + r1 * 40) * np.sin(u * 9 + r2 * 20))[:, None]
    dry = sstep(0.90 + 0.09 * r1, 1.03, u) * (r2 > 0.25) + 0.75 * (r2 > 0.965) * sstep(0.35, 0.7, u)
    dry = np.clip(dry, 0, 1)
    c = c * (1 - dry)[:, None] + np.array([0.230, 0.170, 0.085], f32) * dry[:, None]
    rgb = np.zeros((h, h, 3), f32)
    rgb[lf] = c
    ra = a & ~lf
    ur, vr = U[ra], V[ra]
    cr = np.array([0.128, 0.150, 0.052], f32) * (0.86 + 0.24 * (1 - vr * vr) + 0.06 * np.cos(vr * 11))[:, None]
    lowb = np.exp(-(ur / 0.09) ** 2)
    cr = cr * (1 - 0.6 * lowb)[:, None] + np.array([0.150, 0.120, 0.070], f32) * (0.6 * lowb)[:, None]
    rgb[ra] = cr
    zf = np.where(a, np.minimum(Z, 60), -8).astype(f32)
    loc = cv2.GaussianBlur(zf, (0, 0), 8)
    rgb *= (1 - 0.30 * np.clip((loc - zf) / 16, 0, 1))[..., None]
    rgb, A = average(rgb, a, S)
    out = bleed(rgb.astype(f32), A.astype(f32))
    k = webp(os.path.join(OUT, 'palm.webp'), np.concatenate([lin2srgb(out), A[..., None]], -1), 90, alpha_quality=95, exact=True)
    part('palm', dict(kind='cutout', files=['palm.webp'], pixels=[H, H], size_m=[2.6, 2.6], coverage=round(float(A.mean()), 3),
                      mean_albedo=[round(float(x), 4) for x in (rgb * A[..., None]).sum((0, 1)) / A.sum()], source=SRC, licence=LIC,
                      note='rachis along V, base at the bottom centre (u 0.5, v 0); clamp both axes'))
    print('palm', k // 1024, 'kB coverage %.3f' % A.mean(), 'reach %.3f' % lim)


if __name__ == '__main__':
    for w in sys.argv[1:] or ['grass', 'palm']:
        dict(grass=grass, palm=palm)[w]()
