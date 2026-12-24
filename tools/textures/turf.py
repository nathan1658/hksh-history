"""turf [4.0 m]: mown racecourse turf from above, modelled blades of a broad-leaved tropical lawn grass."""
from lib import *

SIZE = 4.0
S = 3
M = S * N
PX = SIZE / M                                                    # 1.3 mm


if __name__ == '__main__':
    rng = np.random.default_rng(77)
    q = 1024
    dens = np.exp(0.30 * spec(q, 2.2, 3, 60, 1) + 0.22 * spec(q, 1.4, 40, 400, 2))
    vig = unit(spec(q, 2.4, 2, 40, 3) + 0.5 * spec(q, 1.5, 30, 300, 4))
    lean = spec(q, 2.8, 1.5, 12, 5) * 1.1                        # slow drift of the lay
    p = dens.ravel().astype(np.float64)
    p /= p.sum()

    def sample(n):
        k = rng.choice(p.size, n, p=p)
        gx, gy = k % q, k // q
        return (gx + rng.random(n)) * M / q, (gy + rng.random(n)) * M / q, vig[gy, gx], lean[gy, gx]

    buf = None
    cols = []
    layers = [(120000, 0, 20, 34, 8), (150000, 8, 24, 44, 22), (95000, 20, 24, 46, 34)]
    for n, z, lo, hi, ht in layers:
        x, y, vg, ln = sample(n)
        # tufts share a root: pull blades towards a jittered lattice of crowns
        cr = 27.0
        cxy = (np.floor(np.stack([x, y], -1) / cr) + 0.5) * cr
        hsh = np.sin(cxy[:, 0] * 12.9898 + cxy[:, 1] * 78.233 + z) * 43758.5453
        jx, jy = (hsh % 1 - .5) * cr, ((hsh * 7.13) % 1 - .5) * cr
        x, y = x * 0.40 + (cxy[:, 0] + jx) * 0.60, y * 0.40 + (cxy[:, 1] + jy) * 0.60
        phi = np.where(rng.random(n) < 0.25, ln + rng.normal(0, 0.9, n), rng.random(n) * 2 * np.pi)
        L = rng.uniform(lo, hi, n) * (1 + 0.10 * vg)
        h = ht * rng.uniform(0.6, 1.25, n)
        W = rng.uniform(3.2, 6.0, n)
        buf = blades(M, x, y, z + rng.normal(0, 3, n), phi, L, h, rng.normal(0, 0.16, n), W, rng.uniform(0.0, 0.45, n), step=0.75, buf=buf)
        k = len(cols)
        # colour per blade
        g = np.array([0.078, 0.146, 0.030]) * rng.lognormal(0, 0.24, n)[:, None]
        yl = np.clip(rng.normal(0.14 - 0.07 * vg, 0.16, n), 0, 0.9)[:, None]
        g = g * (1 - yl) + np.array([0.165, 0.172, 0.052]) * yl
        bl = np.clip(rng.normal(0.10 + 0.05 * vg, 0.13, n), 0, 0.7)[:, None]
        g = g * (1 - bl) + np.array([0.040, 0.105, 0.036]) * bl
        dead = (rng.random(n) < 0.035 - 0.012 * vg)[:, None]
        g = np.where(dead, np.array([0.250, 0.200, 0.110]) * rng.lognormal(0, 0.2, n)[:, None], g)
        cols.append(g.astype(f32))
        # resolve this layer's colours now, so indices may be reused
        if k == 0:
            C = np.zeros((M, M, 3), f32)
            done = np.zeros((M, M), f32) - 1
        hit = (buf[1] >= 0) & (buf[0] != done)
        i = buf[1][hit]
        C[hit] = cols[-1][i]
        done = buf[0].copy()
    Z, ID, U, V, NX, NY = buf
    soil = ID < 0
    # along the blade: pale sheath, darker middle, bright or cut tip; fine veins
    tone = 0.74 + 0.40 * U ** 1.3 - 0.10 * (np.abs(V) < 0.24)
    C = C * tone[..., None]
    cut = (U > 0.90) & ((ID.astype(np.int64) * 7919 >> 5) % 5 < 2)
    C = np.where(cut[..., None], C * 0.55 + np.array([0.150, 0.150, 0.075], f32) * 0.5, C)
    th = np.array([0.080, 0.062, 0.038], f32) * (1 + 0.35 * resize(spec(1024, 0.8, 100, 500, 9), M))[..., None]
    C = np.where(soil[..., None], th, C)
    # openness between blades: soft and limited
    zz = np.where(soil, -4, Z)
    occ = np.clip((0.6 * blur(zz, 6) + 0.4 * blur(zz, 16) - zz) / 24, -0.5, 1)
    C = C * (1 - 0.74 * np.clip(occ, 0, 1) + 0.30 * np.clip(-occ, 0, 1))[..., None]
    alb = down(C.astype(f32))
    # clippings and a little wear on the metre scale
    big = unit(spec(N, 2.5, 1.5, 24, 10))
    alb = alb * (1 + 0.045 * big)[..., None] * (1 + 0.030 * unit(spec(N, 2.2, 2, 30, 11))[..., None] * np.array([1.0, 0.0, -0.6], f32))
    g3 = 1.0 / np.sqrt(np.clip(1 - np.clip(NX ** 2 + NY ** 2, 0, 0.96), 0.04, 1))
    sx, sy = NX * g3, -NY * g3
    sx, sy = np.where(soil, 0, np.clip(sx, -3, 3)), np.where(soil, 0, np.clip(sy, -3, 3))
    sx, sy = down(sx.astype(f32)) * 0.60, down(sy.astype(f32)) * 0.60
    sx, sy = sx - blur(sx, 14), sy - blur(sy, 14)                # the lay of the blades must not read as hills
    hz = down(zz.astype(f32)) / S
    a, b = slopes((blur(hz, 0.8) - blur(hz, 14)) * 0.30, 1.0)
    sx, sy = blur(sx + a, 0.45) * 0.80, blur(sy + b, 0.45) * 0.80
    rough = 0.85 + 0.08 * down(np.clip(occ, 0, 1).astype(f32)) + 0.02 * big
    alb = set_mean(alb, target=[0.066, 0.118, 0.031])
    print('soil visible', float(soil.mean()))
    save('turf', alb, sx, sy, np.clip(rough, 0.5, 0.95), SIZE, 'procedural (modelled blades)', 'CC0-1.0', qa=72, qn=90)
