"""Playing together climbs a ladder: level 1 is a 3 x 3 board; solving it opens level 2 on both phones; the top
levels are tall boards that scroll. Needs http.server on 8765 and test/mock_ntfy.py on 8766."""
import asyncio, json, sys, time
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
errors = []
SOLVE_ONE = """() => { const G = window.__krz.G, st = G.st; if (st.over) return false;
  for (let i = 0; i < st.rack.length; i++) { const ch = st.tiles[st.rack[i]];
    for (const k of G.puz.keys) if (!st.owner.has(k) && G.puz.letters.get(k).ch === ch) {
      document.querySelector('[data-k="' + k + '"]').click(); document.querySelector('#rack [data-ri="' + i + '"]').click(); return true; } }
  return false; }"""
async def main():
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        phone = dict(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')
        A = await (await b.new_context(**phone)).new_page(); B = await (await b.new_context(**phone)).new_page()
        for nm, pg in (('A', A), ('B', B)): pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}'))
        await A.goto(BASE); await A.wait_for_timeout(300)
        await A.fill('#meName', 'Filip'); await A.click('#coSeg [data-v="1"]'); await A.click('#rtSeg [data-v="1"]')
        lad = await A.evaluate("() => [document.getElementById('sizeBox').hidden, document.getElementById('ladBox').hidden, [...document.querySelectorAll('#ladSeg button')].map(b => b.disabled ? 0 : 1).join('')]")
        print('size hidden, ladder hidden, open levels:', lad); ok &= lad[0] and not lad[1] and lad[2] == '100000000000'
        await A.click('#duoBtn'); await A.wait_for_selector('#lnk', timeout=20000); await A.wait_for_timeout(400)
        link = await A.inner_text('#lnk'); await A.keyboard.press('Escape')
        dims = await A.evaluate("() => [window.__krz.G.puz.rows, window.__krz.G.puz.cols, window.__krz.G.puz.letters.size]"); print('level 1 board rows/cols/letters', dims); ok &= dims[:2] == [4, 4]
        sub = await A.inner_text('#gSub'); print('header', sub); ok &= 'poziom 1' in sub
        await B.goto(link); await B.wait_for_selector('#joinName', timeout=15000)
        await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]'); await B.wait_for_timeout(1200)
        # solve the whole board (A places everything that fits)
        for _ in range(40):
            if not await A.evaluate(SOLVE_ONE): break
            await A.wait_for_timeout(120)
        await A.wait_for_timeout(6000); await B.wait_for_timeout(500)  # live packets go out at most every 4 s
        for nm, pg in (('A', A), ('B', B)):
            t = await pg.evaluate("() => document.getElementById('sheet').hidden ? '' : document.getElementById('sheetBody').innerText")
            top = await pg.evaluate("() => localStorage.getItem('krzk3:coTop')")
            print(nm, 'result:', t.replace('\n', ' | ')[:120], '| unlocked up to', top); ok &= 'Poziom 1 ukończony' in t and top == '2'
        # next level from the result sheet: both phones get a 4 x 4 board
        await A.click('[data-act=next]'); await A.wait_for_timeout(2500)
        for nm, pg in (('A', A), ('B', B)):
            d = await pg.evaluate("() => [window.__krz.G.puz.rows, window.__krz.G.def.sim]"); print(nm, 'next board rows', d); ok &= d == [5, 1]
        # the top level: a tall board that scrolls (solo, to time the generator)
        C = await (await b.new_context(**phone)).new_page(); C.on('pageerror', lambda e: errors.append(f'C: {e}'))
        await C.goto(BASE); await C.evaluate("() => { localStorage.setItem('krzk3:coTop', '10'); localStorage.setItem('krzk3:co', '1'); localStorage.setItem('krzk3:cl', '10'); }")
        await C.goto(BASE); await C.wait_for_timeout(300)
        t0 = time.time(); await C.click('#soloBtn')
        await C.wait_for_function("() => window.__krz.G && window.__krz.G.kind === 'solo'", timeout=60000)
        info = await C.evaluate("() => { const w = document.getElementById('boardWrap'); return [window.__krz.G.puz.rows, window.__krz.G.puz.cols, w.classList.contains('tall'), w.scrollHeight > w.clientHeight + 50, Math.round(parseFloat(getComputedStyle(document.getElementById('board')).getPropertyValue('--cs')))]; }")
        print('level 10: rows, cols, tall, scrolls, cell px', info, 'made in %.1fs' % (time.time() - t0)); ok &= info[0] == 40 and info[2] and info[3] and info[4] >= 30
        await C.screenshot(path='/tmp/syn/tall.png')
        # level 11: the giant board together (open as soon as 4x Duża is reached)
        await C.goto(BASE); await C.evaluate("() => { localStorage.setItem('krzk3:cl', '11'); }")
        await C.goto(BASE); await C.wait_for_timeout(300)
        lad = await C.evaluate("() => [...document.querySelectorAll('#ladSeg button')].map(b => b.disabled ? 0 : 1).join('')")
        t0 = time.time(); await C.click('#soloBtn')
        await C.wait_for_function("() => window.__krz.G && window.__krz.G.kind === 'solo' && window.__krz.G.puz.cols === 13", timeout=90000)
        info = await C.evaluate("() => [window.__krz.G.puz.rows, window.__krz.G.puz.cols, window.__krz.G.def.sim, document.getElementById('boardWrap').classList.contains('wide'), !document.getElementById('zoomBtn').hidden]")
        print('level 11 (giant together): buttons', lad, 'rows, cols, sim, wide, zoom', info, 'made in %.1fs' % (time.time() - t0)); ok &= lad == '111111111110' and info[:2] == [14, 13] and info[3:] == [True, True]
        await C.screenshot(path='/tmp/syn/giant.png')
        # a category that cannot fill the biggest boards switches those levels off and says why
        await C.goto(BASE); await C.wait_for_timeout(300)
        caps = {}
        for th in ('motorsport', 'motoryzacja'):
            await C.click(f'#themeSeg [data-th="{th}"]'); await C.wait_for_timeout(150)
            caps[th] = await C.evaluate("() => [[...document.querySelectorAll('#ladSeg button')].map(b => b.disabled ? 0 : 1).join(''), document.getElementById('ladNote').hidden ? '' : document.getElementById('ladNote').textContent, +localStorage.getItem('krzk3:cl'), [...document.querySelectorAll('#ladSeg button')].findIndex(b => b.getAttribute('aria-pressed') === 'true') + 1]")
        print('ladder with categories:', caps)
        ok &= caps['motorsport'][0] == '111111100000' and 'do poziomu 7' in caps['motorsport'][1] and caps['motorsport'][3] == 7
        ok &= caps['motoryzacja'][0] == '111111111100' and 'do poziomu 10' in caps['motoryzacja'][1]
        await b.close()
    print('ERRORS', json.dumps(errors, ensure_ascii=False)); print('OK' if ok and not errors else 'FAIL'); sys.exit(0 if ok and not errors else 1)
asyncio.run(main())
