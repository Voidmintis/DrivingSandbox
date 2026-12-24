from kit import *
# Lockheed CL-1201 as studied in 1969: 170 m long, 340 m span, 46 m high. Tailless crescent wing, four cruise engines at the rear, 182 lift engines:
# two banks of 24 that slide out of the forward fuselage, and 134 along the wings behind the rear spar. Logistics (cargo) layout, tail ramp.
reset(paint=(0xe9ecef, .1, .36, {}), paint2=(0xb9c0c8, .25, .4, {}), lwell=(0x1b1e23, .3, .7, {}), stripe=(0x1f3f86, .05, .4, {}))
CY = 14.5
def ring(z, cy, w, t, b, p=2.6, n=56):
    out = []
    for a in np.linspace(0, 2 * pi, n, endpoint=False): c, s = math.cos(a), math.sin(a); out.append((w * math.copysign(abs(c) ** (2 / p), c), cy + (t if s > 0 else b) * math.copysign(abs(s) ** (2 / p), s), z))
    return out
SEC = [(88, 13.4, .25, .25, .25, 2), (87.2, 13.5, 1.1, .95, .95, 2), (85, 13.7, 2.4, 2.1, 2.2, 2.1), (81.5, 13.9, 4.3, 4.2, 4.0, 2.2), (77.5, 14.1, 6.0, 6.6, 5.8, 2.3), (73, 14.3, 7.5, 8.3, 7.4, 2.4), (66, 14.5, 8.8, 9.6, 9.0, 2.5), (56, CY, 9.5, 10, 9.9, 2.6), (30, CY, 9.6, 10, 10, 2.7), (0, CY, 9.6, 10, 10, 2.7), (-40, CY, 9.6, 10, 10, 2.7), (-54, CY, 9.6, 10, 10, 2.7), (-62, 15.6, 9.2, 8.9, 8.2, 2.5), (-70, 17.2, 7.8, 7.2, 5.6, 2.4), (-77, 18.6, 5.2, 4.9, 3.4, 2.2), (-81, 19.4, 2.6, 2.4, 1.8, 2), (-82.4, 19.7, .3, .3, .3, 2)]
def dense(S, k=3):
    from scipy.interpolate import PchipInterpolator as Pc
    S = sorted(S); z = [s[0] for s in S]; f = Pc(z, np.array([s[1:] for s in S])); out = []
    for a, b in zip(z[:-1], z[1:]): out += list(np.linspace(a, b, k, endpoint=False))
    return [(q, *f(q)) for q in out + [z[-1]]]
fus = loft([ring(*s) for s in dense(SEC, 2)], 'paint'); fus.ang = 40; solid = fus.copy(); solid.ang = 40
# the hold: 13.4 m wide, 8.9 m high, open at the back
FL, CE, HB = 6.4, 15.3, -56.0; hold = [(-5.6, FL), (-6.7, 7.8), (-6.7, CE - .5), (-6.3, CE), (6.3, CE), (6.7, CE - .5), (6.7, 7.8), (5.6, FL)]
fus.cut(prism(hold, 'z', HB - .01, .2, 'liner')); fus.cut(prism([(HB + .01, 2), (HB + .01, CE), (-77.6, CE - .1), (-79.5, 14.4), (-79.5, 2)], 'x', -6.5, 6.5, 'liner'))
fus.cut(box((0, 17.2, -5.7), (15, 4.2, 11.6), 'liner'))      # the rear stairs come up here
# recesses for the two sliding banks
ZB0, ZB1 = 38.6, 73.4; fus.cut(box((0, 10.4, (ZB0 + ZB1) / 2), (30, 4.3, ZB1 - ZB0), 'lwell'))
bx = lambda x0, x1, y0, y1, z0, z1, mat, nd='root', r=.04, seg=1: box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), mat, nd, r, seg=seg)
bx(-1.3, 1.3, 9.72, 12.6, ZB0, ZB1, 'lwell'); bx(-1.3, 1.3, 8.2, 9.7, ZB0, ZB1, 'lwell', node('core', (0, 9, 56)))
# ---------- skin details ----------
sk = lambda poly, ax, a, b, mat, lift=.02, hole=None: skin(solid, poly, ax, a, b, mat, lift, hole)
for z in list(range(-50, 30, 10)) + [30, 76]: sk([(-12, 0), (12, 0), (12, 30), (-12, 30)], 'z', z - .05, z + .05, 'grey', .015)
for a, b in ((4, 12), (-12, -4)):
    sk([(80, 14.6), (-74, 14.6), (-74, 15.5), (80, 15.5)], 'x', a, b, 'stripe', .02); sk([(84, 0), (72, 9.0), (-58, 9.0), (-58, 0)], 'x', a, b, 'paint2', .012)
    for z in list(range(-48, 0, 4)) + list(range(32, 66, 4)): w = off(off([(z - .32, 16.8), (z + .32, 16.8), (z + .32, 17.7), (z - .32, 17.7)], -.25), .25); sk(w, 'x', a, b, 'black', .03); sk(off(w, .1), 'x', a, b, 'dgrey', .02, w)
    for z in (62, 27, -6): d = off(off([(z - .8, 15.7), (z + .8, 15.7), (z + .8, 18.5), (z - .8, 18.5)], -.2), .2); sk(off(d, .07), 'x', a, b, 'dgrey', .022, d)
WZ = [(.2, 18.0, 2.15, 19.3), (2.45, 17.9, 4.0, 19.0)]
for s in (1, -1):
    for x0, y0, x1, y1 in WZ: w = [(s * x0, y0), (s * x1, y0 - .05), (s * x1 * .94, y1 - .06), (s * x0, y1)]; w = off(off(w, -.12), .12); sk(w, 'z', 74, 84, 'black', .05); sk(off(w, .12), 'z', 74, 84, 'dgrey', .03, w)
    for z0, z1 in ((77.6, 76.2), (75.9, 74.2)): w = off(off([(z0, 17.8), (z1, 17.8), (z1 - .1, 19.0), (z0 - .4, 18.9)], -.12), .12); sk(w, 'x', *((3, 9) if s > 0 else (-9, -3)), 'black', .05); sk(off(w, .1), 'x', *((3, 9) if s > 0 else (-9, -3)), 'dgrey', .03, w)
sk([(-7, 26), (7, 26), (7, -8), (-7, -8)], 'y', 20, 30, 'paint2', .03); [sk([(-6 + i * 3 - .06, 25), (-6 + i * 3 + .06, 25), (-6 + i * 3 + .06, -7), (-6 + i * 3 - .06, -7)], 'y', 20, 30, 'grey', .04) for i in range(5)]      # the big hatch over the reactor
c = [(4.6 * math.cos(a), 13 + 4.6 * math.sin(a)) for a in np.linspace(0, 2 * pi, 40, endpoint=False)]; sk(c, 'y', 20, 30, 'yellow', .05, [(x * .94, 13 + (z - 13) * .94) for x, z in c]); solid.drop()
# ---------- the crescent wing ----------
ws = [(0, 43, -37, 16.4, .125), (8, 37, -38.5, 16.4, .125), (20, 22.5, -43, 16.6, .12), (45, -4.0, -50.5, 17.4, .115), (75, -26.5, -60.5, 18.6, .105), (105, -46.0, -70.0, 19.9, .10), (140, -60.5, -76.0, 21.5, .095), (164, -69.0, -79.8, 22.6, .09), (169, -72.5, -80.4, 22.9, .07), (170, -76.0, -80.6, 23.0, .05)]
from scipy.interpolate import PchipInterpolator as Pc
WF = Pc([w[0] for w in ws], np.array([w[1:] for w in ws])); wat = lambda x: WF(abs(x))
def foil(x, le, te, y, t, n=14):
    c = le - te; out = []
    for i in range(n + 1): u = (1 - math.cos(pi * i / n)) / 2; h = 5 * t * (.2969 * u ** .5 - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4); out.append((u, h))
    return [(x, y + h * c * 1.1, le - u * c) for u, h in out] + [(x, y - h * c * .75, le - u * c) for u, h in out[1:-1]][::-1]
def surf(x, z):                                              # top and bottom of the wing at a spot
    le, te, y, t = wat(x); u = np.clip((le - z) / (le - te), 0, 1); h = 5 * t * (.2969 * u ** .5 - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4) * (le - te); return y + h * 1.1, y - h * .75
XS = [8.3, 12, 20, 30, 45, 60, 75, 90, 105, 122, 140, 152, 164, 169, 170]
LIFT = []                                                    # every lift engine: x, y top, y bottom, z
for i in range(23):
    x = 13 + i * 4.05; le, te, y, t = wat(x); k = 3 if i < 21 else 2; c = le - te
    for j in range(k): z = te + 5.2 + j * 3.75 + max(0, (c - 40) * .06); a, b = surf(x, z); LIFT.append((x, a, b, z))
for s, SK in ((1, 'L'), (-1, 'R')):
    G_ = on('wing_' + SK, (s * 9, 16, 0)); G_.__enter__()
    W = loft([[(s * p[0], p[1], p[2]) for p in foil(x, *wat(x))] for x in XS], 'paint'); W.ang = 45
    def wsk(poly, mat, lift, top=True, hole=None): return skin(W, [(s * x, z) for x, z in poly], 'y', *((17.0, 40) if top else (0, 17)), mat, lift, None if hole is None else [(s * x, z) for x, z in hole])
    ed = lambda f, xs: [(x, wat(x)[1] + (wat(x)[0] - wat(x)[1]) * f) for x in xs]
    xs = np.linspace(11, 168, 34)
    for f in (.12, .62): skin(W, [(s * x, z) for x, z in ed(f, xs) + [(x, z + .16) for x, z in ed(f, xs)][::-1]], 'y', 0, 40, 'grey', .02)      # spar lines
    for x in range(24, 168, 12): le, te = wat(x)[:2]; skin(W, [(s * (x - .08), le), (s * (x + .08), le), (s * (x + .08), te), (s * (x - .08), te)], 'y', 0, 40, 'grey', .018)
    for x0, x1 in ((14, 58), (60, 104), (108, 134), (136, 163)): q = np.linspace(x0, x1, 8); P0 = ed(.012, q) + ed(.075 if x0 < 100 else .2, q)[::-1]; skin(W, [(s * x, z) for x, z in P0], 'y', 0, 40, 'paint2', .03)      # elevons and flaps
    q = [(x, z) for x, z in [(11, wat(11)[1] + 2.6), (102.6, wat(102.6)[1] + 2.6), (102.6, wat(102.6)[1] + 13.6), (95, wat(95)[1] + 14.4), (45, wat(45)[1] + 15.4), (11, wat(11)[1] + 18.2)]]; wsk(q, 'paint2', .03)
    for x, a, b, z in LIFT:                                  # each lift engine: a round well through the wing with a ring above and a nozzle below
        lathe([(1.36, a - .5), (1.36, a + .1), (1.5, a + .12), (1.62, a + .02), (1.62, a - .5)], 'steel', 'y', (s * x, 0, z), seg=14, close=True); cyl((s * x, a + .035, z), 1.36, .03, 'lwell', seg=14); lathe([(1.5, b + .5), (1.5, b - .16), (1.36, b - .3), (1.18, b - .3), (1.18, b + .3)], 'hot', 'y', (s * x, 0, z), seg=14); cyl((s * x, b - .1, z), 1.2, .03, 'lwell', seg=14)
    lathe([(0, 1.2), (.35, .8), (.42, 0), (.3, -1.4), (0, -1.6)], 'tail' if s > 0 else 'green', 'z', (s * 170, 23, -75), seg=12)
    G_.__exit__()
# root fairing
for s in (1, -1): loft([[(s * (8.2 + 3.4 * k * math.cos(a)), 16.4 + 5.2 * k * math.sin(a), z) for a in np.linspace(-pi / 2, pi / 2, 12)] + [(s * 8.0, 16.4 + 5.2 * k, z), (s * 8.0, 16.4 - 5.2 * k, z)] for z, k in ((44, .15), (36, .75), (15, 1.05), (-20, 1.0), (-36, .6), (-44, .12))], 'paint').ang = 60
# ---------- four cruise engines on one deep pylon wing above the tail ----------
def pyl(z0, z1, y, x0, x1, t): return loft([[(x, y + h, z) for z, h in ((z0, 0), (z0 - 1.5, t * .7), (z0 - 5, t), (z1 + 4, t * .6), (z1, 0), (z1 + 4, -t * .6), (z0 - 5, -t), (z0 - 1.5, -t * .7))] for x in np.linspace(x0, x1, 3)], 'paint')
pyl(-46, -66, 22.2, -31, 31, 1.0).ang = 50
for i, x in enumerate((30, 15.6, -15.6, -30)):
    z0, y = -41.0, 24.4; n = node(f'eng_{i}', (x, y, z0)); T = lathe([(3.5, -2.2), (3.62, -.7), (3.95, .15), (4.25, .1), (4.55, -.9), (4.7, -4), (4.6, -11), (4.1, -17), (3.75, -19.4), (3.6, -19.4), (3.55, -14)], 'paint', 'z', (x, y, z0), n, 40); T.ang = 40
    lathe([(3.94, .15), (4.02, .32), (4.2, .26), (4.28, .08)], 'alloy', 'z', (x, y, z0), n, 40); lathe([(4.72, -4.4), (4.76, -4.7), (4.76, -5.5), (4.72, -5.8)], 'stripe', 'z', (x, y, z0), n, 40); lathe([(3.55, -2.2), (3.5, -4.4), (0, -4.6)], 'lwell', 'z', (x, y, z0), n, 32)
    f = node(f'cfan_{i}', (x, y, z0 - 2.6), n); lathe([(0, 1.7), (.45, 1.2), (.85, .2), (.95, -.8), (0, -.8)], 'dgrey', 'z', (x, y, z0 - 2.6), f, 20); [box((0, 2.15, 0), (.62, 2.7, .1), 'steel', f, .02, (0, 34, 0), 1).rot('z', a * 360 / 26).move((x, y, z0 - 2.6)) for a in range(26)]; box((.45, .55, .55), (.5, .12, .06), 'white', f).move((x, y, z0 - 2.6))
    lathe([(3.55, -14), (2.9, -16.5), (2.75, -20.6), (2.6, -20.6), (2.5, -16)], 'hot', 'z', (x, y, z0), n, 32); lathe([(2.0, -15), (1.75, -19), (.9, -22.3), (0, -23.4)], 'hot', 'z', (x, y, z0), n, 24); bx(x - .5, x + .5, 21.6, 24.4 - 3.6, -48, -58, 'paint', n, r=.15)
    [cyl((x + 4.72 * math.cos(a), y + 4.72 * math.sin(a), z0 - 8), .16, 4.5, 'paint2', 'z', n, 8) for a in (.5, 2.6)]
# one tall swept fin
F = loft([[(q[0], y, z0 - q[1] * (z0 - z1)) for q in ((0, 0), (t * .7, .1), (t, .3), (t * .6, .7), (0, 1), (-t * .6, .7), (-t, .3), (-t * .7, .1))] for y, z0, z1, t in ((22, -47, -79.5, 1.5), (26, -51.5, -80.2, 1.35), (36, -63, -82, .9), (45, -73.4, -83.8, .5), (46, -76, -84, .25))], 'paint', on('fin', (0, 24, -66)).n); F.ang = 45
skin(F, [(-75.6, 25), (-75.4, 25), (-79.6, 44.5), (-79.8, 44.5)], 'x', -4, 4, 'grey', .02); skin(F, [(-50, 25.6), (-81, 25.6), (-81, 26.6), (-51.2, 26.6)], 'x', -4, 4, 'stripe', .02); cyl((0, 46.1, -78), .25, .5, 'tail', seg=12, nd='fin')
# ---------- the two sliding banks of 24 lift engines ----------
BANK = []
for s, k in ((1, 'L'), (-1, 'R')):
    n = node('bank_' + k, (s * 8.6, 10.4, (ZB0 + ZB1) / 2)); x0, x1 = s * 9.0, s * 16.5
    P = loft([[(x0, y, z) if q == 0 else (x1 + s * d, y, z) for q, d, y, z in ((0, 0, 8.55, ZB0 + .3), (1, -.8, 8.55, ZB0 + .3), (1, 0, 9.3, ZB0 + .3), (1, 0, 11.6, ZB0 + .3), (1, -.8, 12.3, ZB0 + .3), (0, 0, 12.3, ZB0 + .3))], [(x0, y, z) if q == 0 else (x1 + s * d, y, z) for q, d, y, z in ((0, 0, 8.55, ZB1 - .3), (1, -.8, 8.55, ZB1 - .3), (1, 0, 9.3, ZB1 - .3), (1, 0, 11.6, ZB1 - .3), (1, -.8, 12.3, ZB1 - .3), (0, 0, 12.3, ZB1 - .3))]], 'paint2', n); P.bevel(.12, 1)
    for i in range(12):
        for j in range(2):
            x, z = s * (10.9 + j * 3.55), ZB0 + 1.75 + i * 2.845; BANK.append((s, x, z)); lathe([(1.18, 11.7), (1.18, 12.38), (1.29, 12.42), (1.4, 12.32), (1.4, 11.7)], 'steel', 'y', (x, 0, z), n, 14, close=True); cyl((x, 12.33, z), 1.18, .03, 'lwell', nd=n, seg=14); lathe([(1.32, 9), (1.32, 8.4), (1.2, 8.24), (1.04, 8.24), (1.04, 8.9)], 'hot', 'y', (x, 0, z), n, 14); cyl((x, 8.46, z), 1.06, .03, 'lwell', nd=n, seg=14)
    [bx(s * 1.6, s * 9.2, 9.0 + q, 9.5 + q, z - .3, z + .3, 'steel', n) for z in (42, 51, 60.5, 70) for q in (0, 2.2)]; [cyl((s * 4.6, 10.4, z), .32, 7.6, 'chrome', 'x', n, 14) for z in (46.5, 55.7, 65)]; bx(s * 16.4, s * 16.56, 9.6, 10.6, ZB0 + 1, ZB1 - 1, 'yellow', n)
# ---------- landing gear: 2.4 m wheels ----------
def leg(nm, x, z, top, nw, sx=1.25, sp=2.75):
    n = node(nm, (x, top, z)); L = (nw - 1) / 2; cyl((x, (top + 2.4) / 2, z), .5, top - 2.4, 'white', nd=n, seg=18, bevel=.05); cyl((x, 2.2, z), .34, 2.4, 'chrome', nd=n, seg=16); tube([(x, 1.2, z - L * sp), (x, 1.2, z + L * sp)], .34, 'darksteel', n, 10); tube([(x, 2.6, z), (x, top - .3, z + 3.4)], .18, 'white', n, 8); tube([(x, 2.6, z), (x, top - .3, z - 3.4)], .18, 'white', n, 8)
    for i in range(nw):
        zz = z + (i - L) * sp; tube([(x - sx - .5, 1.2, zz), (x + sx + .5, 1.2, zz)], .16, 'darksteel', n, 8)
        for q in (-1, 1): c = (x + q * sx, 1.2, zz); w = node(f'clw_{nm}_{i}{0 if q < 0 else 1}', c, n); lathe([(.55, -.4), (.8, -.48), (1.12, -.42), (1.2, -.3), (1.2, .3), (1.12, .42), (.8, .48), (.55, .4)], 'rubber', 'x', c, w, 26); lathe([(0, q * .3), (.3, q * .32), (.42, q * .2), (.56, q * .38), (.56, -q * .38), (0, -q * .3)], 'white', 'x', c, w, 18); [cyl((c[0] + q * .3, c[1] + .22 * math.cos(a), c[2] + .22 * math.sin(a)), .04, .06, 'steel', 'x', w, 6) for a in np.arange(5) * 1.2566]
leg('gear_n', 0, 78.2 - 14, 6.4, 2); [cyl((s * .7, 5.2, 65.2), .28, .2, 'head', 'z', 'gear_n', 16) for s in (1, -1)]
for s, k in ((1, 'l'), (-1, 'r')): leg(f'gear_{k}1', s * 7.9, -34, 6.6, 3); leg(f'gear_{k}2', s * 7.9, -10, 6.6, 3); leg(f'gear_{k}3', s * 24, -28, 14.0, 4)
# ---------- the tail ramp ----------
RL = 23.4; R_ = node('ramp', (0, FL, HB)); bx(-6.2, 6.2, FL - .5, FL - .02, HB - RL, HB - .05, 'deck', R_, r=.05); [bx(-6.0, 6.0, FL - .02, FL + .03, HB - 1 - i * 1.1, HB - .8 - i * 1.1, 'dgrey', R_, r=0) for i in range(20)]; [bx(s * 6.0, s * 6.2, FL - .02, FL + .35, HB - RL, HB - .1, 'yellow', R_, r=.02) for s in (1, -1)]; [bx(x - .25, x + .25, FL - 1.0, FL - .5, HB - RL + .5, HB - .5, 'paint2', R_, r=.05) for x in (-4.5, -1.5, 1.5, 4.5)]; bx(-6.3, 6.3, FL - 1.05, FL - .98, HB - RL, HB - .1, 'paint', R_, r=.02)
To = node('toe', (0, FL, HB - RL), R_); prism([(HB - RL, FL - .3), (HB - RL, FL), (HB - RL - 3.5, FL), (HB - RL - 3.5, FL - .06)], 'x', -6.0, 6.0, 'deck', To); [bx(-5.9, 5.9, FL, FL + .02, HB - RL - .5 - i * .8, HB - RL - .4 - i * .8, 'yellow', To, r=0) for i in range(4)]
finish('cl1201', 2048, 14, samples=20, quality=80, extra=dict(lift=[[round(float(v), 3) for v in q] for q in LIFT], bank=[[round(float(v), 3) for v in q] for q in BANK]))
