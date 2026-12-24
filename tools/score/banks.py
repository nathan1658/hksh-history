"""Instrument banks: load recordings, measure them, make them behave.

Every recording is tuned (measured, not assumed), levelled to a common
K-weighted loudness, and sustained notes get a new phase-matched crossfade loop
so that no loop point can click. Processed banks are cached in the work folder.

Sources (see README.md for licences):
  ms     MuseScore_General_Full.sf2   (VSCO 2 CE string sections, choir, celesta, glockenspiel, cymbals, bass drum)
  fluid  FluidR3_GM.sf2               (horn section, timpani)
  tj     tonejs-instrument-*-wav      (solo horn, trombone, tuba, trumpet, clarinet, flute, cello, harp)
  sal    @audio-samples/piano-*       (Salamander Grand Piano V3)
"""
import glob
import os
import pickle
import re

import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve, lfilter

from engine import PAD
from sf2 import SF2

WORK = os.environ.get('SCORE_WORK', '/tmp/score-work')
DL = os.path.join(WORK, 'dl')
CACHE = os.path.join(WORK, 'cache')
MS = os.path.join(DL, 'sf_mscore/usr/share/sounds/sf2/MuseScore_General_Full.sf2')
FL = os.path.join(DL, 'sf_fluid/usr/share/sounds/sf2/FluidR3_GM.sf2')
VERSION = 'b10'
REF = 0.1            # K-weighted RMS every note is normalised to

NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(name):
    m = re.match(r'([A-G])(s|#|b)?(-?\d)', name)
    acc = 1 if m[2] in ('s', '#') else -1 if m[2] == 'b' else 0
    return NOTE[m[1]] + acc + 12 * (int(m[3]) + 1)


# ---------------------------------------------------------------- measurement
def k_filter(sr):
    """BS.1770 pre-filter as two biquads for any sample rate."""
    out = []
    for kind, f0, q, gain in (('shelf', 1681.974450955533, 0.7071752369554196, 3.999843853973347),
                              ('hp', 38.13547087602444, 0.5003270373238773, 0)):
        k = np.tan(np.pi * f0 / sr)
        if kind == 'shelf':
            vh = 10 ** (gain / 20)
            vb = vh ** 0.4996667741545416
            a0 = 1 + k / q + k * k
            b = [(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0]
        else:
            a0 = 1 + k / q + k * k
            b = [1, -2, 1]
        out.append((b, [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0]))
    return out


def k_weight(x, sr):
    for b, a in k_filter(sr):
        x = lfilter(b, a, x, axis=0)
    return x


def level(x, sr, win):
    """Smoothed K-weighted RMS of a (n, ch) signal."""
    p = (k_weight(x, sr) ** 2).mean(1)
    w = np.hanning(max(8, int(win * sr)))
    return np.sqrt(np.maximum(fftconvolve(p, w / w.sum(), 'same'), 1e-14))


def cents_off(x, sr, key, rng=70):
    """Deviation of a recording from its nominal key, harmonic-sum method."""
    y = x.mean(1)
    n = min(len(y), 1 << 17)
    s = (len(y) - n) // 2
    nf = 1 << 18
    X = np.abs(np.fft.rfft(y[s:s + n] * np.hanning(n), nf)) ** .7
    f = 440 * 2 ** ((key - 69) / 12)
    cs = np.arange(-rng, rng + 1, 1.0)
    v = np.zeros(len(cs))
    for h in range(1, 9):
        k = f * 2 ** (cs / 1200) * h * nf / sr
        ok = k < len(X) - 2
        i = np.minimum(k.astype(int), len(X) - 2)
        v += np.where(ok, X[i] + (X[i + 1] - X[i]) * (k - i), 0) / h ** .3
    return float(cs[np.argmax(v)])


# ------------------------------------------------------------------ zones
def _pad(x):
    return np.concatenate([np.zeros((PAD, x.shape[1]), np.float32), x.astype(np.float32),
                           np.zeros((PAD, x.shape[1]), np.float32)])


def sustain_zone(x, sr, key, l0=None, l1=None, flat=.45, xf=.35, tune=True, minloop=.9):
    x = x.astype(np.float64)
    lv = level(x, sr, .05)
    mid = np.median(lv[int(.3 * len(lv)):int(.8 * len(lv))])
    att = int(np.argmax(lv > .75 * mid))
    if l1 is None:                          # last moment that is still sustained
        l1 = len(lv) - 1 - int(np.argmax(lv[::-1] > .6 * mid))
        l1 = max(l1 - int(.05 * sr), att + int(1.0 * sr))
    l1 = min(l1, len(x) - 4)
    x = x[:l1 + 1]
    # flatten slow level drift after the attack; the score owns the dynamics
    slow = level(x, sr, flat)
    a2 = min(att + int(.25 * sr), l1 - 10)
    g = np.clip(mid / slow, .35, 3.2)
    g[:a2] = g[a2]
    x *= g[:, None]
    # phase-matched loop start
    xn = min(int(xf * sr), int((l1 - att) * .3))
    lo = att + xn + int(.05 * sr)
    hi = l1 - int(min(minloop, .45 * (l1 - lo) / sr) * sr)
    y = x.mean(1)
    if hi - lo > 200:
        tpl = y[l1 - xn:l1]
        reg = y[lo - xn:hi]
        cc = fftconvolve(reg, tpl[::-1], 'valid')
        en = np.sqrt(np.maximum(np.convolve(reg ** 2, np.ones(xn), 'valid'), 1e-12) * (tpl ** 2).sum())
        nc = cc / en
        if l0 is not None:                  # prefer something near the published loop
            pos = np.arange(len(nc)) + lo
            nc = nc - .15 * np.abs(pos - l0) / max(1, hi - lo)
        l0 = lo + int(np.argmax(nc))
        rho = float(np.clip(cc[l0 - lo] / en[l0 - lo], 0, 1))
        f = np.linspace(0, 1, xn)[:, None]
        # between equal-gain (coherent) and equal-power (incoherent)
        ga, gb = np.cos(f * np.pi / 2), np.sin(f * np.pi / 2)
        nrm = np.sqrt(ga ** 2 + gb ** 2 + 2 * rho * ga * gb)
        x[l1 - xn:l1] = (x[l1 - xn:l1] * ga + x[l0 - xn:l0] * gb) / nrm
    else:
        l0, rho = lo, 0
    c = cents_off(x[att:l1], sr, key) if tune else 0.0
    gain = REF / np.sqrt((k_weight(x, sr)[att:l1] ** 2).mean())
    x *= gain
    x = _pad(x)
    a, b = l0 + PAD, l1 + PAD
    x[b:b + PAD] = x[a:a + PAD]             # taps may look past the loop end
    return dict(x=x, sr=sr, root=key + c / 100, l0=float(a), l1=float(b), att=att / sr,
                on=0.0, rho=rho, cents=c, key=key)


def shot_zone(x, sr, key, tune=True, ref=.12, maxlen=None, root=None):
    """Plucked / struck / short-bowed one-shot, trimmed to its attack."""
    x = x.astype(np.float64)
    lv = level(x, sr, .012)
    pk = lv.max()
    on = max(0, int(np.argmax(lv > .12 * pk)) - int(.004 * sr))
    x = x[on:]
    if maxlen:
        x = x[:int(maxlen * sr)]
    n = min(256, len(x) // 4)
    x[-n:] *= np.linspace(1, 0, n)[:, None]
    c = cents_off(x[:int(1.2 * sr)], sr, key) if tune else 0.0
    k = (k_weight(x, sr) ** 2).mean(1)
    w = min(len(k), int(ref * sr))
    x *= REF / np.sqrt(max(np.convolve(k, np.ones(w) / w, 'valid').max(), 1e-14))
    # perceived onset: first moment the 3 ms envelope passes half of its early peak
    e = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(int(.003 * sr)) / int(.003 * sr), 'same'))
    peak = np.argmax(e > .5 * e[:int(.25 * sr)].max()) / sr
    return dict(x=_pad(x), sr=sr, root=(root or key) + c / 100, l0=0.0, l1=0.0, att=float(peak),
                on=0.0, cents=c, key=key)


# ------------------------------------------------------------------- loaders
_sf = {}


def _font(p):
    if p not in _sf:
        _sf[p] = SF2(p)
    return _sf[p]


def _fluid_key(n):
    """FluidR3 sample headers carry no root key; its names use C4 = 48."""
    if n.startswith('Timpani'):
        return {'1': 36, '2': 38, '3': 43}[n[8]]
    return midi(re.search(r'([A-G]#?\d)', n.split(' ', 1)[1])[1]) - 12


def sf_stereo(font, prefix, make, key=None):
    """Zones from all sample pairs `prefix...L/R` (or mono) of a soundfont."""
    f = _font(font)
    names = {s[0]: i for i, s in enumerate(f.shdr[:-1])}
    out = []
    for n, i in names.items():
        if not re.match(prefix, n):
            continue
        a = f.sample(i)
        L = f.pcm(a, True)
        R = None
        for tail, rep in (('(L)', '(R)'), (' L', ' R'), ('-L', '-R'), ('L', 'R')):
            if n.endswith(tail) and n[:-len(tail)] + rep in names:
                R = f.pcm(f.sample(names[n[:-len(tail)] + rep]), True)
                break
        if R is None and re.search(r'(\(R\)|[ -]R|\dR|[a-f]R)$', n):
            continue
        if R is not None:
            m = min(len(L), len(R))
            x = np.stack([L[:m], R[:m]], 1)
        else:
            x = L[:, None]
        z = make(x, a['rate'], key(n) if key else a['key'],
                 a['loop0'] - a['full'][0], a['loop1'] - a['full'][0], n)
        if z:
            z['name'] = n
            out.append(z)
    if not out:
        raise RuntimeError('no samples match ' + prefix)
    return sorted(out, key=lambda z: z['root'])


def tj(inst, make, skip=(), fix=None):
    out = []
    for p in glob.glob(os.path.join(DL, 'npm', 'tonejs-instrument-%s-wav' % inst, 'package', '*.wav')):
        n = os.path.basename(p)[:-4]
        if n in skip:
            continue
        x, sr = sf.read(p, dtype='float32', always_2d=True)
        z = make(x, sr, midi(n) + (fix or {}).get(n, 0))
        z['name'] = inst + ' ' + n
        out.append(z)
    return sorted(out, key=lambda z: z['root'])


def _sus(x, sr, key, l0, l1, n):
    return sustain_zone(x, sr, key, l0, l1)


def _shot(maxlen=None, ref=.12, tune=True):
    def f(x, sr, key, l0=0, l1=0, n=''):
        return shot_zone(x, sr, key, tune=tune, ref=ref, maxlen=maxlen)
    return f


def _wind(x, sr, key):
    return sustain_zone(x, sr, key, xf=.4, minloop=1.5)


def piano_layer(v, maxlen=15.0):
    """One Salamander velocity layer (1..16); natural level differences are kept."""
    zs = []
    for p in glob.glob(os.path.join(DL, 'npm', 'salamander_v%d' % v, 'package/audio/*.ogg')):
        m = re.match(r'([A-G]#?)(\d)v\d+\.ogg', os.path.basename(p))
        x, sr = sf.read(p, dtype='float32', always_2d=True)
        key = midi(m[1] + m[2])
        lv = level(x[:3 * sr].astype(float), sr, .008)
        on = max(0, int(np.argmax(lv > .1 * lv.max())) - int(.003 * sr))
        x = x[on:on + int(maxlen * sr)].copy()
        n = min(int(1.5 * sr), len(x) // 3)
        x[-n:] *= (np.linspace(1, 0, n)[:, None] ** 1.5).astype(np.float32)
        w = int(.5 * sr)
        loud = float(np.sqrt((k_weight(x[:w].astype(float), sr) ** 2).mean()))
        zs.append(dict(x=_pad(x), sr=sr, root=float(key), key=key, l0=0.0, l1=0.0, att=0.0,
                       loud=loud, name=os.path.basename(p)))
    return dict(kind='piano', layers=[sorted(zs, key=lambda z: z['root'])])


PIANO_LAYERS = 14


def piano_loud():
    """Loudness table [layer][zone] so that a player only loads the layers it touches."""
    return dict(kind='table', loud=np.array([[z['loud'] for z in bank('piano_%02d' % v)['layers'][0]]
                                             for v in range(1, PIANO_LAYERS + 1)]),
                root=np.array([z['root'] for z in bank('piano_08')['layers'][0]]))


def piano_noise():
    rel, ped = [], []
    for i in range(1, 89):
        x, sr = sf.read(os.path.join(DL, 'npm/salamander_release/package/audio/rel%d.ogg' % i),
                        dtype='float32', always_2d=True)
        rel.append(dict(x=_pad(x), sr=sr, root=20.0 + i, l0=0., l1=0., att=0.))
    for n in ('D1', 'D2', 'U1', 'U2'):
        x, sr = sf.read(os.path.join(DL, 'npm/salamander_pedals/package/audio/pedal%s.ogg' % n),
                        dtype='float32', always_2d=True)
        ped.append(dict(x=_pad(x), sr=sr, root=60.0, l0=0., l1=0., att=0., name=n))
    return dict(kind='noise', layers=[rel, ped])


BANKS = {
    'vln_sus': lambda: dict(kind='sus', layers=[sf_stereo(MS, r'Violins_.*_v1', _sus), sf_stereo(MS, r'Violins_.*_v2', _sus)]),
    'vla_sus': lambda: dict(kind='sus', layers=[sf_stereo(MS, r'Violas_.*_v1', _sus), sf_stereo(MS, r'Violas_.*_v2', _sus)]),
    'vc_sus': lambda: dict(kind='sus', layers=[sf_stereo(MS, r'Celli_.*_v1', _sus), sf_stereo(MS, r'Celli_.*_v3', _sus)]),
    'cb_sus': lambda: dict(kind='sus', layers=[sf_stereo(MS, r'Basses_.*_v1', _sus), sf_stereo(MS, r'Basses_.*_v3', _sus)]),
    'vln_trem': lambda: dict(kind='sus', layers=[sf_stereo(MS, r'VlnsTrm_.*_v1', _sus), sf_stereo(MS, r'VlnsTrm_.*_v2', _sus)]),
    'vla_trem': lambda: dict(kind='sus', layers=[sf_stereo(MS, r'ViolTrm_.*_v1', _sus), sf_stereo(MS, r'ViolTrm_.*_v2', _sus)]),
    'vc_trem': lambda: dict(kind='sus', layers=[sf_stereo(MS, r'CellTrm_.*_v1', _sus), sf_stereo(MS, r'CellTrm_.*_v2', _sus)]),
    'cb_trem': lambda: dict(kind='sus', layers=[sf_stereo(MS, r'BassTrm_.*_v1', _sus), sf_stereo(MS, r'BassTrm_.*_v2', _sus)]),
    'vln_spic': lambda: dict(kind='shot', layers=[sf_stereo(MS, r'VlnsAtk_.*_v1', _shot(1.2)), sf_stereo(MS, r'VlnsAtk_.*_v2', _shot(1.2))]),
    'vla_spic': lambda: dict(kind='shot', layers=[sf_stereo(MS, r'ViolAtk_.*_v1', _shot(1.2)), sf_stereo(MS, r'ViolAtk_.*_v2', _shot(1.2))]),
    'vc_spic': lambda: dict(kind='shot', layers=[sf_stereo(MS, r'CellAtk_.*_v1', _shot(1.4)), sf_stereo(MS, r'CellAtk_.*_v2', _shot(1.4))]),
    'cb_spic': lambda: dict(kind='shot', layers=[sf_stereo(MS, r'BassAtk_.*_v1', _shot(1.6)), sf_stereo(MS, r'BassAtk_.*_v3', _shot(1.6))]),
    'vln_pizz': lambda: dict(kind='shot', layers=[sf_stereo(MS, r'VlnsPzz_.*_v1', _shot()), sf_stereo(MS, r'VlnsPzz_.*_v2', _shot())]),
    'vla_pizz': lambda: dict(kind='shot', layers=[sf_stereo(MS, r'ViolPzz_.*_v1', _shot()), sf_stereo(MS, r'ViolPzz_.*_v2', _shot())]),
    'vc_pizz': lambda: dict(kind='shot', layers=[sf_stereo(MS, r'CellPzz_.*_v1', _shot()), sf_stereo(MS, r'CellPzz_.*_v2', _shot())]),
    'cb_pizz': lambda: dict(kind='shot', layers=[sf_stereo(MS, r'BassPzz_.*_v1', _shot()), sf_stereo(MS, r'BassPzz_.*_v3', _shot())]),
    'choir': lambda: dict(kind='sus', layers=[sf_stereo(MS, r'Ahh Choir', _sus)]),
    'horns': lambda: dict(kind='sus', layers=[sf_stereo(FL, r'French Horns', _sus, _fluid_key)]),
    'horn': lambda: dict(kind='sus', layers=[tj('french-horn', _wind, skip=('A1', 'C2'))]),
    'trombone': lambda: dict(kind='sus', layers=[tj('trombone', _wind, skip=('Gs2', 'C3', 'Ds3', 'Gs3', 'As3', 'D4', 'As1'))]),
    'tuba': lambda: dict(kind='sus', layers=[tj('tuba', _wind)]),
    'trumpet': lambda: dict(kind='sus', layers=[tj('trumpet', _wind, skip=('C3', 'F3', 'A3', 'As3'))]),
    'clarinet': lambda: dict(kind='sus', layers=[tj('clarinet', _wind, fix={'Fs6': -1})]),
    'flute': lambda: dict(kind='sus', layers=[tj('flute', _wind)]),
    'cello_solo': lambda: dict(kind='sus', layers=[tj('cello', _wind, skip=('E2', 'F2 v2', 'G2 v2', 'G3', 'As3', 'C4'), fix={'As4': 1})]),
    'harp': lambda: dict(kind='shot', layers=[tj('harp', _shot())]),
    'celesta': lambda: dict(kind='sus', layers=[sf_stereo(MS, r'Celesta', _short_loop)]),
    'glock': lambda: dict(kind='sus', layers=[sf_stereo(MS, r'Glocken', _short_loop)]),
    'timp': lambda: dict(kind='shot', layers=[sf_stereo(FL, r'Timpani', _timp, _fluid_key)]),
    'bassdrum': lambda: dict(kind='shot', layers=[sf_stereo(MS, r'(Orch Bass Drum|MBass-6 hit)', _perc)]),
    'cymbal': lambda: dict(kind='shot', layers=[sf_stereo(MS, r'MCym1 crash (pp2|mp1)', _perc), sf_stereo(MS, r'MCym1 crash (mf2|ff3)', _perc)]),
    'cymroll': lambda: dict(kind='sus', layers=[sf_stereo(MS, r'58_93_ROLL1', _roll)]),
    'piano_loud': piano_loud,
    'piano_noise': piano_noise,
}

BANKS.update({'piano_%02d' % v: (lambda v=v: piano_layer(v)) for v in range(1, PIANO_LAYERS + 1)})


def _timp(x, sr, key, l0, l1, n):
    # principal (1,1) mode measured by hand: harmonic sums do not fit a kettledrum
    root = key + {36: -.32, 38: 0.0, 43: .33}[key]
    f0 = 440 * 2 ** ((root - 69) / 12)
    # the (0,1) and (0,2) modes lie outside the 2:3:4:5 series that gives the drum its note: turn them down
    from scipy.signal import iirpeak, lfilter
    for ratio, cut, q in {36: ((1.70, .70, 5), (.92, .45, 8)), 38: ((1.77, .5, 7),), 43: ((1.727, .78, 6), (.903, .5, 8))}[key]:
        b, a = iirpeak(ratio * f0, q, fs=sr)
        x = x - cut * lfilter(b, a, x, axis=0)
    z = shot_zone(x, sr, key, tune=False, ref=.25)
    z['root'] = root
    return z


def _perc(x, sr, key, l0, l1, n):
    z = shot_zone(x, sr, key, tune=False, ref=.2)
    z['root'] = 60.0
    return z


def _roll(x, sr, key, l0, l1, n):
    z = sustain_zone(x, sr, key, l0, l1, tune=False, xf=.6)
    z['root'] = 60.0
    return z


def _short_loop(x, sr, key, l0, l1, n):
    """Struck bars with tiny loops: keep the attack, loop a single-cycle tail."""
    x = x.astype(np.float64)
    c = cents_off(x, sr, key)
    lv = level(x, sr, .01)
    on = max(0, int(np.argmax(lv > .1 * lv.max())) - int(.002 * sr))
    x, l0, l1 = x[on:l1 + 1], l0 - on, l1 - on
    k = (k_weight(x, sr) ** 2).mean(1)
    w = min(len(k), int(.12 * sr))
    x *= REF / np.sqrt(np.convolve(k, np.ones(w) / w, 'valid').max())
    x = _pad(x)
    a, b = l0 + PAD, l1 + PAD
    x[b:b + PAD] = x[a:a + PAD]
    return dict(x=x, sr=sr, root=key + c / 100, l0=float(a), l1=float(b), att=0.0, on=0.0, cents=c, key=key)


_mem = {}


def _soften(b):
    """1.5 ms fade-in: a trimmed recording must not begin on a step."""
    for zs in b.get('layers', []):
        for z in zs:
            n = int(.0015 * z['sr'])
            z['x'][PAD:PAD + n] *= (.5 - .5 * np.cos(np.pi * np.arange(n) / n)).astype(np.float32)[:, None]
    return b


def bank(name):
    if name not in _mem:
        os.makedirs(CACHE, exist_ok=True)
        p = os.path.join(CACHE, 'bank-%s-%s.pkl' % (name, VERSION))
        if os.path.exists(p):
            with open(p, 'rb') as f:
                _mem[name] = pickle.load(f)
        else:
            b = BANKS[name]()
            with open(p + '.tmp%d' % os.getpid(), 'wb') as f:
                pickle.dump(b, f, protocol=4)
            os.replace(p + '.tmp%d' % os.getpid(), p)
            _mem[name] = b
        _soften(_mem[name])
    return _mem[name]


if __name__ == '__main__':
    import sys
    for n in (sys.argv[1:] or list(BANKS)):
        b = bank(n)
        for li, zs in enumerate(b.get('layers', [])):
            print('%s layer %d: %d zones' % (n, li, len(zs)))
            if n.startswith('piano'):
                continue
            for z in zs:
                print('   %-24s root %6.2f (%+4.0f c) len %5.2f loop %.2f-%.2f rho %.2f att %.2f' % (
                    z.get('name', ''), z['root'], z.get('cents', 0), len(z['x']) / z['sr'], z['l0'] / z['sr'],
                    z['l1'] / z['sr'], z.get('rho', 0), z['att']))
