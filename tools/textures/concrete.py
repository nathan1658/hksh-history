"""concrete [2.4 m]: fair-faced concrete, 1.2 m form panels, tie holes on a 0.6 m grid."""
from lib import *

SIZE = 2.4
M = 2 * N
PX = SIZE / M


def discs(cx, cy, r, fn, out, combine=np.maximum):
    for x, y, q in zip(cx, cy, r):
        R = int(q * 1.8 + 3)
        sy, sx = np.mgrid[-R:R + 1, -R:R + 1].astype(f32)
        d = np.hypot(sx + np.floor(x) - x, sy + np.floor(y) - y) / q
        iy, ix = (int(np.floor(y)) + sy.astype(int)) % M, (int(np.floor(x)) + sx.astype(int)) % M
        out[iy, ix] = combine(out[iy, ix], fn(d, q))
    return out


if __name__ == '__main__':
    rng = np.random.default_rng(12)
    yy, xx = np.mgrid[0:M, 0:M].astype(f32)
    # real cloudiness: luminance of Poly Haven plastered_wall_03 (tiles as it is)
    pw = lum(load_lin(f'{MATERIALS}/plastered_wall_03.webp'))
    fine = unit(pw / blur(pw, 26))
    mid = unit(blur(pw, 5) / blur(pw, 110))
    fine, mid = resize(fine, M), resize(mid, M)
    film, relief = paint_film(41, pits=True)
    film, relief = resize(film, M), resize(relief, M)
    sand, speck = sand_grain(43)

    P = M // 2                                                  # 1.2 m panel
    wob = spec(M, 2.4, 2, 40, 1) * 0.9
    px, py = np.floor((xx + wob) / P).astype(int) % 2, np.floor((yy + wob) / P).astype(int) % 2
    pid = py * 2 + px
    dx = np.abs((xx + wob + P / 2) % P - P / 2)
    dy = np.abs((yy + wob * 0.8 + P / 2) % P - P / 2)
    dj = np.minimum(dx, dy)
    # every panel: own tone, own patch of cloud (roll by panel), slight set-back and tilt
    ptone = np.array([0.6, -0.9, -0.35, 0.8], f32)[pid]
    roll = [(0, 0), (700, 300), (260, 900), (1300, 540)]
    mids = np.stack([roll2(mid, *r) for r in roll])
    fins = np.stack([roll2(fine, *r) for r in roll])
    cloud = np.take_along_axis(mids, pid[None], 0)[0]
    fine2 = np.take_along_axis(fins, pid[None], 0)[0]
    u, v = (xx % P) / P - 0.5, (yy % P) / P - 0.5
    tilt = np.array([[.5, -.3], [-.6, .4], [.2, .7], [-.4, -.5]], f32)[pid]
    setb = np.array([0.0, 0.7, -0.5, 0.3], f32)[pid]

    # joint: ground-off fin, grout loss, darker lips
    ln = spec(M, 1.8, 6, 200, 2)
    fin = np.exp(-(dj / 1.7) ** 2) * sstep(-0.6, 1.4, ln)
    gap = np.exp(-(dj / 1.6) ** 2) * (0.30 + 0.70 * sstep(1.0, -1.0, ln))
    lipd = np.exp(-dj / 9.0) * sstep(-1.0, 1.4, spec(M, 2.0, 5, 80, 3)) + 0.5 * np.exp(-dj / 34.0)

    # tie holes at the quarter points of each panel
    c = (np.arange(4) + 0.5) * M / 4
    tx, ty = [a.ravel() + rng.normal(0, 1.6, 16) for a in np.meshgrid(c, c)]
    R0 = 0.0135 / PX
    d = np.full((M, M), 9.0, f32)
    discs(tx, ty, np.full(16, R0), lambda q, r: q, d, np.minimum)
    d = d + 0.035 * spec(M, 1.6, 40, 300, 4) * (d < 3)
    hole = sstep(1.04, 0.90, d)
    rim = np.exp(-((d - 1.10) / 0.10) ** 2)
    halo = np.exp(-np.clip(d - 1, 0, None) * 2.2) * (d > 1)
    plug = hole * (0.85 + 0.15 * sstep(-1, 1, speck))

    # bug holes, power-law sizes, more of them near the joints and in loose clusters
    dens = np.exp(1.2 * spec(M, 2.2, 3, 40, 5) + 1.6 * np.exp(-dj / 40)) * (d > 1.5)
    p = dens.ravel().astype(np.float64)
    k = rng.choice(p.size, 3000, p=p / p.sum())
    rr = np.clip(0.55 * (rng.random(3000) + 1e-4) ** (-1 / 2.1), 0.7, 6.5)
    bug = np.zeros((M, M), f32)
    bh = np.zeros((M, M), f32)
    discs(k % M + rng.random(3000), k // M + rng.random(3000), rr, lambda q, r: sstep(1.25, 0.75, q) * min(1, r / 1.5), bug)
    discs(k % M, k // M, rr, lambda q, r: np.sqrt(np.clip(1.1 - q * q, 0, 1)) * r * PX * 0.75, bh)

    # wandering lift line and water tide marks
    base = spec(M, 2.8, 2, 40, 6)
    f = np.sin((yy / M * 2 * np.pi + 0.9)) + 0.16 * spec(M, 2.6, 1.0, 24, 7, ax=2.2) + 0.012 * sand
    lift = np.exp(-np.clip(f, 0, None) / 0.035) * (f > 0) * sstep(-0.9, 0.9, spec(M, 2.2, 2, 20, 8)) * (np.cos(yy / M * 2 * np.pi + 0.9) > 0)
    g = unit(base + 0.10 * fine2)
    tide = np.zeros((M, M), f32)
    for t, a in ((-0.9, 0.8), (0.55, 1.0), (1.5, 0.8)):
        q = g - t
        tide = np.maximum(tide, a * np.exp(-np.clip(q, 0, None) / 0.03) * (q > 0) * sstep(-0.6, 0.8, spec(M, 2, 3, 24, int(50 + 10 * t))))

    riv = np.exp(1.9 * unit(spec(M, 0.6, 60, 420, 21, ay=4)) - 1.6)         # rivulets, not a full-width band
    src = 1.7 * hole * riv * np.exp(1.5 * spec(M, 1.2, 3, 9, 19) - 0.8) + 0.35 * np.exp(-(dy / 3) ** 2) + 0.05 * bug
    st = streaks(M, None, 5200, 0.15, 9, wander=0.11, src=src)
    st = blur(st, 1.9, 5) * (1 + 0.25 * spec(M, 1.2, 20, 200, 20, ay=3))
    st = np.clip(st / np.percentile(st, 99.4), 0, 1.3)
    ck = cracks(M, 5, 0.22, 10, width=0.9, turn=0.010, branch=0.002, levels=1)

    v = 1 + 0.032 * ptone + 0.060 * cloud + 0.030 * fine2 + 0.018 * film + 0.022 * speck
    v = v * (1 - 0.10 * lipd) * (1 - 0.13 * lift) * (1 - 0.075 * tide) * (1 - 0.10 * halo * sstep(-1, 1, ln))
    alb = np.array([0.385, 0.378, 0.360], f32) * v[..., None]
    alb = mix(alb, np.array([0.47, 0.465, 0.45], f32), 0.35 * fin + 0.10 * rim)
    alb = alb * (1 - 0.45 * gap)[..., None]
    alb = mix(alb, np.array([0.265, 0.255, 0.235], f32) * (1 + 0.05 * speck[..., None]), plug * 0.75)
    alb = alb * (1 - 0.40 * bug)[..., None]
    alb = mix(alb, np.array([0.185, 0.175, 0.150], f32), 0.14 * st)
    alb = mix(alb, np.array([0.12, 0.115, 0.105], f32), np.clip(ck * 0.55, 0, 0.6))

    h = (setb * 0.0007 + (u * tilt[..., 0] + v * 0 + (yy % P / P - 0.5) * tilt[..., 1]) * 0.0009)
    h = blur(h, 1.2) + spec(M, 3.0, 2, 12, 11) * 0.00050 + relief * 0.000040 + sand * 0.000032
    h = h + fin * 0.00065 - gap * 0.0011 - hole * 0.0052 + rim * 0.00022 - bh * 0.85 - ck * 0.0004
    sx, sy = slopes(h, PX)
    rough = 0.70 + 0.045 * cloud + 0.02 * fine2 + 0.10 * lipd + 0.12 * bug + 0.12 * hole + 0.06 * st + 0.03 * film
    alb = set_mean(alb, lumi=0.375)
    save('concrete', alb, sx, sy, np.clip(rough, 0.45, 0.97), SIZE,
         'procedural; cloudiness from Poly Haven plastered_wall_03, film and pits from concrete_wall_004, grain from concrete_pavement',
         'CC0-1.0', qa=90, extra=dict(note='1.2 m panels start at u = 0, 0.5 and v = 0, 0.5; tie holes at odd eighths'))
