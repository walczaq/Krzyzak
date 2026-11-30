import sys, re, glob, unicodedata
files = sorted(glob.glob(str(__import__('pathlib').Path(__file__).resolve().parent.parent / 'src' / 'bank' / '*.txt')))
ANS = re.compile(r'^[A-ZĄĆĘŁŃÓŚŹŻ]{1,12}$')
root = __import__('pathlib').Path(__file__).resolve().parent.parent
retired = set()
for line in open(root / 'src' / 'retired.txt', encoding='utf-8'):
    line = line.rstrip('\n')
    if line and not line.startswith('#') and '|' in line:
        a, c = line.split('|', 1); retired.add(a.strip() + '|' + c.strip())
seen = {}
bad = []
stats = {}
for f in files:
    for ln, line in enumerate(open(f, encoding='utf-8'), 1):
        line = line.rstrip('\n')
        if not line.strip() or line.startswith('#'): continue
        if '|' not in line: bad.append((f, ln, line, 'no bar')); continue
        a, c = line.split('|', 1)
        a = a.strip(); c = c.strip()
        if not ANS.match(a): bad.append((f, ln, line, 'answer chars/len')); continue
        if not c: bad.append((f, ln, line, 'empty clue')); continue
        if a + '|' + c in retired: continue  # kept for old game codes, never generated
        cl = c.lower(); al = a.lower()
        words = re.findall(r'[a-ząćęłńóśźż]+', cl)
        if len(a) >= 3 and (al in words or any(w.startswith(al[:max(4, len(al) - 1)]) and len(al) >= 4 for w in words)):
            bad.append((f, ln, line, 'clue contains answer'))
        # visible length: emoji count as 1
        vis = len(c)
        if vis > 24 and not c.startswith('_') : bad.append((f, ln, line, f'long clue {vis}'))
        key = a + '|' + cl
        if key in seen: bad.append((f, ln, line, 'dup of ' + seen[key]))
        seen[key] = f.split('/')[-1] + ':' + str(ln)
        stats[len(a)] = stats.get(len(a), 0) + 1
answers = {k.split('|')[0] for k in seen}
for b in bad: print(b[0].split('/')[-1], b[1], b[2], '->', b[3])
print('entries', len(seen), 'answers', len(answers), 'by len', dict(sorted(stats.items())))
