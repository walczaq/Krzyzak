"""Together (co-op) mode in a live game: one team score, no winner. Needs http.server on 8765 and test/mock_ntfy.py on 8766."""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
errors = []
async def main():
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        phone = dict(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')
        A = await (await b.new_context(**phone)).new_page(); B = await (await b.new_context(**phone)).new_page()
        for nm, pg in (('A', A), ('B', B)): pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}'))
        await A.goto(BASE); await A.wait_for_timeout(300)
        await A.fill('#meName', 'Filip')
        await A.click('#coSeg [data-v="1"]'); await A.click('#tcSeg [data-v="5"]')
        pressed = await A.evaluate("() => document.querySelector('#coSeg [data-v=\"1\"]').getAttribute('aria-pressed')"); ok &= pressed == 'true'
        await A.click('#duoBtn')
        await A.wait_for_selector('#lnk', timeout=20000); await A.wait_for_timeout(500)
        link = await A.inner_text('#lnk'); await A.keyboard.press('Escape')
        co = await A.evaluate("() => window.__krz.G.def.co"); print('def.co', co); ok &= co == 1
        await B.goto(link); await B.wait_for_selector('#joinName', timeout=15000)
        await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]'); await B.wait_for_timeout(1500)
        for nm, pg in (('A', A), ('B', B)):
            sub = await pg.inner_text('#gSub'); team = await pg.evaluate("() => !!document.querySelector('.bag.team')")
            print(nm, 'header:', sub, '| team box:', team); ok &= 'razem' in sub and team
        # A places a correct tile through the engine path the UI uses (tap cell, tap tile, confirm)
        placed = await A.evaluate("""() => { const G = window.__krz.G, K = window.__krz.K, rack = G.st.racks[G.seat];
            for (const k of G.puz.keys) { if (G.st.owner.has(k)) continue; const i = rack.indexOf(G.puz.letters.get(k).ch); if (i >= 0) return [i, k]; } return null; }""")
        print('A can place', placed)
        if placed:
            await A.evaluate(f"() => document.querySelector('[data-k=\"{placed[1]}\"]') && document.querySelector('[data-k=\"{placed[1]}\"]').click()")
            await A.wait_for_timeout(150)
            await A.evaluate(f"() => document.querySelector('#rack [data-ri=\"{placed[0]}\"]').click()")
            await A.wait_for_timeout(150)
            btn = await A.query_selector('[data-act=ok]')
            if btn: await btn.click()
            await A.wait_for_timeout(1500)
        sums = [await pg.evaluate("() => document.querySelector('.bag.team b').textContent") for pg in (A, B)]
        scores = await A.evaluate("() => window.__krz.G.st.scores")
        print('team box', sums, 'scores', scores); ok &= sums[0] == sums[1] == str(sum(scores))
        # B passes once (each player's first move is free), then A's clock runs out
        await B.wait_for_function("() => { const G = window.__krz.G; return G && G.st && window.__krz.K.toMove(G.st) === G.seat }", timeout=15000)
        await B.evaluate("() => document.querySelector('#menuBtn').click()"); await B.wait_for_timeout(200)
        await B.click('[data-act=pass]'); await B.wait_for_timeout(200)
        await B.click('#sheetBody .btn.pri'); await B.wait_for_timeout(1500)
        # run out of time: game ends, both see one team result, nobody "wins"
        for pg in (A, B): await pg.evaluate("() => { const real = Date.now; Date.now = () => real() + 6 * 60000; }")
        await A.wait_for_timeout(2500); await B.wait_for_timeout(2500)
        for nm, pg in (('A', A), ('B', B)):
            t = await pg.evaluate("() => { const s = document.getElementById('sheet'); return s.hidden ? '' : document.querySelector('#sheetBody .big').textContent + ' / ' + document.querySelector('#sheetBody p:not(.big)').textContent }")
            if not t:
                await pg.click('[data-act=res]'); await pg.wait_for_timeout(300)
                t = await pg.evaluate("() => document.querySelector('#sheetBody .big').textContent + ' / ' + document.querySelector('#sheetBody p:not(.big)').textContent")
            print(nm, 'result:', t); ok &= t.startswith('Razem') and 'Wygrywa' not in t and 'Czas minął' in t
        # lobby list shows the team result
        await A.evaluate("() => { location.hash = ''; }"); await A.wait_for_timeout(500)
        li = await A.inner_text('#gameList'); print('lobby:', li.replace('\n', ' | ')[:160]); ok &= 'razem' in li
        await b.close()
    print('ERRORS', json.dumps(errors, ensure_ascii=False)); print('OK' if ok and not errors else 'FAIL'); sys.exit(0 if ok and not errors else 1)
asyncio.run(main())
