"""Score-level proof-reading: what sounds together on every beat, and every
semitone / minor-ninth rub that lasts long enough to be heard as a chord tone.

    python harmony.py            clash list
    python harmony.py beats      pitch classes per beat
"""
import collections
import sys

import composition

NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
FLAT = {'peace', 'city', 'landslide', 'occupation'}
STRUCK = {'pf': 1.6, 'harp': 1.2, 'bells': .9}         # how long a struck note counts as present


def name(m):
    return NAMES[int(round(m)) % 12] + str(int(round(m)) // 12 - 1)


def notes():
    s = composition.build()
    out = []
    for stem, t, d, m, v in s.log:
        if stem in ('sub', 'perc', 'drum', 'tex', 'glint'):          # no definite pitch
            continue
        ring = max(d, min(STRUCK.get(stem, 0), 4 - (t % 4))) if stem in STRUCK else d
        out.append((t, t + ring, int(round(m)), stem, d))
    return sorted(set(out))


def clashes(ns, least=.42):
    res = collections.OrderedDict()
    for i, a in enumerate(ns):
        for b in ns[i + 1:]:
            if b[0] >= a[1]:
                break
            iv = abs(a[2] - b[2])
            ov = min(a[1], b[1]) - max(a[0], b[0])
            if iv % 12 in (1, 11) and iv % 12 == 1 and ov >= least and min(a[4], b[4]) >= .3:
                res.setdefault((round(max(a[0], b[0]), 2), name(min(a[2], b[2])), name(max(a[2], b[2]))), [ov, set()])
                r = res[(round(max(a[0], b[0]), 2), name(min(a[2], b[2])), name(max(a[2], b[2])))]
                r[0] = max(r[0], ov)
                r[1] |= {a[3], b[3]}
    return res


def beats(ns, step=1.0):
    out = []
    t = 0.0
    while t < composition.LENGTH:
        on = [n for n in ns if n[0] < t + step * .5 and n[1] > t + .06]
        pcs = sorted({n[2] % 12 for n in on})
        low = min((n[2] for n in on), default=None)
        out.append((t, None if low is None else name(low), [NAMES[p] for p in pcs]))
        t += step
    return out


if __name__ == '__main__':
    ns = notes()
    if len(sys.argv) > 1:
        for t, low, pcs in beats(ns):
            print('%5.0f  %-4s %s' % (t, low, ' '.join(pcs)))
    else:
        for (t, a, b), (ov, st) in sorted(clashes(ns).items()):
            print('%7.2f  %-4s %-4s %.2f s  %s' % (t, a, b, ov, '+'.join(sorted(st))))
