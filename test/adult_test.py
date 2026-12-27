"""Clues for adults: off by default (none on the board), the switch in the lobby and in the rematch sheet, the 18+ label,
the note for the guest. Needs the same servers as live_test.py (http.server on 8765, test/mock_ntfy.py on 8766)."""
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
errors = []
COUNT = "() => { const G = window.__krz.G, AD = window.__krz.ADULT; return [G.def.lay.ents.filter(e => AD[e.bi]).length, G.def.lay.ents.length]; }"
PRESSED = "sel => { const b = document.querySelector(sel + ' [aria-pressed=true]'); return b ? b.dataset.v : null; }"
async def main():
    ok = True
    def check(name, cond, info=''):
        nonlocal ok
        ok &= bool(cond); print('ok  ' if cond else 'BAD ', name, info)
    want = json.loads(subprocess.run(['node', '-e', "const {adult}=require('./tools/meta.js')();console.log(JSON.stringify([...adult].sort((a,b)=>a-b)))"], cwd=ROOT, capture_output=True, text=True).stdout)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        phone = dict(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')
        A = await (await b.new_context(**phone)).new_page(); B = await (await b.new_context(**phone)).new_page()
        for nm, pg in (('A', A), ('B', B)): pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}'))
        await A.goto(BASE); await A.wait_for_timeout(300)
        have = await A.evaluate("() => Array.from(window.__krz.ADULT).map((v, i) => v ? i : -1).filter(i => i >= 0)")
        check('page knows the same clues as the source list', have == want, f'{len(have)}')
        # withdrawn clues come to the page as level 0 and must be marked in the bank
        gone = json.loads(subprocess.run(['node', '-e', "const {bank}=require('./tools/meta.js')();console.log(JSON.stringify(bank.filter(w=>w.r).map(w=>w.i)))"], cwd=ROOT, capture_output=True, text=True).stdout)
        gone_page = await A.evaluate("() => window.__krz.BANK.filter(w => w.r).map(w => w.i)")
        check('page knows the withdrawn clues', gone_page == gone and len(gone) > 2000, len(gone_page))
        check('off by default', await A.evaluate(PRESSED, '#adSeg') == '0')
        await A.fill('#meName', 'Filip')
        for lv in ('1', '3'):
            await A.click(f'#lvlSeg [data-v="{lv}"]'); await A.click('#soloBtn')
            await A.wait_for_function("() => window.__krz.G && window.__krz.G.kind === 'solo'", timeout=20000)
            n = await A.evaluate(COUNT); sub = await A.inner_text('#gSub')
            check(f'switch off, level {lv}: none on the board', n[0] == 0 and '18+' not in sub, n)
            await A.click('#backBtn'); await A.wait_for_timeout(200)
        await A.click('#adSeg [data-v="1"]')
        await A.reload(); await A.wait_for_timeout(400)
        check('the phone remembers the switch', await A.evaluate(PRESSED, '#adSeg') == '1')
        await A.locator('#adBox').scroll_into_view_if_needed(); await A.screenshot(path=os.path.join(ROOT, 'test/shots/adult_lobby.png'))
        for lv in ('1', '2', '4'):
            await A.click(f'#lvlSeg [data-v="{lv}"]'); await A.click('#soloBtn')
            await A.wait_for_function("() => window.__krz.G && window.__krz.G.kind === 'solo'", timeout=20000)
            n = await A.evaluate(COUNT); sub = await A.inner_text('#gSub')
            check(f'switch on, level {lv}: many on the board', n[0] >= 0.2 * n[1] and '18+' in sub, f'{n} {sub}')
            if lv == '2': await A.wait_for_timeout(500); await A.screenshot(path=os.path.join(ROOT, 'test/shots/adult_board.png'))
            await A.click('#backBtn'); await A.wait_for_timeout(200)
        check('label in the list of games', '18+' in await A.inner_text('#gameList'))
        # a category has no such clues: the switch hides
        cat = await A.evaluate("() => { const b = [...document.querySelectorAll('#themeSeg button')].find(b => b.dataset.th && !b.disabled); return b ? b.dataset.th : null; }")
        await A.click(f'#themeSeg [data-th="{cat}"]'); hid = await A.evaluate("() => document.getElementById('adBox').hidden")
        await A.click('#themeSeg [data-th=""]'); back = await A.evaluate("() => document.getElementById('adBox').hidden")
        check('hidden for a category', hid and not back, cat)
        # a room: the guest is told before joining
        await A.click('#duoBtn'); await A.wait_for_selector('#lnk', timeout=20000); await A.wait_for_timeout(500)
        link = await A.inner_text('#lnk'); n = await A.evaluate(COUNT); check('room board', n[0] >= 0.2 * n[1], n)
        await B.goto(link); await B.wait_for_selector('#joinName', timeout=20000)
        note = await B.evaluate("() => { const e = document.getElementById('adNote'); return e ? e.innerText : ''; }"); check('note for the guest', '18+' in note, note)
        await B.screenshot(path=os.path.join(ROOT, 'test/shots/adult_join.png'))
        await B.fill('#joinName', 'Angie'); await B.click('[data-a=join]'); await B.wait_for_timeout(1200)
        check('label on the guest phone', '18+' in await B.inner_text('#gSub'))
        # rematch: the switch keeps the room's choice and can be turned off
        async def rematch(pg, v):
            await pg.click('#menuBtn'); await pg.click('#sheetBody [data-act=again]'); await pg.click('#sheetBody [data-a=ok]'); await pg.wait_for_timeout(300)
            was = await pg.evaluate(PRESSED, '#sheetBody [data-k=ad]')
            if v is not None: await pg.click(f'#sheetBody [data-k=ad] [data-v="{v}"]')
            code = await pg.evaluate("() => window.__krz.G.code"); await pg.click('#sheetBody [data-a=go]')
            await pg.wait_for_function("c => window.__krz.G && window.__krz.G.code !== c && window.__krz.G.puz", arg=code, timeout=20000); await pg.wait_for_timeout(1500)
            return was
        # close the invitation sheet on A first
        await A.evaluate("() => { const c = document.getElementById('sheetClose'); if (!document.getElementById('sheet').hidden) c.click(); }")
        was = await rematch(B, None); n = await B.evaluate(COUNT); nA = await A.evaluate(COUNT)
        check('rematch keeps it on', was == '1' and n[0] >= 0.2 * n[1] and nA == n and '18+' in await A.inner_text('#gSub'), (was, n, nA))
        was = await rematch(B, '0'); n = await B.evaluate(COUNT); nA = await A.evaluate(COUNT)
        check('rematch turns it off for both', was == '1' and n[0] == 0 and nA == n and '18+' not in await A.inner_text('#gSub') and '18+' not in await B.inner_text('#gSub'), (n, nA))
        # live together: the switch is there and the ladder carries it to the next level
        await A.goto(BASE); await A.wait_for_timeout(300)
        await A.click('#rtSeg [data-v="1"]'); await A.click('#coSeg [data-v="1"]')
        check('visible on the ladder', await A.evaluate("() => !document.getElementById('adBox').hidden && document.getElementById('lvlBox').hidden"))
        await A.click('#duoBtn'); await A.wait_for_selector('#lnk', timeout=20000); await A.wait_for_timeout(300)
        sub = await A.inner_text('#gSub'); check('ladder label', '18+' in sub and 'poziom 1' in sub, sub)
        c = await A.evaluate("() => JSON.parse(localStorage.getItem('krzk3:r:' + window.__krz.G.rid)).c"); check('kept in the room', c.get('ad') == 1, c)
        await b.close()
    print('ERRORS', json.dumps(errors, ensure_ascii=False)); print('OK' if ok and not errors else 'FAIL'); sys.exit(0 if ok and not errors else 1)
asyncio.run(main())
