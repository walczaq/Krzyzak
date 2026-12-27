// The offline booklet: 50 crosswords from small to giant. No answer of 4+ letters and no clue of a 3+ letter answer
// appears twice in the whole booklet (3-letter answers may come back, always with another clue); 1-2 letter glue words (too few to never repeat) take the least used clue; every large board
// has its own motto. Writes src/zeszyt.json (deterministic).
//   node tools/make_pack.js
const fs = require('fs'), path = require('path');
const K = require('../src/core.js'), BT = require('./bank_text.js'), compile = require('./meta.js');
const { meta, adult } = compile();
const bank = K.parseBank(BT(), BT.retired());
const levels = new Uint8Array(bank.length).fill(3);
for (let i = 0; i < bank.length && i < meta.lv.length; i++) levels[i] = +meta.lv[i] || 3;
const ad = new Uint8Array(bank.length); for (const i of adult) ad[i] = 1; // clues for adults stay out of the booklet
// giant boards eat answers fast: they may also use the category-only sections (level 5), counted as ultra
const levelsG = levels.map(v => (v === 5 ? 4 : v));
const root = path.join(__dirname, '..');
const motta = fs.readFileSync(path.join(root, 'src/motta.txt'), 'utf8').split('\n');
const MOT = motta.filter(l => l.trim() && l[0] !== '#').map(l => l.split('|')[0].trim());
const OFF = new Set(motta.filter(l => l.startsWith('#-')).map(l => l.slice(2).trim()));
// 1-10 Mała (łatwy), 11-20 Średnia (średni), 21-35 Duża (trudny), 36-50 Olbrzymia (ultra)
const PLAN = [...Array(10).fill(['S', 2]), ...Array(10).fill(['M', 2]), ...Array(15).fill(['L', 3]), ...Array(15).fill(['G', 4])];
const usedAns = new Set(), usedTxt = new Set(), usedMo = new Set(), seen = new Map(), out = [];
let seed = 20261211;
for (let i = 0; i < PLAN.length; i++) {
  const [size, lv] = PLAN[i];
  let lay = null, mo = null, s = 0;
  for (let t = 0; t < 80 && !lay; t++) {
    s = (seed = (seed * 1103515245 + 12345) >>> 0);
    const l = K.generate(bank, size, s, seen, { level: lv, levels: size === 'G' ? levelsG : levels, key: 'pk' + lv + size, adult: ad, exclude: usedAns, excludeTxt: usedTxt, exMin: 4 });
    if (!l) continue;
    // the band filter skips repeated answers; check the whole board once more (and its own repeats)
    const ans = l.ents.map(e => bank[e.bi].s), txt = l.ents.map(e => bank[e.bi].c.toLowerCase());
    if (ans.some((a, j) => a.length >= 3 && ans.indexOf(a) !== j) || ans.some(a => a.length >= 4 && usedAns.has(a)) || txt.some((c, j) => (ans[j].length >= 3 && usedTxt.has(c)) || txt.indexOf(c) !== j)) continue;
    if (size === 'L' || size === 'G') {
      const puz = K.buildPuzzle(bank, l);
      const ok = MOT.map((m, j) => j).filter(j => !usedMo.has(j) && !OFF.has(MOT[j]) && K.mottoCells(puz, MOT[j], s));
      if (!ok.length) continue;
      mo = ok[s % ok.length];
    }
    lay = l;
  }
  if (!lay) { console.error('no board for', i + 1, size); process.exit(1); }
  for (const e of lay.ents) { const b = bank[e.bi]; seen.set(e.bi, i + 1); if (b.s.length >= 3) { usedAns.add(b.s); usedTxt.add(b.c.toLowerCase()); } }
  if (mo != null) usedMo.add(mo);
  out.push({ s: size, seed: s, lay, ...(mo != null ? { mo } : {}) });
  process.stderr.write(`${i + 1}:${size}${mo != null ? '*' : ''} `);
}
// guard: the booklet must match this bank (indices); the page checks the size too
const pack = { n: bank.length, games: out };
fs.writeFileSync(path.join(root, 'src/zeszyt.json'), JSON.stringify(pack));
const short = new Map(); for (const g of out) for (const e of g.lay.ents) if (bank[e.bi].s.length < 3) { const c = bank[e.bi].c.toLowerCase(); short.set(c, (short.get(c) || 0) + 1); }
console.error(`\nzeszyt: ${out.length} krzyżówek, ${usedAns.size} odpowiedzi od 3 liter, ${usedTxt.size} ich haseł, ${usedMo.size} mott; krótkie hasła powtórzone: ${[...short.values()].filter(v => v > 1).length} z ${short.size}`);
