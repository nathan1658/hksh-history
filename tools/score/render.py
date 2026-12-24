"""Render the score to dry stems.

    python render.py [part/of]        e.g. 0/2 and 1/2 in two processes

Every player call is cached under a hash of its arguments and of the player
source code, so changing one bar only re-renders that bar's calls.
"""
import hashlib
import inspect
import os
import pickle
import sys
import time

import numpy as np

import composition
import engine
import players
import textures
from banks import VERSION, WORK
from engine import SR

N = int(composition.LENGTH * SR)
CALLS = os.path.join(WORK, 'calls')


def fingerprint(fn, a, k):
    src = {'players': players, 'textures': textures}[fn.__module__]
    helpers = {'sustain': ('rank_zones', '_join'), 'shots': ('rank_zones',), 'bars': ('rank_zones',), 'piano': ('_vel_layer',)}
    code = inspect.getsource(fn) + ''.join(inspect.getsource(getattr(src, h)) for h in helpers.get(fn.__name__, ()))
    code += inspect.getsource(engine.voice.py_func if hasattr(engine.voice, 'py_func') else engine.voice)
    return hashlib.sha1((VERSION + code + repr((a, sorted(k.items())))).encode()).hexdigest()[:20]


def jobs():
    s = composition.build()
    return [(stem, i, fn, a, k, os.path.join(CALLS, fingerprint(fn, a, k) + '.npy'))
            for stem, calls in s.stems.items() for i, (fn, a, k) in enumerate(calls)]


def run(part=0, of=1):
    os.makedirs(CALLS, exist_ok=True)
    todo = [j for j in jobs()[part::of] if not os.path.exists(j[5])]
    buf = np.zeros((N, 2), np.float32)
    t0 = time.time()
    for stem, i, fn, a, k, path in todo:
        fn(buf, *a, **k)
        # crop to the part that sounds
        m = np.abs(buf[:N // 4096 * 4096]).reshape(-1, 4096, 2).max((1, 2))
        w = np.nonzero(m > 1e-7)[0]
        if len(w) == 0:
            lo, hi = 0, 1
        else:
            lo, hi = w[0] * 4096, min(N, (w[-1] + 2) * 4096)
        if not np.isfinite(buf[lo:hi]).all():
            raise RuntimeError('bad samples in %s call %d (%s)' % (stem, i, fn.__name__))
        with open(path + '.tmp%d' % part, 'wb') as f:
            pickle.dump((lo, buf[lo:hi].copy()), f, protocol=4)
        os.replace(path + '.tmp%d' % part, path)
        buf[lo:hi] = 0
        buf[N // 4096 * 4096:] = 0
    print('rendered %d calls in %.1f s' % (len(todo), time.time() - t0))


def stem(name, only=None):
    out = np.zeros((N, 2), np.float32)
    for st, i, fn, a, k, path in jobs():
        if st == name and (only is None or only(i, fn, a, k)):
            with open(path, 'rb') as f:
                lo, x = pickle.load(f)
            out[lo:lo + len(x)] += x[:N - lo]
    return out


if __name__ == '__main__':
    p, of = map(int, (sys.argv[1] if len(sys.argv) > 1 else '0/1').split('/'))
    run(p, of)
