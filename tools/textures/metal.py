"""metal [1.0 m]: weathered galvanised / painted sheet, brushed along U, faint zinc spangle, stains."""
from lib import *

SIZE = 1.0
M = 2 * N
PX = SIZE / M


if __name__ == '__main__':
    film, relief = paint_film(21)
    film, relief = resize(film, M), resize(relief, M)
    # zinc spangle: flat crystals, each with its own tone and dendrite direction
    wx, wy = fbm_warp(M, 7, 10, 31)
    f1, f2, ident, id2, vx, vy = worley(M, 46, seed=2, jitter=1.0)
    ident = warp(ident.astype(f32), wx, wy, cv2.INTER_NEAREST).astype(int)
    f1, f2 = warp(f1, wx, wy), warp(f2, wx, wy)
    rng = np.random.default_rng(4)
    k = ident.max() + 1
    tone = rng.normal(0, 1, k).astype(f32)[ident]
    ang = (rng.random(k) * np.pi).astype(f32)[ident]
    yy, xx = np.mgrid[0:M, 0:M].astype(f32)
    fern = np.sin((xx * np.cos(ang) + yy * np.sin(ang)) * 0.55 + 2.2 * spec(M, 1.6, 30, 260, 5))
    fade = sstep(-1.6, 1.2, spec(M, 2.4, 2, 12, 6))               # spangle dulled by oxide in places
    gb = sstep(5, 0, f2 - f1)
    # brushing: long, fine, slightly wandering lines
    br = unit(spec(M, 0.55, 18, 900, 7, ax=34, ay=1) + 0.6 * spec(M, 1.0, 10, 300, 8, ax=16, ay=1))
    br = warp(br, np.zeros((M, M), f32), spec(M, 3, 1, 5, 9) * 1.6)
    br = br * sstep(-2.4, 0.6, spec(M, 2.0, 3, 40, 10, ax=2.5))
    # handling scratches
    sc = cracks(M, 34, 0.16, 11, width=0.9, turn=0.0012, branch=0.0, levels=0,
                angles=[0.03, 0.08, -0.05, 0.4, 2.9, 1.2, 0.02, 3.1])
    # white rust and water marks
    n1 = unit(spec(M, 2.3, 3, 160, 12) + 0.25 * film)
    white = sstep(1.15, 2.1, n1)
    lvl = unit(spec(M, 2.7, 2, 30, 13))
    tide = np.zeros((M, M), f32)
    for t, a in ((-0.55, 0.9), (0.35, 0.7), (1.15, 1.0)):
        g = lvl + 0.05 * spec(M, 1.5, 30, 400, 14)
        tide = np.maximum(tide, a * np.exp(-np.clip(g - t, 0, None) / 0.045) * (g >= t))
    run = streaks(M, None, 700, 0.35, 15, wander=0.03)
    run = blur(run, 2.2, 8)
    run = np.clip(run / np.percentile(run, 99.6), 0, 1.2)
    spots = np.zeros((M, M), f32)
    for i in range(110):
        cx, cy, r = rng.random() * M, rng.random() * M, rng.lognormal(1.35, 0.55)
        R = int(r * 1.6 + 4)
        sy, sx = np.mgrid[-R:R + 1, -R:R + 1]
        d = np.hypot(sx, sy) / r
        v = (np.exp(-((d - 1) / 0.16) ** 2) + 0.35 * (d < 1)) * rng.uniform(0.2, 0.8)
        iy, ix = (int(cy) + sy) % M, (int(cx) + sx) % M
        spots[iy, ix] = np.maximum(spots[iy, ix], v)

    v = 1 + 0.040 * fade * tone + 0.014 * fade * fern - 0.020 * gb * fade + 0.020 * br + 0.016 * film + 0.022 * spec(M, 2.4, 2, 40, 16)
    alb = np.array([0.500, 0.507, 0.512], f32) * v[..., None]
    alb = mix(alb, np.array([0.63, 0.635, 0.63], f32), 0.20 * white)
    alb = mix(alb, np.array([0.33, 0.325, 0.31], f32), np.clip(0.11 * tide + 0.10 * run + 0.13 * spots, 0, 0.5))
    alb = mix(alb, np.array([0.70, 0.71, 0.72], f32), np.clip(sc * 0.22, 0, 0.3))

    und = spec(M, 3.4, 1.2, 6, 17) * 0.00055                       # oil-canning of thin sheet
    h = und + br * 0.0000045 + relief * 0.0000105 + film * 0.000003 + white * 0.000030 - sc * 0.000012 - gb * fade * 0.000006
    sx, sy = slopes(h, PX)
    rough = 0.44 + 0.045 * tone * fade + 0.030 * br + 0.24 * white + 0.10 * tide + 0.10 * run + 0.14 * spots - 0.08 * np.clip(sc, 0, 1) + 0.03 * spec(M, 2.2, 3, 60, 18)
    alb = set_mean(alb, lumi=0.500)
    save('metal', alb, sx, sy, np.clip(rough, 0.22, 0.92), SIZE,
         'procedural; paint film from Poly Haven concrete_wall_004', 'CC0-1.0', qa=90, extra=dict(note='brushing runs along U'))
