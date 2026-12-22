"""rooftile [2.4 m]: Canton pan-and-roll clay tiles. Rolls every 240 mm run along V (eaves
towards -V), pan courses exposed 80 mm, roll tiles 240 mm long bedded in lime mortar."""
from lib import *

SIZE = 2.4
M = 2 * N
PX = SIZE / M


if __name__ == '__main__':
    rng = np.random.default_rng(44)
    yy, xx = np.mgrid[0:M, 0:M].astype(f32)
    K = 10
    W = M / K
    sand, speck = sand_grain(9)
    n1 = spec(M, 2.0, 8, 200, 1)
    n2 = spec(M, 1.5, 30, 500, 2)
    # rolls are never dead straight
    wav = spec(M, 3.0, 1, 6, 3, ay=2.5) * 2.2
    X = xx + wav
    r = np.floor(X / W).astype(int) % K
    # ---- roll tiles
    LR = M / 10
    shift = rng.uniform(0, 1, K)
    v = yy / LR + shift[r]
    ri = np.floor(v).astype(int) % 10
    rv = v % 1                                                     # 0 top .. 1 lower end
    rid = r * 10 + ri
    dx = rng.normal(0, 1.5, 100)[rid] + (rv - .5) * rng.normal(0, 2.6, 100)[rid]
    x = ((X / W) % 1 - 0.5) * W - dx                              # px from the roll axis
    rad = (0.0560 / PX) * (1 + rng.normal(0, 0.020, 100)[rid] + 0.030 * (rv - 0.5))
    t = x / rad
    inside = np.abs(t) < 1
    roll = 0.050 / PX * np.sqrt(np.clip(1 - np.abs(t) ** 2.15, 0, 1)) + rng.normal(0, 1.0, 100)[rid] + (rv - .5) * rng.normal(1.4, 1.2, 100)[rid]
    jd = np.minimum(rv, 1 - rv) * LR
    jn = np.exp(-(jd / 3.4) ** 2)                                  # mortar joint between roll tiles
    mortar_r = sstep(4.6, 2.0, jd + 1.3 * n2 + 0.8 * n1)
    roll = roll - 2.6 * jn * (0.6 + 0.4 * sstep(-1, 1, n1)) + 0.45 * n1 + 0.12 * sand
    # ---- pans, three courses per roll tile
    xp = np.mod(X / W + 0.5, 1) - 0.5                              # 0 = centre of the pan
    pc = np.floor(X / W + 0.5).astype(int) % K
    LP = M / 30
    ps = rng.uniform(0, 1, K)
    bow = 5.5 * (xp * 2) ** 2                                      # concave pans show a curved lower edge
    k0 = (yy + bow + rng.normal(0, 0.8, K)[pc]) / LP + ps[pc]
    pi_ = np.floor(k0).astype(int) % 30
    pidx = pc * 30 + pi_
    skew = rng.normal(0, 2.0, 300)
    k1 = k0 + (skew[pidx] * xp * 2 + rng.normal(0, 1.6, 300)[pidx]) / LP
    # displaced edges: recompute the index once so that tiles overlap instead of tearing
    pi_ = np.floor(k1).astype(int) % 30
    pidx = pc * 30 + pi_
    pv = k1 % 1                                                   # 0 just below the upper tile .. 1 at its own lower lip
    pan = 0.0125 / PX * (xp * 2 / 0.56) ** 2 * 0.60 + 7.4 * pv + rng.normal(0, 0.8, 300)[pidx] + xp * rng.normal(0, 7, 300)[pidx]
    lipd = (1 - pv) * LP
    pan = pan - 2.2 * np.exp(-(lipd / 2.2) ** 2) + 0.40 * n1 + 0.12 * sand
    # mortar fillet where rolls sit on the pans
    fil = sstep(1.13, 0.98, np.abs(t) + 0.045 * n2 + 0.05 * n1)
    pan = np.maximum(pan, np.where(np.abs(t) < 1.30, 13 * sstep(1.30, 1.0, np.abs(t) + 0.03 * n2) + 0.5 * sand, 0))
    top = inside & (roll > pan)
    h = np.where(top, roll, pan).astype(f32)

    # ---- colour: fired red-brown and grey tiles, soot-black algae, lichen, lime
    red = np.array([0.215, 0.118, 0.082], f32)
    grey = np.array([0.180, 0.158, 0.138], f32)
    buff = np.array([0.255, 0.165, 0.112], f32)
    def fired(n):
        m = np.clip(rng.beta(1.3, 1.5, n), 0, 1)[:, None]
        b = (rng.random(n) < 0.16)[:, None] * rng.uniform(.3, 1, (n, 1))
        return ((red * (1 - m) + grey * m) * (1 - b) + buff * b) * rng.lognormal(0, 0.16, n)[:, None]
    cr, cp = fired(100).astype(f32), fired(300).astype(f32)
    tile = np.where(top[..., None], cr[rid], cp[pidx])
    tile = tile * (1 + 0.10 * speck + 0.07 * n1 + 0.05 * n2)[..., None]
    alb = tile.astype(f32)
    # sun-bleached crown, dust on lower lips
    crown = np.exp(-(t / 0.42) ** 2) * top
    alb = mix(alb, np.array([0.285, 0.235, 0.195], f32), 0.20 * crown * sstep(-1.2, 1.2, n1))
    # black crust: follows moisture, stronger low on the sides of rolls and in the pans' upper parts
    a1 = unit(spec(M, 2.3, 3, 90, 5, ay=1.7) + 0.45 * n2)
    st = streaks(M, None, 5200, 0.16, 6, wander=0.03, src=np.exp(1.2 * spec(M, 2.2, 3, 60, 7)))
    st = blur(st, 2.0, 5)
    st = np.clip(st / np.percentile(st, 99.2), 0, 1.3)
    side = np.where(top, np.abs(t) ** 2.2, 0.72 * (1 - pv) + 0.30 * (np.abs(xp) * 2) ** 2)
    crust = sstep(-0.15, 1.9, a1 + 1.05 * side + 0.45 * st - 0.25)
    alb = mix(alb, np.array([0.050, 0.047, 0.041], f32) * (1 + 0.25 * speck[..., None]), 0.66 * crust)
    lic = sstep(1.75, 2.15, 0.75 * spec(M, 1.8, 20, 220, 8) + 0.7 * spec(M, 2.4, 3, 24, 10) + 0.5 * n2 + 0.3 * speck)
    alb = mix(alb, np.array([0.300, 0.305, 0.250], f32), 0.50 * lic)
    lime = np.array([0.300, 0.278, 0.240], f32) * (1 + 0.10 * speck + 0.08 * n1)[..., None]
    lime = mix(lime, np.array([0.090, 0.084, 0.072], f32), 0.35 + 0.4 * sstep(-1, 1.5, a1))
    ml = np.where(top, mortar_r, np.where(np.abs(t) < 1.16, sstep(1.16, 1.08, np.abs(t) + 0.03 * n2), 0))
    alb = mix(alb, lime, 0.88 * ml)
    moss = sstep(1.0, 2.1, unit(spec(M, 2.2, 4, 90, 11)) + 0.55 * (1 - top) * (np.abs(t) < 1.5) + 0.3 * n2)
    alb = mix(alb, np.array([0.075, 0.090, 0.034], f32), 0.60 * moss)
    # thin dark line under every lip and beside the rolls (contact, not cast shadow)
    lip = np.exp(-(pv * LP / 2.6) ** 2) * (~top)
    foot = np.exp(-np.clip(np.abs(t) - 1.0, 0, None) * 11) * (~top) * (1 - 0.6 * ml)
    alb = alb * (1 - 0.46 * lip)[..., None] * (1 - 0.36 * foot - 0.24 * jn * top - 0.10 * (~top))[..., None]

    h = blur(h + 0.8 * moss, 1.0)
    sx, sy = slopes(h, 1.0)
    lim = 1.9
    q = np.hypot(sx, sy)
    k = lim * np.tanh(q / lim) / np.maximum(q, 1e-6)
    rough = 0.80 + 0.05 * crust + 0.06 * ml + 0.08 * moss - 0.03 * speck * 0.5
    alb = set_mean(alb, lumi=0.112)
    save('rooftile', alb, sx * k, sy * k, np.clip(rough, 0.6, 0.98), SIZE,
         'procedural; grain from Poly Haven concrete_pavement', 'CC0-1.0', qa=82,
         extra=dict(note='rolls run along V, eaves towards -V; roll axes at odd multiples of 1/20'))
