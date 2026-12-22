"""mosaic [1.2 m]: 45 x 45 mm glazed tiles on a 50 mm grid (24 x 24 per repeat), laid in
paper-faced sheets of 6 x 6, cement grout, repairs, crazing, grime."""
from lib import *

SIZE = 1.2
M = 2 * N
PX = SIZE / M
K = 24


if __name__ == '__main__':
    rng = np.random.default_rng(3)
    P = M / K
    yy, xx = np.mgrid[0:M, 0:M].astype(f32)
    # sheets are set by hand: small offsets, so sheet joints read as slightly wider or tighter lines
    so = rng.normal(0, 0.62, (4, 4, 2)) - 0.0
    srot = rng.normal(0, 0.0011, (4, 4))
    jit = rng.normal(0, 0.42, (K, K, 2))
    trot = rng.normal(0, 0.0065, (K, K))
    d = np.full((M, M), -99, f32)
    ident = np.zeros((M, M), int)
    lu, lv = np.zeros((M, M), f32), np.zeros((M, M), f32)
    half = 0.0225 / PX
    rad = 0.0024 / PX
    edge = spec(M, 1.7, 24, 400, 1) * 0.42
    H = int(P / 2 + 6)
    sy, sx = np.mgrid[-H:H, -H:H]
    for j in range(K):
        for i in range(K):
            a, b = j // 6, i // 6
            cx = (i + .5) * P + so[a, b, 0] + jit[j, i, 0] - ((j % 6) - 2.5) * P * srot[a, b]
            cy = (j + .5) * P + so[a, b, 1] + jit[j, i, 1] + ((i % 6) - 2.5) * P * srot[a, b]
            X, Y = np.floor(cx) + sx + .5 - cx, np.floor(cy) + sy + .5 - cy
            c, s = np.cos(trot[j, i]), np.sin(trot[j, i])
            u, v = X * c + Y * s, -X * s + Y * c
            iy, ix = (int(np.floor(cy)) + sy) % M, (int(np.floor(cx)) + sx) % M
            hs = half * (1 + rng.normal(0, 0.004))
            qx, qy = np.abs(u) - hs + rad, np.abs(v) - hs + rad
            e = rad - np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) - np.minimum(np.maximum(qx, qy), 0) + edge[iy, ix]
            m = e > d[iy, ix]
            d[iy, ix] = np.where(m, e, d[iy, ix])
            ident[iy, ix] = np.where(m, j * K + i, ident[iy, ix])
            lu[iy, ix] = np.where(m, u / half, lu[iy, ix])
            lv[iy, ix] = np.where(m, v / half, lv[iy, ix])
    n = K * K
    # tile populations: kiln batches differ by sheet, single odd tiles, two later repairs
    sheet = rng.normal(0, 1, 16)[(np.arange(n) // K // 6) * 4 + (np.arange(n) % K) // 6]
    val = 0.020 * sheet + rng.normal(0, 0.034, n) + 0.055 * rng.standard_t(4, n).clip(-3, 3) * (rng.random(n) < 0.10)
    hue = rng.normal(0, 0.012, n) + 0.006 * sheet
    grn = rng.normal(0, 0.006, n)
    rep = np.zeros(n, bool)
    for (r, c) in [(4, 15), (4, 16), (5, 15), (5, 16), (5, 17), (6, 16), (17, 4), (18, 4), (18, 5), (13, 20), (21, 11)]:
        rep[r * K + c] = True
    val = np.clip(val, -0.10, 0.070)
    val[rep] = rng.normal(0.060, 0.016, rep.sum())
    hue[rep] = rng.normal(-0.013, 0.004, rep.sum())
    base = np.array([0.540, 0.532, 0.505], f32)
    col = base * (1 + val[:, None] + hue[:, None] * np.array([1, 0.1, -1.4]) + grn[:, None] * np.array([-1, 0.7, -0.4]))

    tile = sstep(-0.7, 0.7, d - 0.3)
    ins = np.clip(d, 0, None)
    # chips and lost glaze at a few arrises
    cn = spec(M, 1.5, 40, 500, 4) + 0.9 * spec(M, 2, 8, 40, 5)
    chip = sstep(3.45, 3.75, cn + 1.5 * np.exp(-ins / 4.5)) * tile * (~rep[ident])
    # glaze: orange-peel mottling, darker where it pools towards the edge, crazing on old tiles
    mott = spec(M, 1.6, 40, 500, 6)
    pool = np.exp(-ins / 5.5)
    wx, wy = fbm_warp(M, 5, 24, 40, beta=2.0)
    f1, f2, _, _, _, _ = worley(M, 150, seed=9, jitter=1.0)
    w = warp(f2 - f1, wx, wy)
    crz = np.exp(-(w / 0.62) ** 2) * (rng.random(n) < 0.42)[ident] * (~rep[ident]) * sstep(-1.0, 1.4, spec(M, 2, 6, 60, 10))

    dirt = unit(spec(M, 2.5, 2, 30, 11))
    st = streaks(M, None, 3800, 0.22, 12, wander=0.05, src=(1 - tile) * np.exp(1.5 * spec(M, 2.2, 2, 40, 13)) + 0.02)
    st = blur(st, 2.4, 5)
    st = np.clip(st / np.percentile(st, 99.4), 0, 1.3)
    sand = spec(M, 0.8, 120, 900, 14)

    alb = col[ident].astype(f32)
    grad = (lu * rng.normal(0, 0.012, n)[ident] + lv * rng.normal(0, 0.012, n)[ident])
    alb = alb * (1 + 0.017 * mott + grad - 0.055 * pool)[..., None]
    alb = alb * (1 - 0.20 * crz)[..., None]
    alb = mix(alb, np.array([0.37, 0.285, 0.215], f32) * (1 + 0.1 * sand[..., None]), chip * 0.8)
    film = np.clip(0.05 + 0.065 * dirt + 0.16 * st + 0.22 * np.exp(-ins / 3.2) * sstep(-1.3, 1.5, dirt), 0, 0.5) * tile
    alb = mix(alb, np.array([0.21, 0.195, 0.165], f32), film * 0.62)

    gt = np.array([0.355, 0.342, 0.318], f32) * (1 + 0.05 * sand + 0.03 * mott)[..., None]
    gt = mix(gt, np.array([0.115, 0.108, 0.092], f32), np.clip(0.36 + 0.26 * unit(spec(M, 2.0, 4, 120, 15)) + 0.20 * st, 0, 0.92))
    near = blur(rep[ident].astype(f32), 7)
    gt = mix(gt, np.array([0.47, 0.462, 0.445], f32) * (1 + 0.04 * sand[..., None]), sstep(0.25, 0.5, near) * 0.85)
    alb = mix(gt, alb, tile)

    tx, ty = rng.normal(0, 0.0165, n), rng.normal(0, 0.0165, n)                      # about 1 degree
    tx, ty = tx + 0.010 * rng.normal(0, 1, 16)[(np.arange(n) // K // 6) * 4 + (np.arange(n) % K) // 6], ty
    dz = rng.normal(0, 0.00016, n)
    pil = 0.00075 * (1 - np.exp(-ins / 3.4)) + 0.00010 * (1 - lu ** 2) * (1 - lv ** 2)
    ht = pil + (lu * tx[ident] + lv * ty[ident]) * 0.0225 + dz[ident] + mott * 0.0000042 - crz * 0.000012 - chip * 0.0005
    hg = -0.00058 + sand * 0.000030 + 0.00012 * spec(M, 2, 10, 120, 16)
    h = blur(mix(hg.astype(f32), ht.astype(f32), tile), 0.55)
    sx_, sy_ = slopes(h, PX)
    rough = 0.150 + 0.018 * mott + rng.normal(0, 0.018, n)[ident] + 0.62 * film + 0.12 * crz + 0.55 * chip
    rough = mix(np.full((M, M), 0.90, f32), rough.astype(f32), tile)
    alb = set_mean(alb, lumi=0.470)
    save('mosaic', alb, sx_, sy_, np.clip(rough, 0.09, 0.96), SIZE, 'procedural', 'CC0-1.0', qa=86,
         extra=dict(note='50 mm module; grout lines on multiples of 1/24'))
