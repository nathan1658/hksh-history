"""Sound design: five loopable beds and five one-shots, all synthesised.

    python ambience.py [name ...]      -> $SCORE_WORK/out/<name>.wav

The beds are circular by construction: noise is built on the FFT grid of the
whole loop, modulators run in whole cycles, events wrap around the end and the
reverbs are circular convolutions. There is no crossfade and no seam to hide.
"""
import os
import sys

import numpy as np
from numba import njit
from scipy.signal import butter, fftconvolve, sosfilt

from banks import WORK
from engine import SR, db
from players import rng_for

OUT = os.path.join(WORK, 'out')


# ----------------------------------------------------------------- circular kit
def seconds(s):
    return int(round(s * SR))


def spectrum(points):
    """Amplitude curve through (Hz, dB) points, log-frequency interpolation."""
    f, g = np.log([p[0] for p in points]), [p[1] for p in points]
    return lambda x: db(np.interp(np.log(np.maximum(x, 1)), f, g)) * (x > 15)


def noise(r, n, points):
    """Periodic noise with the given spectrum, unit RMS."""
    f = np.fft.rfftfreq(n, 1 / SR)
    x = np.fft.irfft((r.standard_normal(len(f)) + 1j * r.standard_normal(len(f))) * spectrum(points)(f), n)
    return x / x.std()


def pair(r, n, points, common=.45):
    """Stereo noise with a shared part, so that it survives a mono speaker."""
    c = noise(r, n, points)
    return np.stack([np.sqrt(common) * c + np.sqrt(1 - common) * noise(r, n, points) for _ in (0, 1)], 1)


def wander(r, n, slow=1, fast=9, tilt=.7):
    """Smooth random curve, whole cycles only, roughly -1..1."""
    t = np.arange(0, n + 64, 64) / n                         # n is a multiple of 64
    y = sum(k ** -tilt * np.sin(2 * np.pi * (k * t + r.uniform())) for k in range(slow, fast + 1))
    y /= np.abs(y).max()
    return np.interp(np.arange(n) / n, t, y)


def place(buf, x, t, pan=0., g=1.):
    """Add a mono event at time t; what runs over the end comes in at the start."""
    n = len(buf)
    th = (pan + 1) * np.pi / 4
    i = (int(t * SR) + np.arange(len(x))) % n
    np.add.at(buf[:, 0], i, x * g * np.cos(th) * 1.414)
    np.add.at(buf[:, 1], i, x * g * np.sin(th) * 1.414)


def space(x, r, rt=1.4, pre=.02, wet=-10., points=((60, -12), (200, 0), (1500, 0), (5000, -12), (12000, -30)), echoes=()):
    """Circular outdoor reverb: diffuse tail plus a few discrete reflections."""
    n = len(x)
    L = min(n, int((rt * 1.5 + pre) * SR))
    t = np.arange(L) / SR
    out = np.array(x, float)
    X = [np.fft.rfft(x[:, c]) for c in (0, 1)]
    f = np.fft.rfftfreq(n, 1 / SR)
    for o in (0, 1):
        y = 0
        for c in (0, 1):
            h = np.zeros(n)
            h[:L] = r.standard_normal(L) * 10 ** (-3 * t / rt) * (1 - np.exp(-t / .03))
            h = np.roll(h, int(pre * SR))
            h /= np.sqrt((h ** 2).sum())
            for d, g, side in echoes:
                h[int((d + (.011 if side == o else 0)) * SR) % n] += db(g) * (1.2 if side == o else .7)
            y = y + X[c] * np.fft.rfft(h) * (.8 if c == o else .5)
        out[:, o] += np.fft.irfft(y * spectrum(points)(f), n) * db(wet)
    return out


def far(x, cut):
    """Distance: air and foliage take the top."""
    return sosfilt(butter(2, cut, fs=SR, output='sos'), x)


def centred(x, fc=130):
    """Keep the lows in the middle: high-pass the side signal."""
    m, s = x.mean(1), .5 * (x[:, 0] - x[:, 1])
    s = sosfilt(butter(1, fc, 'high', fs=SR, output='sos'), s)
    return np.stack([m + s, m - s], 1)


# ------------------------------------------------------------------------ birds
def whistle(segs, r, breath=.02):
    """segs: (seconds, Hz from, Hz to, level, [warble Hz, warble cents, bend])."""
    out = []
    ph = 0.
    for s in segs:
        d, f0, f1, a = s[:4]
        w, wd, bend = (list(s[4:]) + [0, 0, 1.])[:3] if len(s) > 4 else (0, 0, 1.)
        n = int(d * SR)
        x = np.linspace(0, 1, n)
        f = f0 * (f1 / f0) ** (x ** bend)
        f = f * 2 ** (wd / 1200 * np.sin(2 * np.pi * w * x * d))
        p = ph + 2 * np.pi * np.cumsum(f) / SR
        ph = p[-1] if n else ph
        at = min(.25, .012 / d)
        env = np.clip(x / at, 0, 1) * np.clip((1 - x) / .35, 0, 1) ** .7
        env = np.sin(env * np.pi / 2) ** 2
        y = np.sin(p) + .05 * np.sin(2 * p) + .015 * np.sin(3 * p) + breath * r.standard_normal(n)
        out.append(y * env * a)
    return np.concatenate(out)


REST = lambda d: (d, 100, 100, 0.)


def bulbul(r):                       # red-whiskered bulbul, three liquid notes
    k = r.uniform(.94, 1.06)
    return whistle([(.10, 2500 * k, 2850 * k, .8), REST(.035), (.085, 2150 * k, 2450 * k, .6), REST(.03), (.19, 3150 * k, 2250 * k, 1., 0, 0, 1.6)], r)


def robin(r):                        # oriental magpie-robin, a short improvised phrase
    segs = []
    f = r.uniform(2300, 2800)
    for i in range(r.integers(5, 8)):
        g = np.clip(f * 2 ** (r.uniform(-7, 8) / 12), 2000, 4600)
        d = r.uniform(.09, .30)
        segs += [(d, f, g, r.uniform(.5, 1.), r.choice([0, 0, 28]), 60, r.uniform(.5, 2)), REST(r.uniform(.03, .11))]
        f = np.clip(g * 2 ** (r.uniform(-5, 5) / 12), 2000, 4600)
    return whistle(segs, r)


def koel(r, n=4):                    # asian koel, rising calls of a Hong Kong spring morning
    segs = []
    for i in range(n):
        k = 1.045 ** i
        segs += [(.16, 820 * k, 960 * k, .45 + .1 * i), (.36, 1020 * k, 1480 * k, .75 + .08 * i, 0, 0, 1.5), REST(.62 - .04 * i)]
    return whistle(segs, r, .01)


def dove(r):                         # spotted dove: coo, coo, crrroo
    k = r.uniform(.95, 1.05)
    return whistle([(.20, 560 * k, 600 * k, .6), REST(.12), (.22, 570 * k, 610 * k, .7), REST(.10), (.62, 640 * k, 575 * k, 1., 24, 45)], r, .03)


def tick(r):
    f = r.uniform(4300, 6200)
    return whistle([(.035, f, f * .8, 1.), REST(.07)] * int(r.integers(1, 4)), r)


# --------------------------------------------------------------------- insects
def cricket(r, n, f0, chirps, pulses=3, rate=31., level=1.):
    """Circular song of one animal: `chirps` groups of `pulses` wing strokes per loop."""
    out = np.zeros(n)
    grid = np.arange(chirps) / chirps + r.normal(0, .06 / chirps, chirps)
    breath = 1 + .35 * np.sin(2 * np.pi * (np.arange(chirps) / chirps * r.integers(1, 4) + r.uniform()))
    m = int(.019 * SR)
    x = np.arange(m) / SR
    for c, g in zip(grid, breath):
        for k in range(pulses):
            f = f0 * r.uniform(.996, 1.004)
            y = np.sin(2 * np.pi * f * x * (1 - .012 * x / x[-1])) * np.sin(np.pi * np.arange(m) / m) ** 1.3 * (.6 + .4 * k / max(1, pulses - 1))
            i = (int(c * n) + int(k * SR / rate) + np.arange(m)) % n
            out[i] += y * g
    return out * level


def trill(r, n, f0, rate, level=1.):
    """Continuous tree-cricket trill, whole cycles in the loop."""
    t = np.arange(n) / n
    L = n / SR
    fr = round(f0 * L)
    rt = round(rate * L)
    drift = .9 * np.sin(2 * np.pi * (t * 2 + r.uniform())) + .5 * np.sin(2 * np.pi * (t * 5 + r.uniform()))
    am = (.5 + .5 * np.sin(2 * np.pi * rt * t + .35 * np.sin(2 * np.pi * (3 * t + r.uniform())))) ** 1.4
    slow = np.clip(.45 + .75 * wander(r, n, 3, 14, .3), 0, 1) ** 1.5      # sings in phrases, falls silent between them
    return np.sin(2 * np.pi * fr * t + 8 * drift) * am * slow * level


# ------------------------------------------------------------------------- rain
@njit(cache=True)
def _drops(out, t, amp, pan, kind, f, tau, seed):
    np.random.seed(seed)
    n = out.shape[0]
    for i in range(len(t)):
        L = int(tau[i] * 48000 * 7)
        gl = np.cos((pan[i] + 1) * np.pi / 4)
        gr = np.sin((pan[i] + 1) * np.pi / 4)
        lp = 0.
        ph = np.random.random() * 6.28
        for k in range(L):
            e = np.exp(-k / (tau[i] * 48000)) * min(1., k / 6.)
            if kind[i] == 0:                      # splash: tiny burst of noise
                w = np.random.standard_normal()
                lp += .45 * (w - lp)
                y = (w - lp) * .8 + lp * .3
            else:                                 # bubble: rising ping
                ph += 2 * np.pi * f[i] * (1 + .25 * k / L) / 48000
                y = np.sin(ph)
            j = (int(t[i] * 48000) + k) % n
            out[j, 0] += y * e * amp[i] * gl
            out[j, 1] += y * e * amp[i] * gr


def rain_drops(r, n, count, lo, hi, tmin, tmax, bubble, spread=1., sigma=.8):
    out = np.zeros((n, 2))
    k = r.random(count) < bubble
    _drops(out, r.uniform(0, n / SR, count), np.exp(np.minimum(r.normal(0, sigma, count), 1.35 * sigma)), r.uniform(-1, 1, count) * spread,
           k.astype(np.int64), np.exp(r.uniform(np.log(lo), np.log(hi), count)), r.uniform(tmin, tmax, count), int(r.integers(1 << 30)))
    return out


# ------------------------------------------------------------------------- beds
def amb_dawn():
    n = seconds(40)
    r = rng_for('dawn')
    gust = wander(r, n, 1, 7)
    gust2 = wander(r, n, 2, 11)
    wind = pair(r, n, [(30, -34), (90, -12), (220, 0), (600, -5), (1500, -16), (4000, -34), (12000, -60)]) * db(4.5 * gust)[:, None]
    leaves = pair(r, n, [(500, -50), (1800, -14), (3500, 0), (7000, -5), (12000, -18), (18000, -40)], .25) * db(9 * gust + 3 * gust2 - 25)[:, None]
    valley = pair(r, n, [(20, -30), (55, 0), (140, -4), (400, -26), (1000, -60)], .6) * db(-9)
    b = np.zeros((n, 2))
    for t, f, pan, g, cut in ((3.2, bulbul, -.55, .55, 5200), (5.0, bulbul, -.55, .42, 5200), (9.4, robin, .5, .42, 6000), (14.3, koel, .15, .30, 2300),
                              (19.6, tick, -.8, .22, 8000), (21.2, bulbul, .75, .30, 4200), (23.4, dove, -.25, .40, 2500), (25.6, dove, -.25, .34, 2500),
                              (28.7, robin, -.4, .30, 4800), (32.9, tick, .3, .20, 8000), (34.1, bulbul, -.6, .46, 5200), (37.6, robin, .6, .26, 4200)):
        place(b, far(f(r), cut), t, pan, g)
    b = space(b, r, 1.7, .035, -7, echoes=((.21, -20, 0), (.34, -24, 1)))
    ins = np.zeros((n, 2))
    for f0, ch, pl, pan, g in ((4350, 74, 3, -.6, .03), (4720, 91, 3, .55, .024), (5150, 63, 4, .1, .018), (6900, 131, 2, -.2, .010)):
        place(ins, cricket(r, n, f0, ch, pl), 0, pan, g)
    x = wind * .050 + leaves * .10 + valley * .040 + b * .28 + space(ins, r, .6, .01, -8) * .8
    return x


def amb_rain():
    n = seconds(32)
    r = rng_for('rain')
    sw, sw2 = wander(r, n, 1, 5), wander(r, n, 2, 9)
    sheet = pair(r, n, [(60, -30), (200, -17), (500, -7), (1200, -2), (3000, -1), (6000, -5), (10000, -11), (16000, -22)], .3) * db(1.3 * sw)[:, None]
    body = pair(r, n, [(30, -26), (80, -7), (180, 0), (420, -2), (900, -13), (2500, -34)], .55) * db(1.6 * sw2)[:, None]
    near = rain_drops(r, n, 26000, 1500, 6500, .0006, .0022, .25, sigma=.6)
    leaf = rain_drops(r, n, 9000, 380, 1300, .0015, .0045, .75, sigma=.6)
    puddle = rain_drops(r, n, 2200, 900, 3200, .003, .009, 1.0, .8, sigma=.6)
    return sheet * .050 + body * .036 + near * .027 + leaf * .024 + puddle * .012


def amb_street():
    n = seconds(40)
    r = rng_for('street')
    wash = pair(r, n, [(25, -22), (60, -2), (110, 0), (260, -5), (600, -10), (1200, -15), (3000, -30), (9000, -56)], .5) * db(1.8 * wander(r, n, 1, 6))[:, None]
    air = pair(r, n, [(200, -22), (700, -4), (1500, 0), (3000, -7), (7000, -22), (15000, -46)], .35) * db(1.5 * wander(r, n, 1, 5) - 15)[:, None]
    x = wash * .06 + air * .05
    t = np.arange(n) / SR
    L = n / SR
    for c, w, d, g, bus in ((3.5, 2.6, 1, .85, 0), (9.8, 2.0, -1, .6, 0), (15.2, 3.4, 1, .9, 1), (21.7, 2.2, -1, .7, 0), (27.0, 2.9, 1, .55, 0), (33.4, 3.6, -1, .95, 1)):
        u = (t - c + L / 2) % L - L / 2                      # circular distance to the pass
        e = 1 / (1 + (u / w) ** 2) ** 1.5
        e[np.abs(u) > L / 2 - 1] *= 0
        e = np.maximum(e - .02, 0)
        lowp = [(30, -20), (70, 0), (160, -2), (400, -9), (900, -20), (3000, -44)] if bus else [(40, -26), (100, -4), (250, 0), (600, -7), (1500, -18), (4000, -40)]
        tyre = [(250, -30), (700, -4), (1100, 0), (1900, -5), (4000, -20), (9000, -44)]
        v = noise(r, n, lowp) * e + noise(r, n, tyre) * e ** 1.8 * .45
        if bus:                                              # diesel double-decker, pitch falls a little as it passes
            f = 31 * (1 - .03 * np.tanh(u / 1.5))
            ph = 2 * np.pi * np.cumsum(f) / SR
            v += sum(np.sin(k * ph + r.uniform(0, 6)) / k ** .8 for k in range(2, 9)) * e ** 1.4 * .20
        th = np.pi / 4 * (1 + .75 * np.tanh(d * u / (w * 1.1)))
        x[:, 0] += v * np.cos(th) * g * .085
        x[:, 1] += v * np.sin(th) * g * .085
    hum = np.zeros((n, 2))                                   # window air-conditioners up the facade
    for f, a in ((100, 1.), (200, .5), (300, .22), (147, .35)):
        k = round(f * L)
        for c in (0, 1):
            hum[:, c] += a * np.sin(2 * np.pi * k * np.arange(n) / n + r.uniform(0, 6)) * (1 + .15 * wander(r, n, 2, 8))
    return space(x + hum * .0022, r, 1.1, .03, -13, ((50, -10), (200, 0), (900, 0), (3000, -14), (9000, -36)))


def bang(r, f, T, bright, body=1.):
    """Struck steel or timber: damped modes over a short contact noise."""
    n = int(max(T) * SR * 1.2)
    x = np.arange(n) / SR
    y = np.zeros(n)
    for fi, Ti in zip(f, T):
        y += np.sin(2 * np.pi * fi * r.uniform(.99, 1.01) * x + r.uniform(0, 6)) * 10 ** (-3 * x / Ti) * r.uniform(.5, 1.)
    c = r.standard_normal(n) * np.exp(-x / .004) * bright
    y = y * body + c
    y[:24] *= np.linspace(0, 1, 24)
    y[-200:] *= np.linspace(1, 0, 200)
    return y


def amb_site():
    n = seconds(32)
    r = rng_for('site')
    L = n / SR
    t = np.arange(n) / SR
    air = pair(r, n, [(30, -18), (90, 0), (250, -3), (700, -11), (2000, -24), (6000, -46)], .5) * db(1.5 * wander(r, n, 1, 6))[:, None]
    eng = np.zeros((n, 2))
    f0 = round(24.5 * L) / L                                  # idling diesel behind the hoarding
    ph = 2 * np.pi * f0 * t + .5 * np.sin(2 * np.pi * 3 * t / L) + .15 * np.sin(2 * np.pi * 41 * t / L)
    for k in range(1, 26):
        a = np.interp(np.log(k * f0), np.log([24, 50, 100, 200, 400, 700]), [.35, 1., .8, .4, .12, .03]) * r.uniform(.6, 1.1)
        s = a * np.sin(k * ph + r.uniform(0, 6)) * (1 + .18 * wander(r, n, 5, 40, .3))
        eng += np.stack([s, np.roll(s, 31)], 1)
    rattle = noise(r, n, [(300, -30), (900, 0), (1800, -4), (4000, -26)]) * (.5 + .5 * np.sin(ph)) ** 2
    eng += np.stack([rattle, np.roll(rattle, 200)], 1) * .5
    ev = np.zeros((n, 2))
    wood = [(190, 340, 560, 910), (.16, .12, .09, .05)]
    for t0, k, gap, pan, g in ((1.4, 5, .47, -.45, .8), (7.9, 3, .52, .5, .55), (12.6, 6, .44, -.45, .9), (19.1, 4, .50, .15, .5), (24.8, 5, .46, .5, .7), (29.6, 3, .49, -.45, .75)):
        tt = t0
        for i in range(k):
            place(ev, far(bang(r, *wood, .7), 1700), tt, pan, g * r.uniform(.75, 1.05) * .55)
            tt += gap * r.uniform(.94, 1.06)
    for t0, pan, g in ((3.9, .6, .5), (4.15, .6, .3), (6.3, -.2, .35), (10.9, .65, .6), (15.4, -.6, .4), (16.9, .3, .3), (17.02, .3, .2), (22.4, -.3, .5), (27.7, .6, .35), (30.9, .1, .3)):
        f = r.uniform(1500, 2600)                              # scaffold tube and wedge
        place(ev, far(bang(r, (f, f * 2.71, f * 5.2, f * 1.48), (.55, .35, .2, .25), .6, .8), 4200), t0, pan, g * .17)
    for t0, pan in ((8.8, .35), (25.9, -.1)):                  # hook block set down somewhere below
        place(ev, far(bang(r, (74, 118, 203, 420), (.5, .4, .25, .1), .5), 600), t0, pan, .22)
    wh = np.zeros(n)                                           # tower crane slewing
    for c, w in ((14.0, 2.6), (28.0, 1.8)):
        u = (t - c + L / 2) % L - L / 2
        wh += np.exp(-(u / w) ** 4) * np.sin(2 * np.pi * np.cumsum(312 + 26 * np.tanh(u / 1.1)) / SR) * .5
    ev = space(ev, r, 1.5, .045, -6, ((60, -8), (200, 0), (1200, 0), (3500, -14), (9000, -36)), echoes=((.27, -13, 1), (.46, -18, 0)))
    ev = np.tanh(ev * 5.0) / 5.0
    x = air * .032 + eng * .012 + ev * .62 + np.stack([far(wh, 900)] * 2, 1) * .010
    return x


def amb_night():
    n = seconds(40)
    r = rng_for('night')
    city = pair(r, n, [(25, -20), (55, 0), (130, -2), (300, -9), (800, -20), (2500, -42)], .55) * db(1.8 * wander(r, n, 1, 5))[:, None]
    air = pair(r, n, [(300, -22), (1000, 0), (2500, -8), (7000, -22), (15000, -48)], .35) * db(1.6 * wander(r, n, 1, 7) - 16)[:, None]
    ins = np.zeros((n, 2))
    for f0, ch, pl, rate, pan, g in ((4480, 96, 3, 30, -.62, .50), (4650, 88, 3, 29, .58, .42), (4310, 71, 4, 32, .05, .26), (4860, 109, 3, 33, -.25, .20),
                                     (5030, 64, 4, 28, .82, .18), (5480, 121, 2, 36, -.88, .16), (7350, 143, 2, 44, .35, .07)):
        place(ins, cricket(r, n, f0, ch, pl, rate), 0, pan, g)
    for f0, rate, pan, g in ((3080, 43, -.4, .085), (3310, 47, .45, .07), (8100, 61, .1, .03)):
        place(ins, trill(r, n, f0, rate), 0, pan, g)
    frog = np.zeros((n, 2))                                    # brown tree frogs by the nullah
    for t0, pan, g in ((4.7, -.5, .5), (6.1, -.5, .4), (13.4, .6, .35), (22.8, -.5, .5), (23.9, -.5, .36), (31.5, .55, .4), (36.2, -.1, .25)):
        place(frog, far(bang(r, (780, 1260, 1950), (.045, .035, .02), .10), 2400), t0, pan, g)
    x = city * .018 + air * .024 + space(ins, r, .9, .015, -9, ((800, -20), (2500, 0), (6000, -3), (12000, -16))) * .17 + \
        space(frog, r, 1.2, .03, -5) * .13
    return x


# ------------------------------------------------------------------- one-shots
@njit(cache=True)
def _nwaves(out, t, a, tau, pan):
    for i in range(len(t)):
        L = max(4, int(tau[i] * 48000))
        s = int(t[i] * 48000)
        gl = np.cos((pan[i] + 1) * np.pi / 4)
        gr = np.sin((pan[i] + 1) * np.pi / 4)
        for k in range(L):
            j = s + k
            if 0 <= j < out.shape[0]:
                x = k / (L - 1)
                y = (1 - 2 * x) * min(1., min(x, 1 - x) * 14) * a[i]
                out[j, 0] += y * gl
                out[j, 1] += y * gr


def thunder(seed, near, top, length, branches, crack, rumble):
    """Lightning channel as a tortuous string of N-wave sources; geometry makes the roll."""
    r = rng_for('thunder', seed)
    n = seconds(length)
    segs = []

    def walk(p, d, total, step=3.0, tort=.42):
        L = 0
        w = np.zeros(3)
        while L < total and p[2] < top:
            w = .93 * w + tort * r.normal(0, 1, 3) * np.array([1, 1, .5]) * .5
            v = d + w
            v /= np.linalg.norm(v)
            q = p + v * step
            segs.append((*((p + q) / 2), *(v * step)))
            p = q
            L += step
        return p
    p = np.array([near * .55, near * .83, 0.])
    for i in range(10):
        p = walk(p, np.array([r.normal(0, .35), r.normal(.15, .35), 1.]), top / 9)
        for _ in range(branches):
            walk(p.copy(), np.array([r.normal(0, 1), r.normal(0, 1), r.uniform(-.2, .5)]), r.uniform(150, 900))
    s = np.array(segs)
    d = np.sqrt((s[:, :3] ** 2).sum(1))
    cosang = np.abs((s[:, :3] * s[:, 3:]).sum(1)) / (d * 3.0)
    amp = (near / d) * np.exp(-3.0 * cosang ** 2) * np.exp(r.normal(0, .5, len(d)))
    t = (d - d.min()) / 340 + .004
    pan = np.clip(np.sin(np.arctan2(s[:, 0] - near * .55, s[:, 1])) * 1.3, -.9, .9)
    out = np.zeros((n, 2))
    edges = np.quantile(d, [0, .06, .16, .3, .5, .75, 1])
    for lo, hi in zip(edges[:-1], edges[1:]):                  # air absorption grows with the way
        k = (d >= lo) & (d <= hi)
        y = np.zeros((n, 2))
        _nwaves(y, t[k], amp[k], .0045 * (d[k] / 300) ** .33 * r.uniform(.6, 1.7, k.sum()), pan[k])
        cut = float(np.clip(7500 * (450 / (.5 * (lo + hi))) ** .9 * crack, 420, 9000))
        out += sosfilt(butter(2, cut, fs=SR, output='sos'), y, axis=0)
    out /= np.abs(out).max()
    # the lowest part of the channel arrives all at once: tearing crack, then the clap
    m = 26
    tc = .004 + np.sort(r.exponential(.028, m))
    tc[0] = .004
    clap = np.zeros((n, 2))
    _nwaves(clap, tc, np.exp(-(tc - .004) / .06) * r.uniform(.5, 1., m) * r.choice([1., 1., -.6], m), .0022 * r.uniform(.8, 3.2, m) / crack ** .5, r.uniform(-.35, .35, m))
    clap = sosfilt(butter(2, 6500 * min(crack, 1.3), fs=SR, output='sos'), clap, axis=0)
    tt = np.arange(n) / SR
    tear = r.standard_normal((n, 2)) * .6 + r.standard_normal((n, 1)) * .6
    tear = sosfilt(butter(1, [420, 3600 * crack], 'band', fs=SR, output='sos'), tear, axis=0) * (np.exp(-tt / .11) * (np.random.default_rng(seed).random(n // 480 + 1).repeat(480)[:n] ** 1.5 + .25) * np.clip((tt - .003) / .002, 0, 1))[:, None]
    boom = (np.sin(2 * np.pi * np.cumsum(46 + 34 * np.exp(-tt / .09)) / SR) * np.exp(-tt / .42) * np.clip((tt - .003) / .006, 0, 1))[:, None]
    out = out * (.55 + .45 * np.exp(-tt / 2.2))[:, None] + clap / np.abs(clap).max() * .95 * crack ** .5 + tear * 2.6 * (crack - .45) + boom * .55 * rumble ** .5
    low = sosfilt(butter(2, [22, 95], 'band', fs=SR, output='sos'), out, axis=0)
    out = out + rumble * low
    # hillsides: long dark tail and two late slaps
    L = int(4.5 * SR)
    tt = np.arange(L) / SR
    wet = np.zeros((n, 2))
    for c in (0, 1):
        h = r.standard_normal(L) * 10 ** (-3 * tt / 4.2) * (1 - np.exp(-tt / .12))
        h = sosfilt(butter(1, [70, 650], 'band', fs=SR, output='sos'), h)
        h /= np.sqrt((h ** 2).sum())
        for q, g in ((.85 + .06 * c, .42), (1.65 - .09 * c, .30)):
            w = sosfilt(butter(1, [90, 1100], 'band', fs=SR, output='sos'), r.standard_normal(L)) * np.exp(-.5 * ((tt - q) / .045) ** 2)
            h += g * w / np.sqrt((w ** 2).sum())
        wet[:, c] = fftconvolve(.7 * out[:, c] + .3 * out[:, 1 - c], h)[:n]
    out = out + .75 * wet
    out = np.tanh(out / (.5 * np.abs(out).max())) * .5         # the ear (and the air) saturates
    x = np.arange(n) / n
    out *= (np.clip((1 - x) / .35, 0, 1) ** 1.6)[:, None]
    return centred(sosfilt(butter(2, 24, 'high', fs=SR, output='sos'), out, axis=0))


def sfx_thunder1():
    return thunder(11, 420, 3300, 9.0, 1, 1.5, .25)


def sfx_thunder2():
    return thunder(31, 900, 4200, 11.0, 2, 1.0, .6)


def sfx_tram_bell():
    """Hong Kong tram foot gong: two strokes of the driver's heel."""
    r = rng_for('tram')
    n = seconds(3.4)
    out = np.zeros((n, 2))
    # shallow steel gong, modes 1 : 3 : 4.5 : 8.2. Strike tone D6 with A7 and E8 above it: the first three notes of the
    # lamp, a sweet sixth over the F major of 1956 and the home chord itself in the D major of 2022
    modes = ((1174.7, 1.0, 1.7), (3520., .62, 1.0), (5274., .34, .5), (9640., .15, .25), (880., .22, .7), (2349.3, .12, .35))
    phase = r.uniform(0, 6, len(modes))
    for t0, g in ((.004, 1.0), (.318, .88)):
        m = n - seconds(t0)
        x = np.arange(m) / SR
        for c in (0, 1):
            y = np.zeros(m)
            for q, (f, a, T) in enumerate(modes):
                p = phase[q] + 2 * np.pi * f * t0 + .5 * c * (q % 2 - .5)      # the second stroke joins the ring of the first
                for s in (0, 1):                               # every mode is a doublet that beats
                    y += (.68, .32)[s] * a * np.sin(2 * np.pi * f * (1 + (s - .5) * .0013) * x + p) * 10 ** (-3 * x / T)
            k = r.standard_normal(m) * np.exp(-x / .0012) * .5
            y = (y + sosfilt(butter(2, [1500, 9000], 'band', fs=SR, output='sos'), k)) * np.clip(x / .0004, 0, 1)
            out[seconds(t0):, c] += y * g
    # the cast-iron platform answers
    for t0 in (.004, .318):
        x = np.arange(seconds(.12)) / SR
        th = np.sin(2 * np.pi * 172 * x) * np.exp(-x / .018) * .22
        out[seconds(t0):seconds(t0) + len(x)] += th[:, None]
    out = space(np.concatenate([out, np.zeros((seconds(.6), 2))]), r, .9, .018, -11, ((150, -20), (500, 0), (3500, 0), (8000, -14), (14000, -30)),
                echoes=((.058, -15, 0), (.093, -18, 1)))
    out = out[:n]
    out[-seconds(.8):] *= (np.linspace(1, 0, seconds(.8)) ** 1.5)[:, None]
    return out


def sfx_whoosh_low():
    """Air giving way to something large and slow."""
    r = rng_for('whoosh')
    n = seconds(3.6)
    x = np.linspace(0, 1, n)
    pk = .46
    e = np.where(x < pk, (x / pk) ** 2.6, ((1 - x) / (1 - pk)) ** 2.2)
    e = np.sin(e * np.pi / 2) ** 1.2
    centre = np.log2(110) + 2.5 * np.exp(-((x - pk) / .23) ** 2)
    out = np.zeros((n, 2))
    g = np.geomspace(45, 3400, 21)
    for a, b in zip(g[:-1], g[1:]):
        w = np.exp(-.5 * ((np.log2(np.sqrt(a * b)) - centre) / .95) ** 2)
        c = noise(r, n, [(a * .6, -40), (a, 0), (b, 0), (b * 1.6, -40)])
        for ch in (0, 1):
            s = noise(r, n, [(a * .6, -40), (a, 0), (b, 0), (b * 1.6, -40)])
            out[:, ch] += (.75 * c + .66 * s) * w * (a / 45) ** -.10
    th = np.pi / 4 * (1 + .55 * np.tanh((x - pk) / .16))
    out[:, 0] *= np.cos(th) * 1.4
    out[:, 1] *= np.sin(th) * 1.4
    flutter = 1 + .10 * np.sin(2 * np.pi * np.cumsum(9 - 4 * x) / SR)
    return out * (e * flutter)[:, None]


def sfx_impact_soft():
    """Topping-out: a felt weight, tuned to low D, felt before it is heard."""
    r = rng_for('impact')
    n = seconds(6.0)
    x = np.arange(n) / SR
    f = 36.71 * (1 + 1.1 * np.exp(-x / .028) + .10 * np.exp(-x / .25))
    ph = 2 * np.pi * np.cumsum(f) / SR
    boom = (np.sin(ph) * np.exp(-x / 1.05) + .34 * np.sin(2 * ph + .3) * np.exp(-x / .55)) * np.clip(x / .003, 0, 1)
    skin = np.zeros(n)
    for m, a, T in ((1.0, 1., .55), (1.594, .7, .34), (2.136, .5, .26), (2.296, .35, .22), (2.653, .3, .18), (3.156, .2, .12)):
        skin += a * np.sin(2 * np.pi * 73.4 * m * x + r.uniform(0, 6)) * 10 ** (-3 * x / (T * 2))
    skin *= np.clip(x / .002, 0, 1)
    felt = far(r.standard_normal(n), 720) * np.exp(-x / .020) * 2.6
    air = far(r.standard_normal(n), 240) * np.exp(-x / .32) * (1 - np.exp(-x / .03)) * 1.3
    mono = boom * .85 + skin * .62 + felt * 1.0 + air * .9
    mono += .22 * np.tanh(2.2 * mono) ** 2 * np.clip(x / .003, 0, 1)     # overtones, so that small speakers speak too
    mono = sosfilt(butter(2, 22, 'high', fs=SR, output='sos'), mono)
    out = np.stack([mono, mono], 1)
    L = seconds(5.)
    t = np.arange(L) / SR
    for c in (0, 1):
        h = r.standard_normal(L) * 10 ** (-3 * t / 4.0) * (1 - np.exp(-t / .04))
        h = sosfilt(butter(1, [55, 900], 'band', fs=SR, output='sos'), h)
        h /= np.sqrt((h ** 2).sum())
        out[:, c] += .22 * fftconvolve(mono, h)[:n]
    out *= np.clip((n / SR - x) / 2.0, 0, 1)[:, None] ** 1.5
    return centred(np.tanh(out * .9) / .9, 180)


BEDS = ('amb_dawn', 'amb_rain', 'amb_street', 'amb_site', 'amb_night')
SHOTS = ('sfx_thunder1', 'sfx_thunder2', 'sfx_tram_bell', 'sfx_whoosh_low', 'sfx_impact_soft')


def quiet_start(x):
    """Turn the ring so that the join lies in its calmest moment, where a codec has least to spoil."""
    e = (x ** 2).sum(1)
    w = seconds(.25)
    c = np.cumsum(np.concatenate([e[-w:], e, e[:w]]))
    calm = c[2 * w:2 * w + len(e)] - c[:len(e)]                # energy within +-0.25 s, circular
    before = np.roll(x, 1, 0)
    step = .3 * np.abs(x).sum(1) + np.abs(x - before).sum(1) + \
        np.abs(np.roll(x, -24, 0) - before).sum(1)              # Chrome drops the first 24 samples of a WebM
    k = np.flatnonzero(calm <= np.quantile(calm, .004))
    return np.roll(x, -int(k[np.argmin(step[k])]), 0)


def make(name):
    """Beds peak at -9 dBFS, one-shots at -6 (lossy codecs overshoot by up to 3 dB on a thunderclap)."""
    x = globals()[name]()
    if name in BEDS:
        x = quiet_start(x - x.mean(0))
    else:
        x = np.concatenate([x, np.zeros((-len(x) % 1024, 2))])     # whole AAC frames: no decoder adds a tail
    return (x * db(-9.0 if name in BEDS else -6.0) / np.abs(x).max()).astype(np.float32)


if __name__ == '__main__':
    import soundfile as sf
    os.makedirs(OUT, exist_ok=True)
    for name in sys.argv[1:] or BEDS + SHOTS:
        x = make(name)
        sf.write(os.path.join(OUT, name + '.wav'), x, SR, subtype='FLOAT')
        p = (x ** 2).mean()
        print('%-16s %6.2f s  peak %.1f dBFS  rms %.1f' % (name, len(x) / SR, 20 * np.log10(np.abs(x).max()), 10 * np.log10(p)))
