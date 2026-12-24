"""paver [1.6 m]: 200 x 100 mm concrete blocks in 90 degree herringbone, faded red / buff / grey."""
from lib import *

SIZE = 1.6
M = 2 * N
PX = SIZE / M


def concrete_skin(seed):
    """Joint-free cast-concrete surface from Poly Haven concrete_pavement: colour ratio + slopes."""
    a = load_lin(f'{MATERIALS}/concrete_pavement.webp')
    n = load_raw(f'{MATERIALS}/concrete_pavement_n.webp', N) * 2 - 1
    j = blur(np.abs(n[..., 0]) + np.abs(n[..., 1]), 1.5) > 0.17
    lab, k = ndi.label(j)
    size = ndi.sum(j, lab, np.arange(k + 1))
    j = ndi.binary_dilation(size[lab] > 160, iterations=8)
    r = a / np.maximum(blur(a, 40), 1e-3)
    src, j = turned(np.concatenate([r * 3, n[..., :2] * 3], -1), j, normal=3)
    q = quilt(src, N, 64, 26, seed=seed, bad=j, cands=900)
    return q[..., :3] / 3, q[..., 3:] / 3


if __name__ == '__main__':
    rng = np.random.default_rng(6)
    skin, sn = concrete_skin(2)
    skin = resize(skin, M)                                     # sand grain about 1.5 mm, as on site
    sn = resize(sn, M)
    K = 16
    U = M // K
    yy, xx = np.mgrid[0:M, 0:M].astype(f32)
    ci, cj = (xx // U).astype(int), (yy // U).astype(int)
    k = (ci - cj) % 4
    hor = k < 2
    si = np.where(hor, (ci - k) % K, ci)
    sj = np.where(hor, cj, np.where(k == 3, cj, (cj - 1) % K))
    bid = sj * K + si + np.where(hor, 0, K * K)
    # centre and half size of every block
    cx = np.where(hor, si + 1.0, si + 0.5) * U
    cy = np.where(hor, sj + 0.5, sj + 1.0) * U
    dx = np.mod(xx + .5 - cx + M / 2, M) - M / 2
    dy = np.mod(yy + .5 - cy + M / 2, M) - M / 2
    nid = 2 * K * K
    ox, oy, rot = rng.normal(0, 0.55, nid), rng.normal(0, 0.55, nid), rng.normal(0, 0.0045, nid)
    u = dx - ox[bid] - dy * rot[bid]
    v = dy - oy[bid] + dx * rot[bid]
    hx, hy = np.where(hor, U, U / 2), np.where(hor, U / 2, U)
    g = 0.0022 / PX
    wob = 0.55 * spec(M, 1.6, 20, 400, 1)
    rr = 3.2
    qx, qy = np.abs(u) - hx + g + rr, np.abs(v) - hy + g + rr
    e = rr - np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) - np.minimum(np.maximum(qx, qy), 0) + wob
    e = e.astype(f32)
    chip = sstep(2.35, 2.75, spec(M, 1.6, 30, 420, 3) + 1.15 * np.exp(-np.clip(e, 0, None) / 6))
    e = e - 4.5 * chip * np.exp(-np.clip(e, 0, None) / 9)
    top = sstep(-0.7, 0.8, e)

    # colour mix, sun-faded; pigment sits in the face mix only, so arrises wear to grey
    kind = rng.choice(3, nid, p=[0.42, 0.33, 0.25])
    cols = np.array([[0.245, 0.236, 0.222], [0.255, 0.166, 0.134], [0.305, 0.248, 0.165]], f32)
    c = cols[kind] * (1 + rng.normal(0, 0.075, nid))[:, None] * (1 + rng.normal(0, 0.014, (nid, 3)))
    grey = np.array([0.262, 0.250, 0.232], f32)
    fade = np.clip(rng.normal(0.16, 0.08, nid), 0, 0.4)
    c = c * (1 - fade[:, None]) + grey * fade[:, None]
    ry, rx = rng.integers(0, M, nid), rng.integers(0, M, nid)
    iy, ix = (yy.astype(int) + ry[bid]) % M, (xx.astype(int) + rx[bid]) % M
    tex = skin[iy, ix]
    alb = c[bid].astype(f32) * (0.10 + 0.90 * tex)
    grain = lum(tex)
    wear = np.exp(-np.clip(e, 0, None) / 6.5)
    alb = mix(alb, grey * 1.12 * (0.2 + 0.8 * tex), np.clip(0.55 * wear + 0.10 * spec(M, 2.0, 6, 90, 4), 0, 0.7))

    # grime: joints, footfall film, gum, a few stains, some moss
    age = unit(spec(M, 2.4, 2, 40, 5))
    film = np.clip(0.13 + 0.07 * age + 0.045 * rng.normal(0, 1, nid)[bid] + 0.05 * spec(M, 1.6, 20, 260, 7), 0, 0.5)
    halo = np.exp(-np.clip(e, 0, None) / 13.0) * np.clip(0.30 + 0.16 * unit(spec(M, 2.0, 5, 120, 8)), 0, 1)
    alb = mix(alb, np.array([0.105, 0.097, 0.082], f32), np.clip(film + halo * 0.55, 0, 0.62))
    gum = np.zeros((M, M), f32)
    w2 = spec(M, 1.8, 20, 260, 9)
    for i in range(70):
        x, y, r = rng.random() * M, rng.random() * M, rng.uniform(5, 13)
        d = np.hypot((xx - x + M / 2) % M - M / 2, ((yy - y + M / 2) % M - M / 2) * rng.uniform(.8, 1.25)) / r + 0.10 * w2
        gum = np.maximum(gum, sstep(1.15, 0.85, d) * rng.uniform(0.25, 0.9))
    alb = mix(alb, np.array([0.085, 0.081, 0.074], f32), gum * 0.50 * top)
    drip = np.zeros((M, M), f32)
    for i in range(16):
        x, y, r = rng.random() * M, rng.random() * M, rng.uniform(16, 70)
        d = np.hypot((xx - x + M / 2) % M - M / 2, (yy - y + M / 2) % M - M / 2) / r + 0.30 * w2 + 0.2 * age
        drip = np.maximum(drip, (sstep(1.1, 0.7, d) * 0.55 + 0.45 * np.exp(-((d - 1) / 0.09) ** 2)) * rng.uniform(0.2, 0.8))
    alb = alb * (1 - 0.24 * drip)[..., None]

    sand = spec(M, 0.7, 150, 1000, 10)
    jc = np.array([0.090, 0.079, 0.060], f32) * (1 + 0.28 * sand + 0.18 * spec(M, 2, 8, 200, 11))[..., None]
    jc = mix(jc, np.array([0.205, 0.180, 0.140], f32), sstep(0.3, 1.9, spec(M, 2.0, 5, 90, 12)) * 0.6)     # washed-in sand
    mossy = sstep(0.75, 1.7, spec(M, 2.1, 3, 70, 13) + 0.3 * spec(M, 1.4, 60, 600, 14))
    jc = mix(jc, np.array([0.062, 0.082, 0.026], f32) * (1 + 0.3 * sand[..., None]), mossy * 0.8)
    alb = mix(jc, alb, top)
    creep = mossy * np.exp(-np.clip(e, 0, None) / 4.0) * sstep(-0.3, 0.6, spec(M, 1.2, 60, 700, 15))
    alb = mix(alb, np.array([0.068, 0.088, 0.030], f32), creep * 0.6)
    ck = np.zeros((M, M), f32)
    raw = cracks(M, 10, 0.05, 17, width=1.2, turn=0.02, branch=0.0, levels=0)
    ck = raw * top
    alb = alb * (1 - 0.6 * np.clip(ck, 0, 1))[..., None]

    tx, ty, dz = rng.normal(0, 0.0085, nid), rng.normal(0, 0.0085, nid), rng.normal(0, 0.0006, nid)
    ch = 0.0021 * (1 - np.exp(-np.clip(e, 0, None) / 4.6))
    h = ch + (u * tx[bid] + v * ty[bid]) * PX + dz[bid] + 0.0007 * spec(M, 3, 1.5, 8, 18) + gum * 0.00035
    hj = -0.0022 + 0.00030 * sand + 0.0012 * mossy * (0.7 + 0.3 * sand)
    h = blur(mix(hj.astype(f32), h.astype(f32), top) - ck * 0.0012, 0.8)
    sx, sy = slopes(h, PX)
    nz = np.sqrt(np.clip(1 - (sn ** 2).sum(-1), 0.2, 1))
    sx = sx + sn[iy, ix, 0] / nz[iy, ix] * 0.95 * top * (1 - gum * .7)
    sy = sy + sn[iy, ix, 1] / nz[iy, ix] * 0.95 * top * (1 - gum * .7)
    lim = 1.6
    q = np.hypot(sx, sy)
    kk = lim * np.tanh(q / lim) / np.maximum(q, 1e-6)
    rough = 0.80 - 0.05 * (grain - 1) - 0.06 * film + 0.10 * (1 - top) - 0.22 * gum - 0.10 * drip + 0.05 * creep
    alb = set_mean(alb, lumi=0.170)
    save('paver', alb, sx * kk, sy * kk, np.clip(rough, 0.45, 0.97), SIZE,
         'procedural layout; block surface from Poly Haven concrete_pavement', 'CC0-1.0', qa=78,
         extra=dict(note='herringbone on a 100 mm module, period 0.4 m'))
