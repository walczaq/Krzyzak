"""Two phones play live through the stand-in relay. Screenshots go to test/shots/."""
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright

BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
OUT = os.path.join(os.path.dirname(__file__), 'shots')
os.makedirs(OUT, exist_ok=True)
errors = []

async def shot(page, name):
    await page.screenshot(path=os.path.join(OUT, name + '.png'))

async def state(page):
    return await page.evaluate("""() => { const G = window.__krz.G; if (!G || !G.st) return null;
      return { n: G.moves.length, seat: G.seat, turn: window.__krz.K.toMove(G.st), scores: G.st.scores, names: G.names, over: G.st.over, at: G.at, kind: G.kind, net: window.__krz.NET && window.__krz.NET.status }; }""")

async def wait_for(page, pred_js, timeout=8000):
    t0 = time.time()
    while time.time() - t0 < timeout / 1000:
        if await page.evaluate(pred_js):
            return True
        await asyncio.sleep(0.1)
    return False

async def play_good_tiles(page, count=2, use_drag=False):
    """Places up to `count` correct tiles with taps (or drag), then confirms."""
    plan = await page.evaluate("""(count) => { const G = window.__krz.G, K = window.__krz.K; const rack = G.st.racks[G.seat >= 0 ? G.seat : 0];
      const used = new Set(), out = [];
      rack.forEach((ch, ri) => { if (out.length >= count) return; const k = G.puz.keys.find(k => !G.st.owner.has(k) && !used.has(k) && G.puz.letters.get(k).ch === ch); if (k != null) { used.add(k); out.push([ri, k]); } });
      return out; }""", count)
    for ri, k in plan:
        cell = page.locator(f'#board [data-k="{k}"]')
        tile = page.locator(f'#rack [data-ri="{ri}"]')
        if use_drag:
            tb = None
            while tb is None:  # the rack may be redrawn at this very moment
                tb = await tile.bounding_box()
            cb = await cell.bounding_box()
            await page.mouse.move(tb['x'] + tb['width'] / 2, tb['y'] + tb['height'] / 2)
            await page.mouse.down()
            await page.mouse.move(tb['x'] + 20, tb['y'] - 20, steps=4)
            await page.mouse.move(cb['x'] + cb['width'] / 2, cb['y'] + cb['height'] / 2 + 26, steps=8)
            await page.mouse.up()
        else:
            await cell.click()
            await tile.click()
    return plan

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        phone = dict(viewport={'width': 390, 'height': 780}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='pl-PL')
        ctxA = await browser.new_context(**phone)
        ctxB = await browser.new_context(**phone)
        A = await ctxA.new_page(); B = await ctxB.new_page()
        for nm, pg in (('A', A), ('B', B)):
            pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm} pageerror: {e}'))
            pg.on('console', lambda m, nm=nm: m.type == 'error' and errors.append(f'{nm} console: {m.text}'))
        await A.goto(BASE); await A.wait_for_timeout(400)
        await shot(A, '01_lobby')
        await A.fill('#meName', 'Filip')
        await A.click('#duoBtn')
        await A.wait_for_selector('#lnk', timeout=8000)
        await A.wait_for_timeout(500)
        await shot(A, '02_invite')
        link = await A.inner_text('#lnk')
        print('room link', link)
        assert '#pokoj-' in link and 'serwer=' in link
        await A.click('[data-act=close]')
        await A.wait_for_timeout(300)
        await shot(A, '03_A_board')
        # B joins
        await B.goto(link)
        await B.wait_for_selector('#joinName', timeout=8000)
        await shot(B, '04_B_join')
        await B.fill('#joinName', 'Angie')
        await B.click('[data-a=join]')
        await B.wait_for_timeout(600)
        ok = await wait_for(A, "(() => { const G = window.__krz.G; return G && G.names && G.names[1] === 'Angie'; })()")
        print('A sees Angie:', ok)
        await shot(B, '05_B_board')
        sA = await state(A); sB = await state(B)
        print('A', sA); print('B', sB)
        assert sA['seat'] == 0 and sB['seat'] == 1 and sA['turn'] == 0
        # A moves (tap)
        plan = await play_good_tiles(A, 2)
        await A.wait_for_timeout(200)
        await shot(A, '06_A_tentative')
        t0 = time.time()
        await A.click('[data-act=ok]')
        got = await wait_for(B, "(() => { const G = window.__krz.G; return G && G.moves && G.moves.length === 1; })()")
        print('B got move 1:', got, 'in %.2fs' % (time.time() - t0))
        await B.wait_for_timeout(400)
        await shot(B, '07_B_after_A')
        sA = await state(A); sB = await state(B)
        print('A', sA); print('B', sB)
        assert sB['n'] == 1 and sB['scores'] == sA['scores'] and sB['turn'] == 1
        # B moves with drag
        plan = await play_good_tiles(B, 3, use_drag=True)
        await B.wait_for_timeout(200)
        tent = await B.evaluate("window.__krz.G.tent.size")
        print('B placed by drag:', tent, 'of', len(plan))
        await shot(B, '08_B_drag')
        await B.click('[data-act=ok]')
        got = await wait_for(A, "(() => { const G = window.__krz.G; return G && G.moves && G.moves.length === 2; })()")
        print('A got move 2:', got)
        await A.wait_for_timeout(500)
        await shot(A, '09_A_after_B')
        # reload B: seat and state persist
        await B.reload(); await B.wait_for_timeout(1200)
        sB = await state(B)
        print('B after reload', sB)
        assert sB and sB['seat'] == 1 and sB['n'] == 2
        # A swaps tiles
        await A.click('[data-act=swap]'); await A.click('#rack [data-ri="0"]'); await A.click('[data-act=swapgo]')
        got = await wait_for(B, "(() => { const G = window.__krz.G; return G && G.moves && G.moves.length === 3; })()")
        print('B got swap:', got)
        # B passes
        await B.click('[data-act=ok]')  # empty -> Pas -> confirm sheet
        await B.click('#sheetBody [data-a=ok]')
        got = await wait_for(A, "(() => { const G = window.__krz.G; return G && G.moves && G.moves.length === 4; })()")
        print('A got pass:', got)
        # new game from A's menu
        await A.click('#menuBtn'); await A.click('#sheetBody [data-act=again]'); await A.click('#sheetBody [data-a=ok]')
        await A.click('#sheetBody [data-a=go]')
        await A.wait_for_timeout(300)
        got = await wait_for(B, "(() => { const G = window.__krz.G; return G && G.moves && G.moves.length === 0; })()", 10000)
        sA = await state(A); sB = await state(B)
        print('new game on B:', got, 'A turn', sA['turn'], 'B turn', sB['turn'], sA['at'] == sB['at'])
        await B.wait_for_timeout(400)
        await shot(B, '10_B_newgame')
        # third device: seat picker
        C = await (await browser.new_context(**phone)).new_page()
        C.on('pageerror', lambda e: errors.append(f'C pageerror: {e}'))
        await C.goto(link); await C.wait_for_timeout(1200)
        await shot(C, '11_C_seatpicker')
        title = await C.inner_text('#sheetTitle')
        print('C sheet:', title)
        # lobby list on A
        await A.click('#backBtn'); await A.wait_for_timeout(300)
        await shot(A, '12_A_lobby')
        # solo
        await A.click('#soloBtn'); await A.wait_for_timeout(1200)
        await shot(A, '13_solo')
        # dark + small
        ctxD = await browser.new_context(viewport={'width': 360, 'height': 640}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme='dark')
        D = await ctxD.new_page(); D.on('pageerror', lambda e: errors.append(f'D pageerror: {e}'))
        await D.goto(link); await D.wait_for_timeout(1200)
        await D.click('#sheetBody [data-s="1"]'); await D.wait_for_timeout(500)
        await shot(D, '14_dark_small')
        # desktop
        ctxE = await browser.new_context(viewport={'width': 1280, 'height': 860})
        E = await ctxE.new_page(); E.on('pageerror', lambda e: errors.append(f'E pageerror: {e}'))
        await E.goto(BASE + '#solo'); await E.wait_for_timeout(300)
        await E.goto(BASE); await E.fill('#meName', 'Ola'); await E.click('#soloBtn'); await E.wait_for_timeout(1200)
        await shot(E, '15_desktop_solo')
        await browser.close()
    print('ERRORS:', json.dumps(errors, indent=1, ensure_ascii=False) if errors else 'none')

asyncio.run(main())
