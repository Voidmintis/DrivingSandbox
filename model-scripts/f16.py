# f16.py - a single-engine fighter, drawn from scratch: 15 m long, 9.5 m across the wings, one seat under a bubble canopy
from kit import *
reset(mil1=(0x667079, .12, .55, {}), mil2=(0x9aa3ab, .1, .58, {}), mil3=(0x4b535b, .1, .6, {}), line=(0x59616a, .1, .7, {}), mark=(0x3f464d, .1, .6, {}), tub=(0x5b6269, .05, .75, {}), panel=(0x24272c, .1, .6, {}), hot2=(0x6b5d50, .8, .38, {}), glow=(0xb9f25a, 0, .4, {'e': .55}), flood=(0xffb060, 0, .4, {'e': .9}), duct=(0xc9ced2, .1, .5, {}), glass=(0x2a2416, 0, .03, {'a': .26}), olive=(0x5a6047, 0, .85, {}))
def sup(w, t, b, cy, z, n=44, e=2.3):                        # a rounded section, a bit squarer than an ellipse
    out = []
    for a in np.linspace(0, 2 * pi, n, endpoint=False):
        c, s = math.cos(a), math.sin(a); k = lambda v: math.copysign(abs(v) ** (2 / e), v); out.append((w * k(c), cy + (t if s > 0 else b) * k(s), z))
    return out
# ---------- fuselage ----------
FZ = [(7.42, .012, .012, .012, 1.98), (7.2, .085, .085, .085, 1.98), (6.8, .185, .18, .18, 1.98), (6.2, .315, .29, .28, 1.98), (5.6, .425, .37, .35, 1.98), (5.0, .505, .42, .40, 1.98), (4.5, .56, .45, .42, 1.98), (4.0, .605, .455, .425, 1.98), (3.0, .66, .455, .43, 1.98), (2.0, .70, .47, .46, 1.99), (1.0, .76, .54, .52, 2.0), (0, .82, .60, .60, 2.0), (-1.5, .84, .62, .62, 2.0), (-3, .82, .62, .60, 2.0), (-4.5, .72, .62, .58, 2.01), (-5.6, .63, .61, .57, 2.02), (-6.3, .585, .585, .565, 2.02)]
E_ = interp([(7.42, 2.0), (5, 2.1), (3.5, 2.6), (0, 2.6), (-4, 2.3), (-6.3, 2.0)], 0) and (lambda z: float(interp([(7.42, 2.0), (5, 2.1), (3.5, 2.6), (0, 2.6), (-4, 2.3), (-6.3, 2.0)], z)))
fz = lambda z: interp([(q[0], q[1:]) for q in FZ], z, True)
ZS = [7.42, 7.32, 7.2, 7.0, 6.8, 6.5, 6.2, 5.9, 5.6, 5.3, 5.0, 4.75, 4.5, 4.25, 4.0, 3.5, 3.0, 2.5, 2.0, 1.5, 1.0, .5, 0, -.75, -1.5, -2.25, -3, -3.75, -4.5, -5.05, -5.6, -5.95, -6.3]
fus = loft([sup(*[float(v) for v in fz(z)], z, e=E_(z)) for z in ZS], 'mil1'); fus.ang = 45
# the blended body: strakes at the front, the shelf under the tail at the back
WE = [(3.95, .54, .06), (3.5, .62, .09), (3.0, .70, .12), (2.4, .82, .16), (1.8, .99, .2), (1.2, 1.24, .25), (.7, 1.5, .3), (.2, 1.62, .34), (-1, 1.6, .37), (-2.6, 1.5, .37), (-3.6, 1.38, .33), (-4.6, 1.28, .27), (-5.8, 1.22, .2), (-6.35, 1.18, .15)]
def lens(e, h, z, n=17):
    X = np.sin(np.linspace(-pi / 2, pi / 2, n)) * e; f = lambda x: h * (1 - (abs(x) / e) ** 1.7) + .012; return [(x, 2.17 + f(x), z) for x in X] + [(x, 2.17 - f(x) * .8, z) for x in X[::-1]]
bw = lambda z: interp([(q[0], q[1:]) for q in WE], z, True)
lx = loft([lens(*[float(v) for v in bw(z)], z) for z in (3.95, 3.7, 3.5, 3.25, 3.0, 2.7, 2.4, 2.1, 1.8, 1.5, 1.2, .95, .7, .45, .2, -.4, -1, -1.8, -2.6, -3.1, -3.6, -4.1, -4.6, -5.2, -5.8, -6.35)], 'mil1'); lx.ang = 40
# the spine behind the canopy, running back into the tail fin
sp = loft([sup(w, t, .5, 2.3, z, 24, 2.2) for z, w, t in ((2.02, .37, .655), (1.6, .36, .675), (1.0, .33, .64), (0, .29, .58), (-1.2, .25, .53), (-2.4, .22, .5), (-3.6, .2, .47), (-4.8, .19, .44), (-6.1, .17, .40), (-6.35, .13, .36))], 'mil1'); sp.ang = 50
# ---------- the air intake under the chin ----------
IN = [(2.78, .60, .265, .275, 1.21), (2.4, .635, .29, .305, 1.215), (1.6, .68, .33, .345, 1.23), (.6, .72, .4, .385, 1.27), (-.6, .73, .45, .40, 1.31), (-1.8, .71, .45, .39, 1.38), (-3, .66, .45, .36, 1.48), (-4.2, .58, .4, .30, 1.60), (-5.2, .46, .3, .2, 1.70), (-5.9, .3, .2, .1, 1.72)]
iz = lambda z: interp([(q[0], q[1:]) for q in IN], z, True)
def smile(w, t, b, cy, z, n=40):                             # flat on top, round below, corners drooping a little
    return [(x, y - (.045 * (abs(x) / w) ** 2 if z > 1.5 else 0) + (.02 if y > cy else 0) * 0, z) for x, y, _ in sup(w, t, b, cy, z, n, 2.7)]
duct = loft([smile(*[float(v) for v in iz(z)], z) for z in (2.78, 2.6, 2.4, 2.0, 1.6, 1.1, .6, 0, -.6, -1.2, -1.8, -2.4, -3, -3.6, -4.2, -4.7, -5.2, -5.9)], 'mil2'); duct.ang = 45
hole = loft([smile(w, t, b, c, z, 40) for z, w, t, b, c in ((2.95, .585, .25, .26, 1.21), (2.76, .578, .243, .253, 1.21), (2.6, .555, .225, .235, 1.21), (2.0, .53, .23, .24, 1.22), (1.2, .5, .28, .28, 1.27), (.2, .45, .4, .36, 1.40))], 'duct'); duct.cut(hole)
loft([smile(w, t, b, c, z, 40) for z, w, t, b, c in ((2.62, .637, .297, .307, 1.213), (2.795, .597, .262, .272, 1.21), (2.80, .59, .255, .265, 1.21), (2.775, .575, .24, .25, 1.21))], 'mil3', caps=False).smooth(60)
lathe([(0, .55), (.06, .5), (.1, .38), (.1, .3)], 'dgrey', 'z', (0, 1.36, .02), seg=20); lathe([(.40, .24), (0, .24)], 'black', 'z', (0, 1.36, .02), seg=24)
for i in range(16): b = prism([(-.03, .09), (.03, .09), (.055, .37), (-.055, .37)], 'z', .27, .285, 'steel'); b.rot('y', 24, (0, 0, .28)).rot('z', i * 22.5).move((0, 1.36, .02))
prism([(2.7, 1.44), (1.2, 1.5), (1.2, 1.7), (2.2, 1.64)], 'x', -.3, .3, 'mil3')          # the plate that keeps slow air out
body = [fus, lx, duct]; whole = fus.copy(); whole.add(lx.copy(), duct.copy()); whole.ang = 45
# ---------- cockpit: a real hole in the fuselage ----------
Z0, Z1, SILL, FL = 1.98, 4.22, 2.415, 1.665
tubO = [(-.47, 1.9), (-.47, 3.5), (-.42, 3.95), (-.34, Z1), (.34, Z1), (.42, 3.95), (.47, 3.5), (.47, 1.9)]
for q in (fus, lx, sp): q.cut(prism(tubO, 'y', FL, 3.2, 'tub'))
# paint: dark on top, light below, darker nose
for q in (fus, lx, sp, duct):
    q.paintif('mil2', lambda c, n: n[1] < -.12 and c[1] < 2.25 and not (abs(c[0]) < .475 and 1.8 < c[2] < Z1 and c[1] < SILL - .06 and c[1] > FL - .01))
fus.paintif('mil3', lambda c, n: c[2] > 5.62); fus.paintif('mil2', lambda c, n: False)
T_ = lambda s, d, r=.03: off(off(s, -r), r)
def plate(poly, axis, a, b, w=.008, src=whole, m='line', r=.03): q = T_(poly, 0, r); skin(src, off(q, w / 2), axis, a, b, m, .0025, off(q, -w / 2))
for a, b in ((0, 2), (-2, 0)):
    for p in ([(5.45, 1.8), (4.6, 1.78), (4.6, 2.12), (5.45, 2.1)], [(4.45, 1.76), (4.05, 1.74), (4.05, 2.2), (4.45, 2.2)], [(3.2, 1.7), (2.5, 1.7), (2.5, 2.0), (3.2, 2.0)], [(1.5, 1.05), (.5, 1.02), (.5, 1.42), (1.5, 1.44)], [(.2, 1.02), (-.9, 1.08), (-.9, 1.45), (.2, 1.42)], [(-4.4, 1.62), (-5.2, 1.7), (-5.2, 1.98), (-4.4, 1.98)]): plate(p, 'x', a, b)
for p in ([(-.42, .9), (.42, .9), (.42, -.2), (-.42, -.2)], [(-.42, -.5), (.42, -.5), (.42, -1.6), (-.42, -1.6)], [(-.36, -2), (.36, -2), (.36, -3), (-.36, -3)], [(.95, .3), (1.35, .1), (1.35, -.8), (.95, -.8)], [(-.95, .3), (-1.35, .1), (-1.35, -.8), (-.95, -.8)], [(.85, -4.1), (1.18, -4.1), (1.15, -5.1), (.85, -5.1)], [(-.85, -4.1), (-1.18, -4.1), (-1.15, -5.1), (-.85, -5.1)]): plate(p, 'y', 2.2, 3.4)
for z in (5.62, 4.62, 1.4, -1.9, -3.9, -5.55): skin(whole, [(-2, 0), (2, 0), (2, 4), (-2, 4)], 'z', z - .005, z + .005, 'line', .002)
# gun port on the left strake, probes, blade aerials, lights
skin(whole, off([(2.35, 2.28), (1.75, 2.3), (1.75, 2.34), (2.35, 2.33)], .03), 'x', .3, 1.2, 'black', .004); tube([(.5, 2.36, 2.25), (.5, 2.34, 2.62)], .032, 'darksteel', seg=10) if 0 else None
lathe([(0, 8.05), (.008, 8.03), (.012, 7.9), (.018, 7.5), (.03, 7.36)], 'steel', 'z', (0, 1.98, 0), seg=12); [lathe([(0, .22), (.007, .2), (.014, 0)], 'steel', 'z', (s * .33, 2.02, 6.12), seg=8) for s in (1, -1)]
for x in (-.12, -.04, .04, .12): prism([(4.95, 2.38), (4.78, 2.50), (4.70, 2.50), (4.70, 2.38)], 'x', x - .006, x + .006, 'mil3')
prism([(.9, 2.9), (.72, 3.12), (.6, 3.12), (.55, 2.9)], 'x', -.01, .01, 'mil3'); prism([(1.0, .9), (.86, .78), (.74, .78), (.7, .9)], 'x', -.01, .01, 'mil3')
for s in (1, -1): skin(whole, [(3.35, 2.24), (2.75, 2.24), (2.75, 2.28), (3.35, 2.28)], 'x', min(s * .2, s * 1), max(s * .2, s * 1), 'glow', .004); skin(whole, [(-4.55, 2.02), (-5.3, 2.02), (-5.3, 2.06), (-4.55, 2.06)], 'x', min(s * .4, s * 2), max(s * .4, s * 2), 'glow', .004) if 0 else None
ball((.64, 1.28, 1.95), .035, 'red', seg=10, rings=6, s=(.7, 1, 2)); ball((-.64, 1.28, 1.95), .035, 'green', seg=10, rings=6, s=(.7, 1, 2))
# ---------- canopy: one big clear bubble with a frame, hinged at the back ----------
CZ = [(4.62, .30, 2.43), (4.5, .34, 2.50), (4.3, .395, 2.60), (4.0, .445, 2.735), (3.6, .485, 2.88), (3.2, .505, 2.985), (2.8, .512, 3.045), (2.4, .505, 3.06), (2.05, .49, 3.03)]
cz = lambda z: interp([(q[0], q[1:]) for q in CZ], z, True); SY = lambda z: 2.425 + .0 * z
def hoop(z, g=0, n=22):
    w, t = [float(v) for v in cz(z)]; w += g; h = max(.01, t + g - SY(z)); return [(w * math.copysign(abs(math.cos(a)) ** .88, math.cos(a)), SY(z) + h * math.sin(a) ** .9, z) for a in np.linspace(0, pi, n)]
CN = on('canopy', (0, 2.45, 2.02)); CN.__enter__()
gl = loft([hoop(z) for z in np.linspace(4.6, 2.12, 26)], 'glass', caps=False, closed=False); gl.ang = 80
fr = [(float(cz(z)[0]), SY(z), z) for z in np.linspace(4.6, 2.05, 22)]; tube(fr + [(-x, y, z) for x, y, z in fr[::-1]][0:0] or fr, .024, 'mil3', seg=8); tube([(-x, y, z) for x, y, z in fr], .024, 'mil3', seg=8); tube([(.30 * math.cos(a), 2.43 + .02 * math.sin(a), 4.6 + .05 * math.sin(a)) for a in np.linspace(0, pi, 11)], .026, 'mil3', seg=8)
tube(hoop(2.09, .004), .036, 'mil3', seg=8).smooth(60); [box((s * .47, 2.47, z), (.03, .05, .1), 'steel', r=.008) for s in (1, -1) for z in (3.7, 3.0, 2.4)]
CN.__exit__()
loft([hoop(z, .0) for z in np.linspace(2.05, 1.62, 5)], 'mil3', closed=True).smooth(60)         # fixed fairing behind it
tube([(0, 2.5, 2.0), (0, 2.7, 1.98)], .03, 'chrome', seg=10)
# ---------- cockpit fittings ----------
box((0, FL + .012, 3.05), (.86, .024, 2.0), 'panel')
IP = prism([(3.74, FL + .3), (3.74, 2.40), (3.80, 2.47), (4.16, 2.44), (4.16, FL + .3)], 'x', -.415, .415, 'panel'); IP.bevel(.015, 2); prism([(3.62, 2.475), (3.70, 2.52), (4.24, 2.44), (4.24, 2.40), (3.66, 2.44)], 'x', -.37, .37, 'leather').bevel(.012, 2)
for p in OBJ[-2:]: warp(p, lambda c: (c[0] * (1 - .30 * max(0, min(1, (c[2] - 3.74) / .5))), c[1], c[2]))
PF = 3.735                                                  # the face of the instrument panel
PD = prism([(PF + .02, FL), (PF + .02, 2.24), (PF - .10, 2.21), (PF - .20, 1.98), (PF - .20, FL)], 'x', -.115, .115, 'panel'); PD.bevel(.012, 2)
for s in (1, -1):
    x = s * .255; box((x, 2.20, PF - .012), (.235, .235, .05), 'trim', r=.012); box((x, 2.20, PF - .04), (.165, .165, .006), 'screen')
    for i in range(5): [box((x + (i - 2) * .032, 2.20 + q * .1, PF - .040), (.02, .016, .012), 'greyplastic', r=.003, seg=1) for q in (1, -1)]; [box((x + q * .1, 2.20 + (i - 2) * .032, PF - .040), (.016, .02, .012), 'greyplastic', r=.003, seg=1) for q in (1, -1)]
    for i in range(3): cyl((s * (.17 + i * .085), 2.385, PF - .006), .032, .02, 'black', 'z', seg=18); lathe([(.032, -.014), (.038, -.01), (.038, .01)], 'greyplastic', 'z', (s * (.17 + i * .085), 2.385, PF - .006), seg=18); box((s * (.17 + i * .085), 2.394, PF - .018), (.004, .024, .003), 'white').rot('z', 40 * i - 30, (s * (.17 + i * .085), 2.385, 0))
    for i in range(4): box((s * (.14 + i * .07), 2.035, PF - .008), (.05, .024, .012), ('amber', 'greyplastic', 'led', 'greyplastic')[i], r=.004, seg=1)
for x, y in ((-.05, 2.29), (.05, 2.29)): cyl((x, y + .06, PF - .006), .04, .02, 'black', 'z', seg=20); lathe([(.04, -.014), (.047, -.01), (.047, .01)], 'greyplastic', 'z', (x, y + .06, PF - .006), seg=20); box((x, y + .07, PF - .018), (.004, .03, .003), 'white')
cyl((0, 2.12, PF - .15), .058, .03, 'black', 'z', seg=24).rot('x', -22, (0, 2.12, PF - .15)); box((0, 2.0, PF - .205), (.13, .06, .012), 'glow').scale((.8, .5, 1), (0, 2.0, PF - .205)); [box((-.05 + .033 * i, 1.93, PF - .205), (.02, .02, .014), 'greyplastic', r=.004, seg=1) for i in range(4)]
# head-up display: a box with a lens, and two slanted sheets of glass
box((0, 2.505, 3.83), (.2, .07, .30), 'trim', r=.012); cyl((0, 2.545, 3.80), .06, .012, 'led', 'y', seg=20).scale((1, 1, 1)); box((0, 2.49, 3.655), (.21, .09, .04), 'plastic', r=.008); [box((-.07 + .035 * i, 2.475, 3.632), (.02, .02, .01), 'greyplastic', r=.003, seg=1) for i in range(5)]
for s in (1, -1): prism([(3.70, 2.53), (3.94, 2.53), (3.99, 2.72), (3.965, 2.72)], 'x', s * .105 - .004, s * .105 + .004, 'trim')
gq = prism([(-.1, -.085), (.1, -.085), (.1, .085), (-.1, .085)], 'z', -.002, .002, 'glass'); gq.rot('x', 28).move((0, 2.63, 3.88)); node('hudglass', (0, 2.63, 3.88))
# side consoles, the throttle on the left, the little side stick on the right
for s in (1, -1):
    CS = prism([(3.70, FL), (3.70, 2.10), (3.3, 2.075), (2.15, 2.06), (2.15, FL)], 'x', min(s * .285, s * .465), max(s * .285, s * .465), 'panel'); CS.bevel(.01, 1)
    for z, w, k in ((3.52, .2, 0), (3.28, .18, 1), (2.70, .22, 2), (2.45, .2, 1), (2.24, .14, 0)):
        box((s * .375, 2.082 - (3.5 - z) * .008, z), (.15, .014, w), 'plastic', r=.004, seg=1); [cyl((s * .375 + q, 2.096 - (3.5 - z) * .008, z + e), .011, .022, 'black' if (k + j) % 2 else 'greyplastic', 'y', seg=8) for j, (q, e) in enumerate([(a, b_) for a in (-.05, 0, .05) for b_ in (-w * .28, w * .28)])]
    box((s * .286, 2.102, 2.9), (.004, .006, 1.5), 'flood')
    box((s * .438, 2.18, 2.72), (.05, .035, .42), 'leather', r=.014)
    tube([(s * .455, 2.40, 3.62), (s * .455, 2.40, 2.2)], .012, 'glow' if 0 else 'greyplastic', seg=6)
    # pedals
    n = node('pedal_' + ('L' if s > 0 else 'R'), (s * .16, FL + .32, 4.02)); box((s * .16, FL + .2, 3.98), (.11, .19, .018), 'steel', n, .006, (24, 0, 0)); [box((s * .16, FL + .15 + i * .05, 3.956 + i * .021), (.1, .008, .012), 'black', n, rot=(24, 0, 0)) for i in range(3)]; tube([(s * .16, FL + .26, 4.0), (s * .16, FL + .42, 4.12)], .014, 'steel', n, 6)
n = node('stick', (-.375, 2.10, 3.10)); lathe([(.045, 0), (.05, .015), (.03, .05), (.02, .07)], 'rubber', 'y', (-.375, 2.095, 3.10), n, 16); GR = lathe([(0, .04), (.02, .04), (.021, .08), (.026, .12), (.024, .17), (.03, .2), (.028, .235), (0, .245)], 'black', 'y', (-.375, 2.10, 3.10), n, 14).smooth(50); GR.rot('x', 8, (-.375, 2.1, 3.1)); cyl((-.382, 2.345, 3.125), .009, .02, 'red', 'y', n, 10); cyl((-.362, 2.34, 3.13), .007, .02, 'greyplastic', 'y', n, 8); box((-.375, 2.29, 3.155), (.012, .03, .02), 'red', n, .004)
n = node('throttle', (.375, 2.02, 3.08)); box((.375, 2.12, 3.08), (.03, .1, .035), 'steel', n, .008); box((.365, 2.205, 3.09), (.075, .075, .1), 'black', n, .022, seg=3); [cyl((.325, 2.21 + q, 3.09 + w), .009, .014, m, 'x', n, 8) for q, w, m in ((.015, .02, 'greyplastic'), (-.015, .0, 'red'), (.015, -.022, 'greyplastic'))]; box((.375, 2.09, 3.08), (.012, .006, .34), 'black')
# the ejection seat, leaning back 30 degrees
n0 = len(OBJ); box((0, .0, .02), (.42, .13, .44), 'olive', r=.04, seg=3); [box((s * .235, .02, .0), (.045, .24, .48), 'mil3', r=.012) for s in (1, -1)]
n1 = len(OBJ); box((0, .36, -.05), (.4, .68, .09), 'olive', r=.035, seg=3); [box((0, .16 + i * .15, .0), (.35, .007, .006), 'black') for i in range(4)]; box((0, .40, -.13), (.46, .86, .09), 'mil3', r=.015); box((0, .82, -.05), (.3, .22, .13), 'olive', r=.04, seg=3); [box((s * .2, .83, -.08), (.06, .3, .16), 'mil3', r=.015) for s in (1, -1)]; [tube([(s * .19, -.1, -.2), (s * .19, .98, -.2)], .022, 'steel', seg=8) for s in (1, -1)]
for s in (1, -1): tube([(s * .08, .74, .02), (s * .1, .5, .03), (s * .12, .1, .05), (s * .16, .02, .12)], .016, 'cream', seg=4)
box((0, .1, .035), (.07, .06, .03), 'steel', r=.008)
for p in OBJ[n1:]: p.rot('x', -26).move((0, .06, -.18))
tube([(-.05, .06, .235), (-.05, .15, .25), (.05, .15, .25), (.05, .06, .235)], .014, 'yellow', seg=6); [box((.0, .15 + 0 * i, .25), (.1, .02, .02), 'black') for i in range(1)]
box((0, -.12, -.02), (.36, .12, .4), 'mil3', r=.02)
for p in OBJ[n0:]: p.move((0, 1.93, 2.64))
# ---------- wings ----------
def foil(x, le, te, y, t, n=10):
    c = le - te; out = []
    for i in range(n + 1): u = (1 - math.cos(pi * i / n)) / 2; h = 5 * t * (.2 * u ** .5 + .02 * u - .47 * u * u + .36 * u ** 3 - .11 * u ** 4); out.append((u, max(h, .0015)))
    return [(x, y + h * c, le - u * c) for u, h in out] + [(x, y - h * c * .85, le - u * c) for u, h in out[1:-1]][::-1]
W0, W1 = (.7, 1.62, -3.42), (4.58, -1.64, -3.30)
wat = lambda x: tuple(np.interp(x, [W0[0], W1[0]], [W0[i], W1[i]]) for i in (1, 2))
for s, k in ((1, 'L'), (-1, 'R')):
    with on('wing_' + k, (s * 1.45, 2.17, -1.4)):
        W = loft([[(s * p[0], p[1], p[2]) for p in foil(x, *wat(x), 2.17, t)] for x, t in ((.7, .045), (1.5, .045), (3, .042), (4.4, .038), (4.58, .034))], 'mil1'); W.ang = 40; whW = W.copy()
        FO = [(1.62, -2.62), (3.62, -2.66), (3.62, -3.9), (1.62, -3.9)]; fl = [(s * x, z) for x, z in FO]; F = W.copy('flap_' + k); node('flap_' + k, (s * 2.6, 2.17, -2.64), 'wing_' + k); F.keep(prism(off(fl, -.008, 0), 'y', 1.8, 2.6, 'mil3')); W.cut(prism(fl, 'y', 1.8, 2.6, 'mil3'))
        # the drooping front edge, panels and the dark walkway
        le = [(s * 1.62, wat(1.62)[0] - .34), (s * 4.5, wat(4.5)[0] - .2), (s * 4.5, wat(4.5)[0] - .21), (s * 1.62, wat(1.62)[0] - .352)]; skin(W, le, 'y', 1.9, 2.5, 'line', .002)
        for p in ([(1.9, -.4), (2.7, -.95), (2.7, -1.9), (1.9, -1.9)], [(2.9, -1.15), (3.7, -1.75), (3.7, -2.4), (2.9, -2.4)], [(3.85, -1.95), (4.35, -2.2), (4.35, -3.0), (3.85, -3.0)]): plate([(s * x, z) for x, z in p], 'y', 1.9, 2.5, .009, W)
        for q in (W, F): q.paintif('mil2', lambda c, m: m[1] < -.1)
        whW.drop()
        # wing-tip rail and the pylons under the wing. Nothing hangs on them here: the game puts the missiles on
        tube([(s * 4.66, 2.17, -1.3), (s * 4.66, 2.17, -3.75)], .04, 'mil3', seg=8); box((s * 4.62, 2.17, -2.5), (.09, .055, 1.9), 'mil3', r=.015); ball((s * 4.66, 2.17, -1.25), .042, 'red' if s > 0 else 'green', seg=12, rings=8, s=(1, 1, 2.2))
        for x, a, b in ((3.72, -.95, -2.85), (2.72, -.1, -2.75)): P = prism([(a, 2.13), (b, 2.13), (b + .22, 1.93), (a - .32, 1.93)], 'x', s * x - .04, s * x + .04, 'mil2'); P.bevel(.018, 2); box((s * x, 1.915, (a + b) / 2 - .05), (.07, .05, 1.35), 'mil3', r=.012)
        ball((s * 4.35, 2.16, -3.34), .02, 'white', seg=8, rings=6)
# ---------- tail: two all-moving tailplanes, one tall fin with a rudder, two small fins below ----------
for s, k in ((1, 'L'), (-1, 'R')):
    with on('stab_' + k, (s * 1.16, 2.12, -5.62)):
        T = loft([[(s * p[0], p[1], p[2]) for p in foil(x, l, t, 2.12 - (x - 1.1) * .17, th, 8)] for x, l, t, th in ((1.12, -4.42, -6.72, .04), (1.6, -4.84, -6.74, .038), (2.8, -5.88, -6.80, .034), (2.95, -6.05, -6.72, .03))], 'mil1'); T.ang = 40; T.paintif('mil2', lambda c, m: m[1] < -.1); skin(T, [(s * 1.7, -6.45), (s * 2.86, -6.56), (s * 2.86, -6.57), (s * 1.7, -6.46)], 'y', 1.5, 2.5, 'line', .002)
        cyl((s * 1.13, 2.12, -5.62), .07, .1, 'steel', 'x', seg=14)
    V = loft([[(s * (x + (p[0])), y, p[2]) for p in [(q[1], 0, q[2]) for q in foil(0, l, t, 0, .05, 6)]] for y, x, l, t in ((1.62, .52, -3.55, -5.0), (.98, .74, -4.25, -5.02))], 'mil2'); V.ang = 40
    # the split air brakes beside the nozzle
    [box((s * 1.0, 2.13 + q * .06, -6.42), (.36, .05, .55), 'mil3', r=.012, taper=(1, 1)) for q in (1, -1)]
with on('fin', (0, 2.75, -4.6)):
    fs = lambda y: tuple(float(np.interp(y, [2.6, 3.05, 4.86], [a, b, c])) for a, b, c in ((-2.35, -3.32, -5.16), (-6.42, -6.42, -6.62)))
    V = loft([[(p[1], y, p[2]) for p in foil(0, *fs(y), 0, .042 if y < 4.8 else .03, 10)] for y in (2.6, 3.05, 3.6, 4.2, 4.78, 4.86)], 'mil1'); V.ang = 40
    base = loft([[(p[1], y, p[2]) for p in foil(0, l, t, 0, th, 10)] for y, l, t, th in ((2.5, -2.6, -6.75, .075), (2.95, -2.95, -6.75, .06), (3.02, -3.25, -6.72, .045))], 'mil1'); base.ang = 50
    RO = [(-5.62, 3.10), (-5.98, 4.62), (-7.2, 4.62), (-7.2, 3.10)]; R = V.copy('rudder'); node('rudder', (0, 3.8, -5.80), 'fin'); R.keep(prism(off(RO, -.008, 0), 'x', -1, 1, 'mil3')); V.cut(prism(RO, 'x', -1, 1, 'mil3'))
    for a, b in ((0, 1), (-1, 0)): skin(V, [(-3, 4.60), (-8, 4.60), (-8, 4.68), (-3, 4.68)], 'x', a, b, 'pink', .003); plate([(-4.6, 3.3), (-5.2, 3.3), (-5.35, 3.9), (-4.9, 3.9)], 'x', a, b, .008, V); skin(base, [(-4.4, 2.80), (-5.4, 2.80), (-5.4, 2.84), (-4.4, 2.84)], 'x', a, b, 'glow', .004)
    box((0, 2.72, -6.78), (.12, .16, .2), 'mil3', r=.03); ball((0, 4.79, -6.62), .03, 'tail', seg=8, rings=6)
# ---------- the engine nozzle: 16 petals that open and close ----------
lathe([(.57, -6.2), (.575, -6.34), (.55, -6.42), (.48, -6.42)], 'steel', 'z', (0, 2.02, 0), seg=40).smooth(40)
n = node('nozzle', (0, 2.02, -6.38))
for i in range(16):
    P = loft([[(r * math.sin(a), r * math.cos(a), z) for a, r in ((-.21, r0), (0, r0 + .012), (.21, r0), (.19, r0 - .03), (0, r0 - .022), (-.19, r0 - .03))] for z, r0 in ((-6.38, .55), (-6.7, .53), (-7.02, .47), (-7.28, .41))], 'hot', n); P.ang = 30; P.rot('z', i * 22.5).move((0, 2.02, 0)); P.paintif('hot2', lambda c, m: c[2] < -6.98)
    q = box((0, .553, -6.62), (.05, .02, .36), 'darksteel', n, .006, seg=1); q.rot('x', 5, (0, .553, -6.62)).rot('z', i * 22.5 + 11.25).move((0, 2.02, 0))
lathe([(.46, -7.1), (.47, -6.4), (.44, -5.7), (0, -5.7)], 'black', 'z', (0, 2.02, 0), seg=30); lathe([(.4, -5.95), (.36, -6.02), (.33, -5.95)], 'hot2', 'z', (0, 2.02, 0), seg=30); lathe([(.24, -5.95), (.2, -6.02), (.17, -5.95)], 'hot2', 'z', (0, 2.02, 0), seg=24); [box((0, .19, -5.98), (.02, .42, .05), 'hot2').rot('z', a).move((0, 2.02, 0)) for a in range(0, 360, 60)]; lathe([(0, -6.2), (.06, -6.1), (.1, -5.8)], 'hot', 'z', (0, 2.02, 0), seg=16)
# ---------- landing gear: wells, doors, legs ----------
def well(q, poly): q.cut(prism(poly, 'y', .3, 1.45, 'white'))
NW, MW = [(-.17, 2.3), (.17, 2.3), (.17, .95), (-.17, .95)], [(.12, -.45), (.60, -.45), (.60, -2.05), (.12, -2.05)]; mr = lambda p: [(-x, z) for x, z in p]
dsrc = duct.copy(); dsrc.mats(*['mil2'] * len(duct.o.data.materials))
def door(nm, pos, poly): n = node(nm, pos); q = skin(dsrc, off(poly, -.006, 0), 'y', .3, 1.2, 'mil2', .001, nd=n); q.mod('SOLIDIFY', thickness=.022, offset=-1); q.ang = 45
door('gdoor_n', (.17, .93, 1.6), NW); door('gdoor_l', (.60, 1.06, -1.25), MW); door('gdoor_r', (-.60, 1.06, -1.25), mr(MW)); dsrc.drop()
for p in (NW, MW, mr(MW)): well(duct, p)
def tyre(nd, c, r, w, up): node(nd, c, up); lathe([(r * .55, -w * .4), (r * .8, -w * .5), (r * .96, -w * .4), (r, -w * .22), (r, w * .22), (r * .96, w * .4), (r * .8, w * .5), (r * .55, w * .4)], 'rubber', 'x', c, nd, 28, close=True).smooth(45); lathe([(0, -w * .3), (r * .2, -w * .34), (r * .34, -w * .2), (r * .56, -w * .4), (r * .56, w * .4), (r * .34, w * .2), (r * .2, w * .34), (0, w * .3)], 'white', 'x', c, nd, 22).smooth(30); [box((c[0], c[1] + r * .45, c[2]), (w * .55, r * .09, r * .09), 'darksteel', nd).rot('x', a, c) for a in range(0, 360, 60)]
g = node('gear_n_h', (0, 1.12, 2.12)); cyl((0, .82, 2.12), .05, .62, 'white', 'y', g, 14, bevel=.01); cyl((0, .46, 2.12), .032, .28, 'chrome', 'y', g, 12); tube([(.095, .235, 2.05), (.1, .42, 2.1), (0, .46, 2.12)], .022, 'white', g, 8); tube([(-.02, .235, 2.05), (.12, .235, 2.05)], .024, 'steel', g, 8); tube([(0, .75, 2.12), (0, 1.12, 1.62)], .028, 'white', g, 8); box((0, .72, 2.19), (.1, .1, .05), 'head', g, .02); tube([(.0, .62, 2.07), (.0, .52, 1.98), (.0, .42, 2.08)], .014, 'steel', g, 6); tyre('wheel_n', (0, .235, 2.05), .235, .15, 'gear_n_h')
for s, k in ((1, 'l'), (-1, 'r')):
    g = node(f'gear_{k}_h', (s * .42, 1.2, -1.42)); x = s * 1.13; tube([(s * .42, 1.22, -1.42), (s * .98, .42, -1.55)], .055, 'white', g, 12); tube([(s * .30, 1.22, -.95), (s * .92, .5, -1.52)], .034, 'white', g, 10); tube([(s * .36, 1.25, -1.95), (s * .92, .5, -1.58)], .03, 'white', g, 10); tube([(s * .45, 1.12, -1.42), (s * .72, .9, -1.48)], .036, 'chrome', g, 10); tube([(s * .95, .43, -1.55), (s * 1.0, .335, -1.55), (x + s * .05, .335, -1.55)], .042, 'steel', g, 10); box((s * .8, .72, -1.44), (.05, .09, .07), 'head', g, .015); tube([(s * .6, .98, -1.38), (s * .96, .46, -1.48)], .009, 'black', g, 5)
    tyre(f'wheel_{k}', (x, .335, -1.55), .335, .2, f'gear_{k}_h')
# arrester hook
tube([(0, 1.62, -3.9), (0, 1.42, -5.6)], .03, 'darksteel', seg=8); box((0, 1.40, -5.66), (.07, .08, .1), 'steel', r=.015)
# the marks where the game hangs the missiles: the two on the tips, then the four under the wings
for i, (x, y, z) in enumerate(((4.66, 2.17, -2.35), (-4.66, 2.17, -2.35), (3.72, 1.80, -1.95), (-3.72, 1.80, -1.95), (2.72, 1.80, -1.45), (-2.72, 1.80, -1.45))): node(f'msl_{i}', (x, y, z), 'wing_' + ('L' if x > 0 else 'R'))
whole.drop()
finish('f16', 2048 if len(sys.argv) < 2 else int(sys.argv[1]), 1.2, 32 if len(sys.argv) < 2 else 8)
