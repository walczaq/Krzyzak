"""Categories, levels and the chess clock in a live game. Needs http.server on 8765 and test/mock_ntfy.py on 8766."""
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
        n = await A.evaluate("() => document.querySelectorAll('#themeSeg button').length")
        print('category chips', n); ok &= n >= 3
        # general category: easy level gives only level-1 clues
        await A.fill('#meName', 'Filip')
        await A.click('#lvlSeg [data-v="1"]')
        await A.click('#soloBtn')
        await A.wait_for_function("() => window.__krz.G && window.__krz.G.kind === 'solo'", timeout=20000)
        lv = await A.evaluate("() => window.__krz.G.def.lay.ents.map(e => window.__krz.LEVELS[e.bi])")
        print('easy grid levels', sorted(set(lv))); ok &= max(lv) == 1
        sub = await A.inner_text('#gSub'); print('header:', sub); ok &= 'łatwy' in sub
        # only categories with at least 3000 clues of their own are listed; smaller ones are hidden
        await A.goto(BASE); await A.wait_for_timeout(300)
        chips = await A.evaluate("() => [...document.querySelectorAll('#themeSeg button')].map(b => b.dataset.th)")
        full = await A.evaluate("() => window.__krz.THEMES.filter(t => (t.mix || t.n >= 3000)).map(t => t.id)")
        small = await A.evaluate("() => window.__krz.THEMES.filter(t => !t.mix && t.n < 3000).map(t => t.id)")
        print('listed categories', chips, '| hidden', small); ok &= chips == [''] + full and not set(small) & set(chips)
        await A.click('#tcSeg [data-v="5"]')
        await A.click('#duoBtn')
        await A.wait_for_selector('#lnk', timeout=20000); await A.wait_for_timeout(500)
        link = await A.inner_text('#lnk')
        tc = await A.evaluate("() => window.__krz.G.def.tc"); print('clock seconds', tc); ok &= tc == 300
        await A.keyboard.press('Escape')
        await B.goto(link); await B.wait_for_selector('#joinName', timeout=15000)
        await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]'); await B.wait_for_timeout(1500)
        bsub = await B.inner_text('#gSub'); print('guest header:', bsub); ok &= 'ogólna' in bsub
        clk = await B.evaluate("() => [...document.querySelectorAll('[data-clk]')].map(e => e.textContent)"); print('clocks', clk); ok &= clk == ['5:00', '5:00']
        # both players pass once (first moves are free), then A's clock runs; jump A and B 6 minutes ahead
        async def pass_(pg):
            await pg.evaluate("() => { const G = window.__krz.G; }")
            await pg.click('[data-act=pass]') if await pg.query_selector('[data-act=pass]') else None
        for pg in (A, B):
            await pg.wait_for_function("() => { const G = window.__krz.G; return G && G.st && window.__krz.K.toMove(G.st) === G.seat }", timeout=15000)
            await pg.evaluate("() => document.querySelector('#menuBtn').click()"); await pg.wait_for_timeout(200)
            await pg.click('[data-act=pass]'); await pg.wait_for_timeout(200)
            await pg.click('#sheetBody .btn.pri'); await pg.wait_for_timeout(1200)
        for pg in (A, B): await pg.evaluate("() => { const real = Date.now; Date.now = () => real() + 6 * 60000; }")
        await A.wait_for_timeout(2500); await B.wait_for_timeout(2500)
        ends = [await pg.evaluate("() => window.__krz.G.st.end + ':' + window.__krz.G.st.flag") for pg in (A, B)]
        print('after 6 minutes:', ends); ok &= ends == ['time:0', 'time:0']
        title = await B.evaluate("() => document.getElementById('sheetTitle').textContent + ' / ' + document.querySelector('#sheetBody .big')?.textContent")
        print('guest sees:', title); ok &= 'Wygrywasz na czas' in title
        await b.close()
    print('ERRORS', json.dumps(errors, ensure_ascii=False)); print('OK' if ok and not errors else 'FAIL'); sys.exit(0 if ok and not errors else 1)
asyncio.run(main())
