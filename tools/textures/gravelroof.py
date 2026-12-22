"""gravelroof [3.0 m]: built-up flat roof - mineral chippings rolled into bitumen, felt laps
showing where they have worn away, mastic repairs, ponding marks."""
from lib import *

SIZE = 3.0
M = 2 * N
PX = SIZE / M


if __name__ == '__main__':
    rng = np.random.default_rng(31)
    yy, xx = np.mgrid[0:M, 0:M].astype(f32)
    w1 = spec(M, 2.0, 5, 200, 1)
    # felt: 1 m rolls, laps parallel to U, end laps staggered
    P = M / 3
    row = np.floor((yy + 2.2 * w1) / P).astype(int) % 3
    lap = np.mod(yy + 2.2 * w1, P)
    ex = np.array([0.22, 0.71, 0.45])[row] * M
    lx = np.mod(xx + 2.2 * w1 - ex, M)
    seam = np.exp(-(np.minimum(lap, P - lap) / 3.0) ** 2) + np.exp(-(np.minimum(lx, M - lx) / 3.0) ** 2)
    feltz = 2.0 * np.exp(-lap / 60.0) + 1.6 * np.exp(-lx / 60.0)                           # px
    # wear map decides chippings cover
    wear = unit(0.8 * spec(M, 2.3, 2, 40, 2) + 0.35 * spec(M, 1.8, 20, 240, 3) - 0.45 * np.clip(seam, 0, 1))
    cover = sstep(-2.1, -0.7, wear)
    # mastic patches brushed over laps and a crack
    mast = np.zeros((M, M), f32)
    n2 = spec(M, 1.9, 8, 260, 4)
    for cx, cy, a, b, an in ((0.23, 0.335, 0.125, 0.030, 0.02), (0.72, 0.62, 0.040, 0.100, 0.10)):
        X = np.mod(xx - cx * M + M / 2, M) - M / 2
        Y = np.mod(yy - cy * M + M / 2, M) - M / 2
        c, s = np.cos(an), np.sin(an)
        U, V = (X * c + Y * s) / (a * M), (-X * s + Y * c) / (b * M)
        d = (np.abs(U) ** 3.0 + np.abs(V) ** 3.0) ** (1 / 3.0) + 0.17 * n2
        mast = np.maximum(mast, sstep(1.04, 0.97, d))
    base = 1.2 * spec(M, 2.6, 2, 30, 5) + feltz + 2.4 * mast
    dens = (0.02 + cover) * (1 - 0.58 * mast)
    H, ident, LX, LY = stones(M, 215000, 2.1, 6.4, 6, power=2.4, density=dens, H=base, sink=0.30, flat=0.62)
    # loose fines between the chippings
    k = ident.max() + 1
    stone = ident >= 0
    tone = rng.lognormal(0, 0.30, k).astype(f32)
    kind = rng.choice(5, k, p=[0.36, 0.24, 0.16, 0.16, 0.08])
    cols = np.array([[0.215, 0.208, 0.196], [0.270, 0.250, 0.220], [0.150, 0.147, 0.142], [0.330, 0.318, 0.292], [0.215, 0.165, 0.128]], f32)
    c = cols[kind] * tone[:, None]
    grit = spec(M, 0.7, 200, 1000, 7)
    bit = np.array([0.052, 0.051, 0.050], f32) * (1 + 0.20 * grit + 0.12 * w1)[..., None]
    fines = sstep(-0.6, 1.4, spec(M, 1.7, 10, 300, 8) + 0.5 * w1)
    bit = mix(bit, np.array([0.150, 0.140, 0.122], f32) * (1 + 0.22 * grit[..., None]), 0.62 * fines * (1 - mast))
    alb = np.where(stone[..., None], c[np.maximum(ident, 0)] * (1 + 0.07 * grit)[..., None], bit).astype(f32)
    # bitumen creeping up the chippings, dust film, faint occlusion between them
    rel = H - blur(H, 7)
    low = sstep(0.6, -1.6, rel)
    alb = mix(alb, np.array([0.070, 0.067, 0.062], f32), 0.52 * low * stone)
    dusty = np.array([0.150, 0.144, 0.131], f32) * (1 + 0.10 * grit + 0.14 * n2)[..., None]
    alb = mix(alb, dusty, 0.66 * mast * sstep(2.6, 0.8, rel))

    lvl = unit(spec(M, 2.8, 1.5, 24, 9))
    pond = np.zeros((M, M), f32)
    silt = sstep(0.75, 1.5, lvl)
    for t, a in ((0.78, 1.0), (1.02, 0.6), (1.35, 0.8)):
        g = lvl + 0.05 * spec(M, 1.5, 30, 400, 10) - t
        pond = np.maximum(pond, a * np.exp(-np.clip(g, 0, None) / 0.035) * (g > 0))
    alb = mix(alb, np.array([0.225, 0.205, 0.170], f32) * (1 + 0.06 * grit[..., None]), 0.20 * silt * (0.4 + 0.6 * low))
    alb = alb * (1 - 0.22 * pond)[..., None]
    grn = sstep(1.0, 2.3, unit(spec(M, 2.2, 3, 90, 11)) + 0.45 * silt)
    alb = mix(alb, np.array([0.080, 0.094, 0.044], f32), grn * 0.42 * (0.45 + 0.55 * low))
    alb = alb * (1 + 0.045 * unit(spec(M, 2.4, 1.5, 20, 12)) - 0.10 * np.clip(seam, 0, 1) * (1 - 0.6 * stone))[..., None]

    h = blur(H, 0.75)
    sx, sy = slopes(h * 0.62, 1.0)
    lim = 1.25
    q = np.hypot(sx, sy)
    kk = lim * np.tanh(q / lim) / np.maximum(q, 1e-6)
    rough = np.where(stone, 0.82, 0.74) + 0.04 * grit * 0.5 - 0.14 * mast * (rel < 1.4) + 0.06 * fines * (~stone) + 0.05 * silt
    alb = level(level(alb, 12, 0.55), 60, 0.60)                    # roofs are seen from the air, many repeats at once
    alb = set_mean(alb, lumi=0.170)
    save('gravelroof', alb, sx * kk, sy * kk, np.clip(rough, 0.42, 0.97), SIZE, 'procedural', 'CC0-1.0', qa=74)
