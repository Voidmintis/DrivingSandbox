from kit import *
import sys
reset(paint=(0xeef0f2, 0, .55, {}), grey=(0x6d7178, .1, .55, {}))
S = [(18.35, 4.35, .12, .12, .12), (18.2, 4.3, .5, .42, .4), (17.7, 4.25, .95, .85, .8), (16.8, 4.25, 1.4, 1.35, 1.12), (15.5, 4.3, 1.85, 1.95, 1.33), (14.2, 4.4, 2.2, 2.5, 1.5), (13.55, 4.5, 2.35, 2.72, 1.6), (12.55, 4.7, 2.5, 3.6, 1.8), (11.9, 4.85, 2.58, 3.78, 1.95), (10.5, 5.0, 2.65, 3.7, 2.1), (6, 5.1, 2.7, 3.55, 2.2), (0, 5.1, 2.7, 3.55, 2.2), (-8, 5.1, 2.7, 3.55, 2.2), (-12, 5.1, 2.72, 3.5, 2.2), (-15.4, 5.15, 2.75, 3.3, 2.1)]
def ring(z, cy, w, t, b, n=48):
    out = []
    for a in np.linspace(0, 2 * pi, n, endpoint=False):
        c, s = math.cos(a), math.sin(a)
        if s >= 0: e = .92; out.append((w * abs(c) ** e * np.sign(c), cy + t * s ** e, z))
        else: e = .42; out.append((w * abs(c) ** e * np.sign(c), cy - b * abs(s) ** .62, z))
    return out
fus = loft([ring(*q) for q in S], 'paint'); fus.ang = 42; solid = fus.copy(); solid.ang = 42
# ---------- crew cabin ----------
FD = 6.42; cab = loft([[(x * (.93 if y - .13 > FD else .80), min(max(y - .13, FD), 8.44), z) for x, y, z in ring(*q, 32)] for q in [(13.42, 4.5, 2.35, 2.72, 1.6), (12.5, 4.7, 2.5, 3.6, 1.8), (11.9, 4.85, 2.58, 3.78, 1.95), (10.5, 5.0, 2.65, 3.7, 2.1), (9.9, 5.0, 2.65, 3.7, 2.1)]], 'liner'); cab.mod('WELD', merge_threshold=.004); room = cab.copy(); OBJ.remove(room); room.mod('DISPLACE', strength=.01, mid_level=0); fus.cut(cab)
rnd = lambda q, d=.045: off(off(q, -d), d); m = lambda q: [(-x, y) for x, y in q]
for w in ([(.05, 7.28), (.72, 7.27), (.66, 7.98), (.05, 8.04)], [(.80, 7.26), (1.42, 7.20), (1.22, 7.82), (.74, 7.96)], [(1.5, 7.19), (2.02, 7.02), (1.72, 7.52), (1.3, 7.78)]):
    for q in (rnd(w), rnd(m(w))): skin(solid, q, 'z', 11.6, 16, 'glass', -.008); skin(solid, off(q, .06), 'z', 11.6, 16, 'tile', .006, q); fus.cut(prism(q, 'z', 11.6, 16, 'trim'))
for s in (1, -1): q = rnd([(s * .3, 10.9), (s * .85, 10.9), (s * .85, 11.5), (s * .3, 11.5)]); skin(solid, q, 'y', 8, 9.2, 'glass', -.008); skin(solid, off(q, .05), 'y', 8, 9.2, 'tile', .006, q); fus.cut(prism(q, 'y', 8.2, 9.2, 'trim'))
# ---------- black tiles, blankets, bay doors ----------
fus.paintif('tile', lambda c, n: n[1] < -.45 or c[2] > 17.2)
for a, b in ((.4, 4), (-4, -.4)):
    skin(solid, [(18.4, 2), (18.4, 4.9), (17.4, 4.75), (16, 4.0), (13, 3.7), (8, 3.55), (-15.5, 3.5), (-15.5, 2)], 'x', a, b, 'tile', .003); skin(solid, rnd([(12.0, 5.5), (12.0, 6.45), (11.1, 6.45), (11.1, 5.5)], .2), 'x', a, b, 'grey', .003, rnd([(11.96, 5.54), (11.96, 6.41), (11.14, 6.41), (11.14, 5.54)], .2))
    skin(solid, [(9.2, 6.2), (-9.4, 6.2), (-9.4, 6.24), (9.2, 6.24)], 'x', a, b, 'dgrey', .004); skin(solid, [(9.0, 4.55), (-8.8, 4.55), (-8.8, 4.62), (9.0, 4.62)], 'x', a, b, 'pink', .004)
    for z in np.arange(9.2, -9.5, -4.65): skin(solid, [(z - .02, 6.2), (z + .02, 6.2), (z + .02, 9), (z - .02, 9)], 'x', a, b, 'dgrey', .004)
    for z in np.arange(8, -14, -2.0): skin(solid, [(z - .008, 3.6), (z + .008, 3.6), (z + .008, 6.15), (z - .008, 6.15)], 'x', a, b, 'grey', .002)
    skin(solid, [(15.9, 4.6), (15.2, 4.6), (15.2, 5.1), (15.9, 5.1)], 'x', a, b, 'grey', .003)
skin(solid, [(-.015, -9.3), (.015, -9.3), (.015, 9.2), (-.015, 9.2)], 'y', 7.5, 9.5, 'dgrey', .004)
for s in (1, -1): [cyl((s * (.25 + .3 * i), 6.02 + (0 if i else .06), 15.55), .1, .08, 'black', 'y', seg=14).rot('x', 25, (0, 6.0, 15.55)) for i in (0, 1)]
solid.drop()
# ---------- wings ----------
def foil(x, le, te, y, t, n=12):
    c = le - te; up = []; lo = []
    for i in range(n + 1): u = (1 - math.cos(pi * i / n)) / 2; h = 5 * t * (.2969 * u ** .5 - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4) * c; up.append((x, y + h * 1.5, le - u * c)); lo.append((x, y - h * .5, le - u * c))
    return up + lo[1:-1][::-1]
ws = [(1.5, 9.4, -13.6, 3.25, .05), (2.6, 7.6, -13.6, 3.25, .05), (3.6, 2.6, -13.6, 3.2, .062), (4.4, -.6, -13.5, 3.2, .072), (7.5, -5.2, -13.2, 3.3, .08), (11.0, -9.6, -12.8, 3.45, .08), (11.55, -10.6, -12.7, 3.48, .06)]
for s, SK in ((1, 'L'), (-1, 'R')):
    WG = on('wing_' + SK, (s * 2.7, 3.3, -6)); WG.__enter__(); W = loft([[(s * p[0], p[1], p[2]) for p in foil(*q)] for q in ws], 'paint'); W.ang = 45; q = W.copy(); q.mats('grey'); q.mod('DISPLACE', strength=.012, mid_level=0); q.keep(prism([(s * 2.7, 7.6), (s * 3.6, 2.8), (s * 4.4, -.4), (s * 11.7, -10.3), (s * 11.7, -10.9), (s * 4.2, -1.3), (s * 3.3, 2.2), (s * 2.7, 5.4)], 'y', 2, 5, '_c')); only(q, 'grey')
    W.paintif('tile', lambda c, n: n[1] < 0)
    for x0, x1 in ((3.2, 7.0), (7.2, 11.2)): z0, z1 = -11.2 if x0 < 5 else -11.4, -14; q = W.copy(); q.mats('dgrey'); q.mod('DISPLACE', strength=.004, mid_level=0); q.keep(prism([(s * x0, z0), (s * x1, z0), (s * x1, z1), (s * x0, z1)], 'y', 2, 5, '_c')).cut(prism([(s * (x0 + .05), z0 - .05), (s * (x1 - .05), z0 - .05), (s * (x1 - .05), z1 - 1), (s * (x0 + .05), z1 - 1)], 'y', 1, 6, '_c')); only(q, 'dgrey')
    WG.__exit__(); PO = on('pod_' + SK, (s * 1.72, 7.75, -13)); PO.__enter__()
    # the pods beside the tail, and their engines
    P = loft([[(s * 1.72 + w * math.cos(a), 7.75 + h * math.sin(a), z) for a in np.linspace(0, 2 * pi, 24, endpoint=False)] for z, w, h in ((-9.6, .12, .1), (-10.4, .55, .6), (-11.6, .95, 1.1), (-13, 1.15, 1.35), (-15, 1.2, 1.4), (-16.0, 1.1, 1.25))], 'paint'); P.ang = 45; P.paintif('tile', lambda c, n: n[2] < -.7)
    lathe([(.28, -16.0), (.36, -16.3), (.52, -17.0), (.48, -17.0), (.32, -16.3), (.2, -16.0)], 'steel', 'z', (s * 1.6, 7.75, 0), seg=24, close=True).smooth(50); [cyl((s * 2.75, 7.5 + i * .3, -15.4), .09, .1, 'black', 'x', seg=12) for i in range(3)]; PO.__exit__()
# ---------- tail, body flap, main engines ----------
FI = on('fin', (0, 8.8, -13)); FI.__enter__(); V = loft([[(p[1], y, p[2]) for p in foil(0, le, te, 0, t, 10)] for y, le, te, t in ((8.1, -8.6, -15.9, .05), (9.0, -10.4, -16.2, .075), (15.6, -15.6, -18.6, .085), (15.9, -16.1, -18.7, .05))], 'paint'); V.scale((1, 1, 1)); V.ang = 45
for v in V.o.data.vertices: v.co.x = v.co.x * 1.0
for a, b in ((0, 2), (-2, 0)): skin(V, [(-14.15, 9.4), (-14.23, 9.4), (-17.25, 15.7), (-17.15, 15.7)], 'x', a, b, 'dgrey', .006); skin(V, [(-5, 13.0), (-20, 13.0), (-20, 13.9), (-5, 13.9)], 'x', a, b, 'pink', .006)
FI.__exit__(); node('flap', (0, 3.4, -16.4)); prism([(-15.3, 3.2), (-15.4, 3.6), (-17.6, 3.45), (-17.6, 3.3)], 'x', -2.6, 2.6, 'tile', 'flap').bevel(.05, 2); box((0, 5.6, -15.5), (4.9, 4.4, .3), 'tile', r=.1)
for ei, (x, y) in enumerate(((0, 7.6), (1.42, 5.25), (-1.42, 5.25))):
    EN = on(f'ssme_{ei}', (x, y, -17)); EN.__enter__(); ball((x, y, -15.5), .75, 'blanket', seg=20, rings=10, s=(1, 1, .7)); N = lathe([(.24, -15.8), (.42, -16.3), (.75, -17.2), (1.02, -18.3), (1.12, -19.0), (1.07, -19.0), (.96, -18.3), (.68, -17.2), (.35, -16.3), (.0, -16.0)], 'steel', 'z', (x, y, 0), seg=36, fm=[0] * 5 + [1] * 4); N.mats('steel', 'hot'); N.ang = 55
    [lathe([(r + .0, z - .03), (r + .045, z), (r, z + .03)], 'darksteel', 'z', (x, y, 0), seg=30) for r, z in ((.62, -16.8), (.9, -17.75), (1.08, -18.65))]; EN.__exit__()
# ---------- landing gear and its doors ----------
def tyre(nd, c, r, w, up): node(nd, c, up); lathe([(r * .5, -w * .4), (r * .8, -w * .5), (r * .97, -w * .4), (r, -w * .22), (r, w * .22), (r * .97, w * .4), (r * .8, w * .5), (r * .5, w * .4)], 'rubber', 'x', c, nd, 26, close=True).smooth(45); lathe([(0, -w * .4), (r * .2, -w * .42), (r * .36, -w * .22), (r * .52, -w * .36), (r * .52, w * .36), (r * .36, w * .22), (r * .2, w * .42), (0, w * .4)], 'alloy', 'x', c, nd, 22).smooth(30)
g = node('gear_n_h', (0, 3.3, 16)); cyl((0, 2.3, 15.3), .13, 2.4, 'white', 'y', g, 16).rot('x', 14, (0, 3.3, 15.3)); cyl((0, 1.0, 14.99), .085, 1.1, 'chrome', 'y', g, 14); tube([(-.3, .44, 14.99), (.3, .44, 14.99)], .06, 'darksteel', g); tube([(0, 1.7, 15.1), (0, 3.2, 16.6)], .06, 'white', g); [tyre(k, (x, .44, 14.99), .43, .24, 'gear_n_h') for k, x in (('wheel_n', .25), ('wheel_n2', -.25))]
g = node('gear_m_h', (0, 3.1, -4.4)); n = node('door_n_h', (0, 3.1, 16)); d = node('door_m_h', (0, 2.9, -3)); [prism([(16.7, 3.1), (14.2, 3.05), (14.2, 2.4), (16.7, 2.55)], 'x', s * .62 - .03, s * .62 + .03, 'tile', n).bevel(.012, 1) for s in (1, -1)]
for s, k in ((1, 'a'), (-1, 'b')):
    x = s * 3.49; cyl((x, 2.1, -4.73), .17, 2.2, 'white', 'y', g, 16, bevel=.02); cyl((x, 1.0, -4.73), .11, .9, 'chrome', 'y', g, 14); tube([(x - .55, .592, -4.73), (x + .55, .592, -4.73)], .08, 'darksteel', g); tube([(x, 1.6, -4.7), (x, 3.0, -3.0)], .07, 'white', g); tube([(x, 1.6, -4.7), (x - s * 1.0, 3.0, -4.7)], .06, 'white', g)
    [tyre(f'wheel_{k}{i}', (x + q, .592, -4.73), .575, .36, 'gear_m_h') for i, q in enumerate((-.36, .36))]; prism([(-2.6, 3.0), (-5.8, 3.0), (-5.8, 2.1), (-2.6, 2.2)], 'x', x + s * .95 - .03, x + s * .95 + .03, 'tile', d).bevel(.012, 1); prism([(-2.6, 3.0), (-5.8, 3.0), (-5.8, 2.1), (-2.6, 2.2)], 'x', x - s * .95 - .03, x - s * .95 + .03, 'tile', d).bevel(.012, 1)
# ---------- flight deck ----------
box((0, FD + .02, 11.7), (4.4, .04, 3.5), 'fabric').keep(room, drop=False); P = prism([(13.1, FD), (13.12, 6.85), (12.98, 7.22), (12.86, 7.24), (12.86, 7.28), (13.32, 7.28), (13.36, FD)], 'x', -1.75, 1.75, 'grey'); P.keep(room, drop=False); P.bevel(.012, 1); box((0, 7.29, 13.1), (3.0, .03, .5), 'black', r=.012).keep(room, drop=False)
for j, y in enumerate((7.08, 6.84)):
    for x in (-1.22, -.88, -.54, -.18, .18, .54, .88, 1.22): z = 12.995 + (.03 if j else -.0) + (7.08 - y) * .28; box((x, y, z), (.29, .205, .03), 'black', r=.01, rot=(-18, 0, 0)); box((x, y, z - .016), (.24, .165, .012), 'screen', rot=(-18, 0, 0)); [box((x + q, y - .062, z - .0), (.02, .012, .012), 'greyplastic', rot=(-18, 0, 0)) for q in (-.08, -.04, 0, .04, .08)] if 0 else 0
C = prism([(13.08, FD), (13.08, 6.72), (12.2, 6.82), (11.6, 6.8), (11.6, FD)], 'x', -.26, .26, 'grey'); C.bevel(.02, 2)
for x in np.linspace(-.2, .2, 6): [cyl((x, 6.83, z), .012, .035, ('greyplastic', 'steel', 'amber')[int(abs(x * 50 + z * 9)) % 3], 'y', seg=8) for z in np.arange(11.7, 12.9, .12)]
for s in (.62, -.62):
    seat((s, 6.68, 12.02), .48, mat='blanket', mat2='fabric', back=.72, tilt=10); box((s, 6.55, 12.0), (.36, .2, .4), 'dgrey', r=.02); [box((s + q, 7.0, 11.95), (.05, .04, .32), 'dgrey', r=.012) for q in (-.28, .28)]; [box((s + q, 6.62, 12.95), (.12, .16, .03), 'steel', r=.01, rot=(25, 0, 0)) for q in (-.13, .13)]; [box((s + q, 7.22, 11.77), (.045, .5, .012), 'red', r=.003, rot=(-10, 0, 0), seg=1) for q in (-.08, .08)]
    box((s, 6.72, 12.42), (.09, .14, .09), 'dgrey', r=.02)
node('yoke', (.62, 6.78, 12.42)); cyl((.62, 6.88, 12.42), .022, .2, 'black', 'y', 'yoke', 10); box((.62, 6.99, 12.42), (.05, .09, .06), 'black', 'yoke', .016); box((.62, 7.035, 12.40), (.02, .015, .02), 'red', 'yoke')
box((0, 8.33, 11.4), (1.3, .05, 1.4), 'grey', r=.015); [cyl((x, 8.29, z), .013, .04, ('greyplastic', 'steel', 'amber', 'greyplastic')[(i + j) % 4], 'y', seg=8) for i, x in enumerate(np.linspace(-.55, .55, 12)) for j, z in enumerate(np.linspace(10.85, 11.95, 9))]; [box((0, 8.3, z), (1.2, .012, .012), 'white') for z in (11.06, 11.45, 11.85)]
box((0, 7.4, 9.96), (4.6, 1.98, .05), 'grey').keep(room); 0; [box((x, 7.3, 9.99), (.5, .4, .03), 'black', r=.012) for x in (-1.2, -.6, .6, 1.2)]; [box((x, 7.3, 10.01), (.42, .32, .012), 'screen') for x in (-1.2, -.6, .6, 1.2)]; [cyl((x, 6.95, 10.0), .014, .04, 'steel', 'z', seg=8) for x in np.linspace(-1.5, 1.5, 24)]
finish('shuttle', 2048 if len(sys.argv) < 2 else 1024, 2.2, 32)
# ---------- the little rocket on the second pad ----------
reset(paint=(0xeef0f3, .05, .3, {}))
B = lathe([(0, 1.7), (1.1, 1.7), (1.35, 2.0), (1.75, 4), (2.1, 8), (2.25, 12), (2.2, 16), (1.9, 19.5), (1.45, 22.2), (.95, 24.2), (.5, 25.5), (.16, 26.2), (0, 26.3)], 'paint', 'y', seg=40, fm=[1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1]); B.mats('paint', 'red'); B.ang = 50
for y, r in ((5.2, 1.86), (13.4, 2.255), (18.2, 2.035)): lathe([(r - .02, y - .12), (r + .05, y - .1), (r + .05, y + .1), (r - .02, y + .12)], 'steel', 'y', seg=40)
lathe([(2.262, 11.2), (2.262, 11.7)], 'pink', 'y', seg=40); lathe([(.7, 1.75), (.85, 1.5), (1.25, .7), (1.15, .7), (.75, 1.5), (0, 1.6)], 'darksteel', 'y', seg=30).smooth(50)
for a in range(0, 360, 90): F = prism([(1.55, 6.6), (2.9, 4.6), (3.9, 1.8), (4.05, .15), (3.55, .15), (3.1, 1.7), (1.4, 2.6)], 'z', -.11, .11, 'red'); F.bevel(.05, 2); F.rot('y', a + 45); ball((3.8, .2, 0), .22, 'steel', seg=14, rings=8).rot('y', a + 45)
for y, r in ((16.2, .5), (10, .38), (8.2, .38)): R0 = float(np.interp(y, [8, 12, 16, 19.5], [2.1, 2.25, 2.2, 1.9])); lathe([(r, -.14), (r + .14, -.14), (r + .14, .1), (r + .06, .16), (r, .1)], 'steel', 'z', (0, y, R0), seg=28, close=True); cyl((0, y, R0 - .02), r, .08, 'screen', 'z', seg=24); [cyl((math.cos(b) * (r + .07), y + math.sin(b) * (r + .07), R0 + .13), .025, .05, 'darksteel', 'z', seg=6) for b in np.linspace(0, 2 * pi, 10, endpoint=False)]
box((0, 4.0, 1.70), (.95, 1.7, .34), 'dgrey', r=.05, rot=(6, 0, 0)); box((0, 4.0, 1.76), (.8, 1.5, .34), 'red', r=.05, rot=(6, 0, 0)); box((.27, 4.0, 1.95), (.05, .2, .05), 'steel', r=.015); [cyl((0, 27.0, 0), .035, 1.5, 'steel', 'y', seg=8), ball((0, 27.8, 0), .11, 'red', seg=12, rings=8)]
finish('rocket', 512, 2.0)
