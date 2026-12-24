"""No. 2 Village Road / 山村道二號: the score itself.

60 BPM, 4/4: one beat is one second, one bar is four seconds, so every number
below is simultaneously a musical position and a film time code.

  L   lamp motif     1 5 9 6 8 5      D A E B D A      two rising fifths, then the
                                                       lamp swings: two falling fourths
  A   home theme     L in long notes; each phrase tops out one storey higher (E, F#, A)
                     and its last cadence is refused in 1922 (storm) and 1956 (the city
                     speeds up) and only granted at 252 s.
  B   climbing theme a long note, two steps down, two steps up, next storey

Key plan: D  | d (storm) | G -> A | d over A | F | d -> D | D | b -> D | D
"""
import math
import re

from players import bars, desks, piano, shots, sustain
import textures as tx

LENGTH = 280.0
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def P(n):
    """'F#4' / 'Bb3' -> MIDI, C4 = 60."""
    if isinstance(n, (int, float)):
        return n
    m = re.match(r'([A-G])(#|b)?(-?\d)$', n)
    return NOTE[m[1]] + {'#': 1, 'b': -1, None: 0}[m[2]] + 12 * (int(m[3]) + 1)


def line(t, text, **o):
    """'D4/1 A4+E5/1.5 -/.5' -> notes starting at second t; '-' rests, '>' accents."""
    out = []
    for tok in text.split():
        body, d = tok.split('/')
        acc = body.endswith('>')
        d = eval(d.replace('t', '*1/3'), {})   # '2t' = two triplet eighths
        for n in body.rstrip('>').split('+'):
            if n != '-':
                q = dict(o)
                if acc:
                    q['acc'] = q.get('acc', 0) + 4
                out.append((t, d, P(n), q))
        t += d
    return out


def vel(notes, vs):
    return [(t, d, m, dict(o, v=v)) for (t, d, m, o), v in zip(notes, vs, strict=True)]


def shift(notes, semis=0, dt=0., **o):
    return [(t + dt, d, m + semis, dict(q, **o)) for t, d, m, q in notes]


def cell(root, t, step=.25, octs=0):
    """Lamp cell 1 5 9 8 5 8 9 5 on a root: the engine of the building scenes."""
    r = P(root) + 12 * octs
    return [(t + i * step, step, r + k, {}) for i, k in enumerate((0, 7, 14, 12, 7, 12, 14, 7))]


# --------------------------------------------------------------------------
# themes
LAMP = (0, .52), (.52, .53), (1.05, 1.5), (2.55, .54), (3.09, 1.51), (4.6, 3.3)


def lamp(t, root='D5', k=1.0, n=6, last=3.4):
    r = P(root)
    out = []
    for i, ((a, d), iv) in enumerate(zip(LAMP, (0, 7, 14, 9, 12, 7))):
        if i < n:
            out.append((t + a * k, (last if i == n - 1 else d * k), r + iv, {}))
    return out


THEME_A = ['D4/1 A4/1 E5/1.5 B4/.5', 'D5/1.5 A4/.5 F#4/2',
           'D4/1 A4/1 F#5/1.5 C#5/.5', 'E5/1.5 B4/.5 A4/2',
           'E4/1 B4/1 A5/1.5 E5/.5', 'G5/1.5 D5/.5 B4/2',
           'A4/1 D5/1 F#5/1.5 E5/.5', 'D5/4']


# --------------------------------------------------------------------------
# Tempo map. Two-bar phrases lean forward, then take their time; every second bar
# line falls exactly on the picture grid. (from, to, phrase length, seconds)
RUBATO = [(20, 52, 8, .062), (100, 116, 8, .075), (116, 140, 8, .024), (176, 184, 8, .03), (224, 256, 8, .062), (256, 260, 4, .02)]


def warp(t):
    for a, b, p, amp in RUBATO:
        if a <= t < b:
            x = ((t - a) % p) / p
            return t - amp * math.sin(2 * math.pi * x) - .25 * amp * math.sin(4 * math.pi * x)
    return t


class Score:
    """Collects (stem -> player calls) and a flat note log for the analyser."""

    def __init__(self):
        self.stems = {}
        self.log = []

    def add(self, stem, fn, *a, **k):
        a = list(a)
        for i, x in enumerate(a):
            if isinstance(x, list) and x and isinstance(x[0], tuple):
                if fn is piano and i == 1:                      # pedal (down, up)
                    a[i] = [(warp(p), warp(q)) for p, q in x]
                elif len(x[0]) == 4 and isinstance(x[0][3], dict):
                    a[i] = [(warp(t), warp(t + d) - warp(t), m, o) for t, d, m, o in x]
        self.stems.setdefault(stem, []).append((fn, tuple(a), k))
        for x in a:
            if isinstance(x, list) and x and isinstance(x[0], tuple) and len(x[0]) in (3, 4) and x[0][2] > 11:
                self.log += [(stem, n[0], n[1], n[2], n[3].get('v') if len(n) > 3 and isinstance(n[3], dict) else None) for n in x]


S = Score()

SEAT = dict(
    vn1=desks(4, -.52, .26, seed='vn1'), vn2=desks(3, -.2, .2, seed='vn2'),
    vla=desks(3, .16, .18, seed='vla'), vc=desks(3, .44, .2, seed='vc'),
    cb=desks(2, .3, .12, det=3, seed='cb', width=.5), solo=desks(1, .06, 0, seed='solo', width=.4),
    soli=desks(3, .16, .16, det=6, seed='soli'), hn=desks(3, -.32, .22, seed='hn', width=.5),
    hn1=desks(1, -.25, 0, seed='hn1', width=.4), tbn=desks(3, .36, .16, seed='tbn', width=.5),
    tuba=desks(1, .42, 0, seed='tuba', width=.4), choir=desks(4, 0, .62, det=7, seed='choir', width=.7),
    cl=desks(1, -.1, 0, seed='cl', width=.4), fl=desks(1, .1, 0, seed='fl', width=.4),
    vla2=desks(3, -.42, .2, seed='vla2'), harp=desks(1, -.42, 0, seed='harp', width=.6), harp2=desks(1, .55, 0, seed='harp2', width=.6), timp=desks(1, .1, 0, seed='timp', width=.7),
    drum=desks(1, 0, 0, seed='drum', width=.8))


def strings(part, notes, dyn, seed, **k):
    bk = {'vn1': 'vln', 'vn2': 'vln', 'vla': 'vla', 'vc': 'vc', 'cb': 'cb'}[part]
    S.add(part, sustain, bk + '_sus', notes, dyn, SEAT[part], seed, **k)


def trem(part, notes, dyn, seed, **k):
    bk = {'vn1': 'vln', 'vn2': 'vln', 'vla': 'vla', 'vc': 'vc', 'cb': 'cb'}[part]
    S.add(part, sustain, bk + '_trem', notes, dyn, SEAT[part], seed, **{'leg': 0, 'attack': .15, 'release': .25, **k})


def spic(part, notes, dyn, seed, **k):
    bk = {'vn1': 'vln', 'vn2': 'vln', 'vla': 'vla', 'vc': 'vc', 'cb': 'cb'}[part]
    S.add(part, shots, bk + '_spic', notes, SEAT[k.pop('seat', part)], seed, dyn=dyn, **{'gain': 3.0, 'release': .14, **k})


def pizz(part, notes, dyn, seed, **k):
    bk = {'vn1': 'vln', 'vn2': 'vln', 'vla': 'vla', 'vc': 'vc', 'cb': 'cb'}[part]
    S.add(part, shots, bk + '_pizz', notes, SEAT[part], seed, dyn=dyn, **{'gain': 3.0, 'release': .3, 'let_ring': True, **k})


def accents(step, pattern, amount=.12):
    """Turn a grouping such as (3,3,2) into per-step level offsets."""
    out = []
    for g in pattern:
        out += [amount] + [-amount * .5] * (g - 1)
    return lambda i: out[i % len(out)]


def accented(notes, pattern=(3, 3, 2), amount=.12, step=.25):
    f = accents(step, pattern, amount)
    return [(t, d, m, dict(o, v=f(int(round((t % 4) / step))))) for t, d, m, o in notes]


# ==========================================================================
def prologue():                                    # 0-20: mist, one lamp
    strings('cb', line(.6, 'D2/19.6'), [(0, .0), (3, .16), (8, .24), (12, .30), (16, .25), (20.2, .06)], 'p.cb',
            attack=2.5, release=1.5, swell=0)
    trem('cb', line(3, 'D2/8.5'), [(3, .02), (8, .16), (11.5, .03)], 'p.cbt', attack=2, release=1.5)
    strings('vc', line(2.0, 'A2/6.2 B2/3.9 A2/3.9 B2/4'), [(2, .02), (6, .2), (9, .27), (12, .22), (17, .24), (20.2, .05)],
            'p.vc1', attack=2., release=1.4)
    strings('vc', line(4.0, 'D3/8.1 E3/3.9 D3/4'), [(4, .02), (8, .22), (12, .22), (17, .24), (20.2, .05)],
            'p.vc2', attack=2., release=1.4)
    strings('vla', line(6.0, 'A3/2.1 G3/3.9 A3/4 G3/4'), [(6, .02), (9, .22), (12, .18), (17, .25), (20.2, .04)],
            'p.vla', attack=1.8, release=1.4)
    # thin, high, cold: violins senza vibrato far away, a little light at the title
    strings('vn1', line(4.5, 'A5/7.4 E6/4.1 D6/4'), [(4.5, .0), (8.5, .15), (11.8, .13), (13, .2), (17, .2), (20.4, .02)],
            'p.vn1', attack=3., release=1.6, soft_only=True, bright=-.5)
    trem('vn2', line(7.5, 'E5/4.4 A4/4 B4/3.9'), [(7.5, .0), (10, .12), (13, .14), (17, .17), (20.2, .02)], 'p.vn2',
         attack=2.4, release=1.4)
    S.add('tex', tx.air, 0, 20.5, [(0, 0), (3, .7), (9, 1), (13, .6), (20.5, 0)], 380, 1500, 'air1')
    S.add('sub', tx.sub, [(12.0, 6.5, P('D1'), .5)], .35)
    # the lamp is lit (title)
    pf(vel(lamp(12), (50, 45, 57, 43, 50, 41)) + vel(line(12, 'D2/4 G2/3.9'), (27, 24)) +
       vel(line(12, 'D1/4'), (18,)) + vel(line(16, 'D3/3.9'), (25,)),
       [(11.9, 15.97), (16.05, 19.92)])
    bell(vel(lamp(12), (.42, .38, .5, .36, .42, .32)))


def pf(notes, pedals, **k):
    S.add('pf', piano, notes, pedals, **k)


def bell(notes, name='celesta', stem='bells', **k):
    S.add(stem, bars, name, notes, 'bell', **{'pan': -.2, 'width': .5, **k})


def theme_piano(t, bars_, rh_v, lh, lh_v, pedals, octave=None, extra=()):
    """Right hand sings theme A, left hand breathes in broken chords."""
    n = []
    for i, k in enumerate(bars_):
        n += vel(line(t + 4 * i, THEME_A[k]), rh_v[i])
    for a, txt, vv in lh:
        n += shift(vel(line(a, txt), vv), dt=.012)
    pf(n + list(extra), pedals)


def garden_house():                                # 20-52: theme A
    rh = [(46, 48, 60, 45), (56, 43, 47), (45, 48, 62, 48), (57, 45, 43), (47, 51, 66, 52), (63, 50, 49), (49, 54, 67, 58)]
    lh = [
        (20, 'D2/.5 A2/.5 E3/.5 F#3/.5 A3/1 F#3/1', (38, 30, 31, 34, 33, 27)),
        (24, 'B1/.5 F#2/.5 D3/.5 F#3/.5 A3/1 D3/1', (37, 29, 31, 33, 30, 27)),
        (28, 'G2/.5 D3/.5 A3/.5 B3/.5 D3/.5 A3/.5 B3/.5 A3/.5', (38, 30, 32, 34, 28, 28, 30, 26)),
        (32, 'E2/.5 B2/.5 G3/.5 B3/.5 -/.5 E3/1 -/.5', (37, 29, 32, 31, 29)),
        (34, 'A2/1.9', (35,)), (35, 'D4/.5 C#4/.45', (33, 29)),
        (36, 'F#2/.5 C#3/.5 E3/.5 A3/.5 C#3/1 A3/1', (40, 31, 32, 35, 30, 29)),
        (40, 'G2/.5 D3/.5 A3/.5 B3/.5 D3/1 B3/1', (41, 32, 33, 35, 30, 30)),
        (44, 'A2/.5 D3/.5 F#3/.5 A3/.5 A1/.5 E3/.5 G3/.5 D4/.5', (41, 32, 34, 35, 40, 33, 35, 36)),
        (48, 'A1/.5 E3/.5 G3/.5 C#4/.5 G3/1', (40, 31, 33, 34, 24)),
    ]
    ped = [(19.95, 23.9), (24.03, 27.9), (28.03, 31.9), (32.03, 33.93), (34.04, 35.46), (35.53, 35.9), (36.03, 39.9), (40.03, 43.9),
           (44.03, 45.93), (46.04, 47.93), (48.04, 52.0)]
    theme_piano(20, range(7), rh, lh, None, ped, extra=vel(line(48, 'E5/3.9'), (52,)))
    d = [(36, .04), (38, .24), (42, .34), (46, .44), (48.5, .40), (50.5, .36), (52, .5)]
    strings('vc', line(36, 'F#2/4 G2/4 A2/8'), d, 'a.vc2', attack=1.2, release=.6)
    strings('vc', line(36, 'C#3/4 D3/4 F#3/2 E3/6'), d, 'a.vc1', attack=1.2, release=.6)
    strings('vla', line(36, 'A3/4 B3/4 A3/2 G3/6'), d, 'a.vla', attack=1.2, release=.6)
    strings('vn2', line(36, 'E4/4 D4/6 D4/2 C#4/4'), d, 'a.vn2', attack=1.2, release=.6)
    strings('cb', line(40, 'G1/4 A1/8'), [(40, .05), (43, .28), (46, .38), (50, .34), (52, .5)], 'a.cb', attack=1., release=.4)
    # violins answer, then reach for a cadence that does not come
    strings('vn1', line(42, '-/2 A4/1 D5/1 F#5/1.5 E5/.5 E5/3.8'), [(44, .1), (46, .36), (47.5, .42), (50, .3), (52, .42)],
            'a.vn1', attack=.5, release=.4, vib=0)
    # B flat creeps in under the dominant: the hill is about to move
    trem('vc', line(49.6, 'Bb2/2.4'), [(49.6, .02), (52, .5)], 'a.cloud', attack=1.2)
    trem('vla', line(50, 'Bb3/2'), [(50, .02), (52, .46)], 'a.cloud2', attack=1.2)
    S.add('timp', tx.roll, 'timp', 50.2, 51.95, P('A2'), [(50.2, .02), (51.9, .34)], 'a.roll')


def landslide():                                   # 52-72: storm 1926, silence, light
    # falling bass: D, C#, C, B, Bb ... (A)
    d = [(52, .34), (54.8, .56), (55.1, .74), (56.2, .52), (58, .62), (59.8, .76), (60.1, .92), (61, .76), (63.95, .92)]
    trem('cb', line(52, 'D2/3 C#2/3 C2/2 B1/2 Bb1/1.97'), d, 's.cb', release=.1)
    trem('vc', line(52, 'D3/3 E3/3 F3/2 F3/2 E3/1.97'), d, 's.vc', release=.1)
    trem('vla', line(52, 'F3/3 G3/3 A3/2 Ab3/2 G3/1.97'), d, 's.vla1', release=.1)
    trem('vla', line(52, 'A3/3 Bb3/3 D4/2 D4/2 Db4/1.97'), d, 's.vla2', release=.1)
    trem('vn2', line(52, 'D4/3 C#4/3 F4/2 F4/2 E4/1.97'), d, 's.vn2', release=.1)
    trem('vn2', line(53, 'F4/2 E4/3 A4/2 B4/2 Bb4/1.97'), d, 's.vn2b', release=.1)
    trem('vn1', line(52, 'A4/2 Bb4/1 Bb4/1 C5/1 C#5/1 D5/2 F5/1 Ab5/1 G5/1 Bb5/.97'), d, 's.vn1', release=.1)
    # the slope: pulses that halve twice
    low = [(52, .5, 'D'), (53, .5, 'D'), (54, .5, 'D'), (54.5, .5, 'D')] + \
          [(55 + i * .5, .4, 'C#') for i in range(6)] + [(58 + i * .5, .4, 'C') for i in range(2)] + \
          [(59 + i * .25, .25, 'C') for i in range(4)] + [(60 + i * .25, .25, 'B') for i in range(8)] + \
          [(62 + i * .25, .25, 'Bb') for i in range(8)]
    pl = [(52, .42), (54.5, .56), (55, .8), (56.5, .6), (59.9, .82), (60, .95), (61, .84), (63.9, 1.0)]
    spic('vc', [(t, ln, P(n + '2'), {'v': .06 if abs(t % 1) < .01 else -.04}) for t, ln, n in low], pl, 's.pv', gain=5)
    spic('cb', [(t, ln, P(n + ('2' if n[0] in 'DC' else '1')), {'v': .06 if abs(t % 1) < .01 else -.05}) for t, ln, n in low], pl, 's.pc', gain=6)
    S.add('timp', shots, 'timp', [(52, 1, P('D2'), {'v': .42}), (53, 1, P('D2'), {'v': .46}), (54, 1, P('D2'), {'v': .54}),
                                  (55, 3, P('C#2'), {'v': .97}), (58, 1, P('C2'), {'v': .7}), (60, 2, P('B2'), {'v': 1.0})],
          SEAT['timp'], 's.t', let_ring=True, gain=4, near=.5)
    S.add('timp', tx.roll, 'timp', 56.4, 59.88, P('C2'), [(56.4, .1), (59.9, .7)], 's.r1')
    S.add('timp', tx.roll, 'timp', 60.6, 63.95, P('Bb1'), [(60.6, .45), (63.9, .98)], 's.r2')
    S.add('drum', shots, 'bassdrum', [(52, 2, 60, {'v': .4}), (55, 3, 58, {'v': 1.0}), (60, 3, 57, {'v': 1.06}), (62, 2, 60, {'v': .8})],
          SEAT['drum'], 's.bd', let_ring=True, gain=8)
    S.add('perc', shots, 'cymbal', [(55, 5, 53, {'v': .66}), (60, 4, 52, {'v': .82})], SEAT['drum'], 's.cy', gain=-2, tail=3.9, release=.3)
    S.add('sub', tx.sub, [(55, 3.2, P('C#1'), 1.0), (60, 3.2, P('B0'), 1.1)], .012)
    # thunder doubled by low brass and the bottom of the piano
    bd = [(54.6, .5), (55, .95), (55.8, .62), (57.8, .35), (59.4, .5), (60, 1.0), (61.5, .72), (63.95, .98)]
    S.add('lbr', sustain, 'trombone', line(55, 'C#2+G2+E3/2.6') + line(60, 'B1+F2+D3/1.95 Bb1+E2+Db3/2'), bd, SEAT['tbn'], 's.tb',
          attack=.04, release=.12, drive=.5, leg=0)
    S.add('lbr', sustain, 'tuba', line(55, 'C#2/2.6') + line(60, 'B1/1.95 Bb1/2'), bd, SEAT['tuba'], 's.tu', attack=.04, release=.12, leg=0)
    S.add('hn', sustain, 'horns', line(55, 'G3+Bb3/2') + line(60, 'F3+Ab3/1.95 G3+Db4/2'), bd, SEAT['hn'], 's.hn', attack=.05,
          release=.12, drive=.6, leg=0)
    slide = 'Ab4/.25 F4/.25 D4/.25 B3/.25 F4/.25 D4/.25 B3/.25 Ab3/.25 E4/.25 Db4/.25 Bb3/.25 G3/.25 Db4/.25 Bb3/.25 G3/.25 E3/.24'
    sv = [62 + 2.4 * i + (8 if i % 4 == 0 else 0) for i in range(16)]
    pf(vel(line(52, 'D1/1 D1/1 D1/.5 D1/.5'), (46, 50, 58, 52)) + vel(line(52, 'D2/1 D2/1 D2/.5 D2/.5'), (40, 44, 52, 46)) +
       vel(line(55, 'C#1+C#2+G1/3 C1+C2/2 B0+B1+F1/2 Bb0+Bb1/1.95', fix=1), (108, 104, 88, 78, 74, 114, 112, 98, 92, 88)) +
       vel(line(60, slide), sv) + vel(shift(line(60, slide), -12), sv),
       [(51.98, 54.9), (54.99, 57.9), (58, 59.93), (59.99, 60.9), (61, 61.95), (62.02, 62.95), (63.02, 63.9)])
    # ---- 64.0 everything stops; 65.0 one note; 66 light
    pf(vel(line(65, 'A4/5', fix=1), (64,)) + vel(line(68.5, 'G4/.5 D5/1'), (30, 34)) +
       vel(line(70, 'D3/.5 A3/.25 D4/.25 F#4/.25 A4/.25 D5/.25 F#5/.25'), (32, 32, 34, 37, 40, 43, 48)),
       [(64.9, 69.9), (70.0, 71.95)])
    lt = [(66, .0), (68, .26), (70, .34), (72, .56)]
    strings('vn1', line(66, 'A5/2 C6/1 D6/1 E6/1.5 D6/2.4'), lt, 'l.vn1', attack=1.6, release=.7, soft_only=True, bright=-.2)
    strings('vn2', line(66.2, 'E5/1.8 G5/3 F#5/1.1'), lt, 'l.vn2', attack=1.6, release=.7)
    strings('vla', line(66.4, 'C5/1.6 D5/2 D5/2.1'), lt, 'l.vla', attack=1.4, release=.7)
    strings('vla', line(66.5, 'A4/1.5 C5/2 A4/2.1'), lt, 'l.vla2', attack=1.4, release=.7)
    strings('vc', line(66.8, 'F3/1.2 E3/2 D3/2.1'), lt, 'l.vc', attack=1.2, release=.7)
    strings('vc', line(67, 'C4/1 G3/2 A3/2.1'), lt, 'l.vc2', attack=1.2, release=.7)
    S.add('harp', shots, 'harp', vel(line(66, 'F3/.5 C4/.5 G4/.5 A4/.5 E3/.5 C4/.5 G4/.5 D5/.5'), (.42, .4, .45, .42, .42, .42, .46, .5)) +
          vel(line(70, 'D3/.25 A3/.25 D4/.25 G4/.25 A4/.25 D5/.25 F#5/.25 A5/.25'), (.45, .45, .48, .5, .52, .55, .58, .62)),
          SEAT['harp'], 'l.harp', let_ring=True, release=.5, damp=(68, 70, 72))
    S.add('glint', tx.marktree, 70.2, 72.0, 'mt70', level=.3, up=True)
    bell(vel(line(66, 'F5/.5 C6/.5 G6/1.5 D6/.5 E6/1.5 G6/.5 A6/1'), (.3, .3, .4, .3, .38, .32, .36)), pan=.2)
    S.add('fl', sustain, 'flute', line(68, 'E5/1.5 G5/.5 A5/1.9'), [(68, .2), (70, .42), (72, .5)], SEAT['fl'], 'l.fl', attack=.2)


# theme B, first climb (G -> A), 1932 --------------------------------------
CLIMB32 = ['D5/2 B4/.5 A4/.5 B4/.5 D5/.5', 'E5/2 D5/.5 B4/.5 D5/.5 E5/.5', 'G5/2 E5/.5 D5/.5 E5/.5 G5/.5',
           'A5/2 F#5/.5 E5/.5 F#5/.5 A5/.5', 'B5/2 G#5/.5 F#5/.5 G#5/.5 B5/.5', 'C#6/1 A5/.5 B5/.5 C#6/1 B5/1', 'A5/3.6']
ARP32 = [(72, 4, 'G2 D3 G3 A3 B3 D4 G4 A4'), (76, 4, 'E2 B2 G3 B3 D4 E4 G4 B4'), (80, 4, 'C3 G3 B3 D4 E4 G4 B4 D5'),
         (84, 4, 'F#2 D3 F#3 A3 D4 E4 F#4 A4'), (88, 2, 'B2 F#3 A3 B3 D4 F#4 A4 B4'), (90, 2, 'G#2 E3 G#3 B3 E4 F#4 G#4 B4'),
         (92, 1, 'C#3 A3 C#4 E4 A4 B4 C#5 E5'), (93, 1, 'D3 A3 D4 F#4 A4 B4 D5 F#5'),
         (94, 1, 'E3 B3 E4 A4 B4 C#5 E5 A5'), (95, 1, 'E3 B3 D4 G#4 B4 D5 E5 G#5')]
IDX = (0, 3, 5, 1, 3, 5, 2, 4, 0, 3, 5, 1, 4, 6, 2, 5)


def central_block():                               # 72-100: 1932
    n = []
    for a, ln, tones in ARP32:
        tn = [P(x) for x in tones.split()]
        for i in range(int(ln * 4)):
            g = i % 8
            t = a + i * .25
            base = 44 + 26 * (t - 72) / 24
            n.append((t, .3, tn[IDX[i % 16]], {'v': base + (9 if g in (0, 3, 6) else -3)}))
    n += vel(line(96, 'A1+A2/3 -/1', fix=1), (84, 78)) + \
        vel(line(96, 'E3+C#4+E4+A4/3.8'), (62, 64, 62, 66)) + \
        vel(line(96.25, 'A4/.25 B4/.25 C#5/.25 E5/.25 A5/.25 B5/.25 C#6/.25 E6/1.5'), (60, 58, 58, 57, 56, 54, 52, 50))
    ped = [(a, a + ln - .06) for a, ln, _ in ARP32] + [(96, 99.7)]
    pf(n, ped)
    dy = [(72, .36), (80, .46), (88, .58), (92, .68), (95.5, .80), (96, .93), (96.7, .84), (98, .58), (100, .14)]
    lo = [(t, d + .04) for t, d in dy]
    # pizzicato feet
    bass = [(72, 'G1', 'D2'), (76, 'E1', 'B1'), (80, 'C2', 'G1'), (84, 'F#1', 'D2'), (88, 'B1', 'F#1'), (90, 'G#1', 'E1')]
    pz = []
    for a, r, f in bass:
        ln = 4 if a < 88 else 2
        pz += [(a, 1, P(r), {'v': .06}), (a + 1.5, .5, P(f), {'v': -.05})]
        if ln == 4:
            pz += [(a + 2, 1, P(r), {'v': .02}), (a + 3, .5, P(f), {'v': -.04}), (a + 3.5, .5, P(r), {'v': -.02})]
    pz += [(92, 1, P('C#2'), {}), (93, 1, P('D2'), {}), (94, 1, P('E2'), {}), (95, 1, P('E1'), {})]
    pizz('cb', pz, lo, 'b.pcb')
    pizz('vc', shift(pz, 12), lo, 'b.pvc')
    strings('cb', line(92, 'C#2/1 D2/1 E2/1 E1/1 A1/3.4'), dy, 'b.cb', attack=.12, release=.8)
    # off-beat violas, then everybody's bows get shorter
    v1 = ['B3+D4', 'B3+E4', 'B3+E4', 'A3+D4', 'B3+D4', 'B3+E4']
    off = []
    for i, ch in enumerate(v1):
        a, ln = 72 + 4 * i, 4
        if i == 4:
            ln = 2
        if i == 5:
            a, ln = 90, 2
        for k in range(int(ln * 2)):
            t = a + k * .5
            if t < 80:
                if k % 2:
                    off += line(t, ch + '/.3')
            else:
                off += line(t, ch + '/.25')
                off += [(x[0] + .25, x[1], x[2], {'v': -.1}) for x in line(t, ch + '/.25')]
    spic('vla', off, [(t, d - .04) for t, d in dy], 'b.svla')
    pat = []
    for a, ln, tones in ARP32[2:]:
        tn = [P(x) for x in tones.split()][-4:]
        for i in range(int(ln * 4)):
            pat.append((a + i * .25, .22, tn[(0, 2, 1, 3)[i % 4]], {'v': .08 if i % 8 in (0, 3, 6) else -.07}))
    spic('vn2', [x for x in pat if x[0] >= 80], [(80, .24), (84, .42), (92, .62), (95.9, .8)], 'b.svn2')
    # theme B climbs a storey a bar
    low8 = [shift(line(72 + 4 * i, x), -12) for i, x in enumerate(CLIMB32[:6])]
    strings('vla', low8[0] + low8[1] + low8[2], [(72, .4), (78, .55), (84, .6)], 'b.mvla', gain=3.5)
    strings('vc', low8[0] + low8[1] + low8[2] + low8[3] + low8[4] + low8[5] + shift(line(96, CLIMB32[6]), -12),
            [(72, .42), (80, .56), (88, .64), (95.6, .80), (96, .9), (97, .76), (100, .1)], 'b.mvc', gain=3)
    top = sum([line(80 + 4 * i, x) for i, x in enumerate(CLIMB32[2:])], [])
    strings('vn1', top, [(80, .34), (84, .55), (92, .72), (95.6, .84), (96, .94), (97, .8), (100, .1)], 'b.mvn1', attack=.4, gain=2)
    strings('vn2', shift(line(92, 'C#6/1 A5/.5 B5/.5 C#6/1 B5/1 A5/3.6'), -12) + line(96, 'C#5/3.6'),
            [(92, .66), (95.6, .80), (96, .9), (97, .76), (100, .1)], 'b.mvn2', attack=.3)
    # horns warm the middle from 84
    hn = line(84, 'A3+D4+F#4/4 B3+D4+F#4/2 B3+E4+G#4/2 A3+C#4+E4/1 A3+D4+F#4/1 A3+D4+E4/1 G#3+D4+E4/1 A3+C#4+E4/3.5')
    S.add('hn', sustain, 'horns', hn, [(84, .1), (88, .45), (92, .56), (95.6, .72), (96, .86), (97, .72), (100, .1)], SEAT['hn'], 'b.hn', attack=.35, drive=.2)
    S.add('hn', sustain, 'horns', line(88, 'B3/2 E4/2 E4/1 F#4/1 E4/2 C#4/3.5'), [(88, .3), (95.6, .7), (100, .1)], SEAT['hn1'], 'b.hn1', attack=.3)
    S.add('fl', sustain, 'flute', shift(line(88, CLIMB32[4]) + line(92, CLIMB32[5]) + line(96, 'E6/3')), [(88, .3), (92, .5), (96, .6), (99, .15)],
          SEAT['fl'], 'b.fl', gain=-3)
    S.add('harp', shots, 'harp', vel(line(95, 'E3/.125 B3/.125 E4/.125 G#4/.125 B4/.125 D5/.125 E5/.125 G#5/.125 A5/2'),
                                     (.5, .5, .55, .55, .6, .6, .65, .7, .7)), SEAT['harp'], 'b.harp', let_ring=True, release=.4, damp=(96,))
    S.add('timp', tx.roll, 'timp', 94.2, 95.96, P('E2'), [(94.2, .12), (95.9, .66)], 'b.roll')
    S.add('timp', shots, 'timp', [(96, 3, P('A2'), {'v': .74}), (97.5, 2, P('A2'), {'v': .3})], SEAT['timp'], 'b.t', let_ring=True, near=.5)
    S.add('perc', tx.cymswell, 92.8, 96.0, [(92.8, .0), (95.95, .52)], 'b.sw')
    S.add('perc', shots, 'cymbal', [(96, 3.2, 59, {'v': .5})], SEAT['drum'], 'b.cy', gain=-4, release=1.0)
    S.add('drum', shots, 'bassdrum', [(96, 3, 60, {'v': .62})], SEAT['drum'], 'b.bd', let_ring=True, gain=5)
    bell(vel(lamp(96.5, 'A5', .8, n=5, last=.9), (.5, .44, .5, .4, .42)))      # block complete: lamp lit, last note withheld
    bell(vel(lamp(96.5, 'A5', .8, n=5, last=.9), (.4, .34, .42, .3, .3)), 'glock', gain=-10, pan=.15)


def occupation():                                  # 100-116: almost nothing
    dr = [(99.5, .08), (101, .22), (105, .26), (109, .31), (113, .22), (116.2, .28)]
    strings('cb', line(99.5, 'A1/16.6'), dr, 'o.cb', attack=1.5, release=1.0, swell=0)
    strings('vc', line(100, 'E2/15.2 F2/1'), [(100, .05), (103, .2), (109, .26), (114, .18), (116.2, .28)], 'o.vc', attack=2., release=.8, swell=0)
    trem('vla', line(102, 'A3/3.1 Bb3/2 A3/4 Bb3/1.6 A3/3.3'), [(102, .02), (105.5, .17), (108, .12), (111.6, .2), (114, .06), (116, .02)], 'o.vla', attack=1.2, release=.8)
    trem('vn2', line(104, 'E5/11'), [(104, .0), (110, .1), (115, .02)], 'o.vn2', attack=2.5, release=1.)
    # the home theme with its ninth crushed to a minor sixth: three desks and one voice
    ln = line(101, 'D3/1 A3/1 Bb3/1.5 A3/.5 G3/1.5 F3/.5 E3/2 D3/1 A3/1 C4/1.5 Bb3/.5 A3/3.1')
    dy = [(101, .28), (103.4, .5), (105, .42), (108.6, .26), (109.5, .34), (111.6, .56), (113.2, .44), (116.1, .14)]
    S.add('solo', sustain, 'cello_solo', ln, dy, SEAT['solo'], 'o.solo', attack=.3, release=.9, leg=.13, gain=-1, bright=-.35)
    S.add('solo', sustain, 'vc_sus', ln, dy, SEAT['soli'], 'o.soli', attack=.35, release=.9, leg=.16, gain=-2)
    pf(vel(line(100, 'A0+A1/4', fix=1), (20, 18)) + vel(line(108.5, 'A0/4'), (17,)) +
       vel(lamp(113.5, 'D5', n=3, last=2.4), (25, 23, 27)), [(99.98, 104.5), (108.4, 112.5), (113.4, 116.0)])
    bell(vel(lamp(113.5, 'D5', n=3, last=2.4), (.2, .18, .22)))
    S.add('drum', shots, 'bassdrum', [(103.3, 3, 55, {'v': .24}), (110.8, 3, 54, {'v': .27})], SEAT['drum'], 'o.bd', let_ring=True, gain=4, bright=-1.6)


HARP56 = ['F2 C3 F3 A3 C4 A3 C3 F3 A3 C4 A3 F3', 'D2 A2 D3 F3 C4 F3 A2 D3 F3 C4 A3 F3',
          'Bb1 F2 D3 F3 A3 F3 F2 D3 F3 A3 F3 D3', 'G2 D3 G3 Bb3 D4 Bb3 C3 G3 Bb3 D4 Bb3 G3',
          'A2 E3 G3 C4 E4 C4 E3 G3 C4 E4 C4 G3', 'Bb2 F3 Bb3 D4 F4 D4 Bb2 F3 Bb3 Db4 Bb3 G3',
          'C3 F3 A3 C4 F4 A4 C3 G3 Bb3 C4 E4 Bb3']


def peace():                                       # 116-144: 1956, a lilt in 12/8
    h = []
    for i, tones in enumerate(HARP56):
        for k, x in enumerate(tones.split()):
            h.append((116 + 4 * i + k / 3, 1 / 3, P(x), {'v': (.56 if k in (0, 6) else .46 if k % 3 == 0 else .38) + .012 * i}))
    S.add('harp', shots, 'harp', h, SEAT['harp'], 'c.harp', let_ring=True, tail=3.0, gain=2, release=.4, damp=(120, 124, 128, 130, 132, 136, 139, 140, 142, 144))
    # lamp motif left hanging in 1945 finds its last note
    bell(vel(line(116, 'A5/3 -/1'), (.42,)) + vel(line(119.33, 'C6/1t D6/1t'), (.24, .26)))
    pf(vel(line(116, 'F2+C3/3.8 -/.2', fix=1), (36, 28)) + vel(line(116, 'A5/3.8'), (44,)) + vel(line(116, 'A3+F4/3.8'), (26, 26)), [(116.0, 119.9)])
    cl = line(116, 'F4/2t G4/1t C5/1 G5/4t D5/2t F5/4t C5/2t A4/5t C5/1t F4/2t A4/1t C5/1 A5/4t E5/2t G5/4t D5/2t C5/6t')
    S.add('cl', sustain, 'clarinet', cl, [(116, .5), (118.3, .62), (121, .5), (124, .52), (126.3, .7), (129, .6), (132, .3)], SEAT['cl'], 'c.cl',
          attack=.09, release=.25, leg=.07, vib=3, swell=1.8)
    fl = line(122, 'F5/2t G5/1t A5/1 C6/2t A5/1t') + line(130, 'E5/1t F5/1t G5/1t Bb5/2t A5/1t') + \
        shift(line(132, 'G4/2t A4/1t D5/1 C6/4t G5/2t Bb5/4t F5/2t D5/1 Db5/1 C5/2t D5/1t F5/1 A5/4t G5/2t'), 12)
    fl = [x if x[2] < 97 else (x[0], x[1], x[2] - 12, x[3]) for x in fl]
    S.add('fl', sustain, 'flute', fl, [(122, .42), (124, .5), (125, .4), (130, .44), (134, .6), (138, .5), (142, .62), (144, .5)], SEAT['fl'], 'c.fl',
          attack=.07, release=.22, leg=.06, gain=-2)
    d = [(116, .05), (118, .33), (124, .42), (132, .54), (136, .6), (139, .55), (142, .68), (144, .72)]
    strings('vc', line(116, 'C3/4 A2/4 D3/4 D3/2 E3/2 E3/4 F3/4 F3/2 G3/2'), d, 'c.vc', attack=.9)
    strings('vla', line(116, 'A3/4 F3/4 F3/4 F3/2 G3/2 G3/4 F3/3 G3/1 A3/2 Bb3/2'), d, 'c.vla', attack=.9)
    strings('vn2', line(116, 'C4/4 C4/4 A3/4 Bb3/4 C4/4 D4/3 Db4/1 C4/4'), d, 'c.vn2', attack=.9)
    mel = line(132, 'G4/2t A4/1t D5/1 C6/4t G5/2t Bb5/4t F5/2t D5/1 Db5/1 C5/2t D5/1t F5/1 A5/4t G5/2t')
    strings('vn1', line(120, 'C5/4 D5/4 C5/4') + mel, [(120, .05), (123, .3), (130, .34), (132, .5), (134, .7), (137, .66), (139, .56), (142.4, .76), (144, .7)],
            'c.vn1', attack=.5, gain=1.5, bright=-.7)       # old film stock: the top rolled off
    strings('vn2', shift(line(136, 'Bb5/4t F5/2t D5/1 Db5/1 C5/2t D5/1t F5/1 A5/4t G5/2t'), -12), [(136, .55), (139, .5), (142.4, .72), (144, .68)], 'c.vn2m', gain=0, bright=-.5)
    S.add('hn', sustain, 'horn', line(132, 'C4/4 D4/3 Db4/1 C4/2 Bb3/2'), [(132, .1), (136, .46), (140, .48), (143, .62), (144, .5)], SEAT['hn1'], 'c.hn', attack=.5)
    S.add('hn', sustain, 'horns', line(136, 'F3+Bb3/4 F3+A3/2 G3+Bb3/2'), [(136, .1), (140, .42), (143.5, .6), (144, .5)], SEAT['hn'], 'c.hns', attack=.5)
    bs = [('F', 1, 'C', 2), ('D', 2, 'A', 1), ('Bb', 1, 'F', 1), ('G', 1, 'C', 2), ('A', 1, 'E', 1), ('Bb', 1, 'F', 1), ('C', 2, 'C', 2)]
    pzb, up = [], []
    for i, (r, o, f, o2) in enumerate(bs):
        a = 116 + 4 * i
        pzb += [(a, 1, P(r + str(o)), {'v': .06}), (a + 2, 1, P(f + str(o2)), {'v': 0}), (a + 3 + 2 / 3, .3, P(f + str(o2)), {'v': -.12})]
    pizz('cb', pzb, [(116, .42), (130, .52), (143, .64)], 'c.pcb')
    pizz('vc', shift(pzb, 12), [(116, .34), (130, .44), (143, .58)], 'c.pvc')
    for i, ch in enumerate(('A3+C4', 'F3+C4', 'F3+A3', 'Bb3+D4', 'G3+C4', 'F3+Bb3', 'A3+C4')):
        for k in (1, 3):
            up += line(116 + 4 * i + k, ch + '/.3')
            up += line(116 + 4 * i + k + 2 / 3, ch + '/.3', v=-.12)
    pizz('vla', up, [(116, .3), (130, .4), (143, .52)], 'c.pvla')
    # south wing finished: lamp in F; engines already ticking underneath
    bell(vel(lamp(140, 'F5', .8, last=1.2), (.46, .42, .5, .4, .42, .36)), pan=.1)
    bell(vel(lamp(140, 'F6', .8, last=1.2), (.3, .28, .34, .26, .28, .24)), 'glock', gain=-10, pan=.2)
    spic('vla', accented([(142 + i * .25, .2, P('C4') if i % 2 else P('G3'), {}) for i in range(8)]), [(142, .12), (144, .5)], 'c.tick')
    S.add('perc', tx.cymswell, 141.4, 144.0, [(141.4, .0), (143.95, .42)], 'c.sw')


ROOTS91 = ['D', 'C', 'F', 'G', 'A', 'Bb', 'C']
BASS91 = ['D', 'E', 'F', 'G', 'A', 'Bb', 'C']
CLIMB91 = ['A4/2 F4/.5 E4/.5 F4/.5 A4/.5', 'Bb4/2 A4/.5 G4/.5 A4/.5 Bb4/.5', 'C5/2 A4/.5 G4/.5 A4/.5 C5/.5',
           'D5/2 C5/.5 A4/.5 C5/.5 D5/.5', 'E5/2 D5/.5 C5/.5 D5/.5 E5/.5']
PAD91 = ['D3 A3 F4', 'E3 G3 E4', 'F3 A3 F4', 'G3 Bb3 F4', 'A3 C4 G4', 'Bb3 D4 A4', 'C4 E4 G4']


def city():                                        # 144-172: 1991, a storey a bar
    lo, hi, bs, pn = [], [], [], []
    for i, r in enumerate(ROOTS91):
        a = 144 + 4 * i
        rr = P(r + '3') if r not in ('A', 'Bb') else P(r + '2')
        for h in (0, 2):
            lo += cell(rr - 12, a + h)
            hi += cell(rr, a + h)
        b = P(BASS91[i] + ('2' if BASS91[i] in 'DEFC' else '1'))
        for k, w in ((0, .1), (.75, -.02), (1.5, .04), (2, .05), (2.75, -.02), (3.5, .02)):
            bs.append((a + k, .3, b, {'v': w}))
        for k, w in ((0, 16), (.75, 6), (1.5, 10), (2.75, 6), (3.5, 8)):
            pn += [(a + k, .3, b - 12 if b > 33 else b, {'v': 52 + 5 * i + w}), (a + k, .3, b, {'v': 48 + 5 * i + w})]
    d = [(144, .62), (148, .57), (156, .65), (164, .75), (171.8, .92)]
    spic('vc', accented(lo), d, 'd.vc', gain=4)
    spic('vla', accented(hi, amount=.1), [(144, .46), (150, .5), (160, .62), (171.8, .86)], 'd.vla', gain=3.5, seat='vla2')
    spic('cb', bs, [(t, v + .06) for t, v in d], 'd.cb', gain=5)
    strings('cb', line(148, 'E1/4 F1/4 G1/4 A1/4 Bb1/4 C2/4'), [(148, .2), (156, .42), (164, .6), (171.7, .86), (172, .5)], 'd.cbs', attack=.3)
    # upper strings: ticking, then the climb of theme B in d minor
    tick = []
    for i in range(2, 7):
        a = 144 + 4 * i
        ch = [P(x) for x in PAD91[i].split()]
        for k in range(16):
            tick.append((a + k * .25, .2, ch[(2, 1)[k % 2]], {'v': .06 if k % 8 in (0, 3, 6) else -.08}))
    spic('vn2', tick, [(152, .3), (160, .5), (171.8, .84)], 'd.vn2')
    top = sum([line(152 + 4 * i, x) for i, x in enumerate(CLIMB91)], []) + line(172, 'F#5/3.4')
    dt = [(152, .42), (156, .58), (164, .74), (171.7, .96), (172.6, .72), (175.4, .16)]
    strings('vn1', top, dt, 'd.vn1', attack=.25, gain=2)
    strings('vn1', shift([x for x in top if x[0] >= 160], 12), [(160, .3), (164, .5), (171.7, .86), (172.6, .62), (175.4, .1)], 'd.vn1h', attack=.3, gain=-1)
    strings('vn2', shift([x for x in top if x[0] >= 156], -12), dt, 'd.vn2m', attack=.25)
    pads = [line(148 + 4 * i, '+'.join(PAD91[i + 1].split()) + '/4') for i in range(6)]
    hp = [(148, .16), (150.5, .42), (152, .3), (154.5, .5), (156, .4), (158.5, .6), (160, .48), (162.5, .68), (164, .58), (167, .8), (168, .7), (171.8, 1.0), (172.3, .8), (174.5, .2)]
    S.add('hn', sustain, 'horns', sum(pads, []) + line(172, 'D4+A4/2.4'), hp, SEAT['hn'], 'd.hn', attack=.35, drive=.45, leg=.16)
    S.add('hn', sustain, 'horns', shift([x for x in top if 160 <= x[0]], -12), [(160, .5), (171.7, .95), (172.6, .7), (175.4, .1)], SEAT['hn1'], 'd.hn1', attack=.15, drive=.4, gain=2)
    tb = 'C2+G2/4 F2+C3/4 G2+D3/4 A2+E3/4 Bb2+F3/4 C3+G3/3.95 D3+A3/2'
    S.add('lbr', sustain, 'trombone', line(148, tb), [(a, v - .02) for a, v in hp], SEAT['tbn'], 'd.tb', attack=.4, drive=.45, leg=.16)
    S.add('lbr', sustain, 'tuba', line(152, 'F1/4 G1/4 A1/4 Bb1/4 C2/3.95 D2/2'), [(a, v - .06) for a, v in hp], SEAT['tuba'], 'd.tu', attack=.3, leg=.12)
    rh = []
    for i in range(2, 7):
        a = 144 + 4 * i
        rr = P(ROOTS91[i] + ('4' if ROOTS91[i] not in ('A', 'Bb') else '3'))
        for h in (0, 2):
            rh += [(x[0], .22, x[2] + (12 if i > 4 else 0), {'v': 42 + 6 * i + (10 if k in (0, 3, 6) else 0)}) for k, x in enumerate(cell(rr, a + h))]
    pf(pn + rh + vel(line(172, 'D1+D2+A2/2.8', fix=1), (80, 78, 66)), [(144 + 2 * i, 145.9 + 2 * i) for i in range(14)] + [(172, 175.9)])
    S.add('timp', shots, 'timp', sum([[(144 + 4 * i, 2.7, P({'D': 'D2', 'E': 'E2', 'F': 'F2', 'G': 'G2', 'A': 'A2', 'Bb': 'Bb2', 'C': 'C3'}[r]), {'v': .4 + .07 * i}),
                                       (146.75 + 4 * i, 1.2, P({'D': 'D2', 'E': 'E2', 'F': 'F2', 'G': 'G2', 'A': 'A2', 'Bb': 'Bb2', 'C': 'C3'}[r]), {'v': .28 + .07 * i})]
                                      for i, r in enumerate(BASS91)], []) + [(172, 3, P('D2'), {'v': .84})], SEAT['timp'], 'd.t', release=.3, gain=2, near=.5)
    S.add('timp', tx.roll, 'timp', 169.2, 171.9, P('C2'), [(169.2, .1), (171.9, .74)], 'd.roll')
    S.add('drum', shots, 'bassdrum', [(144 + 4 * i, 2, 60, {'v': .42 + .06 * i}) for i in range(7)] + [(172, 3, 60, {'v': .82})], SEAT['drum'], 'd.bd', let_ring=True, gain=5)
    S.add('perc', tx.cymswell, 167.5, 172.0, [(167.5, .0), (170, .3), (171.97, .78)], 'd.sw')
    S.add('perc', shots, 'cymbal', [(172, 5, 60, {'v': .62})], SEAT['drum'], 'd.cy', gain=-4, let_ring=True)


def breath():                                      # 172-184: 2000, sparkle
    S.add('harp', shots, 'harp', vel(line(172, 'D3/.125 A3/.125 D4/.125 F#4/.125 A4/.125 D5/.125 E5/.125 F#5/.125 A5/.125 D6/1'),
                                     (.6, .58, .58, .58, .58, .6, .6, .62, .62, .64)) +
          vel(line(176, 'G2/.25 D3/.25 A3/.25 B3/.25 D4/.25 F#4/.25 A4/.25 B4/.25 D5/.5 B4/.5 F#5/1'), (.5, .45, .45, .45, .46, .48, .5, .5, .52, .42, .5)) +
          vel(line(180, 'E2/.25 B2/.25 G3/.25 B3/.25 D4/.25 F#4/.25 G4/.25 B4/.25 F#2/.25 C#3/.25 E3/.25 B3/.25 C#4/.25 E4/.25 A#4/.5'),
              (.5, .42, .42, .42, .44, .46, .46, .48, .5, .42, .42, .42, .42, .44, .46)), SEAT['harp'], 'e.harp', let_ring=True, gain=2, release=.5, damp=(176, 180, 182, 184))
    bell(vel(lamp(172, 'D6', last=2), (.6, .52, .58, .46, .5, .42)))
    bell(vel(lamp(172, 'D6', last=2), (.5, .44, .5, .4, .42, .34)), 'glock', gain=-9, pan=.25)
    bell(vel(line(176, 'B5/.25 D6/.25 F#6/.25 A6/1.25 G6/.5 F#6/.5 D6/1 -/.5 G5/.25 B5/.25 D6/.25 F#6/.75 E6/.5 C#6/.5 A#5/1'),
             (.42, .42, .44, .5, .4, .4, .38, .38, .38, .4, .44, .38, .36, .36)), pan=.2)
    hi = [(172, .5), (173.5, .3), (178, .26), (182, .24), (184.2, .1)]
    trem('vn1', line(172, 'A5/4 B5/4 B5/2 A#5/2'), hi, 'e.vn1', attack=.4, release=.5)
    trem('vn1', line(172, 'D6/4 D6/4 D6/2 C#6/2'), hi, 'e.vn1b', attack=.4, release=.5)
    ps = [(172, .7), (173.4, .34), (177, .36), (182, .4), (184, .3)]
    strings('vn2', line(172, 'F#4/4 D4/4 D4/2 E4/2'), ps, 'e.vn2', attack=.2)
    strings('vla', line(172, 'A3/4 B3/4 B3/3 A#3/1'), ps, 'e.vla', attack=.2)
    strings('vc', line(172, 'D3/4 D3/4 D3/2 C#3/2'), ps, 'e.vc', attack=.2)
    strings('cb', line(172, 'D2/4 G1/4 E1/2 F#1/2'), ps, 'e.cb', attack=.2)
    S.add('glint', tx.marktree, 172.3, 174.6, 'mt172', level=.45)
    # one horn, remembering
    S.add('hn', sustain, 'horn', line(176, 'D4/1 G4/1 B4/1.5 A4/.5 F#4/2 E4/1 C#4/1.1'), [(176, .4), (178.4, .6), (180, .5), (184, .24)],
          SEAT['hn1'], 'e.hn', attack=.12, release=.5, leg=.1, gain=1)
    pf(vel(line(172.25, 'D5/.25 A5/.25 E6/.25 D6/.25 A5/.25 E6/.25 B6/.25 A6/1'), (54, 50, 56, 48, 44, 46, 48, 44)) +
       vel([(176 + i * .5, .5, P('A4') if i < 8 else P('F#4'), {}) for i in range(16)], [30 + (6 if i % 4 == 0 else 0) for i in range(16)]),
       [(176, 179.93), (180, 181.93), (182, 183.95)])
    pizz('cb', line(176, 'G1/2 D2/2 E1/2 F#1/2'), [(176, .44), (184, .4)], 'e.pz')


CLIMB05 = ['F#4/2 E4/.5 D4/.5 E4/.5 F#4/.5', 'A4/2 F#4/.5 E4/.5 F#4/.5 A4/.5', 'B4/2 A4/.5 G4/.5 A4/.5 B4/.5',
           'D5/2 B4/.5 A4/.5 B4/.5 D5/.5', 'E5/2 D5/.5 B4/.5 D5/.5 E5/.5']
GRAND = ['A5/2 F#5/.5 E5/.5 F#5/.5 A5/.5', 'B5/2 A5/.5 G5/.5 A5/.5 B5/.5', 'D6/2 C6/.5 Bb5/.5 C6/.5 D6/.5',
         'E6/2 D6/.5 C6/.5 D6/.5 E6/.5', 'F#6/3.2']
#          bass   tenor/alto pad            bass walks down while the steel goes up
H05 = [(184, 4, 'B', 'B3 D4 F#4'), (188, 4, 'A', 'A3 D4 F#4'), (192, 4, 'G', 'B3 D4 G4'), (196, 4, 'F#', 'A3 D4 F#4'),
       (200, 2, 'E', 'B3 E4 G4'), (202, 2, 'A', 'A3 D4 G4')]
H08 = [(204, 'D', 'A3 D4 F#4', 'D F# A'), (208, 'B', 'B3 D4 G4', 'D G B'), (212, 'Bb', 'Bb3 D4 F4', 'D F Bb'), (216, 'C', 'C4 E4 G4', 'E G C')]


def steel():                                       # 184-204: 2005, crescendo in contrary motion
    d = [(184, .50), (188, .54), (192, .61), (196, .70), (200, .79), (203.7, .92)]
    pat = {184: 'B', 188: 'D', 192: 'G', 196: 'D', 200: 'E', 202: 'D'}
    lo, hi, bs, pn = [], [], [], []
    for a, ln, b, pad in H05:
        r = pat[a]
        q = P(r + ('2' if r in 'BGDE' else '3'))
        for h in range(0, ln, 2):
            lo += cell(q if r != 'B' else P('B1') + 12, a + h)
            hi += cell(q + 12, a + h)
        bb = P(b + '1') if b != 'B' else P('B1')
        for k, w in ((0, .12), (.75, -.02), (1.5, .05), (2, .08), (2.75, -.02), (3.5, .04)):
            if k < ln:
                bs.append((a + k, .35, bb if bb > 27 else bb + 12, {'v': w}))
                v = 46 + 2.4 * (a + k - 184) + 60 * w
                pn += [(a + k, .3, bb, {'v': v}), (a + k, .3, bb + 12, {'v': v - 3})]
    lo = [x for x in lo if x[0] < 203.7]
    hi = [x for x in hi if x[0] < 203.7]
    spic('vc', accented(lo), d, 'f.vc', gain=4)
    spic('vla', accented(hi, amount=.1), [(t, v - .08) for t, v in d], 'f.vla', gain=3.5, seat='vla2')
    spic('cb', bs, [(t, v + .05) for t, v in d], 'f.cb', gain=5)
    strings('cb', line(188, 'A1/4 G1/4 F#1/4 E1/2 A1/1.8'), [(188, .2), (196, .55), (203.7, .95)], 'f.cbs', attack=.3, release=.12)
    mid = []
    for a, ln, b, pad in H05[1:]:
        ch = [P(x) for x in pad.split()]
        for k in range(ln * 4):
            t = a + k * .25
            if t < 203.7:
                mid.append((t, .2, ch[(2, 1, 0, 1)[k % 4]] + (12 if a >= 196 else 0), {'v': .07 if k % 8 in (0, 3, 6) else -.07}))
    spic('vn2', mid, [(188, .3), (196, .58), (203.7, .92)], 'f.vn2')
    top = sum([line(184 + 4 * i, x) for i, x in enumerate(CLIMB05[:4])], []) + line(200, 'E5/2')
    dm = [(184, .46), (188, .56), (192, .66), (196, .75), (200, .84), (203.7, .95)]
    strings('vn1', top, dm, 'f.vn1', attack=.3, gain=2.5)
    strings('vn1', shift([x for x in top if x[0] >= 192], 12), [(192, .3), (196, .6), (203.7, .95)], 'f.vn1h', attack=.3)
    strings('vla', shift([x for x in top if x[0] < 196], 0), [(184, .4), (192, .55), (196, .5)], 'f.vlam', attack=.3)
    # last bar: every upper string runs up the scaffold
    run = 'E4 F#4 G4 A4 B4 C#5 D5 E5 F#5 E5 F#5 G5 A5 G5 A5 B5'.split()
    rn = [(202 + i * .11, .13, P(x), {'v': .02 * (i % 4 == 0)}) for i, x in enumerate(run)]
    spic('vn1', rn, [(202, .7), (203.8, 1.0)], 'f.run', release=.1)
    spic('vn1', shift(rn, 12), [(202, .55), (203.8, .95)], 'f.run8', release=.1, gain=0)
    strings('vn1', line(202, 'E5+D5/1.76'), [(202, .8), (203.7, 1.0)], 'f.vnhold', release=.1)
    hp = [(184, .2), (187, .42), (188, .34), (191, .52), (192, .46), (195, .64), (196, .58), (199, .75), (200, .70), (203.7, .94)]
    hn = sum([line(a, '+'.join(pad.split()) + '/%g' % (ln if a < 202 else 1.76)) for a, ln, b, pad in H05], [])
    S.add('hn', sustain, 'horns', hn, hp, SEAT['hn'], 'f.hn', attack=.35, drive=.5, leg=.15, release=.12)
    # horn calls: the lamp cell in augmentation, each from the next storey
    call = line(188, 'A3/1 D4/.5 E4/.5 A4/2') + line(192, 'B3/1 D4/.5 G4/.5 B4/2') + line(196, 'A3/1 D4/.5 F#4/.5 D5/2') + line(200, 'E4/.5 B4/.5 E5/1 D5/1.7')
    S.add('hn', sustain, 'horns', call, [(188, .5), (192, .62), (196, .75), (200, .86), (203.7, .92)], SEAT['hn'], 'f.call', attack=.07, drive=.55, leg=.08, release=.15, gain=4)
    tb = line(188, 'A2+D3/4 G2+D3/4 F#2+D3/4 E2+B2/2 A2+E3/1.76')
    S.add('lbr', sustain, 'trombone', tb, hp, SEAT['tbn'], 'f.tb', attack=.35, drive=.55, leg=.15, release=.12, gain=1)
    S.add('lbr', sustain, 'tuba', line(192, 'G1/4 F#1/4 E1/2 A1/1.76'), hp, SEAT['tuba'], 'f.tu', attack=.25, release=.12)
    ch = [(192, .1), (195, .4), (197, .5), (200, .66), (203.75, .9)]
    for i, tx_ in enumerate(('G3/4 F#3/4 G3/2 A3/1.78', 'B3/4 A3/4 B3/2 D4/1.78', 'D4/4 D4/4 E4/2 E4/1.78', 'G4/4 F#4/4 G4/2 G4/1.78', 'B4/4 D5/4 E5/3.78')):
        S.add('choir', sustain, 'choir', line(192, tx_), ch, SEAT['choir'], 'f.ch%d' % i, attack=.6, release=.15, leg=.2)
    S.add('timp', shots, 'timp', [(a + k, .7, P({'B': 'B2', 'A': 'A2', 'G': 'G2', 'F#': 'F#2', 'E': 'E2'}[b]), {'v': .4 + .026 * (a - 184) + w})
                                  for a, ln, b, _ in H05 for k, w in ((0, .1), (1.5, 0), (2.75, -.05), (3.5, .02)) if k < ln],
          SEAT['timp'], 'f.t', release=.25, gain=3, near=.5)
    S.add('timp', tx.roll, 'timp', 200.5, 203.78, P('A2'), [(200.5, .15), (203.7, 1.0)], 'f.roll')
    S.add('drum', shots, 'bassdrum', [(184, 2, 60, {'v': .5}), (188, 2, 60, {'v': .55}), (192, 2, 60, {'v': .62}), (194.75, 1, 60, {'v': .5}), (196, 2, 60, {'v': .7}),
                                      (198.75, 1, 60, {'v': .56}), (200, 2, 60, {'v': .8}), (201.5, 1, 60, {'v': .66}), (202, 1, 60, {'v': .8}), (203, .7, 60, {'v': .88})],
          SEAT['drum'], 'f.bd', gain=6, tail=1.6)
    S.add('perc', tx.cymswell, 198.5, 203.8, [(198.5, .0), (201, .28), (203.78, .95)], 'f.sw')
    S.add('tex', tx.riser, 199.0, 203.8, 'rise')
    rh = []
    for a, ln, b, pad in H05[1:]:
        r = P(pat[a] + '4') if pat[a] != 'G' else P('G4')
        for h in range(0, ln, 2):
            rh += [(x[0], .22, x[2], {'v': 44 + 2.3 * (x[0] - 184) + (9 if k in (0, 3, 6) else 0)}) for k, x in enumerate(cell(r, a + h)) if x[0] < 203.7]
    pn = [x for x in pn if x[0] < 203.7]
    pf(pn + rh, [(184 + 2 * i, 185.92 + 2 * i) for i in range(9)] + [(202, 203.75)])


PENTA = {204: 'D E F# A', 208: 'G A B D', 212: 'Bb C D F', 216: 'C D E G', 220: 'D E F# A'}


def ladder(names, lo, hi):
    pcs = [NOTE[x[0]] + (1 if '#' in x else -1 if 'b' in x else 0) for x in names.split()]
    return [m for m in range(P(lo), P(hi) + 1) if m % 12 in pcs]


def cascade(t, names, top, n=32, step=.125, span=9):
    """Falling runs of light: each beat starts one pane lower, the last beat rises."""
    lad = ladder(names, 'D4', 'E7')
    ti = min(range(len(lad)), key=lambda i: abs(lad[i] - P(top)))
    out = []
    for b in range(4):
        for k in range(8):
            i = (ti - (0, 2, 1, 8)[b]) + (-k if b < 3 else k)
            i = max(0, min(len(lad) - 1, i))
            out.append((t + b + k * step, step, lad[i], {'v': .1 if k == 0 else -.02}))
    return out[:n]


def glass():                                       # 204-224: 2008, topping out, facade, climax
    # ---- 204.000 topping-out hit
    S.add('drum', shots, 'bassdrum', [(204, 4, 57, {'v': 1.06}), (212, 3, 60, {'v': .8}), (216, 3, 60, {'v': .86}), (218, 2, 60, {'v': .8}), (220, 4, 56, {'v': 1.08})],
          SEAT['drum'], 'g.bd', let_ring=True, gain=8)
    S.add('perc', shots, 'cymbal', [(204, 8, 60, {'v': .98}), (212, 6, 61, {'v': .62}), (220, 8, 59, {'v': 1.04})], SEAT['drum'], 'g.cy', let_ring=True, gain=0)
    S.add('perc', tx.cymswell, 217.0, 220.0, [(217, .1), (219.97, .92)], 'g.sw')
    S.add('sub', tx.sub, [(204, 5, P('D1'), 1.1), (220, 3.4, P('D1'), 1.15)], .012)
    S.add('timp', shots, 'timp', [(204, 2.5, P('D2'), {'v': 1.05}), (204.75, .7, P('A2'), {'v': .7}), (205.5, 2.4, P('D2'), {'v': .8}), (208, 2.7, P('B2'), {'v': .82}), (210.75, 1.2, P('B2'), {'v': .6}),
                                  (212, 2.7, P('Bb2'), {'v': .85}), (214.75, 1.2, P('Bb2'), {'v': .62}), (216, 2.4, P('C2'), {'v': .88}), (220, 3.4, P('D2'), {'v': 1.08}), (220, 3.4, P('A2'), {'v': .8})],
          SEAT['timp'], 'g.t', release=.35, gain=4, near=.5)
    S.add('timp', tx.roll, 'timp', 217.6, 219.88, P('C2'), [(217.6, .3), (219.9, .86)], 'g.roll')
    S.add('timp', tx.roll, 'timp', 220.2, 222.6, P('D2'), [(220.2, .8), (221.5, .7), (222.6, .3)], 'g.roll2', ring=1.2)
    # ---- theme B at full height
    g = sum([line(204 + 4 * i, x) for i, x in enumerate(GRAND)], [])
    d = [(204, 1.05), (204.9, .95), (207.6, .74), (208, .76), (212, .82), (216, .91), (219.6, 1.0), (219.97, .98), (220, 1.06), (221.2, .98), (222.4, .8), (223.4, .4)]
    e = dict(release=.55, attack=.06)
    strings('vn1', g, d, 'g.vn1', gain=3.5, **e)
    strings('vn1', shift(g, -12), d, 'g.vn1l', gain=1.5, **e)
    strings('vn2', shift(g, -12), d, 'g.vn2', gain=2.5, **e)
    pads = [(204, 4, 'D3 A3', 'D4 F#4', 'D2'), (208, 4, 'D3 B3', 'D4 G4', 'B1'), (212, 4, 'D3 Bb3', 'D4 F4', 'Bb1'), (216, 4, 'E3 C4', 'E4 G4', 'C2'), (220, 3.2, 'D3 A3', 'F#4 A4', 'D2')]
    strings('vla', sum([line(a, '+'.join(v.split()) + '/%g' % ln) for a, ln, _, v, _ in pads], []), d, 'g.vla', **e)
    strings('vc', sum([line(a, '+'.join(v.split()) + '/%g' % ln) for a, ln, v, _, _ in pads], []), d, 'g.vc', gain=1.5, **e)
    strings('cb', sum([line(a, v + '/%g' % ln) for a, ln, _, _, v in pads], []), d, 'g.cb', gain=3, **e)
    # engine keeps turning in the low strings
    eng = []
    for a, r in ((204, 'D'), (208, 'G'), (212, 'Bb'), (216, 'C')):
        q = P(r + '3') if r in 'DC' else P(r + '2')
        eng += cell(q, a) + cell(q, a + 2)
    spic('vc', accented(eng), [(204, .86), (208, .74), (216, .86), (219.9, .98)], 'g.eng', gain=3)
    spic('vla', accented(shift(eng, 12), amount=.08), [(204, .74), (208, .64), (216, .78), (219.9, .9)], 'g.eng2', gain=2.5, seat='vla2')
    # brass: lamp cell as a fanfare inside every held note
    hn = []
    for a, r in ((204, 'D4'), (208, 'G3'), (212, 'Bb3'), (216, 'C4')):
        m = P(r)
        hn += [(a, .5, m, {}), (a + .5, .5, m + 7, {}), (a + 1, 1.5, m + 14, {'acc': 2}), (a + 2.5, .5, m + 9, {}), (a + 3, 1, m + 12, {})]
    hn += line(220, 'D4+A4+D5/3.1')
    S.add('hn', sustain, 'horns', hn, d, SEAT['hn'], 'g.fan', attack=.05, drive=.6, leg=.06, gain=5.5, release=.5)
    S.add('hn', sustain, 'horns', sum([line(a, '+'.join(p.split()) + '/4') for a, _, p, _ in H08], []) + line(220, 'A3+D4+F#4/3.1'), d, SEAT['hn'], 'g.hn', attack=.08, drive=.5, leg=.12, gain=1, release=.5)
    S.add('lbr', sustain, 'trombone', line(204, 'D3+A3/4 D3+G3/4 D3+F3/4 E3+G3/4 D3+A3/3.1') + line(204, 'D2/4 B1/4 Bb1/4 C2/4 D2/3.1'), d, SEAT['tbn'], 'g.tb', attack=.06, drive=.55, leg=.12, gain=2, release=.5)
    S.add('lbr', sustain, 'tuba', line(204, 'D2/4 B1/4 Bb1/4 C2/4 D2/3.1'), d, SEAT['tuba'], 'g.tu', attack=.06, leg=.1, gain=2, release=.5)
    S.add('tpt', sustain, 'trumpet', shift(g, -12), [(204, .8), (207.5, .55), (212, .66), (216, .8), (219.8, .95), (221, .9), (223.4, .3)], SEAT['hn1'], 'g.tp', attack=.05, leg=.07, release=.5, bright=-.5)
    for i, t_ in enumerate(('A3/4 B3/4 Bb3/4 C4/4 A3/3.2', 'D4/4 D4/4 D4/4 E4/4 D4/3.2', 'F#4/4 G4/4 F4/4 G4/4 F#4/3.2', 'A4/4 B4/4 Bb4/4 C5/4 A4/3.2', 'D5/4 D5/4 D5/4 E5/4 F#5/3.2')):
        S.add('choir', sustain, 'choir', line(204, t_), [(204, .98), (207.6, .7), (212, .78), (216, .88), (219.8, 1.0), (221.5, .92), (223.6, .25)], SEAT['choir'], 'g.ch%d' % i, attack=.1, release=.8, leg=.2)
    # ---- 32nd-note glass: piano, harp, celesta, glockenspiel, flutes, violins II
    tops = {204: 'D7', 208: 'D7', 212: 'D7', 216: 'E7'}
    pc, hc, cc, gc, fc = [], [], [], [], []
    for a, tp in tops.items():
        c = cascade(a, PENTA[a], tp)
        pc += [(t, .13, m, {'v': 66 + 14 * (o['v'] > 0) + .7 * (t - 204)}) for t, _, m, o in c]
        hc += [(t, .4, m - 12, {'v': .6 + (.1 if o['v'] > 0 else 0)}) for t, _, m, o in c]
        cc += [(t + .0625, .3, m, {'v': .5 + (.1 if o['v'] > 0 else 0)}) for t, _, m, o in c][::2]
        gc += [(t, .3, m, {'v': .52}) for t, _, m, o in c if o['v'] > 0]
        fc += [(a + k * .25, .25, ladder(PENTA[a], 'A5', 'D7')[(3, 2, 1, 2, 4, 3, 2, 3)[k % 8]], {}) for k in range(16)]
    c = cascade(220, PENTA[220], 'D7', n=24)
    pc += [(t, .13, m, {'v': 84 - 12 * (t - 220)}) for t, _, m, o in c]
    hc += [(t, .4, m - 12, {'v': .72 - .1 * (t - 220)}) for t, _, m, o in c]
    cc += [(t, .3, m, {'v': .6 - .08 * (t - 220)}) for t, _, m, o in c][::2]
    low = []
    for a, r in ((204, 'D'), (208, 'B'), (212, 'Bb'), (216, 'C'), (220, 'D')):
        o = '1' if r in 'DC' else '0'
        o2 = str(int(o) + 1)
        for k, w in (((0, 12), (.75, 0), (1.5, 6), (2, 6), (2.75, 0), (3.5, 4)) if a < 220 else ((0, 18),)):
            low += [(a + k, .4 if a < 220 else 3, P(r + o), {'v': 82 + w, 'fix': 1}), (a + k, .4 if a < 220 else 3, P(r + o2), {'v': 78 + w, 'fix': 1})]
    ch = vel(line(204, 'A2+D3+F#3+A3+D4/2'), (84, 82, 80, 80, 82)) + vel(line(220, 'A2+D3+F#3+A3+D4+F#4/3'), (92, 90, 88, 88, 90, 92))
    pf(pc + low + ch, [(a + k, a + k + 1.95) for a in (204, 208, 212, 216) for k in (0, 2)] + [(220, 223.9)])
    S.add('harp', shots, 'harp', hc[::2], SEAT['harp'], 'g.harp', let_ring=True, tail=1.6, gain=4, damp=(208, 212, 216, 220))
    S.add('harp', shots, 'harp', hc[1::2], SEAT['harp2'], 'g.harp2', let_ring=True, tail=1.6, gain=4, damp=(208, 212, 216, 220))
    bell(cc, gain=2, pan=.3)
    for t, u, k in ((204.5, 207.2, 0), (208.6, 211.0, 1), (212.5, 215.2, 0), (216.6, 219.0, 1), (220.25, 222.6, 0)):
        S.add('glint', tx.marktree, t, u, 'mt%g' % t, up=bool(k), pan=(.8, -.8) if k else (-.8, .8))
    bell(gc, 'glock', gain=-7, pan=-.3)
    S.add('fl', sustain, 'flute', fc, [(204, .7), (219.9, .9)], SEAT['fl'], 'g.fl', attack=.03, leg=.03, release=.08, gain=0)
    trem('vn2', line(204, 'F#5+A5/4 G5+B5/4 F5+Bb5/4 G5+C6/4 F#5+A5/3.2'), [(204, .8), (219.8, .95), (223.2, .4)], 'g.shim', release=.5)


def windows():                                     # 224-260: 2022, one window after another
    # ---- piano alone, the home theme again
    rh = [(43, 45, 57, 43), (53, 41, 45), (43, 46, 59, 46), (56, 45, 44), (47, 52, 66, 53), (63, 51, 52, 50), (54, 59, 72, 62)]
    lh = [
        (224, 'D2/1 A2/.5 E3/.5 F#3/1 A3/1', (36, 27, 29, 32, 27)),
        (228, 'B1/1 F#2/.5 D3/.5 F#3/1 A3/1', (35, 27, 29, 31, 27)),
        (232, 'G1/.5 D2/.5 B2/.5 D3/.5 A3/1 B3/1', (36, 28, 29, 31, 30, 27)),
        (236, 'E2/.5 B2/.5 G3/.5 B3/.5 A1/.5 E3/.5 G3/.5 C#4/.5', (38, 30, 32, 33, 37, 31, 32, 34)),
        (240, 'F#1/.5 C#3/.5 E3/.5 A3/.5 C#4/1 A3/1', (43, 34, 36, 38, 36, 33)),
        (244, 'G1/.5 D3/.5 G3/.5 B3/.5 D4/1 E4/.5 Bb3/.5', (46, 36, 38, 40, 38, 38, 36)),
        (248, 'A1/.5 D3/.5 F#3/.5 A3/.5 A1/.5 E3/.5 G3/.5 C#4/.5', (50, 41, 43, 45, 50, 43, 45, 47)),
        (252, 'D1+D2/.5 A2/.5 F#3/.5 A3/.5 E4/.5 A3/.5 F#3/1', (46, 48, 38, 40, 40, 40, 34, 32)),
        (256, 'G2/.5 D3/.5 B3/.5 D4/.5 D2/.5 A2/.5 E3/1', (34, 27, 28, 27, 29, 24, 24)),
    ]
    n = []
    for i in range(5):
        n += vel(line(224 + 4 * i, THEME_A[i]), rh[i])
    n += vel(line(244, 'G5/1.5 D5/.5 B4/1 Bb4/1'), rh[5])
    n += vel(line(248, 'A4/1 D5/1 F#5/1.5 E5/.5'), rh[6]) + vel(line(248, 'D4/1 F#4/1 D5/1 C#5/1'), (44, 46, 56, 50))
    n += vel(line(252, 'D5/4 D5/3.9'), (60, 30)) + vel(line(252, 'F#4+A4/4'), (46, 44))
    for a, txt, vv in lh:
        n += shift(vel(line(a, txt), vv), dt=.012)
    ped = [(223.96, 227.9), (228.03, 231.9), (232.03, 235.9), (236.03, 237.93), (238.04, 239.9), (240.03, 243.9), (244.03, 246.95), (247.03, 247.93),
           (248.03, 249.93), (250.04, 250.96), (251.03, 251.92), (252.0, 255.95), (256.05, 259.95)]
    pf(n, ped)
    # ---- strings, warm, from 236
    d = [(236, .06), (238, .34), (240, .46), (244, .56), (247, .59), (250, .70), (252, .69), (254, .50), (257, .34), (260.5, .03)]
    k = dict(attack=.9, release=1.2, leg=.18)
    strings('cb', line(236, 'E1/2 A1/2 F#1/4 G1/4 A1/4 D2/8.4'), d, 'w.cb', gain=1, **k)
    strings('vc', line(236, 'E2/2 A2/2 F#2/4 G2/4 A2/4 D2/8.2'), d, 'w.vc2', **k)
    strings('vla', line(236, 'B3/2 G3/2 A3/4 B3/3 Bb3/1 A3/2 G3/2 F#3/4 G3/2 F#3/2'), d, 'w.vla', **k)
    strings('vn2', line(236, 'D4/3 C#4/1 E4/4 D4/3 E4/1 F#4/2 D4/1 C#4/1 D4/4 B3/2 A3/2'), d, 'w.vn2', **k)
    # tenor line: the cellos finally say what they were not allowed to in 1941
    ten = line(238, 'E3/1 G3/1 A3/1.5 B3/.5 C#4/2 D4/3 E4/1 F#4/2 E4/1 C#4/1 D4/2 F#4/1 E4/1 D4/2 A3/2.2')
    td = [(238, .2), (241, .52), (244, .62), (249.5, .76), (252, .70), (255, .5), (258, .3), (260.4, .04)]
    S.add('solo', sustain, 'vc_sus', ten, td, SEAT['soli'], 'w.ten', attack=.6, release=1.2, leg=.17, gain=2)
    S.add('solo', sustain, 'cello_solo', ten, td, SEAT['solo'], 'w.tens', attack=.4, release=1.2, leg=.13, gain=-4, bright=-.4)
    # violins take the melody
    mel = line(240, 'E4/1 B4/1 A5/1.5 E5/.5 G5/1.5 D5/.5 B4/1 Bb4/1 A4/1 D5/1 F#5/1.5 E5/.5 D5/8')
    md = [(240, .2), (242.3, .6), (244, .6), (247, .55), (250.3, .80), (252, .74), (254, .5), (257, .3), (260.6, .02)]
    strings('vn1', mel, md, 'w.vn1', gain=2.5, attack=.5, release=1.4, leg=.15, bright=-.4)
    strings('vn1', shift(line(248, 'A4/1 D5/1 F#5/1.5 E5/.5 D5/8'), 12), [(248, .3), (250.3, .66), (252, .56), (255, .34), (260.6, .02)], 'w.vn1h', attack=.5, release=1.6, leg=.15, bright=-.4)
    S.add('hn', sustain, 'horns', line(244, 'D4+G4/3 D4+E4/1 D4+F#4/2 D4+G4/1 C#4+G4/1 A3+D4+F#4/5'), [(244, .06), (247, .34), (250.4, .54), (252, .52), (257, .05)], SEAT['hn'], 'w.hn', attack=.8, release=1., leg=.18)
    S.add('timp', tx.roll, 'timp', 250.4, 251.96, P('A2'), [(250.4, .04), (251.9, .42)], 'w.roll')
    S.add('timp', shots, 'timp', [(252, 4, P('D2'), {'v': .5})], SEAT['timp'], 'w.t', let_ring=True, near=.5)
    S.add('drum', shots, 'bassdrum', [(252, 4, 59, {'v': .5})], SEAT['drum'], 'w.bd', let_ring=True, gain=4)
    S.add('perc', tx.cymswell, 249.2, 252, [(249.2, .0), (251.95, .4)], 'w.sw')
    S.add('sub', tx.sub, [(252, 6, P('D1'), .5)], .25)
    S.add('harp', shots, 'harp', vel(line(240, 'F#2/1 C#4/1 E4/1 A4/1 G2/1 D4/1 B4/1 Bb4/1 A2/1 D4/1 A3/.5 E4/.5 G4/.5 C#5/.5'),
                                     (.42, .36, .36, .4, .45, .38, .42, .38, .48, .42, .44, .46, .5, .52)),
          SEAT['harp'], 'w.harp', let_ring=True, gain=1, release=.5, damp=(244, 247, 248, 250, 252))
    S.add('harp', shots, 'harp', vel(line(251.6, 'D3/.08 A3/.08 D4/.08 F#4/.08 A4/.08 D5/2 A5/1 F#5/1 D6/2'), (.5, .5, .5, .5, .52, .56, .44, .4, .38)), SEAT['harp'], 'w.harpg', let_ring=True, gain=1)
    # ---- the windows themselves
    lights = [(225.75, 'A6'), (227.5, 'E6'), (229.25, 'F#6'), (230.5, 'B6'), (232.75, 'D6'), (233.75, 'A6'), (234.5, 'B5'), (235.25, 'F#6'),
              (236.75, 'G6'), (237.5, 'B6'), (238.25, 'D7'), (239.25, 'A6'), (240.5, 'C#6'), (241.25, 'E6'), (241.75, 'A6'), (242.75, 'F#6'), (243.25, 'C#7'),
              (244.5, 'D6'), (245, 'G6'), (245.5, 'B6'), (246.25, 'D7'), (247.25, 'E6'), (247.5, 'G6'), (248.25, 'D6'), (248.75, 'F#6'), (249.25, 'A6'), (249.5, 'D7'),
              (250.25, 'E6'), (250.75, 'F#6'), (251.25, 'A6'), (251.5, 'C#7'), (252.5, 'F#6'), (253, 'A6'), (253.5, 'D7'), (254.25, 'E7'), (255.25, 'A6'),
              (256.5, 'B6'), (257.5, 'D7'), (258.75, 'A6')]
    r = __import__('random').Random(1922)
    for i, (t, p) in enumerate(lights):
        v = .3 + .16 * min(1, (t - 225) / 24) * (1 if t < 253 else .7) + r.uniform(-.04, .04)
        bell([(t, 1, P(p), {'v': v})], 'celesta' if i % 3 else 'glock', gain=0 if i % 3 else -10, pan=r.uniform(-.8, .8), width=.3)


def epilogue():                                    # 260-280: the lamp alone
    pf(vel(lamp(260, last=5.4), (45, 41, 51, 39, 44, 36)) + vel([(267.5, 1, P('D5'), {}), (268.4, 1.2, P('A5'), {}), (269.6, 2.3, P('E6'), {})], (31, 29, 33)) +
       vel([(271.99, 7.5, P('D1'), {'fix': 1}), (271.99, 7.5, P('D2'), {'fix': 1})], (38, 34)), [(259.97, 267.3), (267.42, 279.6)])
    bell(vel(lamp(260, last=4), (.34, .3, .4, .28, .32, .24)))
    S.add('sub', tx.sub, [(272, 6.5, P('D1'), .32)], .05)


def build():
    for f in (prologue, garden_house, landslide, central_block, occupation, peace, city, breath, steel, glass, windows, epilogue):
        f()
    return S


if __name__ == '__main__':
    s = build()
    print({k: len(v) for k, v in s.stems.items()}, len(s.log), 'notes')
