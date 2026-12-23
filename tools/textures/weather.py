"""weather [12 m]: what thirty rainy seasons leave on a wall, for all wall materials together.

Not a material of its own: the wall shader reads it on top of lime, render, concrete or stone.
weather.webp    R tone of the wall (0.5 = as painted): clouds, touched-up patches; G broad, soft run-off; B hairline cracks and mould
weather_n.webp  slopes of the same wall: hand-floated waves, edges of patches, cracks; B thin rain tracks
"""
from lib import *

SIZE = 12.0
M = 2 * N
PX = SIZE / M


def patches(seed, count, lo, hi):
    """Repairs and fresh coats: rectangles with hand-drawn edges, each a little lighter or darker than the wall."""
    rng = np.random.default_rng(seed)
    dx, dy = fbm_warp(M, 3.2, 6, seed + 1, beta=2.0, octs=6)
    yy, xx = np.mgrid[0:M, 0:M].astype(f32)
    xx, yy = xx + dx, yy + dy
    tone, edge, over = np.zeros((M, M), f32), np.zeros((M, M), f32), np.zeros((M, M), f32)
    for _ in range(count):
        cx, cy = rng.random(2) * M
        w, h = rng.uniform(lo, hi, 2) / PX / 2
        ux = np.abs((xx - cx + M / 2) % M - M / 2) - w
        uy = np.abs((yy - cy + M / 2) % M - M / 2) - h
        d = np.maximum(ux, uy)
        a = 1 - sstep(-1.6, 1.6, d)
        t = rng.normal(0, 1)
        k = rng.uniform(0.55, 1)
        tone = tone * (1 - a * k) + a * k * t
        over = np.maximum(over * (1 - a), a)
        edge = np.maximum(edge * (1 - a), np.exp(-(d / 2.2) ** 2) * k)
    return tone, edge, over


if __name__ == '__main__':
    und = spec(M, 3.0, 5, 60, 1)                                                        # waves of the float, 0.2-2 m
    cloud = unit(0.7 * spec(M, 2.4, 3, 30, 2) + 0.6 * spec(M, 1.9, 14, 200, 3))
    small, e1, _ = patches(5, 46, 0.3, 1.6)
    large, e2, _ = patches(9, 16, 1.4, 3.6)

    # rain tracks: thin ones gather in groups, broad ones are what a whole ledge sheds
    rel = und * 0.6 + spec(M, 1.8, 40, 400, 11) * 0.25
    start = np.exp(0.75 * spec(M, 1.7, 6, 60, 12, ax=1.0, ay=2.0))
    thin = streaks(M, rel, 3600, 0.12, 13, wander=0.030, pull=0.10, src=start)
    thin = blur(thin, 1.1, 5)
    wide = streaks(M, rel, 1500, 0.17, 14, wander=0.020, pull=0.03, src=start ** 1.4)
    wide = blur(wide, 5.0, 22)
    run = np.clip(thin / np.percentile(thin, 98.6), 0, 1) ** 0.75
    soft = np.clip(wide / np.percentile(wide, 98.8), 0, 1) ** 0.85

    # cracks start at the damp spots and stop on one another; mould sits in the wettest clouds
    ck = cracks(M, 44, 0.12, 21, width=1.7, turn=0.030, branch=0.0035, levels=3, density=np.exp(1.2 * spec(M, 2.3, 2, 20, 22)))
    ck = np.clip(ck, 0, 1) * sstep(-1.4, 0.4, spec(M, 2, 5, 40, 23))
    rng = np.random.default_rng(31)
    wet = unit(spec(M, 2.2, 4, 40, 32)) + 0.35 * unit(soft)
    dots = (rng.random((M, M)) < 0.0035 * np.exp(1.35 * wet - 2.4)).astype(f32) * rng.random((M, M)).astype(f32)
    dots = np.clip(blur(dots, 1.4) * 9.0, 0, 1)
    fine = np.clip(0.95 * ck + 0.75 * dots, 0, 1)

    tone = unit(0.55 * cloud + 0.75 * small + 0.62 * large)
    tone = np.clip(0.5 + 0.16 * tone, 0.02, 0.98)
    h = und * 0.0011 + 0.00055 * blur(small, 1.2) + 0.0006 * blur(e1 + e2, 1.0) - 0.0011 * blur(ck, 0.8)
    sx, sy = slopes(h, PX)
    save('weather', np.stack([tone, soft, fine], -1), sx * 7, sy * 7, run, SIZE, 'procedural', 'CC0-1.0', qa=93, qn=92,
         extra=dict(note='masks for all walls: R tone, G broad run-off, B cracks and mould; normal map B thin rain tracks'))
