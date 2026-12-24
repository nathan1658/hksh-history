"""Turn the photographs made by generate.mjs into the surfaces of docs/textures.

    python tools/textures/photo/convert.py [name ...]      then: python tools/textures/build.py --check

Each picture (NAME.jpg next to this file) is straightened to the joints the model expects, freed of uneven light, made to
repeat without a seam, and brought to the mean colour of the surface it takes over, so that every tint in the model
stays right. Relief and roughness are read out of the light and dark of the photograph. What was procedural before is
listed in build.py; the weather masks still are.
"""
import json
import os
import sys

PHOTOS = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(PHOTOS))
from lib import *  # noqa: E402,F403

M = 2 * N
OLD = json.load(open(os.path.join(PHOTOS, 'targets.json')))  # size, mean colour, roughness and slope of the surfaces before
# joints: (across, down) equal fields with a joint on the border of the frame; flat: how much uneven light is taken out;
# times: how often a photograph that shows less ground than the surface has to be laid side by side;
# relief: slope compared with the surface before; gain: more contrast than the photograph has; wrap: how the edges are joined
SET = {
    'lime': dict(flat=.75, relief=1.1), 'render': dict(flat=.9, relief=1.2, gain=1.5), 'mosaic': dict(tiles=(8, 8), lay='grid', n=24),
    'granite': dict(joints=(0, 8), flat=.45, relief=1.15, wrap='x'), 'stoneclad': dict(flat=.85, relief=1, slabs=(2, 4)),
    'concrete': dict(joints=(2, 2), flat=.6, relief=1.1), 'asphalt': dict(flat=.8, relief=1, times=2),
    'paver': dict(tiles=(4, 8), lay='herringbone', n=16), 'turf': dict(flat=.85, relief=1, times=4), 'ground': dict(flat=.8, relief=1, times=3),
    'rooftile': dict(joints=(10, 0), flat=.5, relief=1), 'gravelroof': dict(flat=.8, relief=1, times=2),
    'timber': dict(joints=(12, 0), flat=.6, relief=1.1, wrap='y'), 'bark': dict(flat=.7, relief=1), 'metal': dict(flat=.95, relief=1, gain=1.2),
}


def straighten(a, n, axis):
    """Move the n + 1 dark joints that run across an axis onto equal distances. Each is looked for near its place."""
    if not n:
        return a
    a = np.moveaxis(a, axis, 0)
    L = a.shape[0]
    p = lum(a).mean(1)
    p = ndi.gaussian_filter1d(p, 2) - ndi.gaussian_filter1d(p, L / n / 5)
    at = [0.0]
    for i in range(1, n):
        c, r = L * i / n, L / n * .22
        k = np.arange(int(c - r), int(c + r))
        at.append(float(k[np.argmin(p[k] + .02 * p.std() * np.abs(k - c) / r)]) + .5)
    at.append(float(L))
    y = np.interp((np.arange(M) + .5) / M * n, np.arange(n + 1), at) - .5
    x = (np.arange(M) + .5) * a.shape[1] / M - .5
    my, mx = np.meshgrid(y.astype(f32), x.astype(f32), indexing='ij')
    return np.moveaxis(cv2.remap(a, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT), 0, axis)


def even(a, k):
    """Take k of the broad light and dark out, so that the repeat does not show."""
    b = cv2.GaussianBlur(a, (0, 0), a.shape[0] / 9, borderType=cv2.BORDER_REFLECT)
    return a * (b.mean((0, 1)) / np.maximum(b, 1e-3)) ** k


def join(a, axis, band=.16):
    """Lay the picture over itself shifted by half and cut from one to the other along the line where they differ least."""
    a = np.moveaxis(a, axis, 1)
    h, w = a.shape[:2]
    b, m = np.roll(a, w // 2, 1), int(w * band)
    t = np.zeros((h, w), f32)
    for side in (0, 1):
        s = slice(0, m) if side == 0 else slice(w - m, w)
        e = cv2.GaussianBlur(((a[:, s] - b[:, s]) ** 2).sum(-1), (0, 0), 3)
        e += e.mean() * .15 * (np.linspace(-1, 1, m) ** 2)[None]
        c = e.copy()
        for y in range(1, h):
            q = np.pad(c[y - 1], 2, constant_values=1e9)
            c[y] += np.min([q[i:i + m] for i in range(5)], 0)
        x = int(np.argmin(c[-1]))
        cut = np.zeros(h, int)
        for y in range(h - 1, -1, -1):
            cut[y] = x
            if y:
                lo = max(0, x - 2)
                x = lo + int(np.argmin(c[y - 1, lo:x + 3]))
        X = np.arange(m)[None]
        t[:, s] = np.clip((X - cut[:, None]) / 6 + .5, 0, 1) if side == 0 else np.clip((cut[:, None] - X) / 6 + .5, 0, 1)
    t[:, m:w - m] = 1
    return np.moveaxis(b + (a - b) * t[..., None], 1, axis)


def lay(a, o):
    """Take the single tiles or bricks out of the photograph and lay them anew on exact lines, never twice alike side by side."""
    nx, ny = o['tiles']
    a = straighten(straighten(a, nx, 1), ny, 0)
    w, h = M // nx, M // ny
    bits = [a[j * h:(j + 1) * h, i * w:(i + 1) * w] for j in range(ny) for i in range(nx)]
    rng, n = np.random.default_rng(7), o['n']
    c = M // n * n
    u = c // n
    out = np.zeros((c, c, 3), f32)

    def put(x, y, bw, bh, turn=0):
        q = bits[rng.integers(len(bits))]
        if turn:
            q = np.rot90(q)
        elif rng.random() < .5:
            q = q[:, ::-1]
        q = cv2.resize(np.ascontiguousarray(q), (bw * u, bh * u), interpolation=cv2.INTER_AREA)
        ys, xs = np.arange(y * u, (y + bh) * u) % c, np.arange(x * u, (x + bw) * u) % c
        out[np.ix_(ys, xs)] = q

    for y in range(n):
        for x in range(n):
            if o['lay'] == 'grid':
                put(x, y, 1, 1)
            elif (x - y) % 4 == 0:
                put(x, y, 2, 1)
            elif (x - y) % 4 == 3:
                put(x, y, 1, 2, 1)
    return resize(out, M)


def often(a, n):
    """Lay a repeating picture n by n times, patches of it turned and shifted, so that no row of equal leaves shows."""
    small = resize(a, M // n)
    b = np.tile(small, (n, n, 1))
    for i in range(3):
        q = roll2(np.tile(np.rot90(small, i + 1), (n, n, 1)), 131 * (i + 1), 211 * (i + 1))
        t = sstep(-.04, .04, blur(spec(b.shape[0], 2.5, 2, 3 * n, 40 + i), 2) - .35)
        b = mix(b, q, t)
    return resize(b, M)


def convert(name):
    o, t = SET[name], OLD[name]
    im = np.asarray(Image.open(os.path.join(PHOTOS, name + '.jpg')).convert('RGB'), f32) / 255
    e = round(im.shape[0] * .004)  # the outermost pixels are often a little off
    a = srgb2lin(im[e:-e, e:-e])
    if 'tiles' in o:
        a = lay(a, o)
    else:
        a = cv2.resize(a, (M, M), interpolation=cv2.INTER_CUBIC)
        if 'joints' in o:
            a = straighten(straighten(a, o['joints'][0], 1), o['joints'][1], 0)
        a = even(np.clip(a, .002, 1), o['flat'])
        for ax in o.get('wrap', 'xy'):
            a = join(a, 'yx'.index(ax))
        if 'times' in o:
            a = often(a, o['times'])
    a = np.clip(a, .002, 1)
    if o.get('gain'):
        a = np.clip(a.mean((0, 1)) * (a / a.mean((0, 1))) ** o['gain'], .002, 1)
    if 'slabs' in o:  # fine open joints between slabs of slightly different tone
        nx, ny = o['slabs']
        yy, xx = (np.mgrid[0:M, 0:M] + .5) / M
        tone = np.random.default_rng(3).uniform(.93, 1.07, (ny, nx))[(yy * ny).astype(int), (xx * nx).astype(int)]
        d = np.minimum(np.abs((xx * nx + .5) % 1 - .5) / nx, np.abs((yy * ny + .5) % 1 - .5) / ny) * t['size_m']
        a = a * tone[..., None].astype(f32) * (1 - .82 * (1 - sstep(.002, .0045, d)))[..., None].astype(f32)
    # relief: what is darker than its surroundings lies lower, at every size from grain to joint
    v = np.log(lum(a) + .02)
    hgt = sum(k * (blur(v, s) - blur(v, s * 3)) * s for s, k in ((1.2, 1), (3, 1), (7, .8), (16, .5)))
    gx, gy = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)), (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0))
    lim = np.percentile(np.hypot(gx, gy), 99.5)
    k = np.minimum(1, lim / np.maximum(np.hypot(gx, gy), 1e-9))
    gx, gy = gx * k, gy * k
    sx, sy = down(np.stack([-gx, gy], -1).astype(f32)).transpose(2, 0, 1)
    k = t['slope'] * o.get('relief', 1) / np.sqrt((sx ** 2 + sy ** 2).mean() / 2)
    sx, sy = (sx - sx.mean()) * k, (sy - sy.mean()) * k
    r = np.clip(t['mean_roughness'] - .10 * down(unit(blur(v, 1) - blur(v, 40)).astype(f32)) * (.5 if name in ('mosaic', 'metal') else .35), .08, .98)
    a = a * (np.array(t['mean_albedo'], f32) / a.mean((0, 1)))
    a = np.where(a > .8, .8 + (a - .8) * .4, a)
    save(name, a, sx, sy, r + t['mean_roughness'] - r.mean(), t['size_m'], 'photograph generated with OpenAI gpt-image through Codex, prompt in tools/textures/photo/prompts.json', 'generated for this project', qa=76, qn=91,
         extra={'note': t['note']} if t.get('note') else None)


def rooms(name):
    """Sixteen rooms on a sheet (rooms.json): the lines between them are cut away."""
    im = Image.open(os.path.join(PHOTOS, name + '.jpg')).convert('RGB')
    w, c = im.width / 4, N // 4
    out = Image.new('RGB', (N, N))
    for i in range(16):
        x, y = i % 4, i // 4
        out.paste(im.resize((c, c), Image.LANCZOS, (x * w + 3, y * w + 3, (x + 1) * w - 3, (y + 1) * w - 3)), (x * c, y * c))
    out.save(os.path.join(OUT, name + '.webp'), quality=78, method=6)


if __name__ == '__main__':
    import build
    for n in sys.argv[1:] or [*SET, 'rooms_home', 'rooms_old', 'rooms_ward', 'rooms_shop']:
        (rooms if n.startswith('rooms') else convert)(n)
    build.manifest()
