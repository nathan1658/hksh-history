"""Concert hall, balance and master.

    python mix.py stems 0/2   filter and place the stems (cached), part 0 of 2
    python mix.py             everything -> $SCORE_WORK/out/score.wav (48 kHz float)

Hall: every section gets its own early reflections (image sources of a
22 x 44 x 16 m shoebox, spaced cardioid pair), then one shared true-stereo tail
whose decay time falls with frequency (3.6 s low, 3.2 s mid, 1.2 s at 8 kHz).
"""
import glob
import hashlib
import inspect
import os
import pickle
import sys
import time

import numpy as np
from numba import njit
from scipy.signal import firwin, sosfilt

import render
from banks import WORK, k_weight
from engine import SR, db, smooth_curve

N = render.N
OUT = os.path.join(WORK, 'out')

#        gain   x    y    er    tail  eq [(type, f, dB, Q)]
STEMS = {
    'pf':    (0.0, -1.0, 2.0, -9.0, -13.0, [('hp', 24, 0, .7), ('pk', 240, -1.5, .8), ('hs', 5000, 1.0, .7)]),
    'vn1':   (0.0, -5.0, 3.5, -7.0, -10.5, [('hp', 150, 0, .7), ('pk', 2800, -2.0, .8), ('hs', 8000, -1.5, .7)]),
    'vn2':   (0.0, -2.0, 5.0, -7.0, -10.0, [('hp', 150, 0, .7), ('pk', 2800, -1.5, .8), ('hs', 8000, -1.5, .7)]),
    'vla':   (0.0, 1.8, 5.0, -7.0, -10.0, [('hp', 105, 0, .7), ('pk', 350, -1.0, 1.)]),
    'vc':    (0.0, 4.5, 3.8, -7.5, -11.0, [('hp', 50, 0, .7), ('pk', 230, -1.5, .9)]),
    'cb':    (0.0, 4.0, 6.0, -8.0, -13.0, [('hp', 28, 0, .7), ('pk', 180, -1.5, .9), ('hs', 5000, -2, .7)]),
    'solo':  (0.0, 1.0, 3.5, -6.0, -8.0, [('hp', 55, 0, .7), ('pk', 2500, -2.0, .8), ('hs', 6500, -3, .7)]),
    'hn':    (0.0, -3.5, 9.5, -4.0, -7.5, [('hp', 80, 0, .7), ('pk', 420, -1.5, 1.)]),
    'lbr':   (0.0, 4.0, 10., -5.0, -8.5, [('hp', 32, 0, .7), ('pk', 300, -1.0, 1.)]),
    'tpt':   (0.0, 0.5, 10., -4.0, -7.0, [('hp', 200, 0, .7), ('pk', 3000, -3, .7), ('hs', 7000, -3, .7)]),
    'cl':    (0.0, -1.0, 7.0, -6.0, -8.5, [('hp', 120, 0, .7)]),
    'fl':    (0.0, 1.0, 7.0, -6.0, -8.5, [('hp', 200, 0, .7), ('hs', 7000, -2, .7)]),
    'choir': (0.0, 0.0, 13., -3.0, -5.5, [('hp', 120, 0, .7), ('pk', 500, -1.5, 1.), ('pk', 3000, 1.5, .8)]),
    'harp':  (0.0, -5.5, 6.0, -7.0, -10.0, [('hp', 55, 0, .7)]),
    'bells': (0.0, -2.5, 8.0, -6.0, -7.0, [('hp', 260, 0, .7), ('pk', 4200, -1.5, .8), ('hs', 9000, -2, .7)]),
    'glint': (0.0, 0.0, 8.0, -9.0, -6.0, [('hp', 900, 0, .7), ('hs', 8000, -2, .7)]),
    'timp':  (0.0, 1.0, 11., -7.0, -9.5, [('hp', 34, 0, .7), ('pk', 180, -1.0, .9)]),
    'perc':  (0.0, 0.5, 11.5, -7.0, -9.0, [('hp', 520, 0, .7), ('hs', 9000, -1.5, .7)]),
    'drum':  (0.0, 0.3, 11.5, -8.0, -10.0, [('hp', 28, 0, .7), ('pk', 62, -1.5, 1.), ('pk', 1800, 2.0, .7)]),
    'sub':   (0.0, 0.0, 6.0, -60., -26.0, []),
    'tex':   (0.0, 0.0, 9.0, -12.0, -9.0, []),
}

SCENES = [(0, 12, 'mist'), (12, 20, 'lamp'), (20, 36, '1922a'), (36, 52, '1922b'), (52, 64, 'storm'), (64, 72, 'light'), (72, 84, '1932a'),
          (84, 96, '1932b'), (96, 100, 'cad'), (100, 116, '1941'), (116, 132, '1956a'), (132, 144, '1956b'), (144, 172, '1991'), (172, 184, '2000'), (184, 204, '2005'), (204, 208, 'top'), (208, 216, 'glass'),
          (216, 220, 'crown'), (220, 224, 'climax'), (224, 236, '2022a'), (236, 252, '2022b'), (252, 260, 'home'), (260, 272, 'epil'), (272, 279, 'end')]
FLOW = {36, 84, 96, 132, 208, 216, 236, 252, 272}     # boundaries the music plays through

# balance sheet: LUFS of each stem (dry + early) in each scene; the rides are solved from it
BALANCE = """
         mist   lamp  1922a  1922b  storm  light  1932a  1932b    cad   1941  1956a  1956b   1991   2000   2005    top  glass  crown climax  2022a  2022b   home   epil    end
pf          .    -28  -25.5    -26  -24.5    -32    -25  -24.5  -24.5    -42    -42      .    -26    -29  -27.5    -22    -21  -21.5  -24.5  -25.5    -25    -27    -33    -35
vn1       -44    -42      .    -31  -27.5    -31    -31    -23  -24.5      .    -33    -25  -22.5    -34    -23  -19.2  -21.5    -20    -19      .    -24    -27      .      .
vn2       -46    -44      .    -33  -27.5    -34    -33    -25  -24.5    -50    -33    -28    -26    -34    -27  -21.2    -23    -22  -21.5      .  -28.5    -31      .      .
vla       -39    -40      .    -33  -26.5    -34    -27    -28      .    -46    -33    -29  -26.5    -34  -27.5  -24.2  -25.5  -24.5  -23.5      .    -28    -30      .      .
vc        -37    -38      .    -31  -24.5    -34    -27    -24  -24.5    -43    -34    -29  -24.5    -33    -25  -20.2  -22.5    -21    -20      .    -28    -30      .      .
cb        -38    -39      .    -37  -25.5    -37    -31    -27  -26.5    -43    -34    -33    -26    -34  -25.5  -21.2  -23.5  -22.5  -21.5      .    -30    -31      .      .
solo        .      .      .      .      .      .      .      .      .  -36.5      .      .      .      .      .      .      .      .      .      .  -25.5    -28      .      .
hn          .      .      .      .  -26.5      .      .    -25  -23.5      .      .    -30    -24  -26.5  -23.5  -17.2    -21    -19  -17.5      .    -31    -31      .      .
lbr         .      .      .      .  -23.5      .      .      .      .      .      .      .    -24    -29    -25  -19.2    -23    -21  -19.5      .      .      .      .      .
tpt         .      .      .      .      .      .      .      .      .      .      .      .      .      .      .  -24.2    -27    -25  -24.5      .      .      .      .      .
cl          .      .      .      .      .      .      .      .      .      .    -28      .      .      .      .      .      .      .      .      .      .      .      .      .
fl          .      .      .      .      .    -33      .    -32  -31.5      .    -34    -29      .      .      .  -29.2  -27.5    -28      .      .      .      .      .      .
choir       .      .      .      .      .      .      .      .      .      .      .      .      .      .  -25.5  -20.2    -23  -21.5    -20      .      .      .      .      .
harp        .      .      .      .      .    -33      .    -36  -33.5      .  -29.5    -29      .  -28.5      .  -26.5    -25  -25.5    -27      .    -34    -35      .      .
bells       .    -40      .      .      .    -40      .      .  -35.5    -48    -42    -37      .    -34      .  -29.5    -28    -29  -34.5    -40    -38    -40    -45      .
glint       .      .      .      .      .    -46      .      .      .      .      .      .      .    -42      .    -35    -34    -35    -37      .      .      .      .      .
timp        .      .      .    -42  -25.5    -34      .    -33  -29.5      .      .      .    -30    -30  -28.5  -22.2    -29    -28  -22.5      .    -40    -38      .      .
perc        .      .      .      .    -28      .      .    -42    -33      .      .    -42    -36    -34    -34  -24.7    -34  -31.5  -25.5      .    -44    -40      .      .
drum        .      .      .      .    -25      .      .      .    -32    -48      .      .    -33    -33    -31  -21.7    -34  -31.5  -24.5      .      .    -38      .      .
sub         .    -48      .      .  -35.5      .      .      .      .      .      .      .      .      .      .  -33.2      .      .  -34.5      .      .    -43      .    -44
tex       -42    -46      .      .      .      .      .      .      .      .      .      .      .      .    -40      .      .      .      .      .      .      .      .      .
"""


def balance_sheet():
    rows = [r.split() for r in BALANCE.strip().split('\n')]
    return {r[0]: {k: float(v) for k, v in zip(rows[0], r[1:], strict=True) if v != '.'} for r in rows[1:]}


# extra hall per stem over time, dB on the tail send
WET = {
    'pf': [(0, 5), (18, 5), (21, 0), (62, 0), (64.5, 4), (70, 1), (74, -3), (95, -3), (97, 2), (100, 5), (115, 5), (117, 0),
           (143, -2), (171, -3), (173, 2), (183, 1), (185, -3), (203, -3), (220, 0), (223, 3), (226, 1), (250, 0), (253, 3), (258, 4), (262, 5), (280, 6)],
    'solo': [(100, 2.5), (116, 2.5), (230, 0)],
    'bells': [(0, 3), (20, 0), (112, 3), (118, 0), (220, 0), (226, 2), (280, 4)],
}
# halo: a much longer, darker space that only the lamp motif and the lonely piano may enter (send dB)
OFF = -70
HALO = {
    'pf': [(0, OFF), (11.7, OFF), (11.9, -11), (19.5, -11), (20.2, -30), (63.9, OFF), (64.6, -7), (70, -10), (72, OFF), (99, OFF), (101, -14), (113, -9),
           (115.8, -9), (116.6, OFF), (223, OFF), (224, -19), (236, -21), (244, -26), (252, -18), (258, -12), (262, -9), (280, -8)],
    'bells': [(0, OFF), (11.9, -8), (19.5, -8), (20.2, -30), (65, OFF), (66, -12), (72, -20), (96, -14), (101, -20), (113, -8), (116, -14), (120, OFF), (171, OFF),
              (172, -14), (184, -16), (185, OFF), (224, OFF), (225, -9), (240, -13), (252, -10), (262, -7), (280, -7)],
}
# the storm is cut off: its hall tail is swallowed so that one piano note stands alone
DUCK = [(0, 0), (63.95, 0), (64.75, -20), (66.2, -20), (68.5, 0)]
# slow master ride: written dynamics translated for small rooms and laptops
MASTER = [(0, 0), (94, 0), (95.7, -1.5), (95.95, -1), (96, 0), (98, 0), (164, 0), (171.7, -1.5), (171.95, -1), (172, 0), (184, 0), (196, -.5),
          (203.4, -2.5), (203.95, -2), (204, .5), (205, 0), (207, -2), (212, -2.5), (216, -3), (219.5, -2.3), (219.95, -2), (220, .7), (224, 0)]


# ------------------------------------------------------------------ filters
def biquad(kind, f, g, q):
    A = 10 ** (g / 40)
    w = 2 * np.pi * f / SR
    c, s = np.cos(w), np.sin(w)
    al = s / (2 * q)
    if kind == 'pk':
        b, a = [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]
    elif kind == 'hp':
        b, a = [(1 + c) / 2, -(1 + c), (1 + c) / 2], [1 + al, -2 * c, 1 - al]
    elif kind == 'lp':
        b, a = [(1 - c) / 2, 1 - c, (1 - c) / 2], [1 + al, -2 * c, 1 - al]
    else:
        sg = 1 if kind == 'hs' else -1
        r = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) + sg * (A - 1) * c + r), -2 * sg * A * ((A - 1) + sg * (A + 1) * c), A * ((A + 1) + sg * (A - 1) * c - r)]
        a = [(A + 1) - sg * (A - 1) * c + r, 2 * sg * ((A - 1) - sg * (A + 1) * c), (A + 1) - sg * (A - 1) * c - r]
    return np.r_[b, a] / a[0]


def eq(x, bands):
    if not bands:
        return x
    return sosfilt(np.array([biquad(*b) for b in bands]), x, axis=0).astype(np.float32)


def convolve(inputs, irs, block=None):
    """inputs [n_in arrays], irs[i][o] impulse responses -> stereo float32 (N, 2)."""
    L = max(len(h) for row in irs for h in row)
    F = 1 << int(np.ceil(np.log2(max(4 * L, 1 << 15))))
    if F > 1 << 19:
        F = 1 << 19
    hop = F - L + 1
    H = [[np.fft.rfft(h, F).astype(np.complex64) for h in row] for row in irs]
    from scipy.fft import irfft, rfft
    out = np.zeros((N + F, 2), np.float32)
    for s in range(0, N, hop):
        seg = [x[s:s + hop] for x in inputs]
        if not any(np.any(g) for g in seg):
            continue
        X = [rfft(g, F) for g in seg]
        for o in range(2):
            Y = sum(X[i] * H[i][o] for i in range(len(X)))
            out[s:s + F, o] += irfft(Y, F)
    return out[:N]


# --------------------------------------------------------------------- hall
ROOM = np.array([22., 44., 16.])
MIC = np.array([11., 19., 3.6])       # x, distance from the front of the stage wall, z
STAGE = np.array([11., 13.5, 1.3])    # conductor's spot; y grows towards the audience


def image_ir(x, y, seed, order=4, length=.16):
    """Early reflections for a source at (x right, y behind the conductor)."""
    r = np.random.default_rng(seed)
    src = STAGE + np.array([x, -y, 0.])
    n = int(length * SR)
    out = np.zeros((2, n))
    d0 = np.linalg.norm(src - MIC)
    refl = np.array([.80, .74, .72])
    for i in range(-order, order + 1):
        for j in range(-order, order + 1):
            for k in range(-order, order + 1):
                o = abs(i) + abs(j) + abs(k)
                if o == 0 or o > order:
                    continue
                img = np.array([v * L + (s if v % 2 == 0 else L - s) for v, L, s in zip((i, j, k), ROOM, src)])
                v = img - MIC
                d = np.linalg.norm(v)
                a = d0 / d * np.prod(refl ** np.abs([i, j, k]))
                for ch, sx in ((0, -1), (1, 1)):
                    m = v - np.array([sx * .20, 0, 0])
                    dd = np.linalg.norm(m)
                    axis = np.array([sx * .77, -.64, 0.])
                    card = .62 + .38 * (m @ axis) / dd
                    t = (dd - d0) / 343. * SR + 40
                    # diffusion grows with order: a short noise burst instead of a spike
                    sp = int(2 + 26 * (o - 1) + r.integers(0, 6))
                    w = np.hanning(sp + 2)[1:-1] * (r.standard_normal(sp) + (1.5 if o == 1 else 0))
                    w /= np.sqrt((w ** 2).sum())
                    # air and plush take the top off: one-pole per bounce
                    c = np.exp(-2 * np.pi * (9500 / o ** .7) / SR)
                    w = np.r_[w, np.zeros(60)]
                    y_ = 0.
                    for q in range(len(w)):
                        y_ = (1 - c) * w[q] + c * y_
                        w[q] = y_
                    s = int(t)
                    if s + len(w) < n:
                        out[ch, s:s + len(w)] += a * card * w
    fade = np.ones(n)
    fade[-int(.05 * SR):] = np.cos(np.linspace(0, np.pi / 2, int(.05 * SR))) ** 2
    return out * fade


HALL_RT = [3.3, 3.6, 3.6, 3.45, 3.3, 3.15, 2.65, 1.95, 1.2, .55]
HALL_LV = [-5, -2, 0, 0, 0, 0, -.7, -2.6, -6, -14]


def tail_ir(seed=2022, length=5.6, pre=.030, rise=.022, rt=HALL_RT, lv=HALL_LV):
    """Decorrelated noise with an RT60 per third octave and a soft build-up."""
    r = np.random.default_rng(seed)
    n = int(length * SR)
    t = np.arange(n) / SR
    fc = np.geomspace(25, 18000, 30)
    pts_f = np.log([25, 60, 125, 250, 500, 1000, 2000, 4000, 8000, 18000])
    rt = np.interp(np.log(fc), pts_f, rt)
    lev = np.interp(np.log(fc), pts_f, lv)
    out = np.zeros((2, 2, n))
    f = np.fft.rfftfreq(n, 1 / SR)
    lf = np.log(np.maximum(f, 1))
    step = np.log(fc[1] / fc[0])
    for i in range(2):
        for o in range(2):
            X = np.fft.rfft(r.standard_normal(n))
            for b in range(len(fc)):
                w = np.clip(1 - np.abs(lf - np.log(fc[b])) / step, 0, 1)
                if b == 0:
                    w = np.where(f < fc[0], np.clip((f / fc[0]) ** 2, 0, 1), w)
                y = np.fft.irfft(X * np.sin(w * np.pi / 2), n)
                out[i, o] += y * 10 ** (-3 * t / rt[b]) * db(lev[b])
    up = 1 - np.exp(-t / rise)
    up *= 1 - .35 * np.exp(-t / (4 * rise))
    out *= up
    out[..., -int(.5 * SR):] *= np.cos(np.linspace(0, np.pi / 2, int(.5 * SR))) ** 2
    p = int(pre * SR)
    out = np.concatenate([np.zeros((2, 2, p)), out[..., :-p]], -1)
    # energy of a straight path = 1
    e = np.sqrt((out ** 2).sum(-1).mean())
    out /= e
    out[0, 1] *= .8
    out[1, 0] *= .8
    return out


# ------------------------------------------------------------------- master
@njit(cache=True)
def compress(x, thr, ratio, att, rel, knee, win):
    """Stereo-linked RMS compressor, returns the gain curve in dB."""
    n = x.shape[0]
    g = np.zeros(n, np.float32)
    aw = np.exp(-1 / (win * 48000.))
    aa = np.exp(-1 / (att * 48000.))
    ar = np.exp(-1 / (rel * 48000.))
    p = 0.
    e = 0.
    for i in range(n):
        s = .5 * (x[i, 0] * x[i, 0] + x[i, 1] * x[i, 1])
        p = aw * p + (1 - aw) * s
        lv = 10 * np.log10(p + 1e-12)
        o = lv - thr
        if o < -knee / 2:
            r = 0.
        elif o > knee / 2:
            r = o * (1 - 1 / ratio)
        else:
            r = (o + knee / 2) ** 2 / (2 * knee) * (1 - 1 / ratio)
        c = aa if r > e else ar
        e = c * e + (1 - c) * r
        g[i] = -e
    return g


def oversampled_peak(x):
    """Per-sample true-peak magnitude (4x, 48 taps per phase), linked stereo."""
    h = firwin(4 * 48 + 1, .24, window=('kaiser', 7.5)) * 4
    pk = np.abs(x).max(1)
    from scipy.signal import oaconvolve
    for ph in range(4):
        k = h[ph::4]
        for c in range(x.shape[1]):
            y = np.abs(oaconvolve(x[:, c], k.astype(np.float32), 'full')[24:24 + len(x)])
            np.maximum(pk, y, out=pk)
            pk[:-1] = np.maximum(pk[:-1], y[1:])
    return pk


@njit(cache=True)
def _limit_gain(pk, ceil, look, rel):
    n = len(pk)
    need = np.ones(n, np.float64)
    for i in range(n):
        if pk[i] > ceil:
            need[i] = ceil / pk[i]
    # sliding minimum over the look-ahead window, then exponential release
    m = np.empty(n)
    dq = np.empty(n, np.int64)
    h = t = 0
    for i in range(n + look):
        if i < n:
            while t > h and need[dq[t - 1]] >= need[i]:
                t -= 1
            dq[t] = i
            t += 1
        j = i - look
        if j >= 0:
            while dq[h] < j - look:
                h += 1
            m[j] = need[dq[h]]
    g = 1.0
    c = np.exp(-1 / (rel * 48000.))
    for i in range(n):
        g = min(m[i], 1 - (1 - g) * c)
        m[i] = g
    return m


def limit(x, ceil_db, look=.004, rel=.18):
    pk = oversampled_peak(x)
    L = int(look * SR)
    g = _limit_gain(pk.astype(np.float64), 10 ** (ceil_db / 20), L, rel)
    w = np.hanning(2 * L + 1)
    w /= w.sum()
    from scipy.signal import oaconvolve
    g = oaconvolve(np.pad(g, L, mode='edge'), w, 'valid')
    global LIMITED
    LIMITED = g
    return x * g[:, None].astype(np.float32), 20 * np.log10(g.min())


def soften(x, knee=.60, top=1.15):
    """Round off the few tutti peaks above -4.4 dBFS (2x oversampled), so the limiter has little left to do."""
    from scipy.signal import resample_poly
    out = x.copy()
    hot = np.flatnonzero(np.abs(x).max(1) > .8 * knee)
    if not len(hot):
        return out
    cuts = np.flatnonzero(np.diff(hot) > SR) + 1
    for part in np.split(hot, cuts):
        a, b = max(0, part[0] - 2000), min(len(x), part[-1] + 2000)
        y = resample_poly(x[a:b].astype(np.float64), 2, 1, axis=0)
        m = np.abs(y)
        d = np.where(m > knee, knee + (top - knee) * np.tanh((m - knee) / (top - knee)) - m, 0.) * np.sign(y)
        out[a:b] += resample_poly(d, 1, 2, axis=0)[:b - a].astype(np.float32)
    return out


def lufs(x):
    import pyloudnorm
    return pyloudnorm.Meter(SR).integrated_loudness(x.astype(np.float64))


def solve_ride(x, want, t):
    """Fader curve (dB on grid t) that brings each scene to its level on the balance sheet."""
    if not want:
        return np.zeros(len(t))
    p = (k_weight(x.astype(np.float64), SR) ** 2).sum(1)
    p = np.append(p, np.zeros(4800 * len(t) - len(p))).reshape(-1, 4800).mean(1)
    knots = [(a, b, n) for a, b, n in SCENES if n in want]
    g = np.zeros(len(knots))

    def curve():
        pts = []
        for i, (a, b, n) in enumerate(knots):
            soft_in = i and knots[i - 1][1] == a and a in FLOW
            soft_out = i + 1 < len(knots) and knots[i + 1][0] == b and b in FLOW
            pts.append((a + (.30 * (b - a) if soft_in else -.12), g[i]))
            pts.append((b - (.30 * (b - a) if soft_out else .20), g[i]))
        return smooth_curve(pts, t)
    for _ in range(12):
        q = p * 10 ** (curve() / 10)
        for i, (a, b, n) in enumerate(knots):
            m = -.691 + 10 * np.log10(q[int(a * 10):int(b * 10)].mean() + 1e-12)
            if m > -75:
                g[i] = np.clip(g[i] + .8 * (want[n] - m), -40, 34)
    return curve()


TAME = {'drum': -8.0, 'timp': -8.0, 'perc': -9.0, 'lbr': -8.0, 'pf': -8.0, 'vn1': -8.0, 'vn2': -9.0, 'vc': -8.0, 'cb': -9.0, 'hn': -8.0, 'choir': -9.0}


def tame(x, ceil_db):
    """Quick look-ahead gain on a single stem: catches transients before they hit the master."""
    g = _limit_gain(np.abs(x).max(1).astype(np.float64), 10 ** (ceil_db / 20), 72, .09)
    w = np.hanning(147)[1:-1]
    g = np.convolve(np.pad(g, 72, mode='edge'), w / w.sum(), 'valid')
    return g[:, None].astype(np.float32)


def _process(name, keys):
    """Stem -> (dry + early reflections, hall send)."""
    gain, px, py, er, tail, bands = STEMS[name]
    x = np.zeros((N, 2), np.float32)
    for path in keys:
        with open(path, 'rb') as f:
            lo, y = pickle.load(f)
        x[lo:lo + len(y)] += y[:N - lo]
    x = eq(x, bands) * float(db(gain))
    t = np.arange(0, N + 4800, 4800) / SR
    grid = np.arange(N) / SR
    seed = sum(map(ord, name))
    send = x * float(db(tail))
    if er > -50:
        w = 1.2
        a, b = image_ir(px - w, py, seed), image_ir(px + w, py, seed + 1)
        e = np.sqrt((a ** 2).sum(1).mean())
        irs = [[a[0] / e, a[1] / e], [b[0] / e, b[1] / e]]
        x += convolve([x[:, 0], x[:, 1]], irs) * float(db(er))
    ride = np.interp(grid, t, db(solve_ride(x, balance_sheet().get(name, {}), t)))[:, None].astype(np.float32)
    x *= ride
    send *= ride
    if name in TAME:
        g = tame(x, TAME[name])
        x *= g
        send *= g
    halo = np.zeros((N, 2), np.float32)
    if name in HALO:
        halo[:] = send / float(db(tail)) * np.interp(grid, t, db(smooth_curve(HALO[name], t)))[:, None].astype(np.float32)
    if name in WET:
        send *= np.interp(grid, t, db(smooth_curve(WET[name], t)))[:, None].astype(np.float32)
    return x, send, halo


def process(name, table=None):
    """Cached on disk: re-mixes only what changed."""
    keys = [j[5] for j in (table or render.jobs()) if j[0] == name]
    code = ''.join(inspect.getsource(f) for f in (_process, tame, solve_ride, image_ir, eq, biquad, convolve))
    h = hashlib.sha1(repr((keys, STEMS[name], balance_sheet().get(name), WET.get(name), HALO.get(name), TAME.get(name), code)).encode()).hexdigest()[:16]
    os.makedirs(os.path.join(WORK, 'mix'), exist_ok=True)
    p = os.path.join(WORK, 'mix', '%s-%s.npy' % (name, h))
    if not os.path.exists(p):
        for old in glob.glob(os.path.join(WORK, 'mix', name + '-*.npy')):
            os.remove(old)
        x, send, halo = _process(name, keys)
        np.save(p + '.tmp.npy', np.stack([x, send, halo] if name in HALO else [x, send]))
        os.replace(p + '.tmp.npy', p)
    a = np.load(p, mmap_mode='r')
    return a


def mixdown(names=None, verbose=True):
    t0 = time.time()
    dry = np.zeros((N, 2), np.float32)
    bus = np.zeros((N, 2), np.float32)
    halo = np.zeros((N, 2), np.float32)
    table = render.jobs()
    for n in names or STEMS:
        a = process(n, table)
        dry += a[0]
        bus += a[1]
        if len(a) > 2:
            halo += a[2]
    if verbose:
        print('stems %.1f s' % (time.time() - t0))
    ir = tail_ir()
    wet = convolve([bus[:, 0], bus[:, 1]], [[ir[0, 0], ir[0, 1]], [ir[1, 0], ir[1, 1]]])
    t = np.arange(0, N + 4800, 4800) / SR
    wet *= np.interp(np.arange(N) / SR, t, db(smooth_curve(DUCK, t)))[:, None].astype(np.float32)
    ir = tail_ir(seed=7, length=9.5, pre=.07, rise=.28, rt=[1.5, 2.5, 5, 7.5, 8, 7.5, 5.5, 3., 1.5, .8], lv=[-40, -24, -8, -2, 0, 0, -2, -8, -20, -40])
    wet += convolve([halo[:, 0], halo[:, 1]], [[ir[0, 0], ir[0, 1]], [ir[1, 0], ir[1, 1]]])
    if verbose:
        print('hall %.1f s' % (time.time() - t0))
    return dry, wet


def master(x, target=-17.0, ceil=-2.2, verbose=True, comp=True):
    grid = np.arange(N) / SR
    t = np.arange(0, N + 4800, 4800) / SR
    x = sosfilt(np.array([biquad('hp', 24, 0, .7), biquad('pk', 300, -.8, .6), biquad('hs', 9500, 1.0, .7)]), x, axis=0).astype(np.float32)
    mid, side = x.mean(1), .5 * (x[:, 0] - x[:, 1])
    side = sosfilt(biquad('hp', 95, 0, .6)[None], side)          # lows sit in the middle
    x = np.stack([mid + side, mid - side], 1).astype(np.float32)
    fine = np.arange(0, N + 480, 480) / SR
    x *= np.interp(grid, fine, db(smooth_curve(MASTER, fine)))[:, None].astype(np.float32)
    g0 = target - lufs(x)
    x *= float(db(g0))
    if comp:
        g = compress(x.astype(np.float64), -17.0, 1.8, .045, .45, 8., .08)
        x *= db(g)[:, None].astype(np.float32)
        if verbose:
            print('compressor: max %.1f dB' % g.min())
    fade = smooth_curve([(0, 0), (.25, 1), (275.0, 1), (279.6, 0), (280, 0)], t)
    x *= np.interp(grid, t, fade)[:, None].astype(np.float32)
    aim, before = target, lufs(x)
    for _ in range(4):
        g1 = aim - before
        hot = x * float(db(g1))
        z = soften(hot)
        y, gr = limit(z, ceil)
        l2 = lufs(y)
        if verbose:
            print('make-up %+.2f dB, peaks %+.1f -> %+.1f dBFS, limiter %.1f dB, loudness %.2f LUFS'
                  % (g1, 20 * np.log10(np.abs(hot).max()), 20 * np.log10(np.abs(z).max()), gr, l2))
        if abs(l2 - target) < .04:
            break
        aim += target - l2
    return y


if __name__ == '__main__':
    import soundfile as sf
    os.makedirs(OUT, exist_ok=True)
    if sys.argv[1:2] == ['stems']:
        p, of = map(int, sys.argv[2].split('/'))
        table = render.jobs()
        for n in list(STEMS)[p::of]:
            process(n, table)
        sys.exit()
    names = sys.argv[1].split(',') if len(sys.argv) > 1 else None
    dry, wet = mixdown(names)
    y = master(dry + wet)
    sf.write(os.path.join(OUT, 'score.wav' if names is None else 'part.wav'), y, SR, subtype='FLOAT')
    q = 20 * np.log10(LIMITED[:N // 24000 * 24000].reshape(-1, 24000).min(1))
    print('limiter below -2 dB at:', ' '.join('%g(%.1f)' % (i / 2, v) for i, v in enumerate(q) if v < -2))
