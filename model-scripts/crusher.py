from kit import *
# The crusher hall. x: 0 at the front wall, growing towards the back. z: along the building, seven bays of 15 m. Everything that moves is its own node.
reset(wall=(0x5a6472, .25, .6, {}), wall2=(0x39414d, .3, .55, {}), slab=(0x7e8083, 0, .92, {}), slab2=(0x5f6266, 0, .95, {}), haz=(0xf2b71f, .1, .5, {}), lampw=(0xfff3d6, 0, .4, {'e': 1.0}), beacon=(0xff9a1f, 0, .3, {'e': .9}), btng=(0x27c46b, 0, .35, {'e': .5}), btnr=(0xe03838, 0, .35, {'e': .5}), btny=(0xffc83a, 0, .35, {'e': .5}), hyd=(0xb3372e, .2, .4, {}), plate=(0x6d747e, .75, .42, {}), belt=(0x1c1e22, 0, .9, {}))
H, D, ZE, BAYS = 20, 54, 58, [(i - 3) * 15 for i in range(7)]
def bx(x0, x1, y0, y1, z0, z1, mat, nd='root', r=0.0, seg=1): return box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), mat, nd, r, seg=seg)
def I(a, b, w=.4, mat='wall2', nd='root', t=.07):            # an I-beam between two points along x, y or z
    a, b = np.array(a, float), np.array(b, float); d = b - a; ax = int(np.argmax(abs(d))); lo, hi = np.minimum(a, b), np.maximum(a, b); L = [(0, 0)]
    u, v = [(2, 1), (0, 2), (0, 1)][ax]
    for (cu, cv, su, sv) in ((0, w / 2 - t / 2, w, t), (0, -w / 2 + t / 2, w, t), (0, 0, t, w - 2 * t)):
        l, h = lo.copy(), hi.copy(); l[u] += cu - su / 2; h[u] += cu + su / 2; l[v] += cv - sv / 2; h[v] += cv + sv / 2; bx(l[0], h[0], l[1], h[1], l[2], h[2], mat, nd)
def stripes(x0, x1, y0, y1, z0, z1, n, ax, nd='root', mats=('haz', 'black')):
    for i in range(n):
        a, b = i / n, (i + 1) / n; p = [x0, x1, y0, y1, z0, z1]; k = 'xyz'.index(ax) * 2; lo, hi = p[k], p[k + 1]; p[k], p[k + 1] = lo + (hi - lo) * a, lo + (hi - lo) * b; bx(*p, mats[i % 2], nd)
def rail(P, nd='root', h=1.05, step=2.0, mat='haz'):
    P = [np.array(p, float) for p in P]; up = np.array([0, h, 0]); tube([tuple(p + up) for p in P], .035, mat, nd, 6); tube([tuple(p + up * .5) for p in P], .025, mat, nd, 6)
    for a, b in zip(P[:-1], P[1:]):
        n = max(1, round(np.linalg.norm(b - a) / step)); [tube([tuple(a + (b - a) * i / n), tuple(a + (b - a) * i / n + up)], .032, mat, nd, 6) for i in range(n + 1)]
def piston(nd, c, r, L, mat='chrome', axis='y'): node(nd, c); cyl(tuple(np.array(c) + np.array({'y': (0, .5, 0), 'z': (0, 0, .5), 'x': (.5, 0, 0)}[axis])), r, 1.0, mat, axis, nd, 28)      # one metre long: the game stretches it
# ---------- slab and yard ----------
bx(-24, D + 3, -.6, .04, -ZE - 3, ZE + 3, 'slab')
for z in BAYS: bx(-20, 17, .04, .046, z - 6.3, z - 6.1, 'haz'); bx(-20, 17, .04, .046, z + 6.1, z + 6.3, 'haz'); [bx(-18 + i * 4, -16.6 + i * 4, .04, .046, z - .1, z + .1, 'white') for i in range(5)]
for x in (0.0, 18, 36): bx(x, x + .06, .04, .044, -ZE, ZE, 'slab2')
# ---------- shell: columns, ribbed walls, big doors, glass ----------
def ribbed(x0, x1, y0, y1, z0, z1, ax):                      # corrugated steel: a flat skin with raised ribs outside
    bx(x0, x1, y0, y1, z0, z1, 'wall'); n = int((z1 - z0 if ax == 'z' else x1 - x0) / .75)
    for i in range(n): q = (i + .5) * .75; (bx(x0 - .06, x0, y0, y1, z0 + q - .12, z0 + q + .12, 'wall') if ax == 'z' else [bx(x0 + q - .12, x0 + q + .12, y0, y1, zz - .06 if zz < 0 else zz, zz if zz < 0 else zz + .06, 'wall') for zz in ((z0 if z0 < 0 else z1),)])
ED = [-ZE] + [v for z in BAYS for v in (z - 6.25, z + 6.25)] + [ZE]
for a, b in zip(ED[::2], ED[1::2]): ribbed(0, .3, 0, 10.6, a, b, 'z'); bx(-.35, .35, 0, H, (a + b) / 2 - .3 if b - a < 4 else (a + 1.2 if a < 0 else b - 1.8), (a + b) / 2 + .3 if b - a < 4 else (a + 1.8 if a < 0 else b - 1.2), 'wall2', r=.02)
ribbed(0, .3, 10.6, 11.6, -ZE, ZE, 'z'); ribbed(0, .3, 17.4, H, -ZE, ZE, 'z')
for a, b in zip([-ZE] + [z + 6 for z in BAYS], [z - 6 for z in BAYS] + [ZE]): bx(0, .3, 11.6, 17.4, a, b, 'wall')
for i, z in enumerate(BAYS):
    bx(.12, .18, 11.6, 17.4, z - 6, z + 6, 'glass'); [bx(.05, .25, 11.6, 17.4, z + q - .06, z + q + .06, 'wall2') for q in (-6, -3, 0, 3, 6)]; [bx(.05, .25, y - .06, y + .06, z - 6, z + 6, 'wall2') for y in (11.6, 14.5, 17.4)]
    stripes(-.42, -.3, 0, 10.2, z - 6.55, z - 6.25, 17, 'y'); stripes(-.42, -.3, 0, 10.2, z + 6.25, z + 6.55, 17, 'y'); stripes(-.42, -.3, 10.0, 10.4, z - 6.55, z + 6.55, 21, 'z')
    cyl((-.1, 10.95, z), .55, 12.9, 'grey', 'z', seg=20); [bx(-.75, .5, 10.3, 11.6, z + q * 6.6 - .1, z + q * 6.6 + .1, 'wall2', r=.02) for q in (1, -1)]; bx(-.13, -.05, 10.0, 10.9, z - 6.2, z + 6.2, 'grey')
    for q in (-6.9, 6.9): cyl((-1.0, .55, z + q), .16, 1.1, 'haz', seg=14, bevel=.04); cyl((-1.0, .8, z + q), .165, .2, 'black', seg=14)
ribbed(D - .3, D, 0, H, -ZE, ZE, 'z').move((0, 0, 0)) if False else bx(D - .3, D, 0, 11, -ZE, ZE, 'wall'); bx(D - .3, D, 17, H, -ZE, ZE, 'wall'); bx(D - .18, D - .12, 11, 17, -ZE, ZE, 'glass')
[bx(D - .34, D + .06, 11, 17, z - .1, z + .1, 'wall2') for z in np.arange(-ZE, ZE + .1, 5.8)]; bx(D - .3, D + .02, 13.9, 14.1, -ZE, ZE, 'wall2')
for s in (1, -1):
    z = s * ZE; bx(0, D, 0, 3, z - .15, z + .15, 'wall'); bx(0, D, 12, H, z - .15, z + .15, 'wall'); bx(0, D, 3, 12, z - .03, z + .03, 'glass'); [bx(x - .12, x + .12, 0, H, z - .22, z + .22, 'wall2') for x in np.linspace(.2, D - .2, 10)]; [bx(0, D, y - .1, y + .1, z - .18, z + .18, 'wall2') for y in (3, 7.5, 12)]
# roof: trusses, skylights, a yellow overhead crane
for z in np.linspace(-ZE + .5, ZE - .5, 9):
    I((0, H - .4, z), (D, H - .4, z), .5); I((0, H - 2.4, z), (D, H - 2.4, z), .3); [tube([(i * D / 12, H - 2.4, z), ((i + .5) * D / 12, H - .5, z), ((i + 1) * D / 12, H - 2.4, z)], .07, 'wall2', seg=6) for i in range(12)]; [bx(x - .25, x + .25, 0, H, z - .25, z + .25, 'wall2') for x in (D - .7,)]
node('roof', (0, H, 0))
for i in range(6): a = i * 9; bx(a, a + 6.4, H, H + .25, -ZE - .4, ZE + .4, 'wall2', 'roof'); bx(a + 6.4, a + 9, H + .06, H + .12, -ZE - .2, ZE + .2, 'glass', 'roof'); [bx(a + 6.4, a + 9, H, H + .16, z - .06, z + .06, 'wall2', 'roof') for z in np.arange(-ZE, ZE + 1, 5.8)]
for x in (8, 46): [bx(x - .25, x + .25, H - 3.1, H - 3.0, z - 1.1, z + 1.1, 'lampw') for z in BAYS]; [bx(x - .32, x + .32, H - 3.0, H - 2.85, z - 1.2, z + 1.2, 'wall2') for z in BAYS]
node('gantry', (0, 16.2, 22)); [bx(1, D - 1.5, 15.7, 16.7, 22 + q - .25, 22 + q + .25, 'haz', 'gantry', r=.03) for q in (-1, 1)]; bx(22, 25, 16.7, 17.4, 20.8, 23.2, 'wall2', 'gantry', r=.05); tube([(23.5, 16.7, 22), (23.5, 13.4, 22)], .05, 'black', 'gantry', 6); bx(23.2, 23.8, 12.6, 13.4, 21.8, 22.2, 'haz', 'gantry', r=.06); [bx(x, x + .5, 15.2, 15.7, -ZE + .5, ZE - .5, 'wall2') for x in (.6, D - 1.4)]
# outside: dust ducts, silo, exhaust stacks
for z in (-37.5, 7.5, 37.5): cyl((D + 1.6, 11.5, z), 1.1, 23, 'grey', seg=24, bevel=.06); [cyl((D + 1.6, y, z), 1.18, .25, 'wall2', seg=24) for y in (4, 11, 18, 22.8)]; tube([(D - .2, 8.6, z), (D + 1.6, 8.6, z)], .6, 'grey', seg=16)
# ---------- walls between the bays: windows below, a walkway on top. A gallery joins them along the back ----------
GY = 8.2
for z in [b + 7.5 for b in BAYS[:-1]]:
    bx(18, 47.5, 0, 1.1, z - .18, z + .18, 'wall2', r=.02); bx(18, 47.5, 7.2, GY - .1, z - .18, z + .18, 'wall2'); bx(18, 47.5, 1.1, 7.2, z - .03, z + .03, 'glass'); [bx(x - .14, x + .14, 0, GY - .1, z - .2, z + .2, 'wall2') for x in np.linspace(18.14, 47.36, 8)]; bx(18, 47.5, 4.1, 4.25, z - .1, z + .1, 'wall2')
    bx(18, 48.2, GY - .1, GY, z - 1.0, z + 1.0, 'deck'); [bx(18, 48.2, GY - .22, GY - .1, z + q - .05, z + q + .05, 'haz') for q in (-1, 1)]; rail([(48.1, GY, z - .95), (18.05, GY, z - .95), (18.05, GY, z + .95), (48.1, GY, z + .95)])
bx(48.2, 52.4, GY - .12, GY, -57, 57, 'deck'); bx(48.2, 48.35, GY - .5, GY - .1, -57, 57, 'haz'); [bx(48.3, D - .4, GY - .45, GY - .12, z - .12, z + .12, 'wall2') for z in np.arange(-56, 57, 5.6)]; [bx(48.3, 48.6, 0, GY - .12, z - .15, z + .15, 'wall2') for z in [-53] + [b + 7.5 for b in BAYS[:-1]] + [53]]
ez = [-57] + [v for b in BAYS[:-1] for v in (b + 6.55, b + 8.45)] + [57]
for a, b in zip(ez[::2], ez[1::2]): rail([(48.25, GY, a), (48.25, GY, b)]); bx(48.23, 48.27, GY + .1, GY + .95, a + .1, b - .1, 'glass')
rail([(52.35, GY, -57), (52.35, GY, 57)])
for s in (1, -1):                                            # stairs at both ends
    z0, z1 = s * 54.2, s * 56.6; [prism([(z, 0) for z in ()], 'x', 0, 1, 'deck') for _ in ()]
    for q in (z0, z1): loft([[(24, 0, q - .05), (24.6, 0, q - .05), (24.6, 0, q + .05), (24, 0, q + .05)], [(39.8, GY - .1, q - .05), (40.4, GY - .1, q - .05), (40.4, GY - .1, q + .05), (39.8, GY - .1, q + .05)]], 'haz')
    for i in range(41): x = 24.2 + i * .39; y = (i + 1) * GY / 41.5; bx(x, x + .36, y - .05, y, min(z0, z1), max(z0, z1), 'deck')
    [rail([(24.2, 0, q), (40.2, GY, q)], step=2.2) for q in (z0, z1)]; bx(40.2, 48.3, GY - .12, GY, min(z0, z1) - .1, max(z0, z1) + .1, 'deck'); rail([(40.3, GY, z0), (48.2, GY, z0)]); rail([(40.3, GY, z1), (48.2, GY, z1)]); [bx(x - .12, x + .12, 0, GY - .12, z0 - .12, z0 + .12, 'wall2') for x in (40.4, 46)]
# ---------- control desks and warning lights ----------
for i, z in enumerate(BAYS):
    c = z + 5.6; bx(15.2, 16.1, .04, 1.0, c - .8, c + .8, 'wall2', r=.05, seg=2); prism([(c, 0)] * 0 or [(15.0, 1.0), (16.2, 1.0), (16.2, 1.42), (15.95, 1.45), (15.0, 1.08)], 'z', c - .85, c + .85, 'greyplastic').bevel(.02, 1); bx(15.98, 16.12, 1.4, 2.3, c - .75, c + .75, 'trim', r=.04)
    [bx(15.4 + q, 15.9 + q, .046, .05, c - .8, c + .8, 'haz') for q in (-1.2,)]
    for k, dz, m in (('go', .52, 'btng'), ('up', 0, 'btny'), ('stop', -.52, 'btnr')):
        n = node(f'btn_{k}_{i}', (15.42, 1.265, c + dz)); cyl((15.42, 1.225, c + dz), .17, .06, 'trim', seg=20, nd='root').rot('z', 21, (15.42, 1.225, c + dz)); cyl((15.42, 1.275, c + dz), .125, .08, m, nd=n, seg=20, bevel=.02).rot('z', 21, (15.42, 1.225, c + dz))
    for q in (-6.9, 6.9): n = node(f'beacon_{i}_{0 if q < 0 else 1}', (18.1, GY + 1.5 if abs(z + q) < 53 else 6.0, z + q)); y = NODES[n][0][1]; cyl((18.1, y - .16, z + q), .2, .12, 'trim', seg=16); cyl((18.1, y + .05, z + q), .15, .3, 'beacon', nd=n, seg=16, bevel=.04); bx(18.02, 18.18, y - .1, y + .22, z + q - .02, z + q + .02, 'chrome', n); tube([(18.1, y - .16, z + q), (18.1, y - 1.6, z + q)], .04, 'wall2', seg=6)
def frame4(cx, cz, hx, hz, r, top, mat='haz'): [(cyl((cx + a * hx, top / 2, cz + b * hz), r, top, mat, seg=24), cyl((cx + a * hx, .25, cz + b * hz), r + .28, .5, 'wall2', seg=24, bevel=.06), [cyl((cx + a * hx, y, cz + b * hz), r + .07, .3, 'wall2', seg=24) for y in (top * .35, top * .7)]) for a in (1, -1) for b in (1, -1)]
def bed(cx, cz, hx, hz, y=.14, mat='plate'): prism([(cx - hx - .9, .03), (cx + hx + .9, .03), (cx + hx, y), (cx - hx, y)], 'z', cz - hz, cz + hz, mat); stripes(cx - hx, cx + hx, y, y + .006, cz - hz, cz - hz + .3, 26, 'x'); stripes(cx - hx, cx + hx, y, y + .006, cz + hz - .3, cz + hz, 26, 'x'); [bx(cx - hx + .1, cx + hx - .1, y, y + .012, q - .05, q + .05, 'dgrey') for q in np.arange(cz - hz + .8, cz + hz - .5, .8)]
X = 32
# ---------- 0: hydraulic press, big enough for the BELAZ ----------
z = BAYS[0]; bed(X, z, 7.4, 5.9); frame4(X, z, 7.9, 6.55, .42, 15.4)
bx(X - 8.6, X + 8.6, 12.2, 14.6, z - 6.9, z + 6.9, 'haz', r=.2, seg=2); [bx(X - 8.7, X + 8.7, 12.7, 14.1, z + q - .12, z + q + .12, 'wall2', r=.03) for q in (-4.6, 0, 4.6)]; [cyl((X + q, 15.6, z), 1.25, 2.4, 'hyd', seg=32, bevel=.12) for q in (-3.8, 3.8)]; [cyl((X + q, 16.9, z), .5, .4, 'wall2', seg=20, bevel=.05) for q in (-3.8, 3.8)]
node('press', (X, 9.6, z)); n = 'press'; bx(X - 7.2, X + 7.2, 9.6, 10.25, z - 5.8, z + 5.8, 'plate', n, r=.05); bx(X - 6.6, X + 6.6, 10.25, 11.2, z - 5.2, z + 5.2, 'haz', n, r=.12, seg=2); [bx(X + q - .14, X + q + .14, 10.25, 11.5, z - 5.5, z + 5.5, 'wall2', n, r=.03) for q in (-6, -2, 2, 6)]; stripes(X - 7.23, X - 7.2, 9.7, 10.2, z - 5.8, z + 5.8, 18, 'z', n); [bx(X + a * 7.9 - .75, X + a * 7.9 + .75, 10.0, 10.8, z + b * 6.55 - .75, z + b * 6.55 + .75, 'wall2', n, r=.1) for a in (1, -1) for b in (1, -1)]
for k, q in enumerate((-3.8, 3.8)): piston(f'press_rod_{k}', (X + q, 11.0, z), .72, 1); cyl((X + q, 11.15, z), .95, .3, 'wall2', nd='press', seg=28, bevel=.05)
# ---------- 1: compactor: sides, lid and end wall close in and make a cube ----------
z = BAYS[1]; bed(33, z, 6.3, 5.0); bx(40.3, 41.6, 0, 5.2, z - 6.2, z + 6.2, 'haz', r=.12, seg=2)
for s, k in ((1, 'L'), (-1, 'R')):
    n = node('comp_' + k, (33, .2, z + s * 4.6)); bx(26.2, 39.8, .16, 3.6, z + s * 4.6, z + s * 5.2, 'plate', n, r=.04); [bx(q - .15, q + .15, .3, 3.5, z + s * 5.2, z + s * 5.6, 'haz', n, r=.04) for q in np.linspace(27.2, 38.8, 6)]; bx(26.2, 39.8, 1.7, 2.1, z + s * 5.2, z + s * 5.5, 'haz', n, r=.04)
    [(cyl((q, 1.9, z + s * 6.75), .42, .9, 'hyd', 'z', seg=22, bevel=.05), piston(f'comp_rod_{k}{j}', (q, 1.9, z + s * 5.5), .24, 1, axis='z')) for j, q in enumerate((29, 33, 37))]
n = node('comp_lid', (33, 6.6, z)); bx(26.4, 39.7, 6.6, 7.1, z - 4.5, z + 4.5, 'plate', n, r=.05); [bx(26.6, 39.5, 7.1, 7.5, z + q - .15, z + q + .15, 'haz', n, r=.04) for q in (-3.6, -1.2, 1.2, 3.6)]
[I((q, 0, z + s * 6.9), (q, 10.8, z + s * 6.9), .5, 'haz') for q in (28.5, 37.5) for s in (1, -1)]; [I((q, 10.8, z - 7.1), (q, 10.8, z + 7.1), .7, 'haz') for q in (28.5, 37.5)]
for j, q in enumerate((28.5, 37.5)): cyl((q, 9.6, z), .55, 1.9, 'hyd', seg=24, bevel=.06); piston(f'comp_rod_T{j}', (q, 7.4, z), .3, 1)
n = node('comp_back', (39.8, .2, z)); bx(39.8, 40.2, .16, 3.4, z - 4.4, z + 4.4, 'plate', n, r=.03); [(piston(f'comp_rod_B{j}', (40.2, 1.7, z + q), .26, 1, axis='x'), cyl((42.4, 1.7, z + q), .45, 1.8, 'hyd', 'x', seg=22, bevel=.05)) for j, q in enumerate((-1.6, 1.6))]
n = node('comp_gate', (26, -2.6, z)); bx(25.7, 26.1, -2.6, .02, z - 4.5, z + 4.5, 'plate', n, r=.03); stripes(25.66, 25.7, -.5, 0, z - 4.5, z + 4.5, 15, 'z', n)
# ---------- 2: shredder: drive up the ramp and drop in ----------
z = BAYS[2]; DY = 3.4
prism([(16.8, .03), (27.4, DY), (28.4, DY), (28.4, .03)], 'z', z - 3.4, z + 3.4, 'plate'); [bx(17.2 + i * .62, 17.28 + i * .62, .15 + i * .1967, .19 + i * .1967, z - 3.3, z + 3.3, 'haz') for i in range(17)]
for s in (1, -1): loft([[(16.8, .03, z + s * 3.4 - .08), (16.8, .3, z + s * 3.4 - .08), (16.8, .3, z + s * 3.4 + .08), (16.8, .03, z + s * 3.4 + .08)], [(27.4, DY, z + s * 3.4 - .08), (27.4, DY + .3, z + s * 3.4 - .08), (27.4, DY + .3, z + s * 3.4 + .08), (27.4, DY, z + s * 3.4 + .08)]], 'haz')
for s in (1, -1): bx(27.4, 38.0, 1.1, 6.2, z + s * 3.3, z + s * 3.75, 'haz', r=.06); [bx(q - .15, q + .15, 0, 6.3, z + s * 3.75, z + s * 4.1, 'wall2', r=.03) for q in (28.2, 31, 34, 37.6)]; cyl((31.1, 2.2, z + s * 4.6), .75, 1.0, 'hyd', 'z', seg=24, bevel=.08); cyl((34.3, 2.2, z + s * 4.6), .75, 1.0, 'hyd', 'z', seg=24, bevel=.08); bx(30.2, 35.2, .1, 1.5, z + s * 4.2, z + s * 5.3, 'wall2', r=.06)
bx(37.6, 38.05, 1.1, 6.6, z - 3.75, z + 3.75, 'haz', r=.05); stripes(27.38, 38.05, 6.2, 6.32, z - 3.8, z - 3.7, 17, 'x'); stripes(27.38, 38.05, 6.2, 6.32, z + 3.7, z + 3.8, 17, 'x')
for k, x in enumerate((31.1, 34.3)):
    n = node(f'shaft_{k}', (x, 2.2, z)); cyl((x, 2.2, z), .62, 6.6, 'steel', 'z', n, 24)
    for i in range(13):
        q = z - 3.0 + i * .5 + (.12 if k else -.12); cyl((x, 2.2, q), 1.12, .24, 'darksteel', 'z', n, 20)
        for a in range(3): t = a * 120 + i * 37; P = prism([(-.1, 1.02), (.34, 1.02), (.46, 1.5), (.28, 1.52), (-.04, 1.2)], 'z', -.12, .12, 'steel', n); P.rot('z', t if k == 0 else -t); (P.flip() if k else P); P.move((x, 2.2, q))
bx(28.4, 37.6, .04, .3, z - 3.2, z + 3.2, 'belt'); prism([(37.4, .3), (47.0, 2.2), (47.0, 2.0), (37.4, .06)], 'z', z - 1.8, z + 1.8, 'belt'); [loft([[(37.4, .06, z + s * 1.9 - .06), (37.4, .7, z + s * 1.9 - .06), (37.4, .7, z + s * 1.9 + .06), (37.4, .06, z + s * 1.9 + .06)], [(47, 2.0, z + s * 1.9 - .06), (47, 2.6, z + s * 1.9 - .06), (47, 2.6, z + s * 1.9 + .06), (47, 2.0, z + s * 1.9 + .06)]], 'haz') for s in (1, -1)]
[bx(50.6, 53.2, .04, 2.0, z - 2.2 + 0, z + 2.2, 'wall2', r=.05).cut(bx(50.8, 53.0, .3, 2.4, z - 2.0, z + 2.0, 'black'))]
# ---------- 3: vertical crusher: two platforms that meet ----------
z = BAYS[3]
for a in (1, -1):
    for b in (1, -1):
        cx, cz = X + a * 7.6, z + b * 6.45; [bx(cx + p * .45 - .11, cx + p * .45 + .11, 0, 17.2, cz + q * .45 - .11, cz + q * .45 + .11, 'haz') for p in (1, -1) for q in (1, -1)]
        for i in range(9): y = .4 + i * 1.85; [tube([(cx + p0 * .45, y, cz + q0 * .45), (cx + p1 * .45, y + 1.85, cz + q1 * .45)], .055, 'haz', seg=5) for (p0, q0, p1, q1) in ((1, 1, 1, -1), (-1, -1, -1, 1), (1, -1, -1, -1), (-1, 1, 1, 1))]
bx(X - 8.4, X + 8.4, 16.0, 17.6, z - 7.1, z + 7.1, 'wall2', r=.12, seg=2); stripes(X - 8.44, X - 8.4, 16.2, 17.0, z - 7.0, z + 7.0, 20, 'z')
def jaw(n, y, up):
    s = 1 if up else -1; bx(X - 6.6, X + 6.6, y, y + s * .9, z - 5.5, z + 5.5, 'hyd', n, r=.08); bx(X - 6.7, X + 6.7, y, y + s * .3, z - 5.6, z + 5.6, 'plate', n, r=.03)
    [bx(X - 6.5, X + 6.5, y, y - s * .07, z + q - .12, z + q + .12, 'steel', n, r=.0) for q in np.arange(-5.1, 5.2, .68)]; [bx(X + a * 7.6 - .9, X + a * 7.6 + .9, y + s * .25, y + s * .85, z + b * 6.0 - .5, z + b * 6.0 + .5, 'wall2', n, r=.05) for a in (1, -1) for b in (1, -1)]
node('vtop', (X, 9.8, z)); jaw('vtop', 9.8, True); node('vlow', (X, .1, z)); jaw('vlow', .1, False)
for k, q in enumerate((-4, 0, 4)): piston(f'v_rod_{k}', (X + q, 10.7, z), .5, 1); cyl((X + q, 15.6, z), .95, 1.6, 'grey', seg=26, bevel=.08)
for k, q in enumerate((-4, 4)): piston(f'v_low_{k}', (X + q, -.9, z), .6, 1)
# ---------- 4: roller crusher: a belt pulls things through two pairs of rollers ----------
z = BAYS[4]; BY = .5
prism([(14.6, .03), (18.6, BY), (18.6, .03)], 'z', z - 3.6, z + 3.6, 'plate'); bx(18.6, 47.4, .03, BY - .02, z - 3.6, z + 3.6, 'belt'); [bx(18.6, 47.4, .03, BY + .14, z + s * 3.6 - .14, z + s * 3.6 + .14, 'haz', r=.02) for s in (1, -1)]
n = node('belt', (18.6, BY, z)); [bx(18.6 + i * .6, 18.68 + i * .6, BY - .02, BY + .015, z - 3.4, z + 3.4, 'dgrey', n) for i in range(47)]
for k, (x, gap, r) in enumerate(((28.2, 1.05, 1.7), (36.2, .34, 1.7))):
    for u in (1, 0):
        y = BY + gap + r if u else BY - r + .02; n = node(f'roll_{k}{"u" if u else "d"}', (x, y, z)); cyl((x, y, z), r - .05, 7.0, 'steel', 'z', n, 40)
        [box((x, y + r - .04, z), (.16, .1, 6.9), 'plate', n, .02, seg=1).rot('z', a * 360 / 18, (x, y, z)) for a in range(18)]; cyl((x, y, z), .5, 8.6, 'darksteel', 'z', n, 20)
    for s in (1, -1): bx(x - 1.3, x + 1.3, .03, BY + gap + 2 * r + .9, z + s * 3.85, z + s * 4.6, 'haz', r=.1, seg=2); cyl((x, BY + gap + r, z + s * 4.75), .8, .3, 'wall2', 'z', seg=24, bevel=.05); cyl((x, BY + gap + r, z + s * 5.4), .55, 1.1, 'hyd', 'z', seg=22, bevel=.06)
    bx(x - 1.3, x + 1.3, BY + gap + 2 * r + .9, BY + gap + 2 * r + 1.6, z - 4.6, z + 4.6, 'wall2', r=.08); stripes(x - 1.34, x - 1.3, BY + gap + 2 * r + 1.0, BY + gap + 2 * r + 1.5, z - 4.6, z + 4.6, 15, 'z')
# ---------- 5: hammer ----------
z = BAYS[5]; bed(X, z, 4.2, 4.4, .16); frame4(X, z, 3.0, 5.6, .38, 14.6); bx(X - 3.8, X + 3.8, 13.0, 15.0, z - 6.4, z + 6.4, 'haz', r=.16, seg=2); cyl((X, 15.6, z), .8, 1.4, 'hyd', seg=28, bevel=.08)
n = node('hammer', (X, 7.4, z)); loft([[(X + a * 1.9, 7.4, z + b * 2.2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(X + a * 2.1, 7.9, z + b * 2.4) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(X + a * 2.1, 10.4, z + b * 2.4) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(X + a * 1.5, 11.0, z + b * 1.7) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]], 'darksteel', n).bevel(.08, 2)
bx(X - 2.15, X + 2.15, 9.0, 9.4, z - 2.45, z + 2.45, 'haz', n, r=.03); [bx(X + a * 3.0 - .6, X + a * 3.0 + .6, 9.2, 10.1, z + b * 5.6 - .6, z + b * 5.6 + .6, 'wall2', n, r=.08) for a in (1, -1) for b in (1, -1)]; [bx(X - 3.0, X + 3.0, 9.4, 9.9, z + b * 3.9 - 1.6, z + b * 3.9 + 1.6, 'wall2', n, r=.05) for b in (1, -1)]; piston('ham_rod', (X, 11.0, z), .42, 1)
# ---------- 6: flattener ----------
z = BAYS[6]; bed(X, z, 6.4, 4.6); n = node('flat', (X, 4.8, z)); bx(X - 6.2, X + 6.2, 4.8, 5.25, z - 4.5, z + 4.5, 'plate', n, r=.04); [bx(X - 6.0, X + 6.0, 5.25, 5.75, z + q - .2, z + q + .2, 'blue', n, r=.04) for q in (-3.6, -1.2, 1.2, 3.6)]; [bx(X + q - .2, X + q + .2, 5.25, 5.7, z - 4.3, z + 4.3, 'blue', n, r=.04) for q in (-5.4, 0, 5.4)]
for k, (a, b) in enumerate(((1, 1), (1, -1), (-1, 1), (-1, -1))): cx, cz = X + a * 5.4, z + b * 5.6; bx(cx - .6, cx + .6, 0, 7.6, cz - .5, cz + .5, 'blue', r=.08, seg=2); cyl((cx, 7.0, cz - b * 1.1), .42, 1.5, 'hyd', seg=22, bevel=.05); piston(f'flat_rod_{k}', (cx, 5.6, cz - b * 1.1), .26, 1); bx(cx - .5, cx + .5, 7.4, 8.0, cz - b * 1.7, cz + b * .5, 'blue', r=.05)
bx(X - 6.0, X + 6.0, 7.5, 8.0, z - 6.1, z - 5.1, 'blue', r=.06); bx(X - 6.0, X + 6.0, 7.5, 8.0, z + 5.1, z + 6.1, 'blue', r=.06)
import time; print(len(OBJ), "pieces", time.process_time()); finish("crusher", 2048, 4.0, samples=16, quality=78)
