"""New mode grid: live against each other (own racks, a race) and together in turns (team score).
Needs http.server on 8765 and test/mock_ntfy.py on 8766."""
import asyncio, json
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
errors = []
PICK = """() => { const G = window.__krz.G, st = G.st, rack = st.prack[G.seat];
  for (let i = 0; i < rack.length; i++) { const ch = st.tiles[rack[i]]; for (const k of G.puz.keys) if (!st.owner.has(k) && G.puz.letters.get(k).ch === ch) return [i, k]; }
  return null; }"""
PLAY = """([i, k]) => { document.querySelector('[data-k="' + k + '"]').click(); document.querySelector('#rack [data-ri="' + i + '"]').click(); }"""
ST = "() => { const G = window.__krz.G, st = G.st; return JSON.stringify([G.moves.length, st.deck.length, st.scores, st.owner.size]); }"
async def room(b, rt, tm):
    phone = dict(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')
    A = await (await b.new_context(**phone)).new_page(); B = await (await b.new_context(**phone)).new_page()
    for nm, pg in (('A', A), ('B', B)): pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}'))
    await A.goto(BASE); await A.wait_for_timeout(300); await A.fill('#meName', 'Filip')
    await A.click(f'#rtSeg [data-v="{rt}"]'); await A.click(f'#coSeg [data-v="{tm}"]'); await A.click('#sizeSeg [data-v="M"]')
    await A.click('#duoBtn'); await A.wait_for_selector('#lnk', timeout=30000); await A.wait_for_timeout(400)
    link = await A.inner_text('#lnk'); await A.keyboard.press('Escape')
    await B.goto(link); await B.wait_for_selector('#joinName', timeout=15000)
    await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]'); await B.wait_for_timeout(1500)
    return A, B
async def main():
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # 1) live, against each other
        A, B = await room(b, 1, 0)
        d = await A.evaluate("() => { const G = window.__krz.G; return [G.def.sim, G.def.vs, G.def.co, G.st.prack.map(r => r.length), window.__krz.K.fromB62(G.code)[0]]; }")
        print('race def sim, vs, co, racks, format', d); ok &= d == [1, 1, 0, [5, 5], 16]
        for _ in range(5):
            pa, pb = await A.evaluate(PICK), await B.evaluate(PICK)
            await asyncio.gather(A.evaluate(PLAY, pa) if pa else asyncio.sleep(0), B.evaluate(PLAY, pb) if pb else asyncio.sleep(0))
            await A.wait_for_timeout(300)
        for _ in range(12):
            await A.wait_for_timeout(1000)
            sa, sb = await A.evaluate(ST), await B.evaluate(ST)
            if sa == sb: break
        sc = await A.inner_text('#scores'); print('race A', sa, 'B', sb, '| scores bar', sc.replace('\n', ' '))
        ok &= sa == sb and json.loads(sa)[0] >= 8 and 'razem' not in sc
        # 2) in turns, together
        A, B = await room(b, 0, 1)
        d = await A.evaluate("() => { const G = window.__krz.G; return [G.def.sim || 0, G.def.co, window.__krz.K.fromB62(G.code)[0]]; }")
        sc = await A.inner_text('#scores'); sub = await A.inner_text('#gSub')
        print('turn team def sim, co, format', d, '| scores', sc.replace('\n', ' '), '| header', sub); ok &= d == [0, 1, 11] and 'razem' in sc and 'turowe, razem' in sub
        await b.close()
    print('ERRORS', errors); ok &= not errors
    print('OK' if ok else 'FAIL')
asyncio.run(main())
