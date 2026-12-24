from kit import *
reset(paint=(0xf3f5f8, .05, .32, {}), paint2=(0xc9ced6, .3, .35, {}))
# ---------- fuselage ----------
FL, CE, HZ = 4.15, 6.90, -17.0                # hold floor, hold ceiling, ramp hinge
Sx = [(36.95, 5.15, .12, .13, .13), (36.7, 5.2, .5, .42, .42), (36.2, 5.3, .92, .8, .78), (35.4, 5.45, 1.42, 1.28, 1.15), (34.3, 5.62, 1.92, 1.86, 1.62), (33, 5.76, 2.36, 2.38, 2.05), (31.2, 5.88, 2.74, 2.84, 2.5), (28.5, 5.94, 3.0, 3.06, 2.88), (25.5, 5.95, 3.1, 3.1, 3.08), (20, 5.95, 3.1, 3.1, 3.1), (10, 5.95, 3.1, 3.1, 3.1), (0, 5.95, 3.1, 3.1, 3.1), (-10, 5.95, 3.1, 3.1, 3.1), (-17, 5.95, 3.1, 3.1, 3.1), (-20, 6.1, 3.07, 2.94, 2.9), (-24, 6.45, 2.97, 2.55, 2.5), (-28, 6.9, 2.78, 2.0, 1.9), (-30.6, 7.2, 2.5, 1.58, 1.3), (-33, 7.45, 1.8, 1.18, .95), (-35.5, 7.7, .95, .68, .55), (-36.9, 7.85, .3, .25, .22)]
def ring(z, cy, w, t, b, n=48): return [(w * math.cos(a), cy + (t if math.sin(a) > 0 else b) * math.sin(a), z) for a in np.linspace(0, 2 * pi, n, endpoint=False)]
fus = loft([ring(*s) for s in Sx], 'paint'); fus.ang = 40
RL = [(HZ, FL), (-30.55, 6.93)]; slope = math.atan2(RL[1][1] - RL[0][1], RL[0][0] - RL[1][0])
fus.cut(prism([(-11, 2.6), (-12.5, 2.95), (-14.5, 3.45), (HZ, 3.93), (-30.9, 6.80), (-33.5, 6.9), (-37.5, 7.55), (-37.5, 1), (-11, 1)], 'x', -4, 4, 'paint2')); solid = fus.copy(); solid.ang = 40
hold = prism([(-2.32, FL), (-2.5, 4.7), (-2.62, 5.6), (-2.6, 6.3), (-2.42, CE), (2.42, CE), (2.6, 6.3), (2.62, 5.6), (2.5, 4.7), (2.32, FL)], 'z', HZ - .02, 24, 'liner')
fus.cut(hold); fus.cut(prism([(HZ + .02, 3.0), (HZ + .02, CE - .001), (-30.5, CE - .001), (-30.75, 6.6), (-30.75, 3.0)], 'x', -2.3, 2.3, 'liner'))
# flight deck: hollow it out, then cut the windows
FD = 5.32; deck = loft([[(x * k, max(FD, min(y, 9)), z) for x, y, z in ring(z, cy, w - .16, t - .17, b, 32)] for z, cy, w, t, b in [(31.0, 5.88, 2.7, 2.8, 2.5)] + [s for s in Sx if 33 <= s[0] <= 34.4][::-1] + [(35.42, 5.45, 1.42, 1.30, 1.15)] for k in (1,)], 'liner', caps=True); deck.mod('WELD', merge_threshold=.004); room = deck.copy(); OBJ.remove(room); room.mod('DISPLACE', strength=.01, mid_level=0); fus.cut(deck)
# from the hold up to the flight deck: five steps, a small crew room, and a real door
CR = [(-2.2, FD), (2.2, FD), (2.4, 6.5), (1.95, 7.5), (-1.95, 7.5), (-2.4, 6.5)]
fus.cut(prism(CR, 'z', 26.4, 30.95, 'liner')); fus.cut(prism([(23.8, FL + .001), (24.05, FL + .001), (26.45, FL + .001), (26.45, 7.3), (23.8, 6.72)], 'x', -.65, .65, 'liner')); fus.cut(box((0, FD + 1.0, 31.0), (.84, 2.0, .4), 'liner'))
def mir(p): return [(-x, y) for x, y in p]
FW = [[(.07, 6.42), (.98, 6.46), (.90, 7.05), (.07, 7.16)]]; MW = [(1.06, 6.47), (1.62, 6.52), (1.44, 6.98), (.98, 7.04)]; SWs = [[(34.05, 6.53), (33.35, 6.56), (33.42, 7.08), (33.98, 7.02)], [(33.22, 6.57), (32.5, 6.62), (32.7, 7.06), (33.28, 7.08)]]
rnd = lambda q: off(off(q, -.05), .05)
for w in (rnd(FW[0]), rnd(mir(FW[0])), rnd(MW), rnd(mir(MW))): skin(solid, w, 'z', 33.6, 37, 'glass', -.01); skin(solid, off(w, .05), 'z', 33.6, 37, 'trim', .006, w); fus.cut(prism(w, 'z', 33.6, 37, 'trim'))
for w in map(rnd, SWs):
    for a, b in ((.9, 3), (-3, -.9)): skin(solid, w, 'x', a, b, 'glass', -.01); skin(solid, off(w, .05), 'x', a, b, 'trim', .006, w); fus.cut(prism(w, 'x', a, b, 'trim'))
# livery: grey belly, a pink swoosh, doors and panel lines
for a, b in ((.5, 4), (-4, -.5)):
    skin(solid, [(30.5, 4.62), (-16.6, 4.62), (-16.6, 4.82), (30.5, 4.82)], 'x', a, b, 'pink', .004); skin(solid, [(35.6, 2), (35.4, 4.5), (-16.4, 4.5), (-16.4, 2)], 'x', a, b, 'paint2', .003)
    d = off(off([(30.2, 5.0), (29.1, 5.0), (29.1, 7.0), (30.2, 7.0)], -.12), .12); skin(solid, off(d, .02), 'x', a, b, 'dgrey', .004, d); skin(solid, [(29.9, 6.0), (29.7, 6.0), (29.7, 6.06), (29.9, 6.06)], 'x', a, b, 'trim', .008); w = off([(29.72, 6.45), (29.58, 6.45), (29.58, 6.66), (29.72, 6.66)], .06); skin(solid, w, 'x', a, b, 'black', .008)
for z in (24, 14, 3, -9): skin(solid, [(-4, 0), (4, 0), (4, 12), (-4, 12)], 'z', z - .015, z + .015, 'grey', .002)
B = loft([[(w * math.cos(a) * (1 + .08 * abs(math.sin(2 * a))), 3.7 + h * math.sin(a) * (1 + .08 * abs(math.sin(2 * a))), z) for a in np.linspace(0, 2 * pi, 28, endpoint=False)] for z, w, h in ((14.5, .9, .5), (13, 2.2, 1.0), (10, 3.1, 1.22), (4, 3.45, 1.28), (-3, 3.4, 1.26), (-7, 2.7, 1.05), (-9.5, 1.2, .6))], 'paint2'); B.ang = 60; B.cut(prism([(-2.6, 4.0), (2.6, 4.0), (2.6, 8), (-2.6, 8)], 'z', -20, 24, 'paint2'))
solid.drop()
# ---------- wings ----------
def foil(x, le, te, y, t, n=12, tw=0):
    c = le - te; out = []
    for i in range(n + 1): u = (1 - math.cos(pi * i / n)) / 2; h = 5 * t * (.2969 * u ** .5 - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4); out.append((u, h))
    up = [(x, y + h * c * 1.1 + tw * (.4 - u) * c, le - u * c) for u, h in out]; lo = [(x, y - h * c * .85 + tw * (.4 - u) * c, le - u * c) for u, h in out[1:-1]][::-1]; return up + lo
ws = [(1.0, 13.0, -4.2, 4.12, .115), (3.4, 11.4, -4.0, 4.3, .11), (9.7, 7.3, -3.4, 5.0, .10), (18, 1.95, -5.2, 5.9, .095), (27, -3.8, -7.4, 6.95, .09), (29.6, -6.2, -8.3, 7.3, .08), (30.4, -7.9, -8.8, 7.42, .07)]
for s, SK in ((1, 'L'), (-1, 'R')):
    WG = on('wing_' + SK, (s * 2.9, 4.4, 3)); WG.__enter__(); W = loft([[(s * p[0], p[1], p[2]) for p in foil(*q)] for q in ws], 'paint2'); W.ang = 50; W.cut(prism([(-2.7, 3.9), (2.7, 3.9), (2.7, 7), (-2.7, 7)], 'z', -17, 24, 'paint2'))
    te = interp([(q[0], (q[2], q[3])) for q in ws], 0) if 0 else None
    at = lambda x: interp([(q[0], (q[1], q[2], q[3])) for q in ws], x)
    for x0, x1, f in ((3.9, 8.7, .24), (10.6, 19.4, .22), (20, 27, .24)):      # flaps and ailerons: panel lines on the wing
        r = []
        for x in (x0, x1): le, t_, y = at(x); r.append((x, t_ + (le - t_) * f, t_))
        out = [(s * r[0][0], r[0][1]), (s * r[1][0], r[1][1]), (s * r[1][0], r[1][2] - .2), (s * r[0][0], r[0][2] - .2)]; q = W.copy(); q.mats('grey'); q.mod('DISPLACE', strength=.004, mid_level=0); q.keep(prism(off(out, .025, 0), 'y', 3, 9, '_c')).cut(prism(off(out, -.025, 0), 'y', 3, 9, '_c')); only(q, 'grey'); q.tag = 'tip' if x0 > 19 else None
    q = W.copy(); q.mats('steel'); q.mod('DISPLACE', strength=.004, mid_level=0); q.keep(prism([(s * 4.2, 11.2), (s * 29.6, -5.6), (s * 29.6, -6.85), (s * 4.2, 10.0)], 'y', 3, 9, '_c')); only(q, 'steel'); q2 = q.copy(); q2.tag = 'tip'; [bmdel(o_, lambda c, w=w_: (abs(c[0]) > 19.7) != w) for o_, w_ in ((q, False), (q2, True))]
    for x in (6.2, 13.2, 17.6, 22.5): le, t_, y = at(x); ball((s * x, y - .42, t_ + .4), .24, 'paint2', seg=14, rings=10, s=(1, 1.1, 7 if x < 20 else 5)).tag = 'tip' if x > 20 else None
    ball((s * 30.3, 7.42, -7.9), .1, 'red' if s > 0 else 'green', seg=10, rings=6, s=(1, .8, 2.5)).tag = 'tip'
    TP = W.copy(); TP.tag = 'tip'; TP.keep(box((s * 29.7, 6, 0), (20, 20, 60), 'darksteel')); W.cut(box((s * 29.7, 6, 0), (19.99, 20, 60), 'darksteel')); WG.__exit__(); node('tip_' + SK, (s * 19.8, 6.1, -2), 'wing_' + SK)
    for p in OBJ:
        if p.tag == 'tip': p.nd = 'tip_' + SK; p.tag = None
    # engine: nacelle, spinner, fan, core and pylon
    ex, ey = s * 9.7, 2.9; EN = on('engine_' + SK, (ex, ey, 8), 'wing_' + SK); EN.__enter__(); N = lathe([(1.42, 12.05), (1.5, 12.25), (1.62, 12.3), (1.74, 12.1), (1.86, 11.4), (1.9, 10.3), (1.86, 8.6), (1.68, 6.8), (1.55, 6.3), (1.5, 6.3), (1.5, 7.2), (0, 7.2), (0, 10.6), (1.46, 10.6), (1.45, 11.4)], 'paint', 'z', (ex, ey, 0), seg=48, close=True, fm=[0] * 8 + [1] * 7); N.mats('paint', 'dgrey'); N.ang = 40
    lathe([(1.405, 12.0), (1.5, 12.262), (1.62, 12.315), (1.752, 12.1), (1.80, 11.8)], 'chrome', 'z', (ex, ey, 0), seg=48).smooth(60); lathe([(1.905, 10.0), (1.907, 10.3)], 'pink', 'z', (ex, ey, 0), seg=48)
    lathe([(1.0, 7.3), (1.05, 6.4), (.92, 5.2), (.7, 4.4), (.66, 4.4), (.66, 5.2)], 'steel', 'z', (ex, ey, 0), seg=36).smooth(50); lathe([(.66, 5.3), (.5, 4.8), (.2, 3.9), (0, 3.6)], 'hot', 'z', (ex, ey, 0), seg=28).smooth(50)
    n = node('fan_' + ('l' if s > 0 else 'r'), (ex, ey, 11.0), 'engine_' + SK); lathe([(0, 11.75), (.16, 11.62), (.38, 11.2), (.42, 10.85)], 'dgrey', 'z', (ex, ey, 0), n, 28).smooth(60); q = prism([(-.03, -.2), (.03, -.2), (.03, .05), (-.03, .05)], 'z', 11.3, 11.62, 'white', n); q.move((ex + .16, ey + .1, -.02))
    for i in range(22): b = loft([[(-.1, .38, .07), (.1, .38, -.07), (.1, .38, -.09), (-.1, .38, .05)], [(-.17, .95, .09), (.17, .95, -.06), (.17, .95, -.08), (-.17, .95, .07)], [(-.2, 1.44, .11), (.14, 1.44, .0), (.14, 1.44, -.02), (-.2, 1.44, .09)]], 'darksteel', n); b.rot('z', i * 360 / 22).move((ex, ey, 11.0))
    prism([(11.0, ey + 1.75), (6.8, 5.3), (4.2, 5.0), (4.6, 4.3), (6.6, ey + 1.0), (9.5, ey + 1.6)], 'x', ex - .2, ex + .2, 'paint').bevel(.09, 3); EN.__exit__(); ST = on('stab_' + SK, (s * 1.6, 7.85, -31.5), 'tail'); ST.__enter__()
    # tailplane
    T = loft([[(s * p[0], p[1], p[2]) for p in foil(*q, n=9)] for q in ((.6, -27.6, -34.4, 7.75, .1), (2.0, -28.4, -34.5, 7.85, .1), (10.2, -34.2, -36.7, 8.6, .09), (10.8, -35.2, -37.0, 8.65, .06))], 'paint2'); T.ang = 50
    q = T.copy(); q.mats('grey'); q.mod('DISPLACE', strength=.004, mid_level=0); q.keep(prism([(s * 2.4, -32.7), (s * 10.4, -35.95), (s * 10.4, -36.0), (s * 2.4, -32.75)], 'y', 6, 10, '_c')); only(q, 'grey'); ST.__exit__()
def fin(y, le, te, t): return [(p[1] - 0, y, p[2]) for p in foil(0, le, te, 0, t, 10)]
FI = on('fin', (0, 8.9, -30), 'tail'); FI.__enter__(); V = loft([[(p[1] / 1.0, y, p[2]) for p in foil(0, le, te, 0, t, 10)] for y, le, te, t in ((7.6, -21.0, -34.6, .05), (8.9, -24.4, -35.0, .085), (10.0, -26.0, -35.3, .1), (17.6, -33.0, -37.5, .1), (18.1, -34.2, -37.7, .06))], 'paint'); V.ang = 50
for a, b in ((0, 2), (-2, 0)): skin(V, [(-20, 12.6), (-40, 15.4), (-40, 19), (-20, 19)], 'x', a, b, 'pink', .006); skin(V, [(-33.35, 9.3), (-33.45, 9.3), (-36.35, 17.4), (-36.25, 17.4)], 'x', a, b, 'grey', .006); skin(V, [(-20, 11.7), (-40, 14.5), (-40, 14.9), (-20, 12.1)], 'x', a, b, 'paint2', .006)
FI.__exit__(); box((0, 9.1, 6), (.12, .25, .3), 'red', r=.04); box((0, 2.42, 6), (.14, .12, .3), 'red', r=.04); prism([(2, 9.0), (1.4, 9.55), (1.1, 9.55), (1.1, 9.0)], 'x', -.02, .02, 'paint'); prism([(22, 9.0), (21.4, 9.5), (21.1, 9.5), (21.1, 9.0)], 'x', -.02, .02, 'paint'); cyl((0, 7.85, -37.0), .13, .5, 'darksteel', 'z', 'tail', seg=16)
node('tail', (0, 7.2, -17.4)); d = fus.copy('tail'); d.keep(box((0, 6, -27.45), (12, 12, 20), 'dgrey')); fus.cut(box((0, 6, -27.45), (12, 12, 19.98), 'dgrey'))
# ---------- the hold ----------
for x in (-1.75, -.62, .62, 1.75):
    box((x, FL + .006, 3.5), (.34, .012, 40.8), 'deck'); [box((x + q, FL + .012, 3.5), (.025, .016, 40.8), 'steel') for q in (-.15, .15)]
    [cyl((x, FL + .006, z), .03, .22, 'steel', 'x', seg=8) for z in np.arange(-16.5, 23.8, 1.0)]
for i, z in enumerate(np.arange(-16, 24, 2.0)):
    for s in (1, -1):
        tube([(s * 2.34, FL + .02, z), (s * 2.5, 4.72, z), (s * 2.6, 5.6, z), (s * 2.58, 6.3, z), (s * 2.42, 6.86, z)], .05, 'greyplastic', seg=5); lathe([(.05, -.012), (.07, -.012), (.07, .012), (.05, .012)], 'steel', 'x', (s * 2.2, FL + .06, z + .5), seg=10, close=True)
    box((0, CE - .03, z), (4.8, .07, .12), 'greyplastic', seg=1, r=.01)
    if i % 2 == 0: [box((s * 1.5, CE - .045, z + 1), (.18, .06, 1.5), 'head', r=.01, seg=1) for s in (1, -1)]
for s in (1, -1): box((s * 2.27, FL + .1, 3.5), (.09, .18, 40.6), 'yellow', r=.012, seg=1); box((s * 2.52, 5.05, 3.5), (.05, .09, 40), 'steel', r=.01, seg=1)
[box((0, FL + .008, z), (4.5, .006, .16), 'yellow') for z in (HZ + .25,)]
box((0, 5.5, 23.94), (4.9, 2.7, .08), 'greyplastic'); [tube([(x, FL + .05, 23.6), (x, CE - .1, 23.6)], .02, 'yellow', seg=5) for x in np.linspace(-2.1, 2.1, 9)]; [tube([(-2.2, y, 23.6), (2.2, y, 23.6)], .02, 'yellow', seg=5) for y in np.linspace(FL + .3, CE - .3, 6)]
box((-1.5, 5.15, 23.88), (.95, 1.95, .05), 'liner', r=.02); box((-1.15, 5.1, 23.84), (.04, .16, .04), 'steel', r=.01)
box((2.44, 5.5, -16.2), (.1, .5, .36), 'dgrey', r=.02); [cyl((2.38, 5.6 - i * .14, -16.2), .035, .03, m, 'x', seg=12) for i, m in enumerate(('green', 'red'))]
# ---------- ramp and its folding toe (modelled lying flat; the game swings them) ----------
LEN = 13.75; n = node('ramp', (0, FL, HZ)); R = box((0, FL - .13, HZ - LEN / 2), (4.56, .26, LEN), 'deck', n, .03, seg=1); R.paintif('paint2', lambda c, m: m[1] < -.5)
for s in (1, -1): box((s * 2.2, FL + .05, HZ - LEN / 2), (.1, .12, LEN - .1), 'yellow', n, .015, seg=1); [cyl((s * 2.32, 5.0, HZ - .3), .06, .3, 'steel', 'y', seg=12)]
for z in np.arange(.5, LEN, .5): box((0, FL + .008, HZ - z), (4.2, .02, .07), 'darksteel', n)
cyl((0, FL - .1, HZ), .1, 4.6, 'steel', 'x', n, 14); [box((x, FL - .29, HZ - LEN / 2), (.1, .08, LEN - .6), 'grey', n, .015, seg=1) for x in (-1.4, 1.4)]
t = node('toe', (0, FL, HZ - LEN), 'ramp'); prism([(HZ - LEN, FL), (HZ - LEN, FL - .1), (HZ - LEN - 4.4, FL - .035), (HZ - LEN - 4.4, FL)], 'x', -2.12, 2.12, 'steel', t).bevel(.008, 1); [box((0, FL + .006, HZ - LEN - z), (3.9, .014, .06), 'darksteel', t) for z in np.arange(.5, 4.3, .5)]; [box((s * 1.95, FL + .004, HZ - LEN - 2.2), (.12, .008, 4.2), 'yellow', t) for s in (1, -1)]
# ---------- landing gear ----------
def tyre(nd, c, r, w, up): node(nd, c, up); lathe([(r * .52, -w * .4), (r * .8, -w * .5), (r * .97, -w * .42), (r, -w * .25), (r, w * .25), (r * .97, w * .42), (r * .8, w * .5), (r * .52, w * .4)], 'rubber', 'x', c, nd, 26, close=True).smooth(45); lathe([(0, -w * .22), (r * .2, -w * .28), (r * .34, -w * .16), (r * .54, -w * .36), (r * .54, w * .36), (r * .34, w * .16), (r * .2, w * .28), (0, w * .22)], 'alloy', 'x', c, nd, 22).smooth(30); [box((c[0], c[1] + r * .44, c[2]), (w * .5, r * .1, r * .08), 'darksteel', nd).rot('x', a, c) for a in range(0, 360, 60)]
g = node('gear_n_h', (0, 3.3, 32)); cyl((0, 2.4, 32), .13, 2.4, 'white', 'y', g, 16, bevel=.02); cyl((0, 1.1, 31.95), .09, 1.2, 'chrome', 'y', g, 14); tube([(-.3, .515, 31.88), (.3, .515, 31.88)], .07, 'darksteel', g); tube([(0, 1.9, 31.9), (0, 3.2, 30.6)], .06, 'white', g); box((0, 1.75, 32.15), (.5, .12, .08), 'white', g, .02); [cyl((s * .2, 1.75, 32.2), .08, .05, 'head', 'z', g, 14) for s in (1, -1)]; tyre('wheel_1', (.3, .515, 31.88), .515, .34, 'gear_n_h'); tyre('wheel_2', (-.3, .515, 31.88), .515, .34, 'gear_n_h')
for s in (1, -1): prism([(33.2, 3.35), (31.0, 3.25), (31.0, 2.45), (33.2, 2.55)], 'x', s * .55 - .02, s * .55 + .02, 'paint2', g)
w = 3
for s, k in ((1, 'l'), (-1, 'r')):
    g = node(f'gear_{k}_h', (s * 4.2, 3.4, 0)); x = s * 5.06; tube([(s * 4.35, 3.9, 0), (x, 2.2, 0)], .2, 'white', g, 14); tube([(s * 4.9, 2.6, 0), (x, .75, 0)], .13, 'chrome', g, 12); tube([(x, .62, -1.55), (x, .62, 1.55)], .13, 'darksteel', g, 10); tube([(s * 4.95, 2.3, 0), (s * 3.6, 3.7, 1.3)], .07, 'white', g); tube([(s * 4.95, 2.3, 0), (s * 3.6, 3.7, -1.3)], .07, 'white', g); prism([(1.0, 3.9), (-1.0, 3.9), (-.8, 1.7), (.8, 1.7)], 'x', x + s * .28 - .02, x + s * .28 + .02, 'paint2', g)
    for z in (-1.45, 0, 1.45):
        tube([(x - .55, .62, z), (x + .55, .62, z)], .07, 'darksteel', g, 8)
        for q in (-.52, .52): tyre(f'wheel_{w}', (x + q, .62, z), .62, .44, f'gear_{k}_h'); w += 1
# ---------- flight deck ----------
box((0, FD + .02, 33.0), (4.6, .04, 4.4), 'fabric').keep(room, drop=False); P = prism([(35.0, FD), (35.0, 5.75), (34.93, 6.28), (34.78, 6.36), (34.78, 6.42), (35.32, 6.42), (35.36, FD)], 'x', -1.32, 1.32, 'plastic'); P.bevel(.02, 2); box((0, 6.435, 35.05), (2.6, .04, .62), 'leather', r=.018); box((0, 6.35, 34.80), (1.5, .11, .06), 'dgrey', r=.012)
[cyl((x, 6.35, 34.76), .016, .03, 'greyplastic', 'z', seg=10) for x in np.linspace(-.65, .65, 14)]; [box((x, 6.385, 34.765), (.07, .025, .006), 'led') for x in (-.5, -.2, .2, .5)]
for x in (-.98, -.58, 0, .58, .98): box((x, 6.04, 34.955), (.36 if x else .34, .3, .02), 'black', r=.012, rot=(-7, 0, 0)); box((x, 6.04, 34.94), (.31, .25, .012), 'screen', rot=(-7, 0, 0))
C = prism([(34.95, FD), (34.95, 5.78), (34.4, 5.72), (32.9, 5.66), (32.9, FD)], 'x', -.24, .24, 'plastic'); C.bevel(.02, 2); box((0, 5.80, 34.62), (.3, .012, .24), 'black', rot=(-6, 0, 0)); box((0, 5.81, 34.62), (.25, .01, .19), 'screen', rot=(-6, 0, 0))
[box((x, 5.83, 34.22), (.05, .2, .03), 'greyplastic', r=.008, rot=(18, 0, 0)) for x in (-.05, .05)]; [box((x, 5.94, 34.255), (.075, .05, .05), 'white', r=.015) for x in (-.05, .05)]; [box((s * .17, 5.79, 34.2), (.03, .14, .03), 'white', r=.008) for s in (1, -1)]; [cyl((x, 5.70, z), .018, .03, 'greyplastic', 'y', seg=8) for x in (-.14, -.05, .05, .14) for z in (33.2, 33.35, 33.5, 33.65, 33.8)]
[box((s * 1.45, 5.62, 34.2), (.34, .5, 1.3), 'plastic', r=.03) for s in (1, -1)]; [cyl((s * 1.45, 5.92, 34.35), .02, .12, 'black', 'y', seg=8) for s in (1, -1)]
for s in (.58, -.58): n0 = len(OBJ); seat((s, 5.72, 33.75), .5, mat='blanket', mat2='fabric', back=.72, tilt=12); box((s, 5.52, 33.75), (.3, .36, .34), 'dgrey', r=.03); [box((s + q, 6.02, 33.68), (.05, .04, .34), 'leather', r=.015) for q in (-.29, .29)]; [box((s + q, 5.55, 34.9), (.1, .16, .03), 'steel', r=.01, rot=(25, 0, 0)) for q in (-.13, .13)]
seat((-.75, 5.72, 32.4), .46, mat='blanket', mat2='fabric', back=.7, tilt=6); box((-.75, 5.52, 32.4), (.3, .36, .34), 'dgrey', r=.03)
for s, nn in ((.58, 'yoke'), (-.58, 'yoke2')):
    node(nn, (s, 6.02, 34.52)); n0 = len(OBJ); tube([(-.1, .13, 0), (-.17, .12, 0), (-.18, -.05, 0), (-.08, -.09, 0), (.08, -.09, 0), (.18, -.05, 0), (.17, .12, 0), (.1, .13, 0)], .017, 'black', nn, 8); box((0, -.05, 0), (.15, .1, .045), 'dgrey', nn, .015); box((0, -.05, -.026), (.05, .035, .006), 'pink', nn); [p.move((s, 6.02, 34.52)) for p in OBJ[n0:]]; tube([(s, 5.97, 34.55), (s, FD, 34.72)], .035, 'dgrey')
box((0, 7.44, 33.7), (.9, .05, 1.0), 'dgrey', r=.015, rot=(20, 0, 0)); [cyl((x, 7.405 - (z - 33.7) * .36, z), .014, .03, ('greyplastic', 'amber', 'greyplastic')[i % 3], 'y', seg=8) for x in np.linspace(-.36, .36, 9) for i, z in enumerate(np.linspace(33.32, 34.05, 6))]
box((0, 6.6, 31.05), (5.4, 3.2, .05), 'liner').keep(room).cut(box((0, FD + 1.0, 31.0), (.84, 2.0, .4), 'liner'))
[box((s * .45, FD + 1.0, 31.0), (.07, 2.06, .24), 'dgrey', r=.01) for s in (1, -1)]; box((0, FD + 2.03, 31.0), (.97, .07, .24), 'dgrey', r=.01); box((0, FD + 2.16, 30.86), (.34, .1, .02), 'led', r=.01)
with on('cdoor', (-.415, FD, 31.0)):
    box((0, FD + .995, 31.0), (.82, 1.97, .05), 'greyplastic', r=.012); box((0, FD + 1.5, 31.0), (.2, .26, .062), 'black', r=.02); box((0, FD + .5, 31.0), (.6, .7, .058), 'grey', r=.02)
    for q in (1, -1): cyl((.31, FD + 1.0, 31.0 + q * .055), .032, .06, 'steel', 'z', seg=14, bevel=.006); box((.26, FD + 1.0, 31.0 + q * .085), (.13, .03, .02), 'chrome', r=.008); box((0, FD + 1.78, 31.0 + q * .027), (.42, .07, .004), 'pink')
for i in range(5): box((0, FL + (i + .5) * (FD - FL) / 6 * 1.0 + (FD - FL) / 12 * i * 0, 24.35 + i * .42), (1.28, (i + 1) * (FD - FL) / 6 * 1.0, .43), 'deck', r=.008).move((0, (i + 1) * (FD - FL) / 12 - (i + .5) * (FD - FL) / 6, 0)); box((0, FL + (i + 1) * (FD - FL) / 6 + .004, 24.16 + i * .42), (1.26, .008, .04), 'yellow')
box((0, (FL + FD) / 2, 26.44), (1.28, FD - FL, .1), 'deck'); [tube([(s * .6, FL + .9, 24.1), (s * .6, FD + .9, 26.3), (s * .6, FD + .9, 26.6)], .02, 'yellow', seg=8) for s in (1, -1)]
box((0, FD + .012, 28.7), (4.3, .024, 4.4), 'fabric'); [box((0, 7.47, z), (.5, .04, .9), 'white', r=.015) for z in (27.5, 29.7)]
# crew room: galley on the left, two bunks on the right
box((1.75, FD + .47, 28.9), (.8, .94, 2.6), 'greyplastic', r=.02); box((1.73, FD + .96, 28.9), (.86, .05, 2.66), 'dgrey', r=.012); [box((1.34, FD + .46, 28.05 + i * .56), (.02, .74, .5), 'white', r=.01) for i in range(4)]; [box((1.32, FD + .66, 28.05 + i * .56), (.02, .03, .2), 'chrome') for i in range(4)]
box((1.95, FD + 1.62, 28.9), (.45, .6, 2.4), 'white', r=.02); box((1.8, FD + 1.14, 28.1), (.4, .32, .42), 'black', r=.02); box((1.59, FD + 1.14, 28.1), (.01, .2, .28), 'led'); cyl((1.75, FD + 1.08, 28.75), .07, .2, 'steel', seg=16); [cyl((1.7, FD + 1.03, 29.2 + i * .14), .035, .09, ('white', 'pink', 'white')[i], seg=12) for i in range(3)]
for y in (FD + .32, FD + 1.24): box((-1.72, y, 28.8), (.86, .1, 2.1), 'dgrey', r=.02); box((-1.72, y + .12, 28.8), (.78, .16, 2.02), 'blanket', r=.05); box((-1.72, y + .23, 28.05), (.6, .1, .36), 'white', r=.045); box((-1.72, y + .215, 29.3), (.8, .05, .95), 'blue', r=.02)
[cyl((-1.32, FD + .8, z), .02, 1.6, 'steel', seg=8) for z in (27.78, 29.82)]; [tube([(-1.32, FD + .35 + i * .28, 29.82), (-1.32, FD + .35 + i * .28, 29.5)], .014, 'steel', seg=6) for i in range(4)]
import sys
finish('plane', 2048 if len(sys.argv) < 2 else 1024, 2.5, 32, extra=dict(slope=slope, len=LEN))
