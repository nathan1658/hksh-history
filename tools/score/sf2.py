"""Minimal SoundFont 2 reader (numpy only).

Reads the RIFF structure, memory-maps the 16-bit sample pool and resolves
preset -> instrument -> zone generators, so that banks.py can
work on the raw recordings directly instead of going through a GM synth.
"""
import struct

import numpy as np

GEN = {
    0: 'startAddrs', 1: 'endAddrs', 2: 'startloop', 3: 'endloop', 4: 'startAddrsCoarse',
    5: 'modLfoToPitch', 6: 'vibLfoToPitch', 7: 'modEnvToPitch', 8: 'filterFc', 9: 'filterQ',
    10: 'modLfoToFc', 11: 'modEnvToFc', 12: 'endAddrsCoarse', 13: 'modLfoToVol',
    15: 'chorus', 16: 'reverb', 17: 'pan', 21: 'delayModLfo', 22: 'freqModLfo',
    23: 'delayVibLfo', 24: 'freqVibLfo', 25: 'delayModEnv', 26: 'attackModEnv',
    27: 'holdModEnv', 28: 'decayModEnv', 29: 'sustainModEnv', 30: 'releaseModEnv',
    33: 'delayVolEnv', 34: 'attackVolEnv', 35: 'holdVolEnv', 36: 'decayVolEnv',
    37: 'sustainVolEnv', 38: 'releaseVolEnv', 41: 'instrument', 43: 'keyRange',
    44: 'velRange', 45: 'startloopCoarse', 46: 'keynum', 47: 'velocity',
    48: 'attenuation', 50: 'endloopCoarse', 51: 'coarseTune', 52: 'fineTune',
    53: 'sampleID', 54: 'sampleModes', 56: 'scaleTuning', 57: 'exclusiveClass',
    58: 'rootKey',
}
RANGES = (43, 44)
# generators that add up between preset and instrument level
ADDITIVE = {5, 6, 7, 8, 9, 10, 11, 13, 15, 16, 17, 25, 26, 27, 28, 29, 30, 33, 34,
            35, 36, 37, 38, 48, 51, 52}


def _s(b):
    return b.split(b'\0')[0].decode('latin1').strip()


class SF2:
    def __init__(self, path):
        self.path = path
        self.mm = np.memmap(path, dtype=np.uint8, mode='r')
        head = bytes(self.mm[:12])
        if head[:4] != b'RIFF' or head[8:12] != b'sfbk':
            raise ValueError('not a SoundFont: ' + path)
        self.chunks = {}
        self._walk(12, len(self.mm))
        off, size = self.chunks['smpl']
        self.pool = np.memmap(path, dtype='<i2', mode='r', offset=off, shape=(size // 2,))
        self._hydra()

    def _walk(self, pos, end):
        while pos + 8 <= end:
            cid, size = struct.unpack('<4sI', bytes(self.mm[pos:pos + 8]))
            if cid == b'LIST':
                self._walk(pos + 12, pos + 8 + size)
            else:
                self.chunks[cid.decode('latin1')] = (pos + 8, size)
            pos += 8 + size + (size & 1)

    def _rec(self, cid, fmt):
        off, size = self.chunks[cid]
        n = struct.calcsize(fmt)
        raw = bytes(self.mm[off:off + size])
        return [struct.unpack(fmt, raw[i:i + n]) for i in range(0, size - n + 1, n)]

    def _hydra(self):
        self.phdr = [(_s(r[0]), r[1], r[2], r[3]) for r in self._rec('phdr', '<20sHHHIII')]
        self.pbag = self._rec('pbag', '<HH')
        self.pgen = self._rec('pgen', '<HH')
        self.inst = [(_s(r[0]), r[1]) for r in self._rec('inst', '<20sH')]
        self.ibag = self._rec('ibag', '<HH')
        self.igen = self._rec('igen', '<HH')
        self.shdr = [(_s(r[0]),) + r[1:] for r in self._rec('shdr', '<20sIIIIIBbHH')]

    @staticmethod
    def _val(op, amt):
        if op in RANGES:
            return (amt & 255, amt >> 8)
        if op in (41, 53, 54, 46, 47, 57, 58):
            return amt
        return amt - 65536 if amt > 32767 else amt

    def _zones(self, bags, gens, lo, hi, link):
        glob, out = {}, []
        for i in range(lo, hi):
            z = {}
            for g in range(bags[i][0], bags[i + 1][0]):
                op, amt = gens[g]
                z[op] = self._val(op, amt)
            if link in z:
                m = dict(glob)
                m.update(z)
                out.append(m)
            elif i == lo:
                glob = z
        return out

    def presets(self):
        return sorted((b, p, n) for n, p, b, _ in self.phdr[:-1])

    def zones(self, bank, prog):
        """Fully resolved zones of one preset as a list of dicts."""
        for i, (name, p, b, bag) in enumerate(self.phdr[:-1]):
            if (b, p) == (bank, prog):
                break
        else:
            raise KeyError((bank, prog))
        res = []
        for pz in self._zones(self.pbag, self.pgen, bag, self.phdr[i + 1][3], 41):
            ii = pz[41]
            for iz in self._zones(self.ibag, self.igen, self.inst[ii][1], self.inst[ii + 1][1], 53):
                z = dict(iz)
                ok = True
                for r in RANGES:
                    a, b2 = z.get(r, (0, 127)), pz.get(r, (0, 127))
                    z[r] = (max(a[0], b2[0]), min(a[1], b2[1]))
                    ok &= z[r][0] <= z[r][1]
                if not ok:
                    continue
                for op, v in pz.items():
                    if op in ADDITIVE:
                        z[op] = z.get(op, 13500 if op == 8 else 0) + v
                d = {GEN.get(k, k): v for k, v in z.items()}
                d['inst'] = self.inst[ii][0]
                d['sample'] = self.sample(d['sampleID'], d)
                res.append(d)
        return res

    def sample(self, sid, z=None):
        z = z or {}
        n, st, en, ls, le, sr, key, corr, link, typ = self.shdr[sid]
        return dict(
            id=sid, name=n, rate=sr, key=key, corr=corr, type=typ, link=link,
            start=st + z.get('startAddrs', 0) + 32768 * z.get('startAddrsCoarse', 0),
            end=en + z.get('endAddrs', 0) + 32768 * z.get('endAddrsCoarse', 0),
            loop0=ls + z.get('startloop', 0) + 32768 * z.get('startloopCoarse', 0),
            loop1=le + z.get('endloop', 0) + 32768 * z.get('endloopCoarse', 0),
            full=(st, en))

    def pcm(self, s, full=False):
        a, b = s['full'] if full else (s['start'], s['end'])
        return np.asarray(self.pool[a:b], dtype=np.float32) / 32768.0
