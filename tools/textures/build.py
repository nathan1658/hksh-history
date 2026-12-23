"""Build the texture library in docs/textures and check it.

    python tools/textures/build.py               everything, at most two processes at a time (about 5 minutes)
    python tools/textures/build.py lime mosaic   only these (names of the scripts next to this file)
    python tools/textures/build.py --check       only check what is there

Needs numpy, scipy, numba, pillow, opencv-python-headless, scikit-image. bark.py also reads the bark scan of the npm package
@dgreenheck/ez-tree 1.1.0 (Poly Haven bark_brown_02, CC0): unpack it with `npm pack @dgreenheck/ez-tree@1.1.0`
and point EZTREE at the package folder. Every generator is seeded; the same versions give the same files.
"""
import glob
import json
import os
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get('TEX_OUT', os.path.join(os.path.dirname(os.path.dirname(HERE)), 'docs', 'textures'))
SURFACES = ['lime', 'render', 'mosaic', 'granite', 'stoneclad', 'concrete', 'asphalt', 'paver', 'turf', 'ground', 'rooftile', 'gravelroof', 'timber', 'bark', 'metal', 'weather']
JOBS = {k: [k] for k in SURFACES}
JOBS.update(leaves=None, foliage=['foliage'], noise=['noise shape detail', 'noise weather', 'noise blue'])
LIMIT = 11e6
# 0.35 ... 0.60 for light materials; dark ones keep their real value
LIGHT = {'lime', 'render', 'mosaic', 'stoneclad', 'concrete', 'timber', 'metal'}


def run(cmd):
    name, *args = cmd.split()
    env = dict(os.environ, NUMBA_NUM_THREADS=os.environ.get('NUMBA_NUM_THREADS', '2'), OMP_NUM_THREADS='2', PYTHONDONTWRITEBYTECODE='1', TEX_OUT=OUT)
    env.setdefault('TEX_TMP', os.path.join(tempfile.gettempdir(), 'hksh-textures'))
    env.setdefault('NUMBA_CACHE_DIR', os.path.join(env['TEX_TMP'], 'numba'))
    t = time.time()
    p = subprocess.run([sys.executable, os.path.join(HERE, name + '.py'), *args], env=env, capture_output=True, text=True)
    print(p.stdout.rstrip(), f'  [{time.time() - t:.0f} s]', flush=True)
    if p.returncode:
        print(p.stderr, flush=True)
        raise SystemExit(f'{cmd} failed')


def build(names):
    os.makedirs(OUT, exist_ok=True)
    first = [c for n in names if JOBS[n] for c in JOBS[n]]
    if 'leaves' in names:
        first += ['leaves broad', 'leaves fine', 'leaves bauhinia', 'leaves hedge']
    with ThreadPoolExecutor(2) as ex:
        list(ex.map(run, first))
    if 'leaves' in names:
        run('leaves atlas')


def manifest():
    """Merge the fragments the generators left behind into manifest.json; entries not rebuilt are kept."""
    path = os.path.join(OUT, 'manifest.json')
    old = json.load(open(path)) if os.path.exists(path) else {}
    parts = os.environ.get('TEX_PARTS') or os.path.join(os.environ.get('TEX_TMP') or os.path.join(tempfile.gettempdir(), 'hksh-textures'), 'parts')
    new = {os.path.basename(f)[:-5]: json.load(open(f)) for f in glob.glob(os.path.join(parts, '*.json'))}
    order = SURFACES + ['leaves', 'grassblades', 'palm', 'noise_shape', 'noise_detail', 'noise_weather', 'noise_blue']
    m = {}
    for k in order:
        e = new.get(k) or old.get(k)
        if e:
            m[k] = dict(e, files=[k + '.webp', k + '_n.webp']) if k in SURFACES else e
    # one entry per line: easy to read and to diff
    with open(path, 'w') as f:
        f.write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in m.items()) + '\n}\n')
    return m


def seam(a):
    """Would a line show where the tile repeats? For every pair of neighbouring rows (then columns) take the step
    averaged along the line, in 8-bit levels: random grain cancels, an edge does not. A cut is an isolated step, while a
    joint or a board edge has a profile of several pixels, so the step is also put in relation to its neighbours.
    Luma only: WebP stores chroma at half resolution and cannot interpolate it across the border, which sharpens the
    last column a little without the content being cut.
    Returns (step at the border, its isolation, largest isolation among inner steps at least half as strong)."""
    import numpy as np
    from scipy.ndimage import gaussian_filter1d
    y = a @ np.array([0.299, 0.587, 0.114], np.float32) * 255
    out = []
    for q in (y, y.T):
        d = np.concatenate([q[1:] - q[:-1], (q[0] - q[-1])[None]])
        c = np.abs(gaussian_filter1d(d, 8, axis=1, mode='wrap')).mean(1)
        near = np.max([np.roll(c, k) for k in (-4, -3, -2, -1, 1, 2, 3, 4)], 0)
        iso = c / np.maximum(near, 1e-3)
        like = iso[:-1][c[:-1] > 0.5 * c[-1]]                      # inner lines of comparable strength
        out.append((float(c[-1]), float(iso[-1]), float(like.max()) if like.size else 1.0))
    return out


def seam_visible(s):
    return any(step > 1.5 and iso > max(1.35, 1.20 * ref) for step, iso, ref in s)


def check():
    import gzip

    import numpy as np
    from PIL import Image
    bad = []
    m = json.load(open(os.path.join(OUT, 'manifest.json')))
    lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    print(f'{"surface":11s} {"m":>4s}  {"kB":>9s}  lum    rough  normal mean     slope rms   border step in 8-bit levels, isolation / largest inside (albedo V U, normal V U)')
    for k in SURFACES:
        A, B = (os.path.join(OUT, k + s) for s in ('.webp', '_n.webp'))
        if not (os.path.exists(A) and os.path.exists(B) and k in m):
            bad.append(k + ' missing')
            continue
        a, b = Image.open(A), Image.open(B)
        if a.size != (1024, 1024) or b.size != (1024, 1024) or a.mode != 'RGB' or b.mode != 'RGB':
            bad.append(f'{k}: {a.size} {a.mode} {b.size} {b.mode}')
        a, b = np.asarray(a, np.float32) / 255, np.asarray(b, np.float32) / 255
        L = float((lin(a) @ np.array([0.2126, 0.7152, 0.0722])).mean())
        s = seam(a) + seam(b)
        if k in LIGHT and not 0.35 <= L <= 0.60:
            bad.append(f'{k}: luminance {L:.3f}')
        if abs(b[..., :2].mean((0, 1)) - 0.5).max() > 0.012:
            bad.append(f'{k}: normal map is tilted {b[..., :2].mean((0, 1))}')
        if seam_visible(s):
            bad.append(f'{k}: visible seam {s}')
        n = b[..., :2] * 2 - 1
        rms = float(np.sqrt((n ** 2 / np.clip(1 - (n ** 2).sum(-1, keepdims=True), .05, 1)).mean()))
        print(f'{k:11s} {m[k]["size_m"]:4.1f} {os.path.getsize(A) // 1024:4d}/{os.path.getsize(B) // 1024:4d}  {L:.3f}  {b[..., 2].mean():.2f}   '
              f'{b[..., 0].mean():.3f} {b[..., 1].mean():.3f}   {rms:.3f}       ' + '  '.join(f'{x:4.1f} {y:.2f}/{z:.2f}' for x, y, z in s))
    def missing(*path):
        if os.path.exists(os.path.join(OUT, *path)):
            return False
        bad.append('/'.join(path) + ' missing')
        return True
    for k, size, mode in (('leaves', (2048, 2048), 'RGBA'), ('leaves_n', (2048, 2048), 'RGB'), ('grassblades', (1024, 512), 'RGBA'), ('palm', (1024, 1024), 'RGBA')):
        if missing(k + '.webp'):
            continue
        im = Image.open(os.path.join(OUT, k + '.webp'))
        if im.size != size or im.mode != mode:
            bad.append(f'{k}: {im.size} {im.mode}')
        if mode == 'RGBA':
            q = np.asarray(im)
            al = q[..., 3] / 255
            print(f'{k:11s} alpha coverage {al.mean():.3f}, half transparent {((al > .05) & (al < .95)).mean():.3f}, darkest colour under alpha 0: '
                  f'{int(q[..., :3][q[..., 3] == 0].max(-1).min())}')
            if k == 'leaves':
                c = [al[y:y + 1024, x:x + 1024].mean() for y in (0, 1024) for x in (0, 1024)]
                print('            per cell (0,0) (1,0) (0,1) (1,1):', ' '.join(f'{v:.3f}' for v in c))
                if min(c) < 0.45 or max(c) > 0.60:
                    bad.append(f'leaves: coverage {c}')
    for f, n in (('cloud_shape_64', 64), ('cloud_detail_32', 32)):
        if missing('noise', f + '.bin.gz'):
            continue
        v = np.frombuffer(gzip.open(os.path.join(OUT, 'noise', f + '.bin.gz')).read(), np.uint8)
        if v.size != n ** 3 * 4:
            bad.append(f'{f}: {v.size} bytes')
            continue
        v = v.reshape(n, n, n, 4).astype(np.float32)
        e = [float(np.abs(np.take(v, 0, x) - np.take(v, -1, x)).mean() / np.abs(np.diff(v, axis=x)).mean()) for x in range(3)]
        print(f'{f}  range {v.min((0, 1, 2)).astype(int)} {v.max((0, 1, 2)).astype(int)}  step across border / inside (z y x) {np.round(e, 2)}')
        if max(e) > 1.3:
            bad.append(f'{f}: does not tile {e}')
    for f, size, mode in (('weather_512.webp', (512, 512), 'RGB'), ('blue_128.png', (128, 128), 'RGBA')):
        if missing('noise', f):
            continue
        im = Image.open(os.path.join(OUT, 'noise', f))
        if im.size != size or im.mode != mode:
            bad.append(f'{f}: {im.size} {im.mode}')
    files = [os.path.join(d, f) for d, _, fs in os.walk(OUT) for f in fs]
    total = sum(map(os.path.getsize, files))
    print(f'{len(files)} files, {total / 1e6:.2f} MB')
    if total > LIMIT:
        bad.append(f'{total / 1e6:.2f} MB is over the limit')
    print('FAILED:\n  ' + '\n  '.join(bad) if bad else 'all checks passed')
    return not bad


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('-')]
    if '--check' not in sys.argv:
        unknown = [a for a in args if a not in JOBS]
        if unknown:
            raise SystemExit(f'unknown: {unknown}; choose from {list(JOBS)}')
        build(args or list(JOBS))
        manifest()
    sys.exit(0 if check() else 1)
