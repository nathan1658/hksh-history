"""Noise set for volumetric clouds and dithering, written to <out>/noise.

  cloud_shape_64.bin.gz    64^3 RGBA8  R Perlin-Worley, G B A inverted Worley fbm (4, 8, 16 cells and up)
  cloud_detail_32.bin.gz   32^3 RGBA8  R G B inverted Worley fbm (2, 4, 8 cells and up), A their usual blend
  weather_512.webp         512^2 RGB   R coverage, G cloud type, B cirrus (lossless: three independent data channels)
  blue_128.png             128^2 RGBA  four independent void-and-cluster rankings, every level exactly 64 times

Volumes: raw little-endian Uint8, RGBA interleaved, x fastest, then y, then z; periodic on all axes."""
import gzip
import sys

from PIL import Image
from scipy.spatial import cKDTree

from lib import *

SRC, LIC = 'procedural', 'CC0-1.0'
DIR = os.path.join(OUT, 'noise')


# ---------------------------------------------------------------- 3D noise on a torus
@nb.njit(parallel=True, fastmath=True, cache=True)
def worley3(n, c, P):
    """1 - distance to the nearest feature point; c cells per axis, P[c, c, c, 3] offsets."""
    o = np.empty((n, n, n), np.float32)
    for iz in nb.prange(n):
        z = (iz + 0.5) / n * c
        cz = int(z)
        for iy in range(n):
            y = (iy + 0.5) / n * c
            cy = int(y)
            for ix in range(n):
                x = (ix + 0.5) / n * c
                cx = int(x)
                b = 9.0
                for a in range(-1, 2):
                    for e in range(-1, 2):
                        for d in range(-1, 2):
                            q = P[(cz + a) % c, (cy + e) % c, (cx + d) % c]
                            dx, dy, dz = cx + d + q[0] - x, cy + e + q[1] - y, cz + a + q[2] - z
                            r = dx * dx + dy * dy + dz * dz
                            if r < b:
                                b = r
                o[iz, iy, ix] = 1 - np.sqrt(b)
    return o


@nb.njit(parallel=True, fastmath=True, cache=True)
def perlin3(n, c, G):
    o = np.empty((n, n, n), np.float32)
    for iz in nb.prange(n):
        z = (iz + 0.5) / n * c
        kz = int(z)
        fz = z - kz
        wz = fz * fz * fz * (fz * (fz * 6 - 15) + 10)
        for iy in range(n):
            y = (iy + 0.5) / n * c
            ky = int(y)
            fy = y - ky
            wy = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
            for ix in range(n):
                x = (ix + 0.5) / n * c
                kx = int(x)
                fx = x - kx
                wx = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
                s = 0.0
                for a in range(2):
                    for e in range(2):
                        for d in range(2):
                            g = G[(kz + a) % c, (ky + e) % c, (kx + d) % c]
                            s += ((wz if a else 1 - wz) * (wy if e else 1 - wy) * (wx if d else 1 - wx)
                                  * (g[0] * (fx - d) + g[1] * (fy - e) + g[2] * (fz - a)))
                o[iz, iy, ix] = s
    return o


def billows(n, c, seed):
    """Feature points with a minimum spacing: evenly sized billows instead of random clumps."""
    r = np.random.default_rng(seed)
    P = r.random((c, c, c, 3))
    if c >= 3:
        idx = np.stack(np.meshgrid(*[np.arange(c)] * 3, indexing='ij'), -1)[..., ::-1]
        for _ in range(3):                                       # relax a little (Lloyd-like repulsion)
            w = (P + idx).reshape(-1, 3)
            t = cKDTree(np.mod(w, c), boxsize=c)
            d, j = t.query(np.mod(w, c), k=7)
            v = (np.mod(w, c)[:, None] - np.mod(w, c)[j[:, 1:]] + c / 2) % c - c / 2
            f = (v / np.maximum(d[:, 1:, None], 1e-3) * np.clip(0.95 - d[:, 1:, None], 0, None)).sum(1) * 0.35
            P = np.clip(P + f.reshape(P.shape), 0.02, 0.98)
    return worley3(n, c, P.astype(np.float32))


def perlin(n, c, seed):
    r = np.random.default_rng(seed)
    g = r.normal(size=(c, c, c, 3))
    return perlin3(n, c, (g / np.linalg.norm(g, axis=-1, keepdims=True)).astype(np.float32))


def half(v):
    n = v.shape[0] // 2
    return v.reshape(n, 2, n, 2, n, 2).mean((1, 3, 5))


def stretch(v, lo=0.2, hi=99.8, a=0.0, b=1.0):
    p, q = np.percentile(v, [lo, hi])
    return np.clip((v - p) / (q - p), 0, 1) * (b - a) + a


def pack(name, v):
    raw = np.round(np.clip(v, 0, 1) * 255).astype(np.uint8).tobytes()
    data = gzip.compress(raw, 9, mtime=0)
    with open(os.path.join(DIR, name), 'wb') as f:
        f.write(data)
    return len(raw), len(data)


def shape():
    n, m = 64, 128
    W = {c: half(billows(m, c, 100 + c)) for c in (4, 8, 16, 32)}
    f0 = 0.625 * W[4] + 0.25 * W[8] + 0.125 * W[16]
    f1 = 0.625 * W[8] + 0.25 * W[16] + 0.125 * W[32]
    f2 = 0.75 * W[16] + 0.25 * W[32]
    # Perlin fbm, its low values dilated by the billows: connected, yet cauliflower-like
    p, amp = 0, 0
    for k, c in enumerate((3, 6, 12, 24, 48)):
        a = 0.52 ** k
        p, amp = p + a * half(perlin(m, c, 200 + c)), amp + a
    p = stretch(p / amp, 0.05, 99.95)
    w = stretch(0.625 * W[8] + 0.25 * W[16] + 0.125 * W[32], 0.1, 99.9)
    pw = w + p * (1 - w)                                         # remap(perlin, 0, 1, worley, 1)
    pw = 0.62 * pw + 0.38 * (w * 0.5 + p * 0.5)                  # keep contrast in the hollows
    v = np.stack([stretch(pw, 0.1, 99.9), stretch(f0, 0.1, 99.9), stretch(f1, 0.1, 99.9), stretch(f2, 0.1, 99.9)], -1)
    raw, k = pack('cloud_shape_64.bin.gz', v)
    print('cloud_shape_64', v.shape, raw, 'bytes ->', k // 1024, 'kB  mean', v.mean((0, 1, 2)).round(3), 'std', v.std((0, 1, 2)).round(3))
    return dict(file='noise/cloud_shape_64.bin.gz', size=[n, n, n], channels='R Perlin-Worley, G/B/A inverted Worley fbm from 4/8/16 cells',
                mean=[round(float(x), 3) for x in v.mean((0, 1, 2))])


def detail():
    n, m = 32, 64
    W = {c: half(billows(m, c, 300 + c)) for c in (3, 6, 12, 16)}
    f0 = 0.625 * W[3] + 0.25 * W[6] + 0.125 * W[12]
    f1 = 0.625 * W[6] + 0.25 * W[12] + 0.125 * W[16]
    f2 = 0.70 * W[12] + 0.30 * W[16]
    q = [stretch(f, 0.1, 99.9) for f in (f0, f1, f2)]
    v = np.stack(q + [stretch(0.625 * q[0] + 0.25 * q[1] + 0.125 * q[2], 0.1, 99.9)], -1)
    raw, k = pack('cloud_detail_32.bin.gz', v)
    print('cloud_detail_32', v.shape, raw, 'bytes ->', k // 1024, 'kB  mean', v.mean((0, 1, 2)).round(3), 'std', v.std((0, 1, 2)).round(3))
    return dict(file='noise/cloud_detail_32.bin.gz', size=[n, n, n], channels='R/G/B inverted Worley fbm from 3/6/12 cells, A = 0.625 R + 0.25 G + 0.125 B, stretched',
                mean=[round(float(x), 3) for x in v.mean((0, 1, 2))])


# ---------------------------------------------------------------- weather
@nb.njit(cache=True, fastmath=True)
def _puffs(n, x, y, rx, ry, ca, sa, amp, H, S, ty, TW):
    """Smooth-union of soft domes; TW collects size-weighted cloud type."""
    for i in range(len(x)):
        R = int(max(rx[i], ry[i]) * 1.02) + 2
        cx, cy = int(x[i]), int(y[i])
        for j in range(-R, R + 1):
            for k in range(-R, R + 1):
                dx, dy = cx + k + 0.5 - x[i], cy + j + 0.5 - y[i]
                u, v = (dx * ca[i] + dy * sa[i]) / rx[i], (-dx * sa[i] + dy * ca[i]) / ry[i]
                d = u * u + v * v
                if d < 1:
                    q = (1 - d)
                    h = amp[i] * q ** 1.15
                    a, b = (cy + j) % n, (cx + k) % n
                    # smooth maximum
                    m, o = H[a, b], h
                    if m > 0:
                        t = max(0.12 - abs(m - o), 0.0) / 0.12
                        H[a, b] = max(m, o) + t * t * 0.03
                    else:
                        H[a, b] = o
                    S[a, b] += h
                    TW[a, b] += h * ty[i]


@nb.njit(cache=True, fastmath=True)
def _fall(n, x, y, life, spread, bright, fx, fy, shear, step, D):
    """Ice crystals falling out of generating cells: trails that thin out and bend with the wind shear."""
    for i in range(len(x)):
        X, Y = x[i], y[i]
        m = int(life[i] / step)
        for k in range(m):
            t = k / m
            a, b = int(Y) % n, int(X) % n
            c, s = np.cos(shear[i] * t * t), np.sin(shear[i] * t * t)
            u, v = fx[a, b], fy[a, b]
            u, v = u * c - v * s, u * s + v * c
            X += u * step
            Y += v * step
            w = bright[i] * (1 - t) ** 1.4 * min(1.0, t * 14)
            # bilinear splat
            xf, yf = X - 0.5, Y - 0.5
            ix, iy = int(np.floor(xf)), int(np.floor(yf))
            gx, gy = xf - ix, yf - iy
            D[iy % n, ix % n] += w * (1 - gx) * (1 - gy)
            D[iy % n, (ix + 1) % n] += w * gx * (1 - gy)
            D[(iy + 1) % n, ix % n] += w * (1 - gx) * gy
            D[(iy + 1) % n, (ix + 1) % n] += w * gx * gy


def weather():
    n = 1024
    r = np.random.default_rng(97)
    v = (np.arange(n) + 0.5) / n
    yy = np.repeat(v[:, None], n, 1).astype(f32)
    # cloud streets along U: six rolls across the tile, wandering and breaking up
    wob = 0.27 * unit(spec(n, 3.4, 1, 6, 1, ax=2.4))
    ph = 2 * np.pi * (6 * yy + wob)
    street = 0.5 + 0.5 * np.cos(ph)
    meso = unit(spec(n, 3.0, 1, 5, 2))                           # regions of active and suppressed convection
    pat = unit(spec(n, 2.4, 4, 40, 3, ax=1.8))
    dens = np.exp(4.4 * street + 0.62 * meso + 0.50 * pat - 4.0)
    dens = np.where(meso < -1.25, dens * 0.10, dens)             # clear lanes
    p = dens.ravel().astype(np.float64)
    p /= p.sum()
    H, Sm, TW = (np.zeros((n, n), np.float64) for _ in range(3))
    nc = 560
    k = r.choice(n * n, nc, p=p)
    cx, cy = k % n + r.random(nc), k // n + r.random(nc)
    act = np.clip(0.5 + 0.30 * meso.ravel()[k] + 0.35 * (street.ravel()[k] - .5), 0, 1)
    R = np.minimum(9.0 * (1 - r.random(nc)) ** (-1 / 1.75), 52) * (0.58 + 0.62 * act)
    X, Y, A, B, C, D, M, Ty = [], [], [], [], [], [], [], []
    for i in range(nc):
        m = 3 + int(R[i] / 5)
        big = np.clip((R[i] - 8) / 38, 0, 1)
        for j in range(m):
            a = r.random() * 6.283
            d = R[i] * 0.74 * np.sqrt(r.random())
            an = r.normal(0, 0.35)
            q = R[i] * r.uniform(0.30, 0.66) * (1 - 0.35 * d / R[i])
            X.append(cx[i] + np.cos(a) * d * 1.50)
            Y.append(cy[i] + np.sin(a) * d * 0.72)
            A.append(q * r.uniform(1.0, 1.35)); B.append(q * r.uniform(0.75, 1.05))
            C.append(np.cos(an)); D.append(np.sin(an))
            M.append(np.clip((0.40 + 0.60 * big ** 0.7) * (1 - 0.42 * d / R[i]) * r.uniform(0.80, 1.10), 0, 1))
            Ty.append(np.clip(0.34 + 0.66 * big ** 0.6 + r.normal(0, 0.05), 0, 1))
    _puffs(n, *[np.array(q) for q in (X, Y, A, B, C, D, M)], H, Sm, np.array(Ty), TW)
    H = H.astype(f32)
    dx, dy = fbm_warp(n, 8, 9, 5, beta=3.1, octs=4)
    H = warp(H, dx, dy)
    # sheets of thin stratocumulus around the active cells, holes in the middle of old ones
    sheet = sstep(0.15, 1.7, 0.75 * meso + 0.55 * unit(spec(n, 2.2, 3, 30, 6, ax=1.5)) + 1.3 * (street - 0.6)) * 0.27
    er = unit(spec(n, 1.7, 14, 200, 7))
    er2 = unit(spec(n, 1.5, 60, 420, 8))
    soft = np.clip(H * 6, 0, 1)
    cov = H * (1 + 0.06 * er) + (0.030 * er + 0.012 * er2) * soft
    cov = np.maximum(cov, sheet * (1 + 0.30 * er + 0.08 * er2))
    cov = blur(np.clip(cov, 0, 1), 2.0)
    cov = np.clip((cov - 0.035) / 0.86, 0, 1) ** 0.85
    # cloud type as a smooth field, defined between the clouds as well
    tw = blur(TW.astype(f32), 14) / np.maximum(blur(Sm.astype(f32), 14), 1e-4)
    we = sstep(0.0, 0.10, blur(Sm.astype(f32), 14))
    tp = mix(0.24 + 0.06 * unit(spec(n, 2.6, 2, 20, 9)), tw, we)
    tp = np.clip(blur(tp.astype(f32), 5), 0, 1)

    # cirrus: bundles of fall streaks in a jet-stream flow
    a = 0.20 * unit(spec(n, 3.4, 1, 4, 11)) + 0.05 * unit(spec(n, 2.6, 4, 16, 12)) - 0.12
    fx, fy = np.cos(a).astype(np.float64), np.sin(a).astype(np.float64)
    band = unit(spec(n, 2.8, 1, 9, 13, ax=2.6))
    pd = np.exp(1.75 * band + 0.60 * unit(spec(n, 1.9, 8, 90, 14, ax=1.5)))
    pd = np.where(band < -0.2, pd * 0.04, pd).ravel().astype(np.float64)
    pd /= pd.sum()
    shf = 0.30 + 0.30 * unit(spec(n, 3.4, 1, 4, 18))              # shear changes slowly, neighbouring trails stay parallel
    D2 = np.zeros((n, n), np.float64)
    heads = r.choice(n * n, 430, p=pd)
    for wd, cnt, lo, hi, amp in ((7.0, 46, 120, 420, 1.0), (22.0, 14, 60, 260, 0.6)):
        h = np.repeat(heads, cnt)
        q = len(h)
        sh = np.repeat(shf.ravel()[heads] + r.normal(0, 0.03, len(heads)), cnt) + r.normal(0, 0.03, q)
        lf = np.repeat(r.uniform(lo, hi, len(heads)), cnt) * r.uniform(0.45, 1.15, q)
        _fall(n, h % n + r.normal(0, wd * 1.8, q), h // n + r.normal(0, wd, q), lf, np.zeros(q), amp * r.exponential(1, q), fx, fy, sh, 0.8, D2)
    D2 = D2.astype(f32)
    fil = 0.95 * blur(D2, 0.9) + 0.35 * blur(D2, 3.0) + 0.25 * blur(D2, 11)
    comb = spec(n, 1.1, 20, 460, 15, ax=12)
    comb = warp(comb.astype(f32), 40 * unit(spec(n, 3.4, 1, 4, 16)), 40 * unit(spec(n, 3.4, 1, 4, 17)))
    veil = sstep(0.2, 2.0, band) * 0.30
    ci = fil / np.percentile(fil, 99.5) * (1 + 0.15 * comb) + veil * (0.42 + 0.14 * comb)
    ci = np.clip(ci, 0, None)
    ci = (1 - np.exp(-1.35 * ci)) / (1 - np.exp(-1.35 * 1.15))
    ci = np.clip((ci - 0.025) / 0.975, 0, 1) ** 1.12

    out = np.stack([down(f.astype(f32), 512) for f in (cov, tp, ci)], -1)
    im = np.round(np.clip(out, 0, 1) * 255).astype(np.uint8)
    path = os.path.join(DIR, 'weather_512.webp')
    Image.fromarray(im).save(path, 'WEBP', lossless=True, quality=100, method=6)
    c = out[..., 0]
    print('weather_512', os.path.getsize(path) // 1024, 'kB  coverage mean %.3f, clear (<0.03) %.2f, dense (>0.5) %.2f; cirrus mean %.3f' % (
        c.mean(), (c < .03).mean(), (c > .5).mean(), out[..., 2].mean()))
    return dict(file='noise/weather_512.webp', size=[512, 512], channels='R coverage, G type (0 stratus, 1 cumulus), B cirrus; streets along U; linear data, lossless',
                size_m=24000, mean=[round(float(x), 3) for x in out.mean((0, 1))])


# ---------------------------------------------------------------- blue noise
@nb.njit(cache=True)
def _vac(n, seed, sigma, first):
    """Void-and-cluster (Ulichney 1993) on an n x n torus; returns the rank of every pixel."""
    N = n * n
    lut = np.empty((n, n))
    for y in range(n):
        for x in range(n):
            a, b = min(y, n - y), min(x, n - x)
            lut[y, x] = np.exp(-(a * a + b * b) / (2 * sigma * sigma))
    np.random.seed(seed)
    on = np.zeros(N, np.bool_)
    E = np.zeros(N)

    def flip(p, s):
        py, px = p // n, p % n
        for y in range(n):
            ry = (y - py) % n
            k = y * n
            for x in range(n):
                E[k + x] += s * lut[ry, (x - px) % n]

    def cluster():
        b, j = -1e30, 0
        for q in range(N):
            if on[q] and E[q] > b:
                b, j = E[q], q
        return j

    def void():
        b, j = 1e30, 0
        for q in range(N):
            if not on[q] and E[q] < b:
                b, j = E[q], q
        return j

    m = 0
    while m < first:
        p = np.random.randint(N)
        if not on[p]:
            on[p] = True
            flip(p, 1.0)
            m += 1
    swaps = 0
    while swaps < 20 * first:                                    # initial pattern: tightest cluster into largest void
        p = cluster()
        on[p] = False
        flip(p, -1.0)
        q = void()
        on[q] = True
        flip(q, 1.0)
        swaps += 1
        if p == q:
            break
    rank = np.zeros(N, np.int64)
    keep, KE = on.copy(), E.copy()
    for k in range(first - 1, -1, -1):
        p = cluster()
        on[p] = False
        flip(p, -1.0)
        rank[p] = k
    on[:] = keep
    E[:] = KE
    for k in range(first, N):
        p = void()
        on[p] = True
        flip(p, 1.0)
        rank[p] = k
    return rank.reshape(n, n), swaps


def blue():
    n = 128
    ch = []
    for s in (11, 23, 37, 59):
        rk, sw = _vac(n, s, 1.9, n * n // 10)
        ch.append(rk)
    im = (np.stack(ch, -1) * 256 // (n * n)).astype(np.uint8)
    path = os.path.join(DIR, 'blue_128.png')
    Image.fromarray(im).save(path, optimize=True)
    f = im.astype(f32) / 255 - 0.5
    P = np.abs(np.fft.fft2(f - f.mean((0, 1)), axes=(0, 1))) ** 2
    k = np.hypot(*np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n)))
    lowp = P[(k > 0) & (k < 0.10)].mean(0) / P[k > 0].mean(0)
    cc = np.corrcoef(f.reshape(-1, 4).T)
    print('blue_128', os.path.getsize(path) // 1024, 'kB  low-frequency power / mean', lowp.round(4), ' max cross-correlation %.3f' % np.abs(cc - np.eye(4)).max(),
          ' levels', np.unique(np.bincount(im[..., 0].ravel(), minlength=256)))
    return dict(file='noise/blue_128.png', size=[n, n], channels='four independent void-and-cluster patterns (sigma 1.9), uniform histogram; sample with nearest filter, no colour space')


if __name__ == '__main__':
    os.makedirs(DIR, exist_ok=True)
    os.makedirs(MANIFEST_PARTS, exist_ok=True)
    for w in sys.argv[1:] or ['shape', 'detail', 'weather', 'blue']:
        d = dict(shape=shape, detail=detail, weather=weather, blue=blue)[w]()
        d = dict(kind='noise', **d, source=SRC, licence=LIC)
        with open(os.path.join(MANIFEST_PARTS, 'noise_' + w + '.json'), 'w') as f:
            json.dump(d, f, indent=1)
