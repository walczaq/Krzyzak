"""Decoys ("zmyłki") option: once the bag is empty, racks are topped up with letters that fit nowhere; a reminder
shows; kept decoys are +1 each at the end. Training game. Needs http.server on 8765."""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
errors = []
PLAY_ALL = """() => { const G = window.__krz.G, st = G.st; if (st.over) return 'over'; const rack = st.racks[0]; const used = new Set(); let n = 0;
  for (let i = 0; i < rack.length; i++) { const k = G.puz.keys.find(k => !st.owner.has(k) && !used.has(k) && G.puz.letters.get(k).ch === rack[i]);
    if (k == null) continue; used.add(k); document.querySelector('[data-k="' + k + '"]').click(); document.querySelector('#rack [data-ri="' + i + '"]').click(); n++; }
  document.querySelector('[data-act=ok]').click(); return n; }"""
async def main():
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        A = await (await b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')).new_page()
        A.on('pageerror', lambda e: errors.append(str(e)))
        # a board can be finished in the very move that empties the bag; then decoys never come and the game is
        # simply over, so such a game is replayed with a new board (up to 4 tries)
        for attempt in range(4):
            await A.goto(BASE); await A.wait_for_timeout(300)
            vis = await A.evaluate("() => !document.getElementById('zmBox').hidden"); ok &= vis
            await A.click('#sizeSeg [data-v="S"]'); await A.click('#zmSeg [data-v="1"]'); await A.click('#soloBtn')
            await A.wait_for_function("() => window.__krz.G && window.__krz.G.kind === 'solo' && !window.__krz.G.st.history.length", timeout=20000)
            zm = await A.evaluate("() => window.__krz.G.def.zm"); print('def.zm', zm); ok &= zm == 1
            sub = await A.inner_text('#gSub'); print('header', sub); ok &= 'zmyłki' in sub
            seen_note = False; toast_seen = False
            for _ in range(40):
                r = await A.evaluate(PLAY_ALL); await A.wait_for_timeout(250)
                st = await A.evaluate("() => { const st = window.__krz.G.st; return [st.zon, st.over, st.racks[0].length, document.getElementById('status').innerText, document.getElementById('toast').textContent]; }")
                if st[0] and not st[1]:
                    seen_note |= 'Zmyłki w grze' in st[3]; ok &= st[2] == 5
                if st[1]: break
            res = await A.evaluate("() => { const st = window.__krz.G.st; return [st.over, st.end, st.zon, st.zbonus]; }")
            if res[2] == 1: break
            print('attempt', attempt + 1, 'ended before decoys came', res, '- new board')
        await A.wait_for_timeout(4500)
        t = await A.evaluate("() => document.getElementById('toast').textContent"); toast_seen = 'Końcówka ze zmyłkami' in t or seen_note
        res = await A.evaluate("() => { const st = window.__krz.G.st; return [st.over, st.end, st.zon, st.zbonus]; }"); print('end', res, 'note seen', seen_note)
        ok &= res[0] and res[2] == 1 and res[3] is not None and seen_note
        body = await A.evaluate("() => document.getElementById('sheet').hidden ? '' : document.getElementById('sheetBody').innerText")
        print('results:', body.replace('\n', ' | ')[:140]); ok &= ('zmyłki +' in body) == bool(res[3] and res[3][0])
        await b.close()
    print('ERRORS', json.dumps(errors, ensure_ascii=False)); print('OK' if ok and not errors else 'FAIL'); sys.exit(0 if ok and not errors else 1)
asyncio.run(main())
