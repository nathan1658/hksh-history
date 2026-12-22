"""Virtual players: turn written notes into performances.

A note is (time_s, length_s, midi_pitch, options). `dyn` is a list of
(time_s, level) breakpoints with level 0..1 (ppp .1, pp .2, p .35, mp .5,
mf .62, f .78, ff .9, fff 1): the equivalent of riding CC1/CC11 by hand.
Every desk of a section plays its own recording with its own intonation, timing
and seat, so nothing is ever a static organ chord.
"""
import zlib

import numpy as np

from banks import PAD, REF, bank
from engine import SR, STEP, TAB, pan_matrix, slow_noise, smooth_curve, voice

CTRL = SR / STEP


def rng_for(*key):
    return np.random.default_rng(zlib.crc32('|'.join(str(k) for k in key).encode()))


def smoothstep(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def rank_zones(zones, m):
    return sorted(zones, key=lambda z: abs(z['root'] - m))


def _start(t):
    """Split a start time into an integer sample index (block content follows)."""
    return int(round(t * SR))


# seat plans ---------------------------------------------------------------
def desks(n, pan, spread, det=5.0, dt=.012, width=.6, seed='x'):
    """n desks spread around `pan` with individual intonation and reaction time."""
    r = rng_for('desks', seed, n)
    out = []
    for i in range(n):
        f = 0 if n == 1 else 2 * i / (n - 1) - 1
        out.append(dict(pan=pan + spread * f + r.normal(0, .02), rank=i % 3,
                        det=float(r.normal(0, det)) if i else 0.0,
                        dt=float(abs(r.normal(0, dt))) if i else 0.0,
                        width=width, gain=(1 / n) ** .5, id=i))
    mean = sum(o['det'] for o in out) / n      # the section as a whole stays in tune
    for o in out:
        o['det'] -= mean
    return out


def _join(seed, s, note, jitter, leg):
    """When and how fast seat `s` starts this note; neighbours use it to hand over."""
    r = rng_for(seed, s['id'], round(note[0], 3), note[2])
    on = note[0] + s['dt'] + r.normal(0, jitter)
    return r, on, max(.02, leg) * r.uniform(.8, 1.25) * (note[3].get('leg', 1) if len(note) > 3 else 1)


def sustain(buf, name, notes, dyn, seats, seed, DR=30., attack=.22, release=.35, swell=1.6,
            leg=.11, gain=0., bright=0., vib=0., vibrate=5.4, drive=0., jitter=.006,
            soft_only=False, tilt=None):
    """Bowed / blown lines. Notes that touch are slurred, others re-attacked."""
    b = bank(name)
    layers = b['layers'][:1] if soft_only else b['layers']
    g0 = 10 ** (gain / 20)
    notes = sorted(notes, key=lambda n: (n[0], n[2]))
    for i, note in enumerate(notes):
        t, dur, m = note[:3]
        o = note[3] if len(note) > 3 else {}
        near = lambda ps: min(ps, key=lambda p: abs(p[2] - m)) if ps else None
        prev = near([p for p in notes[:i] if p[0] < t - 1e-6 and abs(p[0] + p[1] - t) < .06])
        nxt = near([p for p in notes[i + 1:] if p[0] > t + 1e-6 and abs(t + dur - p[0]) < .06])
        slur = prev is not None and not o.get('sep') and leg > 0
        into = nxt is not None and leg > 0 and not (len(nxt) > 3 and nxt[3].get('sep'))
        d0 = float(smooth_curve(dyn, np.array([t]))[0]) if not callable(dyn) else dyn(np.array([t]))[0]
        for s in seats:
            r, on, fi = _join(seed, s, note, jitter, leg)
            if slur:
                st = on - .5 * fi
            else:
                fi = o.get('att', attack) * (1.25 - .7 * d0) * r.uniform(.85, 1.2)
                st = on - .32 * fi
            if into:        # the old note leaves exactly while the new one arrives: constant power
                _, on2, rel = _join(seed, s, nxt, jitter, leg)
                en = on2 - .5 * rel
            else:
                en = t + dur + s['dt'] + r.normal(0, jitter) - (.03 if nxt is not None else 0)
                rel = o.get('rel', release * (.6 if nxt is not None else 1))
            K = int((en + rel - st) * CTRL) + 2
            tt = st + np.arange(K) / CTRL
            d = (smooth_curve(dyn, tt) if not callable(dyn) else dyn(tt)) + o.get('d', 0.0)
            d = np.clip(d, 0.0, 1.06)
            x = np.clip((tt - t) / max(dur, .05), 0, 1)
            db_ = -DR * (1 - d)
            sw = o.get('swell', swell) * min(1.0, dur / 2.5)
            db_ = db_ + sw * (np.sin(np.pi * x ** .85) - .55)
            db_ = db_ + .55 * slow_noise(r, K, .7)
            if o.get('acc'):
                db_ = db_ + o['acc'] * np.exp(-np.clip(tt - t, 0, None) / .22)
            up = np.clip((tt - st) / fi, 0, 1)
            env = np.sin(up * np.pi / 2) ** (1.0 if slur else 1.6)
            dn = np.clip((en + rel - tt) / rel, 0, 1)
            env = env * np.sin(dn * np.pi / 2) ** (1.0 if into else 1.8)
            amp = env * 10 ** (db_ / 20) * g0 * s['gain']
            cents = s['det'] + 2.2 * slow_noise(r, K, .45)
            if slur:
                iv = m - prev[2]
                port = o.get('port', min(.7, .11 * abs(iv)))
                cents = cents - 100 * np.sign(iv) * port * np.exp(-np.clip(tt - st, 0, None) / .035)
            v = o.get('vib', vib)
            if v:
                on_v = smoothstep((tt - t - .28) / .7)
                rate = vibrate * r.uniform(.94, 1.06)
                ph = np.cumsum(rate * (1 + .05 * slow_noise(r, K, 1.1))) / CTRL * 2 * np.pi
                wob = np.sin(ph + r.uniform(0, 6))
                cents = cents + v * on_v * wob
                amp = amp * 10 ** (.03 * v * on_v * wob / 20 * 2.2)
            f0 = 440 * 2 ** ((m - 69) / 12)
            fc = 9000 * 2 ** ((d - .62) * 4.6 + bright)
            fc = np.clip(np.maximum(fc, 2.2 * f0), 300, 20000)
            dv = np.clip((d - .7) / .3, 0, 1) * drive if drive else np.zeros(K)
            for li, zs in enumerate(layers):
                if len(layers) == 2:
                    w = smoothstep((d - .30) / .42)
                    w = np.sin(w * np.pi / 2) if li else np.cos(w * np.pi / 2)
                    if w.max() < .03:
                        continue
                else:
                    w = 1.0
                z = rank_zones(zs, m)[min(s['rank'], len(zs) - 1)]
                if abs(z['root'] - m) > 5.5:
                    z = rank_zones(zs, m)[0]
                ratio = z['sr'] / SR * 2 ** ((m + cents / 100 - z['root']) / 12)
                if slur or o.get('mid'):
                    p = z['att'] * z['sr'] + r.uniform(.05, .55) * (z['l1'] - PAD - z['att'] * z['sr'])
                else:
                    p = max(0.0, z['att'] - fi * .9) * z['sr']
                    if s['id'] > 0:
                        p += r.uniform(0, .05) * z['sr']
                mm = pan_matrix(s['pan'], s['width'])
                voice(buf, _start(st), z['x'], float(p + PAD), ratio.astype(np.float64),
                      (amp * w).astype(np.float64), fc.astype(np.float64), z['l0'], z['l1'],
                      *mm, dv.astype(np.float64), TAB)


def shots(buf, name, notes, seats, seed, dyn=None, DR=30., gain=0., release=.12, jitter=.005,
          bright=0., tail=6., near=2.6, lead=1., let_ring=False, damp=()):
    """Plucked, struck and short-bowed notes. options: v = level 0..1. damp: hands on the strings at these times."""
    b = bank(name)
    g0 = 10 ** (gain / 20)
    last = {}
    for note in sorted(notes, key=lambda n: (n[0], n[2])):
        t, dur, m = note[:3]
        o = note[3] if len(note) > 3 else {}
        d = o.get('v')
        if d is None or dyn is not None:
            base = float(smooth_curve(dyn, np.array([t]))[0]) if dyn is not None else .5
            d = np.clip(base + (o.get('v', 0) if dyn is not None else 0), .02, 1.06)
        for s in seats:
            r = rng_for(seed, s['id'], round(t, 3), m)
            lay = b['layers'][1] if len(b['layers']) > 1 and d + r.normal(0, .03) > .55 else b['layers'][0]
            zs = [z for z in rank_zones(lay, m) if abs(z['root'] - m) <= near][:5] or rank_zones(lay, m)[:1]
            k = (last.get((s['id'], m), int(r.integers(0, 9))) + 1) % len(zs)
            last[(s['id'], m)] = k
            z = zs[k]
            st = t + s['dt'] * .6 + r.normal(0, jitter) - z['att'] * lead
            ln = min((len(z['x']) - 2 * PAD) / z['sr'], tail)
            keep = ln if let_ring else min(ln, dur)
            keep = min([keep] + [q - st for q in damp if q > t + .12])
            K = int((keep + release) * CTRL) + 2
            tt = np.arange(K) / CTRL
            env = np.where(tt < keep, 1.0, np.exp(-(tt - keep) / (release / 4.5)))
            env[-1] = 0
            amp = env * 10 ** ((-DR * (1 - d) + r.normal(0, .5)) / 20) * g0 * s['gain']
            c = s['det'] + r.normal(0, 1.5)
            ratio = np.full(K, z['sr'] / SR * 2 ** ((m + c / 100 - z['root']) / 12))
            fc = np.clip(np.full(K, 10500 * 2 ** ((d - .6) * 3.6 + bright)), 400, 20000)
            voice(buf, _start(st), z['x'], float(PAD), ratio, amp, fc, 0.0, 0.0,
                  *pan_matrix(s['pan'], s['width']), np.zeros(K), TAB)


def bars(buf, name, notes, seed, pan=0., width=.5, DR=34., gain=0., t60=3.2, bright=0., det=0.):
    """Celesta / glockenspiel: struck bars with pitch-dependent ring."""
    b = bank(name)
    for note in notes:
        t, dur, m = note[:3]
        o = note[3] if len(note) > 3 else {}
        d = o.get('v', .5)
        r = rng_for(seed, round(t, 3), m)
        z = rank_zones(b['layers'][0], m)[0]
        T = t60 * 2 ** ((72 - m) / 22)
        K = int(min(T * 1.1, 9) * CTRL)
        tt = np.arange(K) / CTRL
        amp = 10 ** (-3 * tt / T) * 10 ** ((-DR * (1 - d)) / 20) * 10 ** (gain / 20)
        amp[-20:] *= np.linspace(1, 0, 20)
        ratio = np.full(K, z['sr'] / SR * 2 ** ((m + det / 100 - z['root']) / 12))
        fc = np.full(K, float(np.clip(9000 * 2 ** ((d - .5) * 3 + bright), 700, 20000)))
        voice(buf, _start(t + r.normal(0, .003)), z['x'], float(PAD), ratio, amp, fc, z['l0'], z['l1'],
              *pan_matrix(pan + r.normal(0, .05), width), np.zeros(K), TAB)


# ------------------------------------------------------------------ piano
def _vel_layer(tab, v, m):
    """Zone and playback gain for a MIDI-like velocity (continuous between layers)."""
    L = np.log(tab['loud'])
    p = np.clip(v / 127 * 16, 1, len(L)) - 1
    lo = int(np.floor(p))
    hi = min(lo + 1, len(L) - 1)
    li = int(round(p))
    ki = int(np.argmin(np.abs(tab['root'] - m)))
    z = bank('piano_%02d' % (li + 1))['layers'][0][ki]
    # neighbouring keys averaged: evens out single odd recordings
    idx = [max(0, ki - 1), ki, min(L.shape[1] - 1, ki + 1)]
    w = np.array([.25, .5, .25])
    want = (L[lo, idx] * w).sum() * (1 - (p - lo)) + (L[hi, idx] * w).sum() * (p - lo)
    return z, float(np.exp(want - L[li, ki]))


def piano(buf, notes, pedals, seed='pf', gain=0., width=.5, jitter=.007, noise=True, bright=0.):
    """notes: (t, dur, midi, {'v': velocity 1..127}); pedals: [(down, up), ...]."""
    tab = bank('piano_loud')
    ref = tab['loud'][7][10:18].mean()
    g0 = 10 ** (gain / 20) * REF / ref
    ped = sorted(pedals)
    for note in notes:
        t, dur, m = note[:3]
        o = note[3] if len(note) > 3 else {}
        r = rng_for(seed, round(t, 3), m)
        v = float(np.clip(o.get('v', 60) + r.normal(0, 1.6), 4, 118))
        z, g = _vel_layer(tab, v, m)
        # the recording spans only ~17 dB: widen it so that melody and accompaniment separate
        g *= 10 ** ((.18 if v < 62 else .11) * (v - 62) / 20)
        lead = .009 + .010 * np.clip((45 - m) / 18, 0, 1)                 # hammer travel; long strings speak later
        st = t - lead + (0 if o.get('fix') else r.normal(0, jitter))
        off = t + dur
        for a, c in ped:
            if a <= off + .03 and off < c:
                off = c
                break
        rel = .5 if m < 45 else .32 if m < 60 else .24
        if m >= 90:
            off, rel = off + 3, 1.5
        ln = (len(z['x']) - 2 * PAD) / z['sr'] * 2 ** ((z['root'] - m) / 12)
        K = int((min(ln, off - st) + rel) * CTRL) + 2
        tt = np.arange(K) / CTRL
        env = np.where(tt < off - st, 1.0, np.exp(-(tt - (off - st)) / (rel / 4.2)))
        env[-1] = 0
        ratio = np.full(K, z['sr'] / SR * 2 ** ((m - z['root']) / 12))
        fc = np.full(K, float(np.clip(15000 * 2 ** (bright + (v - 70) / 60), 2500, 20000)))
        pan = np.clip((m - 62) / 90, -.45, .45)
        voice(buf, _start(st), z['x'], float(PAD), ratio, env * g * g0, fc, 0.0, 0.0,
              *pan_matrix(pan * .35, width), np.zeros(K), TAB)
        if noise and m < 90:           # the key comes back up long before the pedal does
            nz = bank('piano_noise')['layers'][0]
            rz = nz[int(np.clip(m - 21, 0, 87))]
            K2 = int(.5 * CTRL)
            held = off > t + dur + .05
            voice(buf, _start(t + dur + r.normal(0, .01)), rz['x'], float(PAD), np.full(K2, rz['sr'] / SR),
                  np.linspace(1, 0, K2) * g0 * (.05 if held else .13) * (v / 70), np.full(K2, 7000.), 0.0, 0.0,
                  *pan_matrix(pan * .35, width), np.zeros(K2), TAB)
    if noise:
        nz = bank('piano_noise')['layers'][1]
        for i, (a, c) in enumerate(ped):
            for tm, k in ((a, i % 2), (c, 2 + i % 2)):
                K2 = int(1.0 * CTRL)
                voice(buf, _start(tm), nz[k]['x'], float(PAD), np.full(K2, nz[k]['sr'] / SR),
                      np.linspace(1, 0, K2) * g0 * .10, np.full(K2, 6000.), 0.0, 0.0,
                      *pan_matrix(-.1, .7), np.zeros(K2), TAB)
