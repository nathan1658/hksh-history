"""timber [1.5 m]: painted softwood boards 125 mm wide running along V, paint checking and
slight peeling to grey wood."""
from lib import *

SIZE = 1.5
M = 2 * N
PX = SIZE / M


if __name__ == '__main__':
    rng = np.random.default_rng(29)
    yy, xx = np.mgrid[0:M, 0:M].astype(f32)
    B = 12
    W = M / B
    wob = spec(M, 3.0, 1, 8, 1, ay=2.0) * 0.8
    b = np.floor((xx + wob) / W).astype(int) % B
    u = ((xx + wob) / W) % 1 - 0.5                               # -0.5..0.5 across the board
    # butt joints: one per board at staggered heights
    jy = (np.array([0.13, 0.71, 0.40, 0.92, 0.27, 0.60, 0.05, 0.80, 0.34, 0.53, 0.97, 0.22]) * M)[b]
    dv = np.abs(np.mod(yy - jy + M / 2, M) - M / 2)
    g = 0.0011 / PX
    eu = (0.5 - np.abs(u)) * W - g
    ev = dv - 0.9
    e = np.minimum(eu, ev).astype(f32)
    e = e + 0.35 * spec(M, 1.6, 20, 500, 2)
    top = sstep(-0.7, 0.8, e)

    # grain: growth rings cut lengthwise, one log per board, few knots
    off = rng.random((B, 3))
    cx = rng.normal(0, 0.9, B)
    y1 = yy / M
    warpx = spec(M, 3.0, 1, 10, 3, ay=3.0)
    ring = np.zeros((M, M), f32)
    knots = []
    z = (u + 0.10 * warpx + 0.03 * spec(M, 2.4, 6, 60, 4, ay=5))
    for i in range(B):
        m = b == i
        c = cx[i] * 0.55
        dep = 0.55 + 0.35 * np.cos(2 * np.pi * (y1 + off[i, 0])) + 0.18 * np.cos(4 * np.pi * (y1 + off[i, 1]))
        r = np.sqrt((z - c) ** 2 + dep ** 2 * 0.42)
        ring[m] = r[m]
    kd = np.full((M, M), 99.0, f32)
    for i in range(9):
        bx, ky, kr = rng.integers(B), rng.random() * M, rng.uniform(5, 13)
        X = np.mod(xx - (bx + 0.5 + rng.uniform(-.25, .25)) * W + M / 2, M) - M / 2
        Y = np.mod(yy - ky + M / 2, M) - M / 2
        d = np.hypot(X, Y * 0.72) / kr
        d = np.where(b == bx, d, 99)
        ring = ring + 0.055 * np.exp(-(d / 2.4) ** 2) * (d < 12)
        kd = np.minimum(kd, d)
    per = rng.uniform(26, 44, B)[b]
    t = (ring * per) % 1
    late = sstep(0.45, 0.93, t) * (1 - sstep(0.93, 1.0, t))      # dark late wood ends sharply
    fib = spec(M, 0.9, 30, 1000, 5, ay=26)
    fib2 = spec(M, 1.3, 14, 300, 6, ay=14)
    ringk = np.where(kd < 1.6, 0.5 + 0.5 * np.sin(kd * 11), 0)

    # paint: brushed along the grain, checks open along late wood, flakes start at ends, edges, knots
    br = spec(M, 0.9, 40, 900, 7, ay=34)
    checks = 0.85 * sstep(1.55, 2.6, 0.85 * spec(M, 1.0, 50, 900, 8, ay=22) + 0.75 * late + 0.55 * spec(M, 2.2, 2, 20, 9))
    edge = np.exp(-np.clip(eu, 0, None) / 9) * 0.9 + np.exp(-np.clip(ev, 0, None) / 34) * 1.5
    zone = unit(spec(M, 2.4, 2, 18, 10, ay=1.8))
    f = 0.62 * unit(spec(M, 1.9, 10, 160, 11, ay=3.2)) + 0.40 * spec(M, 1.3, 60, 900, 12, ay=3.5) + 0.62 * zone + 0.75 * edge + 0.30 * late + 0.9 * np.exp(-kd ** 2 * 0.6)
    th = np.percentile(f, 97.4)
    peel = sstep(th - 0.05, th + 0.05, f)
    lip = np.clip(blur(peel, 1.8) - peel, 0, 1)
    under = sstep(th - 0.42, th - 0.30, f)                        # older, yellowed coat around the bare spots

    wood = np.array([0.275, 0.248, 0.214], f32) * (1 + 0.11 * fib - 0.26 * late + 0.06 * fib2)[..., None]
    wood = mix(wood, np.array([0.150, 0.120, 0.092], f32), 0.55 * np.exp(-(kd * 0.95) ** 4) + 0.15 * ringk)
    bt = rng.normal(0, 1, B)[b].astype(f32)
    cloud = spec(M, 2.4, 2, 40, 13, ay=1.6)
    paint = np.array([0.560, 0.552, 0.524], f32) * (1 + 0.013 * bt + 0.022 * cloud + 0.016 * br - 0.020 * late + 0.008 * fib)[..., None]
    old = np.array([0.505, 0.462, 0.375], f32) * (1 + 0.02 * br + 0.02 * fib)[..., None]
    dirt = np.clip(0.055 + 0.06 * unit(spec(M, 2.4, 2, 30, 14, ay=1.8)) + 0.09 * np.clip(-br, 0, 3) * sstep(-1, 1.5, zone), 0, 0.4)
    alb = mix(paint, old, under * 0.55)
    alb = mix(alb, np.array([0.205, 0.185, 0.150], f32), dirt * 0.60)
    alb = mix(alb, np.array([0.105, 0.092, 0.074], f32), np.clip(checks * 0.55, 0, 0.6))
    alb = mix(alb, wood, peel * 0.93)
    alb = alb * (1 - 0.30 * lip * (1 - peel))[..., None]
    run = streaks(M, None, 1500, 0.16, 15, wander=0.03, src=np.exp(-(ev / 3) ** 2) + 0.4 * peel + 0.01)
    run = blur(run, 1.8, 5)
    run = np.clip(run / np.percentile(run, 99.4), 0, 1.2)
    alb = mix(alb, np.array([0.165, 0.140, 0.108], f32), 0.17 * run)

    # nail heads, two at every board end, filled and faintly rusty
    nail = np.zeros((M, M), f32)
    rust = np.zeros((M, M), f32)
    for i in range(B):
        yj = [0.13, 0.71, 0.40, 0.92, 0.27, 0.60, 0.05, 0.80, 0.34, 0.53, 0.97, 0.22][i] * M
        for sy in (-1, 1):
            for sx in (-0.27, 0.27):
                x, y = (i + 0.5 + sx) * W + rng.normal(0, 2), yj + sy * (24 + rng.normal(0, 3))
                X, Y = np.mod(xx - x + M / 2, M) - M / 2, np.mod(yy - y + M / 2, M) - M / 2
                near = (np.abs(X) < 30) & (np.abs(Y) < 160)
                d = np.hypot(X, Y)
                nail = np.maximum(nail, near * sstep(5.0, 3.6, d))
                q = rng.uniform(0, 1) ** 2
                rust = np.maximum(rust, near * q * (np.exp(-(d / 7) ** 2) + (Y > 0) * np.exp(-(X / 2.8) ** 2 - np.clip(Y, 0, None) / 45)))
    alb = mix(alb, np.array([0.255, 0.140, 0.070], f32), np.clip(0.42 * rust, 0, 0.6))
    alb = alb * (1 - 0.12 * nail)[..., None]
    alb = mix(np.array([0.050, 0.044, 0.036], f32) * (1 + 0.2 * fib[..., None]), alb, top)

    dz, tx = rng.normal(0, 0.0005, B), rng.normal(0, 0.007, B)
    cup = 0.00065 * (1 - (2 * u) ** 2) * rng.uniform(-0.4, 1.2, B)[b]
    arr = 0.0014 * (1 - np.exp(-np.clip(e, 0, None) / 3.2))
    h = arr + dz[b] + tx[b] * u * SIZE / B + cup
    h = h + (1 - peel) * (0.000026 * br + 0.000020 * fib - 0.00004 * late) + peel * (-0.00036 + 0.000075 * fib + 0.00011 * late)
    h = h + lip * (1 - peel) * 0.00030 - checks * 0.00016 * (1 - peel) - nail * 0.0004
    h = blur(mix(np.full((M, M), -0.0026, f32), h.astype(f32), top), 0.65)
    sx, sy = slopes(h, PX)
    lim = 1.5
    q = np.hypot(sx, sy)
    k = lim * np.tanh(q / lim) / np.maximum(q, 1e-6)
    rough = 0.50 + 0.05 * br * 0.4 + 0.35 * peel + 0.18 * dirt / 0.2 * 0.3 + 0.12 * under + 0.10 * run + 0.10 * checks
    rough = mix(np.full((M, M), 0.93, f32), rough.astype(f32), top)
    alb = set_mean(alb, lumi=0.460)
    save('timber', alb, sx * k, sy * k, np.clip(rough, 0.35, 0.96), SIZE, 'procedural', 'CC0-1.0', qa=86,
         extra=dict(note='boards run along V, 125 mm wide, joints on multiples of 1/12'))
