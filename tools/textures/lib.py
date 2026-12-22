"""Shared helpers for the HKSH texture generators.

Everything works on a torus: arrays are (row, column), row 0 is the top of the
image (V = 1 in OpenGL / three.js with flipY), lengths are metres, heights are
metres above the mean plane, colours are linear Rec.709 unless a name says sRGB.
"""
import json
import os
import tempfile

import cv2
import numba as nb
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

N = 1024
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
MATERIALS = os.path.join(REPO, 'docs', 'materials')
OUT = os.environ.get('TEX_OUT', os.path.join(REPO, 'docs', 'textures'))
# unpacked npm package @dgreenheck/ez-tree 1.1.0 (MIT; its oak / willow bark are Poly Haven CC0 scans)
EZTREE = os.environ.get('EZTREE', os.path.join(REPO, 'node_modules', '@dgreenheck', 'ez-tree'))
f32 = np.float32
LUMA = np.array([0.2126, 0.7152, 0.0722], f32)


# ---------------------------------------------------------------- colour
def srgb2lin(c):
    c = np.asarray(c, f32)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(f32)


def lin2srgb(c):
    c = np.clip(np.asarray(c, f32), 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055).astype(f32)


def hexlin(h):
    h = h.lstrip('#')
    return srgb2lin(np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], f32) / 255)


def lum(rgb):
    return rgb @ LUMA


def load_lin(path, size=None):
    im = Image.open(path).convert('RGB')
    a = srgb2lin(np.asarray(im, f32) / 255)
    if size and a.shape[0] != size:
        a = resize(a, size)
    return a


def load_raw(path, size=None):
    a = np.asarray(Image.open(path).convert('RGB'), f32) / 255
    if size and a.shape[0] != size:
        a = resize(a, size)
    return a


def resize(a, size):
    """Periodic resize (area when shrinking, cubic when growing)."""
    if a.ndim == 3 and a.shape[2] > 4:
        return np.concatenate([resize(a[..., i:i + 3], size).reshape(*((size, size) if np.isscalar(size) else size), -1)
                               for i in range(0, a.shape[2], 3)], -1)
    h, w = a.shape[:2]
    sh, sw = (size, size) if np.isscalar(size) else size
    if sh <= h:
        if h % sh == 0 and w % sw == 0:
            return cv2.resize(a, (sw, sh), interpolation=cv2.INTER_AREA)
        pad = 32
        b = np.pad(a, ((pad, pad), (pad, pad)) + ((0, 0),) * (a.ndim - 2), mode='wrap')
        ky, kx = sh / h, sw / w
        yy, xx = np.mgrid[0:sh, 0:sw].astype(f32)
        s = 0.5 * max(1 / ky, 1 / kx) * 0.8
        b = cv2.GaussianBlur(b, (0, 0), max(s, 0.3))
        return cv2.remap(b, (xx + .5) / kx - .5 + pad, (yy + .5) / ky - .5 + pad, cv2.INTER_CUBIC)
    yy, xx = np.mgrid[0:sh, 0:sw].astype(f32)
    b = np.pad(a, ((8, 8), (8, 8)) + ((0, 0),) * (a.ndim - 2), mode='wrap')
    return cv2.remap(b, (xx + .5) * w / sw - .5 + 8, (yy + .5) * h / sh - .5 + 8, cv2.INTER_CUBIC)


# ---------------------------------------------------------------- scalar helpers
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t, f32)
    if np.ndim(a) == 3 or np.ndim(b) == 3 or np.ndim(a) == 1 or np.ndim(b) == 1:
        if t.ndim == 2:
            t = t[..., None]
    return a * (1 - t) + b * t


def norm01(x, lo=0.5, hi=99.5):
    a, b = np.percentile(x, [lo, hi])
    return np.clip((x - a) / (b - a), 0, 1).astype(f32)


def unit(x):
    return ((x - x.mean()) / (x.std() + 1e-9)).astype(f32)


def blur(x, s, sy=None):
    sy = s if sy is None else sy
    sig = (sy, s) + (0,) * (x.ndim - 2)
    if max(s, sy) > 24:                                   # wide kernels: spectral, still periodic
        h, w = x.shape[:2]
        fy = np.fft.fftfreq(h)[:, None]
        fx = np.fft.rfftfreq(w)[None]
        g = np.exp(-2 * np.pi ** 2 * ((fx * s) ** 2 + (fy * sy) ** 2)).astype(f32)
        if x.ndim == 3:
            return np.stack([np.fft.irfft2(np.fft.rfft2(x[..., i]) * g, s=(h, w)) for i in range(x.shape[2])], -1).astype(f32)
        return np.fft.irfft2(np.fft.rfft2(x) * g, s=(h, w)).astype(f32)
    return ndi.gaussian_filter(x.astype(f32), sig, mode='wrap', truncate=3.2)


def warp(img, dx, dy, interp=cv2.INTER_LINEAR):
    """Sample img at (x+dx, y+dy) with wrap-around; offsets in pixels."""
    h, w = img.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(f32)
    mx = np.mod(xx + dx, w).astype(f32) + 4
    my = np.mod(yy + dy, h).astype(f32) + 4
    b = np.pad(img, ((4, 5), (4, 5)) + ((0, 0),) * (img.ndim - 2), mode='wrap')
    return cv2.remap(b, mx, my, interp)


def roll2(a, dy, dx):
    return np.roll(np.roll(a, int(dy), 0), int(dx), 1)


# ---------------------------------------------------------------- noise
def spec(n, beta=2.0, lo=1.0, hi=None, seed=0, ax=1.0, ay=1.0, ang=0.0, soft=0.25):
    """Tileable Gaussian field with a 1/f^beta power spectrum between lo and hi
    cycles per tile. ax > 1 stretches the features along x, ay > 1 along y."""
    rng = np.random.default_rng(seed)
    hi = n / 2 if hi is None else hi
    F = np.fft.rfft2(rng.standard_normal((n, n), dtype=f32))
    fy = (np.fft.fftfreq(n) * n)[:, None].astype(f32)
    fx = (np.fft.rfftfreq(n) * n)[None].astype(f32)
    if ang:
        c, s = np.cos(ang), np.sin(ang)
        fx, fy = fx * c + fy * s, -fx * s + fy * c
    r = np.sqrt((fx * ax) ** 2 + (fy * ay) ** 2)
    r[0, 0] = 1
    A = r ** (-beta / 2)
    A *= 1 / (1 + np.exp(-(np.log(r) - np.log(lo * 0.98)) / (soft * 0.2 + 1e-3)))
    A *= 1 / (1 + np.exp((np.log(r) - np.log(hi)) / (soft * 0.4 + 1e-3)))
    A[0, 0] = 0
    return unit(np.fft.irfft2(F * A, s=(n, n)))


@nb.njit(parallel=True, fastmath=True, cache=True)
def _worley(n, gx, gy, px, py, sx, sy):
    f1 = np.empty((n, n), nb.float32)
    f2 = np.empty((n, n), nb.float32)
    ident = np.empty((n, n), nb.int32)
    id2 = np.empty((n, n), nb.int32)
    vx = np.empty((n, n), nb.float32)
    vy = np.empty((n, n), nb.float32)
    cw, ch = n / gx, n / gy
    for y in nb.prange(n):
        for x in range(n):
            X, Y = x + 0.5, y + 0.5
            ci, cj = int(X / cw), int(Y / ch)
            b1, b2 = 1e18, 1e18
            i1 = i2 = 0
            bx = by = 0.0
            for j in range(cj - 2, cj + 3):
                for i in range(ci - 2, ci + 3):
                    k = (j % gy) * gx + (i % gx)
                    dx = (i + px[k]) * cw - X
                    dy = (j + py[k]) * ch - Y
                    d = (dx * sx) ** 2 + (dy * sy) ** 2
                    if d < b1:
                        b2, i2 = b1, i1
                        b1, i1 = d, k
                        bx, by = dx, dy
                    elif d < b2:
                        b2, i2 = d, k
            f1[y, x] = np.sqrt(b1)
            f2[y, x] = np.sqrt(b2)
            ident[y, x] = i1
            id2[y, x] = i2
            vx[y, x] = -bx
            vy[y, x] = -by
    return f1, f2, ident, id2, vx, vy


def worley(n, gx, gy=None, seed=0, jitter=1.0, sx=1.0, sy=1.0):
    """Tileable cellular noise. Distances in pixels; vx, vy = offset from the cell point."""
    gy = gx if gy is None else gy
    rng = np.random.default_rng(seed)
    px = 0.5 + (rng.random(gx * gy) - 0.5) * jitter
    py = 0.5 + (rng.random(gx * gy) - 0.5) * jitter
    return _worley(n, gx, gy, px, py, sx, sy)


@nb.njit(parallel=True, fastmath=True, cache=True)
def _scoops(n, gx, gy, px, py, off, sx, sy, curv, hue):
    h = np.empty((n, n), nb.float32)
    ident = np.empty((n, n), nb.int32)
    cw, ch = n / gx, n / gy
    for y in nb.prange(n):
        for x in range(n):
            X, Y = x + 0.5, y + 0.5
            ci, cj = int(X / cw), int(Y / ch)
            best, bi = 1e18, 0
            for j in range(cj - 3, cj + 4):
                for i in range(ci - 3, ci + 4):
                    k = (j % gy) * gx + (i % gx)
                    dx = (X - (i + px[k]) * cw) / cw
                    dy = (Y - (j + py[k]) * ch) / ch
                    v = off[k] + sx[k] * dx + sy[k] * dy + curv * (dx * dx + dy * dy)
                    if v < best:
                        best, bi = v, k
            h[y, x] = best
            ident[y, x] = bi
    return h, ident


def scoops(n, gx, gy=None, seed=0, tilt=0.5, off=0.25, curv=0.6):
    """Knapped / hammer-dressed stone: lower envelope of shallow tilted bowls, sharp ridges between."""
    gy = gx if gy is None else gy
    rng = np.random.default_rng(seed)
    k = gx * gy
    h, i = _scoops(n, gx, gy, rng.random(k), rng.random(k), rng.random(k) * off, rng.normal(0, tilt, k), rng.normal(0, tilt, k), curv, 0)
    return unit(h), i


def fbm_warp(n, amp, f, seed, beta=2.4, octs=5):
    return spec(n, beta, f, f * 2 ** octs, seed) * amp, spec(n, beta, f, f * 2 ** octs, seed + 1) * amp


# ---------------------------------------------------------------- relief
def slopes(h, m_per_px):
    """Normal-map x, y slopes of a height field (OpenGL, +Y up)."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * m_per_px)
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * m_per_px)
    return -gx.astype(f32), gy.astype(f32)


def height_from_normal(nx, ny, nz=None):
    """Periodic least-squares integration (Frankot-Chellappa); result in pixels."""
    if nz is None:
        nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0.05, 1))
    p, q = -nx / nz, ny / nz
    p = p - p.mean()
    q = q - q.mean()
    h, w = nx.shape
    fy = (np.fft.fftfreq(h) * 2 * np.pi)[:, None]
    fx = (np.fft.rfftfreq(w) * 2 * np.pi)[None]
    d = fx ** 2 + fy ** 2
    d[0, 0] = 1
    Z = (-1j * fx * np.fft.rfft2(p) - 1j * fy * np.fft.rfft2(q)) / d
    Z[0, 0] = 0
    return np.fft.irfft2(Z, s=(h, w)).astype(f32)


def cavity(h, m_per_px, radii=(2, 5, 12), k=1.0):
    """0..1 openness estimate, 1 = exposed; for dirt masks and very mild occlusion."""
    a = np.ones_like(h)
    for r in radii:
        d = (blur(h, r) - h) / (r * m_per_px)
        a *= np.exp(-k * np.clip(d, 0, None))
    return a.astype(f32)


# ---------------------------------------------------------------- photo quilting on a torus
@nb.njit(parallel=True, fastmath=True, cache=True)
def _costs(src, w, ys, xs, tgt, mask):
    P = tgt.shape[0]
    C = tgt.shape[2]
    H, W = src.shape[:2]
    out = np.empty(len(ys), nb.float32)
    for k in nb.prange(len(ys)):
        s = 0.0
        for y in range(0, P):
            sy = (ys[k] + y) % H
            for x in range(0, P):
                if mask[y, x]:
                    sx = (xs[k] + x) % W
                    for c in range(C):
                        d = src[sy, sx, c] - tgt[y, x, c]
                        s += d * d * w[c]
        out[k] = s
    return out


@nb.njit(fastmath=True, cache=True)
def _seam(e):
    """Vertical minimum-error path through e (rows x cols); returns a column per row."""
    h, w = e.shape
    d = e.copy()
    for y in range(1, h):
        for x in range(w):
            b = d[y - 1, x]
            if x > 0:
                b = min(b, d[y - 1, x - 1])
            if x < w - 1:
                b = min(b, d[y - 1, x + 1])
            d[y, x] += b
    path = np.empty(h, np.int64)
    x = int(np.argmin(d[h - 1]))
    path[h - 1] = x
    for y in range(h - 2, -1, -1):
        bx, bv = x, d[y, x]
        if x > 0 and d[y, x - 1] < bv:
            bx, bv = x - 1, d[y, x - 1]
        if x < w - 1 and d[y, x + 1] < bv:
            bx, bv = x + 1, d[y, x + 1]
        x = bx
        path[y] = x
    return path


def turned(f, bad, normal=None, transpose=True, vertical=True):
    """The source below itself in all its mirror images (and quarter turns), so that a directionless grain offers
    up to eight times as many patches. normal: index of the first of two tangent-space normal channels (x right, y up)."""
    out, bads = [], []
    for t in ((0, 1) if transpose else (0,)):
        for v in ((0, 1) if vertical else (0,)):
            for h in (0, 1):
                g, b = f, bad
                if t:
                    g, b = g.transpose(1, 0, 2), b.T
                if v:
                    g, b = g[::-1], b[::-1]
                if h:
                    g, b = g[:, ::-1], b[:, ::-1]
                g, b = g.copy(), b.copy()
                if normal is not None:
                    x, y = g[..., normal].copy(), g[..., normal + 1].copy()
                    if t:
                        x, y = -y, -x
                    g[..., normal], g[..., normal + 1] = -x if h else x, -y if v else y
                b[0] = True                                     # no patch may run from one copy into the next
                out.append(g)
                bads.append(b)
    return np.concatenate(out), np.concatenate(bads)


def big(mask, size):
    """Only the connected parts of a mask that have at least size pixels."""
    lab, k = ndi.label(mask, np.ones((3, 3)))
    return (ndi.sum(mask, lab, np.arange(k + 1)) >= size)[lab] & mask


def fill(a, hole, s=2.0):
    """Close small holes with the average of their surroundings."""
    k = blur((~hole).astype(f32), s)
    return np.where(hole, blur(np.where(hole, 0, a).astype(f32), s) / np.maximum(k, 1e-3), a).astype(f32)


def quilt(src, n=N, step=64, over=32, seed=0, bad=None, weights=None, cands=900, tol=0.12, wrap_src=True, guide=None, gw=0.0, reuse=0.7):
    """Efros-Freeman image quilting with minimum-error seams on a torus.
    src: H x W x C (any channel mix, moved together). bad: H x W mask that must not be copied.
    reuse: extra cost for every earlier use of a source area, so that no motif comes back all over the tile."""
    src = np.ascontiguousarray(src.astype(f32))
    H, W, C = src.shape
    P = step + over
    rng = np.random.default_rng(seed)
    w = np.ones(C, f32) if weights is None else np.asarray(weights, f32)
    out = np.zeros((n, n, C), f32)
    have = np.zeros((n, n), bool)
    if bad is not None and bad.any():
        b = np.pad(bad.astype(np.int64), ((0, P), (0, P)), mode='wrap')
        I = np.pad(b.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
        cnt = I[P:P + H, P:P + W] - I[:H, P:P + W] - I[P:P + H, :W] + I[:H, :W]
        ok = cnt == 0
    else:
        ok = np.ones((H, W), bool)
    if not wrap_src:
        ok[H - P:] = False
        ok[:, W - P:] = False
    oy, ox = np.nonzero(ok)
    assert len(oy), 'no clean source patches'
    k = n // step
    sel = np.arange(P)
    used = np.zeros((H, W), f32)
    probe = np.linspace(over // 2, P - over // 2 - 1, 5).astype(int)
    core = sel[over // 2:over // 2 + step]
    for by in range(k):
        for bx in range(k):
            iy = (by * step + sel) % n
            ix = (bx * step + sel) % n
            tgt = out[np.ix_(iy, ix)]
            m = have[np.ix_(iy, ix)]
            pick = rng.integers(0, len(oy), cands)
            ys, xs = oy[pick], ox[pick]
            if m.any():
                c = _costs(src, w, ys, xs, tgt, m)
                if reuse:
                    c = c * (1 + reuse * used[(ys[:, None, None] + probe[None, :, None]) % H, (xs[:, None, None] + probe[None, None]) % W].mean((1, 2)))
                lim = c.min() * (1 + tol)
                good = np.nonzero(c <= lim)[0]
                j = good[rng.integers(0, len(good))]
            else:
                j = 0
            sy = (ys[j] + sel) % H
            sx = (xs[j] + sel) % W
            pat = src[np.ix_(sy, sx)]
            used[np.ix_((ys[j] + core) % H, (xs[j] + core) % W)] += 1
            a = np.ones((P, P), f32)
            if m.any():
                e = ((pat - tgt) ** 2 * w).sum(-1) * m + 1e-6
                if m[P // 2, 0]:
                    p = _seam(e[:, :over])
                    a *= (sel[None] > p[:, None])
                if m[P // 2, -1]:
                    p = _seam(e[:, ::-1][:, :over])
                    a *= ((P - 1 - sel)[None] > p[:, None])
                if m[0, P // 2]:
                    p = _seam(e.T[:, :over])
                    a *= (sel[:, None] > p[None])
                if m[-1, P // 2]:
                    p = _seam(e.T[:, ::-1][:, :over])
                    a *= ((P - 1 - sel)[:, None] > p[None])
                a = np.where(m, a, 1.0).astype(f32)
                s = cv2.GaussianBlur(a, (0, 0), 0.8)
                a = np.where(m, s, 1.0).astype(f32)
            out[np.ix_(iy, ix)] = tgt * (1 - a[..., None]) + pat * a[..., None]
            have[np.ix_(iy, ix)] = True
    return out


def heal(src, spots, weights, ring=26, seed=0, cands=24000, normal=None):
    """Keep a tileable scan as it is and transplant matching material over single spots (x, y, radius x, radius y).
    Donors come from the clean rest of the scan and its mirror image; the cut runs where both pieces differ least."""
    from skimage.segmentation import watershed
    out = np.ascontiguousarray(src.astype(f32)).copy()
    H, W = src.shape[:2]
    rng = np.random.default_rng(seed)
    w = np.asarray(weights, f32)
    yy, xx = np.mgrid[0:H, 0:W]
    ell = [(((xx - x + W // 2) % W - W // 2) / rx) ** 2 + (((yy - y + H // 2) % H - H // 2) / ry) ** 2 < 1 for x, y, rx, ry in spots]
    bad = np.any(ell, 0)
    don, dbad = turned(out, bad, normal=normal, transpose=False, vertical=False)
    dbad[0] = bad[0]
    dbad[H] = bad[0, ::-1]
    used = np.zeros(dbad.shape, f32)
    for i in np.argsort([-rx * ry for _, _, rx, ry in spots]):                     # large ones first
        x, y, rx, ry = spots[i]
        P = 2 * (max(rx, ry) + ring + 6)
        iy, ix = (y - P // 2 + np.arange(P)) % H, (x - P // 2 + np.arange(P)) % W
        todo = bad[np.ix_(iy, ix)]                                                 # everything that is still damaged here
        dist = ndi.distance_transform_edt(~ell[i][np.ix_(iy, ix)])
        area, hole = dist < ring, dist < 3
        cmp_ = (area & ~todo).copy()
        ys, xs = rng.integers(0, 2 * H, cands), rng.integers(0, W, cands)
        q = np.argwhere(area)[::37]
        def value(m):
            r = (ys[:, None] + q[None, :, 0])
            r = np.where((ys[:, None] < H), r % H, H + (r - H) % H)                # each copy of the scan wraps into itself
            return m[r, (xs[:, None] + q[None, :, 1]) % W]
        ok = value(dbad.astype(f32)).max(1) == 0
        fit = (ys % H) + P <= H                                                    # and is read without crossing its border
        ys, xs = ys[ok & fit], xs[ok & fit]
        tgt = out[np.ix_(iy, ix)]
        c = _costs(don, w, ys, xs, tgt, cmp_) * (1 + 1.5 * value(used).mean(1))
        j = int(np.argmin(c))
        sy, sx = ys[j] + np.arange(P), (xs[j] + np.arange(P)) % W
        pat = don[np.ix_(sy, sx)]
        diff = blur(((pat - tgt) ** 2 * w).sum(-1), 1.0)
        mark = np.where(hole | (todo & area), 1, np.where(area, 0, 2))
        new = watershed(-diff, mark) == 1
        a = blur(new.astype(f32), 0.9)[..., None]
        out[np.ix_(iy, ix)] = tgt * (1 - a) + pat * a
        bad[np.ix_(iy, ix)] &= ~new
        used[np.ix_(sy, sx)] += new
    assert not bad.any()
    return out


def flatten(a, s, keep=0.0):
    """Remove variation wider than s pixels (multiplicative), keep the mean colour."""
    lo = blur(a, s)
    m = a.mean((0, 1), keepdims=True) if a.ndim == 3 else a.mean()
    lo = lo * (1 - keep) + m * keep if keep else lo
    return a / np.maximum(lo, 1e-4) * m


def level(alb, s=90, k=0.7):
    """Take back light and dark areas wider than s pixels: from a distance they betray the repeat of the tile."""
    w = blur(lum(alb), s)
    return alb * np.clip((w.mean() / w) ** k, 0.6, 1.6)[..., None]


# ---------------------------------------------------------------- photographic plaster grain
def sand_grain(seed, size=2 * N, scale=1.0):
    """Sandy plaster grain (height-like, unit variance) from the Poly Haven concrete_pavement normal map."""
    n = load_raw(f'{MATERIALS}/concrete_pavement_n.webp')
    s = n.shape[0]
    # clean area inside single flagstones only: joints are masked out
    h = height_from_normal(n[..., 0] * 2 - 1, n[..., 1] * 2 - 1)
    h = h - blur(h, 6)
    a = lum(load_lin(f'{MATERIALS}/concrete_pavement.webp', s))
    j = blur(np.abs(n[..., 0] * 2 - 1) + np.abs(n[..., 1] * 2 - 1), 1.2) > 0.20
    j = ndi.binary_dilation(big(j, 400), iterations=7)
    f = np.stack([h / h[~j].std(), (a - blur(a, 12)) / a.std()], -1)
    f, j = turned(f, j)
    q = quilt(f, N, 64, 24, seed=seed, bad=j, cands=900)
    if scale != 1.0:
        k = max(1, int(round(1 / scale)))
        q = np.tile(resize(q, N // k), (k, k, 1))
    q = resize(q, size)
    return unit(q[..., 0]), unit(q[..., 1])


def paint_film(seed, pits=False):
    """Paint film of Poly Haven concrete_wall_004 between its block joints: (albedo mottling, relief).
    The scan carries top light, so relief is recovered from the shading by regularised integration."""
    a = lum(load_lin(f'{MATERIALS}/concrete_wall_004.webp'))
    d = a / blur(a, 14)
    bad = np.zeros(a.shape, bool)
    for r in (112, 376, 628, 868):
        bad[r - 24:r + 24] = True
    for c in (251, 742):
        bad[:, c - 32:c + 32] = True
    hole = ndi.binary_dilation(d < (0.55 if pits else 0.72), iterations=2)
    d = fill(d, hole & ~bad)
    H, W = a.shape
    ky = (np.fft.fftfreq(H) * 2 * np.pi)[:, None]
    kx = (np.fft.rfftfreq(W) * 2 * np.pi)[None]
    k2 = kx ** 2 + ky ** 2
    k2[0, 0] = 1
    D = np.fft.rfft2(np.clip(d - 1, -0.3, 0.3))
    h = np.fft.irfft2(D * (-1j * ky) / (ky ** 2 + 0.12 * k2), s=(H, W)).astype(f32)      # lit from above
    h = h - blur(h, 9)
    f, bad = turned(np.stack([d / d[~bad].std(), h / h[~bad].std()], -1), bad, transpose=False, vertical=False)
    q = quilt(f, N, 64, 24, seed=seed, bad=bad, cands=900)
    return unit(q[..., 0]), unit(q[..., 1])


# ---------------------------------------------------------------- rain water running down a wall
@nb.njit(fastmath=True, cache=True)
def _drops(n, h, sx, sy, life, wander, pull, seed, evap):
    np.random.seed(seed)
    dep = np.zeros((n, n), nb.float32)
    for i in range(len(sx)):
        x, y = sx[i], sy[i]
        v = 0.0
        L = life[i]
        m = 1.0
        t = 0
        while t < L and m > 0.02:
            ix, iy = int(x) % n, int(y) % n
            g = h[iy, (ix + 1) % n] - h[iy, (ix - 1) % n]
            v = v * 0.86 + np.random.normal() * wander - g * pull
            if v > 0.8:
                v = 0.8
            if v < -0.8:
                v = -0.8
            x += v
            y += 1.0
            a = x - np.floor(x)
            j = int(np.floor(x)) % n
            iy = int(y) % n
            dep[iy, j] += m * (1 - a)
            dep[iy, (j + 1) % n] += m * a
            m *= evap
            t += 1
    return dep


def streaks(n, h=None, count=1500, length=0.35, seed=0, wander=0.10, pull=0.0, src=None, evap=None):
    """Accumulated tracks of drops running down (towards larger rows). Unit: drops per pixel."""
    rng = np.random.default_rng(seed)
    if src is None:
        sx = rng.random(count) * n
        sy = rng.random(count) * n
    else:
        p = np.clip(src, 0, None).ravel().astype(np.float64)
        k = rng.choice(p.size, count, p=p / p.sum())
        sy, sx = (k // n + rng.random(count)), (k % n + rng.random(count))
    life = rng.exponential(length * n, count) + 4
    h = np.zeros((n, n), f32) if h is None else h.astype(f32)
    ev = evap or (1 - 1.4 / (length * n))
    return _drops(n, h, sx.astype(np.float64), sy.astype(np.float64), life, wander, pull, seed, ev)


# ---------------------------------------------------------------- crack growth
@nb.njit(cache=True)
def _crack(n, occ, x, y, a, length, turn, seed, img, w0, me, branch, stack):
    np.random.seed(seed)
    out = 0
    jit = 0.0
    kink = 0.0
    for t in range(length):
        jit = jit * 0.90 + np.random.normal() * 0.10 * 1.7       # ragged, correlated over ~10 steps
        kink = kink * 0.985 + np.random.normal() * turn          # wandering over ~70 steps
        a += np.random.normal() * turn * 0.35
        cur = a + jit + kink
        x += np.cos(cur) * 0.7
        y += np.sin(cur) * 0.7
        ix, iy = int(np.floor(x)) % n, int(np.floor(y)) % n
        if t > 10 and occ[iy, ix] and occ[iy, ix] != me:
            break
        k = t / length
        w = w0 * (1 - k * k) * (0.55 + 0.45 * np.sin(t * 0.045 + a * 7) * np.sin(t * 0.013 + a * 3) + 0.25 * np.random.random())
        if w > 0:
            fx, fy = x - np.floor(x), y - np.floor(y)
            for j in range(2):
                for i in range(2):
                    ww = (fx if i else 1 - fx) * (fy if j else 1 - fy)
                    q = (iy + j) % n, (ix + i) % n
                    img[q] = max(img[q], w * ww * 1.6)
        occ[iy, ix] = me
        occ[iy, (ix + 1) % n] = me
        if branch > 0 and np.random.random() < branch and out < stack.shape[0]:
            s = 1 if np.random.random() < 0.5 else -1
            stack[out, 0] = x
            stack[out, 1] = y
            stack[out, 2] = cur + s * (0.6 + 0.9 * np.random.random())
            stack[out, 3] = length * (0.25 + 0.45 * np.random.random())
            stack[out, 4] = w0 * (0.5 + 0.35 * np.random.random())
            out += 1
    return out


def cracks(n, count, length, seed, width=1.0, turn=0.03, branch=0.006, levels=3, density=None, angles=None):
    """Branching cracks that stop on older cracks. Returns coverage 0..~1 at n x n."""
    rng = np.random.default_rng(seed)
    occ = np.zeros((n, n), np.int32)
    img = np.zeros((n, n), f32)
    me = 0
    if density is not None:
        p = density.ravel().astype(np.float64)
        k = rng.choice(p.size, count, p=p / p.sum())
        starts = [(k_ % n, k_ // n) for k_ in k]
    else:
        starts = [(rng.random() * n, rng.random() * n) for _ in range(count)]
    q = []
    for i, (x, y) in enumerate(starts):
        a = rng.random() * 2 * np.pi if angles is None else angles[i % len(angles)] + rng.normal() * 0.25
        q.append((x, y, a, length * n * rng.uniform(0.4, 1.4), width * rng.uniform(0.6, 1.2), 0))
        if rng.random() < 0.6:
            q.append((x, y, a + np.pi + rng.normal() * 0.3, length * n * rng.uniform(0.3, 1.0), width * rng.uniform(0.6, 1.1), 0))
    while q:
        x, y, a, L, w, lv = q.pop(0)
        st = np.zeros((24, 5))
        me += 1
        m = _crack(n, occ, x, y, a, int(L), turn, int(rng.integers(1 << 30)), img, w, me, branch if lv < levels else 0.0, st)
        for s in st[:m]:
            q.append((s[0], s[1], s[2], s[3], s[4], lv + 1))
    return np.clip(img, 0, 1.5)


# ---------------------------------------------------------------- crushed stone, chips, pebbles
@nb.njit(fastmath=True, cache=True)
def _stones(n, cx, cy, cz, r, faces, H, ident, LX, LY):
    K = faces.shape[1]
    for i in range(len(cx)):
        R = int(r[i] * 1.7) + 2
        x0, y0 = int(np.floor(cx[i])), int(np.floor(cy[i]))
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                px = (x0 + dx + 0.5 - cx[i]) / r[i]
                py = (y0 + dy + 0.5 - cy[i]) / r[i]
                z = 1e9
                for k in range(K):
                    q = faces[i, k, 0] - faces[i, k, 1] * px - faces[i, k, 2] * py
                    if q < z:
                        z = q
                if z <= 0:
                    continue
                zz = cz[i] + z * r[i]
                y, x = (y0 + dy) % n, (x0 + dx) % n
                if zz > H[y, x]:
                    H[y, x] = zz
                    ident[y, x] = i
                    LX[y, x] = px
                    LY[y, x] = py


def stones(n, count, rmin, rmax, seed, power=2.2, sides=6, tops=2, steep=(0.9, 2.4), flat=0.55, density=None, H=None, sink=0.35, round_=0.0):
    """Scatter faceted stones (radius in pixels) into a toroidal height buffer (pixels).
    Returns height, stone index (-1 = ground), local coordinates."""
    rng = np.random.default_rng(seed)
    if density is None:
        cx, cy = rng.random(count) * n, rng.random(count) * n
    else:
        p = density.ravel().astype(np.float64)
        k = rng.choice(p.size, count, p=p / p.sum())
        cx, cy = k % n + rng.random(count), k // n + rng.random(count)
    u = rng.random(count)
    r = rmin * (1 - u * (1 - (rmin / rmax) ** power)) ** (-1 / power)
    order = np.argsort(rng.random(count) + r / rmax * 0.3)
    r = r[order]
    K = sides + tops
    f = np.zeros((count, K, 3))
    az = (np.arange(sides)[None] + rng.uniform(-0.38, 0.38, (count, sides))) / sides * 2 * np.pi + rng.random((count, 1)) * 6.283
    st = rng.uniform(*steep, (count, sides))
    asp = rng.uniform(0.62, 1.0, (count, 1))
    th = rng.random((count, 1)) * np.pi
    d = np.sqrt((np.cos(az - th)) ** 2 + (asp * np.sin(az - th)) ** 2) * rng.uniform(0.82, 1.08, (count, sides))
    f[:, :sides, 0] = st * d
    f[:, :sides, 1] = st * np.cos(az)
    f[:, :sides, 2] = st * np.sin(az)
    ta = rng.random((count, tops)) * 6.283
    tt = rng.uniform(0.02, 0.42, (count, tops))
    f[:, sides:, 0] = flat * rng.uniform(0.75, 1.25, (count, tops))
    f[:, sides:, 1] = tt * np.cos(ta)
    f[:, sides:, 2] = tt * np.sin(ta)
    H = np.zeros((n, n), f32) if H is None else H.astype(f32).copy()
    base = H[(cy.astype(int) % n), (cx.astype(int) % n)]
    ident = np.full((n, n), -1, np.int32)
    LX, LY = np.zeros((n, n), f32), np.zeros((n, n), f32)
    _stones(n, cx, cy, base * 0.6 - sink * r * flat, r, f, H, ident, LX, LY)
    return H, ident, LX, LY


# ---------------------------------------------------------------- grass and leaves (deferred: geometry first, colour later)
@nb.njit(fastmath=True, cache=True)
def _blades(n, x0, y0, z0, phi, L, hgt, curl, W, fold, step, Z, ID, U, V, NX, NY):
    for i in range(len(x0)):
        c, s = np.cos(phi[i]), np.sin(phi[i])
        nt = int(max(L[i], hgt[i] * 0.5) / step) + 2
        nv = int(W[i] / step) + 2
        for a in range(nt):
            t = a / (nt - 1)
            u = L[i] * t
            b = curl[i] * L[i] * t * t
            px, py = x0[i] + c * u - s * b, y0[i] + s * u + c * b
            z = z0[i] + hgt[i] * t * (1.75 - 0.75 * t * t)
            tx, ty = c * L[i] - s * 2 * curl[i] * L[i] * t, s * L[i] + c * 2 * curl[i] * L[i] * t
            tz = hgt[i] * (1.75 - 2.25 * t * t)
            q = 1 / np.sqrt(tx * tx + ty * ty + 1e-9)
            bx, by = -ty * q, tx * q                             # width direction, horizontal
            w = W[i] * 0.5 * min(1.0, 0.55 + 2.0 * t) * (1 - t ** 3) ** 0.8
            # N = B x T, pointing up
            nx, ny, nz = by * tz, -bx * tz, bx * ty - by * tx
            if nz < 0:
                nx, ny, nz = -nx, -ny, -nz
            m = 1 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-9)
            nx, ny, nz = nx * m, ny * m, nz * m
            for k in range(nv):
                v = 2 * k / (nv - 1) - 1
                X, Y = px + bx * v * w, py + by * v * w
                zz = z + abs(v) * w * fold[i]
                ix, iy = int(np.floor(X)) % n, int(np.floor(Y)) % n
                if zz > Z[iy, ix]:
                    Z[iy, ix] = zz
                    ID[iy, ix] = i
                    U[iy, ix] = t
                    V[iy, ix] = v
                    NX[iy, ix] = nx - bx * v * fold[i]
                    NY[iy, ix] = ny - by * v * fold[i]


def blades(n, x, y, z, phi, L, hgt, curl, W, fold, step=0.7, buf=None):
    """Grass seen from above on a torus; all lengths in pixels, y down.
    Returns [Z, ID, U, V, NX, NY]; NX, NY are image-space normal components."""
    if buf is None:
        buf = [np.zeros((n, n), f32), np.full((n, n), -1, np.int32)] + [np.zeros((n, n), f32) for _ in range(4)]
    d = lambda a: np.broadcast_to(np.asarray(a, np.float64), (len(x),)).copy()
    _blades(n, d(x), d(y), d(z), d(phi), d(L), d(hgt), d(curl), d(W), d(fold), step, *buf)
    return buf


@nb.njit(fastmath=True, cache=True)
def _leafpos(t, v, ox, oy, oz, F, L, W, prof, bend, fold, cup, wave, wfr, wph, twist, out):
    a = bend * t
    if abs(bend) > 1e-3:
        s, c = L / bend * np.sin(a), L / bend * (1 - np.cos(a))
    else:
        s, c = L * t, 0.0
    ca, sa = np.cos(a), np.sin(a)
    m = prof.shape[0] - 1
    f = t * m
    j = min(int(f), m - 1)
    w = W * 0.5 * (prof[j] * (1 - f + j) + prof[j + 1] * (f - j))
    sg = np.tanh(5 * v)
    lat = v * w * np.cos(fold)
    up = abs(v) * w * np.sin(fold) * abs(sg) + cup * w * v * v
    up += wave * w * np.sin(wfr * 6.2832 * t + wph + (1.2 if v > 0 else 0.0)) * v * v
    tw = twist * t
    ct, st = np.cos(tw), np.sin(tw)
    y1, z1 = lat * ct - up * st, lat * st + up * ct
    # local axes: x along the midrib, y across, z normal
    X = s + z1 * sa
    Y = y1
    Z = -c + z1 * ca
    out[0] = ox + F[0, 0] * X + F[1, 0] * Y + F[2, 0] * Z
    out[1] = oy + F[0, 1] * X + F[1, 1] * Y + F[2, 1] * Z
    out[2] = oz + F[0, 2] * X + F[1, 2] * Y + F[2, 2] * Z


@nb.njit(fastmath=True, cache=True)
def _leaves(h, w, wrap, O, F, L, W, shape, prof, bend, fold, cup, wave, wfr, wph, twist, base, step, Z, ID, U, V, NX, NY, NZ, LAST, CNT):
    p, q, r = np.zeros(3), np.zeros(3), np.zeros(3)
    for i in range(len(L)):
        nt = int(L[i] / step) + 3
        nv = int(W[i] / step) + 3
        pr = prof[shape[i]]
        for a in range(nt):
            t = a / (nt - 1)
            for k in range(nv):
                v = 2 * k / (nv - 1) - 1
                args = (O[i, 0], O[i, 1], O[i, 2], F[i], L[i], W[i], pr, bend[i], fold[i], cup[i], wave[i], wfr[i], wph[i], twist[i])
                _leafpos(t, v, *args, p)
                ix, iy = int(np.floor(p[0])), int(np.floor(p[1]))
                if wrap:
                    ix, iy = ix % w, iy % h
                elif ix < 0 or iy < 0 or ix >= w or iy >= h:
                    continue
                if LAST[iy, ix] != base + i:
                    LAST[iy, ix] = base + i
                    CNT[iy, ix] += 1
                if p[2] <= Z[iy, ix]:
                    continue
                e = 0.02
                t2, v2 = (t + e if t < 0.97 else t - e), (v + 0.06 if v < 0.9 else v - 0.06)
                _leafpos(t2, v, *args, q)
                _leafpos(t, v2, *args, r)
                sg = (1 if t < 0.97 else -1) * (1 if v < 0.9 else -1)
                ax, ay, az = (q[0] - p[0]), (q[1] - p[1]), (q[2] - p[2])
                bx, by, bz = (r[0] - p[0]), (r[1] - p[1]), (r[2] - p[2])
                nx, ny, nz = (ay * bz - az * by) * sg, (az * bx - ax * bz) * sg, (ax * by - ay * bx) * sg
                m = np.sqrt(nx * nx + ny * ny + nz * nz)
                if m < 1e-12:
                    continue
                side = 1.0
                if nz < 0:                                       # we see the back of the leaf
                    side = -1.0
                Z[iy, ix] = p[2]
                ID[iy, ix] = base + i
                U[iy, ix] = t
                V[iy, ix] = v
                NX[iy, ix] = nx / m * side
                NY[iy, ix] = ny / m * side
                NZ[iy, ix] = nz / m                              # sign tells front from back


def leafbuf(h, w):
    """[Z, ID, U, V, NX, NY, NZ, last id, number of leaves stacked]"""
    return [np.full((h, w), -1e9, f32), np.full((h, w), -1, np.int32)] + [np.zeros((h, w), f32) for _ in range(5)] + [
        np.full((h, w), -1, np.int32), np.zeros((h, w), f32)]


def leaves(buf, O, F, L, W, shape, prof, bend=0.0, fold=0.0, cup=0.0, wave=0.0, wfr=2.0, wph=0.0, twist=0.0, base=0, step=0.62, wrap=False):
    """Rasterise curved leaves. O: n x 3 origin (px, y down, z towards the viewer), F: n x 3 x 3 rows
    (midrib, width, normal), prof: shapes x samples of half-width (0..1) along the midrib."""
    n = len(L)
    d = lambda a: np.broadcast_to(np.asarray(a, np.float64), (n,)).copy()
    h, w = buf[0].shape
    buf = list(buf) + [np.full((h, w), -1, np.int32), np.zeros((h, w), f32)][:9 - len(buf)] if len(buf) < 9 else buf
    _leaves(h, w, wrap, O.astype(np.float64), F.astype(np.float64), d(L), d(W), np.broadcast_to(np.asarray(shape, np.int64), (n,)).copy(),
            np.asarray(prof, np.float64), d(bend), d(fold), d(cup), d(wave), d(wfr), d(wph), d(twist), base, step, *buf)
    return buf


@nb.njit(fastmath=True, cache=True)
def _tubes(h, w, P, start, R, base, step, Z, ID, U, V, NX, NY, NZ, LAST, CNT):
    for i in range(len(start) - 1):
        for s in range(start[i], start[i + 1] - 1):
            x0, y0, z0 = P[s, 0], P[s, 1], P[s, 2]
            x1, y1, z1 = P[s + 1, 0], P[s + 1, 1], P[s + 1, 2]
            dx, dy = x1 - x0, y1 - y0
            L = np.sqrt(dx * dx + dy * dy)
            if L < 1e-6:
                continue
            bx, by = -dy / L, dx / L
            nt = int(L / step) + 2
            for a in range(nt):
                t = a / (nt - 1)
                r = R[s] * (1 - t) + R[s + 1] * t
                nv = int(2 * r / step) + 2
                for k in range(nv):
                    v = 2 * k / (nv - 1) - 1
                    c = np.sqrt(max(0.0, 1 - v * v))
                    X, Y, zz = x0 + dx * t + bx * v * r, y0 + dy * t + by * v * r, z0 + (z1 - z0) * t + c * r
                    ix, iy = int(np.floor(X)), int(np.floor(Y))
                    if ix < 0 or iy < 0 or ix >= w or iy >= h:
                        continue
                    if LAST[iy, ix] != base + i:
                        LAST[iy, ix] = base + i
                        CNT[iy, ix] += 3
                    if zz > Z[iy, ix]:
                        Z[iy, ix] = zz
                        ID[iy, ix] = base + i
                        U[iy, ix] = s - start[i] + t
                        V[iy, ix] = v
                        NX[iy, ix] = bx * v
                        NY[iy, ix] = by * v
                        NZ[iy, ix] = max(c, 0.05)


def tubes(buf, lines, base=0, step=0.6):
    """Twigs and petioles: list of (k x 3 points, radius per point)."""
    P = np.concatenate([p for p, _ in lines]).astype(np.float64)
    R = np.concatenate([np.broadcast_to(r, (len(p),)) for p, r in lines]).astype(np.float64)
    start = np.concatenate([[0], np.cumsum([len(p) for p, _ in lines])]).astype(np.int64)
    h, w = buf[0].shape
    _tubes(h, w, P, start, R, base, step, *buf)


def bleed(rgb, a, thr=0.02):
    """Push-pull fill: colour under transparent texels, so that mip levels keep clean edges."""
    lv = [(rgb * a[..., None], a)]
    while min(lv[-1][1].shape) > 1:
        c, w = lv[-1]
        lv.append((cv2.resize(c, (c.shape[1] // 2, c.shape[0] // 2), interpolation=cv2.INTER_AREA),
                   cv2.resize(w, (w.shape[1] // 2, w.shape[0] // 2), interpolation=cv2.INTER_AREA)))
    c, w = lv[-1]
    c, w = c.reshape(w.shape + (-1,)), np.atleast_2d(w)
    cur = np.broadcast_to(c.sum((0, 1)) / max(w.sum(), 1e-6), c.shape)
    for c, w in lv[-2::-1]:
        up = cv2.resize(cur.astype(f32), (c.shape[1], c.shape[0]), interpolation=cv2.INTER_LINEAR)
        up = up.reshape(c.shape)
        k = np.clip(w / thr, 0, 1)[..., None]
        cur = c / np.maximum(w[..., None], 1e-6) * k + up * (1 - k)
    return cur.astype(f32)


def frames(yaw, pitch, roll):
    """Leaf frames: midrib heading yaw (image plane, y down), lifted by pitch towards the viewer, rolled about itself."""
    yaw, pitch, roll = np.broadcast_arrays(yaw, pitch, roll)
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    x = np.stack([cy * cp, sy * cp, sp], -1)
    y0 = np.stack([-sy, cy, np.zeros_like(cy)], -1)
    z0 = np.cross(x, y0)
    return np.stack([x, y0 * cr[..., None] + z0 * sr[..., None], -y0 * sr[..., None] + z0 * cr[..., None]], 1)


# ---------------------------------------------------------------- brush / trowel strokes
@nb.njit(fastmath=True, cache=True)
def _strokes(n, cx, cy, ang, L, W, bend, tone, op, prof, along, ridge, T, H):
    m = prof.shape[1]
    q = along.shape[1]
    for i in range(len(cx)):
        c, s = np.cos(ang[i]), np.sin(ang[i])
        R = int(np.hypot(L[i], W[i]) / 2) + 3
        kp = i % prof.shape[0]
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                u = dx * c + dy * s
                v = -dx * s + dy * c + bend[i] * (u * u / (L[i] * L[i]) - 0.08) * L[i]
                au, av = abs(u) / (L[i] * 0.5), abs(v) / (W[i] * 0.5)
                if au >= 1 or av >= 1:
                    continue
                fv = (v / W[i] + 0.5) * (m - 1)
                j = int(fv)
                p = prof[kp, j] * (1 - fv + j) + prof[kp, min(j + 1, m - 1)] * (fv - j)
                fu = (u / L[i] + 0.5) * (q - 1)
                k = int(fu)
                e = along[kp, k] * (1 - fu + k) + along[kp, min(k + 1, q - 1)] * (fu - k)
                # dry, broken ends; crisp long edges
                end = 1 - au ** 4
                a = min(1.0, (1 - av ** 10)) * max(0.0, min(1.0, end * 2.2 + p * 0.7 * au - 0.15))
                a *= op[i]
                y, x = (int(cy[i]) + dy) % n, (int(cx[i]) + dx) % n
                T[y, x] = T[y, x] * (1 - a) + a * (tone[i] + 0.55 * p + 0.35 * e)
                H[y, x] = H[y, x] * (1 - a * 0.75) + a * (p * 0.6 + ridge * np.exp(-((av - 0.93) / 0.05) ** 2) * end)


def strokes(n, count, length, width, seed, dirs=(0.0,), spread=0.35, ridge=0.8, op=(0.35, 0.95), bend=0.05, hairs=26, zone=None):
    """Overlapping brush or trowel strokes. length / width in pixels. Returns (tone, height), unit variance."""
    rng = np.random.default_rng(seed)
    T, H = np.zeros((n, n), f32), np.zeros((n, n), f32)
    k = 48
    prof = np.stack([ndi.zoom(rng.standard_normal(hairs), 128 / hairs, order=1)[:128] for _ in range(k)]).astype(f32) * 0.6
    along = np.stack([ndi.zoom(rng.standard_normal(9), 128 / 9, order=2)[:128] for _ in range(k)]).astype(f32) * 0.5
    cx, cy = rng.random(count) * n, rng.random(count) * n
    d = np.asarray(dirs)[rng.integers(0, len(dirs), count)]
    if zone is not None:                                  # one dominant direction per zone
        d = np.asarray(dirs)[(zone[cy.astype(int) % n, cx.astype(int) % n] * len(dirs)).astype(int) % len(dirs)]
    ang = d + rng.normal(0, spread, count)
    L = length * rng.lognormal(0, 0.28, count)
    W = width * rng.lognormal(0, 0.18, count)
    _strokes(n, cx, cy, ang, L, W, rng.normal(0, bend, count), rng.standard_normal(count) * 0.75,
             rng.uniform(op[0], op[1], count), prof, along, ridge, T, H)
    return unit(T), unit(H)


# ---------------------------------------------------------------- output
TMP = os.environ.get('TEX_TMP') or os.path.join(tempfile.gettempdir(), 'hksh-textures')          # leaf cells, manifest fragments
MANIFEST_PARTS = os.environ.get('TEX_PARTS', os.path.join(TMP, 'parts'))


def webp(path, arr, quality, alpha_quality=100, exact=False):
    a = np.clip(np.round(arr * 255), 0, 255).astype(np.uint8)
    Image.fromarray(a).save(path, 'WEBP', quality=quality, method=6, use_sharp_yuv=True,
                            alpha_quality=alpha_quality, exact=exact)
    return os.path.getsize(path)


def down(a, n=N):
    return a if a.shape[0] == n else cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA)


def set_mean(alb, target=None, lumi=None):
    """Scale so that the mean linear colour / luminance hits a target after clipping."""
    for _ in range(4):
        m = np.clip(alb, 0, 1).mean((0, 1))
        if target is not None:
            alb = alb * (np.asarray(target, f32) / m)
        else:
            alb = alb * (lumi / float(m @ LUMA))
    return np.clip(alb, 0, 1)


def pack_normal(sx, sy, rough, n=N):
    """Slopes -> averaged to n x n -> unit normal; roughness widened where slopes were lost."""
    mx, my = down(sx, n), down(sy, n)
    if sx.shape[0] != n:
        var = np.clip(down(sx * sx + sy * sy, n) - mx * mx - my * my, 0, 1)
        rough = np.sqrt(np.clip(down(rough, n) ** 2 + np.minimum(var * 0.5, 0.12), 0, 1))
    k = 1 / np.sqrt(1 + mx * mx + my * my)
    return np.stack([0.5 + 0.5 * mx * k, 0.5 + 0.5 * my * k, np.clip(rough, 0.02, 1)], -1).astype(f32)


def save(name, albedo, sx, sy, rough, size_m, source, licence, qa=84, qn=90, extra=None):
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(MANIFEST_PARTS, exist_ok=True)
    alb = np.clip(down(albedo.astype(f32)), 0, 1)
    a = webp(os.path.join(OUT, name + '.webp'), lin2srgb(alb), qa)
    b = webp(os.path.join(OUT, name + '_n.webp'), pack_normal(sx, sy, rough), qn)
    back = load_lin(os.path.join(OUT, name + '.webp'))
    e = dict(size_m=size_m, mean_albedo=[round(float(v), 4) for v in back.mean((0, 1))], mean_roughness=round(float(rough.mean()), 3),
             source=source, licence=licence)
    e.update(extra or {})
    with open(os.path.join(MANIFEST_PARTS, name + '.json'), 'w') as f:
        json.dump(e, f, indent=1, ensure_ascii=False)
    print(f'{name:11s} albedo {a / 1024:6.0f} kB  normal {b / 1024:6.0f} kB  mean lin {e["mean_albedo"]}  lum {float(back.mean((0, 1)) @ LUMA):.3f}')
