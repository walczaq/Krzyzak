"""Motto on a large board: solo (guess ends the turn) and together (Razem, any time, synced to the other phone).
Needs http.server on 8765 and test/mock_ntfy.py on 8766."""
import asyncio, json
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
errors = []
MO = "() => { const G = window.__krz.G, m = G.st.mo; return m ? JSON.stringify([m.text, m.solved, G.st.scores.reduce((a, b) => a + (b || 0), 0), G.moves.length, m.cells.every(k => G.st.owner.has(k))]) : 'null'; }"
async def guess(pg, text):
    await pg.click('#motto [data-act="motto"]'); await pg.fill('#moIn', text); await pg.click('#moGo'); await pg.wait_for_timeout(500)
async def main():
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        phone = dict(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')
        # 1) solo on the large board: numbered cells, a wrong and a right guess
        S = await (await b.new_context(**phone)).new_page(); S.on('pageerror', lambda e: errors.append(f'S: {e}'))
        await S.goto(BASE); await S.evaluate("() => { localStorage.setItem('krzk3:size', 'L'); localStorage.setItem('krzk3:co', '0'); }")
        await S.goto(BASE); await S.wait_for_timeout(300); await S.fill('#meName', 'Filip')
        await S.click('#soloBtn'); await S.wait_for_function("() => window.__krz.G && window.__krz.G.kind === 'solo'", timeout=60000)
        mo = json.loads(await S.evaluate(MO)); nums = await S.evaluate("() => document.querySelectorAll('#board i.mn').length")
        print('solo motto', mo, 'numbered cells', nums)
        if mo:
            await guess(S, 'to na pewno nie to'); m1 = json.loads(await S.evaluate(MO))
            await guess(S, mo[0].upper()); m2 = json.loads(await S.evaluate(MO))
            strip = await S.inner_text('#motto'); print('solo after wrong', m1, 'after right', m2, 'strip', strip.replace('\n', ' | '))
            ok &= m1[1] == -1 and m1[2] == -2 and m2[1] == 0 and m2[2] > 0 and mo[0] in strip and m2[4] and not m1[4]
        else: print('(no motto fitted this board)')
        # 2) Razem on level 7 (Duża): both phones see the motto, B misses, A guesses, B sees it solved
        A = await (await b.new_context(**phone)).new_page(); B = await (await b.new_context(**phone)).new_page()
        for nm, pg in (('A', A), ('B', B)): pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}'))
        await A.goto(BASE); await A.evaluate("() => { localStorage.setItem('krzk3:coTop', '10'); localStorage.setItem('krzk3:cl', '7'); }")
        await A.goto(BASE); await A.wait_for_timeout(300); await A.fill('#meName', 'Filip')
        await A.click('#coSeg [data-v="1"]'); await A.click('#rtSeg [data-v="1"]'); await A.click('#duoBtn')
        await A.wait_for_selector('#lnk', timeout=30000); await A.wait_for_timeout(500)
        link = await A.inner_text('#lnk'); await A.keyboard.press('Escape')
        await B.goto(link); await B.wait_for_selector('#joinName', timeout=15000)
        await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]'); await B.wait_for_timeout(1500)
        ma, mb = await A.evaluate(MO), await B.evaluate(MO); print('razem motto A', ma, 'B', mb); ok &= ma == mb
        if ma != 'null':
            text = json.loads(ma)[0]
            await guess(B, 'zupełnie inne zdanie'); await B.wait_for_timeout(2500)
            await guess(A, text.lower()); await A.wait_for_timeout(3000)
            ma, mb = json.loads(await A.evaluate(MO)), json.loads(await B.evaluate(MO))
            strip = await B.inner_text('#motto'); print('after guesses A', ma, 'B', mb, '| B strip', strip.replace('\n', ' | '))
            ok &= ma == mb and ma[1] == 0 and text in strip and ma[4]
            code = await A.evaluate("() => window.__krz.G.code"); print('format byte', await A.evaluate("(c) => window.__krz.K ? window.__krz.K.fromB62(c)[0] : (window.KrzCore ? KrzCore.fromB62(c)[0] : -1)", code))
        else: ok = False; print('no motto in Razem')
        await b.close()
    print('ERRORS', errors); ok &= not errors
    print('OK' if ok else 'FAIL')
asyncio.run(main())
