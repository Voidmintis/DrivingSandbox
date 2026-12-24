from kit import *
# BELAZ 75710: 20.6 m long, 9.87 m wide, 8.2 m high, wheelbase 8 m, eight 59/80R63 tyres (4.03 m tall, 1.5 m wide). Two axles, four tyres on each.
reset(paint=(0xf6b40e, .05, .38, {}), blue=(0x1c4fa8, .05, .42, {}), blue2=(0x123a80, .05, .45, {}))
R, W, ZA = 2.01, 1.46, 4.0
def bx(x0, x1, y0, y1, z0, z1, mat, nd='root', r=.03, seg=1): return box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), mat, nd, r, seg=seg)
def sym(f):
    for s in (1, -1): f(s)
# ---------- wheels: two tyres to a corner ----------
def tyre(nd, c, s):
    x, y, z = c; w = W / 2; rim = .92
    lathe([(rim, -w * .72), (rim + .12, -w * .86), (rim + .45, -w), (R - .28, -w * .98), (R - .07, -w * .86), (R - .05, -w * .8), (R - .05, w * .8), (R - .07, w * .86), (R - .28, w * .98), (rim + .45, w), (rim + .12, w * .86), (rim, w * .72)], 'rubber', 'x', c, nd, 40)
    for i in range(26):                                      # deep quarry tread, two staggered rows
        for q in (1, -1): a = 360 / 26 * (i + (.5 if q > 0 else 0)); box((q * W * .235, R - .035, 0), (W * .44, .1, .27), 'rubber', nd, .02, (0, q * 13, 0), 1).rot('x', a).move(c)
    [lathe([(R - .5, q * w * .985), (R - .44, q * w * 1.012), (R - .38, q * w * .985)], 'black', 'x', c, nd, 40) for q in (1, -1)]
def corner(k, s, z):
    nd = 'wheel_' + k; node(nd, (s * 3.06, R, z)); [tyre(nd, (s * x, R, z), s) for x in (2.27, 3.86)]
    f = s * 4.42; c = (0, R, z)
    lathe([(.95, s * 1.6), (.95, s * 4.46), (.9, s * 4.5), (.86, s * 4.46), (.84, s * 4.1), (.6, s * 4.02), (.5, s * 4.16), (.0, s * 4.2)], 'paint', 'x', c, nd, 32)
    lathe([(.0, s * 4.46), (.34, s * 4.46), (.42, s * 4.4), (.42, s * 4.1)], 'blue', 'x', c, nd, 24); cyl((s * 4.5, R, z), .16, .08, 'steel', 'x', nd, 16, bevel=.02)
    for i in range(20): a = i * pi / 10; cyl((s * 4.08, R + math.cos(a) * .73, z + math.sin(a) * .73), .038, .1, 'steel', 'x', nd, 6)
    for i in range(8): a = i * pi / 4; cyl((s * 4.46, R + math.cos(a) * .26, z + math.sin(a) * .26), .03, .06, 'chrome', 'x', nd, 6)
    cyl((s * 1.7, R, z), .86, .5, 'darksteel', 'x', nd, 28, bevel=.04)
for k, s, z in (('FL', 1, ZA), ('FR', -1, ZA), ('RL', 1, -ZA), ('RR', -1, -ZA)): corner(k, s, z)
# ---------- frame, axles, suspension ----------
sym(lambda s: prism([(8.0, 1.9), (8.0, 2.9), (3, 3.05), (-3, 3.05), (-6.2, 3.3), (-7.1, 3.3), (-7.1, 2.6), (-5.6, 2.3), (-2.6, 2.0), (3, 1.75)], 'x', s * .72, s * 1.12, 'blue2').bevel(.05, 1))
[bx(-.75, .75, 2.05, 2.8, z - .25, z + .25, 'blue2') for z in (7.3, 2.0, -.2, -2.2, -6.5)]
for z in (ZA, -ZA):
    cyl((0, R, z), .78, 3.0, 'darksteel', 'x', seg=28, bevel=.06); ball((0, R, z), 1.02, 'darksteel', seg=24, rings=14, s=(.8, 1, 1)); lathe([(.8, -.1), (.92, -.1), (.92, .1), (.8, .1)], 'steel', 'x', (0, R, z), seg=28, close=True)
    sym(lambda s: (cyl((s * 1.32, 2.55, z + .55), .24, .8, 'darksteel', seg=18, bevel=.03), cyl((s * 1.32, 3.2, z + .55), .17, .9, 'chrome', seg=18), cyl((s * 1.32, 3.7, z + .55), .3, .5, 'blue', seg=18, bevel=.03)))
    sym(lambda s: tube([(s * .85, 2.1, z), (s * .6, 2.35, z - 2.0 * (1 if z > 0 else -1))], .14, 'steel', seg=10))
# engines, tanks and pipes you can see from the side
sym(lambda s: (bx(s * .2, s * 1.55, 2.9, 4.4, 4.6, 7.4, 'dgrey', r=.08), [cyl((s * 1.62, 3.9, 5.0 + i * .42), .13, .16, 'darksteel', 'x', seg=12) for i in range(6)], tube([(s * 1.5, 4.2, 5.0), (s * 1.5, 4.5, 3.6), (s * 1.3, 4.35, 2.8), (s * 1.3, 3.6, 1.5)], .16, 'hot', seg=10)))
def tank(s):
    cyl((s * 2.55, 2.55, 0), .72, 2.7, 'blue', 'z', seg=28, bevel=.1); [cyl((s * 2.55, 2.55, z), .75, .12, 'darksteel', 'z', seg=28) for z in (-.8, .8)]; [bx(s * 1.0, s * 2.1, 2.5, 2.72, z - .08, z + .08, 'blue2') for z in (-.8, .8)]; cyl((s * 2.55, 3.32, .3), .12, .12, 'steel', seg=12)
sym(tank)
# ---------- the deck over the front wheels, cab, cabinets ----------
DY = 4.62
bx(-4.85, 4.85, DY - .16, DY, 3.0, 8.35, 'paint', r=.03); [bx(-4.8, 4.8, DY - .42, DY - .16, z - .09, z + .09, 'blue2', r=.02) for z in (3.4, 5.0, 6.6, 8.1)]
for i in range(20): bx(-4.6, 4.6, DY, DY + .012, 3.25 + i * .25, 3.29 + i * .25, 'dgrey', r=0)
ARCH = [(ZA - 2.5, 4.46), (ZA - 2.5, 3.72)] + [(ZA + 2.36 * math.cos(q), R + 2.36 * math.sin(q)) for q in np.linspace(pi * .76, pi * .24, 9)] + [(ZA + 2.5, 3.72), (ZA + 2.5, 4.46)]
sym(lambda s: prism(ARCH, 'x', s * 1.75, s * 4.85, 'paint').bevel(.02, 1))
# front face: a tall radiator between two blue shoulders, with a louvred grille
node('grille', (0, 3.4, 8.42))
bx(-2.05, 2.05, 1.72, DY + .5, 7.7, 8.4, 'paint', r=.08, seg=2).cut(bx(-1.72, 1.72, 2.1, DY + .2, 8.15, 8.8, 'black', r=0)); bx(-1.72, 1.72, 2.1, DY + .2, 8.1, 8.2, 'black', 'grille', r=0)
[box((0, 2.24 + i * .215, 8.27), (3.42, .035, .19), 'dgrey', 'grille', rot=(-28, 0, 0)) for i in range(13)]; [bx(x - .035, x + .035, 2.1, DY + .2, 8.24, 8.4, 'trim', 'grille', r=.01) for x in (-1.72, -.86, 0, .86, 1.72)]
sym(lambda s: (bx(s * 2.05, s * 4.85, 3.35, DY - .02, 7.95, 8.36, 'blue', r=.05), ))
node('bumper_F', (0, 1.6, 8.5)); prism([(-4.7, 1.25), (4.7, 1.25), (4.7, 1.95), (2.2, 1.95), (2.0, 1.72), (-2.0, 1.72), (-2.2, 1.95), (-4.7, 1.95)], 'z', 8.3, 8.75, 'blue', 'bumper_F').bevel(.06, 2); [bx(s * 1.1, s * 1.4, 1.3, 1.68, 7.6, 8.36, 'blue2') for s in (1, -1)]
[box((x, 1.6, 8.76), (.34, .5, .012), 'white' if i % 2 else 'red', 'bumper_F', rot=(0, 0, 0)) for i, x in enumerate(np.linspace(-4.45, 4.45, 22))]
for k, s in (('L', 1), ('R', -1)):
    node('lamp_' + k, (s * 3.4, 3.85, 8.42))
    for x in (2.6, 3.1, 3.75, 4.25): lathe([(0, .0), (.17, .0), (.2, -.04), (.2, -.12), (0, -.14)], 'trim', 'z', (s * x, 3.9, 8.48), 'lamp_' + k, 20); cyl((s * x, 3.9, 8.485), .155, .02, 'head', 'z', 'lamp_' + k, 20)
    box((s * 3.42, 3.52, 8.4), (1.7, .1, .06), 'amber', 'lamp_' + k, .01)
# ladders: two flights climb across the front to the deck, with proper treads and rails
def rail(path, h=1.0, nd='root', step=1.0, r=.028, mat='paint'):
    P = [np.array(p, float) for p in path]; up = np.array([0, h, 0]); tube([tuple(p + up) for p in P], r, mat, nd, 6); tube([tuple(p + up * .52) for p in P], r * .75, mat, nd, 6)
    for a, b in zip(P[:-1], P[1:]):
        n = max(1, round(np.linalg.norm(b - a) / step))
        for i in range(n + 1): q = a + (b - a) * i / n; tube([tuple(q), tuple(q + up)], r, mat, nd, 6)
def stair(a, b, w, nd, n):                                    # a: foot, b: top; w: tread width along z
    a, b = np.array(a, float), np.array(b, float)
    for q in (0, w): tube([tuple(a + (0, 0, q)), tuple(b + (0, 0, q))], .055, 'blue', nd, 6)
    for i in range(n): p = a + (b - a) * (i + .5) / n; box((p[0], p[1], p[2] + w / 2), (.27, .04, w), 'steel', nd, .008, seg=1)
for k, s in (('L', 1), ('R', -1)):
    nd = node('ladder_' + k, (s * 2.6, 3.2, 8.8)); stair((s * 4.55, 1.95, 8.42), (s * 2.35, DY, 8.42), .62, nd, 12); rail([(s * 4.55, 1.95, 9.06), (s * 2.35, DY, 9.06)], .95, nd, .9); box((s * 1.95, DY - .03, 8.75), (.95, .05, .72), 'steel', nd, .01)
    tube([(s * 4.62, .55, 8.68), (s * 4.62, 1.95, 8.68)], .035, 'steel', nd, 6); tube([(s * 4.22, .55, 8.68), (s * 4.22, 1.95, 8.68)], .035, 'steel', nd, 6); [tube([(s * 4.62, .6 + i * .33, 8.68), (s * 4.22, .6 + i * .33, 8.68)], .025, 'steel', nd, 6) for i in range(4)]
rail([(-1.45, DY, 8.3), (1.45, DY, 8.3)], 1.05, step=1.0); sym(lambda s: (rail([(s * 2.5, DY, 8.3), (s * 4.78, DY, 8.3), (s * 4.78, DY, 3.1)], 1.05, step=1.15)))
sym(lambda s: tube([(s * 1.55, DY + .5, 9.06), (s * 1.55, DY + 1.0, 9.06), (s * 1.5, DY + 1.05, 8.3)], .028, 'paint', seg=6))
# cab: on the driver's (left) side of the deck
CX, CW, CZ0, CZ1, CT = 3.05, 1.22, 4.5, 7.35, DY + 2.5
prof = [(CZ0, DY + .02), (CZ1, DY + .02), (CZ1 + .12, DY + 1.0), (CZ1 - .14, CT), (CZ0, CT)]
cab = prism(prof, 'x', CX - CW, CX + CW, 'paint').bevel(.09, 3); solid = cab.copy(); cav = prism([(CZ0 + .09, DY + .1), (CZ1 - .09, DY + .1), (CZ1 + .02, DY + 1.0), (CZ1 - .24, CT - .1), (CZ0 + .09, CT - .1)], 'x', CX - CW + .08, CX + CW - .08, 'liner'); cab.cut(cav)
FW = [(CX - CW + .16, DY + 1.05), (CX + CW - .16, DY + 1.05), (CX + CW - .16, CT - .22), (CX - CW + .16, CT - .22)]; SW = [(CZ0 + .28, DY + 1.05), (CZ1 - .16, DY + 1.05), (CZ1 - .3, CT - .22), (CZ0 + .28, CT - .22)]; BW = [(CX - .8, DY + 1.1), (CX + .8, DY + 1.1), (CX + .8, CT - .25), (CX - .8, CT - .25)]
for q, ax, a, b in ((FW, 'z', CZ1 - .5, CZ1 + .4), (SW, 'x', CX + CW - .2, CX + CW + .2), (SW, 'x', CX - CW - .2, CX - CW + .2), (BW, 'z', CZ0 - .2, CZ0 + .2)):
    q = off(off(q, -.08), .08); skin(solid, q, ax, a, b, 'glass', -.012); skin(solid, off(q, .06), ax, a, b, 'trim', .006, q); cab.cut(prism(q, ax, a, b, 'trim'))
solid.drop(); skin_d = node('door_L', (CX + CW, DY + 1.1, CZ1 - .6)); bx(CX + CW - .005, CX + CW + .02, DY + .16, DY + .98, CZ0 + .5, CZ1 - .55, 'blue', 'door_L', r=.01); bx(CX + CW + .02, CX + CW + .06, DY + .85, DY + .9, CZ0 + .62, CZ0 + .85, 'chrome', 'door_L', r=.01)
bx(CX - CW - .12, CX + CW + .12, CT, CT + .1, CZ0 - .1, CZ1 + .25, 'blue', r=.04); bx(CX - .6, CX + .6, CT + .1, CT + .42, CZ0 + .35, CZ0 + 1.4, 'white', r=.05); [bx(CX - .5, CX + .5, CT + .2 + i * .06, CT + .22 + i * .06, CZ0 + 1.4, CZ0 + 1.42, 'black', r=0) for i in range(3)]
cyl((CX - .9, CT + .22, CZ1 - .2), .1, .22, 'amber', seg=14, bevel=.02); [cyl((CX + x, CT + .2, CZ1 + .12), .11, .1, 'head', 'z', seg=16) for x in (-.5, .5)]; [cyl((CX + x, CT + .2, CZ1 + .04), .13, .12, 'trim', 'z', seg=16) for x in (-.5, .5)]
# cab inside: seats, dash, wheel, levers
seat((CX, DY + .55, 5.75), .56, mat='leather', mat2='blue', back=.78, tilt=10); bx(CX - .3, CX + .3, DY + .1, DY + .55, 5.5, 6.0, 'dgrey', r=.04); seat((CX - .72, DY + .5, 5.55), .44, mat='leather', mat2='fabric', back=.62, tilt=6); bx(CX - .92, CX - .52, DY + .1, DY + .5, 5.35, 5.75, 'dgrey', r=.03)
prism([(CZ1 - .12, DY + .1), (CZ1 - .12, DY + 1.0), (CZ1 - .45, DY + 1.02), (CZ1 - .72, DY + .82), (CZ1 - .66, DY + .72), (CZ1 - .4, DY + .6), (CZ1 - .35, DY + .1)], 'x', CX - CW + .1, CX + CW - .1, 'plastic').bevel(.02, 1)
steering('steering', (CX, DY + 1.0, CZ1 - .86), 32, .23)
bx(CX + .42, CX + .72, DY + .1, DY + .72, 5.4, 6.5, 'plastic', r=.03); [(tube([(CX + .57, DY + .72, z), (CX + .57, DY + .96, z + .03)], .012, 'steel', seg=6), ball((CX + .57, DY + .98, z + .03), .032, m, seg=10, rings=8)) for z, m in ((6.3, 'black'), (6.1, 'red'), (5.9, 'yellow'))]
[box((CX + x, DY + .93, CZ1 - .565), (.05, .035, .01), m, rot=(-52, 0, 0)) for x, m in ((-.75, 'red'), (-.67, 'green'), (-.59, 'amber'), (.55, 'pink'), (.63, 'white'), (.71, 'amber'))]; [box((CX + x, DY + .32, CZ1 - .5), (.13, .2, .03), 'steel', rot=(-30, 0, 0)) for x in (-.14, .16)]
for k, x in (('L', 4.78), ('R', -4.78)): s = 1 if k == 'L' else -1; nd = node('mirror_' + k, (x, DY + 1.6, 8.2)); tube([(x, DY + 1.0, 8.28), (x, DY + 2.1, 8.28), (x + s * .28, DY + 2.1, 8.32)], .03, 'trim', nd, 6); bx(x + s * .1, x + s * .5, DY + 1.35, DY + 2.05, 8.27, 8.37, 'trim', nd, r=.04); bx(x + s * .13, x + s * .47, DY + 1.4, DY + 2.0, 8.255, 8.272, 'chrome', nd, r=.01)
# right side of the deck: electrical cabinets with louvres; air cleaners along the back
bx(-4.35, -1.7, DY, DY + 2.05, 4.35, 6.6, 'paint', r=.07, seg=2); bx(-4.38, -1.67, DY + 1.55, DY + 1.8, 4.32, 6.63, 'blue', r=.02); [box((-1.9 - i * .85 - .4, DY + .75, 6.62), (.68, 1.2, .03), 'paint', r=.015, seg=1) for i in range(3)]; [box((-1.9 - i * .85 - .4, DY + .45 + j * .1, 6.645), (.5, .03, .02), 'dgrey', rot=(-30, 0, 0)) for i in range(3) for j in range(7)]
[lathe([(0, 0), (.42, 0), (.46, .06), (.46, .9), (.36, 1.02), (.2, 1.05), (0, 1.05)], 'grey', 'y', (x, DY, 3.65), seg=22) for x in (-3.9, -2.8, -1.4, 1.4)]; [cyl((x, DY + 1.12, 3.65), .24, .16, 'dgrey', seg=18, bevel=.03) for x in (-3.9, -2.8, -1.4, 1.4)]
sym(lambda s: (tube([(s * .55, DY, 4.2), (s * .55, DY + .8, 4.2)], .15, 'hot', seg=12), cyl((s * .55, DY + .85, 4.2), .17, .14, 'steel', seg=12, hole=.13)))
# ---------- dump bed: hinged at the back of the frame, lifted from the front ----------
HZ, HY = -6.75, 3.62; node('bed', (0, HY, HZ)); BD = 'bed'
F = [(2.55, 4.12), (-6.0, 4.42), (-11.25, 5.85)]             # the floor: nearly level, then the tail kicks up so nothing rolls out
IW, OW = 4.28, 4.62
prism([(2.75, 4.0), (2.75, 4.12), (2.55, 4.12), F[1], F[2], (-11.3, 5.7), (-6.05, 4.2), (2.55, 3.94)], 'x', -OW, OW, 'paint', BD).bevel(.02, 1)
prism([(2.55, 4.128), (F[1][0], F[1][1] + .008), (F[2][0], F[2][1] + .008), (F[2][0], F[2][1] + .03), (F[1][0], F[1][1] + .03), (2.55, 4.15)], 'x', -IW, IW, 'steel', BD)
SP = [(2.75, 4.0), (3.25, 7.05), (-10.35, 7.35), (-11.3, 6.75), (-11.3, 5.75), (-6.05, 4.25)]
def side(s):
    prism(SP, 'x', s * IW, s * OW, 'paint', BD).bevel(.03, 1); prism([(3.3, 6.9), (3.3, 7.2), (-10.45, 7.52), (-10.4, 7.2)], 'x', s * (IW - .06), s * (OW + .22), 'blue', BD).bevel(.04, 1)
    for i in range(8): z = 1.9 - i * 1.55; y0 = np.interp(-z, [-2.55, 6, 11.25], [4.1, 4.4, 5.8]); y1 = 7.0 - z * .02; box((s * (OW + .09), (y0 + y1) / 2, z), (.2, y1 - y0, .3), 'paint', BD, .03, taper=(1, .8), seg=1)
    prism([(2.7, 4.0), (-6.1, 4.25), (-11.3, 5.72), (-11.3, 5.95), (-6.1, 4.5), (2.7, 4.25)], 'x', s * OW, s * (OW + .22), 'blue', BD).bevel(.03, 1)
sym(side)
prism([(2.55, 4.0), (2.85, 4.0), (3.45, 7.5), (3.15, 7.5)], 'x', -OW, OW, 'paint', BD).bevel(.03, 1); [prism([(2.86, 4.1), (3.1, 4.1), (3.68, 7.35), (3.44, 7.45)], 'x', x - .14, x + .14, 'paint', BD).bevel(.02, 1) for x in np.linspace(-3.9, 3.9, 7)]; prism([(3.0, 5.4), (3.32, 5.4), (3.4, 5.8), (3.08, 5.8)], 'x', -OW, OW, 'blue', BD).bevel(.02, 1)
prism([(3.05, 7.3), (3.5, 7.35), (9.15, 7.95), (9.3, 8.0), (9.3, 8.12), (3.0, 7.55)], 'x', -4.85, 4.85, 'paint', BD).bevel(.03, 1); [prism([(3.3, 7.52), (9.25, 8.08), (9.25, 8.2), (3.3, 7.74)], 'x', x - .09, x + .09, 'paint', BD).bevel(.02, 1) for x in np.linspace(-4.2, 4.2, 8)]; bx(-4.9, 4.9, 7.93, 8.2, 9.24, 9.36, 'blue', BD, r=.03); sym(lambda s: prism([(3.0, 7.2), (9.35, 7.92), (9.35, 8.2), (3.0, 7.75)], 'x', s * 4.78, s * 4.93, 'blue', BD).bevel(.02, 1))
[box((x, 4.0, -1.6), (.34, .5, 8.6), 'blue2', BD, .04, (2.0, 0, 0), 1) for x in (-1.0, 1.0)]; [bx(-OW, OW, 3.86 + (.3 if z < -5 else 0) + max(0, -z) * .035, 4.1 + max(0, -z) * .035, z - .16, z + .16, 'blue2', BD, r=.03) for z in (1.4, -.6, -2.6, -4.6)]
[box((x, 4.95, -8.6), (.3, .36, 5.0), 'blue2', BD, .04, (15.3, 0, 0), 1) for x in (-3, -1, 1, 3)]
sym(lambda s: (cyl((s * 1.35, HY, HZ), .34, .36, 'blue2', 'x', BD, 20, bevel=.04), bx(s * 1.17, s * 1.53, HY, 4.3, HZ - .3, HZ + .3, 'blue2', BD), cyl((s * 1.05, HY, HZ), .3, .3, 'darksteel', 'x', seg=20, bevel=.03), cyl((s * 1.2, HY, HZ), .14, 1.0, 'chrome', 'x', seg=14)))
sym(lambda s: [box((s * 4.55, 6.25 + i * .16, -11.33), (.3, .12, .04), 'tail', BD, .01) for i in range(2)])
# hoist: a two-stage cylinder each side. The game stretches and turns them
for k, s in (('L', 1), ('R', -1)):
    a = node('ram_' + k, (s * 1.42, 2.45, -.9)); cyl((s * 1.42, 2.45, -.9), .3, .3, 'darksteel', 'x', a, 18, bevel=.03); lathe([(0, 0), (.27, 0), (.27, 1.62), (.2, 1.68), (.2, 1.72), (0, 1.72)], 'blue', 'y', (s * 1.42, 2.45, -.9), a, 20)
    b = node('mid_' + k, (s * 1.42, 2.45, -.9), a); lathe([(0, .1), (.205, .1), (.205, 1.66), (0, 1.66)], 'steel', 'y', (s * 1.42, 2.45, -.9), b, 18); c = node('rod_' + k, (s * 1.42, 2.45, -.9), a); lathe([(0, .1), (.14, .1), (.14, 1.7), (.0, 1.7)], 'chrome', 'y', (s * 1.42, 2.45, -.9), c, 16); cyl((s * 1.42, 2.45 + 1.7, -.9), .2, .26, 'darksteel', 'x', c, 16, bevel=.02)
bx(-1.6, 1.6, 2.2, 2.6, -1.05, -.75, 'blue2')
finish('belaz', 1024, 3.0, samples=40)
