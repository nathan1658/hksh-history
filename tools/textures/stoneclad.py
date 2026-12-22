"""stoneclad [2.4 m]: honed light granite, 1200 x 600 mm panels, 8 mm open joints, stack bond."""
from lib import *

SIZE = 2.4
M = 2 * N
PX = SIZE / M


if __name__ == '__main__':
    rng = np.random.default_rng(5)
    yy, xx = np.mgrid[0:M, 0:M].astype(f32)
    PW, PH = M // 2, M // 4
    ix, iy = (xx // PW).astype(int), (yy // PH).astype(int)
    pid = iy * 2 + ix
    # fixing tolerance: joints off by up to 1.2 mm, plates very slightly rotated
    k = 8
    ox, oy, rot = rng.normal(0, 0.45, k), rng.normal(0, 0.45, k), rng.normal(0, 0.0009, k)
    u = xx - (ix + 0.5) * PW + 0.5
    v = yy - (iy + 0.5) * PH + 0.5
    du = u - ox[pid] - v * rot[pid]
    dv = v - oy[pid] + u * rot[pid]
    G = 0.004 / PX                                                  # half joint
    e = np.minimum(PW / 2 - G - np.abs(du), PH / 2 - G - np.abs(dv)).astype(f32)   # distance inside the plate edge
    chip = 0.9 * np.clip(spec(M, 1.4, 60, 500, 6) - 2.1, 0, 3)
    e = e - chip * 2.2
    plate = sstep(-0.6, 0.6, e)
    arris = np.exp(-np.clip(e, 0, None) / 1.7) * plate

    # crystals: feldspar, quartz, black mica at 2-5 mm, cut from different places of the block
    f1, f2, ident, id2, vx, vy = worley(M, 760, seed=7, jitter=1.0)
    g1, g2, ident2, _, _, _ = worley(M, 300, seed=8, jitter=1.0)
    n1 = rng.random(ident.max() + 1).astype(f32)
    n2 = rng.random(ident2.max() + 1).astype(f32)
    clus = spec(M, 1.2, 40, 400, 9)
    a = n1[ident] + 0.10 * clus
    b = n2[ident2] + 0.05 * clus
    feld = np.array([0.560, 0.540, 0.505], f32)
    cream = np.array([0.600, 0.565, 0.500], f32)
    quartz = np.array([0.400, 0.395, 0.385], f32)
    mica = np.array([0.075, 0.073, 0.072], f32)
    alb = np.broadcast_to(feld, (M, M, 3)).copy()
    alb = alb * (1 + 0.11 * (n1[ident] - 0.5) + 0.07 * (n2[ident2] - 0.5))[..., None]
    alb = mix(alb, cream, sstep(0.70, 0.76, b))
    alb = mix(alb, quartz, sstep(0.66, 0.72, a) * 0.85)
    alb = mix(alb, mica, sstep(0.925, 0.95, a) * 0.66)
    alb = blur(alb, 0.55)
    gb = sstep(1.2, 0.0, f2 - f1)

    # soft veining, a different cut on every plate
    wx, wy = fbm_warp(M, 60, 2, 20, beta=2.6)
    r1 = 1 - np.abs(warp(spec(M, 2.6, 1.2, 40, 11, ang=0.6, ax=2.6), wx, wy))
    ve = sstep(0.62, 1.0, r1) ** 2
    cl = unit(warp(spec(M, 2.7, 1.5, 60, 12, ang=0.6, ax=2.0), wx, wy))
    rust = sstep(1.1, 2.6, warp(spec(M, 2.2, 3, 90, 13), wy, wx))
    rolls = [(int(rng.integers(M)), int(rng.integers(M)), int(rng.integers(4))) for _ in range(k)]
    cut = lambda f: np.choose(pid, [np.rot90(roll2(f, *q[:2]), 2 * (q[2] % 2)) for q in rolls])
    ve, cl, rust = cut(ve), cut(cl), cut(rust)
    tone = np.array([.4, -.9, .9, -.1, -.6, .7, .1, -.5], f32)[pid]
    warm = np.array([.5, .1, -.5, .7, -.2, -.7, .4, -.3], f32)[pid]
    alb = alb * (1 + 0.030 * tone + 0.040 * cl - 0.135 * ve)[..., None]
    alb = alb * (1 + (0.014 * warm + 0.018 * rust)[..., None] * np.array([1.0, 0.1, -1.3], f32))

    # weathering: damp picture-framing, joint run-off, dust film
    damp = np.exp(-np.clip(e, 0, None) / np.clip(17 + 9 * spec(M, 2.4, 3, 30, 14), 5, 60)) * plate * sstep(-1.4, 1.2, spec(M, 2.4, 2, 16, 15))
    joint = 1 - plate
    st = streaks(M, None, 4200, 0.11, 16, wander=0.03, src=joint * (np.abs(np.abs(dv) - PH / 2) < 6) * np.exp(1.4 * spec(M, 2, 3, 90, 17)))
    st = blur(st, 2.0, 5) * plate
    st = np.clip(st / np.percentile(st, 99.4), 0, 1.3)
    alb = alb * (1 - 0.075 * damp)[..., None]
    alb = mix(alb, np.array([0.27, 0.255, 0.225], f32), 0.115 * st + 0.025 * sstep(-1, 2, spec(M, 2.2, 2, 40, 18)))
    alb = alb * (1 + 0.05 * arris)[..., None]
    deep = np.array([0.045, 0.043, 0.040], f32)
    alb = mix(deep * (1 + 0.4 * spec(M, 1.6, 20, 400, 19))[..., None], alb, plate)

    tx, ty, dz = rng.normal(0, 0.0016, k), rng.normal(0, 0.0016, k), rng.normal(0, 0.0004, k)
    pol = spec(M, 1.0, 60, 500, 21) * 0.0000045 - 0.0000035 * gb + 0.000006 * (a > 0.93)
    h = (du * tx[pid] + dv * ty[pid]) * PX + dz[pid] + spec(M, 3, 1.5, 8, 22) * 0.00016
    h = (h + pol) * plate - joint * 0.0042 - 0.00055 * arris ** 1.5
    h = blur(h.astype(f32), 0.7)
    sx, sy = slopes(h, PX)
    rough = 0.40 - 0.04 * (a > 0.66) + 0.10 * (a > 0.93) + 0.05 * damp + 0.12 * st + 0.02 * cl + 0.025 * spec(M, 1.4, 20, 300, 23)
    rough = mix(np.full((M, M), 0.92, f32), rough, plate)
    alb = set_mean(alb, lumi=0.440)
    save('stoneclad', alb, sx, sy, np.clip(rough, 0.25, 0.95), SIZE, 'procedural', 'CC0-1.0', qa=84,
         extra=dict(note='joints centred on u = 0, 0.5 and v = 0, 0.25, 0.5, 0.75'))
