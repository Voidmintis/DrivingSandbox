from kit import *
reset(paint=(0xf2b01c, .1, .42, {}))
def bar(a, b, r, m='paint', nd='root'): tube([a, b], r * 1.35, m, nd, 4)
def truss(P0, P1, w, h, n, r, nd, tri=True, m='paint'):          # a boom along X: two bottom chords and one top chord, laced together
    x0, x1 = P0[0], P1[0]; y = P0[1]; C = [(y, w / 2), (y, -w / 2), (y + h, 0)]; [bar((x0, a, b), (x1, a, b), r, m, nd) for a, b in C]; d = (x1 - x0) / n
    for i in range(n):
        a, b = x0 + i * d, x0 + (i + 1) * d; c = (a + b) / 2
        for q in (w / 2, -w / 2): bar((a, y, q), (c, y + h, 0), r * .55, m, nd); bar((c, y + h, 0), (b, y, q), r * .55, m, nd)
        bar((a, y, w / 2), (a, y, -w / 2), r * .55, m, nd); bar((a, y, w / 2), (b, y, -w / 2), r * .45, m, nd)
    bar((x1, y, w / 2), (x1, y, -w / 2), r * .7, m, nd)
# base and mast
prism(rrect(6.4, 6.4, .5, 3), 'y', -.2, .85, 'concrete').bevel(.05, 2)
for sx in (1, -1):
    for sz in (1, -1): box((sx * .95, 1.0, sz * .95), (.6, .3, .6), 'darksteel', r=.03); bar((sx * .95, .9, sz * .95), (sx * .95, 35, sz * .95), .1); [cyl((sx * .95 + a, 1.17, sz * .95 + b), .045, .1, 'steel', 'y', seg=6) for a in (-.2, .2) for b in (-.2, .2)]
N = 14; H = 34 / N
for i in range(N):
    y = 1 + i * H; c = [(.95, .95), (-.95, .95), (-.95, -.95), (.95, -.95)]
    for j in range(4):
        a, b = c[j], c[(j + 1) % 4]; bar((a[0], y + H, a[1]), (b[0], y + H, b[1]), .055); s = (i + j) % 2; p, q = (a, b) if s else (b, a); bar((p[0], y, p[1]), (q[0], y + H, q[1]), .05)
    if i % 2: [box((sx * .95, y, sz * .95), (.26, .3, .26), 'paint', r=.02, seg=1) for sx in (1, -1) for sz in (1, -1)]
[bar((x, 1, -.6), (x, 35, -.6), .022, 'steel') for x in (-.2, .2)]; [bar((-.2, y, -.6), (.2, y, -.6), .012, 'steel') for y in np.arange(1.3, 35, .4)]
# the slewing ring and everything that turns
cyl((0, 35.15, 0), 1.35, .3, 'darksteel', 'y', seg=36, bevel=.04); u = node('upper', (0, 0, 0)); cyl((0, 35.5, 0), 1.45, .4, 'steel', 'y', u, 36, bevel=.05); [cyl((math.cos(a) * 1.3, 35.74, math.sin(a) * 1.3), .045, .1, 'chrome', 'y', u, 6) for a in np.linspace(0, 2 * pi, 20, endpoint=False)]
box((0, 36.3, 0), (2.0, 1.3, 2.0), 'paint', u, .06, taper=(.9, .9)); [bar((x, 36.8, z), (x * .9, 41.0, z * .9), .1, 'paint', u) for x in (.85, -.85) for z in (.85, -.85)]; [bar((a, y, b), (c, y + 1.4, d), .05, 'paint', u) for y in (36.9, 38.3, 39.6) for a, b, c, d in ((.85, .85, -.85, .85), (-.85, -.85, .85, -.85), (-.85, .85, -.85, -.85), (.85, -.85, .85, .85))]
[bar((x, 41, z), (0, 47.2, z * .25), .09, 'paint', u) for x in (.77, -.77) for z in (.77, -.77)]; [bar((-.77 * k, 41 + 6.2 * (1 - k), .77 * (k * .75 + .25)), (.77 * k, 41 + 6.2 * (1 - k), .77 * (k * .75 + .25) * s), .04, 'paint', u) for k in (.75, .5, .25) for s in (1, -1)]; box((0, 47.2, 0), (.4, .4, .6), 'paint', u, .05); cyl((0, 47.75, 0), .09, .3, 'red', 'y', u, 14, bevel=.03)
truss((.8, 40.55, 0), (30.5, 40.55, 0), 1.3, 1.35, 15, .085, u); truss((-.8, 40.55, 0), (-12.5, 40.55, 0), 1.5, .9, 6, .085, u)
for x in (10.5, 24.0): bar((0, 47.2, 0), (x, 41.9, 0), .045, 'steel', u)
bar((0, 47.2, 0), (-11.6, 41.45, 0), .055, 'steel', u); box((-6.4, 40.62, 0), (11.2, .05, 1.35), 'darksteel', u); [bar((x, 40.6, s * .78), (x, 41.6, s * .78), .022, 'yellow', u) for x in np.arange(-12.2, -1, 1.55) for s in (1, -1)]; [bar((-12.2, y, s * .78), (-1.2, y, s * .78), .02, 'yellow', u) for y in (41.1, 41.6) for s in (1, -1)]
for i in range(4): box((-9.6 - i * .78, 39.75, 0), (.68, 2.6, 1.7), 'concrete', u, .05); box((-9.6 - i * .78, 41.1, 0), (.3, .16, .5), 'darksteel', u, .02)
box((-12.95, 39.75, 0), (.02, .9, 1.4), 'pink', u); box((-4.6, 41.25, 0), (2.0, 1.2, 1.15), 'dgrey', u, .06); cyl((-6.8, 41.1, 0), .42, 1.1, 'steel', 'z', u, 24, bevel=.02); [cyl((-6.8, 41.1, s * .58), .55, .06, 'darksteel', 'z', u, 24) for s in (1, -1)]; [box((-4.6 + i * .3, 41.25, .585), (.18, .8, .02), 'black', u) for i in range(-2, 3)]; box((30.6, 40.9, 0), (.2, .8, 1.4), 'red', u, .03)
# the driver's cab
cx, cy, cz = 1.0, 37.55, 1.9; cp = [(-.95, -1.0), (.75, -1.0), (1.15, -.45), (1.15, .5), (.85, 1.0), (-.95, 1.0)]; sol = prism([(x + cx, y + cy) for x, y in cp], 'z', cz - .75, cz + .75, 'white', u); sol.bevel(.06, 3); K = sol.copy(); K.cut(prism([(x * .93 + cx, y * .93 + cy) for x, y in cp], 'z', cz - .69, cz + .69, 'liner', u))
fr = off([(cz - .6, cy - .32), (cz + .6, cy - .32), (cz + .6, cy + .82), (cz - .6, cy + .82)], .03); lo = off([(cz - .55, cy - .9), (cz + .55, cy - .9), (cz + .55, cy - .45), (cz - .55, cy - .45)], .03); sd = off([(cx - .55, cy - .3), (cx + .98, cy - .3), (cx + .98, cy + .42), (cx + .78, cy + .78), (cx - .55, cy + .78)], .03)
for q in (fr, lo): skin(sol, q, 'x', cx + .3, cx + 2, 'glass', -.004); skin(sol, off(q, .04), 'x', cx + .3, cx + 2, 'trim', .005, q); K.cut(prism(q, 'x', cx + .3, cx + 2, 'trim'))
for a, b in ((cz + .5, cz + 1), (cz - 1, cz - .5)): skin(sol, sd, 'z', a, b, 'glass', -.004); skin(sol, off(sd, .04), 'z', a, b, 'trim', .005, sd); K.cut(prism(sd, 'z', a, b, 'trim'))
sol.drop(); n0 = len(OBJ); seat((0, 0, 0), .5, u, 'leather', 'fabric', .7, 10); [p.rot('y', 90).move((cx - .3, cy - .5, cz)) for p in OBJ[n0:]]; [box((cx + .1, cy - .5, cz + s * .4), (.5, .5, .16), 'plastic', u, .03) for s in (1, -1)]; [(cyl((cx + .22, cy - .18, cz + s * .4), .014, .18, 'steel', 'y', u, 8), ball((cx + .22, cy - .08, cz + s * .4), .032, 'black', u, 12, 8)) for s in (1, -1)]; box((cx + .75, cy - .1, cz + .45), (.03, .22, .3), 'screen', u, .01); box((cx - .1, cy + 1.06, cz), (1.5, .1, 1.3), 'dgrey', u, .03); box((.3, 36.5, 1.35), (1.6, .12, .9), 'darksteel', u, .02); [cyl((cx + 1.0, cy - 1.0, cz + s * .5), .1, .12, 'head', 'x', u, 16) for s in (1, -1)]
# trolley under the boom, and the hook block (its origin is where the load hangs)
t = node('trolley', (0, 0, 0)); box((0, 40.35, 0), (1.5, .12, 1.2), 'darksteel', t, .02); [box((0, 40.42, s * .72), (1.6, .3, .08), 'paint', t, .02) for s in (1, -1)]; [cyl((x, 40.68, s * .62), .13, .1, 'steel', 'z', t, 18, bevel=.01) for x in (-.6, .6) for s in (1, -1)]; [cyl((x, 40.22, z), .17, .07, 'steel', 'x' if 0 else 'z', t, 20) for x in (-.24, .24) for z in (-.2, .2)]
h = node('hook', (0, 0, 0)); [prism(off([(-.34, .95), (.34, .95), (.36, 2.0), (-.36, 2.0)], .08), 'z', z - .03, z + .03, 'red', h).bevel(.01, 1) for z in (-.28, 0, .28)]; [cyl((x, 1.75, z), .27, .1, 'steel', 'z', h, 24, bevel=.012) for x in (-.24, .24) for z in (-.14, .14)] ; [box((0, 1.25, s * .32), (.5, .16, .02), 'yellow', h, seg=1) for s in (1, -1)]; cyl((0, .82, 0), .11, .34, 'steel', 'y', h, 16, bevel=.02); tube([(0, .72, 0), (0, .55, 0), (.05, .46, 0), (.2, .3, 0), (.21, .1, 0), (.1, -.06, 0), (-.06, -.1, 0), (-.2, -.02, 0), (-.25, .12, 0)], [.07, .075, .085, .095, .1, .1, .09, .07, .03], 'darksteel', h, 10).smooth(60); bar((-.24, .12, 0), (-.02, .42, 0), .018, 'steel', h)
finish('crane', 1024, 1.5, 32)
