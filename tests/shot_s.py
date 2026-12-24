import asyncio, sys, json
from playwright.async_api import async_playwright
THREE='/home/claude/conv/node_modules/three/'
RAP='/home/claude/phys/node_modules/@dimforge/rapier3d-compat/'
async def main(script, out, wait=1500, w=360, h=200):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': w, 'height': h})
        logs = []
        pg.on('console', lambda m: logs.append(m.type + ': ' + m.text))
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
        async def r3(r): await r.fulfill(path=THREE+r.request.url.split('three@0.160.0/')[1], content_type='application/javascript')
        async def rr(r): await r.fulfill(path=RAP+r.request.url.split('rapier3d-compat@0.21.0/')[1], content_type='application/javascript')
        await pg.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', r3)
        await pg.route('https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/**', rr)
        await pg.goto('http://127.0.0.1:8765/index.html')
        try: await pg.wait_for_function('window.__game && window.__game.player', timeout=120000)
        except Exception as e: logs.append('TIMEOUT ' + str(e))
        res = None
        if script:
            res = await pg.evaluate(script)
        await pg.wait_for_timeout(wait)
        await pg.screenshot(path=out)
        print('\n'.join(logs[-30:])); print('RESULT', json.dumps(res)[:3000])
        await b.close()
script = open(sys.argv[1]).read() if len(sys.argv) > 1 and sys.argv[1] != '-' else None
asyncio.run(main(script, sys.argv[2] if len(sys.argv) > 2 else '/tmp/s.png', int(sys.argv[3]) if len(sys.argv) > 3 else 1500))
