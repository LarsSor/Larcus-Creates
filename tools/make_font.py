"""
Builds the MINED pixel web font from the "big" bitmap font in js/font.js.

    python tools/make_font.py

Writes css/pixel-font.css: an @font-face rule with the font embedded as base64,
so the game needs no font files, CDN or internet. Plain Python, no packages.

Every lit pixel becomes a square in a TrueType outline, 1 pixel = 128 font units,
1 em = 8 pixels. Use font sizes that are multiples of 8px (8, 16, 24, 32...) so each
font pixel lands on whole screen pixels and stays crisp.
"""
import base64
import json
import os
import struct
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'js', 'font.js')
OUT = os.path.join(ROOT, 'css', 'pixel-font.css')
FAMILY = 'Mined Pixel'

U = 128              # font units per pixel
EM = 8 * U           # 1 em = 8 pixels
ADVANCE = 6 * U      # 5 pixels wide + 1 pixel gap
ASCENT, DESCENT = 8 * U, 1 * U


def load_glyphs():
    text = open(SRC, encoding='utf-8').read()
    data = json.loads(text[text.index('{', text.index('window.PIXEL_FONT')):text.rindex('}') + 1])
    return data['big']['glyphs']


def rects(rows):
    """Lit pixels -> rectangles (runs per row, merged downwards when they line up)."""
    h = len(rows)
    out, open_runs = [], {}
    for r, row in enumerate(rows):
        runs, x = [], 0
        while x < len(row):
            if row[x] == '#':
                x0 = x
                while x < len(row) and row[x] == '#':
                    x += 1
                runs.append((x0, x))
            else:
                x += 1
        nxt = {}
        for run in runs:
            if run in open_runs:
                nxt[run] = open_runs.pop(run)
            else:
                nxt[run] = r
        for run, r0 in open_runs.items():
            out.append((run[0], r0, run[1], r))
        open_runs = nxt
    for run, r0 in open_runs.items():
        out.append((run[0], r0, run[1], h))
    # Pixel rows run downwards from the top; font y runs upwards from the baseline.
    return [(x0 * U, (h - r1) * U, x1 * U, (h - r0) * U) for x0, r0, x1, r1 in out]


def glyph_data(boxes):
    """A simple TrueType glyph: one clockwise rectangle contour per box."""
    if not boxes:
        return b'', (0, 0, 0, 0), 0, 0
    pts, ends = [], []
    for x0, y0, x1, y1 in boxes:
        pts += [(x0, y0), (x0, y1), (x1, y1), (x1, y0)]
        ends.append(len(pts) - 1)
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    bbox = (min(xs), min(ys), max(xs), max(ys))
    d = struct.pack('>hhhhh', len(boxes), *bbox)
    d += struct.pack('>%dH' % len(ends), *ends)
    d += struct.pack('>H', 0)                       # no hinting instructions
    d += bytes([1] * len(pts))                      # every point on the curve, 16-bit deltas
    px = py = 0
    for x, _ in pts:
        d += struct.pack('>h', x - px); px = x
    for _, y in pts:
        d += struct.pack('>h', y - py); py = y
    while len(d) % 4:
        d += b'\0'
    return d, bbox, len(pts), len(boxes)


def checksum(b):
    b += b'\0' * (-len(b) % 4)
    return sum(struct.unpack('>%dI' % (len(b) // 4), b)) & 0xFFFFFFFF


def build():
    glyphs = load_glyphs()
    order = ['.notdef'] + sorted(glyphs, key=lambda c: (c != ' ', ord(c)))
    cmap = {}
    for gid, ch in enumerate(order):
        if gid:
            cmap[ord(ch)] = gid
    for ch in 'abcdefghijklmnopqrstuvwxyz':                  # lowercase -> uppercase shapes
        cmap[ord(ch)] = order.index(ch.upper())
    cmap.setdefault(0x2019, order.index("'"))                # curly apostrophe
    cmap.setdefault(0x00A0, order.index(' '))                # no-break space
    for cp in (0x2013, 0x2014):                              # en and em dash
        cmap.setdefault(cp, order.index('-'))
    for cp in range(0xC0, 0x250):                            # accented letters use the plain letter (é -> E)
        base = unicodedata.normalize('NFD', chr(cp))[0].upper()
        if base != chr(cp) and base in glyphs:
            cmap.setdefault(cp, order.index(base))

    notdef = [(0, 0, 5 * U, U), (0, 6 * U, 5 * U, 7 * U), (0, U, U, 6 * U), (4 * U, U, 5 * U, 6 * U)]
    glyf, loca, hmtx = b'', [], b''
    bb = [0, 0, 0, 0]
    max_pts = max_cont = 0
    for ch in order:
        d, box, npts, ncont = glyph_data(notdef if ch == '.notdef' else rects(glyphs[ch]))
        loca.append(len(glyf))
        glyf += d
        hmtx += struct.pack('>Hh', ADVANCE, box[0])
        if npts:
            bb = [min(bb[0], box[0]), min(bb[1], box[1]), max(bb[2], box[2]), max(bb[3], box[3])]
        max_pts, max_cont = max(max_pts, npts), max(max_cont, ncont)
    loca.append(len(glyf))
    n = len(order)

    head = struct.pack('>IIIIHHqqhhhhHHhhh', 0x00010000, 0x00010000, 0, 0x5F0F3CF5, 0x000B, EM,
                       0, 0, bb[0], bb[1], bb[2], bb[3], 0, 8, 2, 1, 0)
    hhea = struct.pack('>IhhhHhhhhhhhhhhhH', 0x00010000, ASCENT, -DESCENT, 0, ADVANCE,
                       0, ADVANCE - bb[2], bb[2], 1, 0, 0, 0, 0, 0, 0, 0, n)
    maxp = struct.pack('>IHHHHHHHHHHHHHH', 0x00010000, n, max_pts, max_cont, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0)
    os2 = struct.pack('>HhHHH', 4, ADVANCE, 400, 5, 0)
    os2 += struct.pack('>hhhhhhhhhh', 5 * U, 5 * U, 0, U, 5 * U, 5 * U, 0, 4 * U, U, 3 * U)
    os2 += struct.pack('>h', 0) + bytes([2, 11, 5, 9, 0, 0, 0, 0, 0, 0])   # panose: monospaced sans
    os2 += struct.pack('>IIII', 1, 0, 0, 0) + b'MIND'
    os2 += struct.pack('>HHH', 0x40, min(cmap), min(max(cmap), 0xFFFF))
    os2 += struct.pack('>hhhHH', ASCENT, -DESCENT, 0, ASCENT, DESCENT)
    os2 += struct.pack('>II', 1, 0) + struct.pack('>hhHHH', 5 * U, 7 * U, 0, 32, 1)
    post = struct.pack('>IIhhIIIII', 0x00030000, 0, -U, U, 1, 0, 0, 0, 0)

    # cmap: format 4, one segment per character.
    cps = sorted(c for c in cmap if c <= 0xFFFF)
    seg = len(cps) + 1
    ends = cps + [0xFFFF]
    deltas = [(cmap[c] - c) & 0xFFFF for c in cps] + [1]
    sr = 2 * (1 << (seg.bit_length() - 1))
    sub = struct.pack('>HHHHHHH', 4, 0, 0, seg * 2, sr, (sr // 2).bit_length() - 1, seg * 2 - sr)
    sub += struct.pack('>%dH' % seg, *ends) + b'\0\0' + struct.pack('>%dH' % seg, *ends)
    sub += struct.pack('>%dH' % seg, *deltas) + struct.pack('>%dH' % seg, *([0] * seg))
    sub = sub[:2] + struct.pack('>H', len(sub)) + sub[4:]
    cmap_t = struct.pack('>HHHHI', 0, 1, 3, 1, 12) + sub

    names = {1: FAMILY, 2: 'Regular', 3: FAMILY + ' Regular', 4: FAMILY, 5: 'Version 1.0', 6: FAMILY.replace(' ', '') + '-Regular'}
    recs, strs = b'', b''
    for nid in sorted(names):
        s = names[nid].encode('utf-16-be')
        recs += struct.pack('>HHHHHH', 3, 1, 0x409, nid, len(s), len(strs))
        strs += s
    name = struct.pack('>HHH', 0, len(names), 6 + len(recs)) + recs + strs

    tables = {
        'OS/2': os2, 'cmap': cmap_t, 'glyf': glyf, 'head': head, 'hhea': hhea, 'hmtx': hmtx,
        'loca': struct.pack('>%dI' % len(loca), *loca), 'maxp': maxp, 'name': name, 'post': post
    }
    tags = sorted(tables)
    nt = len(tags)
    es = nt.bit_length() - 1
    font = struct.pack('>IHHHH', 0x00010000, nt, (1 << es) * 16, es, nt * 16 - (1 << es) * 16)
    offset = 12 + 16 * nt
    body = b''
    for tag in tags:
        t = tables[tag]
        font += struct.pack('>4sIII', tag.encode('ascii'), checksum(t), offset + len(body), len(t))
        body += t + b'\0' * (-len(t) % 4)
    font += body
    # head.checkSumAdjustment makes the whole file sum to a magic number.
    adj = (0xB1B0AFBA - checksum(font)) & 0xFFFFFFFF
    hpos = 12 + 16 * nt + sum(len(tables[t]) + (-len(tables[t]) % 4) for t in tags[:tags.index('head')]) + 8
    font = font[:hpos] + struct.pack('>I', adj) + font[hpos + 4:]
    return font


if __name__ == '__main__':
    ttf = build()
    css = ('/* Generated by tools/make_font.py from js/font.js. Do not edit by hand. */\n'
           "@font-face {\n  font-family: '%s';\n  src: url(data:font/ttf;base64,%s) format('truetype');\n"
           '  font-display: block;\n}\n') % (FAMILY, base64.b64encode(ttf).decode('ascii'))
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write(css)
    print('Wrote %s (%d byte font)' % (os.path.relpath(OUT, ROOT), len(ttf)))
