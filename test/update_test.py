"""An open page notices a newer build on the server and offers a reload. Needs http.server on 8765."""
import asyncio, pathlib, re
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html'
IDX = pathlib.Path(__file__).resolve().parent.parent / 'index.html'
async def main():
    ok = True; errors = []
    orig = IDX.read_text(encoding='utf-8')
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
            pg = await (await b.new_context(viewport={'width': 390, 'height': 780})).new_page()
            pg.on('pageerror', lambda e: errors.append(str(e)))
            await pg.goto(BASE); await pg.wait_for_timeout(400)
            await pg.evaluate("() => window.__krz && 0"); 
            hidden0 = await pg.evaluate("() => document.getElementById('upd').hidden")
            await pg.evaluate("() => document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(600)
            hidden1 = await pg.evaluate("() => document.getElementById('upd').hidden")
            IDX.write_text(re.sub(r'name="krz-build" content="[0-9a-f]+"', 'name="krz-build" content="000000000000"', orig, count=1), encoding='utf-8')
            await pg.evaluate("() => window.__krz.checkUpdate(true)"); await pg.wait_for_timeout(800)
            hidden2 = await pg.evaluate("() => document.getElementById('upd').hidden")
            print('banner hidden: at start', hidden0, 'same build', hidden1, 'newer build on server', hidden2)
            ok &= hidden0 and hidden1 and not hidden2
            await b.close()
    finally:
        IDX.write_text(orig, encoding='utf-8')
    print('ERRORS', errors); ok &= not errors
    print('OK' if ok else 'FAIL')
asyncio.run(main())
