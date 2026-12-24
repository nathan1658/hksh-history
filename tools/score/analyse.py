"""Meters for people who cannot listen: loudness, balance, hits, clicks, picture.

    python analyse.py meters            stem-by-scene levels (balance of the mix)
    python analyse.py stems T0 T1 STEP  the same in short windows
    python analyse.py curve  FILE       momentary loudness, L/R, correlation per second
    python analyse.py hits              measured onset of every sync point, per stem
    python analyse.py clicks FILE
    python analyse.py stereo FILE       balance and mono compatibility per scene
    python analyse.py tone   FILE       third-octave balance per scene
    python analyse.py picture FILE OUT  spectrogram + loudness image
"""
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

import mix
from banks import k_weight
from engine import SR

SCENES = mix.SCENES


def lv(x):
    p = (k_weight(np.asarray(x, float), SR) ** 2).sum(1).mean()
    return -.691 + 10 * np.log10(p + 1e-12)


def meters():
    import render
    table = render.jobs()
    print('%-6s' % '' + ' '.join('%6s' % s[2][:6] for s in SCENES))
    for n in mix.STEMS:
        d = mix.process(n, table)[0]
        row = []
        for a, b, _ in SCENES:
            v = lv(d[int(a * SR):int(b * SR)])
            row.append('%6.1f' % v if v > -60 else '     .')
        print('%-6s' % n + ' '.join(row))


def stems(t0, t1, step):
    """Loudness of every stem in short windows: who carries the line?"""
    import render
    table = render.jobs()
    T = np.arange(t0, t1 - 1e-6, step)
    print('%-6s' % '' + ''.join('%6.5g' % t for t in T))
    tot = 0
    for n in mix.STEMS:
        a = np.array(mix.process(n, table)[0][int(t0 * SR):int(t1 * SR)], dtype=np.float64)
        tot = tot + a
        k = k_weight(a, SR)
        w = int(step * SR)
        v = [-.691 + 10 * np.log10((k[i * w:(i + 1) * w] ** 2).sum(1).mean() + 1e-12) for i in range(len(T))]
        if max(v) > -60:
            print('%-6s' % n + ''.join('%6.0f' % q if q > -60 else '     .' for q in v))
    k = k_weight(tot, SR)
    print('%-6s' % 'SUM' + ''.join('%6.1f' % (-.691 + 10 * np.log10((k[i * w:(i + 1) * w] ** 2).sum(1).mean() + 1e-12)) for i in range(len(T))))


def read(p):
    x, sr = sf.read(p, dtype='float64', always_2d=True)
    assert sr == SR, sr
    return x


def curve(p, step=1.0):
    x = read(p)
    k = k_weight(x, SR)
    print('   t   LUFS   peak   L-R   corr')
    for i in range(int(len(x) / SR / step)):
        a, b = int(i * step * SR), int((i + 1) * step * SR)
        s = x[a:b]
        m = -.691 + 10 * np.log10((k[a:b] ** 2).sum(1).mean() + 1e-12)
        l, r = np.sqrt((s ** 2).mean(0) + 1e-14)
        c = (s[:, 0] * s[:, 1]).mean() / (l * r)
        print('%5.1f %6.1f %6.1f %+5.1f %+5.2f  %s' % (i * step, m, 20 * np.log10(np.abs(s).max() + 1e-9), 20 * np.log10(l / r), c, '#' * int(max(0, m + 60))))


def stereo(p):
    """Per scene: loudness, L-R balance, correlation, what a mono speaker loses, crest."""
    x = read(p)
    print('scene     LUFS   L-R   corr  mono-loss  low<150Hz corr  crest')
    lo = sosfilt(butter(4, 150, fs=SR, output='sos'), x, axis=0)
    for a, b, n in SCENES + [(0, 280, 'ALL')]:
        s, l = x[int(a * SR):int(b * SR)], lo[int(a * SR):int(b * SR)]
        cor = lambda q: (q[:, 0] * q[:, 1]).mean() / np.sqrt((q[:, 0] ** 2).mean() * (q[:, 1] ** 2).mean() + 1e-20)
        m = s.mean(1)[:, None].repeat(2, 1)
        print('%-7s %6.1f %+5.1f %+6.2f %8.1f %14.2f %9.1f' % (n, lv(s), 10 * np.log10((s[:, 0] ** 2).mean() / (s[:, 1] ** 2).mean()), cor(s), lv(m) - lv(s), cor(l),
                                                               20 * np.log10(np.abs(s).max()) - 10 * np.log10((s ** 2).mean())))


def tone(p):
    """Third-octave spectrum per scene, relative to the 250-500 Hz region."""
    x = read(p).mean(1)
    fc = [31, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000]
    print('%-7s' % 'scene' + ''.join('%6s' % (f if f < 1000 else '%gk' % (f / 1000)) for f in fc))
    for a, b, n in SCENES + [(0, 280, 'ALL')]:
        s = x[int(a * SR):int(b * SR)]
        nf = 32768
        P = np.zeros(nf // 2 + 1)
        for i in range(0, len(s) - nf, nf // 2):
            P += np.abs(np.fft.rfft(s[i:i + nf] * np.hanning(nf))) ** 2
        f = np.fft.rfftfreq(nf, 1 / SR)
        v = np.array([P[(f >= c / 2 ** (1 / 6)) & (f < c * 2 ** (1 / 6))].sum() for c in fc])
        v = 10 * np.log10(v + 1e-12)
        ref = 10 * np.log10(np.mean(10 ** (v[9:13] / 10)))
        print('%-7s' % n + ''.join('%6.0f' % (q - ref) for q in v))


def onset(x, t, before=.06, after=.09):
    """When the 2 ms envelope passes half of the new note's peak (above what was already sounding)."""
    a = int((t - before) * SR)
    s = np.asarray(x[a:int((t + after) * SR)], dtype=np.float64).mean(1)
    s = sosfilt(butter(1, 60, 'high', fs=SR, output='sos'), s)
    w = int(.002 * SR)
    e = np.sqrt(np.convolve(s ** 2, np.ones(w) / w, 'same') + 1e-14)
    floor = e[int(.01 * SR):int(.035 * SR)].max()
    pk = e[int((before - .02) * SR):].max()
    if pk < 1.6 * floor:
        return None
    lim = floor + .5 * (pk - floor)
    i0 = int((before - .025) * SR)
    return a / SR + (i0 + int(np.argmax(e[i0:] > lim))) / SR


HITS = [(12.0, 'title, lamp motif', 'pf bells'), (20.0, 'theme A', 'pf'), (52.0, 'storm', 'pf timp drum'), (55.0, 'thunder hit 1', 'pf timp drum perc lbr'),
        (60.0, 'thunder hit 2', 'pf timp drum perc lbr'), (65.0, 'single piano note', 'pf'), (72.0, '1932', 'pf cb'), (96.0, 'cadence 1932', 'pf timp drum perc'),
        (116.0, '1956 light', 'pf harp bells'), (140.0, 'south wing complete', 'bells'), (144.0, '1991', 'pf timp drum'), (172.0, 'phase one complete', 'pf timp drum perc bells'),
        (184.0, '2005', 'pf timp drum'), (204.0, 'TOPPING OUT', 'pf timp drum perc lbr hn'), (208.0, 'facade', 'pf timp'), (212.0, 'facade', 'pf timp drum perc'),
        (216.0, 'facade', 'pf timp drum'), (220.0, 'CLIMAX', 'pf timp drum perc lbr hn'), (224.0, '2022 piano', 'pf'), (252.0, 'home cadence', 'pf timp drum'),
        (260.0, 'lamp, epilogue', 'pf bells'), (272.0, 'last low D', 'pf')]


def hits(p=None):
    """Physical onsets in the finished stems (dry + early reflections, after every fader)."""
    import render
    table = render.jobs()
    for t, n, st in HITS:
        r = []
        for q in st.split():
            o = onset(mix.process(q, table)[0], t)
            r.append('%s %s' % (q, '--' if o is None else '%+.0f' % ((o - t) * 1000)))
        print('%8.3f  %-22s %s ms' % (t, n, '  '.join(r)))


def clicks(p, thr=9.0):
    """Isolated discontinuities: residual of a short linear predictor against its neighbourhood."""
    x = read(p)
    found = 0
    for c in (0, 1):
        y = x[:, c]
        d = y[3:] - 3 * y[2:-1] + 3 * y[1:-2] - y[:-3]
        w = 2400
        n = len(d) // w * w
        s = np.sqrt((d[:n].reshape(-1, w) ** 2).mean(1)) + 1e-7
        m = np.abs(d[:n].reshape(-1, w)).max(1)
        for i in np.nonzero(m / s > thr)[0]:
            j = i * w + int(np.argmax(np.abs(d[i * w:(i + 1) * w])))
            print('ch%d %9.4f s  crest %.1f  size %.5f' % (c, j / SR, m[i] / s[i], m[i]))
            found += 1
    print('%d candidates' % found)


def picture(p, out, t0=0, t1=None):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    x = read(p)
    t1 = t1 or len(x) / SR
    x = x[int(t0 * SR):int(t1 * SR)]
    nf = 8192
    hop = max(512, len(x) // 2200)
    w = np.hanning(nf)
    fr = np.arange(0, len(x) - nf, hop)
    S = np.stack([np.abs(np.fft.rfft(x[i:i + nf].mean(1) * w)) for i in fr], 1) / (w.sum() / 2)
    f = np.fft.rfftfreq(nf, 1 / SR)
    lf = np.geomspace(28, 18000, 480)
    im = np.stack([np.interp(lf, f, S[:, i]) for i in range(S.shape[1])], 1)
    fig, ax = plt.subplots(2, 1, figsize=(20, 11), height_ratios=[4, 1.3], sharex=True, constrained_layout=True)
    ax[0].imshow(20 * np.log10(im + 1e-7), origin='lower', aspect='auto', extent=[t0, t1, 0, 480], vmin=-105, vmax=-28, cmap='magma')
    tk = [30, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000]
    ax[0].set_yticks([np.interp(np.log(v), np.log(lf), np.arange(480)) for v in tk], [str(v) for v in tk])
    k = k_weight(x, SR)
    st = int(.4 * SR)
    m = [-.691 + 10 * np.log10((k[i:i + st] ** 2).sum(1).mean() + 1e-12) for i in range(0, len(x) - st, st // 4)]
    ax[1].plot(t0 + np.arange(len(m)) * .1 + .2, m, lw=1)
    ax[1].set_ylim(-60, 0)
    ax[1].grid(alpha=.4)
    for a in ax:
        for s in SCENES:
            if t0 <= s[0] < t1:
                a.axvline(s[0], color='c' if a is ax[0] else 'k', lw=.6, alpha=.6)
    for s in SCENES:
        if t0 <= s[0] < t1:
            ax[1].text(s[0] + .3, -4, s[2], fontsize=8, va='top')
    ax[1].set_xticks(np.arange(np.ceil(t0 / 4) * 4, t1 + .1, 4 if t1 - t0 > 100 else 1))
    ax[1].tick_params(axis='x', labelsize=7)
    fig.savefig(out, dpi=75)


if __name__ == '__main__':
    c = sys.argv[1]
    if c == 'meters':
        meters()
    elif c == 'curve':
        curve(sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 1.0)
    elif c == 'stems':
        stems(*map(float, sys.argv[2:5]))
    elif c == 'picture':
        picture(sys.argv[2], sys.argv[3], *map(float, sys.argv[4:6]))
    else:
        dict(hits=hits, clicks=clicks, tone=tone, stereo=stereo)[c](*sys.argv[2:3])
