"""The offline booklet: krzyzak-offline.html opened from a file with no network shows 50 crosswords, opens one, keeps
progress, and the next one follows. Needs only the built file."""
import asyncio, pathlib
from playwright.async_api import async_playwright
F = (pathlib.Path(__file__).resolve().parent.parent / 'krzyzak-offline.html').as_uri()
errors = []
PICK = """() => { const G = window.__krz.G, st = G.st, rack = st.racks[0];
  for (let i = 0; i < rack.length; i++) for (const k of G.puz.keys) if (!st.owner.has(k) && G.puz.letters.get(k).ch === rack[i]) return [i, k];
  return null; }"""
async def main():
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')
        await ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())  # no internet at all
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.goto(F); await pg.wait_for_timeout(600)
        n = await pg.evaluate("() => document.querySelectorAll('#packGrid [data-pk]').length")
        hidden = await pg.evaluate("() => [document.getElementById('packCard').hidden, document.getElementById('duoBtn').hidden]")
        print('booklet buttons', n, 'card hidden, duo hidden', hidden); ok &= n == 50 and hidden == [False, True]
        await pg.click('#packGrid [data-pk="0"]'); await pg.wait_for_timeout(700)
        sub = await pg.inner_text('#gSub'); print('header', sub); ok &= 'Zeszyt' in sub and '1 z 50' in sub
        # place a tile by tapping a cell and the rack tile, then submit
        pk = await pg.evaluate(PICK)
        if pk:
            await pg.click(f'[data-k="{pk[1]}"]'); await pg.click(f'#rack [data-ri="{pk[0]}"]'); await pg.wait_for_timeout(200)
            await pg.evaluate("() => { const b = [...document.querySelectorAll('button')].find(x => /Zatwierdź|Połóż/.test(x.textContent)); if (b) b.click(); }")
            await pg.wait_for_timeout(500)
        moves = await pg.evaluate("() => window.__krz.G.moves.length")
        await pg.click('#backBtn'); await pg.wait_for_timeout(500)
        cls = await pg.evaluate("() => document.querySelector('#packGrid [data-pk=\"0\"]').className")
        print('moves', moves, 'first button class', cls); ok &= moves >= 1 and cls == 'on'
        # crossword 36 is a giant one with a motto
        await pg.evaluate("() => location.hash = '#zeszyt-36'"); await pg.wait_for_timeout(900)
        info = await pg.evaluate("() => [window.__krz.G.puz.cols, !!window.__krz.G.st.mo, document.getElementById('gSub').textContent]")
        print('no. 36', info); ok &= info[0] == 13 and info[1]
        await b.close()
    print('ERRORS', errors); ok &= not errors
    print('OK' if ok else 'FAIL')
asyncio.run(main())
