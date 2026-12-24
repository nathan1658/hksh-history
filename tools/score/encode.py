"""Encode the finished audio for the web and check what a browser will get back.

    python encode.py [--out DIR] [name ...]     (default: everything, into docs/audio)

Every file is written as AAC in .m4a and Opus in .webm, then decoded again:
the lengths must be identical to the master, the peaks below -1.2 dBTP and the
beds must still join end to start.
"""
import argparse
import json
import os
import subprocess

import numpy as np
import soundfile as sf

from ambience import BEDS, SHOTS
from banks import WORK
from engine import SR
from mix import lufs, oversampled_peak

SRC = os.path.join(WORK, 'out')
OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'docs', 'audio'))
CREDIT = 'Piano: Salamander Grand Piano by Alexander Holm (CC BY 3.0). Further credits: tools/score/README.md'


def ff(*a):
    subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-loglevel', 'error', '-y', *a], check=True)


def encode(name, aac, opus):
    wav = os.path.join(SRC, name + '.wav')
    base = os.path.join(OUT, name)
    meta = ['-map_metadata', '-1', '-metadata', 'title=' + ('No. 2 Village Road - original score' if name == 'score' else name)]
    if name == 'score':
        meta += ['-metadata', 'comment=' + CREDIT]
    ff('-i', wav, *meta, '-c:a', 'aac', '-b:a', '%dk' % aac, '-ar', str(SR), '-fflags', '+bitexact', '-flags:a', '+bitexact', '-movflags', '+faststart', base + '.m4a')
    ff('-i', wav, *meta, '-c:a', 'libopus', '-b:a', '%dk' % opus, '-vbr', 'on', '-application', 'audio', '-frame_duration', '20',
       '-fflags', '+bitexact', '-flags:a', '+bitexact', '-cues_to_front', '1', base + '.webm')


def decode(path):
    raw = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)


def dbfs(v):
    return 20 * np.log10(v + 1e-12)


def seam(x):
    """High-frequency energy right at the join, relative to the loudest 0.1 % elsewhere (dB, <= 0 is inaudible)."""
    d = np.diff(np.concatenate([x[-SR:], x[:SR]]).astype(np.float64), n=2, axis=0)
    e = np.sqrt(np.convolve((d ** 2).sum(1), np.ones(64) / 64, 'same'))
    body = np.sqrt(np.convolve((np.diff(x.astype(np.float64), n=2, axis=0) ** 2).sum(1), np.ones(64) / 64, 'same'))
    return dbfs(e[SR - 96:SR + 96].max()) - dbfs(np.quantile(body, .999))


def lag(x, ref):
    """Samples by which the decoded file is late (0 = perfectly aligned)."""
    n = min(len(x), len(ref), 20 * SR)
    a, b = x[:n].sum(1), ref[:n].sum(1)
    m = 1 << int(np.ceil(np.log2(2 * n)))
    c = np.fft.irfft(np.fft.rfft(a, m) * np.conj(np.fft.rfft(b, m)), m)
    i = int(np.argmax(np.r_[c[:4096], c[-4096:]]))
    return i if i < 4096 else i - 8192


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('names', nargs='*')
    ap.add_argument('--out', default=OUT)
    args = ap.parse_args()
    OUT = args.out
    os.makedirs(OUT, exist_ok=True)
    log = os.path.join(SRC, 'encode.json')
    report = json.load(open(log)) if os.path.exists(log) else {}
    print('%-22s %8s %9s %10s %6s %8s %8s %6s' % ('file', 'KiB', 'kbit/s', 'seconds', 'late', 'LUFS', 'dBTP', 'seam'))
    for name in args.names or ('score',) + BEDS + SHOTS:
        ref, sr = sf.read(os.path.join(SRC, name + '.wav'), dtype='float32', always_2d=True)
        assert sr == SR
        encode(name, 160 if name == 'score' else 96, 112 if name == 'score' else 96)
        for ext in ('m4a', 'webm'):
            p = os.path.join(OUT, name + '.' + ext)
            x = decode(p)
            size = os.path.getsize(p)
            row = dict(bytes=size, seconds=len(x) / SR, samples_off=len(x) - len(ref), late=lag(x, ref),
                       lufs=round(float(lufs(x)), 1), dbtp=round(float(dbfs(oversampled_peak(x).max())), 1), seam=round(float(seam(x)), 1) if name in BEDS else None)
            report[os.path.basename(p)] = row
            print('%-22s %8.0f %9.0f %10.4f %6d %8.1f %8.1f %6s' % (os.path.basename(p), size / 1024, size * 8 / 1000 / row['seconds'], row['seconds'], row['late'], row['lufs'], row['dbtp'], row['seam'] if name in BEDS else ''))
            assert len(x) == len(ref), 'length changed by %d samples' % (len(x) - len(ref))
            assert row['dbtp'] < -1.2 and abs(row['late']) <= 5
    with open(log, 'w') as f:
        json.dump(report, f, indent=1)
