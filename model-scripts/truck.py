from kit import *
reset(paint=(0xf4f5f7, .1, .35, {}))
# ---------- cab ----------
prof = [(1.18, .55), (2.86, .55), (2.93, .75), (2.95, 1.3), (2.86, 1.42), (2.5, 2.26), (2.36, 2.37), (1.22, 2.42), (1.16, 2.3), (1.16, .6)]
def lean(p): x, y, z = p; k = 1 - max(0, y - 1.38) * .075 - max(0, z - 2.45) * .11; return (x * k, y, z)
def body(prf, w, mat, b): p = prism(prf, 'x', -w, 0, mat); p.o.data.transform(Matrix.Identity(4)); q = p.copy().flip(); p.add(q); warp(p, lean); p.bevel(b, 3, 20) if b else 0; return p
solid = body(prof, 1.07, 'paint', .05); solid.ang = 40
WS = [(-.93, 1.46), (.93, 1.46), (.87, 2.2), (-.87, 2.2)]; SW = [(1.62, 1.44), (2.76, 1.44), (2.74, 1.5), (2.45, 2.17), (1.62, 2.17)]; WS, SW = off(off(WS, -.05), .05), off(off(SW, -.05), .05)
for q, ax, a, b, tg in ((WS, 'z', 2.2, 3.2, 'WS'), (SW, 'x', .6, 1.5, 'SWL'), (SW, 'x', -1.5, -.6, 'SWR')): skin(solid, q, ax, a, b, 'glass', -.006).tag = tg; skin(solid, off(q, .035), ax, a, b, 'trim', .004, q).tag = tg
door = off([(1.56, .8), (2.38, .8), (2.38, 1.12), (2.6, 1.28), (2.8, 1.36), (2.5, 2.25), (1.56, 2.25)], .0)
for a, b in ((.6, 1.5), (-1.5, -.6)): skin(solid, [(1.2, .62), (1.5, .62), (1.5, .76), (1.2, .76)], 'x', a, b, 'trim', .004)
cab = solid.copy(); cav = body([(1.24, .82), (2.72, .82), (2.8, 1.3), (2.74, 1.4), (2.42, 2.2), (2.32, 2.29), (1.26, 2.34)], .99, 'liner', 0)
cab.cut(cav, prism(WS, 'z', 2.2, 3.2, 'trim'), prism(SW, 'x', -1.5, 1.5, 'trim'), cyl((0, .356, 1.79), .47, 3, 'black', 'x', seg=28))
cab.cut(box((0, 1.09, 2.96), (.98, .4, .2), 'black'), box((0, .56, 2.95), (1.7, .16, .2), 'black'))
for k, s in (('L', 1), ('R', -1)):                          # the cab doors come out of the same shell, so the gap round them is a real gap
    n = node('door_' + k, (s * 1.05, 1.5, 2.42)); a, b = (.88, 1.3) if s > 0 else (-1.3, -.88); D0 = off([(1.56, .84), (2.36, .84), (2.36, 1.12), (2.6, 1.28), (2.78, 1.36), (2.5, 2.23), (1.56, 2.23)], 0); d = cab.copy(n); d.keep(prism(D0, 'x', a, b, 'trim')); cab.cut(prism(off(D0, .006), 'x', a, b, 'trim'))
    for p in OBJ:
        if p.nd == 'root' and p.tag == 'SW' + k: p.nd = n
solid.drop()
for s in (1, -1):
    lathe([(.475, s * .72), (.52, s * .72), (.52, s * 1.1), (.475, s * 1.1)], 'trim', 'x', (0, .356, 1.79), seg=14, a0=-1.5, arc=2.85, close=True).bevel(.008, 1)      # arch
    box((s * .86, .5, 1.3), (.42, .05, .26), 'trim', r=.012); box((s * .86, .72, 1.36), (.4, .03, .2), 'darksteel', r=.008)      # step
    # mirrors, handle, door card
    MI = len(OBJ); node('mirror_' + ('L' if s > 0 else 'R'), (s * 1.24, 1.8, 2.52)); DO = 'door_' + ('L' if s > 0 else 'R')
    tube([(s * 1.02, 2.14, 2.42), (s * 1.24, 2.14, 2.5), (s * 1.26, 2.06, 2.51), (s * 1.26, 1.46, 2.6), (s * 1.24, 1.4, 2.62), (s * 1.05, 1.4, 2.7)], .013, 'trim', seg=6); box((s * 1.27, 1.86, 2.52), (.2, .36, .075), 'trim', r=.022).rot('y', s * -8, (s * 1.27, 1.86, 2.52)); box((s * 1.27, 1.56, 2.55), (.18, .16, .07), 'trim', r=.02)
    box((s * 1.262, 1.86, 2.48), (.16, .31, .01), 'chrome').rot('y', s * -8, (s * 1.27, 1.86, 2.52))
    for p in OBJ[MI:]: p.nd = 'mirror_' + ('L' if s > 0 else 'R')
    DI = len(OBJ); box((s * 1.075, 1.3, 1.72), (.03, .035, .17), 'trim', r=.008)
    box((s * .975, 1.12, 2.05), (.03, .5, .8), 'plastic', r=.01); box((s * .94, 1.16, 2.0), (.06, .05, .42), 'leather', r=.018); box((s * .945, .96, 2.1), (.05, .12, .5), 'plastic', r=.015); cyl((s * .955, .95, 2.32), .07, .02, 'black', 'x', seg=18)
    for p in OBJ[DI:]: p.nd = DO
    LA = len(OBJ); node('lamp_' + ('L' if s > 0 else 'R'), (s * .79, .87, 2.94))
    # head lamps: housing, two lenses, turn signal
    box((s * .79, .86, 2.9), (.44, .24, .1), 'black', r=.02); [cyl((s * (.79 + q), .87, 2.945), .078, .03, 'head', 'z', seg=20, bevel=.008) for q in (-.1, .1)]; [cyl((s * (.79 + q), .87, 2.94), .092, .03, 'chrome', 'z', seg=20, hole=.079) for q in (-.1, .1)]
    box((s * .79, .725, 2.945), (.42, .05, .05), 'amber', r=.012); box((s * 1.035, .87, 2.8), (.05, .1, .16), 'amber', r=.014)
    for p in OBJ[LA + 1:]: p.nd = 'lamp_' + ('L' if s > 0 else 'R')
    box((s * .8, 2.4, 2.2), (.12, .035, .05), 'amber', r=.01); tube([(s * .1 + .18, 1.44, 2.9), (s * .42 + .1, 1.52, 2.875), (s * .42 + .02, 1.98, 2.68)], .009, 'black', seg=5)
[box((q, 2.42, 2.2), (.12, .035, .05), 'amber', r=.01) for q in (-.17, 0, .17)]
GR = on('grille', (0, 1.1, 2.95)); GR.__enter__(); box((0, 1.1, 2.93), (1.06, .42, .06), 'black', r=.02); [box((0, .95 + i * .075, 2.965), (1.0, .03, .045), 'trim', r=.01, rot=(-20, 0, 0), seg=1) for i in range(5)]; box((0, 1.335, 2.95), (1.1, .035, .06), 'chrome', r=.012); box((0, 1.11, 2.99), (.2, .075, .02), 'pink', r=.01); GR.__exit__(); BU = on('bumper_F', (0, .52, 2.9)); BU.__enter__()
box((0, .52, 2.9), (2.12, .22, .2), 'trim', r=.05, seg=3); box((0, .5, 3.0), (.5, .12, .02), 'white', r=.006); [cyl((s * .72, .52, 3.0), .06, .03, 'head', 'z', seg=16) for s in (1, -1)]; box((0, .63, 2.93), (1.7, .02, .14), 'darksteel', r=.005); BU.__exit__()
# what you see once the bumper and grille are gone: radiator, crash beam, fan
box((0, 1.06, 2.88), (.98, .46, .06), 'darksteel', r=.01); [box((0, .87 + i * .035, 2.905), (.92, .008, .02), 'steel') for i in range(12)]; box((0, .56, 2.8), (1.9, .12, .1), 'steel', r=.015); [box((s * .6, .6, 2.7), (.12, .16, .3), 'darksteel', r=.02) for s in (1, -1)]
# ---------- inside the cab ----------
box((0, .85, 2.0), (1.96, .04, 1.5), 'fabric'); D = prism([(2.4, 1.02), (2.36, 1.22), (2.42, 1.4), (2.78, 1.43), (2.78, .95), (2.55, .95)], 'x', -.985, .985, 'plastic'); D.bevel(.03, 3)
prism([(2.33, 1.4), (2.36, 1.47), (2.5, 1.5), (2.72, 1.44), (2.7, 1.4)], 'x', .3, .79, 'plastic').bevel(.02, 2)                         # hood over the gauges
box((.542, 1.33, 2.375), (.42, .17, .02), 'screen', r=.008, rot=(-20, 0, 0)); box((0, 1.31, 2.382), (.34, .2, .02), 'black', r=.01, rot=(-14, 0, 0)); box((0, 1.33, 2.371), (.28, .13, .01), 'screen', rot=(-14, 0, 0)); [cyl((q, 1.24, 2.355), .014, .02, 'greyplastic', 'z', seg=10) for q in (-.1, -.03, .04, .11)]
for q in (-.82, -.3, .27, .84): box((q, 1.33, 2.375), (.15, .075, .02), 'black', r=.008, rot=(-14, 0, 0)); [box((q, 1.31 + i * .02, 2.366), (.13, .004, .01), 'greyplastic', rot=(-14, 0, 0)) for i in range(3)]
box((-.55, 1.14, 2.37), (.5, .13, .02), 'black', r=.008); box((-.55, 1.18, 2.355), (.12, .014, .014), 'greyplastic', r=.004)
box((0, 1.0, 2.24), (.3, .32, .3), 'plastic', r=.03); tube([(.02, 1.12, 2.2), (.02, 1.3, 2.13)], .012, 'steel'); ball((.02, 1.33, 2.12), .032, 'leather', seg=14, rings=8); [cyl((-.08, 1.165, 2.18 + i * .1), .035, .02, 'black', 'y', seg=16) for i in (0, 1)]
seat((.54, .98, 1.72), .52, mat='fabric', mat2='leather', back=.66, tilt=8); seat((-.6, .98, 1.72), .5, mat='fabric', mat2='leather', back=.66, tilt=8); seat((-.05, .98, 1.7), .36, mat='fabric', mat2='leather', back=.5, tilt=8, race=True)
steering('Steering_Wheel', (.5418, 1.4628, 2.026), 35, .21); [box((.54 + q, .98, 2.5), (.07, .1, .02), 'steel', r=.006, rot=(35, 0, 0)) for q in (-.12, .02, .16)]
[box((s * .5, 2.27, 2.3), (.7, .025, .17), 'liner', r=.01, rot=(18, 0, 0)) for s in (1, -1)]; box((0, 2.3, 1.9), (.24, .03, .16), 'greyplastic', r=.01); box((0, 2.15, 2.5), (.26, .07, .03), 'black', r=.012)
# ---------- cargo box ----------
Z0, Z1 = -2.95, 1.15; W, L, zc = 1.09, Z1 - Z0, (Z0 + Z1) / 2
B = box((0, 1.89, zc), (2 * W, 1.9, L), 'white'); B.bevel(.035, 2); B.cut(box((0, 1.93, zc - .1), (2 * W - .15, 1.7, L), 'liner'))
for s in (1, -1):
    for i in range(12): box((s * (W + .004), 1.9, Z0 + .3 + i * .318), (.022, 1.58, .05), 'white', r=.008, seg=1)
    for y in (.99, 2.79): box((s * (W + .006), y, zc), (.03, .09, L - .02), 'steel', r=.008, seg=1)
    [box((s * (W + .006), 1.89, z), (.034, 1.84, .07), 'steel', r=.008, seg=1) for z in (Z0 + .045, Z1 - .045)]
    box((s * (W + .012), 1.45, zc), (.012, .16, L - .2), 'paint', r=.003, seg=1); box((s * (W + .012), 1.31, zc), (.012, .045, L - .2), 'pink', r=.003, seg=1)
    [box((s * (W + .02), .99, z), (.02, .05, .1), 'amber', r=.006) for z in (Z0 + .5, zc, Z1 - .4)]
    [box((s * 1.0, y, zc), (.025, .1, L - .15), 'wood', r=.006, seg=1) for y in (1.4, 1.95, 2.4)]
    box((s * .9, 2.83, Z0 + .03), (.12, .04, .03), 'red', r=.008)
for i in range(9): box(((i - 4) * .222, 1.082, zc), (.214, .02, L - .12), 'wood' if i % 2 else 'wood2', r=.003, seg=1)
box((0, 2.72, zc), (.12, .02, 2.4), 'head', r=.005); [box((0, 2.755, Z0 + .4 + i * .55), (2 * W - .15, .035, .05), 'steel', seg=1) for i in range(7)]
node('deflector', (0, 2.6, 1.5)); prism([(1.15, 2.42), (1.15, 2.82), (1.5, 2.78), (2.05, 2.47)], 'x', -.9, .9, 'paint', 'deflector').bevel(.05, 3)                    # wind deflector
for sd, s in (('Left', 1), ('Right', -1)):
    n = node('cargo_' + sd, (s * 1.07, 0, -2.93)); box((s * .53, 1.89, Z0 - .012), (1.05, 1.74, .045), 'white', n, .012); box((s * .53, 1.89, Z0 + .012), (1.0, 1.68, .02), 'liner', n, .005)
    box((s * .53, 1.45, Z0 - .038), (1.03, .16, .008), 'paint', n); box((s * .53, 1.31, Z0 - .038), (1.03, .045, .008), 'pink', n)
    for q in (.2, .72): cyl((s * q, 1.89, Z0 - .06), .014, 1.72, 'steel', 'y', n, 8); [box((s * q, y, Z0 - .05), (.06, .05, .04), 'darksteel', n, .008, seg=1) for y in (1.07, 1.6, 2.2, 2.7)]; box((s * (q + .1), 1.58, Z0 - .078), (.24, .03, .02), 'steel', n, .006)
    [box((s * 1.045, y, Z0 - .04), (.07, .1, .05), 'darksteel', n, .01, seg=1) for y in (1.15, 1.7, 2.2, 2.65)]
# ---------- chassis ----------
for s in (1, -1):
    box((s * .42, .78, -.15), (.09, .2, 5.5), 'darksteel', r=.01, seg=1); box((s * .85, .72, -2.92), (.34, .13, .05), 'black', r=.015); box((s * .78, .72, -2.95), (.17, .09, .03), 'tail', r=.012); box((s * .93, .72, -2.95), (.1, .09, .03), 'amber', r=.012)
    box((s * .88, .5, -2.05), (.34, .42, .015), 'rubber'); prism([(-1.0, .86), (-1.0, .92), (-2.1, .92), (-2.1, .86)], 'x', s * .7 - .2, s * .7 + .2, 'black'); tube([(s * .62, .62, -.95), (s * .62, .66, -1.55), (s * .62, .62, -2.15)], .03, 'darksteel', seg=6)
[box((0, .78, z), (.84, .1, .1), 'darksteel', r=.01, seg=1) for z in (-2.7, -1.0, .3, 1.2)]; tube([(-.85, .356, -1.555), (.85, .356, -1.555)], .06, 'darksteel'); ball((0, .36, -1.555), .16, 'darksteel', seg=16, rings=10); tube([(0, .42, -1.45), (0, .62, 1.0)], .04, 'steel'); tube([(-.85, .356, 1.79), (.85, .356, 1.79)], .045, 'darksteel')
node('tank', (.78, .66, .1)); cyl((.78, .66, .1), .2, .95, 'alloy', 'z', 'tank', seg=24, bevel=.03); [cyl((.78, .66, z), .206, .04, 'darksteel', 'z', 'tank', seg=24) for z in (-.2, .4)]; [box((.55, .74, z), (.3, .06, .05), 'darksteel') for z in (-.2, .4)]; box((-.78, .66, .1), (.36, .34, .7), 'trim', r=.03); [box((-.965, .66, -.12 + i * .22), (.012, .22, .02), 'darksteel') for i in range(3)]
node('bumper_R', (0, .55, -2.92)); box((0, .5, -2.93), (1.7, .1, .06), 'darksteel', 'bumper_R', r=.012); [box((s * .5, .66, -2.88), (.05, .3, .05), 'darksteel', 'bumper_R') for s in (1, -1)]; box((0, .73, -2.96), (.42, .12, .012), 'white', r=.004); box((0, .92, -2.98), (1.9, .05, .12), 'trim', r=.012); box((0, .75, 1.9), (.6, .4, .8), 'black', r=.05)
for k, x, z, s in (('FL', .945, 1.79, 1), ('FR', -.945, 1.79, -1), ('RL', .881, -1.555, 1), ('RR', -.881, -1.555, -1)): wheel('wheel_' + k, (x, .356, z), .356, .25, .225, s, style='steel', rimmat='white', seg=30, tread=True)
finish('truck', 1024, 1.2)
