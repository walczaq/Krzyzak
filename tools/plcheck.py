"""Minimal hunspell-style checker (SFX/PFX, cross-product) for the Polish sjp dictionary. Data only.
Dictionary: index.aff + index.dic from github.com/wooorm/dictionaries (dictionaries/pl); path in KRZ_DICT."""
import re, sys
import os
D = os.environ.get('KRZ_DICT') or next((d for d in (os.path.expanduser('~/dl_dict/d/dictionaries/pl/'), '/home/claude/dl_dict/d/dictionaries/pl/') if os.path.exists(d + 'index.aff')), '')
if not D.endswith('/'): D += '/'
def load():
    sfx, pfx = [], []
    cross = {}
    lines = open(D + 'index.aff', encoding='utf-8').read().split('\n')
    i = 0
    while i < len(lines):
        p = lines[i].split()
        if len(p) >= 4 and p[0] in ('SFX', 'PFX') and p[2] in ('Y', 'N') and p[3].isdigit():
            kind, flag, cp, n = p[0], p[1], p[2] == 'Y', int(p[3])
            for j in range(1, n + 1):
                q = lines[i + j].split()
                strip = '' if q[2] == '0' else q[2]
                add = q[3].split('/')[0]; add = '' if add == '0' else add
                cond = q[4] if len(q) > 4 else '.'
                rx = re.compile((cond + '$') if kind == 'SFX' else ('^' + cond))
                (sfx if kind == 'SFX' else pfx).append((flag, strip, add, rx, cp))
            i += n + 1
            continue
        i += 1
    words = {}
    for ln in open(D + 'index.dic', encoding='utf-8').read().split('\n')[1:]:
        if not ln: continue
        w, _, f = ln.partition('/')
        words.setdefault(w, set()).update(f)
    return sfx, pfx, words
SFX, PFX, W = load()
def has(stem, flag=None):
    for s in (stem, stem.lower(), stem[:1].upper() + stem[1:].lower()):
        if s in W and (flag is None or flag in W[s]): return True
    return False
def sfx_ok(w, need_cp=False):
    if has(w): return True
    for flag, strip, add, rx, cp in SFX:
        if need_cp and not cp: continue
        if add and not w.endswith(add): continue
        stem = (w[:-len(add)] if add else w) + strip
        if stem and rx.search(stem) and has(stem, flag): return True
    return False
def ok(w):
    w = w.lower()
    if sfx_ok(w): return True
    for flag, strip, add, rx, cp in PFX:
        if add and w.startswith(add):
            rest = strip + w[len(add):]
            if not rx.search(rest): continue
            if has(rest, flag): return True
            if cp:
                for f2, s2, a2, rx2, cp2 in SFX:
                    if not cp2 or (a2 and not rest.endswith(a2)): continue
                    stem = (rest[:-len(a2)] if a2 else rest) + s2
                    if stem and rx2.search(stem) and has(stem, f2) and has(stem, flag): return True
    return False
if __name__ == '__main__':
    for w in sys.argv[1:]: print(w, ok(w))
