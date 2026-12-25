"""A room the server no longer has: the phone says so instead of waiting forever, and gets the game back by itself."""
import asyncio, urllib.request
from playwright.async_api import async_playwright
SRV = 'http://127.0.0.1:8766'
BASE = 'http://127.0.0.1:8765/index.html?serwer=' + SRV
fails = []
def check(name, ok):
    print('ok  ' if ok else 'FAIL', name)
    if not ok: fails.append(name)
async def until(pg, js, ms=9000):
    try: await pg.wait_for_function(js, timeout=ms); return True
    except Exception: return False
EMPTY = "document.querySelector('#status').innerText.includes('pusty albo wygasł')"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        async def phone(): return await (await b.new_context(viewport={'width': 390, 'height': 780}, locale='pl-PL')).new_page()
        B = await phone()
        await B.goto(BASE + '#pokoj-pustypokoj'); check('empty room: message', await until(B, EMPTY))
        # first poll fails, the next one works
        C = await phone(); n = {'c': 0}
        async def flaky(route):
            n['c'] += 1
            await (route.abort() if n['c'] == 1 else route.continue_())
        await C.route('**/json?poll=1*', flaky)
        await C.goto(BASE + '#pokoj-pustypokoj3')
        check('failed first poll: message after the retry', await until(C, EMPTY, 28000))
        # the host has the room open, the server has lost it
        A = await phone(); await A.goto(BASE); await A.fill('#meName', 'Filip'); await A.click('#duoBtn')
        await A.wait_for_selector('#lnk', timeout=15000); link = await A.inner_text('#lnk'); await A.wait_for_timeout(1000)
        topic = 'krzyzak-' + link.split('#pokoj-')[1]
        urllib.request.urlopen(urllib.request.Request(SRV + '/_drop', data=topic.encode(), method='POST')).read()
        D = await phone()
        await D.goto(link)
        check('host open: the game comes back and asks for a name', await until(D, "!!document.querySelector('#joinName') && !!window.__krz.G.st"))
        await D.fill('#joinName', 'Angie'); await D.click('[data-a=join]')
        check('host sees the guest', await until(A, "window.__krz.G.names[1] === 'Angie'"))
        # the phone's storage refuses to save: the room still opens and reaches the server
        E = await phone()
        await E.add_init_script("const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('krzk3:r')) throw new Error('full'); return o.call(this, k, v); };")
        await E.goto(BASE); await E.fill('#meName', 'Filip'); await E.click('#duoBtn')
        check('storage full: the room still opens', await until(E, "!!document.querySelector('#lnk') && !!window.__krz.G.st", 15000))
        link2 = await E.inner_text('#lnk'); await E.wait_for_timeout(800)
        F = await phone(); await F.goto(link2)
        check('storage full: the guest gets the game', await until(F, "!!document.querySelector('#joinName') && !!window.__krz.G.st"))
        await b.close()
    print('fails:', len(fails)); raise SystemExit(1 if fails else 0)
asyncio.run(main())
