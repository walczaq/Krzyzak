/* Krzyżak core: word bank, Scandinavian crossword generator, tile-game rules and game codes. Pure functions, no DOM. */
(function (root) {
  'use strict';
  const ANS_RE = /^[A-ZĄĆĘŁŃÓŚŹŻ]{1,12}$/;

  // Bank lines: "ANSWER|clue". The order is part of the game-code format: only ever append.
  // Retired lines (same format, separate text) stay in the bank so old game codes keep their
  // indices, but the generator no longer uses them.
  // Emoji test without regex syntax that older iPhones (Safari before 14) cannot parse; same result on our bank.
  const PIC_SET = '[\\u00A9\\u00AE\\u203C\\u2049\\u2122\\u2139\\u2194-\\u21AA\\u231A-\\u23FF\\u24C2\\u25AA-\\u27BF\\u2934\\u2935\\u2B05-\\u2B55\\u3030\\u303D\\u3297\\u3299]|[\\uD83C-\\uD83E][\\uDC00-\\uDFFF]';
  const PIC = (() => { try { return new RegExp('\\p{Extended_Pictographic}', 'u'); } catch (e) { return new RegExp(PIC_SET); } })();
  function parseLines(text, cb) {
    let head = '';
    for (const raw of String(text || '').split('\n')) {
      if (raw[0] === '#') { head = raw.slice(1).trim(); continue; }
      if (!raw) continue;
      const i = raw.indexOf('|');
      if (i < 0) continue;
      const s = raw.slice(0, i).trim().toLocaleUpperCase('pl');
      const c = raw.slice(i + 1).trim();
      if (!ANS_RE.test(s) || !c) continue;
      cb(s, c, head);
    }
  }
  function parseBank(text, retiredText) {
    const seen = new Set(), out = [], retired = new Set();
    parseLines(retiredText, (s, c) => retired.add(s + '|' + c));
    parseLines(text, (s, c, h) => {
      const key = s + '|' + c;
      if (seen.has(key)) return;
      seen.add(key);
      const e = { s, c, h, i: out.length, w: s.length <= 2 ? 1 : c[0] === '_' || /^\S*_/.test(c) ? 2 : 3 };
      if (retired.has(key)) e.r = 1;
      if (PIC.test(c) && [...c].length <= 3) e.p = 1; // picture (emoji) clue
      out.push(e);
    });
    return out;
  }
  function fnv16str(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return (h ^ (h >>> 16)) & 0xffff; }
  const sigCache = new WeakMap();
  function bankSig(bank, n) {
    let m = sigCache.get(bank); if (!m) { m = new Map(); sigCache.set(bank, m); }
    if (!m.has(n)) { let s = ''; for (let i = 0; i < n; i++) s += bank[i].s + '|' + bank[i].c + '\n'; m.set(n, fnv16str(s)); }
    return m.get(n);
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }

  /* ---------- generator: dense grid, row 0 and column 0 hold clue cells ---------- */
  const SIZES = {
    S: { R: 8, C: 7, max1: 6, max2: 8, q: 0.14 },
    M: { R: 10, C: 8, max1: 9, max2: 11, q: 0.15 },
    L: { R: 10, C: 9, max1: 10, max2: 12, q: 0.15 },
    // the giant board: wider and taller than the large one (zoom in to play on a phone); room for 10-12 letter answers
    G: { R: 14, C: 13, max1: 20, max2: 24, q: 0.15, open: true, long: true },
    // the ladder for playing together: tiny boards first (3 x 3 letters and up), then tall boards of 2, 3 and 4 times
    // the large one (as wide as it, so they fit a phone and scroll down). Tall boards let clue cells stand in the first
    // row and column (open) and the tallest are built from bands of 20 rows, each with its own top row of clues.
    T3: { R: 4, C: 4, max1: 2, max2: 3, q: 0.15 },
    T4: { R: 5, C: 5, max1: 3, max2: 4, q: 0.15 },
    T5: { R: 6, C: 6, max1: 4, max2: 5, q: 0.15 },
    T6: { R: 7, C: 7, max1: 5, max2: 7, q: 0.15 },
    X2: { R: 20, C: 9, max1: 20, max2: 24, q: 0.15, open: true },
    X3: { R: 30, C: 9, bands: [20, 10] },
    X4: { R: 40, C: 9, bands: [20, 20] },
    // two giant boards stacked (13 wide, 28 rows), built band by band like the tall ladder boards
    G2: { R: 28, C: 13, bands: [14, 14] }
  };
  const idxCache = new WeakMap();
  // allow(i): which entries may be used; mult(i): how strongly the filler steers towards an entry (theme, difficulty);
  // key: caches the index when the same allow/mult come back (no device memory involved)
  function bankIndex(bank, allow, mult, key) {
    let cache = idxCache.get(bank);
    if (!cache) { cache = new Map(); idxCache.set(bank, cache); }
    const ck = allow || mult ? key : '';
    if (ck != null && cache.has(ck)) return cache.get(ck);
    const mk = () => ({ ch: new Map(), end: null, mask: 0, n: 0 });
    const rootN = mk(), single = new Map();
    for (const w of bank) {
      if (w.r || (allow && !allow(w.i))) continue;
      if (w.s.length === 1) { if (!single.has(w.s)) single.set(w.s, []); single.get(w.s).push(w.i); continue; }
      let n = rootN;
      for (const ch of w.s) { if (!n.ch.has(ch)) n.ch.set(ch, mk()); n = n.ch.get(ch); }
      if (!n.end) n.end = [];
      n.end.push(w.i);
    }
    (function rec(n) {
      let m = n.end ? 1 : 0, cnt = n.end ? Math.max(...n.end.map(i => bank[i].w * (mult ? mult(i) : 1))) : 0;
      for (const c of n.ch.values()) { const [cm, cc] = rec(c); m |= cm << 1; cnt += cc; }
      n.mask = m; n.n = cnt; return [m, cnt];
    })(rootN);
    const idx = { root: rootN, single, long: bank.filter(w => w.s.length >= 10 && !w.r && (!allow || allow(w.i))).map(w => w.i) };
    if (ck != null) cache.set(ck, idx);
    return idx;
  }
  // Emoji clues are the easiest kind: when the answer also has a text clue, use the picture only 1 time in 4.
  // When the device has seen some of the clues, keep only the least recently seen ones.
  function freshest(list, age) {
    if (!age || list.length < 2) return list;
    let best = Infinity, out = [];
    for (const i of list) { const a = age(i); if (a < best) { best = a; out = [i]; } else if (a === best) out.push(i); }
    return out;
  }
  // pref(i): higher = better fit for the chosen theme / difficulty. Glue words rotate first, longer words fit first.
  function prefer(list, pref) {
    if (!pref || list.length < 2) return list;
    let top = -Infinity, out = [];
    for (const i of list) { const v = pref(i); if (v > top) { top = v; out = [i]; } else if (v === top) out.push(i); }
    return out;
  }
  const lc = (bank, i) => bank[i].lc || (bank[i].lc = bank[i].c.toLowerCase());
  // a clue made of a word piece ("_losze na deszcz", "k_o"): good now and then, tiring when every fourth clue is one,
  // so a general board takes only a few of them (a category may use as many as it needs)
  const PIECE = /_[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]|[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]_/;
  const isPiece = w => (w.pc == null ? (w.pc = PIECE.test(w.c)) : w.pc);
  // One- and two-letter words: the least recently seen clue. When some clues lead the board (clues for adults), one of
  // them goes first unless it was on a board in the last 12 games.
  function glueClues(list, age, pref) {
    if (pref && pref.lead) {
      const a = list.filter(i => pref.lead(i) && !(age && age(i) >= 0 && age(i) > age.now - 12));
      if (a.length) return freshest(a, age);
    }
    return prefer(freshest(list, age), pref);
  }
  // the player's own clues (generate: opts.own) always win over the bank's clues for the same answer
  const ownFirst = (bank, list) => { const o = list.filter(i => bank[i].own); return o.length ? o : list; };
  function pickClue(bank, list, rng, age, pref) {
    list = ownFirst(bank, list);
    list = list.length && bank[list[0]].s.length <= 2 ? glueClues(list, age, pref) : freshest(prefer(list, pref), age);
    if (list.length > 1) {
      const txt = list.filter(i => !bank[i].p);
      if (txt.length && txt.length < list.length && rng() < 0.75) return txt[Math.floor(rng() * txt.length)];
    }
    return list[Math.floor(rng() * list.length)];
  }
  // one long answer, across (from the frame on the left, in a random row) or down (from the top, in a random column);
  // the two-answer variant: one across and one down,
  // crossing on a shared letter; a clue cell is forced right after each unless it reaches the edge. null: none fits.
  function placeLong(bank, idx, R, C, rng) {
    const L = idx.long; if (!L || L.length < 2) return null;
    const two = false; // two crossing long answers made some fills take many times longer; one is enough
    for (let t = 0; t < 40; t++) {
      const a = bank[L[Math.floor(rng() * L.length)]].s, d = two ? bank[L[Math.floor(rng() * L.length)]].s : '';
      if (!two) {
        const f = Array.from({ length: R }, () => new Array(C).fill(null)), across = rng() < 0.5;
        if (across ? a.length > C - 1 : a.length > R - 1) continue;
        const k = 2 + Math.floor(rng() * ((across ? R : C) - 4));
        for (let i = 0; i < a.length; i++) if (across) f[k][1 + i] = a[i]; else f[1 + i][k] = a[i];
        if (a.length < (across ? C : R) - 1) { if (across) f[k][a.length + 1] = '#'; else f[a.length + 1][k] = '#'; }
        return f;
      }
      if (a === d || a.length > C - 1 || d.length > R - 1) continue;
      const r = 2 + Math.floor(rng() * (R - 4)), c = 2 + Math.floor(rng() * (C - 4));
      if (c > a.length || r > d.length || a[c - 1] !== d[r - 1]) continue;
      const f = Array.from({ length: R }, () => new Array(C).fill(null));
      for (let i = 0; i < a.length; i++) f[r][1 + i] = a[i];
      for (let i = 0; i < d.length; i++) f[1 + i][c] = d[i];
      if (a.length < C - 1) { if (f[r][a.length + 1]) continue; f[r][a.length + 1] = '#'; }
      if (d.length < R - 1) { if (f[d.length + 1][c]) continue; f[d.length + 1][c] = '#'; }
      return f;
    }
    return null;
  }
  // the player's own answers, set on the empty board before the filler starts: across or down, each with its clue cell (the
  // frame or a forced clue cell) and a forced clue cell after it; they may cross on a shared letter but never touch side by side.
  // Returns the template with up to `want` of them (f0: a template to start from), or f0 when none fits.
  function placeOwn(own, cfg, rng, want, f0) {
    const R = cfg.R, C = cfg.C, open = !!cfg.open;
    let f = f0 ? f0.map(r => r.slice()) : Array.from({ length: R }, () => new Array(C).fill(null)), n = 0;
    const isL = x => x != null && x !== '#';
    const at = (r, c) => (r < 1 || c < 1 || r >= R || c >= C ? undefined : f[r][c]);
    const canQ = (r, c) => (f[r][c] === '#') || (f[r][c] === null && (open ? r + c > 2 : r > 1 && c > 1) && !(r === R - 1 && c === C - 1)
      && at(r - 1, c) !== '#' && at(r + 1, c) !== '#' && at(r, c - 1) !== '#' && at(r, c + 1) !== '#');
    for (const w of own) {
      if (n >= want) break;
      const s = w.s, spots = [];
      for (const across of [true, false]) {
        const N = across ? C : R, M = across ? R : C;
        for (let line = 1; line < M; line++) for (let st = 1; st + s.length <= N; st++) {
          const rc = i => (across ? [line, st + i] : [st + i, line]);
          const pre = st > 1 ? rc(-1) : null, post = st + s.length < N ? rc(s.length) : null;
          if ((pre && !canQ(...pre)) || (post && !canQ(...post))) continue;
          let ok = true;
          for (let i = 0; i < s.length && ok; i++) {
            const [r, c] = rc(i), x = f[r][c];
            if (x === s[i]) continue;
            if (x !== null) { ok = false; break; }
            if (isL(across ? at(r - 1, c) : at(r, c - 1)) || isL(across ? at(r + 1, c) : at(r, c + 1))) ok = false;
          }
          if (ok) spots.push({ rc, pre, post, w: pre ? 1 : 2 });
        }
      }
      if (!spots.length) continue;
      const best = spots.filter(x => x.w === 2), from = best.length && rng() < 0.7 ? best : spots;
      const o = from[Math.floor(rng() * from.length)];
      for (let i = 0; i < s.length; i++) { const [r, c] = o.rc(i); f[r][c] = s[i]; }
      for (const q of [o.pre, o.post]) if (q) f[q[0]][q[1]] = '#';
      n++;
    }
    return n ? f : f0;
  }
  function fillGrid(bank, idx, cfg, rng, budget, age, pref, maxPc, own, ownWant) {
    const R = cfg.R, C = cfg.C, root = idx.root;
    const g = Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => (r === 0 || c === 0 ? '#' : null)));
    const sharp = pref && pref.sharp || 1; // above 1: letters that lead to the leading clues are tried first more often
    const usedNode = new Set(), usedSingle = new Set(), usedTxt = new Set();
    const hClued = Array.from({ length: R }, () => new Array(C).fill(false));
    const qRight = Array.from({ length: R }, () => new Array(C).fill(null));
    const words = [];
    // the giant board starts with one long answer (from the frame), then fills around it
    const fixed = ownWant > 0 ? placeOwn(shuffle(own.slice(0, Math.max(own[0].own ? 8 : 60, ownWant * 3)), rng), cfg, rng, ownWant, null) : cfg.long ? placeLong(bank, idx, R, C, rng) : null;
    if (ownWant > 0 && !fixed) return null;
    const vs = new Array(C).fill(1), vn = new Array(C).fill(null);
    let steps = 0, qCount = 0, ones = 0, twos = 0, pcs = 0;

    const open = !!cfg.open;
    const canCloseH = (r, pos) => (open || r !== 1) && (r === 1 || g[r - 1][pos] !== '#') && !(r === R - 1 && pos === C - 1);
    const canCloseV = (c, pos) => (open || (c !== 1 && pos !== 1)) && !(pos === R - 1 && c === C - 1);
    function feasible(node, s, L, N, canClose) {
      if (L === 1 && (s + 1 === N || canClose(s + 1))) return true;
      if (!node) return false;
      let m = node.mask;
      for (let k = 0; m; k++, m >>>= 1) {
        if (!(m & 1)) continue;
        const tot = L + k;
        if (tot < 2) continue;
        const pos = s + tot;
        if (pos > N) break;
        if (pos === N || canClose(pos)) return true;
      }
      return false;
    }
    function closeRun(dir, r0, c0, L, node) {
      if (L === 0) return open ? () => {} : null; // a clue cell right at the frame (open boards): no word to close
      if (L === 1) {
        if (ones >= cfg.max1) return null;
        const l = idx.single.get(g[r0][c0]);
        const free = glueClues(l ? l.filter(i => !usedSingle.has(i) && !usedTxt.has(lc(bank, i))) : [], age, pref);
        ones++;
        if (!free.length) return () => { ones--; };
        const si = free[Math.floor(rng() * free.length)], tk = lc(bank, si);
        usedSingle.add(si); usedTxt.add(tk); words.push({ r: r0, c: c0, dir, len: 1, bi: si });
        return () => { ones--; usedSingle.delete(si); usedTxt.delete(tk); words.pop(); };
      }
      if (L === 2 && twos >= cfg.max2) return null;
      if (!node || !node.end || usedNode.has(node)) return null;
      usedNode.add(node); if (L === 2) twos++;
      // one clue text appears at most once on a board (e.g. „żeby” for both ABY and BY)
      const ok = node.end.filter(i => !usedTxt.has(lc(bank, i)) && (pcs < maxPc || !isPiece(bank[i])));
      if (!ok.length) { usedNode.delete(node); if (L === 2) twos--; return null; }
      const bi = pickClue(bank, ok, rng, age, pref), tk = lc(bank, bi), pc = isPiece(bank[bi]) ? 1 : 0;
      usedTxt.add(tk); pcs += pc; words.push({ r: r0, c: c0, dir, len: L, bi });
      return () => { usedNode.delete(node); usedTxt.delete(tk); pcs -= pc; if (L === 2) twos--; words.pop(); };
    }
    function closeH(r, cEnd, hs, hn) {
      const before = words.length;
      const u = closeRun('a', r, hs, cEnd - hs, hn);
      if (!u) return null;
      const clued = words.length > before, qc = hs - 1;
      if (qc >= 1) { qRight[r][qc] = clued; if (r === R - 1 && !clued) { u(); return null; } }
      else if (!clued && cEnd > hs) { u(); return null; }
      if (clued) for (let c = hs; c < cEnd; c++) hClued[r][c] = true;
      return () => { if (clued) for (let c = hs; c < cEnd; c++) hClued[r][c] = false; if (qc >= 1) qRight[r][qc] = null; u(); };
    }
    function closeV(c, rEnd, vsv, vnv) {
      const before = words.length;
      const u = closeRun('d', vsv, c, rEnd - vsv, vnv);
      if (!u) return null;
      const clued = words.length > before, qr = vsv - 1;
      if (qr >= 1) { if (!clued && !(c === C - 1 ? false : qRight[qr][c])) { u(); return null; } }
      else if (!clued && rEnd > vsv) { u(); return null; }
      if (!clued) for (let r = vsv; r < rEnd; r++) if (!hClued[r][c]) { u(); return null; }
      return u;
    }
    function rec(r, c, hs, hn) {
      if (++steps > budget) throw new Error('budget');
      if (c === C) { r++; c = 1; hs = 1; hn = null; }
      if (r === R) return true;
      const fx = fixed ? fixed[r][c] : null;
      const qAllowed = fx !== null && fx !== '#' ? false : (open ? !(r === 1 && c === 1) : r !== 1 && c !== 1) && (r === 1 || g[r - 1][c] !== '#') && (c === 1 || g[r][c - 1] !== '#') && !(r === R - 1 && c === C - 1);
      const L = c - hs, vL = r - vs[c];
      const hRoot = L === 0, vRoot = vL === 0;
      const letters = [];
      if ((hRoot || hn) && (vRoot || vn[c])) {
        const cand = new Set();
        if (hRoot && vRoot) { for (const k of root.ch.keys()) cand.add(k); for (const k of idx.single.keys()) cand.add(k); }
        else if (hRoot) for (const k of vn[c].ch.keys()) cand.add(k);
        else for (const k of hn.ch.keys()) cand.add(k);
        for (const ch of cand) {
          const nh = hRoot ? (root.ch.get(ch) || null) : hn.ch.get(ch);
          const nv = vRoot ? (root.ch.get(ch) || null) : vn[c].ch.get(ch);
          if (!hRoot && !nh) continue;
          if (!vRoot && !nv) continue;
          if (!feasible(nh, hs, L + 1, C, p => canCloseH(r, p))) continue;
          if (!feasible(nv, vs[c], vL + 1, R, p => canCloseV(c, p))) continue;
          const w = Math.pow((nh ? Math.log2(2 + nh.n) : 1) * (nv ? Math.log2(2 + nv.n) : 1), sharp);
          letters.push({ ch, nh, nv, key: w * (0.35 + rng()) });
        }
        letters.sort((a, b) => b.key - a.key);
      }
      if (fx) { const k = letters.findIndex(o => o.ch === fx); letters.splice(0, letters.length, ...(k < 0 ? [] : [letters[k]])); }
      let qFirst = false;
      if (qAllowed && !fx) {
        const done = (r - 1) * (C - 1) + (c - 1);
        const dens = qCount / Math.max(1, done);
        let p = L >= 3 ? 0.18 + 0.12 * (L - 3) : L === 2 ? 0.06 : 0.02;
        if (vL >= 4) p += 0.08 * (vL - 3);
        // the giant board keeps a run open while it can still become a 10+ letter answer
        if (cfg.long) { const lg = (n, k) => n && (n.mask >>> Math.max(0, 10 - k)) !== 0; if (lg(hn, L) || lg(vn[c], vL)) p *= 0.1; }
        p *= dens < cfg.q ? 1.6 : 0.5;
        qFirst = rng() < Math.min(0.9, p);
      }
      const tryQ = () => {
        if (!qAllowed) return false;
        const uh = closeH(r, c, hs, hn); if (!uh) return false;
        const uv = closeV(c, r, vs[c], vn[c]); if (!uv) { uh(); return false; }
        g[r][c] = '#'; qCount++;
        const ovs = vs[c], ovn = vn[c];
        vs[c] = r + 1; vn[c] = null;
        if (rec(r, c + 1, c + 1, null)) return true;
        vs[c] = ovs; vn[c] = ovn; g[r][c] = null; qCount--;
        uv(); uh();
        return false;
      };
      if (fx === '#') return tryQ();
      if (qFirst && tryQ()) return true;
      for (const o of letters) {
        g[r][c] = o.ch;
        const ovn = vn[c];
        vn[c] = o.nv;
        let uh = null, uv = null, ok = true;
        if (c === C - 1) { uh = closeH(r, C, hs, o.nh); if (!uh) ok = false; }
        if (ok && r === R - 1) { uv = closeV(c, R, vs[c], o.nv); if (!uv) ok = false; }
        if (ok && rec(r, c + 1, hs, o.nh)) return true;
        if (uv) uv(); if (uh) uh();
        vn[c] = ovn; g[r][c] = null;
      }
      if (!qFirst && tryQ()) return true;
      return false;
    }
    try { if (!rec(1, 1, 1, null)) return null; } catch (e) { if (e.message === 'budget') return null; throw e; }
    return { g, words: words.slice() };
  }

  // Drops one-letter clues the solver does not need: the cell is crossed by a longer word and the clue cell keeps another
  // clue. (Dropping them also when the clue cell is left empty gave blank fields; players prefer a one-letter clue.)
  function pruneSingles(words, C) {
    const key = (r, c) => r * C + c;
    const clueOf = w => (w.dir === 'a' ? key(w.r, w.c - 1) : key(w.r - 1, w.c));
    const cellsOf = w => { const a = []; for (let i = 0; i < w.len; i++) a.push(w.dir === 'a' ? key(w.r, w.c + i) : key(w.r + i, w.c)); return a; };
    const out = words.slice();
    for (let changed = true; changed;) {
      changed = false;
      for (let i = 0; i < out.length; i++) {
        const w = out[i]; if (w.len !== 1) continue;
        const k = cellsOf(w)[0], q = clueOf(w);
        const crossed = out.some((v, j) => j !== i && v.dir !== w.dir && v.len >= 2 && cellsOf(v).includes(k));
        const shared = out.some((v, j) => j !== i && clueOf(v) === q);
        if (crossed && shared) { out.splice(i, 1); changed = true; break; }
      }
    }
    return out;
  }

  const ansCache = new WeakMap();
  function answersIndex(bank) {
    if (!ansCache.has(bank)) { const m = new Map(); for (const w of bank) { if (w.r) continue; if (!m.has(w.s)) m.set(w.s, []); m.get(w.s).push(w.i); } ansCache.set(bank, m); }
    return ansCache.get(bank);
  }
  const clueLen = c => [...c].length;
  // seen (optional): Map bank index -> number of the game in which this device last saw that clue.
  // One- and two-letter words are the glue every grid needs (there are too few to never repeat them),
  // so for them only the least recently seen clue is chosen. Longer words: first try words never seen
  // before; then 4+ letter words never seen and 3-letter ones only with a clue never seen (3-letter words
  // run out first); then clues never seen; then clues not seen in the last 30 / 10 games; then anything.
  // opts (optional): { level: 1-4 (0 = everything), levels: Uint8Array with each entry's level
  // (1 = a 12-year-old knows it ... 4 = for erudites; 0 = unrated, counts as 3), theme: Uint8Array, 1 = entry
  // belongs to the chosen theme, key: name for caching, adult: Uint8Array, 1 = clue for adults (never used unless
  // adultOn; with adultOn these clues lead a general board) }. Entries above the level are never used; the
  // filler leans towards themed entries and towards the chosen level, and of the grids found it keeps the
  // one with the most themed and on-level words.
  // words that belong to the clues for adults themselves: the general category has no ordinary clue for them
  const adWordCache = new WeakMap();
  function adultWords(bank, ad, lvs) {
    let m = adWordCache.get(ad);
    if (!m) {
      const plain = new Set();
      for (const w of bank) if (!w.r && ad[w.i] !== 1 && !(lvs && lvs[w.i] === 5)) plain.add(w.s);
      m = new Uint8Array(bank.length);
      for (const w of bank) if (ad[w.i] === 1 && !plain.has(w.s)) m[w.i] = 1;
      adWordCache.set(ad, m);
    }
    return m;
  }
  // opts.own: the player's own clues [{ s: answer, c: clue }], least recently used first (general category only). Some are set
  // on the board on purpose, others may come in while filling. They are not in the bank: in the layout they get the numbers
  // OWN, OWN + 1, ... and travel with it in lay.cw (and so in the game code), so the other phone needs nothing but the code.
  const OWN = 1000000;
  const LEAD_W = 5000, LEAD_N = 12; // a mixed category: how strongly its clues pull the filler, how many boards to choose from
  const entryOf = (bank, lay, bi) => (bi >= OWN ? (lay.cw || [])[bi - OWN] : bank[bi]);
  function cleanOwn(s, c) {
    s = String(s || '').toLocaleUpperCase('pl').replace(/[\s\-–—.,'’]/g, ''); c = String(c || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim();
    return ANS_RE.test(s) && s.length >= 2 && c && [...c].length <= 40 ? { s, c } : null;
  }
  function generate(bank, size, seed, seen, opts) {
    const own = opts && !opts.theme && Array.isArray(opts.own) ? opts.own.map(w => cleanOwn(w.s, w.c)).filter(Boolean) : [];
    if (!own.length) return generateIn(bank, size, seed, seen, opts);
    const n = bank.length, ext = bank.concat(own.map((w, j) => ({ s: w.s, c: w.c, h: '', i: n + j, w: 3, own: 1, pc: false })));
    const lay = generateIn(ext, size, seed, seen, Object.assign({}, opts, { ownList: ext.slice(n) }));
    if (!lay) return null;
    const cw = [];
    for (const e of lay.ents) if (e.bi >= n) { cw.push({ s: ext[e.bi].s, c: ext[e.bi].c }); e.bi = OWN + cw.length - 1; }
    if (cw.length) lay.cw = cw;
    return lay;
  }
  function generateIn(bank, size, seed, seen, opts) {
    const cfg = SIZES[size] || SIZES.M, o = opts || {};
    if (cfg.bands) return generateBands(bank, cfg, seed, seen, o);
    const L = Math.max(0, Math.min(4, o.level | 0)), lvs = L ? o.levels : null, th = o.theme || null;
    // the giant board on the easy level never filled in one piece (too few easy answers): two halves without the long answer
    // (and from 2026-12-27 any giant board of the general category that does not fill in one piece: on the medium level 3 of 4 did not)
    const halves = cfg.long && lvs && !th ? () => generateBands(bank, { R: cfg.R, C: cfg.C, bands: [cfg.R >> 1, cfg.R - (cfg.R >> 1)], plain: true }, seed, seen, o) : null;
    if (halves && L === 1) return halves();
    const lvOf = i => (lvs && lvs[i]) || 3;
    const ex = o.exclude || null; // answers already used elsewhere on the same board (bands)
    const exT = o.excludeTxt || null; // and their clue texts (no clue twice on one board, short answers included)
    // clues for adults: out of every general board unless asked for; when asked for, they may be one level harder
    const ad = !th && o.adult ? o.adult : null, adOn = !!(ad && o.adultOn);
    // opts.lead: a mixed category (slang and memes): too few clues of its own for a whole board, so they lead a general one
    const led = !th && o.lead ? o.lead : null;
    const adult = led ? i => led[i] === 1 : adOn ? i => ad[i] === 1 : null, adW = led ? adultWords(bank, led, lvs) : adOn ? adultWords(bank, ad, lvs) : null;
    const ow0 = o.ownList && o.ownList.length ? i => !!bank[i].own : null, ow = led ? i => led[i] === 1 || !!(ow0 && ow0(i)) : ow0;
    const lvOk0 = lvs || ad ? i => (ow && ow(i)) || (!ad || adOn || ad[i] !== 1) && (!lvs || lvOf(i) <= L || (adOn && ad[i] === 1 && lvOf(i) === L + 1 && lvOf(i) < 5)) : null;
    const exMin = o.exMin || 3; // answers from this length up never repeat (the offline booklet lets 3-letter ones repeat with another clue)
    const exOk = i => !(bank[i].s.length >= exMin && ex.has(bank[i].s)) && !(exT && exT.has(lc(bank, i)));
    const lvOk = ex ? (lvOk0 ? i => lvOk0(i) && exOk(i) : exOk) : lvOk0;
    const themed = th ? i => th[i] === 1 : null;
    const lean = lvs && L > 1, lead = themed || adult;
    const mult = lead || lean || ow ? i => (ow && !(led && led[i] === 1) && ow(i) ? 30 : 1) * (lead && lead(i) ? (led ? LEAD_W : adW && adW[i] ? 30 : 12) : 1) * (lean ? [3, 1.6][L - lvOf(i)] || 1 : 1) : null;
    const pref = lead || lvs ? i => (lead && lead(i) ? 10 : 0) - (lvs ? Math.abs(L - lvOf(i)) : 0) : null;
    if (adult) pref.lead = adult;
    if (led) pref.sharp = 2;
    const scorer = lead || lean ? ents => {
      let v = 0;
      for (const e of ents) {
        const n = bank[e.bi].s.length; if (n < 3) continue;
        let k = lead && lead(e.bi) ? (led ? 8 : adW && adW[e.bi] ? 3 : 2) : 0;
        if (lean) { const l = lvOf(e.bi); k += l === L ? 1 : l === L - 1 ? 0.4 : 0; }
        v += k * n;
      }
      return v;
    } : null;
    const key = L + '|' + (o.key || '') + (ad ? (adOn ? '|18' : '|0') : '') + (ex ? '|x' + seed : '');
    const pool = led ? [...(o.ownList || []), ...shuffle(bank.filter(w => led[w.i] === 1 && !w.r && w.s.length >= 3), mulberry32((seed ^ 0x5bd1e995) >>> 0))] : o.ownList;
    const ownList = ow ? (ex ? pool.filter(w => exOk(w.i)) : pool) : null;
    // a category (theme) board uses only the category's own clues, every word of it; nothing from outside
    const both = (a, b) => (a && b ? i => a(i) && b(i) : a || b);
    const base = themed ? both(themed, lvOk) : lvOk;
    // word pieces: up to 3 on a medium board, 4 on the easy level (it has fewer other short answers)
    const maxPc = themed ? Infinity : Math.max(1, Math.round((cfg.R - 1) * (cfg.C - 1) / (L === 1 ? 15 : 20)));
    // own clues: first look for a board with several of their answers set on it, then with fewer, in many quick tries
    const withOwn = (idx, allow, age) => {
      for (let k = Math.max(1, Math.min(4, Math.round((cfg.R - 1) * (cfg.C - 1) / 22))); k > 0; k--) {
        const lay = generateWith(bank, cfg, (seed + k * 104729) >>> 0, idx, allow, age, k === 1 ? 500 : 220, pref, scorer, 0, maxPc, led && allow ? ownList.filter(w => allow(w.i)) : ownList, k);
        if (lay) return lay;
      }
      return null;
    };
    const hasOwn = ownList && ownList.length;
    if (!seen || !seen.size) {
      const mine = hasOwn && withOwn(bankIndex(bank, base, mult, null), base, null);
      if (mine) return mine;
      const lay = generateWith(bank, cfg, seed, bankIndex(bank, base, mult, key + (themed ? 'T' : '')), base, null, halves ? 120 : 240, pref, scorer, 0, maxPc) || (halves ? halves() : null);
      if (lay && themed) Object.defineProperty(lay, 'strict', { value: 'all' });
      return lay;
    }
    let now = 0;
    const ansSeen = new Set();
    for (const [i, g] of seen) { if (g > now) now = g; if (bank[i]) ansSeen.add(bank[i].s); }
    const age = i => (seen.has(i) ? seen.get(i) : -1);
    age.now = now;
    const glue = i => bank[i].s.length <= 2 || !!bank[i].own; // own clues are rotated by the page, not by this memory
    const fresh = i => !ansSeen.has(bank[i].s), unseen = i => !seen.has(i);
    const tiers = [
      [i => glue(i) || fresh(i), 0, 60],
      [i => glue(i) || (bank[i].s.length === 3 ? unseen(i) : fresh(i)), 1, 50],
      [i => glue(i) || unseen(i), 2, 50],
      [i => glue(i) || !(seen.get(i) > now - 30), 3, 40],
      [i => glue(i) || !(seen.get(i) > now - 10), 4, 40],
      [i => bank[i].s.length <= 3 || unseen(i), 6, themed ? 200 : 40],
      [i => bank[i].s.length <= 3 || !(seen.get(i) > now - 5), 7, themed ? 200 : 40],
      [null, 5, 240]
    ];
    // last resort: among the boards found, prefer the one with the fewest recently seen clues and answers
    const repeats = ents => {
      let v = 0;
      for (const e of ents) {
        const g = seen.get(e.bi), k = bank[e.bi].s.length >= 3 ? 1 : 0.5;
        if (g != null) v += k * (g > now - 1 ? 10 : g > now - 3 ? 6 : g > now - 10 ? 3 : 1);
        else if (ansSeen.has(bank[e.bi].s) && bank[e.bi].s.length >= 3) v += 1;
      }
      return v;
    };
    const lastScorer = ents => (scorer ? scorer(ents) : 0) - repeats(ents);
    if (hasOwn) for (const [tierOk] of [tiers[0], tiers[2], tiers[4]]) {
      const allow = both(tierOk, base), lay = withOwn(bankIndex(bank, allow, mult, null), allow, age);
      if (lay) return lay;
    }
    for (const [tierOk, tier, tries] of tiers) {
      const allow = both(tierOk, base);
      const idx = tierOk ? bankIndex(bank, allow, mult) : bankIndex(bank, base, mult, key + (themed ? 'T' : ''));
      const lay = generateWith(bank, cfg, seed, idx, allow, age, tries, pref, tierOk ? scorer : lastScorer, tierOk ? 0 : 16, maxPc);
      if (!lay && halves && tier === 2) return halves();
      if (lay) { Object.defineProperty(lay, 'tier', { value: tier }); if (themed) Object.defineProperty(lay, 'strict', { value: 'all' }); return lay; }
    }
    return null;
  }
  // tall boards: bands of rows filled one after another (no answer of 3+ letters twice), stacked into one board
  function generateBands(bank, cfg, seed, seen, o) {
    for (let att = 0; att < 3; att++) {
      const ents = [], used = new Set(o.exclude || []), usedTxt = new Set(o.excludeTxt || []);
      let top = 0, ok = true;
      for (let b = 0; b < cfg.bands.length && ok; b++) {
        const R = cfg.bands[b], key = 'band' + R + 'x' + cfg.C + (cfg.plain ? 'p' : '');
        SIZES[key] = SIZES[key] || (cfg.C > 9 ? Object.assign({}, SIZES.G, { R, C: cfg.C, want: 1, long: !cfg.plain }) : { R, C: cfg.C, max1: Math.round(R * cfg.C / 9), max2: Math.round(R * cfg.C / 7.5), q: 0.15, open: R > 10 });
        const lay = generateIn(bank, key, (seed + Math.imul(b + 1, 0x85EBCA6B) + att * 7919) >>> 0, seen, Object.assign({}, o, { exclude: used, excludeTxt: usedTxt }));
        if (!lay) { ok = false; break; }
        for (const e of lay.ents) { ents.push({ bi: e.bi, r: e.r + top, c: e.c, dir: e.dir }); used.add(bank[e.bi].s); usedTxt.add(lc(bank, e.bi)); }
        top += R;
      }
      if (ok) {
        const lay = { rows: cfg.R, cols: cfg.C, ents };
        if (buildPuzzle(bank, lay)) return lay;
      }
    }
    return null;
  }
  function generateWith(bank, cfg, seed, idx, allow, age, tries, pref, scorer, want0, maxPc, own, ownWant) {
    let best = null, found = 0;
    const own0 = ownWant > 0 ? 1 : 0;
    const want = own0 ? (own[0].own ? 3 : LEAD_N) : cfg.want || (cfg.long ? 2 : want0 || (scorer ? 8 : 5)); // giant boards are slow to fill: the better of two (bands: first)
    for (let att = 0; att < tries && found < want; att++) {
      const rng = mulberry32((seed + Math.imul(att, 0x9E3779B1)) >>> 0);
      // giant boards: a short step budget; a fill that gets stuck is dropped and the next one starts (5x faster overall)
      const res = fillGrid(bank, idx, cfg, rng, Math.round(6000 * Math.max(1, cfg.R * cfg.C / 80) * (own0 ? (ownWant === 1 ? 0.2 : 0.08) : cfg.long ? 0.2 : 1)), age, pref, maxPc, own, ownWant);
      if (!res) continue;
      const words = pruneSingles(res.words, cfg.C);
      // a clue cell holding two clues has half the room: use the shortest clue the bank has for those answers
      const qOf = w => (w.dir === 'a' ? w.r * cfg.C + w.c - 1 : (w.r - 1) * cfg.C + w.c);
      const perQ = new Map();
      for (const w of words) perQ.set(qOf(w), (perQ.get(qOf(w)) || 0) + 1);
      const byAns = answersIndex(bank);
      // swapping in a shorter clue must not repeat a clue text already on the board
      const onBoard = new Set(words.map(w => lc(bank, w.bi)));
      const ents = words.map(w => {
        let bi = w.bi;
        if (perQ.get(qOf(w)) > 1 && !bank[bi].own) {
          let alts = byAns.get(bank[bi].s) || [bi];
          if (allow) { const ok = alts.filter(allow); if (ok.length) alts = ok; }
          if (pref) { const p0 = pref(bi); const ok = alts.filter(i => pref(i) >= p0); if (ok.length) alts = ok; }
          if (age) alts = freshest(alts, age);
          alts = alts.filter(i => i === bi || !onBoard.has(lc(bank, i)) && (maxPc === Infinity || !isPiece(bank[i])));
          const short = Math.min(...alts.map(i => clueLen(bank[i].c)));
          if (clueLen(bank[bi].c) > short) {
            const sh = alts.filter(i => clueLen(bank[i].c) === short), nb = sh[Math.floor(rng() * sh.length)];
            onBoard.delete(lc(bank, bi)); onBoard.add(lc(bank, nb)); bi = nb;
          }
        }
        return { bi, r: w.r, c: w.c, dir: w.dir };
      });
      const lay = { rows: cfg.R, cols: cfg.C, ents };
      const puz = buildPuzzle(bank, lay);
      if (!puz) continue;
      found++;
      // prefer grids whose shared clue cells hold short clues and with few one-letter answers
      let pen = 0;
      for (const q of puz.clues.values()) if (q.a && q.d) for (const id of [q.a, q.d]) { const n = clueLen(puz.byId.get(id).clue); if (n > 12) pen += n - 12; }
      pen += 8 * puz.entries.filter(e => e.ans.length === 1).length + Math.max(0, puz.entries.filter(e => e.ans.length === 2).length - 6);
      const val = (scorer ? scorer(ents) : 0) + (own0 ? 25 * ents.filter(e => bank[e.bi].own).length : 0) - pen + (cfg.long ? 6 * puz.entries.filter(e => e.ans.length >= 10).length : 0);
      if (!best || val > best.val) best = { val, lay };
      if (!scorer && !own0 && pen <= 3) break;
    }
    return best ? best.lay : null;
  }

  // Turns a layout into a playable puzzle. Cell index k = r * cols + c.
  function buildPuzzle(bank, lay) {
    const { rows, cols } = lay;
    if (!(rows >= 3 && cols >= 3 && rows <= 48 && cols <= 24)) return null;
    const letters = new Map(), clues = new Map(), entries = [], byId = new Map();
    for (const en of lay.ents) {
      const w = entryOf(bank, lay, en.bi);
      if (!w) return null;
      const dr = en.dir === 'd' ? 1 : 0, dc = en.dir === 'a' ? 1 : 0;
      const qr = en.r - dr, qc = en.c - dc;
      if (qr < 0 || qc < 0 || en.r + dr * (w.s.length - 1) >= rows || en.c + dc * (w.s.length - 1) >= cols) return null;
      const cells = [];
      for (let i = 0; i < w.s.length; i++) cells.push((en.r + dr * i) * cols + en.c + dc * i);
      const id = en.dir + cells[0];
      if (byId.has(id)) return null;
      const q = qr * cols + qc;
      const e = { id, dir: en.dir, r: en.r, c: en.c, ans: w.s, clue: w.c, cells, bi: en.bi, q };
      if (en.bi >= OWN || w.own) e.own = 1;
      for (let i = 0; i < cells.length; i++) {
        const k = cells[i], x = letters.get(k) || { ch: w.s[i], a: null, d: null };
        if (x.ch !== w.s[i] || x[en.dir]) return null;
        x[en.dir] = id; letters.set(k, x);
      }
      if (!clues.has(q)) clues.set(q, { a: null, d: null });
      const cq = clues.get(q);
      if (cq[en.dir]) return null;
      cq[en.dir] = id;
      entries.push(e); byId.set(id, e);
    }
    for (const q of clues.keys()) if (letters.has(q)) return null;
    // every letter cell must be reachable from a clue
    entries.sort((x, y) => (x.dir === y.dir ? x.cells[0] - y.cells[0] : x.dir === 'a' ? -1 : 1));
    return { rows, cols, entries, byId, letters, clues, keys: [...letters.keys()].sort((a, b) => a - b) };
  }

  /* ---------- tile game ---------- */
  const RACK = 5, ALL_BONUS = 10, HINT_COST = 2, WRONG_COST = 1, REVEAL = 0.2;

  // the letters shown at the start (owner -1) and the shuffled bag of the missing letters; same for both game modes
  function dealBase(puz, def) {
    const rng = mulberry32((def.seed ^ 0x9e3779b9) >>> 0);
    const cells = shuffle(puz.keys.slice(), rng);
    const left = new Map(puz.entries.map(e => [e.id, e.cells.length]));
    const want = Math.round(cells.length * REVEAL), owner = new Map();
    for (const k of cells) {
      if (owner.size >= want) break;
      const x = puz.letters.get(k), ids = [x.a, x.d].filter(Boolean);
      if (!ids.length || ids.some(id => left.get(id) <= 2)) continue;
      owner.set(k, -1); ids.forEach(id => left.set(id, left.get(id) - 1));
    }
    const deck = shuffle(cells.filter(k => !owner.has(k)).map(k => puz.letters.get(k).ch), rng);
    return { owner, deck };
  }
  // motto: the letters of a saying, each in its own letter cell (numbered 1, 2, ... in reading order of the saying);
  // the cells are picked from the seed, so every phone numbers the same cells. null when the board lacks a letter.
  const mottoLetters = text => String(text).toLocaleUpperCase('pl').replace(/[^A-ZĄĆĘŁŃÓŚŹŻ]/g, '');
  function mottoCells(puz, text, seed) {
    const rng = mulberry32((seed ^ 0x6d6f7474) >>> 0), used = new Set(), out = [];
    for (const ch of mottoLetters(text)) {
      const cand = puz.keys.filter(k => !used.has(k) && puz.letters.get(k).ch === ch);
      if (!cand.length) return null;
      const k = cand[Math.floor(rng() * cand.length)]; used.add(k); out.push(k);
    }
    return out.length ? out : null;
  }
  // a guessed motto (games with the fill rule, def.mf) puts its missing letters on the board at once, as revealed
  // letters (owner -1); for each, one tile with that letter leaves the game: from the bag if it is there, else from a rack
  function fillMotto(puz, st, take) {
    const out = [];
    for (const k of st.mo.cells) if (!st.owner.has(k)) { st.owner.set(k, -1); out.push(k); take(puz.letters.get(k).ch); }
    return out;
  }
  function takeTile(st, ch, p) {
    const i = st.deck.indexOf(ch); if (i >= 0) { st.deck.splice(i, 1); return; }
    for (const q of [p, ...st.racks.map((_, j) => j).filter(j => j !== p)]) {
      const j = st.racks[q].indexOf(ch);
      if (j >= 0) { st.racks[q].splice(j, 1); if (q !== p && st.deck.length) st.racks[q].push(st.deck.shift()); return; }
    }
  }
  function takeCoopTile(st, ch, p) {
    const i = st.deck.findIndex(id => st.tiles[id] === ch); if (i >= 0) { st.deck.splice(i, 1); return; }
    for (const rack of st.vs ? [st.prack[p], ...st.prack.filter((_, q) => q !== p)] : [st.rack]) {
      const j = rack.findIndex(id => st.tiles[id] === ch);
      if (j >= 0) { if (st.deck.length) rack[j] = st.deck.shift(); else rack.splice(j, 1); return; }
    }
  }
  // games for 3 to 6 players (def.np): the same rules for everybody. A player can leave (move t: 5, q = who) or, in turns
  // with a clock, run out of time: st.out holds them, their tiles go back to the bag and the others play on.
  const NP_MAX = 6;
  const npOf = def => (def.np === 1 ? 1 : def.np > 2 ? Math.min(NP_MAX, def.np | 0) : 2);
  const active = st => [...Array(st.np).keys()].filter(p => !st.out.has(p));
  // of a leaving player's tiles only the letters the board still needs go back (the others are decoys)
  function realTiles(puz, st, rack, others) {
    const need = new Map(), add = (ch, d) => need.set(ch, (need.get(ch) || 0) + d);
    for (const k of puz.keys) if (!st.owner.has(k)) add(puz.letters.get(k).ch, 1);
    for (const ch of st.deck) add(ch, -1);
    for (const r of others) for (const ch of r) if ((need.get(ch) || 0) > 0) add(ch, -1);
    return rack.filter(ch => { if ((need.get(ch) || 0) <= 0) return false; add(ch, -1); return true; });
  }
  function dropPlayer(puz, st, q, why) {
    st.out.set(q, why);
    const rack = st.racks[q], rest = active(st);
    st.deck.push(...realTiles(puz, st, rack, rest.map(p => st.racks[p]))); st.racks[q] = [];
    for (const p of rest) while (st.racks[p].length < RACK && st.deck.length) st.racks[p].push(st.deck.shift());
  }
  // the turn passes over players who left or have no tiles
  function skipTurns(st) { let k = 0; while (k++ < st.np && (st.out.has(toMove(st)) || !st.racks[toMove(st)].length)) st.turn++; return k > 1; }
  const tooFew = (st, team) => active(st).length < (team ? 1 : 2);
  function newState(puz, def) {
    if (def.sim) return newCoopState(puz, def);
    const { owner, deck } = dealBase(puz, def);
    const np = npOf(def);
    const st = { np, out: new Map(), team: def.co === 1 ? 1 : 0, first: np >= 2 && def.first > 0 && def.first < np ? def.first : 0, turn: 0, owner, racks: [], deck, scores: new Array(np).fill(0), dry: 0, over: false, end: '', last: null, history: [],
      sw2: def.sw2 ? 1 : 0, zm: def.zm ? 1 : 0, zon: 0, zbonus: null, seed: def.seed >>> 0, mo: null };
    if (def.mt) { const cells = mottoCells(puz, def.mt, def.seed); if (cells) st.mo = { text: def.mt, cells, set: new Set(cells), solved: -1, fill: !!def.mf }; }
    for (let p = 0; p < np; p++) st.racks.push(st.deck.splice(0, RACK));
    return st;
  }

  /* ---------- together at the same time (co-op): one shared rack, no turns ---------- */
  // A move: { p, ts, t, ... }; ts = milliseconds since def.t0, always above every ts the phone has already seen, so a
  // move comes after everything its player could see. Every phone sorts the moves by (ts, p) and replays them; a move
  // that no longer fits (the other player took that tile or filled that cell a moment earlier) is skipped everywhere.
  // t: 0 place { id: tile, k: cell } (checked at once: good stays, wrong costs a point), 1 swap { ids }, 2 hint, 3 end,
  // 4 motto guess { ok } (head byte bit 3 set, bit 0 = right; only in games with a motto, formats 12 and 13).
  const RACK_CO = 6;
  const coRack = np => (np > 4 ? 10 : np > 2 ? 8 : RACK_CO); // more hands, more shared tiles
  const coopKey = m => m.p + ':' + m.ts;
  const coopSort = moves => moves.slice().sort((a, b) => a.ts - b.ts || a.p - b.p);
  function newCoopState(puz, def) {
    const { owner, deck } = dealBase(puz, def);
    const ids = deck.map((_, i) => i);
    const np = npOf(def), rk = coRack(np);
    const st = { np, out: new Map(), sim: 1, owner, tiles: deck, rack: ids.slice(0, rk), deck: ids.slice(rk), scores: new Array(np).fill(0), over: false, end: '',
      last: null, history: [], dropped: [], start: null, limit: Infinity, mo: null, vs: 0 };
    // live and against each other (def.vs): each player has an own rack of RACK tiles, the bag and the board are shared
    if (def.vs) { st.vs = 1; st.rack = null; st.prack = [...Array(np).keys()].map(p => ids.slice(p * RACK, (p + 1) * RACK)); st.deck = ids.slice(np * RACK); }
    if (def.mt) { const cells = mottoCells(puz, def.mt, def.seed); if (cells) st.mo = { text: def.mt, cells, set: new Set(cells), solved: -1, fill: !!def.mf }; }
    return st;
  }
  function applyCoop(puz, st, mv) {
    if (st.over) return null;
    const p = mv.p | 0;
    if (p < 0 || p >= st.np || st.out.has(p)) return null;
    const res = { p, t: mv.t, ts: mv.ts, tiles: 0, miss: 0, words: [], pts: 0, cells: [], missCells: [], swapped: 0, h: 0, id: mv.id };
    const rack = st.vs ? st.prack[p] : st.rack;
    if (mv.t === 0) {
      const at = rack.indexOf(mv.id), k = mv.k;
      if (at < 0 || !puz.letters.has(k) || st.owner.has(k)) return null;
      res.slot = at;
      if (st.tiles[mv.id] === puz.letters.get(k).ch) {
        st.owner.set(k, p); res.cells.push(k); res.tiles = 1; res.pts = 1;
        if (st.mo && st.mo.set.has(k)) { res.mo = 1; res.pts += 1; } // a numbered (motto) cell counts twice
        if (st.deck.length) rack[at] = st.deck.shift(); else rack.splice(at, 1);
        const x = puz.letters.get(k);
        for (const id of [x.a, x.d]) { if (!id) continue; const e = puz.byId.get(id); if (e.cells.every(c => st.owner.has(c))) { res.words.push(id); res.pts += e.ans.length; } }
      } else { res.miss = 1; res.missCells.push(k); res.pts = -WRONG_COST; }
    } else if (mv.t === 1) {
      const ids = Array.isArray(mv.ids) ? mv.ids : [];
      if (!ids.length || new Set(ids).size !== ids.length || ids.some(i => rack.indexOf(i) < 0) || ids.length > st.deck.length) return null;
      const avoid = new Set(ids.map(i => st.tiles[i]));
      const drawn = pickFromBag(st.deck, ids.length, i => !avoid.has(st.tiles[i]));
      if (!drawn) return null;
      ids.forEach((i, j) => { rack[rack.indexOf(i)] = drawn[j]; });
      st.deck.push(...ids);
      res.swapped = ids.length;
    } else if (mv.t === 2) { res.h = 1; res.pts = -HINT_COST; }
    else if (mv.t === 3) { st.over = true; st.end = 'quit'; }
    else if (mv.t === 4) {
      // motto guess (anyone, any time): right = +2 for each of its letters still missing, wrong = -2; once guessed, later guesses drop
      if (!st.mo || st.mo.solved >= 0) return null;
      if (mv.ok) {
        st.mo.solved = p; res.motto = 2 * st.mo.cells.filter(k => !st.owner.has(k)).length; res.pts = res.motto;
        if (st.mo.fill) res.filled = fillMotto(puz, st, ch => takeCoopTile(st, ch, p));
      } else { res.mottoMiss = true; res.pts = -2; }
    }
    else if (mv.t === 5) {
      // a player leaves (by themselves or taken out by another); their own tiles go back to the bag, short racks fill up
      const q = mv.q | 0;
      if (st.np < 3 || q < 0 || q >= st.np || st.out.has(q)) return null;
      st.out.set(q, 'left'); res.q = q;
      if (st.vs) { st.deck.push(...st.prack[q]); st.prack[q] = []; for (const o of active(st)) while (st.prack[o].length < RACK && st.deck.length) st.prack[o].push(st.deck.shift()); }
      if (tooFew(st, !st.vs)) { st.over = true; st.end = 'left'; }
    }
    else return null;
    st.scores[p] += res.pts;
    if (st.owner.size === puz.letters.size) { st.over = true; st.end = 'full'; }
    st.last = res; st.history.push(res);
    return res;
  }
  // now (optional): ms since def.t0; a team clock (def.tc seconds) starts with the first move
  function replayCoop(puz, def, moves, now) {
    const st = newCoopState(puz, def);
    const list = coopSort(moves);
    if (list.length) { st.start = list[0].ts; if (def.tc > 0) st.limit = st.start + def.tc * 1000; }
    for (const m of list) {
      if (m.ts >= st.limit) { if (!st.over) { st.over = true; st.end = 'time'; } continue; }
      if (!applyCoop(puz, st, m)) st.dropped.push(m);
    }
    if (!st.over && now != null && now >= st.limit) { st.over = true; st.end = 'time'; }
    return st;
  }
  // which shared tile fits where: the selected word first, then words that are nearly done
  function findCoopHint(puz, st, focusId, p) {
    const rack = st.vs ? st.prack[p > 0 ? p : 0] : st.rack;
    let best = null;
    const fill = id => { const e = puz.byId.get(id); return e.cells.filter(k => st.owner.has(k)).length / e.cells.length; };
    for (const k of puz.keys) {
      if (st.owner.has(k)) continue;
      const x = puz.letters.get(k), id = rack.find(i => st.tiles[i] === x.ch);
      if (id == null) continue;
      const ids = [x.a, x.d].filter(Boolean);
      const score = (focusId && ids.includes(focusId) ? 100 : 0) + Math.max(...ids.map(fill)) * 10 + ids.length;
      if (!best || score > best.score) best = { id, k, score };
    }
    return best;
  }

  // Decoys ("zmyłki", an option at the start): once the bag is empty, racks are topped up to 5 with letters that fit no
  // empty cell. Placing one is a miss (-1); each one still on the rack when the game ends is +1 and then crumbles.
  // While they are in play, a komplet is every real tile of the rack placed right in one move (at least two).
  const DECOY_POOL = 'AAEEIIOOYZZRRNNWWSSCCTTKKLLMMPPDDUJBGHŁĄĘÓŚŻ';
  function neededLetters(puz, st) { const need = new Set(); for (const k of puz.keys) if (!st.owner.has(k)) need.add(puz.letters.get(k).ch); return need; }
  function topUpDecoys(puz, st, p) {
    const rack = st.racks[p]; if (rack.length >= RACK) return;
    const need = neededLetters(puz, st), pool = [...DECOY_POOL].filter(ch => !need.has(ch));
    if (!pool.length) return;
    const rng = mulberry32((st.seed ^ Math.imul(st.turn + 1, 0x9E3779B1) ^ Math.imul(p + 1, 0x85EBCA6B)) >>> 0);
    while (rack.length < RACK) rack.push(pool[Math.floor(rng() * pool.length)]);
    st.zon = 1;
  }
  function decoyBonus(puz, st) {
    if (!st.zm || st.zbonus) return;
    const need = neededLetters(puz, st);
    st.zbonus = st.racks.map(r => r.filter(ch => !need.has(ch)).length);
    st.zbonus.forEach((b, p) => { st.scores[p] += b; });
  }
  // takes n tiles from the bag, the first ones that pass ok() (a swap must bring letters other than the ones given back)
  function pickFromBag(deck, n, ok) {
    const pos = [];
    for (let i = 0; i < deck.length && pos.length < n; i++) if (ok(deck[i])) pos.push(i);
    if (pos.length < n) return null;
    const out = pos.map(i => deck[i]);
    for (let j = pos.length - 1; j >= 0; j--) deck.splice(pos[j], 1);
    return out;
  }
  const toMove = st => (st.turn + (st.first || 0)) % st.np;
  function bad(msg) { const e = new Error(msg); e.badMove = true; return e; }

  // move: {t:0, h, pl:[[rackIndex, cell], ...]} place | {t:1, h, mask} swap | {t:2, h} pass | {t:3} out of time (timed games)
  // timed games also carry dt on every move: seconds since the previous move (or since the game was made)
  function applyMove(puz, st, mv) {
    if (st.over) throw bad('game over');
    const p = toMove(st), rack = st.racks[p];
    const h = Math.max(0, Math.min(31, mv.h | 0));
    const res = { p, t: mv.t, h, tiles: 0, miss: 0, words: [], all: false, pts: 0, cells: [], missCells: [], swapped: 0 };
    if (mv.t === 0) {
      const pl = Array.isArray(mv.pl) ? mv.pl : [];
      if (!pl.length || pl.length > rack.length) throw bad('placement size');
      const ri = new Set(), ks = new Set();
      for (const [i, k] of pl) {
        if (!(i >= 0 && i < rack.length) || ri.has(i) || ks.has(k) || !puz.letters.has(k) || st.owner.has(k)) throw bad('placement');
        ri.add(i); ks.add(k);
      }
      const good = [];
      const real = st.zon ? (need => rack.filter(ch => need.has(ch)).length)(neededLetters(puz, st)) : RACK;
      for (const [i, k] of pl) {
        if (rack[i] === puz.letters.get(k).ch) { good.push(i); st.owner.set(k, p); res.cells.push(k); res.tiles++; }
        else { res.miss++; res.missCells.push(k); }
      }
      const touched = new Set();
      for (const k of res.cells) { const x = puz.letters.get(k); if (x.a) touched.add(x.a); if (x.d) touched.add(x.d); }
      for (const e of puz.entries) {
        if (!touched.has(e.id)) continue;
        if (e.cells.every(k => st.owner.has(k))) { res.words.push(e.id); res.pts += e.ans.length; }
      }
      res.pts += res.tiles - res.miss * WRONG_COST;
      // a letter in a numbered (motto) cell counts twice
      if (st.mo) { res.mo = res.cells.filter(k => st.mo.set.has(k)).length; res.pts += res.mo; }
      if (res.miss === 0 && (st.zon ? pl.length === real && real >= 2 : pl.length === RACK)) { res.all = true; res.pts += ALL_BONUS; }
      good.sort((a, b) => b - a).forEach(i => rack.splice(i, 1));
    } else if (mv.t === 1) {
      const idx = [];
      for (let i = 0; i < RACK; i++) if ((mv.mask | 0) & (1 << i)) idx.push(i);
      if (!idx.length || idx.some(i => i >= rack.length) || idx.length > st.deck.length) throw bad('swap');
      // games from the swap-rule update on: the new tiles never repeat a letter that was given back
      const avoid = new Set(idx.map(i => rack[i]));
      const drawn = st.sw2 ? pickFromBag(st.deck, idx.length, ch => !avoid.has(ch)) : st.deck.splice(0, idx.length);
      if (!drawn) throw bad('swap letters');
      const back = idx.sort((a, b) => b - a).map(i => rack.splice(i, 1)[0]).reverse();
      rack.push(...drawn); st.deck.push(...back);
      res.swapped = idx.length;
    } else if (mv.t === 3) {
      if (st.np < 2) throw bad('flag');
      if (st.np > 2) {
        res.flag = true; dropPlayer(puz, st, p, 'time');
        if (tooFew(st, st.team)) { st.over = true; st.end = 'time'; st.flag = p; decoyBonus(puz, st); } else skipTurns(st);
        st.last = res; st.history.push(res);
        return res;
      }
      st.over = true; st.end = 'time'; st.flag = p; res.flag = true;
      decoyBonus(puz, st);
      st.last = res; st.history.push(res);
      return res;
    } else if (mv.t === 4) {
      // guessing the motto: right = +2 for each of its letters still missing on the board; wrong = -2. Ends the turn.
      if (!st.mo || st.mo.solved >= 0) throw bad('motto');
      if (mv.ok) {
        st.mo.solved = p; res.motto = 2 * st.mo.cells.filter(k => !st.owner.has(k)).length; res.pts += res.motto;
        if (st.mo.fill) res.filled = fillMotto(puz, st, ch => takeTile(st, ch, p));
      } else { res.mottoMiss = true; res.pts -= 2; }
    } else if (mv.t === 5) {
      // a player leaves; the turn only moves on when it was theirs
      const q = mv.q | 0;
      if (st.np < 3 || q < 0 || q >= st.np || st.out.has(q)) throw bad('out');
      res.q = q; res.h = 0; dropPlayer(puz, st, q, 'left');
      if (tooFew(st, st.team)) { st.over = true; st.end = 'left'; decoyBonus(puz, st); } else skipTurns(st);
      st.last = res; st.history.push(res);
      return res;
    } else if (mv.t !== 2) throw bad('type');
    res.pts -= h * HINT_COST;
    st.scores[p] += res.pts;
    while (rack.length < RACK && st.deck.length) rack.push(st.deck.shift());
    st.dry = res.tiles > 0 ? 0 : mv.t === 4 ? st.dry : st.dry + 1;
    if (st.zm && !st.deck.length && st.owner.size < puz.letters.size) { const was = st.zon; topUpDecoys(puz, st, p); if (!was && st.zon) res.zon = true; }
    st.turn++;
    if (st.owner.size === puz.letters.size) { st.over = true; st.end = 'full'; }
    else if (st.dry >= (st.np > 1 ? 3 * active(st).length : 3)) { st.over = true; st.end = 'stuck'; }
    else if (st.np > 1 && skipTurns(st)) res.skip = true;
    if (st.over) decoyBonus(puz, st);
    st.last = res; st.history.push(res);
    return res;
  }

  function replay(bank, def, moves) {
    const puz = buildPuzzle(bank, def.lay);
    if (!puz) throw bad('layout');
    if (def.sim) return { puz, st: replayCoop(puz, def, moves) };
    const st = newState(puz, def);
    for (const m of moves) applyMove(puz, st, m);
    return { puz, st };
  }

  // Chess clock for timed games (def.tc seconds per player for the whole game). A player's first move is free,
  // after that the time between the previous move and theirs is theirs. Returns what has been used so far.
  function clocks(def, moves, history) {
    if (!def || !(def.tc > 0)) return null;
    const np = npOf(def), used = new Array(np).fill(0), made = new Array(np).fill(false);
    let last = def.t0 || 0;
    moves.forEach((m, k) => {
      const p = history[k] ? history[k].p : 0, dt = Math.max(0, m.dt | 0);
      if (made[p]) used[p] += dt;
      if (m.t !== 5) made[p] = true;
      last += dt;
    });
    return { tc: def.tc, used, made, last };
  }

  function findHint(puz, st, p, tentCells, tentTiles, focusId) {
    const rack = st.racks[p];
    let best = null;
    const fill = id => { const e = puz.byId.get(id); return e.cells.filter(k => st.owner.has(k) || tentCells.has(k)).length / e.cells.length; };
    for (const k of puz.keys) {
      if (st.owner.has(k) || tentCells.has(k)) continue;
      const x = puz.letters.get(k);
      const ri = rack.findIndex((ch, i) => ch === x.ch && !tentTiles.has(i));
      if (ri < 0) continue;
      const ids = [x.a, x.d].filter(Boolean);
      const score = (focusId && ids.includes(focusId) ? 100 : 0) + Math.max(...ids.map(fill)) * 10 + ids.length;
      if (!best || score > best.score) best = { ri, k, score };
    }
    return best;
  }

  /* ---------- game codes ---------- */
  const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const FMT = 3;
  function fnv16(bytes) { let h = 0x811c9dc5; for (const b of bytes) { h ^= b; h = Math.imul(h, 16777619) >>> 0; } return (h ^ (h >>> 16)) & 0xffff; }
  // Base-62 of the number "1 followed by the bytes" (base 256). Plain arrays instead of BigInt, so older iPhones can run it.
  function toB62(bytes) {
    let num = [1].concat(Array.from(bytes, b => b & 255)), s = '';
    while (num.length) {
      const q = []; let rem = 0;
      for (const x of num) { const cur = rem * 256 + x, d = Math.floor(cur / 62); rem = cur - d * 62; if (q.length || d) q.push(d); }
      s = B62[rem] + s; num = q;
    }
    return s;
  }
  function fromB62(s) {
    const num = []; // base 256, least significant first
    for (const ch of s) {
      const v = B62.indexOf(ch); if (v < 0) throw bad('char');
      let carry = v;
      for (let i = 0; i < num.length; i++) { const cur = num[i] * 62 + carry; num[i] = cur & 255; carry = cur >>> 8; }
      while (carry) { num.push(carry & 255); carry >>>= 8; }
    }
    if (num[num.length - 1] !== 1) throw bad('sentinel');
    return num.slice(0, -1).reverse();
  }
  function writer() {
    const b = [];
    const w = {
      b, u8: x => b.push(x & 255),
      uv: x => { x = Math.floor(x); while (x >= 128) { b.push((x % 128) | 128); x = Math.floor(x / 128); } b.push(x); },
      str: s => { const cps = [...String(s || '')].slice(0, 40); w.uv(cps.length); for (const c of cps) w.uv(c.codePointAt(0)); }
    };
    return w;
  }
  function reader(b) {
    let i = 0;
    const r = {
      left: () => b.length - i,
      u8: () => { if (i >= b.length) throw bad('eof'); return b[i++]; },
      uv: () => { let x = 0, m = 1, c; do { c = r.u8(); x += (c & 127) * m; m *= 128; if (m > 2 ** 42) throw bad('varint'); } while (c & 128); return x; },
      str: () => { const n = r.uv(); if (n > 300) throw bad('str'); let s = ''; for (let j = 0; j < n; j++) { const cp = r.uv(); if (cp > 0x10ffff) throw bad('cp'); s += String.fromCodePoint(cp); } return s; }
    };
    return r;
  }
  // co-op moves in (ts, p) order: head (t | p << 2), ts as a gap from the previous move, then the tile and cell
  function writeCoopMoves(w, moves) {
    const list = coopSort(moves);
    w.uv(list.length);
    let prev = 0;
    for (const m of list) {
      // player: bit 2, and for 3 to 6 players also bits 4 and 5; bit 6: a player leaves (who follows)
      const pb = ((m.p & 1) << 2) | ((m.p >> 1) << 4);
      w.u8(m.t === 5 ? 0x40 | pb : m.t === 4 ? 8 | (m.ok ? 1 : 0) | pb : (m.t & 3) | pb); w.uv(Math.max(0, m.ts - prev)); prev = Math.max(prev, m.ts);
      if (m.t === 5) w.u8(m.q);
      else if (m.t === 0) { w.uv(m.id); w.uv(m.k); }
      else if (m.t === 1) { w.u8(m.ids.length); for (const i of m.ids) w.uv(i); }
    }
  }
  function readCoopMoves(r) {
    const nm = r.uv();
    if (nm > 6000) throw bad('moves');
    const moves = [];
    let ts = 0;
    for (let i = 0; i < nm; i++) {
      const head = r.u8(), p = ((head >> 2) & 1) | (((head >> 4) & 3) << 1), guess = !!(head & 8), t = head & 0x40 ? 5 : guess ? 4 : head & 3;
      if (head & 0x80 || p >= NP_MAX || (head & 0x40 && head & 0x0b) || (guess && head & 2)) throw bad('type');
      ts += r.uv();
      const m = { p, ts, t };
      if (t === 5) { m.q = r.u8(); if (m.q >= NP_MAX) throw bad('out'); }
      else if (guess) m.ok = head & 1;
      else if (t === 0) { m.id = r.uv(); m.k = r.uv(); }
      else if (t === 1) { const c = r.u8(); if (!c || c > coRack(NP_MAX)) throw bad('swap'); m.ids = []; for (let j = 0; j < c; j++) m.ids.push(r.uv()); }
      moves.push(m);
    }
    return moves;
  }
  // just co-op moves (live messages); the game is named by its seed
  function encodeCoopMoves(seed, moves) { const w = writer(); w.uv(seed >>> 0); writeCoopMoves(w, moves); const sum = fnv16(w.b); w.u8(sum >> 8); w.u8(sum); return toB62(w.b); }
  function decodeCoopMoves(code) {
    const bytes = fromB62(String(code || '').trim());
    if (bytes.length < 4) throw bad('short');
    const body = bytes.slice(0, -2), sum = (bytes[bytes.length - 2] << 8) | bytes[bytes.length - 1];
    if (fnv16(body) !== sum) throw bad('checksum');
    const r = reader(body), seed = r.uv() >>> 0, moves = readCoopMoves(r);
    if (r.left() !== 0) throw bad('trailing');
    return { seed, moves };
  }
  // union of two move lists (same game), in (ts, p) order
  function mergeCoop(a, b) {
    const m = new Map();
    for (const x of a) m.set(coopKey(x), x);
    for (const x of b) if (!m.has(coopKey(x))) m.set(coopKey(x), x);
    return coopSort([...m.values()]);
  }
  // format 18, games for 3 to 6 players: bank size and signature, flags (1 clock, 2 decoys, 4 motto: its number follows, 8 live,
  // 16 one team score), seed, number of players, who starts, names, clock, start time, layout, moves. Always with the newest
  // rules (swap never repeats, a guessed motto fills in). A move in turns: type in bits 0-2, hints in bits 3-7 (for a motto
  // guess: right or wrong). The player's own clues (format 17) stand before it like before any other format.
  function encodeMany(bank, def, moves) {
    const w = writer(), n = bank.length, sig = bankSig(bank, n), timed = def.tc > 0, cw = def.lay.cw || [], mo = def.mo != null;
    if (cw.length) { w.u8(17); w.uv(cw.length); for (const x of cw) { w.str(x.s); w.str(x.c); } }
    w.u8(18); w.uv(n); w.u8(sig >> 8); w.u8(sig);
    w.u8((timed ? 1 : 0) | (def.zm ? 2 : 0) | (mo ? 4 : 0) | (def.sim ? 8 : 0) | (def.co === 1 ? 16 : 0)); if (mo) w.uv(def.mo);
    w.uv(def.seed >>> 0); w.u8(def.np); w.u8(def.first || 0);
    for (let p = 0; p < def.np; p++) w.str(def.names[p]);
    if (timed) w.uv(def.tc);
    w.uv(def.t0 || 0);
    w.u8(def.lay.rows); w.u8(def.lay.cols); w.uv(def.lay.ents.length);
    for (const e of def.lay.ents) { w.uv(e.bi >= OWN ? n + e.bi - OWN : e.bi); w.u8(e.r); w.u8(e.c); w.u8(e.dir === 'd' ? 1 : 0); }
    if (def.sim) writeCoopMoves(w, moves);
    else {
      w.uv(moves.length);
      for (const m of moves) {
        w.u8((m.t & 7) | ((m.t === 4 ? (m.ok ? 1 : 0) : Math.min(31, m.h | 0)) << 3));
        if (m.t === 0) { w.u8(m.pl.length); for (const [ri, k] of m.pl) { w.u8(ri); w.uv(k); } }
        else if (m.t === 1) w.u8(m.mask);
        else if (m.t === 5) w.u8(m.q);
        if (timed) w.uv(Math.max(0, m.dt | 0));
      }
    }
    const sum = fnv16(w.b); w.u8(sum >> 8); w.u8(sum);
    return toB62(w.b);
  }
  function decodeMany(bank, r, cw) {
    const n = r.uv(), sig = (r.u8() << 8) | r.u8();
    if (n > bank.length || bankSig(bank, n) !== sig) { const e = bad('bank'); e.bankMismatch = true; throw e; }
    const fl = r.u8(); if (fl > 31 || (fl & 8 && fl & 2)) throw bad('flags');
    const mo = fl & 4 ? r.uv() : null, seed = r.uv() >>> 0, np = r.u8(), first = r.u8();
    if (np < 3 || np > NP_MAX || first >= np) throw bad('np');
    const names = []; for (let p = 0; p < np; p++) names.push(r.str());
    const tc = fl & 1 ? r.uv() : 0; if (fl & 1 && !(tc > 0 && tc <= 86400)) throw bad('clock');
    const t0 = r.uv(), rows = r.u8(), cols = r.u8(), ne = r.uv(), ents = [];
    if (ne > 400) throw bad('entries');
    for (let i = 0; i < ne; i++) { let bi = r.uv(); if (bi >= n + cw.length) throw bad('bi'); if (bi >= n) bi = OWN + bi - n; ents.push({ bi, r: r.u8(), c: r.u8(), dir: r.u8() ? 'd' : 'a' }); }
    const lay = { rows, cols, ents }; if (cw.length) lay.cw = cw;
    const def = { seed, np, first, names, lay, sw2: 1, t0 };
    if (tc) def.tc = tc;
    if (fl & 2) def.zm = 1;
    if (fl & 16) def.co = 1;
    if (fl & 8) { def.sim = 1; if (!(fl & 16)) def.vs = 1; }
    if (mo != null) { def.mo = mo; def.mf = 1; }
    let moves = [];
    if (def.sim) moves = readCoopMoves(r);
    else {
      const nm = r.uv(); if (nm > 3000) throw bad('moves');
      for (let i = 0; i < nm; i++) {
        const head = r.u8(), t = head & 7, h = head >> 3; let m;
        if (t === 4) { if (h > 1) throw bad('type'); m = { t, ok: h }; }
        else if (t === 0) { const k = r.u8(); if (k > RACK) throw bad('pl'); const pl = []; for (let j = 0; j < k; j++) { const ri = r.u8(); pl.push([ri, r.uv()]); } m = { t, h, pl }; }
        else if (t === 1) m = { t, h, mask: r.u8() };
        else if (t === 2 || (t === 3 && tc)) m = { t, h };
        else if (t === 5) m = { t, q: r.u8() };
        else throw bad('type');
        if (tc) m.dt = r.uv();
        moves.push(m);
      }
    }
    if (mo == null && moves.some(m => m.t === 4)) throw bad('type');
    if (r.left() !== 0) throw bad('trailing');
    return { def, moves };
  }
  function encodeGame(bank, def, moves) {
    // format byte: 3 plain, 4 with a clock, 5 together in turns (first co-op version), 6 the same with a clock,
    // 7 together at the same time (shared rack), 8 the same with a team clock, 9 and 10 = 3 and 4 with the swap rule
    // "new tiles never repeat a letter given back" (co-op 7 and 8 always have it); 12 and 13 = 7 and 8 with a motto
    // (its number right after the bank signature), 14 and 15 = 12 and 13 where a guessed motto fills its cells (also
    // flag 16 in format 11); 16: at the same time with a flags byte (1 clock, 2 motto: its number follows, 4 a guessed
    // motto fills its cells, 8 against each other: own racks), used for live games against each other
    if (def.np > 2) return encodeMany(bank, def, moves);
    const w = writer(), n = bank.length, sig = bankSig(bank, n), timed = def.tc > 0, sim = !!def.sim && def.np === 2;
    // 11: plain or clocked games with a flags byte (1 clock, 2 new swap rule, 4 decoys, 8 motto: its number follows,
    // 16 a guessed motto fills its cells, 32 together in turns: one team score)
    // and cells as varints; a motto guess is a move whose head byte has bit 7 set (bit 0: the guess was right)
    const coop = !sim && def.co === 1 && def.np === 2 && !def.sw2, f11 = !sim && !coop, f16 = sim && !!def.vs;
    const smo = sim && def.mo != null;
    // 17: a game with the player's own clues: their number, then answer and clue of each; the usual code (its own format byte
    // first) follows, where entries n, n + 1, ... are these clues
    const cw = def.lay.cw || [];
    if (cw.length) { w.u8(17); w.uv(cw.length); for (const x of cw) { w.str(x.s); w.str(x.c); } }
    w.u8(f16 ? 16 : sim ? (smo ? (def.mf ? (timed ? 15 : 14) : timed ? 13 : 12) : timed ? 8 : 7) : coop ? (timed ? 6 : 5) : 11); w.uv(n); w.u8(sig >> 8); w.u8(sig);
    if (f16) { w.u8((timed ? 1 : 0) | (smo ? 2 : 0) | (smo && def.mf ? 4 : 0) | 8); if (smo) w.uv(def.mo); }
    else if (smo) w.uv(def.mo);
    const mo = f11 && def.mo != null;
    if (f11) { w.u8((timed ? 1 : 0) | (def.sw2 ? 2 : 0) | (def.zm ? 4 : 0) | (mo ? 8 : 0) | (mo && def.mf ? 16 : 0) | (def.co === 1 && def.np === 2 ? 32 : 0)); if (mo) w.uv(def.mo); }
    w.uv(def.seed >>> 0); w.u8(def.np); if (def.np === 2) w.u8(def.first === 1 ? 1 : 0);
    w.str(def.names[0]); if (def.np === 2) w.str(def.names[1]);
    if (timed) { w.uv(def.tc); w.uv(def.t0 || 0); } else if (sim) w.uv(def.t0 || 0);
    w.u8(def.lay.rows); w.u8(def.lay.cols); w.uv(def.lay.ents.length);
    for (const e of def.lay.ents) { w.uv(e.bi >= OWN ? n + e.bi - OWN : e.bi); w.u8(e.r); w.u8(e.c); w.u8(e.dir === 'd' ? 1 : 0); }
    if (sim) { writeCoopMoves(w, moves); const sum = fnv16(w.b); w.u8(sum >> 8); w.u8(sum); return toB62(w.b); }
    w.uv(moves.length);
    for (const m of moves) {
      if (m.t === 4) { w.u8(0x80 | (m.ok ? 1 : 0)); if (timed) w.uv(Math.max(0, m.dt | 0)); continue; }
      w.u8((m.t & 3) | (Math.min(31, m.h | 0) << 2));
      if (m.t === 0) { w.u8(m.pl.length); for (const [ri, k] of m.pl) { w.u8(ri); if (f11) w.uv(k); else w.u8(k); } }
      else if (m.t === 1) w.u8(m.mask);
      if (timed) w.uv(Math.max(0, m.dt | 0));
    }
    const sum = fnv16(w.b); w.u8(sum >> 8); w.u8(sum);
    return toB62(w.b);
  }
  function decodeGame(bank, code) {
    const bytes = fromB62(String(code || '').trim());
    if (bytes.length < 12) throw bad('short');
    const body = bytes.slice(0, -2), sum = (bytes[bytes.length - 2] << 8) | bytes[bytes.length - 1];
    if (fnv16(body) !== sum) throw bad('checksum');
    const r = reader(body);
    let fmt = r.u8();
    const cw = [];
    if (fmt === 17) {
      const k = r.uv(); if (!k || k > 200) throw bad('own');
      for (let i = 0; i < k; i++) { const s = r.str(), x = cleanOwn(s, r.str()); if (!x || x.s !== s) throw bad('own'); cw.push(x); }
      fmt = r.u8(); if (fmt === 17) throw bad('format');
    }
    if (fmt === 18) return decodeMany(bank, r, cw);
    if (fmt < FMT || fmt > 16) { const e = bad('format'); if (fmt > 18 && fmt < 24) e.bankMismatch = true; throw e; }
    const n = r.uv(), sig = (r.u8() << 8) | r.u8();
    const sfl = fmt === 16 ? r.u8() : 0;
    if (sfl > 15 || (fmt === 16 && !(sfl & 8)) || (sfl & 4 && !(sfl & 2))) throw bad('flags');
    const smo = (fmt >= 12 && fmt <= 15) || sfl & 2 ? r.uv() : null;
    const flags = fmt === 11 ? r.u8() : 0;
    if (flags > 63 || (flags & 16 && !(flags & 8))) throw bad('flags');
    const mo = flags & 8 ? r.uv() : smo;
    const timed = fmt === 4 || fmt === 6 || fmt === 8 || fmt === 10 || fmt === 13 || fmt === 15 || !!(flags & 1) || !!(sfl & 1), sim = fmt === 7 || fmt === 8 || (fmt >= 12 && fmt <= 16), coop = fmt === 5 || fmt === 6;
    const sw2 = fmt === 9 || fmt === 10 || !!(flags & 2), zm = !!(flags & 4), f11 = fmt === 11;
    if (n > bank.length || bankSig(bank, n) !== sig) { const e = bad('bank'); e.bankMismatch = true; throw e; }
    const seed = r.uv() >>> 0, np = r.u8();
    if (np !== 1 && np !== 2) throw bad('np');
    const first = np === 2 ? r.u8() : 0;
    if (first > 1) throw bad('first');
    const names = [r.str(), np === 2 ? r.str() : ''];
    let tc = 0, t0 = 0;
    if ((coop || sim) && np !== 2) throw bad('coop');
    if (timed) { tc = r.uv(); t0 = r.uv(); if (!(tc > 0 && tc <= 86400) || np !== 2) throw bad('clock'); }
    else if (sim) t0 = r.uv();
    const rows = r.u8(), cols = r.u8(), ne = r.uv();
    if (ne > 400) throw bad('entries');
    const ents = [];
    for (let i = 0; i < ne; i++) { let bi = r.uv(); if (bi >= n + cw.length) throw bad('bi'); if (bi >= n) bi = OWN + bi - n; ents.push({ bi, r: r.u8(), c: r.u8(), dir: r.u8() ? 'd' : 'a' }); }
    const lay = { rows, cols, ents }; if (cw.length) lay.cw = cw;
    if (sim) {
      const moves = readCoopMoves(r);
      if (r.left() !== 0) throw bad('trailing');
      if (mo == null && moves.some(m => m.t === 4)) throw bad('type');
      const def = { seed, np, first, names, lay, sim: 1, co: 1, t0 };
      if (tc) def.tc = tc;
      if (mo != null) def.mo = mo;
      if (fmt === 14 || fmt === 15 || sfl & 4) def.mf = 1;
      if (sfl & 8) { def.vs = 1; def.co = 0; }
      return { def, moves };
    }
    const nm = r.uv();
    if (nm > 3000) throw bad('moves');
    const moves = [];
    for (let i = 0; i < nm; i++) {
      const head = r.u8(), t = head & 3, h = head >> 2;
      if (head & 0x80) { if (mo == null || head & 0x7e) throw bad('type'); moves.push({ t: 4, ok: head & 1 }); }
      else if (t === 0) { const k = r.u8(); if (k > 5) throw bad('pl'); const pl = []; for (let j = 0; j < k; j++) { const ri = r.u8(); pl.push([ri, f11 ? r.uv() : r.u8()]); } moves.push({ t, h, pl }); }
      else if (t === 1) moves.push({ t, h, mask: r.u8() });
      else if (t === 2 || (t === 3 && tc)) moves.push({ t, h });
      else throw bad('type');
      if (tc) moves[moves.length - 1].dt = r.uv();
    }
    if (r.left() !== 0) throw bad('trailing');
    const def = { seed, np, first, names, lay };
    if (tc) { def.tc = tc; def.t0 = t0; }
    if (coop || flags & 32) def.co = 1;
    if (sw2) def.sw2 = 1;
    if (zm) def.zm = 1;
    if (mo != null) def.mo = mo;
    if (flags & 16) def.mf = 1;
    return { def, moves };
  }
  function sizeOf(lay) { for (const k of Object.keys(SIZES)) if (SIZES[k].R === lay.rows && SIZES[k].C === lay.cols) return k; return 'M'; }

  const api = { parseBank, bankSig, mulberry32, generate, OWN, cleanOwn, buildPuzzle, SIZES, RACK, ALL_BONUS, HINT_COST, WRONG_COST,
    newState, applyMove, replay, findHint, mottoCells, mottoLetters, encodeGame, decodeGame, toMove, sizeOf, clocks, PIC_SET, toB62, fromB62,
    RACK_CO, NP_MAX, coRack, active, coopKey, coopSort, applyCoop, replayCoop, findCoopHint, encodeCoopMoves, decodeCoopMoves, mergeCoop };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KrzCore = api;
})(this);
