"""The player's own clues (add, refuse, correct, delete, on the board, on the partner's phone) and the celebration of a finished
answer and a guessed motto. Needs http.server on 8765 and test/mock_ntfy.py on 8766."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
SH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots'); os.makedirs(SH, exist_ok=True)
errors = []
OWN = "() => { const p = window.__krz.G.puz; return p.entries.filter(e => e.own).map(e => e.ans + '|' + e.clue).sort(); }"
# the cells one tile short of a finished word: play moves through the engine until the rack finishes a word
PLAY = """() => { const G = window.__krz.G, K = window.__krz.K, st = G.st, rack = st.racks[st.np === 1 ? 0 : G.seat], pl = [], used = new Set();
  const left = e => e.cells.filter(k => !st.owner.has(k));
  for (const e of [...G.puz.entries].sort((a, b) => (b.own | 0) - (a.own | 0) || left(a).length - left(b).length)) { const L = left(e); if (!L.length || L.length > 5) continue;
    const r = rack.slice(), m = []; let ok = true; for (const k of L) { const i = r.indexOf(G.puz.letters.get(k).ch); if (i < 0) { ok = false; break; } r[i] = null; m.push([i, k]); }
    if (ok) return { full: true, pl: m }; }
  for (let i = 0; i < rack.length; i++) { const k = G.puz.keys.find(k => !st.owner.has(k) && !used.has(k) && G.puz.letters.get(k).ch === rack[i]); if (k != null) { used.add(k); pl.push([i, k]); } }
  return { full: false, pl }; }"""
async def move(pg, one=None):
    m = await pg.evaluate(PLAY)
    for i, k in m['pl']:
        await pg.evaluate("([i, k]) => { const G = window.__krz.G; G.tent.set(i, k); }", [i, k])
    await pg.evaluate("() => document.querySelector('#acts [data-act=ok]').disabled = false"); await pg.click('#acts [data-act=ok]')
    return m['full']
async def add(pg, s, c): await pg.fill('#owS', s); await pg.fill('#owC', c); await pg.click('#owGo'); return await pg.inner_text('#owE') if await pg.locator('#owE').is_visible() else ''
async def main():
    ok = True
    def check(name, cond, info=''):
        nonlocal ok
        ok &= bool(cond); print('ok  ' if cond else 'BAD ', name, info)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        phone = dict(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')
        A = await (await b.new_context(**phone)).new_page(); B = await (await b.new_context(**phone)).new_page()
        for nm, pg in (('A', A), ('B', B)): pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}'))
        await A.goto(BASE); await A.wait_for_timeout(300); await A.fill('#meName', 'Filip')
        await A.locator('#ownBox').scroll_into_view_if_needed(); await A.screenshot(path=f'{SH}/own_lobby.png')
        await A.click('#ownSeg [data-v="1"]'); check('empty list: the switch opens the sheet', await A.is_visible('#owS'))
        check('digits refused', '12 liter' in await add(A, 'F16', 'samolot'))
        check('answer in the clue refused', 'gotowa' in await add(A, 'gejzer', 'to jest gejzer'))
        check('no clue refused', 'Wpisz has' in await add(A, 'gejzer', ''))
        for s, c in [('gejzer', 'bucha co kilka minut'), ('Kawa', 'pierwsza rzecz rano'), ('termos', 'zawsze w plecaku'), ('JUKE', 'mały nissan'), ('wulkan', '<b>x</b> dymi'), ('lód', 'na szybie')]: check('add ' + s, await add(A, s, c) == '')
        check('twice refused', 'już masz' in await add(A, 'kawa', 'pierwsza rzecz rano'))
        await A.click('.ownl [data-oe="4"]'); await A.fill('#owC', 'bez niej nie ruszam'); await A.click('#owGo')
        await A.click('.ownl [data-od="0"]'); await A.screenshot(path=f'{SH}/own_sheet.png')
        lst = json.loads(await A.evaluate("() => localStorage.getItem('krzk3:own')")); print(lst)
        check('corrected and deleted', len(lst) == 5 and any(w['c'] == 'bez niej nie ruszam' for w in lst) and not any(w['s'] == 'LÓD' for w in lst))
        await A.click('#sheetClose'); check('switched on by the first clue', await A.get_attribute('#ownSeg [data-v="1"]', 'aria-pressed') == 'true', await A.inner_text('#ownCnt'))
        # solo: on the board, kept after a reload, celebration
        await A.click('#soloBtn'); await A.wait_for_function("() => window.__krz.G && window.__krz.G.kind === 'solo'", timeout=30000); await A.wait_for_timeout(400)
        o1 = await A.evaluate(OWN); check('own clues on a solo board', len(o1) >= 1, o1); check('label', 'własne' in await A.inner_text('#gSub'), await A.inner_text('#gSub'))
        check('gold cells', await A.evaluate("() => document.querySelectorAll('#board .h.own').length") == len(o1)); await A.wait_for_timeout(4000); await A.screenshot(path=f'{SH}/own_board.png')
        await A.reload(); await A.wait_for_timeout(600); check('same after a reload', await A.evaluate(OWN) == o1)
        done = False
        for _ in range(30):
            if await A.evaluate("() => window.__krz.G.st.over"): break
            full = await move(A)
            if await A.evaluate("() => window.__krz.G.st.last.words.length"):
                await A.wait_for_timeout(330); n = await A.evaluate("() => [document.querySelectorAll('.cele').length, document.querySelectorAll('.cele i').length, document.querySelectorAll('.cele b').length]")
                await A.screenshot(path=f'{SH}/cele_word.png'); check('celebration of a word', n[0] >= 1 and n[1] > 5 and n[2] >= 1, n); done = True
                await A.wait_for_timeout(5000); check('cleaned up', await A.evaluate("() => document.querySelectorAll('.cele').length") == 0); break
            await A.wait_for_timeout(100)
        check('a word was finished', done)
        # a room in turns on the large board: the guest has no clues of her own; words and the motto are celebrated on both phones
        await A.click('#backBtn'); await A.click('#sizeSeg [data-v="L"]'); await A.click('#duoBtn'); await A.wait_for_selector('#lnk', timeout=30000); await A.wait_for_timeout(500)
        link = await A.inner_text('#lnk'); await A.click('#sheetClose'); oA = await A.evaluate(OWN)
        await B.goto(link); await B.wait_for_selector('#joinName', timeout=20000); await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]'); await B.wait_for_timeout(1500)
        check('guest sees the same own clues', oA and await B.evaluate(OWN) == oA, oA)
        mo = await A.evaluate("() => window.__krz.G.st.mo.text"); await A.click('#motto [data-act=motto]'); await A.fill('#moIn', mo); await A.click('#moGo'); await A.wait_for_timeout(700)
        check('motto banner', mo in await A.inner_text('.cele .ban')); await A.screenshot(path=f'{SH}/cele_motto.png')
        await B.wait_for_selector('.cele .ban', timeout=8000); check('motto banner on the other phone', 'Filip' in await B.inner_text('.cele .ban'), (await B.inner_text('.cele .ban')).replace('\n', ' | '))
        await B.wait_for_timeout(3200); seen = False
        for i in range(24):
            X, Y = (B, A) if i % 2 == 0 else (A, B)
            await X.wait_for_function("() => window.__krz.G.st.over || window.__krz.G.st.turn % 2 === (window.__krz.G.seat ? 1 : 0)", timeout=15000)
            if await X.evaluate("() => window.__krz.G.st.over"): break
            await move(X)
            if await X.evaluate("() => window.__krz.G.st.last.words.length"):
                await Y.wait_for_selector('.cele b', state='attached', timeout=8000); seen = True; break
        check('the other phone celebrates a word', seen)
        # Razem, live: the own clue travels too, a rematch without own clues has none
        await A.goto(BASE); await A.wait_for_timeout(300); await A.evaluate("() => { localStorage.setItem('krzk3:coTop', '7'); localStorage.setItem('krzk3:cl', '6'); }"); await A.reload(); await A.wait_for_timeout(300)
        await A.click('#rtSeg [data-v="1"]'); await A.click('#coSeg [data-v="1"]'); await A.click('#duoBtn'); await A.wait_for_selector('#lnk', timeout=30000); await A.wait_for_timeout(400)
        link = await A.inner_text('#lnk'); await A.click('#sheetClose'); oA = await A.evaluate(OWN)
        await B.goto(link); await B.reload(); await B.wait_for_selector('#joinName', timeout=20000); await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]'); await B.wait_for_timeout(1500)
        check('live game: same own clues', oA and await B.evaluate(OWN) == oA, oA)
        r = await A.evaluate("""async () => { const k = window.__krz; for (let n = 0; n < 200; n++) { const G = k.G, st = G.st; if (st.over) return 'over';
          let hit = null; for (let i = 0; i < st.rack.length && !hit; i++) { const c = G.puz.keys.find(c => !st.owner.has(c) && G.puz.letters.get(c).ch === st.tiles[st.rack[i]]); if (c != null) hit = [i, c]; } if (!hit) return 'none';
          document.querySelector(`#board [data-k="${hit[1]}"]`).click(); if (G.selCell !== hit[1]) document.querySelector(`#board [data-k="${hit[1]}"]`).click();
          const t = document.querySelector(`#rack [data-ri="${hit[0]}"]`); t.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
          if (k.G.st.last && k.G.st.last.words.length) return 'word'; await new Promise(r => setTimeout(r, 30)); } return 'end'; }""")
        check('live word on phone A', r == 'word' and await A.evaluate("() => document.querySelectorAll('.cele').length") >= 1, r)
        await B.wait_for_selector('.cele', state='attached', timeout=12000); check('live word on phone B', True)
        await A.click('#menuBtn'); await A.click('#sheetBody [data-act=again]'); await A.click('#sheetBody [data-a=ok]'); await A.wait_for_timeout(300)
        await A.click('#sheetBody [data-k=own] [data-v="0"]'); await A.screenshot(path=f'{SH}/own_rematch.png'); await A.click('#sheetBody [data-a=go]'); await A.wait_for_timeout(5000)
        check('rematch without own clues', await A.evaluate(OWN) == [] and await B.evaluate(OWN) == [])
        await b.close()
    print('ERRORS', json.dumps(errors, ensure_ascii=False)); print('OK' if ok and not errors else 'FAIL'); sys.exit(0 if ok and not errors else 1)
asyncio.run(main())
