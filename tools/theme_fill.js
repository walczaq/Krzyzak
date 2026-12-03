// Can a category fill whole boards with its own clues only?  node tools/theme_fill.js ID [boards per size]
// Prints, for each board size, how many of N boards were made and how long it took, plus the category's answer mix.
const K = require('../src/core.js'), BT = require('./bank_text.js'), compile = require('./meta.js');
const id = process.argv[2], N = +(process.argv[3] || 6);
const { meta } = compile();
const bank = K.parseBank(BT(), BT.retired());
const t = meta.th.find(x => x.id === id);
if (!t) { console.log('categories:', meta.th.map(x => x.id + ' ' + x.n).join(', ')); process.exit(1); }
const mask = new Uint8Array(bank.length); let i = 0;
for (const d of t.ix.split('.')) { if (!d) continue; i += parseInt(d, 36); mask[i] = 1; }
const ans = new Map(); for (let j = 0; j < bank.length; j++) if (mask[j]) ans.set(bank[j].s, (ans.get(bank[j].s) || 0) + 1);
const byLen = {}; for (const a of ans.keys()) byLen[a.length] = (byLen[a.length] || 0) + 1;
console.log(`${t.name}: ${t.n} pairs, ${ans.size} answers; answers by length`, byLen);
for (const sz of ['T3', 'T5', 'S', 'M', 'L', 'X2']) {
  let ok = 0, ms = 0;
  for (let s = 0; s < N; s++) { const t0 = Date.now(); if (K.generate(bank, sz, 7000 + s, null, { theme: mask, key: id })) ok++; ms += Date.now() - t0; }
  console.log(sz.padEnd(3), `${ok}/${N}`, Math.round(ms / N) + ' ms');
}
