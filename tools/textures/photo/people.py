"""Faces, worn cloth and hair for the people of the model (people.json), as detail to multiply a colour with.

    python tools/textures/photo/people.py [faces_men faces_women cloth hair]

Nothing of the colour of a photograph is kept as such: a sheet says by how much each spot is lighter, darker or redder
than the skin, cloth or hair round it. NEUTRAL means no change, so skins and clothes keep the colours of the wardrobe.
Faces are moved until pupils, nose and mouth lie where the heads of people.js have them; faces.json holds where they
are in the photographs (pupils, foot of the nose, mouth, brows, found with landmarks.swift on macOS).
"""
import json
import os
import sys

PHOTOS = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(PHOTOS))
from lib import *  # noqa: E402,F403

NEUTRAL, C = .4, N // 4
EYE, NOSE, MOUTH, SIDE = .1182, .0655, .0462, .0312  # heights above the chin and half the distance of the pupils, in metres
SPAN = .16  # a tile shows a face from the chin up and as far to either side
# corners of the cloth in each tile, in 275ths: top left, top right, bottom right, bottom left (x only)
QUADS = [(24, 250, 252, 22), (12, 262, 262, 12), (12, 236, 236, 12), (12, 262, 262, 12), (12, 260, 260, 12), (15, 250, 250, 15), (20, 250, 250, 20), (12, 262, 262, 12),
         (76, 226, 150, 50), (72, 222, 188, 58), (40, 165, 150, 52), (62, 222, 192, 74), (66, 238, 195, 56), (82, 205, 190, 45), (30, 240, 270, 4), (45, 235, 240, 40)]


def sheet(name):
    return srgb2lin(np.asarray(Image.open(os.path.join(PHOTOS, name + '.jpg')).convert('RGB'), f32) / 255)


def filled(a, m, s):
    """Blur that only listens to what the mask lets through."""
    return cv2.GaussianBlur(a * m[..., None], (0, 0), s) / np.maximum(cv2.GaussianBlur(m, (0, 0), s), 1e-4)[..., None]


def write(name, ratio, quality=88):
    im = Image.fromarray((lin2srgb(np.clip(ratio * NEUTRAL, 0, 1)) * 255 + .5).astype('u1'))
    im.save(os.path.join(OUT, name + '.webp'), quality=quality, method=6)
    print(name, 'mean', ratio.mean((0, 1)).round(3), os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024, 'KB')


def faces(name):
    a, spots = sheet(name), json.load(open(os.path.join(PHOTOS, 'faces.json')))[name]
    t, out, big = a.shape[0] / 4, np.ones((N, N, 3), f32), 3 * C
    yy, xx = (np.mgrid[0:big, 0:big].astype(f32) + .5) / big
    y, z = (xx - .5) * SPAN, (1 - yy) * SPAN
    for i, (lx, ly, rx, ry, _nose, mx, my, *_brows) in enumerate(spots):
        ey = (ly + ry) / 2
        k = (my - ey) / (EYE - MOUTH)
        ny = ey + (my - ey) * .665  # the foot of the nose; Vision puts it at the tip
        u = (lx + rx) / 2 + y / SIDE * (rx - lx) / 2 + (mx - (lx + rx) / 2) * np.clip((EYE - z) / (EYE - MOUTH), 0, 1.3)
        v = np.where(z > EYE, ey - (z - EYE) * k, np.where(z > NOSE, ey + (EYE - z) / (EYE - NOSE) * (ny - ey), np.where(z > MOUTH, ny + (NOSE - z) / (NOSE - MOUTH) * (my - ny), my + (MOUTH - z) * k)))
        j, q = divmod(i, 4)
        f = cv2.remap(a, ((q + u) * t - .5).astype(f32), ((j + v) * t - .5).astype(f32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
        cheek = (np.abs(np.abs(y) - .034) < .010) & (np.abs(z - .086) < .014)
        skin = np.median(f[cheek], 0)
        r = np.clip(f / skin, .02, 2.4)
        # only the face itself: inside the tile, round below and broad across the brows, without the dark background beside the jaw
        oval = np.where(z > .088, (np.abs(y / .068) ** 4 + ((z - .088) / .068) ** 4) ** .25, np.hypot(y / .068, (z - .088) / .085))
        m = ((u > .015) & (u < .985) & (v > .015) & (v < .985) & (oval < 1) & ~((oval > .72) & (z < .10) & (lum(r) < .5))).astype(f32)
        m = cv2.erode(m, np.ones((9, 9), 'u1'))
        soft = np.clip(cv2.GaussianBlur(m, (0, 0), big / 34) * 2 - 1, 0, 1)[..., None]
        broad = filled(r, m, big / 7)
        r = r / (broad / broad[cheek].mean(0)) ** .45  # half of the broad shade goes, the light of the model has its own
        r = 1 + (r - 1) * soft
        out[j * C:j * C + C, q * C:q * C + C] = cv2.resize(r, (C, C), interpolation=cv2.INTER_AREA)
    write(name, out)


def cloth(name):
    a = lum(sheet(name))
    t, out, big = a.shape[0] / 4, np.ones((N, N), f32), 2 * C
    yy, xx = (np.mgrid[0:big, 0:big].astype(f32) + .5) / big
    for i, (tl, tr, br, bl) in enumerate(QUADS):
        j, q = divmod(i, 4)
        lo, hi = (tl + (bl - tl) * yy) / 275, (tr + (br - tr) * yy) / 275
        f = cv2.remap(a, ((q + lo + (hi - lo) * xx) * t - .5).astype(f32), ((j + .012 + yy * .976) * t - .5).astype(f32), cv2.INTER_CUBIC)
        g = np.log(np.maximum(f, .01))
        g = g - cv2.GaussianBlur(g, (0, 0), big / (5 if i % 8 not in (6,) else 4), borderType=cv2.BORDER_REFLECT)  # the rounding of the body is not the business of the photograph
        g = g / np.percentile(np.abs(g), 97) * .52
        g = g * np.clip(np.minimum(xx, 1 - xx) / .09, 0, 1) * np.clip(np.minimum(yy, 1 - yy) / .05, 0, 1)
        r = np.exp(g)
        out[j * C:j * C + C, q * C:q * C + C] = cv2.resize(r / r.mean(), (C, C), interpolation=cv2.INTER_AREA)
    write(name, np.repeat(out[..., None], 3, 2))


def hair(name):
    a = lum(sheet(name))
    t, out, H = a.shape[0] // 2, np.ones((N, N), f32), N // 2
    for i in range(4):
        j, q = divmod(i, 2)
        f = cv2.resize(a[j * t + 6:j * t + t - 6, q * t + 6:q * t + t - 6], (H, H), interpolation=cv2.INTER_AREA) + .004
        f = f / cv2.GaussianBlur(f, (0, 0), H / 5, borderType=cv2.BORDER_REFLECT)
        out[j * H:j * H + H, q * H:q * H + H] = np.clip(f / f.mean(), .1, 2.45)
    write(name, np.repeat(out[..., None], 3, 2), 62)


if __name__ == '__main__':
    for n in sys.argv[1:] or ['faces_men', 'faces_women', 'cloth', 'hair']:
        (cloth if n == 'cloth' else hair if n == 'hair' else faces)(n)
