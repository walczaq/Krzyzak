"""The mixed category „Młodzieżowe słowa i memy”: in the lobby, on a solo board, in a room and in a rematch.
Needs http.server on 8765 and test/mock_ntfy.py on 8766."""
import asyncio, os, sys
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
SH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots'); os.makedirs(SH, exist_ok=True)
errors = []
N = "() => { const k = window.__krz, m = k.THEMES.find(t => t.id === 'mlodziez').mask, e = k.G.def.lay.ents; return [e.filter(x => m[x.bi]).length, e.length, e.filter(x => k.ADULT[x.bi]).length]; }"
async def main():
    ok = True
    def check(name, cond, info=''):
        nonlocal ok
        ok &= bool(cond); print('ok  ' if cond else 'BAD ', name, info)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        async def phone():
            pg = await (await b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')).new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); return pg
        A = await phone(); await A.goto(BASE); await A.fill('#meName', 'Filip')
        await A.evaluate("() => localStorage.setItem('krzk3:ad', '1')"); await A.reload(); await A.click('#themeSeg [data-th="mlodziez"]')
        check('lobby', await A.is_hidden('#lvlBox') and 'Slang' in await A.inner_text('#thNote')); await A.locator('#themeSeg').scroll_into_view_if_needed(); await A.screenshot(path=f'{SH}/mix_lobby.png')
        await A.click('#sizeSeg [data-v="L"]'); await A.click('#soloBtn'); await A.wait_for_function("() => window.__krz.G && window.__krz.G.st", timeout=60000)
        n = await A.evaluate(N); sub = await A.inner_text('#gSub'); check('solo board', n[0] >= 2 and n[2] == 0 and 'Młodzieżowe' in sub and 'ultra' not in sub, (n, sub)); await A.wait_for_timeout(3800); await A.screenshot(path=f'{SH}/mix_board.png')
        await A.click('#backBtn'); await A.click('#sizeSeg [data-v="M"]'); await A.click('#duoBtn'); await A.wait_for_selector('#lnk', timeout=60000); link = await A.inner_text('#lnk'); await A.click('#sheetClose')
        B = await phone(); await B.goto(link); await B.wait_for_selector('#joinName', timeout=20000); await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]'); await B.wait_for_timeout(1200)
        check('room: the same board', await A.evaluate(N) == await B.evaluate(N) and 'Młodzieżowe' in await B.inner_text('#gSub'), await B.evaluate(N))
        code = await B.evaluate("() => window.__krz.G.code"); await B.click('#menuBtn'); await B.click('#sheetBody [data-act=again]'); await B.click('#sheetBody [data-a=ok]')
        check('rematch sheet', await B.locator('#sheetBody [data-k=lv]').count() == 0 and 'Slang' in await B.inner_text('#sheetBody')); await B.click('#sheetBody [data-a=go]')
        await B.wait_for_function("c => window.__krz.G.code !== c && window.__krz.G.puz", arg=code, timeout=60000); await B.wait_for_timeout(1500); n = await B.evaluate(N); check('rematch', n[0] >= 2 and await A.evaluate(N) == n, n)
        await b.close()
    print('ERRORS', errors); print('OK' if ok and not errors else 'FAIL'); sys.exit(0 if ok and not errors else 1)
asyncio.run(main())
