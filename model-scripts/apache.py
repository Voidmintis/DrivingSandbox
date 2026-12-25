# apache.py - a two-seat attack helicopter, drawn from scratch: 15 m long, 14.6 m rotor, gunner in front and pilot above and behind
from kit import *
reset(od=(0x4b4e39, .08, .68, {}), od2=(0x3a3d2e, .08, .72, {}), od3=(0x2a2c25, .15, .65, {}), line=(0x30332a, .05, .75, {}), mark=(0x15160f, 0, .8, {}), tub=(0x3c4146, .05, .75, {}), panel=(0x1e2125, .1, .6, {}), glow=(0xb9f25a, 0, .4, {'e': .55}), flood=(0x8fe07a, 0, .4, {'e': .8}), glass=(0x1c2420, 0, .03, {'a': .27}), olive=(0x5a5f45, 0, .85, {}), lens=(0x2b1a3c, .6, .08, {}), lens2=(0x5a2a10, .6, .08, {}), blade=(0x1d1f1d, .1, .7, {}), hot=(0x2e2b28, .5, .7, {}))
def sup(w, t, b, cy, z, n=40, e=3.2, cx=0):
    out = []
    for a in np.linspace(0, 2 * pi, n, endpoint=False):
        c, s = math.cos(a), math.sin(a); k = lambda v: math.copysign(abs(v) ** (2 / e), v); out.append((cx + w * k(c), cy + (t if s > 0 else b) * k(s), z))
    return out
def body(rows, zs, mat, e=3.2, cx=0, n=40): f = lambda z: [float(v) for v in interp([(q[0], q[1:]) for q in rows], z, True)]; return loft([sup(*f(z), z, n, e, cx) for z in zs], mat)
# ---------- fuselage: (z, half width, up, down, middle) ----------
FR = [(4.95, .30, .20, .22, 1.40), (4.7, .40, .27, .30, 1.42), (4.3, .47, .30, .38, 1.42), (3.6, .53, .32, .46, 1.42), (2.9, .56, .36, .48, 1.42), (2.4, .575, .55, .48, 1.44), (1.9, .585, .64, .48, 1.46), (1.0, .60, .72, .48, 1.46), (0, .60, .80, .46, 1.48), (-1.2, .57, .82, .40, 1.52), (-2.1, .50, .74, .30, 1.62), (-2.9, .43, .58, .30, 1.74), (-4.5, .355, .42, .30, 1.86), (-6.5, .275, .30, .28, 1.94), (-7.8, .22, .24, .26, 1.98), (-8.75, .17, .2, .3, 2.02)]
FZ = [4.95, 4.85, 4.7, 4.5, 4.3, 4.0, 3.6, 3.2, 2.9, 2.65, 2.4, 2.15, 1.9, 1.5, 1.0, .5, 0, -.6, -1.2, -1.7, -2.1, -2.5, -2.9, -3.7, -4.5, -5.5, -6.5, -7.8, -8.75]
fus = body(FR, FZ, 'od'); fus.ang = 38
# the long boxes on both cheeks, full of electronics
CK = [(4.55, .06, .10, .14, 1.30), (4.3, .17, .2, .22, 1.28), (3.8, .22, .24, .25, 1.27), (2.0, .24, .25, .26, 1.27), (.6, .24, .25, .26, 1.27), (-.3, .2, .22, .2, 1.3), (-.9, .08, .1, .1, 1.34)]
ck = [body(CK, [4.55, 4.45, 4.3, 4.05, 3.8, 3, 2, 1.2, .6, .1, -.3, -.6, -.9], 'od', 3.6, s * .62, 28).smooth(38) for s in (1, -1)]
# gearbox housing on top, running down into the tail
top = body([(1.02, .34, .5, .5, 2.42), (.85, .42, .64, .5, 2.44), (.3, .46, .74, .5, 2.46), (-.6, .46, .74, .5, 2.44), (-1.4, .42, .62, .5, 2.40), (-2.1, .34, .42, .4, 2.36), (-2.9, .22, .18, .3, 2.26), (-3.5, .1, .04, .2, 2.18)], [1.02, .92, .85, .6, .3, -.1, -.6, -1, -1.4, -1.75, -2.1, -2.5, -2.9, -3.5], 'od', 2.8); top.ang = 45
whole = fus.copy(); whole.add(ck[0].copy(), ck[1].copy()); whole.ang = 38
# ---------- the two cockpits: real holes, one low in front, one high behind ----------
FF, FR_ = 1.10, 1.56                                        # floors, front and rear
for q in (fus, top): q.cut(prism([(2.72, FF), (4.02, FF), (4.18, 1.45), (4.22, 3.3), (2.72, 3.3)], 'x', -.43, .43, 'tub'), prism([(1.08, FR_), (2.62, FR_), (2.62, 3.3), (1.08, 3.3)], 'x', -.46, .46, 'tub'))
T_ = lambda s, r=.03: off(off(s, -r), r)
def plate(poly, axis, a, b, w=.009, src=whole, m='line', r=.03): q = T_(poly, r); skin(src, off(q, w / 2), axis, a, b, m, .0025, off(q, -w / 2))
for a, b in ((0, 2), (-2, 0)):
    for p in ([(4.1, 1.12), (3.2, 1.10), (3.2, 1.46), (4.1, 1.46)], [(3.1, 1.10), (2.2, 1.10), (2.2, 1.46), (3.1, 1.46)], [(2.1, 1.10), (1.2, 1.10), (1.2, 1.46), (2.1, 1.46)], [(1.1, 1.12), (.2, 1.12), (.2, 1.46), (1.1, 1.46)], [(-.4, 1.4), (-1.3, 1.45), (-1.3, 2.1), (-.4, 2.1)], [(-1.5, 1.6), (-2.3, 1.7), (-2.3, 2.15), (-1.5, 2.15)], [(-3.2, 1.75), (-4.0, 1.78), (-4.0, 2.05), (-3.2, 2.05)]): plate(p, 'x', a, b)
    skin(whole, [(-5.6, 1.98), (-6.4, 2.0), (-6.4, 2.04), (-5.6, 2.02)], 'x', a, b, 'glow', .004); skin(whole, [(2.0, 1.86), (1.3, 1.88), (1.3, 1.92), (2.0, 1.90)], 'x', a, b, 'glow', .004)
for z in (-2.35, -4.6, -6.9): skin(whole, [(-2, 0), (2, 0), (2, 4), (-2, 4)], 'z', z - .007, z + .007, 'line', .002)
for s in (1, -1): box((s * .9, 1.03, 2.0), (.18, .03, 2.6), 'od3', r=.01, seg=1); [box((s * .885, 1.27, z), (.02, .05, .12), 'od3', r=.006, seg=1) for z in (3.4, 2.4, 1.4)]
tube([(0, 2.42, -2.6), (0, 2.52, -3.2), (0, 2.46, -7.0)], .012, 'od3', seg=5); [prism([(z, 2.2), (z - .16, 2.48), (z - .28, 2.48), (z - .3, 2.2)], 'x', -.01, .01, 'od2') for z in (-3.6, -5.6)]; prism([(-3.4, 1.62), (-3.6, 1.3), (-3.75, 1.3), (-3.8, 1.62)], 'x', -.01, .01, 'od2')
# ---------- canopy: flat sheets of glass in a frame. The right-hand side windows are the doors ----------
S = lambda z: float(np.interp(z, [1.02, 2.4, 2.62, 4.2], [2.17, 2.02, 1.77, 1.70])); WB = lambda z: float(np.interp(z, [1.02, 2.6, 4.2], [.56, .53, .46]))
PT = [(4.24, 1.72, .36), (3.52, 2.40, .33), (2.66, 2.50, .35), (2.12, 3.02, .33), (1.02, 3.07, .35)]     # the roof line: z, y, half width
def quad(P, nd='root'): return Part(P, [tuple(range(len(P)))], 'glass', nd)
bar = lambda a, b, r=.026, m='od2', nd='root': tube([a, b], r, m, nd, 8)
def pane(P, nd='root', g=.0): return quad(P, nd)
pt = lambda i, s: (s * PT[i][2], PT[i][1], PT[i][0]); sl = lambda z, s: (s * WB(z), S(z), z)
for i in range(4): pane([pt(i, 1), pt(i, -1), pt(i + 1, -1), pt(i + 1, 1)]); bar(pt(i, 1), pt(i, -1)); bar(pt(i, 1), pt(i + 1, 1)); bar(pt(i, -1), pt(i + 1, -1))
bar(pt(4, 1), pt(4, -1), .035)
FS = [(3.44, 2.76), (2.02, 1.12)]                           # where each side window starts and ends
for s in (1, -1):
    ZL = [4.24, 3.44, 2.76, 2.62, 2.02, 1.12]; bar((s * .46, 1.70, 4.22), sl(2.62, s)); bar(sl(2.4, s), sl(1.02, s)); bar(sl(2.62, s), sl(2.4, s))
    ytop = lambda z: float(np.interp(z, [q[0] for q in PT][::-1], [q[1] for q in PT][::-1])); xt = lambda z: float(np.interp(z, [q[0] for q in PT][::-1], [q[2] for q in PT][::-1])); tp = lambda z, s: (s * xt(z), ytop(z), z)
    pane([(s * .46, 1.70, 4.22), sl(3.48, s), tp(3.52, s), pt(0, s)]); pane([sl(2.7, s), sl(2.42, s), sl(2.08, s), tp(2.12, s), pt(2, s)])
    for z in (3.48, 2.70, 2.08): bar(sl(z, s), tp(z, s), .024)
    for j, (a, b) in enumerate(((3.46, 2.72), (2.06, 1.06))):
        nd = 'root'
        if s < 0: nd = node('cdoor_' + 'fr'[j], tuple(np.array(tp((a + b) / 2, s)) + (0, .02, 0)))
        P = [sl(a, s), sl(b, s), tp(b, s), tp(a, s)]; M_ = np.mean(P, 0); In = [tuple(np.array(p) + (M_ - np.array(p)) * .06) for p in P]; pane(In, nd); [bar(In[q], In[(q + 1) % 4], .02, 'od3', nd) for q in range(4)]
        if s < 0: h = np.array(In[0]) * .6 + np.array(In[1]) * .4; box(tuple(h + (-.02, .06, 0)), (.03, .03, .14), 'steel', nd, .008)
for s in (1, -1):      # the shelf the windows sit on
    for zs, xi in (((2.60, 2.4, 2.2, 1.9, 1.6, 1.3, 1.0), .458), ((4.2, 4.0, 3.6, 3.2, 2.9, 2.64), .428)): loft([[(s * (xi if z < 4.1 else .36), S(z) - .34, z), (s * (xi if z < 4.1 else .36), S(z) + .004, z), (s * (WB(z) + .012), S(z) + .004, z), (s * (WB(z) + .02), S(z) - .10, z), (s * (WB(z) - .03), S(z) - .34, z)] for z in zs], ['od', 'tub'], fm=None).smooth(30).paintif('tub', lambda c, n, s=s: s * n[0] < -.6)
prism([(1.06, 2.1), (1.06, 3.05), (.86, 3.02), (.86, 2.1)], 'x', -.36, .36, 'od').bevel(.03, 2)
# ---------- nose: the sensor turrets and the night eye ----------
cyl((0, 1.44, 4.98), .2, .2, 'od2', 'z', seg=24, bevel=.03)
n = node('tads', (0, 1.32, 5.12)); D_ = cyl((0, 1.30, 5.16), .235, .40, 'od2', 'y', n, 28, bevel=.04); box((0, 1.30, 5.16), (.62, .30, .32), 'od2', n, .07, seg=3); box((.17, 1.31, 5.335), (.17, .19, .03), 'od3', n, .02); box((.17, 1.31, 5.349), (.13, .15, .012), 'lens', n, .008); cyl((-.17, 1.34, 5.335), .085, .05, 'od3', 'z', n, 20); cyl((-.17, 1.34, 5.358), .068, .012, 'lens2', 'z', n, 20); cyl((-.17, 1.22, 5.33), .035, .05, 'lens', 'z', n, 14)
n = node('pnvs', (0, 1.66, 4.98)); cyl((0, 1.62, 4.98), .09, .12, 'od3', 'y', n, 18); BL = ball((0, 1.74, 4.98), .125, 'od2', n, 22, 14); box((0, 1.75, 5.09), (.13, .13, .05), 'od3', n, .02); box((0, 1.75, 5.117), (.1, .1, .01), 'lens', n)
# the chain gun under the front seat
box((0, .93, 3.45), (.36, .14, .62), 'od2', r=.04); n = node('gun', (0, .88, 3.42)); cyl((0, .82, 3.42), .13, .14, 'od3', 'y', n, 20, bevel=.02); box((0, .69, 3.36), (.17, .17, .62), 'darksteel', n, .035); cyl((0, .69, 4.15), .030, 1.05, 'darksteel', 'z', n, 14); cyl((0, .69, 4.62), .042, .2, 'darksteel', 'z', n, 14, bevel=.008); cyl((0, .69, 4.68), .03, .1, 'black', 'z', n, 12); [box((s * .11, .74, 3.38), (.03, .2, .34), 'od3', n, .01) for s in (1, -1)]; tube([(.05, .78, 3.3), (.12, .86, 3.1), (.1, .96, 2.9)], .035, 'darksteel', n, 8); [cyl((0, .69, z), .05, .03, 'steel', 'z', n, 14) for z in (3.75, 3.95)]
# ---------- engines on both sides, with boxes that hide the hot exhaust ----------
for s, k in ((1, 'L'), (-1, 'R')):
    with on('eng_' + k, (s * .98, 2.55, -.2)):
        cx = s * .98; N = body([(1.12, .27, .27, .27, 2.56), (.95, .34, .34, .34, 2.56), (.4, .37, .38, .37, 2.56), (-.6, .37, .38, .36, 2.56), (-1.25, .33, .34, .32, 2.55)], [1.12, 1.04, .95, .7, .4, -.1, -.6, -.95, -1.25], 'od', 2.7, cx, 32); N.ang = 45
        N.cut(cyl((cx, 2.56, 1.05), .215, .5, 'black', 'z', seg=28)); lathe([(.215, 1.0), (.23, 1.14), (.265, 1.15), (.29, 1.1)], 'od3', 'z', (cx, 2.56, 0), seg=28).smooth(60); lathe([(0, 1.24), (.07, 1.18), (.12, 1.0), (.13, .82)], 'od2', 'z', (cx, 2.56, 0), seg=20).smooth(60); [box((cx, 2.56 + .17, .95), (.014, .1, .06), 'steel').rot('z', a, (cx, 2.56, 0)) for a in range(0, 360, 45)]
        for p in ([(.6, 2.36), (-.4, 2.36), (-.4, 2.78), (.6, 2.78)],): plate(p, 'x', min(s, s * 2), max(s, s * 2), .009, N)
        [box((cx + s * .355, 2.56 + q * .09, -.75), (.03, .03, .34), 'od3', r=.006, seg=1) for q in (-1, 0, 1)]
        X = box((cx + s * .04, 2.56, -1.72), (.60, .62, .98), 'od2', r=.06); X.cut(prism([(s * .9, -1.32), (s * 1.5, -1.36), (s * 1.5, -2.06), (s * .9, -2.06)], 'y', 2.32, 2.80, 'hot'))
        [box((cx + s * .12, 2.56, z), (.40, .46, .03), 'od3', rot=(0, s * 28, 0)) for z in (-1.42, -1.62, -1.82, -2.0)]
        prism([(.85, 2.15), (-1.1, 2.15), (-1.0, 2.5), (.75, 2.5)], 'x', min(s * .4, s * .8), max(s * .4, s * .8), 'od')
# ---------- stub wings with four launchers. The game hangs the missiles on them ----------
def wf(x, le, te, y, t):
    c = le - te; U = [0, .03, .1, .25, .45, .7, 1]; H = [.0, .45, .8, 1, .95, .6, .06]; return [(x, y + t * h, le - u * c) for u, h in zip(U, H)] + [(x, y - t * h, le - u * c) for u, h in zip(U[1:-1], H[1:-1])][::-1]
mi = 0
for s, k in ((1, 'L'), (-1, 'R')):
    with on('wing_' + k, (s * .6, 1.72, .35)):
        W = loft([[(s * p[0], p[1], p[2]) for p in wf(*q)] for q in ((.5, 1.0, -.25, 1.72, .10), (1.6, .88, -.2, 1.70, .09), (2.58, .72, -.12, 1.68, .075), (2.64, .62, -.05, 1.68, .05))], 'od'); W.ang = 40; plate([(s * .8, .6), (s * 1.3, .55), (s * 1.3, .1), (s * .8, .1)], 'y', 1.4, 2, .009, W); ball((s * 2.66, 1.68, .35), .045, 'red' if s > 0 else 'green', seg=12, rings=8, s=(.8, 1, 2)); box((s * 2.62, 1.68, -.1), (.05, .12, .24), 'od3', r=.02)
        for x in (1.42, 2.22):
            P = prism([(.75, 1.66), (-.1, 1.66), (0, 1.44), (.62, 1.44)], 'x', s * x - .05, s * x + .05, 'od2'); P.bevel(.02, 2); box((s * x, 1.425, .28), (.09, .06, 1.2), 'od3', r=.012); box((s * x, 1.22, .24), (.05, .36, .9), 'od3', r=.01)
            for dy in (1.375, 1.045): box((s * x, dy, .24), (.46, .035, 1.0), 'od3', r=.008); [box((s * x + q * .17, dy - .03, .24), (.05, .035, 1.25), 'steel', r=.006) for q in (1, -1)]
            for dy, q in ((1.26, 1), (1.26, -1), (.93, 1), (.93, -1)): node(f'msl_{mi}', (s * x + q * .17, dy, .26), 'wing_' + k); mi += 1
# ---------- tail: swept fin, low tailplane, tail wheel ----------
with on('fin', (0, 2.2, -8.1)):
    fo = lambda y: (float(np.interp(y, [1.55, 2.2, 4.15], [-7.75, -7.45, -8.75])), float(np.interp(y, [1.55, 2.2, 4.15], [-8.95, -8.95, -9.45])))
    V = loft([[(p[1] - 0, y, p[2]) for p in wf(0, *fo(y), 0, t)] for y, t in ((1.55, .10), (2.2, .13), (3.0, .115), (3.9, .09), (4.12, .07), (4.16, .04))], 'od'); V.ang = 42
    for a, b in ((0, 1), (-1, 0)): skin(V, [(-7, 3.92), (-10, 3.92), (-10, 4.00), (-7, 4.00)], 'x', a, b, 'pink', .003); plate([(-8.1, 2.5), (-8.7, 2.5), (-8.85, 3.2), (-8.35, 3.2)], 'x', a, b, .009, V)
    ball((0, 4.17, -9.2), .035, 'tail', seg=10, rings=6); cyl((.13, 3.42, -8.72), .16, .16, 'od2', 'x', seg=20, bevel=.03)
with on('stab', (0, 1.74, -8.7)):
    H = loft([[(p[0], p[1], p[2]) for p in wf(x, -8.32 - abs(x) * .06, -9.12, 1.74, .05 if abs(x) < 1.6 else .02)] for x in (-1.72, -1.66, -.8, 0, .8, 1.66, 1.72)], 'od'); H.ang = 40; [skin(H, [(s * .3, -8.92), (s * 1.6, -8.92), (s * 1.6, -8.93), (s * .3, -8.93)], 'y', 1.4, 2.1, 'line', .002) for s in (1, -1)]
g = node('gear_t_h', (0, 1.7, -8.55)); tube([(0, 1.75, -8.35), (0, .62, -8.72)], .055, 'od2', g, 12); tube([(0, .62, -8.72), (0, .3, -8.86)], .04, 'chrome', g, 10); [tube([(s * .0, .34, -8.84), (s * .1, .32, -8.86), (s * .1, .19, -8.9)], .022, 'od3', g, 8) for s in (1, -1)]; tube([(-.11, .19, -8.9), (.11, .19, -8.9)], .02, 'steel', g, 8)
def tyre(nd, c, r, w, up, rim='od2'): node(nd, c, up); lathe([(r * .5, -w * .4), (r * .8, -w * .5), (r * .96, -w * .4), (r, -w * .22), (r, w * .22), (r * .96, w * .4), (r * .8, w * .5), (r * .5, w * .4)], 'rubber', 'x', c, nd, 26, close=True).smooth(45); lathe([(0, -w * .3), (r * .18, -w * .36), (r * .32, -w * .2), (r * .52, -w * .4), (r * .52, w * .4), (r * .32, w * .2), (r * .18, w * .36), (0, w * .3)], rim, 'x', c, nd, 20).smooth(30); [box((c[0], c[1] + r * .4, c[2]), (w * .55, r * .08, r * .08), 'darksteel', nd).rot('x', a, c) for a in range(0, 360, 60)]
tyre('wheel_t', (0, .19, -8.9), .19, .14, 'gear_t_h')
for s, k in ((1, 'l'), (-1, 'r')):
    g = node(f'gear_{k}_h', (s * .78, 1.12, 2.1)); tube([(s * .5, 1.12, 2.15), (s * .84, 1.12, 2.15)], .06, 'od3', g, 12); tube([(s * .82, 1.12, 2.15), (s * .86, .36, 1.42)], [.075, .055], 'od2', g, 12); tube([(s * .80, 1.6, 1.30), (s * .84, 1.0, 1.36)], .05, 'od2', g, 10); tube([(s * .84, 1.02, 1.36), (s * .86, .42, 1.42)], .034, 'chrome', g, 10); tube([(s * .82, .36, 1.42), (s * 1.12, .36, 1.42)], .04, 'steel', g, 10); box((s * .885, .72, 1.70), (.02, .06, .22), 'od3', g, .008).rot('x', 45, (s * .885, .72, 1.70)); tyre(f'wheel_{k}', (s * 1.02, .36, 1.42), .36, .23, f'gear_{k}_h')
# steps and grab handles for climbing in on the right
for z, y in ((3.5, 1.05), (2.3, 1.06), (3.0, 1.55)): tube([(-.86, y, z), (-1.0, y, z), (-1.0, y, z - .22), (-.86, y, z - .22)], .014, 'od3', seg=6)
# ---------- main rotor: hub, four blades, links; the radar dome on top does not turn ----------
cyl((0, 3.30, .30), .22, .34, 'od2', 'y', seg=26, r2=.16, bevel=.03); cyl((0, 3.55, .30), .095, .4, 'steel', 'y', seg=18); lathe([(.20, 3.42), (.26, 3.44), (.26, 3.48), (.1, 3.50)], 'steel', 'y', (0, 0, .30), seg=26)
R0 = (0, 3.72, .30); n = node('rotor', R0)
cyl(R0, .21, .13, 'darksteel', 'y', n, 28, bevel=.02); lathe([(.12, .06), (.2, .09), (.2, .13), (.12, .15)], 'steel', 'y', R0, n, 24); lathe([(.10, -.28), (.22, -.25), (.22, -.21), (.1, -.19)], 'steel', 'y', R0, n, 24)
for i in range(4):
    j = len(OBJ); box((0, 0, .42), (.17, .10, .52), 'od3', n, .025); box((0, .0, .70), (.13, .14, .22), 'steel', n, .02); box((.12, -.01, .55), (.05, .05, .36), 'darksteel', n, .012); cyl((.12, -.12, .36), .014, .26, 'steel', 'y', n, 8); box((0, .085, .55), (.05, .05, .3), 'steel', n, .01)
    def af(z, le, te, t, tw, sweep=0): c = le - te; U = [0, .04, .14, .32, .6, 1]; H = [0, .5, .9, 1, .62, .05]; pts = [(le - u * c, t * h) for u, h in zip(U, H)] + [(le - u * c, -t * h * .8) for u, h in zip(U[1:-1], H[1:-1])][::-1]; a = math.radians(tw); return [(x * math.cos(a) - y * math.sin(a) - sweep, x * math.sin(a) + y * math.cos(a) - .035 * (z / 7.3) ** 2 * 5, z) for x, y in pts]
    B = loft([af(.82, .07, -.10, .04, 8), af(1.15, .12, -.24, .034, 8), af(1.5, .16, -.37, .031, 7), af(4, .16, -.37, .028, 3), af(6.75, .16, -.37, .024, 0), af(7.28, .02, -.38, .012, -1, .10)], 'blade', n); B.ang = 40; q = box((-.10, -.165, 7.0), (.6, .06, .14), 'yellow', n); q.keep(B.copy(), drop=True) if 0 else q.drop(); q = skin(B, [(-1, 6.72), (1, 6.72), (1, 6.86), (-1, 6.86)], 'y', -1, 1, 'yellow', .002, nd=n)
    if i == 0: pass
    for p in OBJ[j:]: p.rot('y', i * 90).move(R0)
cyl((0, 4.0, .30), .055, .42, 'od2', 'y', seg=14); lathe([(0, 4.12), (.30, 4.12), (.50, 4.20), (.56, 4.32), (.52, 4.44), (.36, 4.54), (0, 4.60)], 'od', 'y', (0, 0, .30), seg=36).smooth(50); lathe([(.564, 4.31), (.566, 4.33)], 'line', 'y', (0, 0, .30), seg=36)
# tail rotor on the left of the fin: two pairs of blades, set like scissors
RT = (.36, 3.42, -8.72); n = node('trotor', RT); cyl(RT, .07, .26, 'steel', 'x', n, 16, bevel=.015)
for i, a in enumerate((0, 180, 57, 237)):
    j = len(OBJ); x = .05 if i < 2 else -.05; box((x, 0, .14), (.05, .10, .26), 'od3', n, .012); B = loft([[(x + v, u, z) for u, v in ((.09, 0), (.05, t), (-.05, t * .8), (-.16, 0), (-.05, -t * .6), (.05, -t * .8))] for z, t in ((.24, .016), (1.32, .012), (1.38, .004))], 'blade', n); B.ang = 40; box((x, -.035, 1.28), (.028, .252, .08), 'yellow', n)
    for p in OBJ[j:]: p.rot('x', a).move(RT)
# ---------- inside: the same kit twice, one for the gunner and one for the pilot ----------
def cockpit(z0, fl, eye, who):                              # z0: face of the instrument panel, fl: floor
    y = fl; n0 = len(OBJ); F = who == 'f'
    box((0, y + .012, z0 - .62), (.84 if F else .88, .024, 1.18), 'panel')
    H = eye - .50; P = prism([(z0 + .0, y + .28), (z0 + .0, H + .17), (z0 + .05, H + .20), (z0 + .22, H + .14), (z0 + .22, y + .28)], 'x', -.42, .42, 'panel'); P.bevel(.014, 2); prism([(z0 - .10, H + .19), (z0 - .06, H + .225), (z0 + .24, H + .16), (z0 + .24, H + .13), (z0 - .06, H + .17)], 'x', -.38, .38, 'leather').bevel(.01, 2)
    for s in (1, -1):
        x = s * .235; yy = H + .02; box((x, yy, z0 - .012), (.24, .24, .05), 'trim', r=.012); box((x, yy, z0 - .04), (.17, .17, .006), 'screen')
        for i in range(5): [box((x + (i - 2) * .034, yy + q * .103, z0 - .040), (.022, .016, .012), 'greyplastic', r=.003, seg=1) for q in (1, -1)]; [box((x + q * .103, yy + (i - 2) * .034, z0 - .040), (.016, .022, .012), 'greyplastic', r=.003, seg=1) for q in (1, -1)]
        for i in range(4): cyl((s * (.15 + i * .06), H - .145, z0 - .008), .018, .02, ('greyplastic', 'black')[i % 2], 'z', seg=12)
    if F:      # the gunner looks into a sight in the middle, with a grip on each side
        box((0, H - .02, z0 - .03), (.17, .30, .09), 'trim', r=.02); cyl((0, H + .06, z0 - .09), .062, .08, 'black', 'z', seg=22, bevel=.01); cyl((0, H + .06, z0 - .131), .046, .006, 'lens', 'z', seg=20); [box((-.045 + .03 * i, H - .055, z0 - .08), (.02, .02, .012), ('led', 'greyplastic', 'greyplastic', 'amber')[i], r=.004, seg=1) for i in range(4)]
        for s in (1, -1): tube([(s * .07, H - .10, z0 - .05), (s * .12, H - .12, z0 - .13)], .014, 'steel', seg=6); box((s * .125, H - .10, z0 - .15), (.035, .13, .045), 'black', r=.014); cyl((s * .125, H - .045, z0 - .178), .008, .012, 'red' if s < 0 else 'greyplastic', 'z', seg=8)
    else:
        [cyl((0, H + .10 - i * .10, z0 - .006), .042, .02, 'black', 'z', seg=20) for i in range(3)]; [lathe([(.042, -.014), (.048, -.01), (.048, .01)], 'greyplastic', 'z', (0, H + .10 - i * .10, z0 - .006), seg=20) for i in range(3)]; [box((0, H + .11 - i * .10, z0 - .018), (.004, .03, .003), 'white').rot('z', 50 * i - 40, (0, H + .10 - i * .10, 0)) for i in range(3)]
        box((-.0, H + .165, z0 - .03), (.2, .05, .03), 'trim', r=.008); box((0, H + .165, z0 - .047), (.17, .032, .005), 'glow')
    for s in (1, -1):
        w = .43 if F else .455; C = prism([(z0 - .02, y), (z0 - .02, y + .42), (z0 - 1.16, y + .38), (z0 - 1.16, y)], 'x', min(s * .275, s * w), max(s * .275, s * w), 'panel'); C.bevel(.01, 1); box((s * .277, y + .435 - .02, z0 - .6), (.004, .006, 1.0), 'flood')
        for q, (z, wz) in enumerate(((z0 - .2, .2), (z0 - .92, .22))): box((s * .355, y + .425 - (z0 - z) * .035, z), (.13, .014, wz), 'plastic', r=.004, seg=1); [cyl((s * .355 + a, y + .438 - (z0 - z) * .035, z + b), .01, .022, 'black' if (q + int(a * 100)) % 2 else 'greyplastic', 'y', seg=8) for a in (-.045, 0, .045) for b in (-.06, 0, .06)]
        nd = node(f'pedal_{who}{"L" if s > 0 else "R"}', (s * .15, y + .34, z0 + .10)); box((s * .15, y + .19, z0 + .04), (.11, .19, .018), 'steel', nd, .006, (22, 0, 0)); [box((s * .15, y + .14 + i * .05, z0 + .015 + i * .02), (.1, .008, .012), 'black', nd, rot=(22, 0, 0)) for i in range(3)]; tube([(s * .15, y + .26, z0 + .07), (s * .15, y + .40, z0 + .16)], .014, 'steel', nd, 6)
    nd = node('stick_' + who, (0, y + .06, z0 - .40)); lathe([(.05, 0), (.055, .02), (.03, .08), (.018, .1)], 'rubber', 'y', (0, y + .025, z0 - .40), nd, 16); tube([(0, y + .08, z0 - .40), (0, y + .38, z0 - .36), (0, y + .50, z0 - .43)], .014, 'steel', nd, 8); G_ = lathe([(0, 0), (.02, 0), (.022, .05), (.027, .1), (.03, .14), (.024, .165), (0, .17)], 'black', 'y', (0, y + .49, z0 - .43), nd, 14); G_.rot('x', 10, (0, y + .49, z0 - .43)); cyl((.012, y + .655, z0 - .465), .008, .014, 'red', 'y', nd, 8); box((0, y + .58, z0 - .388), (.012, .034, .02), 'red', nd, .004)
    nd = node('coll_' + who, (.245, y + .16, z0 - 1.02)); tube([(.245, y + .16, z0 - 1.02), (.245, y + .36, z0 - .56)], .017, 'steel', nd, 8); cyl((.245, y + .40, z0 - .47), .023, .2, 'black', 'z', nd, 14, bevel=.006).rot('x', -23, (.245, y + .40, z0 - .47)); box((.245, y + .455, z0 - .37), (.06, .05, .05), 'trim', nd, .012); [cyl((.245 + a, y + .485, z0 - .37), .007, .014, m, 'y', nd, 8) for a, m in ((-.015, 'red'), (.015, 'greyplastic'))]
    n1 = len(OBJ); box((0, 0, .02), (.44, .11, .42), 'olive', r=.035, seg=3); [box((s * .245, .02, -.02), (.05, .22, .46), 'od3', r=.015) for s in (1, -1)]
    n2 = len(OBJ); box((0, .32, 0), (.42, .62, .09), 'olive', r=.035, seg=3); [box((0, .16 + i * .14, .046), (.36, .007, .006), 'black') for i in range(4)]; [box((s * .23, .30, .03), (.05, .6, .17), 'od3', r=.018) for s in (1, -1)]; box((0, .74, .0), (.26, .18, .1), 'olive', r=.035, seg=3); box((0, .4, -.07), (.48, .92, .04), 'od3', r=.012); [tube([(s * .08, .66, .05), (s * .1, .4, .062), (s * .13, .04, .075)], .015, 'cream', seg=4) for s in (1, -1)]; box((0, .08, .08), (.07, .06, .03), 'steel', r=.008)
    for p in OBJ[n2:]: p.rot('x', -12).move((0, .05, -.2))
    box((0, -.2, -.02), (.3, .32, .34), 'od3', r=.02)
    for p in OBJ[n1:]: p.move((0, y + .36, z0 - .86))
cockpit(3.74, FF, 2.22, 'f'); cockpit(2.36, FR_, 2.80, 'r')
box((0, 1.98, 2.66), (.86, 1.0, .05), 'tub', r=.01); pane([(-.34, 2.50, 2.655), (.34, 2.50, 2.655), (.34, 2.92, 2.23), (-.34, 2.92, 2.23)]) if 0 else None
whole.drop()
finish('apache', 2048 if len(sys.argv) < 2 else int(sys.argv[1]), 1.2, 32 if len(sys.argv) < 2 else 8)
