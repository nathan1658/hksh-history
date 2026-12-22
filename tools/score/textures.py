"""Textures the orchestra cannot write down: air, sub tones, rolls, swells."""
import numpy as np
from scipy.signal import butter, sosfilt

from banks import PAD, bank
from engine import SR, STEP, TAB, db, pan_matrix, slow_noise, smooth_curve, voice
from players import CTRL, rng_for


def _up(c, n):
    """Control-rate curve -> audio rate."""
    return np.interp(np.arange(n) / STEP, np.arange(len(c)), c)


def band_noise(rng, n, lo, hi, order=2):
    pad = SR // 4
    x = rng.standard_normal(n + pad)
    return sosfilt(butter(order, [lo, min(hi, SR * .49)], 'band', fs=SR, output='sos'), x)[pad:]


def air(buf, t0, t1, dyn, lo, hi, seed, gain=-16., bands=7):
    """Moving air: neighbouring noise bands breathing independently left and right."""
    r = rng_for('air', seed)
    n = int((t1 - t0) * SR)
    K = n // STEP + 2
    lev = smooth_curve(dyn, t0 + np.arange(K) / CTRL)
    edges = np.geomspace(lo, hi, bands + 1)
    out = np.zeros((n, 2))
    for a, b in zip(edges[:-1], edges[1:]):
        common = slow_noise(r, K, .16)
        for ch in (0, 1):
            y = band_noise(r, n, a, b)
            y /= np.sqrt((y ** 2).mean()) + 1e-9
            m = db(3.2 * common + 2.6 * slow_noise(r, K, .23))
            out[:, ch] += y * _up(m * lev, n) * (lo / a) ** .6
    out *= db(gain) * .1
    s = int(t0 * SR)
    e = min(len(buf), s + n)
    buf[s:e] += out[:e - s].astype(np.float32)


def sub(buf, notes, attack, gain=0.):
    """Felt rather than heard: sine with a breath of second and third harmonic."""
    for t, dur, m, v in notes:
        n = int((dur + .1) * SR)
        x = np.arange(n) / SR
        f = 440 * 2 ** ((m - 69) / 12)
        glide = 1 + .035 * np.exp(-x / .05) * (attack < .05)
        ph = 2 * np.pi * np.cumsum(f * glide) / SR
        up = np.sin(np.clip(x / attack, 0, 1) * np.pi / 2) ** 2
        dn = np.cos(np.clip(x / dur, 0, 1) * np.pi / 2) ** (2.2 if attack < .05 else 1.4)
        y = (np.sin(ph) + .30 * np.sin(2 * ph + .4) + .10 * np.sin(3 * ph + 1)) * up * dn * v * .11 * db(gain)
        s = int(round(t * SR))
        e = min(len(buf), s + n)
        buf[s:e] += y[:e - s, None].astype(np.float32)


def roll(buf, name, t0, t1, m, dyn, seed, rate=15.5, gain=-5., DR=30., pan=.1, width=.7, damp=.22, ring=.05):
    """Kettledrum roll made of individual strokes that keep re-exciting the head."""
    r = rng_for('roll', seed)
    zs = bank(name)['layers'][0]
    near = sorted(zs, key=lambda z: abs(z['root'] - m))[:2]
    t, i = t0, 0
    while t < t1:
        d = float(smooth_curve(dyn, np.array([t]))[0])
        z = near[0]
        last = t1 - t < 1.6 / rate
        keep = ring if last else min(r.uniform(.42, .62), t1 - t + ring)      # hands on the skin at t1
        rel = damp
        K = int((keep + rel) * CTRL) + 2
        tt = np.arange(K) / CTRL
        env = np.where(tt < keep, 1.0, np.exp(-(tt - keep) / (rel / 4.5)))
        env[-1] = 0
        # soft strokes start inside the attack transient: no machine-gun clicks
        skip = (1 - min(1, d + .1)) * .012 * z['sr']
        amp = env * db(-DR * (1 - d) + r.normal(0, .8) + (.6 if i % 2 else 0) + gain)
        amp[:3] *= np.linspace(0, 1, 3)
        cut = np.full(K, float(np.clip(700 * 2 ** (d * 4.2), 500, 16000)))
        ratio = np.full(K, z['sr'] / SR * 2 ** ((m - z['root'] + r.normal(0, .02)) / 12))
        voice(buf, int(round((t - z['att']) * SR)), z['x'], float(PAD + skip), ratio, amp, cut, 0., 0.,
              *pan_matrix(pan + (.04 if i % 2 else -.04), width), np.zeros(K), TAB)
        t += (1 / rate) * r.uniform(.9, 1.1)
        i += 1


def cymswell(buf, t0, t1, dyn, seed, gain=-6., tail=1.1, DR=36.):
    """Suspended cymbal roll: the brightness follows the crescendo."""
    r = rng_for('cym', seed)
    z = bank('cymroll')['layers'][0][0]
    for k, (pan, tr) in enumerate(((-.35, 0.), (.4, -2.3))):
        K = int((t1 - t0 + tail) * CTRL) + 2
        tt = t0 + np.arange(K) / CTRL
        d = smooth_curve(dyn, tt)
        env = np.where(tt < t1, 1.0, np.exp(-(tt - t1) / (tail / 4.5)))
        env[-1] = 0
        env[:40] *= np.linspace(0, 1, 40)
        amp = env * db(-DR * (1 - d) + .8 * slow_noise(r, K, 2.0) + gain) * .75
        cut = np.clip(1500 * 2 ** (d * 3.6), 800, 18000)
        ratio = np.full(K, z['sr'] / SR * 2 ** (tr / 12))
        voice(buf, int(t0 * SR), z['x'], float(PAD + r.uniform(0, 2) * z['sr']), ratio, amp, cut, z['l0'], z['l1'],
              *pan_matrix(pan, .6), np.zeros(K), TAB)


def riser(buf, t0, t1, seed, gain=-15.):
    """Wind through the scaffold: noise bands that climb two octaves and stop dead."""
    r = rng_for('riser', seed)
    n = int((t1 - t0) * SR)
    x = np.linspace(0, 1, n)
    out = np.zeros((n, 2))
    grid = np.geomspace(260, 6500, 15)
    centre = np.log2(300) + x ** 1.3 * 4.0
    for a, b in zip(grid[:-1], grid[1:]):
        w = np.exp(-.5 * ((np.log2(np.sqrt(a * b)) - centre) / .75) ** 2)
        for ch in (0, 1):
            y = band_noise(r, n, a, b)
            out[:, ch] += y / (np.sqrt((y ** 2).mean()) + 1e-9) * w
    out *= (x ** 2.2)[:, None] * db(gain) * .1
    out[-480:] *= np.linspace(1, 0, 480)[:, None]
    s = int(t0 * SR)
    buf[s:s + n] += out.astype(np.float32)


def marktree(buf, t0, t1, seed, level=.5, lo=1900., hi=9200., n=34, pan=(-.8, .8), up=False):
    """Bar chimes brushed once: free-free bars, each with four inharmonic modes. The glass going on."""
    r = rng_for('mark', seed)
    f = np.geomspace(hi, lo, n) * (1 + r.normal(0, .006, n))
    f = f[::-1] if up else f
    ts = t0 + (t1 - t0) * np.linspace(0, 1, n) ** 1.15 + r.normal(0, .012, n)
    for i in range(n):
        L = int(2.6 * SR)
        x = np.arange(L) / SR
        y = np.zeros(L)
        for q, a, T in ((1, 1, 1.5), (2.756, .42, .7), (5.404, .16, .3)):
            fq = f[i] * q
            if fq < 17000:
                y += a * np.sin(2 * np.pi * fq * x + r.uniform(0, 6.3)) * np.exp(-x * 6.9 / (T * (3000 / f[i]) ** .3))
        y[:24] *= np.linspace(0, 1, 24)
        y[-2000:] *= np.linspace(1, 0, 2000)
        y *= level * .012 * db(r.normal(0, 2.0)) * np.sin(np.pi * (i + 1.5) / (n + 2)) ** .4
        gl, _, _, gr = pan_matrix(pan[0] + (pan[1] - pan[0]) * i / (n - 1), 1.0)
        s = int(ts[i] * SR)
        e = min(len(buf), s + L)
        buf[s:e, 0] += (y * gl)[:e - s].astype(np.float32)
        buf[s:e, 1] += (y * gr)[:e - s].astype(np.float32)
