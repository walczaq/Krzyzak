// Largest "Razem" ladder board each playable category can fill with its own clues alone.
// node tools/theme_caps.js            -> prints the result
// node tools/theme_caps.js --write    -> also writes src/rozmiary_kategorii.txt (build.py puts it into the page)
// A size counts when at least half of N boards (default 4) are made; the ladder stops at the first size that fails.
// Run it again after adding clues to a category (the big boards take a few seconds each).
const fs = require('fs'), path = require('path');
const K = require('../src/core.js'), BT = require('./bank_text.js'), compile = require('./meta.js');
const ORDER = ['T3', 'T4', 'T5', 'T6', 'S', 'M', 'L', 'X2', 'X3', 'X4'];
const THEME_MIN = 3000;
const N = +(process.argv.find(a => /^\d+$/.test(a)) || 4);
const { meta } = compile();
const bank = K.parseBank(BT(), BT.retired());
const out = [];
for (const t of meta.th) {
  if (t.n < THEME_MIN) continue;
  const mask = new Uint8Array(bank.length); let i = 0;
  for (const d of t.ix.split('.')) { if (!d) continue; i += parseInt(d, 36); mask[i] = 1; }
  let cap = '';
  for (const sz of ORDER) {
    let ok = 0; const t0 = Date.now();
    for (let s = 0; s < N; s++) if (K.generate(bank, sz, 9100 + s, null, { theme: mask, key: t.id })) ok++;
    console.log(t.id.padEnd(12), sz.padEnd(3), `${ok}/${N}`, Math.round((Date.now() - t0) / N) + ' ms');
    if (ok * 2 < N) break;
    cap = sz;
  }
  out.push(t.id + ' ' + (cap || '-'));
}
console.log(out.join('\n'));
if (process.argv.includes('--write')) {
  const head = '# Największa plansza Razem, którą kategoria układa z samych swoich haseł.\n# Plik robi: node tools/theme_caps.js --write (po dopisaniu haseł do kategorii).\n';
  fs.writeFileSync(path.join(__dirname, '..', 'src', 'rozmiary_kategorii.txt'), head + out.join('\n') + '\n');
  console.log('zapisano src/rozmiary_kategorii.txt');
}
