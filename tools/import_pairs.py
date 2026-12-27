"""Turns compact clue lists into bank lines, with checks.
python3 -I tools/import_pairs.py FILE...                      check only
python3 -I tools/import_pairs.py --write 35_nazwa "Header" FILE...   check, then write src/bank/35_nazwa.txt and the levels

Compact line:  <level 1-4><ANSWER>|clue;clue;clue      e.g.  3KOT|Behemot;ten od Schrödingera
Lines starting with # and empty lines are skipped. Pairs already in the bank (also with other punctuation, case, word order or endings),
retired pairs, clues that give the answer away and clues over 24 characters are left out and listed."""
import glob, os, re, sys, collections, unicodedata
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    from plcheck import ok
except Exception:
    ok = None
ANS = re.compile(r'^[A-ZĄĆĘŁŃÓŚŹŻ]{1,12}$')
LINE = re.compile(r'^([1-4])([^|]+)\|(.+)$')
args = sys.argv[1:]
write = None
if args and args[0] == '--write': write, args = (args[1], args[2]), args[3:]

def norm(c):  # "Jan, autor bajek" and "autor bajek Jan" count as the same clue
    c = unicodedata.normalize('NFD', c.lower().replace('ł', 'l'))
    c = ''.join(ch for ch in c if not unicodedata.combining(ch))
    return ' '.join(sorted(re.findall(r'[a-z0-9_@%°²]+', c))) or c
def stems(c):  # the long words of a clue cut to 5 letters: "raper z Patointeligencji" and "raper, Patointeligencja" match
    return frozenset(w[:5] for w in re.findall(r'[a-ząćęłńóśźż]{4,}', c.lower()))
def pairs(path):
    for l in open(path, encoding='utf-8'):
        l = l.rstrip('\n')
        if l and l[0] != '#' and '|' in l:
            a, c = l.split('|', 1); yield a.strip(), c.strip()
have, retired, near = set(), set(), collections.defaultdict(set)
for f in glob.glob(os.path.join(ROOT, 'src/bank/*.txt')):
    for a, c in pairs(f): have.add((a, norm(c))); near[a].add(stems(c))
for a, c in pairs(os.path.join(ROOT, 'src/retired.txt')): retired.add((a, norm(c)))
def leak(a, c):
    al, words = a.lower(), re.findall(r'[a-ząćęłńóśźż]+', c.lower())
    if len(a) >= 3 and (al in words or (len(al) >= 4 and any(w.startswith(al[:max(4, len(al) - 1)]) for w in words))): return 'LEAK'
    if len(a) >= 4 and any(len(w) >= 4 and al[:max(4, min(len(al) - 1, 5))] in w for w in words): return 'leak?'
    return ''
rows, bad, maybe, dup = [], [], [], 0
for f in args:
    for n, l in enumerate(open(f, encoding='utf-8'), 1):
        l = l.strip()
        if not l or l[0] == '#': continue
        m = LINE.match(l)
        if not m: bad.append((f, n, l, 'line')); continue
        lv, a = m[1], m[2].strip()
        if not ANS.match(a): bad.append((f, n, l, 'answer')); continue
        for c in m[3].split(';'):
            c = c.strip()
            if not c: continue
            k = (a, norm(c))
            if k in retired: bad.append((f, n, a + '|' + c, 'retired')); continue
            st = stems(c)
            if k in have or (st and st in near[a]): dup += 1; continue
            if len(c) > 24 and not c.startswith('_'): bad.append((f, n, a + '|' + c, 'long %d' % len(c))); continue
            if len(c) > 32: bad.append((f, n, a + '|' + c, 'long %d' % len(c))); continue
            lk = leak(a, c)
            if lk == 'LEAK': bad.append((f, n, a + '|' + c, lk)); continue
            if lk: maybe.append(a + '|' + c)
            have.add(k); near[a].add(st); rows.append((lv, a, c))
for f, n, l, why in bad: print('LEFT OUT %s:%d %s -> %s' % (os.path.basename(f), n, l, why))
if maybe: print('CHECK (stem inside the clue?):', ' ; '.join(maybe))
print('pairs', len(rows), '| already in the bank', dup, '| left out', len(bad), '| levels', dict(sorted(collections.Counter(r[0] for r in rows).items())))
print('by length', dict(sorted(collections.Counter(len(r[1]) for r in rows).items())))
if ok:
    unk = {}
    for _, a, c in rows:
        for w in re.findall(r'[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+', c):
            if len(w) >= 3 and w[0].islower() and not ok(w): unk.setdefault(w, a + '|' + c)
    print('unknown words in clues:', len(unk), ' ; '.join('%s [%s]' % x for x in unk.items()))
    glued = []  # "lotni_" + SKO: the whole word must exist (catches "dyskot_" + TEKA, "bez _u" + ODBIÓR)
    for _, a, c in rows:
        for t in re.findall(r'[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]*_[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]*', c):
            if t != '_' and not ok(t.replace('_', a.lower())): glued.append('%s|%s -> %s' % (a, c, t.replace('_', a.lower())))
    print('CHECK (clue and answer make an unknown word):', len(glued), ' ; '.join(glued))
    ua = sorted({a for _, a, _ in rows if len(a) > 3 and not ok(a)})
    print('answers the dictionary does not know:', len(ua), ' '.join(ua))
if write:
    name, head = write
    path = os.path.join(ROOT, 'src/bank', name + '.txt')
    assert not os.path.exists(path), 'exists: ' + path
    with open(path, 'w', encoding='utf-8') as o:
        o.write('# ' + head + '\n' + ''.join('%s|%s\n' % (a, c) for _, a, c in rows))
    lp = os.path.join(ROOT, 'src/poziomy.txt')
    s = open(lp, encoding='utf-8').read()
    with open(lp, 'w', encoding='utf-8') as o:
        o.write(s + ('' if s.endswith('\n') else '\n') + ''.join('%s|%s|%s\n' % r for r in rows))
    print('written', path, len(rows))
