// games for 3 to 6 players: whole random games in every mode, tile bookkeeping, players leaving, clocks, and the game code (format 18)
const K = require('../src/core.js'), BT = require('../tools/bank_text.js');
const bank = K.parseBank(BT(), BT.retired());
let fails = 0, games = 0, maxCode = 0; const ends = {}; const bad = (...a) => { if (fails++ < 20) console.log('BAD', ...a); };
const lays = { M: [], L: [], G: [] };
for (const s of Object.keys(lays)) for (let i = 0; i < (s === 'G' ? 1 : 3); i++) lays[s].push(K.generate(bank, s, 1000 + i * 77, null, i === 1 ? { own: [{ s: 'GEJZER', c: 'bucha' }, { s: 'KAWA', c: 'rano' }] } : undefined));
const count = a => { const m = {}; for (const c of a) m[c] = (m[c] || 0) + 1; return m; };
// every letter still missing on the board is exactly one tile in the bag or on a rack (decoys aside)
function books(puz, st, tag) {
  const need = count(puz.keys.filter(k => !st.owner.has(k)).map(k => puz.letters.get(k).ch));
  const have = count(st.sim ? [...st.deck, ...(st.vs ? st.prack.flat() : st.rack)].map(i => st.tiles[i]) : [...st.deck, ...st.racks.flat()]);
  for (const ch of Object.keys(need)) if (st.zon ? (have[ch] || 0) < need[ch] : have[ch] !== need[ch]) { bad('tiles', tag, ch, need[ch], have[ch]); return; }
  if (!st.zon && Object.keys(have).some(ch => !need[ch])) bad('extra tiles', tag);
}
for (const [size, ls] of Object.entries(lays)) for (const lay of ls) for (let np = 3; np <= 6; np++) for (const mode of ['turn', 'turnTeam', 'zm', 'clock', 'race', 'team']) for (let g = 0; g < 2; g++) {
  const seed = (np * 7919 + games * 31) >>> 0, rng = K.mulberry32(seed), puz = K.buildPuzzle(bank, lay), sim = mode === 'race' || mode === 'team';
  const def = { seed, np, first: g % np, names: ['Filip', 'Angie', 'Żaneta', 'D', 'E', 'F'].slice(0, np), lay, sw2: 1, t0: 1767225600 };
  if (mode === 'turnTeam' || mode === 'team') def.co = 1; if (mode === 'zm') def.zm = 1; if (mode === 'clock') def.tc = 300; if (sim) { def.sim = 1; if (mode === 'race') def.vs = 1; }
  const tag = [size, np, mode, g].join(' '); let moves = [], st = K.replay(bank, def, []).st, guard = 0;
  const leaveAt = g ? 4 + Math.floor(rng() * 20) : 1e9;
  while (!st.over && guard++ < 900) {
    let mv; const empty = puz.keys.filter(k => !st.owner.has(k));
    if (sim) {
      const act = K.active(st), p = act[Math.floor(rng() * act.length)], rack = st.vs ? st.prack[p] : st.rack; mv = { p, ts: guard * 50 };
      if (guard % leaveAt === 0) Object.assign(mv, { t: 5, q: act[Math.floor(rng() * act.length)] });
      else if (rng() < 0.05 && rack.length && st.deck.length) Object.assign(mv, { t: 1, ids: [rack[0]] });
      else { if (!rack.length) continue; const id = rack[Math.floor(rng() * rack.length)], k = empty.find(k => puz.letters.get(k).ch === st.tiles[id]); if (k == null) { bad('no cell for a tile', tag); break; } Object.assign(mv, { t: 0, id, k: rng() < 0.9 ? k : empty[0] }); }
      if (!K.applyCoop(puz, st, mv)) { if (mv.t !== 1) bad('live move', tag, JSON.stringify(mv)); continue; }
    } else {
      const p = K.toMove(st), rack = st.racks[p];
      if (st.out.has(p)) { bad('turn of a player who left', tag); break; }
      if (!rack.length) { bad('turn without tiles', tag); break; }
      if (guard % leaveAt === 0) { const a = K.active(st); mv = { t: 5, q: a[Math.floor(rng() * a.length)] }; }
      else if (def.tc && g && guard === 12) mv = { t: 3, h: 0 };
      else if (rng() < 0.05 && st.deck.length) mv = { t: 1, h: 0, mask: 1 };
      else if (rng() < 0.04) mv = { t: 2, h: 0 };
      else { const used = new Set(), pl = []; rack.forEach((ch, i) => { if (rng() < 0.3) return; const k = empty.find(k => !used.has(k) && puz.letters.get(k).ch === ch); if (k != null) { used.add(k); pl.push([i, k]); } }); mv = pl.length ? { t: 0, h: 0, pl } : { t: 2, h: 0 }; }
      if (def.tc) mv.dt = 1 + Math.floor(rng() * 5);
      try { K.applyMove(puz, st, mv); } catch (e) { if (!e.badMove || mv.t !== 1) bad('move', tag, e.message, JSON.stringify(mv)); continue; }
    }
    moves.push(mv); books(puz, st, tag);
  }
  games++; ends[mode + ' ' + st.end] = (ends[mode + ' ' + st.end] || 0) + 1;
  if (!st.over) bad('not over', tag, st.owner.size, puz.letters.size);
  const code = K.encodeGame(bank, def, moves); maxCode = Math.max(maxCode, code.length);
  const back = K.decodeGame(bank, code), r = K.replay(bank, back.def, back.moves);
  if (JSON.stringify([r.st.scores, [...r.st.out], r.st.end, r.st.owner.size]) !== JSON.stringify([st.scores, [...st.out], st.end, st.owner.size])) bad('code', tag);
  if (K.encodeGame(bank, back.def, back.moves) !== code) bad('code twice', tag);
  if (JSON.stringify(back.def.names) !== JSON.stringify(def.names) || back.def.first !== def.first) bad('names', tag);
  if (sim) { const pk = K.decodeCoopMoves(K.encodeCoopMoves(seed, moves)); if (JSON.stringify(pk.moves.map(m => [m.p, m.ts, m.t, m.q])) !== JSON.stringify(K.coopSort(moves).map(m => [m.p, m.ts, m.t, m.q]))) bad('packet', tag); }
  if (def.tc) { const c = K.clocks(def, moves, st.history); if (c.used.length !== np || c.used.some(x => !(x >= 0))) bad('clock', tag); }
}
console.log('games', games, 'longest code', maxCode, ends, 'fails', fails); process.exit(fails ? 1 : 0);
