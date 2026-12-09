"""Checks new clue pairs before they go into the bank.
python3 -I tools/new_pairs_check.py DIR   (every *.txt in DIR: lines ANSWER|clue, '#' lines are comments)
Reports: bad answer letters, answers over 12 letters (never read; 10-12 only fit the giant board), clues over 24 characters, duplicates (in the new
files, in the bank, retired pairs), the answer (or its stem) inside its clue, and clue words the Polish dictionary
does not know (needs KRZ_DICT, see tools/plcheck.py; skipped when the dictionary is missing)."""
import glob, re, sys, os, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    from plcheck import ok
except Exception as e:  # no dictionary on this machine
    ok = None
    print('(spell check skipped: %s)' % str(e).splitlines()[0][:80])
ANS = re.compile(r'^[A-ZĄĆĘŁŃÓŚŹŻ]{1,12}$')
bank = set()
for f in sorted(glob.glob(os.path.join(ROOT, 'src/bank/*.txt'))):
    for l in open(f, encoding='utf-8'):
        l = l.rstrip('\n')
        if l and l[0] != '#' and '|' in l:
            a, c = l.split('|', 1); bank.add((a.strip().upper(), c.strip()))
retired = set()
for l in open(os.path.join(ROOT, 'src/retired.txt'), encoding='utf-8'):
    l = l.rstrip('\n')
    if l and l[0] != '#' and '|' in l:
        a, c = l.split('|', 1); retired.add((a.strip(), c.strip()))
src = sys.argv[1] if len(sys.argv) > 1 else '.'
rows, seen, issues = [], set(), []
for f in sorted(glob.glob(os.path.join(src, '*.txt'))):
    for n, l in enumerate(open(f, encoding='utf-8'), 1):
        l = l.rstrip('\n')
        if not l or l[0] == '#': continue
        if '|' not in l: issues.append((f, n, l, 'no bar')); continue
        a, c = [x.strip() for x in l.split('|', 1)]
        k = (a, c)
        if not ANS.match(a): issues.append((f, n, l, 'answer chars')); continue
        if len(a) > 12: issues.append((f, n, l, 'too long for grid (%d)' % len(a)))
        if len(c) > 24 and not c.startswith('_'): issues.append((f, n, l, 'clue %d chars' % len(c)))
        if k in seen: issues.append((f, n, l, 'dup in new')); continue
        if k in retired: issues.append((f, n, l, 'RETIRED pair')); continue
        if k in bank: issues.append((f, n, l, 'already in bank')); continue
        cl, al = c.lower(), a.lower()
        words = re.findall(r'[a-ząćęłńóśźż]+', cl)
        if len(a) >= 3 and (al in words or (len(al) >= 4 and any(w.startswith(al[:max(4, len(al) - 1)]) for w in words))):
            issues.append((f, n, l, 'LEAK'))
        elif len(a) >= 4 and any(len(w) >= 4 and al[:max(4, min(len(al) - 1, 5))] in w for w in words):
            issues.append((f, n, l, 'leak?'))
        seen.add(k); rows.append((os.path.basename(f), a, c))
for i in issues: print(os.path.basename(i[0]), i[1], i[2], '->', i[3])
print('new rows', len(rows))
print('by len', dict(sorted(collections.Counter(len(a) for _, a, _ in rows).items())))
print('by file', dict(collections.Counter(f for f, _, _ in rows)))
if ok:
    unk = collections.Counter(); where = {}
    for f, a, c in rows:
        for w in re.findall(r'[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+', c):
            if len(w) >= 3 and not ok(w): unk[w] += 1; where.setdefault(w, (a, c))
    print('unknown clue words', len(unk))
    print(' | '.join('%s[%s:%s]' % (w, where[w][0], where[w][1]) for w, _ in unk.most_common(300)))
sys.exit(1 if any(i[3] in ('answer chars', 'RETIRED pair', 'already in bank', 'dup in new', 'LEAK') or i[3].startswith('clue ') or i[3].startswith('too long') for i in issues) else 0)
