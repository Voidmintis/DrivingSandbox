import asyncio, sys, json, http.server, threading, functools, os
from playwright.async_api import async_playwright
THREE='/home/claude/conv/node_modules/three/'
name, views = sys.argv[1], sys.argv[2]; out = sys.argv[3] if len(sys.argv)>3 else f'/tmp/v_{name}.png'; opt = sys.argv[4] if len(sys.argv)>4 else '640,400,2'
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='/home/claude')); threading.Thread(target=srv.serve_forever,daemon=True).start(); port=srv.server_address[1]
HTML='''<body></body><script type="importmap">{"imports":{"three":"/conv/node_modules/three/build/three.module.js","three/addons/":"/conv/node_modules/three/examples/jsm/"}}</script><script type="module">import * as T from 'three'; import {unpack} from '/game2/models.js'; import {sheet} from '/models/studio.js'; window.go=async(n,v,o)=>{ const d=await (await fetch('/models/out/'+n+'.json')).json(); const m=await unpack(d); window.M=m; return sheet(T,m.group,v(m),...o); }; window.ready=1;</script>'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=await b.new_page(viewport={'width':1280,'height':800})
        pg.on('console',lambda m: print(m.type,m.text) if m.type in('error','warning') and 'GPU stall' not in m.text and '404' not in m.text else 0); pg.on('pageerror',lambda e: print('ERR',e))
        await pg.route('**/v.html',lambda r: r.fulfill(body=HTML,content_type='text/html')); await pg.goto(f'http://127.0.0.1:{port}/v.html'); await pg.wait_for_function('window.ready')
        s=await pg.evaluate(f"window.go('{name}',(m)=>({views}),[{opt}])"); await pg.set_viewport_size({'width':s[0],'height':s[1]}); await pg.screenshot(path=out); await b.close()
asyncio.run(main())
