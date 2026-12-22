"""Sampler core: band-limited, loop-aware, per-voice time-varying playback.

Everything that sounds in the score goes through `voice()`: one recorded note,
read with a windowed-sinc interpolator, with independent curves (control rate
SR/STEP) for pitch, level and low-pass brightness and a 2x2 pan matrix.
"""
import math

import numpy as np
from numba import njit

SR = 48000
STEP = 64            # control-rate block
TAPS = 24
HALF = TAPS // 2
PHASES = 512
PAD = TAPS + 2       # zero padding expected on both ends of every sample


def _sinc_table():
    t = np.arange(TAPS) - HALF + 1
    tab = np.zeros((PHASES + 1, TAPS), np.float32)
    for p in range(PHASES + 1):
        x = t - p / PHASES
        w = np.i0(8.0 * np.sqrt(np.clip(1 - (x / (HALF + .5)) ** 2, 0, 1))) / np.i0(8.0)
        h = np.sinc(x * .94) * .94 * w
        tab[p] = h / h.sum()
    return tab


TAB = _sinc_table()


@njit(cache=True, fastmath=True, nogil=True)
def voice(dst, start, src, pos, ratio, amp, cut, l0, l1, m00, m01, m10, m11, drive, tab):
    """Mix one sample voice into dst (N, 2)."""
    n = src.shape[0]
    two = src.shape[1] > 1
    N = dst.shape[0]
    a1 = a2 = b1 = b2 = 0.0
    lim = n - HALF - 2
    for k in range(len(amp) - 1):
        g = amp[k]
        dg = (amp[k + 1] - g) / STEP
        r = ratio[k]
        dr = (ratio[k + 1] - r) / STEP
        fc = cut[k]
        c = 1.0 - math.exp(-2.0 * math.pi * fc / SR) if fc < 19000 else 1.0
        dv = drive[k]
        base = start + k * STEP
        for i in range(STEP):
            j = base + i
            if j >= N:
                return
            ip = int(pos)
            ph = (pos - ip) * PHASES
            iq = int(ph)
            fq = ph - iq
            xl = 0.0
            xr = 0.0
            if j >= 0:
                o = ip - HALF + 1
                if two:
                    for t in range(TAPS):
                        h = tab[iq, t] + fq * (tab[iq + 1, t] - tab[iq, t])
                        xl += h * src[o + t, 0]
                        xr += h * src[o + t, 1]
                else:
                    for t in range(TAPS):
                        h = tab[iq, t] + fq * (tab[iq + 1, t] - tab[iq, t])
                        xl += h * src[o + t, 0]
                    xr = xl
                if dv > 0.0:      # brass "cuivre": odd/even harmonics on one voice only
                    xl = xl + dv * (math.tanh(5.0 * xl + .3) * .2 - .0582 - xl)
                    xr = xr + dv * (math.tanh(5.0 * xr + .3) * .2 - .0582 - xr)
                if c < 1.0:
                    a1 += c * (xl - a1)
                    a2 += c * (a1 - a2)
                    b1 += c * (xr - b1)
                    b2 += c * (b1 - b2)
                    xl = a2
                    xr = b2
                gg = g + dg * i
                dst[j, 0] += gg * (m00 * xl + m01 * xr)
                dst[j, 1] += gg * (m10 * xl + m11 * xr)
            pos += r + dr * i
            if l1 > 0.0:
                while pos >= l1:
                    pos -= l1 - l0
            elif pos >= lim:
                return


def db(x):
    return 10.0 ** (np.asarray(x) / 20.0)


def pan_matrix(pan, width=1.0):
    """Stereo source -> constant-power position. pan -1..1, width 0..1."""
    th = (np.clip(pan, -1, 1) + 1) * math.pi / 4
    gl, gr = math.cos(th) * math.sqrt(2), math.sin(th) * math.sqrt(2)
    # width shrinks towards mono before panning
    a, b = .5 * (1 + width), .5 * (1 - width)
    return gl * a, gl * b, gr * b, gr * a


def smooth_curve(points, t):
    """Cosine interpolation through (time, value) breakpoints."""
    p = np.asarray(points, float)
    if len(p) == 1:
        return np.full(len(t), p[0, 1])
    i = np.clip(np.searchsorted(p[:, 0], t, side='right') - 1, 0, len(p) - 2)
    t0, t1 = p[i, 0], p[i + 1, 0]
    f = np.clip((t - t0) / np.maximum(t1 - t0, 1e-6), 0, 1)
    f = .5 - .5 * np.cos(np.pi * f)
    return p[i, 1] + (p[i + 1, 1] - p[i, 1]) * f


def slow_noise(rng, n, rate_hz, ctrl=SR / STEP):
    """Band-limited random drift, unit-ish variance, control rate."""
    dur = n / ctrl
    m = max(4, int(dur * rate_hz) + 4)
    pts = rng.standard_normal(m)
    x = np.linspace(0, m - 1.001, n) if m > 4 else np.linspace(0, dur * rate_hz, n)
    i = x.astype(int)
    f = x - i
    f = f * f * (3 - 2 * f)
    return pts[i] * (1 - f) + pts[np.minimum(i + 1, m - 1)] * f
