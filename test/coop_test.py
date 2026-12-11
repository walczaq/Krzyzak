"""Together mode in a live game: one shared rack of 6, both place at the same time, one team score.
Needs http.server on 8765 and test/mock_ntfy.py on 8766."""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
errors = []
# pick a rack slot and a cell where that tile fits (optionally a given slot, optionally avoiding a cell)
PICK = """([slot, avoid]) => { const G = window.__krz.G, st = G.st;
  for (let i = 0; i < st.rack.length; i++) { if (slot != null && i !== slot) continue; const ch = st.tiles[st.rack[i]];
    for (const k of G.puz.keys) if (!st.owner.has(k) && k !== avoid && G.puz.letters.get(k).ch === ch) return [i, k]; }
  return null; }"""
PLAY = """([i, k]) => { document.querySelector('[data-k="' + k + '"]').click(); document.querySelector('#rack [data-ri="' + i + '"]').click(); }"""
STATE = """() => { const G = window.__krz.G, st = G.st; return JSON.stringify([st.scores[0] + st.scores[1], st.owner.size, st.rack, G.moves.length, st.over, st.end]); }"""
async def same(A, B, ms=9000, moves=0):
    """wait until both phones show the same game (with at least `moves` moves); returns (stateA, stateB, ms waited)"""
    t = 0
    while True:
        sa, sb = await A.evaluate(STATE), await B.evaluate(STATE)
        if (sa == sb and json.loads(sa)[3] >= moves) or t >= ms: return sa, sb, t
        await A.wait_for_timeout(250); t += 250
async def main():
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        phone = dict(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')
        A = await (await b.new_context(**phone)).new_page(); B = await (await b.new_context(**phone)).new_page()
        for nm, pg in (('A', A), ('B', B)): pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}'))
        await A.goto(BASE); await A.evaluate("() => { localStorage.setItem('krzk3:coTop', '10'); localStorage.setItem('krzk3:cl', '6'); }")
        await A.goto(BASE); await A.wait_for_timeout(300)
        await A.fill('#meName', 'Filip')
        await A.click('#coSeg [data-v="1"]'); await A.click('#rtSeg [data-v="1"]'); await A.click('#tcSeg [data-v="5"]')
        lbl = await A.inner_text('#tcLbl'); print('time label:', lbl); ok &= 'wspólny' in lbl
        await A.click('#duoBtn')
        await A.wait_for_selector('#lnk', timeout=20000); await A.wait_for_timeout(500)
        link = await A.inner_text('#lnk'); await A.keyboard.press('Escape')
        d = await A.evaluate("() => { const G = window.__krz.G; return [G.def.sim, G.def.co, G.st.rack.length, G.def.tc] }"); print('def sim/co/rack/tc', d); ok &= d == [1, 1, 6, 300]
        await B.goto(link); await B.wait_for_selector('#joinName', timeout=15000)
        await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]'); await B.wait_for_timeout(1500)
        tiles = await B.evaluate("() => document.querySelectorAll('#rack .tl:not(.gone)').length"); print('B sees shared tiles:', tiles); ok &= tiles == 6
        # 1) both place different tiles at the same moment
        pa = await A.evaluate(PICK, [None, -1]); pb = await B.evaluate(PICK, [None, pa[1]])
        if pb and pb[0] == pa[0]: pb = await B.evaluate(PICK, [(pa[0] + 1) % 6, pa[1]]) or pb
        print('A plays', pa, 'B plays', pb)
        await asyncio.gather(A.evaluate(PLAY, pa), B.evaluate(PLAY, pb))
        await A.wait_for_timeout(300)
        sa, sb, t = await same(A, B); print('after simultaneous moves A', sa, 'B', sb, 'in', t, 'ms'); ok &= sa == sb and json.loads(sa)[3] == 2
        # 2) both grab the SAME tile at once (B is offline for a moment, so neither sees the other): one move stands,
        #    the other is skipped on both phones
        pc = await A.evaluate(PICK, [None, -1])
        await B.evaluate("() => { const N = window.__krz.NET; N.alive = false; if (N.es) { N.es.close(); N.es = null; } }")
        await A.evaluate(PLAY, pc); await A.wait_for_timeout(400)
        await B.evaluate(PLAY, pc); await B.wait_for_timeout(200)
        await B.evaluate("() => { window.__krz.NET.alive = true; dispatchEvent(new Event('online')); }")
        await A.wait_for_timeout(300)
        sa, sb, t = await same(A, B, moves=4)
        drop = await A.evaluate("() => window.__krz.G.st.dropped.length"); print('same tile: A', sa, 'B', sb, 'skipped', drop, 'in', t, 'ms'); ok &= sa == sb and drop == 1
        # 3) a few quick moves from A are batched into fewer messages
        sent0 = await A.evaluate("() => window.__krz.NET.sentKeys.size")
        for _ in range(3):
            pk = await A.evaluate(PICK, [None, -1])
            if pk: await A.evaluate(PLAY, pk); await A.wait_for_timeout(250)
        await A.wait_for_timeout(300)
        sa, sb, t = await same(A, B); print('after 3 quick moves A', sa, 'B', sb, 'in', t, 'ms'); ok &= sa == sb
        msgs = await A.evaluate("() => window.__krz.NET.coopLast > 0"); ok &= msgs
        # swap: the new tiles never repeat a letter given back
        sw = await A.evaluate("""() => { const G = window.__krz.G, st = G.st; const give = new Set([st.tiles[st.rack[0]], st.tiles[st.rack[1]]]);
            document.querySelector('[data-act=swap]').click(); document.querySelector('#rack [data-ri="0"]').click(); document.querySelector('#rack [data-ri="1"]').click();
            document.querySelector('[data-act=swapgo]').click(); const now = [G.st.tiles[G.st.rack[0]], G.st.tiles[G.st.rack[1]]];
            return JSON.stringify([[...give], now, G.st.history[G.st.history.length - 1].t]); }""")
        print('swap gave', sw); g0, n0, t0 = json.loads(sw); ok &= t0 == 1 and not (set(n0) & set(g0))
        sa, sb, t = await same(A, B); ok &= sa == sb
        # 4) the team clock runs out: both see one team result
        for pg in (A, B): await pg.evaluate("() => { const real = Date.now; Date.now = () => real() + 6 * 60000; }")
        await A.wait_for_timeout(2500); await B.wait_for_timeout(500)
        for nm, pg in (('A', A), ('B', B)):
            t = await pg.evaluate("() => { const s = document.getElementById('sheet'); return s.hidden ? '' : document.querySelector('#sheetBody .big').textContent + ' / ' + document.querySelector('#sheetBody p:not(.big)').textContent }")
            print(nm, 'result:', t); ok &= t.startswith('Razem') and 'wspólny czas' in t
        sa, sb = await A.evaluate(STATE), await B.evaluate(STATE); ok &= sa == sb
        await A.evaluate("() => { location.hash = ''; }"); await A.wait_for_timeout(500)
        li = await A.inner_text('#gameList'); print('lobby:', li.replace('\n', ' | ')[:140]); ok &= 'razem' in li
        await b.close()
    print('ERRORS', json.dumps(errors, ensure_ascii=False)); print('OK' if ok and not errors else 'FAIL'); sys.exit(0 if ok and not errors else 1)
asyncio.run(main())
