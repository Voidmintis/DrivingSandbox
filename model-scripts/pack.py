# copies the finished models into the game folder
import json
O='/home/claude/models/out/'; G='/home/claude/game2/'; L=lambda n: open(O+n+'.json').read()
for n in ('truck','devel','ssc','crane','plane'): open(G+n+'-data.js','w').write(f'window.{n.upper()}_DATA={L(n)};')
open(G+'shuttle-data.js','w').write(f'window.SHUTTLE_DATA={{"ship":{L("shuttle")},"rocket":{L("rocket")}}};')
open(G+'props-data.js','w').write(f'window.PROPS_DATA={L("props")};window.THUMBS={L("thumbs")};')
import os
for n in ('belaz','crusher','cl1201','clin'):
    if os.path.exists(O+n+'.json'): open(G+n+'-data.js','w').write(f'window.{n.upper()}_DATA={L(n)};')
if os.path.exists(O+'person.json'): open(G+'person-data.js','w').write(f'window.PERSON_DATA={L("person")};')
