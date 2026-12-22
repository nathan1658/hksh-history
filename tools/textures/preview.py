"""Contact sheet for checking a finished surface: python preview.py out.jpg NAME [zoom crop x y]

left top     2 x 2 repeats, flat colour          right top     2 x 2 repeats, raking sun
left bottom  100 % crop, flat colour             right bottom  100 % crop, raking sun
strip        the surface seen in perspective over ~12 repeats
"""
import os
import sys

import cv2
import numpy as np

from lib import OUT, f32, lin2srgb, load_lin, load_raw


def aces(x):
    return np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)


def shade(alb, nrm, sun=(-0.72, 0.48, 0.34), view=(0.0, 0.0, 1.0), exposure=1.0, sunc=(4.3, 3.9, 3.3), sky=(0.52, 0.62, 0.80)):
    nx, ny = nrm[..., 0] * 2 - 1, nrm[..., 1] * 2 - 1
    nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0.02, 1))
    n = np.stack([nx, ny, nz], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    l = np.array(sun, f32)
    l /= np.linalg.norm(l)
    v = np.asarray(view, f32)
    v = v / np.linalg.norm(v, axis=-1, keepdims=True)
    h = l + v
    h = h / np.linalg.norm(h, axis=-1, keepdims=True)
    nl = np.clip((n * l).sum(-1), 0, 1)
    nv = np.clip((n * v).sum(-1), 0.05, 1)
    nh = np.clip((n * h).sum(-1), 0, 1)
    vh = np.clip((h * v).sum(-1), 0, 1)
    a = np.clip(nrm[..., 2], 0.04, 1) ** 2
    d = a * a / (np.pi * ((nh * nh) * (a * a - 1) + 1) ** 2)
    k = a / 2 + 1e-4
    g = 1 / ((nl * (1 - k) + k) * (nv * (1 - k) + k) * 4)
    f = 0.04 + 0.96 * (1 - vh) ** 5
    up = 0.5 + 0.5 * n[..., 1]
    amb = np.array(sky, f32) * (0.45 + 0.55 * up)[..., None] + np.array([0.20, 0.17, 0.13], f32) * (1 - up)[..., None]
    r = 2 * (n * v).sum(-1, keepdims=True) * n - v
    env = np.array(sky, f32) * (0.35 + 1.1 * np.clip(r[..., 1:2] * 0.7 + 0.45, 0, 1))
    fe = 0.04 + (np.maximum(1 - nrm[..., 2], 0.04) - 0.04) * (1 - nv) ** 5
    c = alb / np.pi * (np.array(sunc, f32) * nl[..., None] + amb * np.pi * 0.42)
    c = c + np.array(sunc, f32) * (d * g * f * nl)[..., None] + env * (fe * (1 - 0.6 * nrm[..., 2]))[..., None]
    return lin2srgb(aces(c * exposure * 1.25))


def persp(alb, nrm, w=1600, h=520, reps=12, sun=(-0.72, 0.48, 0.34), exposure=1.0, fov=0.55):
    """Ground-plane style view of the repeated tile with trilinear-ish filtering."""
    lv = [(alb, nrm)]
    while lv[-1][0].shape[0] > 8:
        a, b = lv[-1]
        s = a.shape[0] // 2
        lv.append((cv2.resize(a, (s, s), interpolation=cv2.INTER_AREA), cv2.resize(b, (s, s), interpolation=cv2.INTER_AREA)))
    yy, xx = np.mgrid[0:h, 0:w].astype(f32)
    t = (yy + 0.5) / h
    z = 1.0 / (0.16 + 0.95 * t)                      # depth
    X = (xx / w - 0.5) * z * reps * fov
    Y = z * reps * 0.36
    n0 = alb.shape[0]
    fp = np.maximum(z * reps * fov / w * n0, 1e-3)   # texels per pixel across
    L = np.clip(np.log2(fp) + 0.35, 0, len(lv) - 1.001)
    ca = np.zeros((h, w, 3), f32)
    cn = np.zeros((h, w, 3), f32)
    for i, (a, b) in enumerate(lv):
        wt = np.clip(1 - np.abs(L - i), 0, 1)
        if wt.max() <= 0:
            continue
        s = a.shape[0]
        mx = np.mod(X * s, s).astype(f32)
        my = np.mod(-Y * s, s).astype(f32)
        pa = np.pad(a, ((0, 2), (0, 2), (0, 0)), mode='wrap')
        pb = np.pad(b, ((0, 2), (0, 2), (0, 0)), mode='wrap')
        ca += cv2.remap(pa, mx, my, cv2.INTER_LINEAR) * wt[..., None]
        cn += cv2.remap(pb, mx, my, cv2.INTER_LINEAR) * wt[..., None]
    v = np.stack([-(xx / w - 0.5) * fov * 1.2, -np.full_like(xx, 0.8), (0.2 + 0.9 * t)], -1)
    return shade(ca, cn, sun=sun, view=v, exposure=exposure)


def load(name):
    d = OUT if os.path.exists(os.path.join(OUT, name + '.webp')) else os.getcwd()
    return load_lin(os.path.join(d, name + '.webp')), load_raw(os.path.join(d, name + '_n.webp'))


def sheet(name, crop=768, cx=128, cy=128, exposure=None):
    a, n = load(name)
    e = exposure or min(0.42 / max(float(a.mean()), 0.05), 5.0) ** 0.30 * 0.86
    lit = shade(a, n, exposure=e)
    flat = lin2srgb(a)
    two = lambda x: cv2.resize(np.tile(x, (2, 2, 1)), (crop, crop), interpolation=cv2.INTER_AREA)
    idx = lambda x: np.roll(np.roll(x, -cy, 0), -cx, 1)[:crop, :crop]
    top = np.concatenate([two(flat), two(lit)], 1)
    bot = np.concatenate([idx(flat), idx(lit)], 1)
    p = persp(a, n, w=crop * 2, h=460, exposure=e)
    return np.concatenate([top, bot, p], 0)


if __name__ == '__main__':
    out, name = sys.argv[1:3]
    kw = dict(zip(('crop', 'cx', 'cy'), map(int, sys.argv[3:6])))
    s = sheet(name, **kw)
    cv2.imwrite(out, (s[..., ::-1] * 255).round().astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
