// the mixed category (slang and memes): share of its clues, time, no clues for adults, repeats game after game
const K = require('../src/core.js'), BT = require('../tools/bank_text.js'), { meta, adult: AD } = require('../tools/meta.js')();
const bank = K.parseBank(BT(), BT.retired()), levels = Uint8Array.from(meta.lv, x => +x || 3), adult = new Uint8Array(bank.length); for (const i of AD) adult[i] = 1;
const mask = new Uint8Array(bank.length); { let i = 0; for (const d of meta.th.find(t => t.mix).ix.split('.')) { i += parseInt(d, 36); mask[i] = 1; } }
let fails = 0;
for (const [size, N, level] of [['T5', 10, 1], ['S', 30, 2], ['M', 40, 2], ['L', 20, 2], ['X2', 3, 3], ['G', 3, 3]]) {
  const seen = new Map(), back = []; let sh = [], lg = [], ms = [], fail = 0, rep = 0, bad = 0;
  for (let g = 1; g <= N; g++) {
    const t0 = Date.now(), lay = K.generate(bank, size, (g * 2654435761 + 5) >>> 0, seen, { lead: mask, level, levels, key: 'ml', adult }); ms.push(Date.now() - t0);
    if (!lay) { fail++; continue; }
    const e = lay.ents; { const w = e.filter(x => bank[x.bi].s.length > 2); lg.push(w.filter(x => mask[x.bi]).length / w.length); } sh.push(e.filter(x => mask[x.bi]).length / e.length); bad += e.filter(x => adult[x.bi]).length;
    rep += e.filter(x => mask[x.bi] && bank[x.bi].s.length > 2 && seen.has(x.bi)).length; for (const x of e) seen.set(x.bi, g);
  }
  sh.sort((a, b) => a - b); const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(size, 'share avg', Math.round(100 * avg(sh)) + '%', 'min', Math.round(100 * sh[0]) + '%', 'of 3+ letter answers', Math.round(100 * avg(lg)) + '%', 'ms avg', Math.round(avg(ms)), 'max', Math.max(...ms), 'failed', fail, 'repeated slang', rep, 'adult', bad);
  if (fail || bad || (size !== 'T5' && avg(lg) < 0.25)) fails++;
}
console.log('fails', fails); process.exit(fails ? 1 : 0);
