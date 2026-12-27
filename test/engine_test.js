const K = require('../src/core.js');
const BT = require('../tools/bank_text.js');
const bank = K.parseBank(BT(), BT.retired());
const retiredN = bank.filter(w => w.r).length;
let usedRetired = 0, picUsed = 0, picPossible = 0;
console.log('bank', bank.length);
let fails = 0, games = 0, rtFail = 0, maxCode = 0, genMs = { S: [], M: [], L: [] }, genFail = 0;
const stats = { S: [], M: [], L: [] };
for (const size of ['S', 'M', 'L']) {
  for (let g = 0; g < 25; g++) {
    const seed = (g * 2654435761 + size.charCodeAt(0)) >>> 0;
    const t0 = Date.now();
    const lay = K.generate(bank, size, seed);
    genMs[size].push(Date.now() - t0);
    if (!lay) { genFail++; continue; }
    const puz = K.buildPuzzle(bank, lay);
    for (const e of lay.ents) { if (bank[e.bi].r) usedRetired++; if (bank[e.bi].p) picUsed++; }
    picPossible += lay.ents.length;
    const ones = puz.entries.filter(e => e.ans.length === 1).length, twos = puz.entries.filter(e => e.ans.length === 2).length;
    stats[size].push({ words: puz.entries.length, ones, twos, letters: puz.letters.size, clues: puz.clues.size });
    // every letter must belong to an entry; every clue cell has >= 1 clue
    for (const k of puz.keys) { const x = puz.letters.get(k); if (!x.a && !x.d) { console.log('orphan letter', size, seed, k); fails++; } }
    for (let np = 1; np <= 2; np++) {
      const def = { seed, np, first: np === 2 ? g % 2 : 0, names: ['Filip', np === 2 ? 'Angie' : ''], lay };
      const { st } = K.replay(bank, def, []);
      const moves = [];
      const rng = K.mulberry32(seed ^ 77);
      let guard = 0;
      while (!st.over && guard++ < 400) {
        const p = K.toMove(st), rack = st.racks[p];
        let mv;
        const roll = rng();
        if (roll < 0.08 && st.deck.length) mv = { t: 1, h: 0, mask: 1 + Math.floor(rng() * ((1 << Math.min(rack.length, st.deck.length)) - 1)) };
        else if (roll < 0.12) mv = { t: 2, h: 0 };
        else {
          const pl = [], used = new Set();
          for (let i = 0; i < rack.length && pl.length < 5; i++) {
            const free = puz.keys.filter(k => !st.owner.has(k) && !used.has(k));
            if (!free.length) break;
            const good = free.filter(k => puz.letters.get(k).ch === rack[i]);
            const k = (good.length && rng() < 0.85) ? good[Math.floor(rng() * good.length)] : free[Math.floor(rng() * free.length)];
            used.add(k); pl.push([i, k]);
          }
          mv = pl.length ? { t: 0, h: rng() < 0.05 ? 1 : 0, pl } : { t: 2, h: 0 };
        }
        try { K.applyMove(puz, st, mv); moves.push(mv); } catch (e) { if (!e.badMove) throw e; }
      }
      if (!st.over) { console.log('not over', size, seed, np); fails++; }
      games++;
      const code = K.encodeGame(bank, def, moves);
      maxCode = Math.max(maxCode, code.length);
      const dec = K.decodeGame(bank, code);
      const r2 = K.replay(bank, dec.def, dec.moves);
      if (JSON.stringify(r2.st.scores) !== JSON.stringify(st.scores) || r2.st.owner.size !== st.owner.size || dec.def.first !== def.first) rtFail++;
    }
  }
}
// together (co-op) flag survives the code, with and without a clock; old formats stay readable
{
  const lay0 = K.generate(bank, 'S', 99);
  for (const tc of [0, 300]) for (const co of [0, 1]) {
    const d0 = { seed: 99, np: 2, first: 1, names: ['A', 'B'], lay: lay0 };
    if (tc) { d0.tc = tc; d0.t0 = 1800000000; }
    if (co) d0.co = 1;
    const mv = tc ? [{ t: 2, h: 0, dt: 5 }, { t: 2, h: 0, dt: 7 }] : [{ t: 2, h: 0 }];
    const dd = K.decodeGame(bank, K.encodeGame(bank, d0, mv));
    if ((dd.def.co || 0) !== co || (dd.def.tc || 0) !== tc || dd.moves.length !== mv.length) { console.log('coop/clock roundtrip FAIL', tc, co); rtFail++; }
  }
  // the swap rule: games marked sw2 never give back a letter that was swapped away, and keep the mark in their code
  for (const tc of [0, 300]) {
    const d1 = { seed: 99, np: 2, first: 0, names: ['A', 'B'], lay: lay0, sw2: 1 };
    if (tc) { d1.tc = tc; d1.t0 = 1800000000; }
    const { puz: pz, st: s1 } = K.replay(bank, d1, []);
    const before = s1.racks[0].slice(), give = new Set(before.slice(0, 3));
    const mv = { t: 1, h: 0, mask: 7 }; if (tc) mv.dt = 3;
    let okSwap = true;
    try { K.applyMove(pz, s1, mv); } catch (e) { okSwap = !!e.badMove; }
    if (okSwap && s1.racks[0].slice(2).some(ch => give.has(ch))) { console.log('swap gave a letter back'); rtFail++; }
    const dd = K.decodeGame(bank, K.encodeGame(bank, d1, okSwap && s1.history.length ? [mv] : []));
    if (dd.def.sw2 !== 1 || (dd.def.tc || 0) !== tc) { console.log('sw2 roundtrip FAIL', tc); rtFail++; }
  }
  // decoys: once the bag is empty racks stay full with letters that fit nowhere; the ones kept are +1 each at the end
  {
    let zGames = 0, zOn = 0, zBad = 0, zBonus = 0;
    for (let g = 0; g < 30; g++) {
      const lay1 = K.generate(bank, ['S', 'M'][g % 2], 4000 + g);
      const d2 = { seed: 4000 + g, np: g % 3 ? 2 : 1, first: 0, names: ['A', 'B'], lay: lay1, sw2: 1, zm: 1 };
      const { puz: pz, st: s2 } = K.replay(bank, d2, []);
      const rng = K.mulberry32(g * 77 + 1), moves = [];
      for (let guard = 0; !s2.over && guard < 500; guard++) {
        const p = K.toMove(s2), rack = s2.racks[p];
        const pl = [], used = new Set();
        for (let i = 0; i < rack.length; i++) {
          const free = pz.keys.filter(k => !s2.owner.has(k) && !used.has(k) && pz.letters.get(k).ch === rack[i]);
          if (free.length && rng() < 0.9) { used.add(free[0]); pl.push([i, free[0]]); }
        }
        const mv = pl.length ? { t: 0, h: 0, pl } : { t: 2, h: 0 };
        K.applyMove(pz, s2, mv); moves.push(mv);
        if (s2.zon && !s2.over && s2.racks.some(r => r.length !== K.RACK)) zBad++;
      }
      zGames++; if (s2.zon) zOn++; if (s2.zbonus) zBonus += s2.zbonus.reduce((a, b) => a + b, 0);
      const dd = K.decodeGame(bank, K.encodeGame(bank, d2, moves)), r2 = K.replay(bank, dd.def, dd.moves);
      if (dd.def.zm !== 1 || JSON.stringify(r2.st.scores) !== JSON.stringify(s2.scores)) { console.log('decoy roundtrip FAIL', g); rtFail++; }
    }
    console.log('decoys: games', zGames, 'with decoys', zOn, 'short racks', zBad, 'decoy points', zBonus);
    if (zBad || zOn < zGames / 2) rtFail++;
  }
  // a category board takes every word from the category, nothing from outside
  {
    const mask = new Uint8Array(bank.length), rng = K.mulberry32(5);
    for (let i = 0; i < bank.length; i++) if (rng() < 0.7) mask[i] = 1;
    let bad = 0, made = 0;
    for (let g = 0; g < 6; g++) {
      const lay = K.generate(bank, ['S', 'M'][g % 2], 9100 + g, null, { theme: mask, key: 'mask70' });
      if (!lay) continue; made++;
      if (lay.ents.some(e => !mask[e.bi])) bad++;
    }
    console.log('category boards', made, 'with outside words', bad);
    if (bad || made < 4) rtFail++;
  }
  // clues for adults: with the switch off none on any board; with it on they lead the board; every size still fills
  {
    const { meta, adult } = require('../tools/meta.js')();
    const ad = new Uint8Array(bank.length), lv = Uint8Array.from([...meta.lv].map(Number)); for (const i of adult) ad[i] = 1;
    let leaked = 0; const empty = [], share = [];
    for (const [size, level] of [['T3', 1], ['T4', 1], ['T5', 1], ['T6', 2], ['S', 1], ['S', 4], ['M', 2], ['M', 3], ['L', 1], ['L', 3], ['X2', 3], ['G', 2], ['G', 4]]) for (const adultOn of [false, true]) {
      let made = 0, n = 0, a = 0;
      for (let g = 0; g < 6 && made < 2; g++) {
        const l = K.generate(bank, size, 7000 + g * 31, null, { level, levels: lv, key: 'lv', adult: ad, adultOn });
        if (!l) continue; made++;
        for (const e of l.ents) { n++; a += ad[e.bi]; if (!adultOn && ad[e.bi]) leaked++; }
      }
      if (made < 2) empty.push(size + '/' + level + (adultOn ? '+' : ''));
      if (adultOn) share.push(size + '/' + level + ' ' + Math.round(100 * a / Math.max(1, n)) + '%');
    }
    console.log('for adults: clues', adult.size, '| shown with the switch off', leaked, '| boards not filled', empty.join(' ') || 'none', '| share with the switch on', share.join(', '));
    if (leaked || empty.length || share.some(x => parseInt(x.split(' ')[1], 10) < 25)) rtFail++;
  }
  let soloCoop = 0; try { const c1 = K.encodeGame(bank, { seed: 1, np: 1, first: 0, names: ['A', ''], lay: lay0, co: 1 }, []); soloCoop = K.decodeGame(bank, c1).def.co || 0; } catch (e) { soloCoop = -1; }
  if (soloCoop !== 0) { console.log('solo must ignore co-op', soloCoop); rtFail++; }
}
// bank prefix compatibility: a longer bank (appended) still decodes old codes
const lay = K.generate(bank, 'M', 123);
const def = { seed: 123, np: 2, first: 0, names: ['', ''], lay };
const code = K.encodeGame(bank, def, []);
const bank2 = K.parseBank(BT() + '\nZZZ|test appended', BT.retired());
// a code made before the retired list existed (same bank text, nothing retired) still decodes and replays
const bankOld = K.parseBank(BT());
let retireCompat = true; try { const d0 = K.decodeGame(bank, K.encodeGame(bankOld, def, [])); K.replay(bank, d0.def, d0.moves); } catch (e) { retireCompat = false; }
let prefixOk = true; try { K.decodeGame(bank2, code); } catch (e) { prefixOk = false; }
let shrinkCaught = false; try { K.decodeGame(bank.slice(0, bank.length - 1), code); } catch (e) { shrinkCaught = !!e.bankMismatch; }
const avg = a => (a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)).toFixed(1);
// memory between games: with the device's history, words of 3+ letters must not come back in the first 30 games
// and a clue (answer + hint) of 3+ letters must not come back at all; 1-2 letter glue only rotates its hints
const histSeen = new Map(), histAns = new Set(), histMs = [];
let histRepeatAns = 0, histRepeatPair = 0, histFail = 0;
const hr = K.mulberry32(4711);
for (let g = 1; g <= 30; g++) {
  const t0 = Date.now();
  const hl = K.generate(bank, ['S', 'M', 'L'][g % 3], Math.floor(hr() * 4294967296) >>> 0, histSeen);
  histMs.push(Date.now() - t0);
  if (!hl) { histFail++; continue; }
  for (const e of hl.ents) {
    const w = bank[e.bi]; if (w.s.length < 3) continue;
    if (histAns.has(w.s)) histRepeatAns++;
    if (histSeen.has(e.bi)) histRepeatPair++;
  }
  for (const e of hl.ents) { histSeen.set(e.bi, g); histAns.add(bank[e.bi].s); }
}
console.log('history: 30 games, repeated 3+ answers', histRepeatAns, 'repeated 3+ clues', histRepeatPair, 'fails', histFail, 'ms avg', avg(histMs), 'max', Math.max(...histMs));
if (histFail || histRepeatAns || histRepeatPair) { console.log('FAIL history'); process.exit(1); }
for (const s of ['S', 'M', 'L']) console.log(s, 'gen ms avg', avg(genMs[s]), 'max', Math.max(...genMs[s]), 'words', avg(stats[s].map(x => x.words)), 'ones', avg(stats[s].map(x => x.ones)), 'twos', avg(stats[s].map(x => x.twos)), 'letters', avg(stats[s].map(x => x.letters)));
console.log({ games, fails, rtFail, genFail, maxCode, prefixOk, shrinkCaught, retireCompat, retiredN, usedRetired, picShare: (picUsed / picPossible).toFixed(3) });
if (fails || rtFail || genFail || !prefixOk || !shrinkCaught || !retireCompat || usedRetired) { console.log('FAIL'); process.exit(1); }
