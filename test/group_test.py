"""Groups of 3 to 6 players: the waiting page, joining, games in turns and live, skipping and removing a player, joining late,
a reload, a rematch. Needs http.server on 8765 and test/mock_ntfy.py on 8766."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/index.html?serwer=http://127.0.0.1:8766'
SH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots'); os.makedirs(SH, exist_ok=True)
errors = []; NAMES = ['Filip', 'Angie', 'Guczi', 'Leroy', 'Addi', 'Nikola']
ST = "() => { const G = window.__krz.G, st = G && G.st; return st ? JSON.stringify([G.def.seed, G.moves.length, st.scores, st.owner.size, [...st.out.keys()], st.over, G.names]) : 'none'; }"
TURN = "() => { const G = window.__krz.G; return G.st.over ? -1 : window.__krz.K.toMove(G.st); }"
MOVE = """(n) => { const G = window.__krz.G, st = G.st, rack = st.racks[G.seat]; let c = 0;
  rack.forEach((ch, i) => { if (c >= n) return; const k = G.puz.keys.find(k => !st.owner.has(k) && ![...G.tent.values()].includes(k) && G.puz.letters.get(k).ch === ch); if (k != null) { G.tent.set(i, k); c++; } });
  return c; }"""
LIVE = """() => { const G = window.__krz.G, st = G.st; if (st.over) return 'over'; const rack = st.vs ? st.prack[G.seat] : st.rack;
  const o = rack.map((_, i) => i).sort(() => Math.random() - .5);
  for (const i of o) { const k = G.puz.keys.find(k => !st.owner.has(k) && G.puz.letters.get(k).ch === st.tiles[rack[i]]); if (k == null) continue;
    for (let t = 0; t < 3 && G.selCell !== k; t++) document.querySelector(`#board [data-k="${k}"]`).click();
    document.querySelector(`#rack [data-ri="${i}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 })); return 'ok'; } return 'none'; }"""
async def main():
    ok = True
    def check(name, cond, info=''):
        nonlocal ok
        ok &= bool(cond); print('ok  ' if cond else 'BAD ', name, info, flush=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        async def phone(nm):
            pg = await (await b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='pl-PL')).new_page()
            pg.on('pageerror', lambda e: errors.append(f'{nm}: {e}')); return pg
        async def same(pgs, t=20):
            for _ in range(t * 2):
                v = [await x.evaluate(ST) for x in pgs]
                if len(set(v)) == 1 and v[0] != 'none': return json.loads(v[0])
                await asyncio.sleep(0.5)
            print('   differ', v); return None
        async def host(rt, tm, size='L', lad=None):
            A = await phone('Filip'); await A.goto(BASE); await A.wait_for_timeout(200)
            if lad: await A.evaluate("v => { localStorage.setItem('krzk3:coTop', v); localStorage.setItem('krzk3:cl', v); }", str(lad)); await A.reload(); await A.wait_for_timeout(200)
            await A.fill('#meName', 'Filip'); await A.click('#grSeg [data-v="1"]'); await A.click(f'#rtSeg [data-v="{rt}"]'); await A.click(f'#coSeg [data-v="{tm}"]')
            if not (rt and tm): await A.click(f'#sizeSeg [data-v="{size}"]')
            return A
        async def join(link, nm, pg=None):
            pg = pg or await phone(nm); await pg.goto(link); await pg.wait_for_selector('#joinName', timeout=15000)
            await pg.fill('#joinName', nm); await pg.click('[data-a=join]'); await pg.wait_for_timeout(300); return pg
        # ---- 1) four players in turns
        A = await host(0, 0, 'S'); await A.screenshot(path=f'{SH}/grp_lobby.png', full_page=True)
        await A.click('#duoBtn'); await A.wait_for_selector('#lnk'); link = await A.inner_text('#lnk'); check('group link', '#grupa-' in link)
        check('cannot start alone', await A.is_disabled('[data-act=gstart]'))
        P = [A] + list(await asyncio.gather(*[join(link, n) for n in NAMES[1:4]])); await asyncio.sleep(1.5)
        lists = [await x.locator('#wait .ppl li').count() for x in P]; check('everybody sees four people', lists == [4] * 4, lists)
        check('only the founder can start', [await x.locator('[data-act=gstart]').count() for x in P] == [1, 0, 0, 0]); await A.screenshot(path=f'{SH}/grp_wait.png')
        X = await phone('dup'); await X.goto(link); await X.wait_for_selector('#joinName', timeout=15000); await X.wait_for_timeout(700); await X.fill('#joinName', 'angie'); await X.click('[data-a=join]'); await X.wait_for_timeout(200)
        check('a name already taken is refused', await X.is_visible('#joinName')); await X.close()
        await A.click('[data-act=gstart]'); s = await same(P); check('the game starts on four phones', s and len(s[2]) == 4, s)
        d = await A.evaluate("() => [window.__krz.K.sizeOf(window.__krz.G.def.lay), window.__krz.K.fromB62(window.__krz.G.code)[0]]"); check('small board raised to medium, format 18', d == ['M', 18], d)
        seats = [await x.evaluate("() => window.__krz.G.seat") for x in P]; check('everybody has an own seat', sorted(seats) == [0, 1, 2, 3], seats); P = [P[seats.index(i)] for i in range(4)]
        async def turn(n=3):
            t = await P[0].evaluate(TURN)
            if t < 0: return
            x = P[t]; await x.wait_for_function("t => { const G = window.__krz.G; return G.st.over || (G.seat === t && window.__krz.K.toMove(G.st) === t); }", arg=t, timeout=15000)
            await x.evaluate("() => { const c = document.getElementById('sheetClose'); if (!document.getElementById('sheet').hidden) c.click(); }")
            await x.evaluate(MOVE, n); await x.evaluate("() => { const b = document.querySelector('#acts [data-act=ok]'); b.disabled = false; b.click(); }")
            if await x.is_visible('#sheetBody [data-a=ok]'): await x.click('#sheetBody [data-a=ok]')
            return t
        order = []
        for _ in range(6): order.append(await turn()); await same(P)
        h = [await x.evaluate("() => document.getElementById('tray').offsetHeight") for x in P]; check('the tile panel has one height on every phone', max(h) - min(h) < 3 and max(h) < 160, h)
        check('turns go round', order == [0, 1, 2, 3, 0, 1], order); await P[0].wait_for_timeout(1500); await P[0].screenshot(path=f'{SH}/grp_turn.png')
        # a fifth person comes late and watches
        E = await join(link, 'Addi'); await E.wait_for_timeout(800); check('late: watches', await E.evaluate("() => window.__krz.G.seat") == -1 and 'następnej' in await E.inner_text('#status'), await E.inner_text('#status'))
        # Guczi (seat 2) is silent: Filip skips the turn; then a skip and the real move at once end up the same everywhere
        async def people(pg, sel, yes=True):
            await pg.click('#menuBtn'); await pg.click('#sheetBody [data-act=people]')
            if sel.startswith('[data-pa=drop]'): await pg.screenshot(path=f'{SH}/grp_people.png')
            await pg.click('#sheetBody ' + sel); await pg.click('#sheetBody [data-a=ok]')
        await people(P[0], '[data-pa=skip]'); s = await same(P); check('skipped turn', s and await P[0].evaluate(TURN) == 3)
        await P[0].click('#menuBtn'); await P[0].click('#sheetBody [data-act=people]'); await P[0].click('#sheetBody [data-pa=skip]')
        await P[3].evaluate(MOVE, 2)
        await asyncio.gather(P[0].click('#sheetBody [data-a=ok]'), P[3].evaluate("() => document.querySelector('#acts [data-act=ok]').click()")); await asyncio.sleep(1.5)
        s = await same(P); last = await P[1].evaluate("() => window.__krz.G.moves[window.__krz.G.moves.length - 1].t"); check('skip against the move itself: the same game everywhere', s is not None, (s and s[1], 'last move type', last))
        # Leroy is taken out; the rest plays to the end
        await people(P[0], '[data-pa=drop][data-p="3"]'); s = await same(P); check('a player taken out', s and s[4] == [3], s and s[4]); check('the removed player is told', 'Oglądasz' in await P[3].inner_text('#status'), (await P[3].inner_text('#status')).replace('\n', ' '))
        await P[1].reload(); await P[1].wait_for_timeout(1200); check('a reload keeps the seat', await P[1].evaluate("() => window.__krz.G.seat") == 1 and await same(P) is not None)
        who = set()
        for _ in range(70):
            if await P[0].evaluate(TURN) < 0: break
            who.add(await turn(5)); await same(P)
        s = await same(P); check('played to the end by three', s and s[5] and 3 not in who, (s, who)); await asyncio.sleep(3.2)
        await P[0].screenshot(path=f'{SH}/grp_results.png'); print('   ', (await P[0].inner_text('#sheetBody')).replace('\n', ' | ')[:200])
        s0 = s
        # rematch: Addi plays now, Leroy is out of the group
        await P[1].wait_for_selector('#sheetBody [data-act=again]'); await P[1].click('#sheetBody [data-act=again]'); await P[1].wait_for_timeout(200); w = await P[1].inner_text('#sheetBody p.tag >> nth=0'); await P[1].click('#sheetBody [data-a=go]')
        Q = [P[0], P[1], P[2], E]; await asyncio.sleep(2); s = await same(Q); check('rematch with the late one, without the removed one', s and s[6] == s0[6][:3] + ['Addi'] and s[1] == 0, (w, s and s[6]))
        check('another player starts', await A.evaluate(TURN) == 1); check('the late one has a seat', await E.evaluate("() => window.__krz.G.seat") == 3)
        await A.click('#backBtn'); check('list of games', 'Grupa: ' in await A.inner_text('#gameList'), (await A.inner_text('#gameList')).replace('\n', ' | ')); await A.click('#gameList [data-open]'); await A.wait_for_timeout(600); check('opened again from the list', await A.evaluate("() => window.__krz.G.seat") == 0)
        for x in P + [E]: await x.context.close()
        # ---- 2) six live, together and against each other
        for tm in (1, 0):
            A = await host(1, tm, 'L', 7 if tm else None); await A.click('#duoBtn'); await A.wait_for_selector('#lnk'); link = await A.inner_text('#lnk')
            P = [A] + list(await asyncio.gather(*[join(link, n) for n in NAMES[1:]])); await asyncio.sleep(2); await A.click('[data-act=gstart]'); s = await same(P); check(f'six live, {"together" if tm else "race"}', s and len(s[2]) == 6)
            r = await A.evaluate("() => { const st = window.__krz.G.st; return st.vs ? st.prack.map(r => r.length) : st.rack.length; }"); check('tiles', r == (10 if tm else [5] * 6), r)
            async def play(x, i):
                for _ in range(7): await x.evaluate(LIVE); await asyncio.sleep(0.35 + 0.07 * i)
            await asyncio.gather(*[play(x, i) for i, x in enumerate(P)]); await A.screenshot(path=f'{SH}/grp_live{tm}.png'); s = await same(P, 30); check('the same game on six phones', s is not None, s and (s[1], s[2], s[3]))
            await people(P[5], '[data-pa=leave]'); s = await same(P, 30); check('one leaves a live game', s and s[4] == [await P[5].evaluate("() => window.__krz.G.seat")], s and s[4])
            for _ in range(60):
                if await A.evaluate("() => window.__krz.G.st.over"): break
                await asyncio.gather(*[x.evaluate(LIVE) for x in P[:5]]); await asyncio.sleep(0.5)
            s = await same(P, 30); check('finished', s and s[5], s and (s[2], s[3]))
            await asyncio.sleep(2.5); print('   ', (await A.inner_text('#sheetBody')).replace('\n', ' | ')[:220])
            for x in P: await x.context.close()
        await b.close()
    print('ERRORS', json.dumps(errors, ensure_ascii=False)); print('OK' if ok and not errors else 'FAIL'); sys.exit(0 if ok and not errors else 1)
asyncio.run(main())
