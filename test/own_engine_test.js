// the player's own clues: how many get on a board, generator time, and the game code (format 17)
const K = require('../src/core.js'), BT = require('../tools/bank_text.js'), { meta, adult: AD } = require('../tools/meta.js')();
const bank = K.parseBank(BT(), BT.retired());
const list = [['ANGIE', 'najlepsza w Krzyżaka'], ['FILIP', 'ten od autobusu'], ['GAMA', 'kot z charakterem'], ['GEJZER', 'bucha co 8 minut'], ['JUKE', 'nasz nissan'], ['SKOGAFOSS', 'mokry przystanek'],
  ['LODOWIEC', 'biały i topnieje'], ['PIZZA', 'piątkowa kolacja'], ['REYKJAVIK', 'tu mieszkamy'], ['HEL', 'wakacje 2019'], ['KRUK', 'czarny na parkingu'], ['OK', 'były lodowiec'], ['TERMOS', 'zawsze w plecaku'], ['HAMAK', 'plan na urlop']].map(([s, c]) => ({ s, c }));
const levels = Uint8Array.from(meta.lv, x => +x || 3), adult = new Uint8Array(bank.length); for (const i of AD) adult[i] = 1;
let fails = 0; const bad = (...a) => { fails++; console.log('BAD', ...a); };
for (const size of (process.argv[2] || 'T3,T5,S,M,L,G,X2,X4,G2').split(',')) for (const own of [list, list.slice(0, 3)]) for (const level of size[0] === 'X' ? [4] : [1, 2, 3]) {
  const N = size.length > 1 || size === 'G' ? 4 : 12; let sum = 0, min = 99, ms = 0, worst = 0, none = 0;
  const seen = new Map(); for (let i = 0; i < 2500; i++) seen.set((i * 7919) % bank.length, 1 + i % 40);
  for (let g = 0; g < N; g++) {
    const seed = (g * 2654435761 + 11) >>> 0, t0 = Date.now();
    const lay = K.generate(bank, size, seed, g % 2 ? seen : null, { own, level, levels, adult, key: 'lv' }), t = Date.now() - t0;
    ms += t; worst = Math.max(worst, t);
    if (!lay) { none++; continue; }
    const puz = K.buildPuzzle(bank, lay), mine = puz.entries.filter(e => e.own);
    sum += mine.length; min = Math.min(min, mine.length);
    if (mine.length !== (lay.cw || []).length || mine.some(e => !own.some(w => w.s === e.ans && w.c === e.clue))) bad('own entries', size, seed);
    if (new Set(mine.map(e => e.ans)).size !== mine.length) bad('own answer twice', size, seed);
    const def = { seed, np: 2, first: 0, names: ['Filip', 'Angie'], lay, sw2: 1 };
    for (const d of [def, { ...def, sim: 1, co: 1, t0: 5 }, { ...def, sim: 1, vs: 1, t0: 5, tc: 300 }]) {
      const back = K.decodeGame(bank, K.encodeGame(bank, d, [])), p2 = K.buildPuzzle(bank, back.def.lay);
      if (JSON.stringify(p2.entries) !== JSON.stringify(puz.entries)) bad('code', size, seed);
      if (K.encodeGame(bank, back.def, []) !== K.encodeGame(bank, d, [])) bad('code twice', size, seed);
    }
  }
  console.log(size, 'list', own.length, 'level', level, 'own per board', (sum / Math.max(1, N - none)).toFixed(1), 'min', min, 'ms avg', Math.round(ms / N), 'max', worst, 'failed', none);
  if (none) fails++;
}
// codes made by older versions read the same; nonsense own clues are refused
if (K.cleanOwn('a', 'x') || K.cleanOwn('ABC1', 'x') || K.cleanOwn('KOT', '') || K.cleanOwn('KOT', 'x'.repeat(41)) || K.cleanOwn('gol den', 'x').s !== 'GOLDEN') bad('cleanOwn');
console.log('fails', fails); process.exit(fails ? 1 : 0);
