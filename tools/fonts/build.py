#!/usr/bin/env python3
"""Cut the page's Chinese typeface and the three lettering fonts of the model down to the characters in use.

    pip install fonttools brotli
    python3 tools/fonts/build.py [--noto /usr/share/fonts/opentype/noto] [--roman file.woff2]

Run it again after changing any text. It reads the sources, so nothing has to be listed by hand, and it stops when a
character has no glyph. Noto Serif/Sans CJK and Libre Baskerville are under the SIL Open Font License 1.1.
"""
import argparse, glob, io, os, sys, unicodedata
from fontTools import subset
from fontTools.ttLib import TTCollection, TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'docs', 'fonts')
LATIN = ''.join(map(chr, range(32, 127))) + '\u00a0©®°·×÷–—‘’“”…½¼£é→←↑↓'
MARKS = '　、。，．：；？！「」『』（）《》〈〉【】／－～％＆＋＝＃＠｜·…—'


def chars(*patterns):
    text = ''
    for p in patterns:
        for f in sorted(glob.glob(os.path.join(ROOT, p), recursive=True)):
            text += open(f, encoding='utf-8').read()
    # Everything that is not Latin; comments bring in a few characters more than needed, which does no harm.
    return {c for c in text if ord(c) > 0x2000 and unicodedata.category(c)[0] in 'LNPSZ' and not 0xE000 <= ord(c) <= 0xF8FF}


def face(folder, file, family):
    for f in TTCollection(os.path.join(folder, file)).fonts:
        if f['name'].getDebugName(1).startswith(family) or f['name'].getDebugName(16) == family:
            return f
    sys.exit(f'{family} is not in {file}')


def cut(font, want, name, family, must=None):
    cmap = font.getBestCmap()
    missing = sorted(c for c in (must if must is not None else want) if ord(c) not in cmap)
    o = subset.Options(flavor='woff2', layout_features=['kern', 'liga', 'vert'], name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14],
                       notdef_outline=True, hinting=False, desubroutinize=True, drop_tables=['DSIG', 'BASE', 'VORG'])
    s = subset.Subsetter(o)
    s.populate(unicodes=[ord(c) for c in want if ord(c) in cmap])
    s.subset(font)
    for i in (1, 4, 16):
        for r in font['name'].names:
            if r.nameID == i:
                r.string = family
    path = os.path.join(OUT, name)
    font.flavor = 'woff2'
    font.save(path)
    print(f'{name:20} {len(font.getBestCmap()):5} characters {os.path.getsize(path) / 1024:7.0f} KB' + (f'   NO GLYPH: {"".join(missing)}' if missing else ''))
    return missing


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--noto', default='/usr/share/fonts/opentype/noto')
    a.add_argument('--roman', default=os.path.join(ROOT, 'node_modules/@fontsource/libre-baskerville/files/libre-baskerville-latin-700-normal.woff2'))
    a = a.parse_args()
    page = chars('src/*.js', 'src/*.html', 'src/film/*', 'src/cinema/*.js', 'src/cinema/*.html')
    signs = chars('src/campus/*.js', 'src/world/*.js', 'src/engine/signs.js')
    bad = cut(face(a.noto, 'NotoSerifCJK-SemiBold.ttc', 'Noto Serif CJK TC'), page | set(LATIN + MARKS), 'song.woff2', 'HKSH Song', {c for c in page if ord(c) > 0x2E80})
    bad += cut(face(a.noto, 'NotoSerifCJK-Bold.ttc', 'Noto Serif CJK HK'), signs | set(LATIN + MARKS), 'sign-serif.woff2', 'HKSH Serif', {c for c in signs if ord(c) > 0x2E80})
    bad += cut(face(a.noto, 'NotoSansCJK-Bold.ttc', 'Noto Sans CJK HK'), signs | set(LATIN + MARKS), 'sign-sans.woff2', 'HKSH Sans', {c for c in signs if ord(c) > 0x2E80})
    data = open(a.roman, 'rb').read()
    cut(TTFont(io.BytesIO(data)), set(LATIN), 'sign-roman.woff2', 'HKSH Roman', set(LATIN[:95]))
    if bad:
        sys.exit('Characters without a glyph: ' + ''.join(bad))


main()
