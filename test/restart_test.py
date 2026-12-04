"""Relay loses its cache mid-game (like ntfy.sh after 12 h): phones resync and keep playing."""
import asyncio, subprocess, time, os, json
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
HERE = os.path.dirname(__file__)
def restart_relay():
    subprocess.run(['pkill', '-f', 'mock_ntfy.py'])
    time.sleep(0.3)
    subprocess.Popen(['python3', os.path.join(HERE, 'mock_ntfy.py'), '8766'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.6)
async def wait_for(page, js, timeout=15000):
    t0 = time.time()
    while time.time() - t0 < timeout / 1000:
        if await page.evaluate(js): return True
        await asyncio.sleep(0.15)
    return False
async def move(page):
    await page.evaluate("""() => { const G = window.__krz.G; const rack = G.st.racks[G.seat];
      for (let ri = 0; ri < rack.length; ri++) { const k = G.puz.keys.find(k => !G.st.owner.has(k) && ![...G.tent.values()].includes(k) && G.puz.letters.get(k).ch === rack[ri]); if (k != null) { G.tent.set(ri, k); break; } } }""")
    await page.click('[data-act=ok]')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        A = await (await b.new_context(viewport={'width': 390, 'height': 780})).new_page()
        B = await (await b.new_context(viewport={'width': 390, 'height': 780})).new_page()
        await A.goto(BASE); await A.fill('#meName', 'Filip'); await A.click('#duoBtn')
        await A.wait_for_selector('#lnk'); link = await A.inner_text('#lnk'); await A.click('[data-act=close]')
        await B.goto(link); await B.wait_for_selector('#joinName'); await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]')
        await A.wait_for_timeout(500)
        await move(A)
        print('B got move 1:', await wait_for(B, "window.__krz.G && window.__krz.G.moves.length === 1"))
        restart_relay()
        print('relay restarted (cache empty)')
        # B notices the dropped stream, reconnects, finds the empty room and republishes its state
        ok = await wait_for(B, "window.__krz.NET && window.__krz.NET.status === 'ok'", 20000)
        print('B reconnected:', ok)
        ok = await wait_for(A, "window.__krz.NET && window.__krz.NET.status === 'ok'", 20000)
        print('A reconnected:', ok)
        await move(B)
        print('A got move 2 after restart:', await wait_for(A, "window.__krz.G && window.__krz.G.moves.length === 2", 20000))
        # a fresh device (cache only has moves after the restart) still gets the whole game
        C = await (await b.new_context(viewport={'width': 390, 'height': 780})).new_page()
        await C.goto(link); await C.wait_for_timeout(1500)
        n = await C.evaluate("window.__krz.G && window.__krz.G.moves ? window.__krz.G.moves.length : -1")
        print('fresh device sees moves:', n)
        # restart again and only A reopens the page: A republishes, then B reloads from the relay
        restart_relay()
        await A.reload(); await A.wait_for_timeout(1500)
        out = subprocess.run(['curl', '-s', 'http://127.0.0.1:8766/_dump'], capture_output=True, text=True).stdout
        dump = json.loads(out or '{}')
        print('relay has state after A reopened:', any(json.loads(m).get('t') == 'st' for msgs in dump.values() for m in msgs))
        await b.close()
asyncio.run(main())
