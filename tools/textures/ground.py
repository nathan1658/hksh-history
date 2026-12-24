"""ground [4.0 m]: trodden bare earth with leaf litter, twigs, small stones and thin grass."""
from lib import *

SIZE = 4.0
S = 3
M = S * N
PX = SIZE / M


def shapes(k=64):
    t = np.linspace(0, 1, k)
    f = lambda a, b: np.clip(t, 1e-6, 1) ** a * np.clip(1 - t, 0, 1) ** b
    out = [f(0.55, 0.85), f(0.75, 0.60), f(0.45, 1.25), f(0.9, 0.9)]
    return np.stack([o / o.max() for o in out])


if __name__ == '__main__':
    rng = np.random.default_rng(52)
    q = N
    # ---- soil from the bare parts of Poly Haven grass_ground
    a = load_lin(f'{MATERIALS}/grass_ground.webp')
    n = load_raw(f'{MATERIALS}/grass_ground_n.webp', N) * 2 - 1
    L = lum(a)
    green = blur(a[..., 1] - a[..., 0], 2.0)
    bad = big(green > np.percentile(green, 86), 60)               # tufts of grass
    dk = big(blur(L, 3) < blur(L, 40) * 0.60, 20)                 # holes
    bad = ndi.binary_dilation(bad | dk, iterations=2)
    fl = 0.8 * (L / np.maximum(blur(L, 24), 1e-3))[..., None] + 0.2 * a / np.maximum(blur(a, 24), 1e-3)
    src, bad = turned(np.concatenate([fl * 3, n[..., :2] * 1.5], -1), bad, normal=3)
    sq = quilt(src, N, 32, 20, seed=3, bad=bad, cands=900)
    fine, sn = sq[..., :3] / 3, sq[..., 3:] / 1.5
    damp = unit(spec(N, 2.4, 2, 40, 1))
    clod = unit(spec(N, 2.0, 10, 200, 2))
    path = unit(spec(N, 2.8, 1.2, 8, 4))                          # where feet and rain keep the soil bare
    e1 = np.array([0.170, 0.122, 0.079], f32)
    e2 = np.array([0.232, 0.176, 0.118], f32)
    e3 = np.array([0.112, 0.078, 0.050], f32)
    soil = mix(e1, e2, sstep(-0.6, 1.8, 0.8 * path + 0.5 * clod))
    soil = mix(soil, e3, sstep(0.2, 2.2, damp - 0.4 * path))
    soil = soil * (0.15 + 0.85 * fine) * (1 + 0.05 * clod)[..., None]
    hs = 0.0022 * spec(N, 2.4, 6, 200, 5) + 0.0050 * spec(N, 3, 1.5, 10, 6)
    # grit and pebbles
    Hp, ip, _, _ = stones(M, 26000, 1.6, 13, 7, power=2.1, density=np.exp(0.9 * spec(q, 2.2, 3, 60, 8)).repeat(S, 0).repeat(S, 1),
                          H=resize(hs, M) / PX, sink=0.75, flat=0.6, steep=(1.1, 2.6))
    pc = np.array([[0.215, 0.190, 0.160], [0.150, 0.128, 0.105], [0.290, 0.265, 0.228], [0.190, 0.140, 0.100]])[rng.integers(0, 4, 26000)] * rng.lognormal(0, 0.2, 26000)[:, None]
    C = resize(soil, M)
    peb = ip >= 0
    C[peb] = (pc[ip[peb]] * (0.35 + 0.65 * lum(C[peb])[:, None] / 0.13)).astype(f32)
    del ip
    buf = [Hp.copy(), np.full((M, M), -1, np.int32)] + [np.zeros((M, M), f32) for _ in range(5)]

    # ---- leaf litter: drifts away from the trodden zones, fresh leaves on top of rotted fragments
    drift = np.exp(1.15 * spec(q, 2.2, 3, 50, 9) - 1.25 * path)
    p = drift.ravel().astype(np.float64)
    p /= p.sum()
    prof = shapes()
    pal = np.array([[0.170, 0.098, 0.052], [0.235, 0.150, 0.080], [0.115, 0.066, 0.038], [0.300, 0.215, 0.120],
                    [0.200, 0.085, 0.045], [0.160, 0.128, 0.086], [0.300, 0.235, 0.070], [0.105, 0.120, 0.045]])
    rgb = []

    def litter(k, lo, hi, tilt, pick, base):
        i = rng.choice(p.size, k, p=p)
        x, y = (i % q + rng.random(k)) * S, (i // q + rng.random(k)) * S
        Lf = rng.uniform(lo, hi, k)
        z0 = buf[0][y.astype(int) % M, x.astype(int) % M] + rng.uniform(0.0, 2.5, k) + 1.0
        F = frames(rng.random(k) * 6.283, rng.normal(0, tilt, k), rng.normal(0, tilt * 1.3, k) + np.pi * (rng.random(k) < 0.45))
        O = np.stack([x, y, z0 + np.abs(F[:, 0, 2]) * Lf * 0.4], -1)
        leaves(buf, O, F, Lf, Lf * rng.uniform(0.34, 0.62, k), rng.integers(0, 4, k), prof, bend=rng.normal(0, 0.75, k), fold=rng.normal(0.10, 0.22, k),
               cup=rng.normal(0, 0.35, k), wave=rng.uniform(0, 0.16, k), wfr=rng.uniform(1.5, 4, k), wph=rng.random(k) * 6.28, twist=rng.normal(0, 0.5, k),
               base=base, step=0.7, wrap=True)
        c = pal[rng.choice(8, k, p=pick)] * rng.lognormal(0, 0.24, k)[:, None]
        return c

    n1, n2, n3 = 15000, 6500, 2300
    rgb.append(litter(n1, 9, 26, 0.22, [.30, .12, .34, .04, .10, .10, 0, 0], 0))
    rgb.append(litter(n2, 26, 52, 0.20, [.30, .20, .18, .10, .10, .08, .03, .01], n1))
    rgb.append(litter(n3, 34, 74, 0.24, [.24, .24, .10, .16, .10, .05, .07, .04], n1 + n2))
    rgb = np.concatenate(rgb).astype(f32)
    Z, ID, U, V, NX, NY, NZ = buf
    lf = ID >= 0
    i, u, v = ID[lf], U[lf], V[lf]
    r1, r2 = rng.random(len(rgb)).astype(f32)[i], rng.random(len(rgb)).astype(f32)[i]
    c = rgb[i]
    vein = np.exp(-(v / 0.075) ** 2) * (1 - 0.5 * u)
    sv = np.abs(((u * (7 + 5 * r1) - np.abs(v) * 1.1) % 1) - 0.5)
    vein2 = np.exp(-(sv / 0.10) ** 2) * (1 - np.abs(v)) * 0.6
    blot = np.sin(u * 17 + r1 * 40) * np.sin(v * 9 + r2 * 40) + 0.6 * np.sin(u * 41 + r2 * 90) * np.sin(v * 23 + r1 * 70)
    c = c * (1 + 0.32 * vein + 0.14 * vein2 + 0.15 * blot - 0.20 * (np.abs(v) > 0.86) - 0.18 * u * r2)[..., None]
    c = np.where((NZ[lf] < 0)[..., None], c * 0.80 + np.array([0.200, 0.165, 0.120], f32) * 0.28, c)       # matt undersides
    C[lf] = c

    # ---- twigs and thin grass
    k = 620
    i = rng.choice(p.size, k, p=p)
    tw = [np.zeros((M, M), f32), np.full((M, M), -1, np.int32)] + [np.zeros((M, M), f32) for _ in range(4)]
    x, y = (i % q) * S + 0.0, (i // q) * S + 0.0
    blades(M, x, y, 0 * x + 1, rng.random(k) * 6.28, rng.uniform(30, 170, k), rng.uniform(1, 5, k), rng.normal(0, .12, k), rng.uniform(1.6, 4.2, k), np.full(k, -0.8), step=0.6, buf=tw)
    t = tw[1] >= 0
    low = Z < blur(Z, 9) + 7
    t &= low
    C[t] = (np.array([0.130, 0.098, 0.070], f32) * rng.lognormal(0, 0.35, k).astype(f32)[tw[1][t]][:, None] * (1 - 0.25 * np.abs(tw[3][t]))[:, None])
    Z[t] += 3.0
    NX[t], NY[t] = tw[4][t] * 0.8, tw[5][t] * 0.8

    gd = np.exp(1.9 * unit(0.8 * spec(q, 2.1, 4, 60, 10) - 0.45 * path) - 1.0)
    gp = gd.ravel().astype(np.float64)
    gp /= gp.sum()
    k = 15000
    tuft = rng.choice(gp.size, 1500, p=gp)[rng.integers(0, 1500, k)]
    x, y = (tuft % q) * S + rng.normal(0, 7, k), (tuft // q) * S + rng.normal(0, 7, k)
    z0 = Z[y.astype(int) % M, x.astype(int) % M]
    gb = [Z.copy(), np.full((M, M), -1, np.int32)] + [np.zeros((M, M), f32) for _ in range(4)]
    blades(M, x, y, z0 * 0.8 + 1, rng.random(k) * 6.28, rng.uniform(12, 44, k), rng.uniform(10, 34, k), rng.normal(0, .28, k), rng.uniform(2.0, 3.9, k), rng.uniform(0, .5, k), step=0.65, buf=gb)
    g = gb[1] >= 0
    gc = np.array([0.075, 0.118, 0.034]) * rng.lognormal(0, 0.26, k)[:, None]
    dry = np.clip(rng.normal(0.30, 0.28, k), 0, 1)[:, None]
    gc = (gc * (1 - dry) + np.array([0.215, 0.180, 0.095]) * dry).astype(f32)
    C[g] = gc[gb[1][g]] * (0.70 + 0.45 * gb[2][g])[:, None]
    Z = gb[0]
    NX, NY = np.where(g, gb[4], NX), np.where(g, gb[5], NY)
    obj = lf | t | g

    occ = np.clip((0.6 * blur(Z, 6) + 0.4 * blur(Z, 18) - Z) / 20, -0.4, 1)
    C = C * (1 - 0.62 * np.clip(occ, 0, 1) + 0.18 * np.clip(-occ, 0, 1))[..., None]
    alb = down(C.astype(f32))
    alb = alb * (1 + 0.05 * unit(spec(N, 2.4, 1.5, 16, 11)))[..., None]
    zz = Z - blur(Z, 60)
    gx, gy = slopes(blur(zz, 1.1) * 0.75, 1.0)
    g3 = 1 / np.sqrt(np.clip(1 - np.clip(NX ** 2 + NY ** 2, 0, 0.9), 0.1, 1))
    sx = np.where(obj, np.clip(NX * g3, -2, 2) * 0.65 + 0.35 * gx, gx)
    sy = np.where(obj, np.clip(-NY * g3, -2, 2) * 0.65 + 0.35 * gy, gy)
    fo = down(obj.astype(f32))
    nz = np.sqrt(np.clip(1 - (sn ** 2).sum(-1), 0.2, 1))
    sx = down(sx.astype(f32)) + sn[..., 0] / nz * 0.9 * (1 - fo)
    sy = down(sy.astype(f32)) + sn[..., 1] / nz * 0.9 * (1 - fo)
    a, b = blur(sx, 30), blur(sy, 30)
    sx, sy = (sx - a * 0.8) * 0.86, (sy - b * 0.8) * 0.86
    lim = 1.1
    m = np.hypot(sx, sy)
    kk = lim * np.tanh(m / lim) / np.maximum(m, 1e-6)
    rough = 0.90 - 0.13 * down(lf.astype(f32)) - 0.10 * sstep(0.6, 2.2, damp) * (1 - fo) + 0.03 * clod * 0.5
    print('cover: leaves %.2f grass %.2f pebbles %.2f' % (lf.mean(), g.mean(), peb.mean()))
    alb = level(alb, 90, 0.70)
    alb = set_mean(alb, lumi=0.118)
    save('ground', alb, sx * kk, sy * kk, np.clip(rough, 0.6, 0.98), SIZE,
         'procedural litter, twigs, stones and grass on soil from Poly Haven grass_ground', 'CC0-1.0', qa=72)
