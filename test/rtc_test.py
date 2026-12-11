"""Direct phone-to-phone link (WebRTC): two phones in a live race link up through the relay and then a move shows on
the other phone within 200 ms. Needs http.server on 8765 and test/mock_ntfy.py on 8766."""
import asyncio, json, time
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
errors = []
PICK = """() => { const G = window.__krz.G, st = G.st, rack = st.prack ? st.prack[G.seat] : st.rack;
  for (let i = 0; i < rack.length; i++) { const ch = st.tiles[rack[i]]; for (const k of G.puz.keys) if (!st.owner.has(k) && G.puz.letters.get(k).ch === ch) return [i, k]; }
  return null; }"""
PLAY = """([i, k]) => { document.querySelector('[data-k="' + k + '"]').click(); document.querySelector('#rack [data-ri="' + i + '"]').click(); }"""
async def main():
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--disable-features=WebRtcHideLocalIpsWithMdns'])
        phone = dict(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')
        A = await (await b.new_context(**phone)).new_page(); B = await (await b.new_context(**phone)).new_page()
        for nm, pg in (('A', A), ('B', B)): pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}'))
        await A.goto(BASE); await A.wait_for_timeout(300); await A.fill('#meName', 'Filip')
        await A.click('#rtSeg [data-v="1"]'); await A.click('#coSeg [data-v="0"]'); await A.click('#sizeSeg [data-v="M"]')
        await A.click('#duoBtn'); await A.wait_for_selector('#lnk', timeout=30000); await A.wait_for_timeout(400)
        link = await A.inner_text('#lnk'); await A.keyboard.press('Escape')
        await B.goto(link); await B.wait_for_selector('#joinName', timeout=15000)
        await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]')
        t0 = time.time(); linked = False
        while time.time() - t0 < 20:
            sa, sb = await A.inner_text('#gSub'), await B.inner_text('#gSub')
            if 'bezpośrednio' in sa and 'bezpośrednio' in sb: linked = True; break
            await A.wait_for_timeout(250)
        print('linked', linked, 'in %.1fs' % (time.time() - t0), '|', sa, '|', sb); ok &= linked
        lat = []
        for pg, other in ((A, B), (B, A), (A, B), (B, A), (A, B)):
            pk = await pg.evaluate(PICK)
            if not pk: continue
            n0 = await other.evaluate("() => window.__krz.G.moves.length")
            t1 = time.time(); await pg.evaluate(PLAY, pk)
            await other.wait_for_function(f"() => window.__krz.G.moves.length > {n0}", timeout=10000)
            lat.append(round((time.time() - t1) * 1000))
            await pg.wait_for_timeout(200)
        sa = await A.evaluate("() => JSON.stringify([window.__krz.G.moves.length, window.__krz.G.st.scores])"); sb = await B.evaluate("() => JSON.stringify([window.__krz.G.moves.length, window.__krz.G.st.scores])")
        print('move shows on the other phone after ms', lat, '| A', sa, 'B', sb); ok &= len(lat) >= 4 and max(lat) < 200 and sa == sb
        # B reloads: a new page load links up again and nothing is lost
        await B.reload(); t0 = time.time(); linked = False
        while time.time() - t0 < 25:
            await A.wait_for_timeout(300)
            try: sa, sb = await A.inner_text('#gSub'), await B.inner_text('#gSub')
            except Exception: continue
            if 'bezpośrednio' in sa and 'bezpośrednio' in sb: linked = True; break
        pk = await A.evaluate(PICK); n0 = await B.evaluate("() => window.__krz.G.moves.length"); t1 = time.time()
        if pk: await A.evaluate(PLAY, pk); await B.wait_for_function(f"() => window.__krz.G.moves.length > {n0}", timeout=10000)
        print('after reload linked', linked, 'in %.1fs' % (time.time() - t0 - (time.time() - t1)), 'next move ms', round((time.time() - t1) * 1000)); ok &= linked
        await b.close()
    print('ERRORS', errors); ok &= not errors
    print('OK' if ok else 'FAIL')
asyncio.run(main())
