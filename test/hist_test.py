"""Clue memory: a phone remembers the clues it has shown, and the other player's phone learns them through the room.
Needs the same servers as live_test.py (http.server on 8765, test/mock_ntfy.py on 8766)."""
import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
errors = []

async def hist(page):
    return await page.evaluate("() => JSON.parse(localStorage.getItem('krzk3:hist') || 'null')")

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        phone = dict(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')
        A = await (await browser.new_context(**phone)).new_page()
        B = await (await browser.new_context(**phone)).new_page()
        for nm, pg in (('A', A), ('B', B)):
            pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm} pageerror: {e}'))
        await A.goto(BASE); await A.wait_for_timeout(300)
        h0 = await hist(A)
        print('fresh phone memory', h0)
        ok = h0 == {'v': 1, 'g': 0, 's': {}, 'seeds': []}
        # a training game on A
        await A.fill('#meName', 'Filip')
        await A.click('#soloBtn')
        await A.wait_for_function("() => window.__krz.G && window.__krz.G.kind === 'solo'", timeout=15000)
        solo = await A.evaluate("() => window.__krz.G.def.lay.ents.map(e => e.bi)")
        h1 = await hist(A)
        print('after training: games', h1['g'], 'clues', len(h1['s']))
        ok &= h1['g'] == 1 and all(str(i) in h1['s'] for i in solo)
        # reopening the same game does not count it again
        await A.reload(); await A.wait_for_timeout(500)
        ok &= (await hist(A))['g'] == 1
        # the next grid on A avoids every 3+ letter answer A has seen
        await A.goto(BASE); await A.wait_for_timeout(300)
        await A.click('#duoBtn')
        await A.wait_for_selector('#lnk', timeout=15000)
        await A.wait_for_timeout(500)
        link = await A.inner_text('#lnk')
        room = await A.evaluate("() => window.__krz.G.def.lay.ents.map(e => e.bi)")
        bank = await A.evaluate("() => window.__krz.BANK.map(w => w.s)")
        seen3 = {bank[i] for i in solo if len(bank[i]) >= 3}
        again = [bank[i] for i in room if len(bank[i]) >= 3 and bank[i] in seen3]
        print('3+ letter answers repeated from training:', again)
        ok &= not again
        # B joins: it learns A's training clues from A's hello message
        await B.goto(link)
        await B.wait_for_selector('#joinName', timeout=15000)
        await B.fill('#joinName', 'Angie')
        await B.click('[data-a=join]')
        await B.wait_for_timeout(1500)
        hb = await hist(B)
        learned = [i for i in solo if str(i) in hb['s']]
        print('B memory: games', hb['g'], 'clues', len(hb['s']), 'of A training clues known:', len(learned), '/', len(solo))
        ok &= hb['g'] == 1 and len(learned) == len(solo)
        size = await A.evaluate("() => JSON.stringify({ v: 1, t: 'hi', s: 0, nm: 'Filip', cid: 'abcdefgh', h: 'x' }).length")
        print('hello message bytes with memory ~', size + (len((await A.evaluate("() => btoa(String.fromCharCode(...new Uint8Array((window.__krz.BANK.length + 7) >> 3)))"))) - 1))
        await browser.close()
    print('ERRORS:', json.dumps(errors, indent=1, ensure_ascii=False))
    print('OK' if ok and not errors else 'FAIL')
    sys.exit(0 if ok and not errors else 1)

asyncio.run(main())
