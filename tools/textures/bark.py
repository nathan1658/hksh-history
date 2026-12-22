"""bark [1.2 m]: fissured camphor / old banyan bark. Poly Haven bark_brown_02 (CC0), as shipped in the
npm package @dgreenheck/ez-tree (MIT): moss tint removed, tone levelled, knots healed with bark from elsewhere."""
from lib import *

SIZE = 1.2
PX = SIZE / N


# knots and pruning scars of the scan (x, y, radius x, radius y): healed, they would repeat visibly
SCARS = [(180, 385, 46, 44), (202, 492, 40, 46), (512, 268, 58, 66), (655, 590, 104, 124), (850, 540, 100, 120), (98, 742, 104, 70),
         (28, 722, 44, 44), (490, 752, 78, 62), (500, 892, 66, 68), (948, 925, 76, 50), (850, 450, 60, 60),
         (118, 120, 40, 150), (1010, 170, 30, 60)]


if __name__ == '__main__':
    d = EZTREE + '/src/lib/assets/bark/'
    a = load_lin(d + 'oak_color_1k.jpg')
    n = load_raw(d + 'oak_normal_1k.jpg') * 2 - 1
    ao = load_raw(d + 'oak_ao_1k.jpg')[..., 0]
    ro = load_raw(d + 'oak_roughness_1k.jpg')[..., 0]
    L = lum(a)
    # colour: keep the photographed value structure, rebuild hue with a small share of the original chroma
    lo = blur(L, 34, 60)
    v = L / np.maximum(lo, 1e-3)
    ch = a / np.maximum(L, 1e-3)[..., None]
    moss = np.clip(ch[..., 1] - ch[..., 0], 0, None)
    ch = ch / np.maximum(blur(ch, 60), 1e-3)
    f = np.concatenate([v[..., None], np.clip(ch, 0.6, 1.5), n[..., :2] * 1.0, ao[..., None], moss[..., None]], -1)
    for ax in (0, 1):                                               # one-pixel step of the scan at its border
        g = np.moveaxis(f, ax, 0).copy()
        g[[0, -1]] = 0.5 * g[[0, -1]] + 0.25 * (g[[-1, -2]] + g[[1, 0]])
        f = np.moveaxis(g, 0, ax)
    f = heal(f, SCARS, (2.0, .1, .1, .1, 1.2, 0.5, 0.6, 0), seed=12, normal=4)
    v, ch, nx, ny, ao, moss = f[..., 0], f[..., 1:4], f[..., 4], f[..., 5], f[..., 6], f[..., 7]
    t = np.clip((v - 0.35) / 1.3, 0, 1)
    dark = np.array([0.047, 0.039, 0.029], f32)
    mid = np.array([0.186, 0.163, 0.128], f32)
    hi = np.array([0.350, 0.325, 0.285], f32)
    alb = mix(dark, mid, sstep(0, 0.52, t))
    alb = mix(alb, hi, sstep(0.48, 1.0, t))
    alb = alb * (0.45 + 0.55 * v / np.maximum(0.35 + 1.3 * t, .2))[..., None] * mix(np.ones(3, f32), ch, 0.22)
    # banyans and camphors in the city: soot in the fissures, pale crustose lichen on the plates, some green
    lic = sstep(1.0, 1.9, spec(N, 2.0, 6, 90, 1, ay=1.6) + 0.5 * unit(v) + 0.3 * spec(N, 1.2, 60, 500, 2))
    alb = mix(alb, np.array([0.300, 0.305, 0.270], f32) * (0.55 + 0.45 * v[..., None]), 0.30 * lic)
    grn = sstep(0.8, 2.2, spec(N, 2.4, 2, 24, 3, ay=2) - 0.35 * unit(v))
    alb = mix(alb, np.array([0.085, 0.100, 0.045], f32) * (0.4 + 0.6 * v[..., None]), 0.30 * grn)
    alb = alb * (0.72 + 0.28 * sstep(0.25, 0.95, ao))[..., None]
    nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0.10, 1))
    sx, sy = nx / nz, ny / nz
    sx, sy = sx - blur(sx, 120), sy - blur(sy, 120)
    micro = unit(blur(v, 0.6) - blur(v, 3.0))
    mx, my = slopes(micro * 0.16, 1.0)
    rough = 0.84 + 0.05 * (1 - ao) - 0.03 * unit(v) * 0.5 + 0.05 * grn
    alb = set_mean(alb, lumi=0.150)
    print('source roughness', ro.mean(), ro.std())
    save('bark', alb, sx * 1.05 + mx, sy * 1.05 + my, np.clip(rough, 0.6, 0.98), SIZE,
         'Poly Haven bark_brown_02 via npm @dgreenheck/ez-tree 1.1.0, regraded', 'CC0-1.0 (package MIT)', qa=80,
         extra=dict(note='fibres run along V'))
