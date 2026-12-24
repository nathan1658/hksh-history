"""asphalt [4.0 m]: photographic grain of Poly Haven asphalt_02, quilted from crack-free
patches; polish, reinstatement patches, seal lines, stains and hairline cracks are modelled."""
from lib import *

SIZE = 4.0
PX = SIZE / N


def source():
    a = load_lin(f'{MATERIALS}/asphalt_02.webp')
    n = load_raw(f'{MATERIALS}/asphalt_02_n.webp', N)
    L = lum(a)
    # the long cracks only, not the gaps between single stones; faint ones run along V in this scan
    bad = ndi.binary_dilation(big(blur(L, 2.2) / blur(L, 22) < 0.80, 150), iterations=8)
    bad |= ndi.binary_dilation(big(blur(L, 1.4, 11) / blur(L, 12) < 0.87, 70), iterations=6)
    odd = np.abs(blur(a[..., 0] - a[..., 2], 1.2)) > 0.045          # leaves, litter
    odd |= blur(L, 1.3) > 2.4 * L.mean()                            # single white pebbles, they would repeat visibly
    odd = ndi.binary_dilation(odd, iterations=3)
    soft = np.stack([fill(a[..., i], odd, 3.0) for i in range(3)], -1) * np.clip(L / blur(L, 1.5), 0.7, 1.35)[..., None]
    a = np.where(odd[..., None], soft, a)                           # the stone stays, its colour becomes ordinary
    a = flatten(a, 40)
    s = 912                                                         # 0.89: true aggregate size at 3.9 mm / px
    f = np.concatenate([a, n[..., :2] * 2 - 1], -1)
    f = resize(f, s)
    bad = cv2.resize(bad.astype(np.uint8), (s, s), interpolation=cv2.INTER_NEAREST) > 0
    return turned(f, bad, normal=3, transpose=False)                # its grain has a faint lay along U


def patch_mask(cx, cy, w, h, ang, seed, rough=0.75):
    yy, xx = np.mgrid[0:N, 0:N].astype(f32)
    dx = (xx - cx * N + N / 2) % N - N / 2
    dy = (yy - cy * N + N / 2) % N - N / 2
    c, s = np.cos(ang), np.sin(ang)
    u, v = dx * c + dy * s, -dx * s + dy * c
    r = 5
    q = np.maximum(np.abs(u) - w * N / 2 + r, 0), np.maximum(np.abs(v) - h * N / 2 + r, 0)
    d = np.hypot(*q) - r + np.minimum(np.maximum(np.abs(u) - w * N / 2 + r, np.abs(v) - h * N / 2 + r), 0)
    return d + spec(N, 1.3, 8, 260, seed) * rough


if __name__ == '__main__':
    src, bad = source()
    q = quilt(src, N, 128, 48, seed=11, bad=bad, weights=(9, 9, 9, .5, .5), cands=1500)
    q2 = quilt(src, N, 128, 48, seed=23, bad=bad, weights=(9, 9, 9, .5, .5), cands=1500)
    alb, sx, sy = q[..., :3], q[..., 3].copy(), q[..., 4].copy()
    L = lum(alb)
    grain = L / L.mean()

    # wear: broad polished lanes / dusty zones, no feature stands out
    wear = unit(spec(N, 1.9, 1.5, 14, 3) + 0.6 * spec(N, 1.5, 6, 80, 4))
    dust = unit(spec(N, 2.2, 1.5, 24, 5))
    tone = 1 + 0.030 * wear + 0.024 * dust
    # polished stones get lighter, binder stays dark
    stone = sstep(1.02, 1.55, grain)
    alb = alb * tone[..., None] * (1 + 0.16 * stone * sstep(-0.4, 1.6, wear))[..., None]

    # younger reinstatement patches: darker, finer, closed surface
    rep = q2[..., :3]
    rep = rep.mean((0, 1)) * (0.36 + 0.50 * (rep / rep.mean((0, 1))))
    d1 = patch_mask(0.33, 0.30, 0.46, 0.235, 0.012, 31)
    d2 = patch_mask(0.77, 0.73, 0.19, 0.40, -0.018, 37)
    d3 = patch_mask(0.27, 0.77, 0.30, 0.16, 0.008, 41)
    seal = np.zeros((N, N), f32)
    inside = np.zeros((N, N), f32)
    for d, age in ((d1, 0.46), (d2, 0.28), (d3, 0.50)):
        m = sstep(1.3, -1.3, d) * age
        inside = np.maximum(inside, m)
        band = 1.5 + 0.9 * spec(N, 1.6, 6, 160, int(age * 100))
        seal = np.maximum(seal, sstep(band + 0.9, band - 0.9, np.abs(d)) * (0.35 + 0.65 * age) * sstep(-1.5, 0.4, spec(N, 1.8, 4, 80, int(age * 100) + 7)))
    alb = mix(alb, rep * (1 + 0.03 * dust[..., None]), inside)
    sx = mix(sx, q2[..., 3] * 0.7, inside)
    sy = mix(sy, q2[..., 4] * 0.7, inside)
    tar = np.array([0.020, 0.021, 0.022], f32)
    alb = mix(alb, tar * (0.9 + 0.35 * grain[..., None]), seal * 0.62)
    sx *= 1 - 0.55 * seal
    sy *= 1 - 0.55 * seal

    # oil drips and flattened gum
    rng = np.random.default_rng(8)
    yy, xx = np.mgrid[0:N, 0:N].astype(f32)
    oil = np.zeros((N, N), f32)
    wob = spec(N, 1.7, 8, 160, 51)
    for i in range(26):
        cx, cy, r = rng.random() * N, rng.random() * N, rng.choice([3, 4, 5, 7, 11, 17], p=[.25, .25, .2, .15, .1, .05])
        dx, dy = (xx - cx + N / 2) % N - N / 2, (yy - cy + N / 2) % N - N / 2
        oil = np.maximum(oil, sstep(1.25, 0.45, np.hypot(dx, dy) / r + 0.16 * wob) * rng.uniform(0.25, 0.8))
    alb = alb * (1 - 0.42 * oil[..., None])
    gum = np.zeros((N, N), f32)
    for i in range(44):
        cx, cy, r = rng.random() * N, rng.random() * N, rng.uniform(1.8, 3.6)
        dx, dy = (xx - cx + N / 2) % N - N / 2, (yy - cy + N / 2) % N - N / 2
        gum = np.maximum(gum, sstep(1.2, 0.75, np.hypot(dx, dy * rng.uniform(.8, 1.2)) / r + 0.07 * wob) * rng.uniform(0.25, 0.85))
    alb = mix(alb, np.array([0.17, 0.165, 0.155], f32), gum * 0.55)

    # a few hairline cracks only, 1-3 mm wide
    ck = cracks(2 * N, 9, 0.16, 77, width=0.9, turn=0.055, branch=0.010, levels=2)
    ck = down(ck) * sstep(-0.6, 0.7, spec(N, 2, 3, 30, 78))
    alb = alb * (1 - 0.62 * np.clip(ck * 1.7, 0, 1))[..., None]
    cx, cy = slopes(-blur(ck, 0.7) * 0.0035, PX)
    sx, sy = sx * 1.25 + cx, sy * 1.25 + cy

    # settlement of the patches and broad ruts, only a few millimetres
    hh = 0.0015 * blur(inside, 3) + 0.0003 * spec(N, 3, 2, 12, 9)
    bx, by = slopes(hh, PX)
    sx, sy = sx + bx, sy + by

    rough = 0.90 - 0.13 * stone * sstep(-0.8, 1.4, wear) - 0.10 * seal - 0.22 * oil + 0.03 * dust - 0.05 * inside
    m = alb.mean((0, 1))
    alb = alb / m * np.array([1.012, 1.0, 0.965], f32) * lum(m)                     # neutral grey, a touch of warm dust
    alb = set_mean(alb, lumi=0.098)
    save('asphalt', alb, sx, sy, np.clip(rough, 0.45, 0.98), SIZE,
         'Poly Haven asphalt_02 (grain and normals, re-quilted) + procedural patches, stains and cracks', 'CC0-1.0', qa=80)
