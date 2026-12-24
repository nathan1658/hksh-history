"""granite [2.4 m]: hammer-dressed granite ashlar of a Hong Kong retaining wall, courses about
300 mm, blocks about 600 mm, recessed weathered mortar."""
from lib import *

SIZE = 2.4
M = 2 * N
PX = SIZE / M


def layout(rng, rows=8, cols=4):
    ys = np.arange(rows) * M / rows + rng.normal(0, 5, rows)
    xs = []
    for r in range(rows):
        for _ in range(400):
            w = rng.uniform(0.72, 1.28, cols)
            w = w / w.sum() * M
            x = np.sort((np.cumsum(w) + rng.random() * M) % M)
            ok = True
            for p in ([xs[-1]] if xs else []) + ([xs[0]] if r == rows - 1 else []):
                d = np.abs(x[:, None] - p[None])
                ok &= np.minimum(d, M - d).min() > 95
            if ok:
                break
        xs.append(x)
    return ys, np.array(xs)


if __name__ == '__main__':
    rng = np.random.default_rng(18)
    ys, xs = layout(rng)
    yy, xx = np.mgrid[0:M, 0:M].astype(f32)
    w1x, w1y = fbm_warp(M, 3.2, 10, 1, beta=2.0, octs=4)
    X, Y = np.mod(xx + w1x, M), np.mod(yy + w1y, M)
    R, C = len(ys), xs.shape[1]
    row = (np.searchsorted(ys, Y, side='right') - 1) % R
    yt = ys[row]
    yb = ys[(row + 1) % R]
    dt = np.mod(Y - yt, M)
    db = np.mod(yb - Y, M)
    xr = xs[row]                                                 # H x W x C
    c = ((X[..., None] >= xr).sum(-1) - 1) % C
    xl = np.take_along_axis(xr, c[..., None], -1)[..., 0]
    xe = np.take_along_axis(xr, ((c + 1) % C)[..., None], -1)[..., 0]
    dl, dr = np.mod(X - xl, M), np.mod(xe - X, M)
    del xr
    bid = (row * C + c).astype(int)
    nb_ = R * C
    G = (0.0070 / PX) * (1 + 0.25 * spec(M, 2.0, 4, 40, 2))      # half joint
    # rounded distance to the block edge
    ax, ay = np.minimum(dl, dr) - G, np.minimum(dt, db) - G
    rr = 9.0
    e = np.minimum(ax, ay)
    cor = (ax < rr) & (ay < rr)
    e = np.where(cor, rr - np.hypot(rr - np.minimum(ax, rr), rr - np.minimum(ay, rr)), e).astype(f32)
    u = (dl - dr) / (dl + dr)
    v = (dt - db) / (dt + db)

    # relief: pitched margin, pillow, tool scoops at three sizes
    s1, i1 = scoops(M, 26, 30, seed=3, tilt=0.55, off=0.55, curv=0.55)
    s2, i2 = scoops(M, 78, 84, seed=4, tilt=0.5, off=0.6, curv=0.6)
    s3, i3 = scoops(M, 230, 230, seed=5, tilt=0.5, off=0.6, curv=0.6)
    wx, wy = fbm_warp(M, 5.0, 16, 6, beta=1.9)
    s1, s2, s3 = warp(s1, wx, wy), warp(s2, wy * .7, wx * .7), warp(s3, wx * .3, wy * .3)
    big = spec(M, 2.8, 5, 60, 7)
    tl = rng.normal(0, 1, (nb_, 2))
    lift = rng.normal(0, 1, nb_)
    rng_r = rng.uniform(0.65, 1.25, nb_)
    margin = 1 - np.exp(-np.clip(e, 0, None) / 13.0)
    face = 0.0120 * margin + 0.0036 * (1 - u * u) * (1 - v * v) + (u * tl[bid, 0] + v * tl[bid, 1]) * 0.0021 + lift[bid] * 0.0016
    face = face + rng_r[bid] * margin * (0.0030 * s1 + 0.00155 * s2 + 0.00052 * s3 + 0.0022 * big)
    stone = sstep(-0.8, 0.9, e + 1.1 * spec(M, 1.5, 40, 500, 8))
    sand = spec(M, 0.9, 120, 900, 9)
    mort = 0.0006 * spec(M, 2.0, 12, 200, 10) + 0.00022 * sand + 0.0012
    h = mix(mort.astype(f32), face.astype(f32), stone)

    # minerals
    f1, f2, a1, _, _, _ = worley(M, 620, seed=11)
    _, _, a2, _, _, _ = worley(M, 330, seed=12)
    n1 = rng.random(a1.max() + 1).astype(f32)[a1] + 0.08 * spec(M, 1.2, 40, 400, 13)
    n2 = rng.random(a2.max() + 1).astype(f32)[a2]
    btone = rng.normal(0, 1, nb_)[bid].astype(f32)
    bwarm = rng.normal(0, 1, nb_)[bid].astype(f32)
    feld = np.array([0.350, 0.305, 0.255], f32)
    pink = np.array([0.385, 0.290, 0.225], f32)
    alb = feld * (1 + 0.22 * (n1 - 0.5) + 0.16 * (n2 - 0.5))[..., None]
    alb = mix(alb, pink, sstep(0.62, 0.70, n2) * 0.8)
    alb = mix(alb, np.array([0.225, 0.215, 0.200], f32), sstep(0.64, 0.70, n1) * 0.85)
    alb = mix(alb, np.array([0.050, 0.047, 0.044], f32), sstep(0.90, 0.93, n1) * 0.72)
    alb = blur(alb, 0.6)
    iron = 0.040 * bwarm + 0.045 * spec(M, 2.4, 3, 40, 14)
    iron = np.where(iron > 0, iron, iron * 0.42)                   # rusty yellow to neutral grey, never blue
    alb = alb * (1 + 0.090 * btone)[..., None] * (1 + iron[..., None] * np.array([1.0, 0.05, -1.3], f32))

    # weathering: dirt settles in hollows, tool ridges are pale, run-off below joints, lichen, moss
    open_ = cavity(h.astype(f32), PX, (3, 9, 26), 0.9)
    hol = 1 - norm01(open_, 1, 99)
    rid = np.clip(blur(h.astype(f32), 1.0) - blur(h.astype(f32), 7), 0, None)
    rid = np.clip(rid / np.percentile(rid, 98), 0, 1.4)
    age = unit(spec(M, 2.6, 2, 24, 15))
    st = streaks(M, h * 900, 6500, 0.13, 16, wander=0.10, pull=0.10, src=(1 - stone) * np.exp(1.3 * spec(M, 2.2, 3, 60, 17)) + 0.01)
    st = blur(st, 2.2, 5)
    st = np.clip(st / np.percentile(st, 99.2), 0, 1.3)
    alb = alb * (1 - 0.46 * hol * (1 + 0.25 * age))[..., None]
    alb = alb * (1 + 0.10 * rid * stone)[..., None]
    alb = mix(alb, np.array([0.082, 0.076, 0.064], f32), np.clip(0.30 * st * stone + 0.10 * sstep(0.2, 2.2, age + 0.5 * spec(M, 1.6, 20, 300, 18)), 0, 0.6))
    lich = sstep(1.55, 1.85, 0.8 * spec(M, 1.9, 14, 160, 19) + 0.6 * spec(M, 2.4, 3, 20, 20) + 0.35 * s2 + 0.25 * spec(M, 1.2, 100, 700, 21)) * stone
    alb = mix(alb, np.array([0.375, 0.375, 0.320], f32) * (1 + 0.10 * sand[..., None]), lich * 0.55)

    # mortar: old lime-cement, darkened, with moss in the damp beds
    mc = np.array([0.215, 0.200, 0.172], f32) * (1 + 0.10 * sand + 0.08 * spec(M, 2, 10, 200, 22))[..., None]
    wet = unit(0.8 * spec(M, 2.3, 3, 60, 23) + 0.5 * spec(M, 1.5, 40, 400, 24))
    mc = mix(mc, np.array([0.085, 0.080, 0.066], f32), 0.35 + 0.35 * sstep(-0.8, 1.6, wet))
    alb = mix(mc, alb, stone)
    moss = sstep(0.75, 1.75, wet + 0.6 * hol) * np.exp(-np.clip(e, 0, None) / 7)
    mcol = np.array([0.070, 0.088, 0.030], f32) * (1 + 0.35 * spec(M, 1.0, 100, 900, 25))[..., None]
    alb = mix(alb, mcol, moss * 0.72)
    h = h + moss * (0.0011 + 0.0007 * spec(M, 1.0, 100, 700, 26))

    h = h + stone * (0.00016 * spec(M, 0.8, 200, 900, 27) - 0.00022 * sstep(0.90, 0.93, n1))
    h = blur(h.astype(f32), 0.8)
    sx, sy = slopes(h, PX)
    lim = 1.7                                                     # soft limit: no texel beyond 60 degrees
    q = np.hypot(sx, sy)
    k = lim * np.tanh(q / lim) / np.maximum(q, 1e-6)
    sx, sy = sx * k, sy * k
    rough = 0.80 - 0.05 * sstep(0.64, 0.70, n1) * stone + 0.08 * hol + 0.12 * moss + 0.08 * (1 - stone) - 0.04 * rid
    alb = set_mean(alb, lumi=0.205)
    save('granite', alb, sx, sy, np.clip(rough, 0.55, 0.98), SIZE, 'procedural', 'CC0-1.0', qa=80,
         extra=dict(note='bed joints near multiples of 1/8; running bond'))
