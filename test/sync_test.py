"""Manual sync: with the relay out of reach, a link carrying the whole game merges it into the other phone (Razem).
Needs http.server on 8765 and test/mock_ntfy.py on 8766."""
import asyncio, json
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
errors = []
PICK = """() => { const G = window.__krz.G, st = G.st;
  for (let i = 0; i < st.rack.length; i++) { const ch = st.tiles[st.rack[i]]; for (const k of G.puz.keys) if (!st.owner.has(k) && G.puz.letters.get(k).ch === ch) return [i, k]; }
  return null; }"""
PLAY = """([i, k]) => { document.querySelector('[data-k="' + k + '"]').click(); document.querySelector('#rack [data-ri="' + i + '"]').click(); }"""
ST = "() => { const G = window.__krz.G; return [G.moves.length, G.st.deck.length, G.st.scores[0] + G.st.scores[1]]; }"
OFF = "() => { const N = window.__krz.NET; N.alive = false; if (N.es) { N.es.close(); N.es = null; } }"
async def main():
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        phone = dict(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')
        A = await (await b.new_context(**phone)).new_page(); B = await (await b.new_context(**phone)).new_page()
        for nm, pg in (('A', A), ('B', B)): pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}'))
        await A.goto(BASE); await A.evaluate("() => { localStorage.setItem('krzk3:coTop', '6'); localStorage.setItem('krzk3:cl', '5'); }")
        await A.goto(BASE); await A.wait_for_timeout(300); await A.fill('#meName', 'Filip')
        await A.click('#coSeg [data-v="1"]'); await A.click('#rtSeg [data-v="1"]'); await A.click('#duoBtn')
        await A.wait_for_selector('#lnk', timeout=20000); await A.wait_for_timeout(500)
        link = await A.inner_text('#lnk'); await A.keyboard.press('Escape')
        await B.goto(link); await B.wait_for_selector('#joinName', timeout=15000)
        await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]'); await B.wait_for_timeout(1500)
        # both lose the relay, then each places tiles the other never hears about
        await A.evaluate(OFF); await B.evaluate(OFF)
        for _ in range(3): await A.evaluate(PLAY, await A.evaluate(PICK)); await A.wait_for_timeout(150)
        for _ in range(2): await B.evaluate(PLAY, await B.evaluate(PICK)); await B.wait_for_timeout(150)
        sa, sb = await A.evaluate(ST), await B.evaluate(ST); print('diverged A', sa, 'B', sb)
        # A sends its state as a link (clipboard fallback shows it in a sheet)
        url = await A.evaluate("() => { const r = JSON.parse(localStorage.getItem('krzk3:r:' + window.__krz.G.rid)); return location.origin + location.pathname + location.search + '#pokoj-' + window.__krz.G.rid + '-' + r.at + '-' + r.code; }")
        await B.goto(url); await B.wait_for_timeout(2500)
        sb2 = await B.evaluate(ST); h = await B.evaluate("() => location.hash"); print('B after A link', sb2, 'hash', h)
        url2 = await B.evaluate("() => { const r = JSON.parse(localStorage.getItem('krzk3:r:' + window.__krz.G.rid)); return location.origin + location.pathname + location.search + '#pokoj-' + window.__krz.G.rid + '-' + r.at + '-' + r.code; }")
        await A.goto(url2); await A.wait_for_timeout(2500)
        sa2 = await A.evaluate(ST); print('A after B link', sa2)
        ok &= sb2[0] == 5 and sa2 == sb2 and h.count('-') == 1
        await b.close()
    print('ERRORS', errors); ok &= not errors
    print('OK' if ok else 'FAIL')
asyncio.run(main())
