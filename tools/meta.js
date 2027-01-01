// Compiles src/poziomy.txt (difficulty of each clue) and src/tematy/*.txt (themes) into compact data for the page:
// one digit per bank index for the level, and for each theme the sorted bank indices as base-36 gaps.
// node tools/meta.js          -> summary and warnings
// node tools/meta.js --json   -> the JSON build.py puts into index.html
const fs = require('fs'), path = require('path');
const K = require('../src/core.js'), BT = require('./bank_text.js');
const SRC = path.join(__dirname, '..', 'src');
const up = s => s.trim().toLocaleUpperCase('pl');
function compile() {
  const bank = K.parseBank(BT(), BT.retired());
  const pairIdx = new Map(bank.map(w => [w.s + '|' + w.c, w.i]));
  const warn = [];
  const lv = new Uint8Array(bank.length);
  for (const raw of fs.readFileSync(path.join(SRC, 'poziomy.txt'), 'utf8').split('\n')) {
    if (!raw.trim() || raw[0] === '#') continue;
    const m = raw.match(/^([1-5])\|([^|]+)\|(.+)$/);
    if (!m) { warn.push('poziomy.txt: zły wiersz: ' + raw); continue; }
    const i = pairIdx.get(up(m[2]) + '|' + m[3].trim());
    if (i == null) warn.push('poziomy.txt: nie ma w banku: ' + raw); else lv[i] = +m[1];
  }
  const themes = [], only = new Set();
  const dir = path.join(SRC, 'tematy');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.txt')).sort()) {
    const id = f.replace(/^\d+_/, '').replace(/\.txt$/, '');
    let name = id;
    const set = new Set(); let mix = 0;
    for (const raw of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
      const line = raw.trim();
      if (!line || line[0] === '#') continue;
      if (line === '~') { mix = 1; continue; } // a mixed category: its clues lead, ordinary ones fill the rest
      if (line[0] === '@') { name = line.slice(1).trim(); continue; }
      if (line[0] === '=') {
        // "= nagłówek" adds a whole bank section; "=! nagłówek" also keeps it out of the general category (level 5)
        const excl = line[1] === '!', h = line.slice(excl ? 2 : 1).trim(); let n = 0;
        for (const w of bank) if (w.h === h && !w.r) { set.add(w.i); if (excl) only.add(w.i); n++; }
        if (!n) warn.push(f + ': pusta sekcja: ' + h);
        continue;
      }
      const j = line.indexOf('|');
      if (j < 0) {
        const s = up(line); let n = 0;
        for (const w of bank) if (w.s === s && !w.r) { set.add(w.i); n++; }
        if (!n) warn.push(f + ': nie ma odpowiedzi: ' + line);
        continue;
      }
      const i = pairIdx.get(up(line.slice(0, j)) + '|' + line.slice(j + 1).trim());
      if (i == null) warn.push(f + ': nie ma w banku: ' + line); else if (!bank[i].r) set.add(i);
    }
    const ix = [...set].sort((a, b) => a - b);
    let prev = 0;
    themes.push({ id, name, n: ix.length, ...(mix ? { mix } : {}), ix: ix.map(i => { const d = i - prev; prev = i; return d.toString(36); }).join('.') });
  }
  // largest "Razem" board a category fills alone (tools/theme_caps.js --write); bigger ladder levels are switched off
  const capFile = path.join(SRC, 'rozmiary_kategorii.txt');
  if (fs.existsSync(capFile)) for (const raw of fs.readFileSync(capFile, 'utf8').split('\n')) {
    const m = raw.trim().match(/^([a-z0-9_]+)\s+([A-Z0-9]+|-)$/);
    if (!m) continue;
    const t = themes.find(x => x.id === m[1]);
    if (!t) warn.push('rozmiary_kategorii.txt: nie ma kategorii ' + m[1]); else t.cap = m[2];
  }
  // clues for adults (src/dorosli.txt): "= nagłówek" a whole bank section, "- ODPOWIEDŹ|hasło" takes one pair out again,
  // "ODPOWIEDŹ|hasło" adds one pair. The page uses them only with the switch „Hasła dla dorosłych” on.
  const adult = new Set(), adFile = path.join(SRC, 'dorosli.txt');
  if (fs.existsSync(adFile)) for (const raw of fs.readFileSync(adFile, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line[0] === '#') continue;
    if (line[0] === '=') {
      const h = line.slice(1).trim(); let n = 0;
      for (const w of bank) if (w.h === h && !w.r) { adult.add(w.i); n++; }
      if (!n) warn.push('dorosli.txt: pusta sekcja: ' + h);
      continue;
    }
    const off = line[0] === '-', p = off ? line.slice(1).trim() : line, j = p.indexOf('|');
    const i = j < 0 ? null : pairIdx.get(up(p.slice(0, j)) + '|' + p.slice(j + 1).trim());
    if (i == null) warn.push('dorosli.txt: nie ma w banku: ' + line); else if (off) adult.delete(i); else if (!bank[i].r) adult.add(i);
  }
  const adIx = [...adult].sort((a, b) => a - b);
  let prevAd = 0;
  const ad = adIx.map(i => { const d = i - prevAd; prevAd = i; return d.toString(36); }).join('.');
  for (const i of only) if (!lv[i]) lv[i] = 5;
  const lvStr = Array.from(lv, (x, i) => (bank[i].r ? 0 : x || 3)).join('');
  return { meta: { n: bank.length, lv: lvStr, th: themes, ad }, warn, bank, adult };
}
if (require.main === module) {
  const { meta, warn, bank, adult } = compile();
  if (process.argv[2] === '--json') process.stdout.write(JSON.stringify(meta));
  else {
    const cnt = [0, 0, 0, 0, 0, 0]; for (const ch of meta.lv) cnt[+ch]++;
    console.log('bank', bank.length, 'levels 1-4:', cnt.slice(1, 5).join(' / '), 'only in a category:', cnt[5], 'retired', cnt[0]);
    { const c = [0, 0, 0, 0, 0, 0], ans = new Set(); for (const i of adult) { c[+meta.lv[i]]++; ans.add(bank[i].s); } console.log('for adults', adult.size, 'answers', ans.size, 'levels 1-4:', c.slice(1, 5).join(' / ')); }
    for (const t of meta.th) console.log('theme', t.id, t.n, t.name);
    for (const w of warn) console.log('UWAGA', w);
    if (warn.length) process.exitCode = 1;
  }
}
module.exports = compile;
