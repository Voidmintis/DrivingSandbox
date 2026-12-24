from kit import *
reset(silver=(0xd5d9de, .7, .35, {}), maroon=(0x6d1020, 0, .7, {}), teal=(0x1fa7a0, 0, .5, {}), sky=(0x4dc3ff, 0, .4, {}), lime=(0x59d36b, 0, .4, {}), sun=(0xffd34d, 0, .4, {}), hay=(0xc9a24a, 0, 1, {}), hay2=(0xa8812f, 0, 1, {}), card=(0xb98a55, 0, .9, {}), card2=(0xa37646, 0, .9, {}), tape=(0xd9c49a, 0, .45, {}), rust=(0xb9481f, .25, .6, {}), rust2=(0x8f3514, .25, .65, {}), navy=(0x1b2a6b, .05, .12, {}), ink=(0x101216, 0, .6, {}), lacquer=(0x0b0b0d, .05, .12, {}), ivory=(0xf6f3ea, 0, .3, {}), binb=(0x2c6e49, .1, .55, {}), couch=(0x2f6f8f, 0, .95, {}), couch2=(0x3b86ab, 0, .95, {}), iron=(0x34373d, .85, .5, {}), litpanel=(0xff5a7a, 0, .3, {'e': .9}), lite=(0xe8f4ff, 0, .3, {'e': .8}), dirt=(0xe9e2d2, 0, .8, {}))
SP = 0; CUR = None; WHERE = {}
def text(s, size, mat, c, ry=0, rx=0, depth=.004, nd=None):
    bpy.ops.object.text_add(); o = bpy.context.object; o.data.body = s; o.data.size = size; o.data.align_x = 'CENTER'; o.data.align_y = 'CENTER'; o.data.extrude = depth; o.data.resolution_u = 2; bpy.ops.object.convert(target='MESH')
    me = o.data; V = [(v.co.x, v.co.y, v.co.z) for v in me.vertices]; F = [tuple(p.vertices) for p in me.polygons]; bpy.data.objects.remove(o); p = Part(V, F, mat, nd or CUR[0]); p.rot('x', rx).rot('y', ry).move(c); return p
class prop:                                                  # everything made inside "with prop(name, height)" stands on y = 0
    def __init__(s, name, h): s.n = name; s.h = h
    def __enter__(s): global CUR, SP; SP += 1; s.i = len(OBJ); CUR = (s.n,); node(s.n, (SP * 9.0, s.h / 2, 0)); return s.n
    def __exit__(s, *a): [p.move((SP * 9.0, 0, 0)) for p in OBJ[s.i:]]
def sides(fn): [fn(a) for a in (0, 90, 180, 270)]
with prop('cardboard', .6) as n:
    B = box((0, .3, 0), (.6, .6, .6), 'card', n, .012); B.cut(box((0, .6, 0), (.7, .012, .006), 'ink', n)); box((0, .6, 0), (.6, .006, .07), 'tape', n); [box((s * .3, .5, 0), (.004, .2, .07), 'tape', n) for s in (1, -1)]; text('10 LB', .1, 'ink', (0, .24, .302), 0, 0, .001); text('FRAGILE', .075, 'red', (0, .37, .302), 0, 0, .001); text('THIS SIDE UP', .055, 'ink', (.302, .3, 0), 90, 0, .001); [box((q, .302 + .005, 0), (.001, .001, .001), 'ink', n) for q in ()]
    [prism([(-.03 + q, .42), (.03 + q, .42), (.03 + q, .5), (.055 + q, .5), (q, .555), (-.055 + q, .5), (-.03 + q, .5)], 'z', -.3022, -.3, 'ink', n) for q in (-.09, .09)]
with prop('crate', 1.0) as n:
    box((0, .5, 0), (.93, .93, .93), 'wood2', n)
    for a in (0, 90, 180, 270):
        P = [box((0, .11 + i * .195, .475), (.8, .18, .035), 'wood', n, .008, seg=1) for i in range(5)] + [box((s * .44, .5, .485), (.12, 1.0, .03), 'wood', n, .008, seg=1) for s in (1, -1)] + [box((0, y, .485), (.76, .12, .03), 'wood', n, .008, seg=1) for y in (.06, .94)] + [box((0, .5, .487), (.12, .98, .022), 'wood', n, .006, seg=1).rot('z', 40, (0, .5, 0))] + [cyl((s * .44, y, .501), .013, .006, 'iron', 'z', n, 8) for s in (1, -1) for y in (.06, .94)]
        [p.rot('y', a) for p in P]
    [box((-.4 + i * .2, .985, 0), (.185, .03, 1.0), 'wood', n, .008, seg=1) for i in range(5)]
with prop('steel', 1.2) as n:
    B = box((0, .6, 0), (1.18, 1.18, 1.18), 'silver', n, .03); [B.cut(box((0, .6, .62), (.9, .9, .1), 'steel', n).rot('y', a)) for a in (0, 90, 180, 270)]; B.cut(box((0, 1.22, 0), (.9, .1, .9), 'steel', n))
    for a in (0, 90, 180, 270): P = [box((0, .6, .575), (.07, 1.12, .03), 'silver', n, .006, seg=1).rot('z', q, (0, .6, 0)) for q in (45, -45)] + [ball((x, y, .588), .022, 'iron', n, 10, 5) for x in (-.52, 0, .52) for y in (.08, 1.12)] + [ball((x, .6, .588), .022, 'iron', n, 10, 5) for x in (-.52, .52)]; [p.rot('y', a) for p in P]
    box((0, .6, .598), (.5, .17, .012), 'sun', n, .004); text('1,800 LB', .1, 'ink', (0, .6, .605), 0, 0, .002)
with prop('block', .8) as n:
    B = box((0, .4, 0), (1.6, .8, .8), 'concrete', n, .035); [B.cut(cyl((s * .5, .8, 0), .1, .16, 'dgrey', 'y', n, 16)) for s in (1, -1)]; [tube([(s * .5 - .06, .7, 0), (s * .5 - .05, .8, 0), (s * .5 + .05, .8, 0), (s * .5 + .06, .7, 0)], .016, 'iron', n, 8) for s in (1, -1)]; [B.cut(box((s * .35, .02, 0), (.24, .2, 1), 'dgrey', n)) for s in (1, -1)]; text('4,000 LB', .17, 'dgrey', (0, .45, .402), 0, 0, .002)
with prop('goldbar', .045) as n: box((0, .0225, 0), (.09, .045, .26), 'gold', n, .005, taper=(.78, .92)); box((0, .0453, 0), (.045, .001, .16), 'yellow', n)
with prop('gold', .9) as n:
    for y in range(5):
        for i in range(4):
            q = box((-.337 + i * .225, .09 + y * .18, 0), (.21, .165, .88), 'gold', n, .014, taper=(.86, .97))
            if y % 2: q.rot('y', 90)
with prop('pallet', .145) as n: [box((0, .134, -.44 + i * .147), (1.2, .02, .115), 'wood', n, .004, seg=1) for i in range(7)]; [box((x, .068, z), (.12, .09, .14), 'wood2', n, .005, seg=1) for x in (-.54, 0, .54) for z in (-.43, 0, .43)]; [box((x, .114, 0), (.12, .018, 1.0), 'wood2', n, .003, seg=1) for x in (-.54, 0, .54)]; [box((0, .011, z), (1.2, .02, .12), 'wood', n, .004, seg=1) for z in (-.43, 0, .43)]
with prop('container', 2.59) as n:
    X, Y, Z = 2.44, 2.59, 6.06; box((0, Y / 2, 0), (X - .14, Y - .2, Z - .14), 'rust', n)
    for s in (1, -1):
        [box((s * (X / 2 - .06), Y / 2, -Z / 2 + .28 + i * .275), (.07, Y - .3, .15), 'rust', n, .02, seg=1) for i in range(21)]; [box((s * (X / 2 - .05), y, 0), (.1, .16, Z), 'rust2', n, .012, seg=1) for y in (.08, Y - .08)]; [box((s * (X / 2 - .07), Y / 2, z), (.14, Y, .14), 'rust2', n, .012, seg=1) for z in (Z / 2 - .07, -Z / 2 + .07)]
        [box((s * (X / 2 - .09), y, z), (.182, .125, .182), 'iron', n, .012, seg=1) for y in (.06, Y - .06) for z in (Z / 2 - .09, -Z / 2 + .09)]; box((0, .08 if s > 0 else Y - .08, Z / 2 - .05), (X, .16, .1), 'rust2', n, .012, seg=1); box((0, .08 if s > 0 else Y - .08, -Z / 2 + .05), (X, .16, .1), 'rust2', n, .012, seg=1)
        box((s * .54, Y / 2, -Z / 2 + .05), (1.05, Y - .34, .05), 'rust', n, .01); [cyl((s * q, Y / 2, -Z / 2 + .012), .02, Y - .2, 'silver', 'y', n, 8) for q in (.3, .8)]; [box((s * q, 1.1, -Z / 2 + .0), (.05, .06, .05), 'iron', n, .008, seg=1) for q in (.3, .8)]; box((s * .55, 1.1, -Z / 2 - .01), (.42, .03, .02), 'silver', n, .005)
        text('5,070 LB', .5, 'white', (s * (X / 2 + .012 - .025 + .02), 1.45, 0), 90 * s, 0, .012)
    [box((0, Y - .09, -Z / 2 + .28 + i * .275), (X - .24, .07, .15), 'rust', n, .02, seg=1) for i in range(21)]; [box((x, Y / 2, Z / 2 - .06), (.15, Y - .3, .07), 'rust', n, .02, seg=1) for x in np.arange(-.96, 1.0, .275)]
with prop('barrel', .88) as n:
    lathe([(0, .02), (.26, .02), (.275, 0), (.29, .015), (.285, .05), (.28, .27), (.292, .29), (.28, .31), (.28, .57), (.292, .59), (.28, .61), (.285, .83), (.29, .865), (.275, .88), (.26, .86), (0, .86)], 'red', 'y', (0, 0, 0), n, 32); cyl((.15, .868, .05), .035, .02, 'silver', 'y', n, 12, bevel=.004); cyl((-.16, .868, -.05), .022, .02, 'silver', 'y', n, 12, bevel=.004); lathe([(.2825, .36), (.2825, .52)], 'white', 'y', (0, 0, 0), n, 32); [text('OIL', .13, 'ink', (.286 * math.sin(math.radians(a)), .44, .286 * math.cos(math.radians(a))), a, 0, .001) for a in (0, 180)]
with prop('beach', .8) as n:
    cols = ['pink', 'white', 'sky', 'sun', 'white', 'lime']; P = ball((0, .4, 0), .398, cols[0], n, 36, 18); P.mats(*cols); [setattr(p, 'material_index', int(((math.atan2(p.center.x, -p.center.y) / (2 * pi)) % 1) * 6) % 6) for p in P.o.data.polygons]; [cyl((0, y, 0), .05, .012, 'white', 'y', n, 18) for y in (.004, .796)]
with prop('soccer', .22) as n:
    ball((0, .11, 0), .109, 'white', n, 28, 14); g = (1 + 5 ** .5) / 2
    for v in [(0, a, b * g) for a in (1, -1) for b in (1, -1)] + [(a, b * g, 0) for a in (1, -1) for b in (1, -1)] + [(b * g, 0, a) for a in (1, -1) for b in (1, -1)]:
        d = np.array(v, float); d /= np.linalg.norm(d); u = np.cross(d, [.3, .5, .8]); u /= np.linalg.norm(u); w = np.cross(d, u); loft([[tuple(np.array([0, .11, 0]) + d * r + (u * math.cos(a) + w * math.sin(a)) * k) for a in np.linspace(0, 2 * pi, 5, endpoint=False)] for r, k in ((.1, .036), (.1052, .038), (.1105, .033))], 'ink', n)
with prop('bowling', .22) as n: B = ball((0, .11, 0), .11, 'navy', n, 36, 18); [B.cut(cyl((x, .21, z), .012, .06, 'ink', 'y', n, 12)) for x, z in ((-.016, .0), (.016, .0), (0, .04))]; B.smooth(50)
with prop('giant', 2.4) as n: ball((0, 1.2, 0), 1.19, 'pink', n, 48, 24); [lathe([(1.17, -.09), (1.2, -.07), (1.2, .07), (1.17, .09)], 'white', ax, (0, 1.2, 0), n, 56).smooth(50) for ax in 'xyz']
with prop('wrecking', 1.0) as n: ball((0, .5, 0), .495, 'iron', n, 40, 20); lathe([(.49, -.03), (.505, -.02), (.505, .02), (.49, .03)], 'iron', 'y', (0, .5, 0), n, 40); cyl((0, .99, 0), .13, .06, 'steel', 'y', n, 20, bevel=.012); tube(arc((0, 1.02, 0), .075, 0, 180, 9, 'xy'), .022, 'steel', n, 8)
with prop('pin', 1.1) as n: lathe([(0, 0), (.09, 0), (.115, .015), (.17, .33), (.168, .42), (.15, .57), (.085, .77), (.071, .85), (.073, .9), (.1, .985), (.098, 1.03), (.07, 1.08), (.035, 1.097), (0, 1.1)], 'ivory', 'y', (0, 0, 0), n, 32).smooth(60); [lathe([(r - .002, y - .014), (r + .003, y), (r - .001, y + .014)], 'red', 'y', (0, 0, 0), n, 32) for y, r in ((.80, .0775), (.865, .0722))]
with prop('tire', .22) as n:
    R, r = .34, .2; lathe([(r, -.085), (.23, -.108), (.3, -.108), (.33, -.09), (.34, -.06), (.34, .06), (.33, .09), (.3, .108), (.23, .108), (r, .085), (r + .015, .07), (.31, .085), (.318, 0), (.31, -.085), (r + .015, -.07)], 'rubber', 'y', (0, .11, 0), n, 40, close=True).smooth(50)
    for i in range(30): [box((0, .11 + q, .338), (.03, .07, .02), 'tile', n).rot('y', 25 * (1 if q > 0 else -1), (0, 0, .338)).rot('y', i * 12 + (6 if q > 0 else 0)) for q in (.045, -.045)]
with prop('cone', .7) as n: box((0, .02, 0), (.4, .04, .4), 'orange', n, .015); lathe([(0, .7), (.025, .7), (.032, .69), (.165, .05), (.18, .035), (0, .035)], 'orange', 'y', (0, 0, 0), n, 28); [lathe([(np.interp(y0, [.05, .69], [.165, .032]) + .002, y0), (np.interp(y1, [.05, .69], [.165, .032]) + .002, y1)], 'white', 'y', (0, 0, 0), n, 28) for y0, y1 in ((.28, .38), (.45, .53))]
with prop('drum', 1.0) as n: lathe([(0, 0), (.3, 0), (.3, .06), (.27, .07), (.265, .28), (.255, .3), (.25, .52), (.24, .54), (.235, .76), (.225, .78), (.22, .95), (.2, .98), (0, .98)], 'orange', 'y', (0, 0, 0), n, 32); [lathe([(r + .003, y0), (r + .001, y1)], 'white', 'y', (0, 0, 0), n, 32) for y0, y1, r in ((.31, .51, .252), (.79, .94, .2215))]; tube([(-.08, .97, 0), (-.08, 1.02, 0), (.08, 1.02, 0), (.08, .97, 0)], .015, 'ink', n, 8); lathe([(.3, 0), (.36, 0), (.36, .05), (.3, .07)], 'rubber', 'y', (0, 0, 0), n, 28, close=True)
with prop('barrier', .81) as n:
    prism([(-.305, 0), (.305, 0), (.305, .075), (.13, .33), (.08, .81), (-.08, .81), (-.13, .33), (-.305, .075)], 'x', -1.5, 1.5, 'concrete', n).bevel(.018, 2); [box((x, .02, s * .29), (.4, .1, .08), 'dgrey', n) for x in (-.8, .8) for s in (1, -1)]
    for s in (1, -1): [box((x, .58, s * .108), (.22, .1, .012), 'orange' if i % 2 else 'white', n, .003, (s * 6, 0, 0), 1) for i, x in enumerate(np.arange(-1.21, 1.3, .22))]
with prop('stopsign', 2.4) as n: cyl((0, .03, 0), .28, .06, 'iron', 'y', n, 28, bevel=.015); cyl((0, 1.2, 0), .032, 2.35, 'silver', 'y', n, 14); o = [(.36 * math.cos(math.radians(22.5 + 45 * i)), 2.0 + .36 * math.sin(math.radians(22.5 + 45 * i))) for i in range(8)]; prism(o, 'z', .035, .05, 'red', n); prism(o, 'z', .032, .0345, 'silver', n); w = prism(off(o, -.012, 0), 'z', .046, .054, 'white', n); w.cut(prism(off(o, -.032, 0), 'z', 0, .1, 'white', n)); text('STOP', .27, 'white', (0, 2.0, .053), 0, 0, .002)
def wedge(n, w, h, l, m):
    prism([(-l / 2, 0), (l / 2, 0), (l / 2, h), (l / 2 - .06, h), (-l / 2, .03)], 'x', -w / 2 + .1, w / 2 - .1, 'dgrey', n); a = math.degrees(math.atan2(h, l)); L = math.hypot(h, l); K = int(L / .5)
    for i in range(K): c = -l / 2 + (i + .5) * l / K; box((0, (c + l / 2) * h / l + .02, c), (w - .16, .05, L / K - .02), 'yellow' if i % 2 else 'ink', n, .008, (-a, 0, 0), 1)
    for s in (1, -1): prism([(-l / 2, 0), (l / 2, 0), (l / 2, h + .06), (-l / 2, .06)], 'x', s * (w / 2 - .05) - .05, s * (w / 2 - .05) + .05, m, n).bevel(.012, 1); [box((s * (w / 2 - .01), ((z + l / 2) * h / l) / 2, z), (.05, (z + l / 2) * h / l, .1), 'silver', n, .008, seg=1) for z in np.linspace(-l / 2 + l * .25, l / 2 - .08, 4)]
    [box((x, h / 2, l / 2 - .02), (.1, h, .08), 'silver', n, .01, seg=1) for x in np.linspace(-w / 2 + .1, w / 2 - .1, 4)]
with prop('ramp', 1.5) as n: wedge(n, 4, 1.5, 7, 'red')
with prop('bigramp', 5) as n: wedge(n, 8, 5, 22, 'blue')
with prop('hay', .5) as n:
    B = box((0, .25, 0), (1.1, .5, .55), 'hay', n, .03, seg=1); rng = np.random.default_rng(3); [box((s * .3, .25, 0), (.022, .508, .558), 'binb', n, .004, seg=1) for s in (1, -1)]
    for i in range(150):
        f = i % 5; u, v = rng.uniform(-1, 1, 2); p, ax = [((u * .53, .5, v * .25), 'y'), ((u * .53, .25 + v * .22, .275), 'z'), ((u * .53, .25 + v * .22, -.275), 'z'), ((.55, .25 + u * .22, v * .25), 'x'), ((-.55, .25 + u * .22, v * .25), 'x')][f]; box((0, 0, 0), (.13, .008, .008), 'hay2' if i % 3 else 'sun', n).rot(ax, float(rng.uniform(-35, 35)) if f < 3 else 0).rot('y', 90 if f > 2 else 0).move(p)
with prop('log', .5) as n: tube([(-1.4, .25, 0), (-.5, .25, .02), (.5, .25, -.02), (1.4, .25, 0)], [.25, .235, .24, .23], 'wood2', n, 14); [cyl((s * 1.4, .25, 0), .2, .012, 'wood', 'x', n, 20) for s in (1, -1)]; [lathe([(r, -.004), (r + .012, -.004), (r + .012, .009), (r, .009)], 'wood2', 'x', (s * 1.402, .25, 0), n, 20) for s in (1, -1) for r in (.06, .12)]; tube([(.4, .4, 0), (.5, .62, .05)], .05, 'wood2', n, 8)
with prop('potty', 2.3) as n:
    box((0, .05, 0), (1.1, .1, 1.1), 'ink', n, .02); B = box((0, 1.1, 0), (1.04, 2.05, 1.04), 'blue', n, .03)
    for a in (90, 180, 270): P = [box((0, 1.1, .52), (.82, 1.8, .03), 'blue', n, .02, seg=1), box((0, 1.85, .54), (.7, .16, .02), 'ink', n, .01)] + [box((0, 1.79 + i * .04, .552), (.68, .012, .012), 'blue', n) for i in range(4)]; [p.rot('y', a) for p in P]
    box((0, 1.05, .535), (.8, 1.8, .035), 'dirt', n, .02); box((.33, 1.05, .565), (.05, .18, .04), 'silver', n, .012); cyl((.33, 1.25, .56), .035, .03, 'red', 'z', n, 14); text('POTTY', .16, 'blue', (0, 1.6, .555), 0, 0, .003); [box((-.41, y, .54), (.05, .12, .05), 'ink', n, .01, seg=1) for y in (.4, 1.05, 1.7)]
    R = box((0, 2.2, 0), (1.12, .2, 1.12), 'white', n, .05, taper=(.8, .8), seg=3); cyl((-.3, 2.26, -.3), .05, .08, 'ink', 'y', n, 14)
with prop('couch', .85) as n:
    box((0, .2, 0), (2.1, .22, .9), 'couch', n, .04, seg=3); [box((s * .43, .40, .06), (.84, .2, .74), 'couch2', n, .07, seg=3) for s in (1, -1)]; [box((s * .43, .66, -.29), (.82, .42, .2), 'couch2', n, .08, (-10, 0, 0), 3) for s in (1, -1)]; box((0, .48, -.38), (2.1, .66, .16), 'couch', n, .06, seg=3); [box((s * .97, .4, .02), (.2, .42, .88), 'couch', n, .08, seg=3) for s in (1, -1)]; [cyl((x, .05, z), .03, .1, 'wood2', 'y', n, 12) for x in (-.95, .95) for z in (-.36, .36)]; box((.62, .62, -.12), (.38, .36, .14), 'pink', n, .06, (-16, 14, 0), 3)
with prop('table', .75) as n:
    [box((0, .73, -.3 + i * .15), (1.8, .04, .135), 'wood', n, .008, seg=1) for i in range(5)]; [box((0, .44, s * (.62 + q)), (1.8, .04, .12), 'wood', n, .008, seg=1) for s in (1, -1) for q in (0, .135)]
    for x in (-.6, .6): [box((x, .36, s * .36), (.09, .84, .045), 'wood2', n, .006, (s * -28, 0, 0), 1) for s in (1, -1)]; box((x, .69, 0), (.05, .08, .72), 'wood2', n, .006, seg=1); box((x + .05, .40, 0), (.045, .09, 1.56), 'wood2', n, .006, seg=1)
with prop('dumpster', 1.4) as n:
    pr = [(-.75, .15), (.75, .15), (.85, 1.05), (.85, 1.2), (-.85, 1.4), (-.85, 1.0)]; B = prism(pr, 'x', -1.0, 1.0, 'binb', n); B.bevel(.02, 1); B.cut(prism([(-.69, .21), (.69, .21), (.78, 1.0), (.79, 1.6), (-.79, 1.6), (-.79, 1.0)], 'x', -.94, .94, 'dgrey', n)); [box((x, .6, .82), (.07, .8, .06), 'binb', n, .012, (-6, 0, 0), 1) for x in (-.6, 0, .6)]; box((0, .98, .87), (2.04, .09, .07), 'binb', n, .015, seg=1); box((0, 1.0, -.88), (2.04, .09, .07), 'binb', n, .015, seg=1)
    [box((s * 1.06, .75, 0), (.12, .14, .9), 'binb', n, .02, seg=1) for s in (1, -1)]; [(cyl((x, .08, z), .08, .06, 'rubber', 'x', n, 16), box((x, .14, z), (.09, .06, .1), 'iron', n, .008, seg=1)) for x in (-.8, .8) for z in (-.55, .55)]; box((.4, .75, .847), (.5, .3, .01), 'sun', n, .004, (-6, 0, 0), 1); text('TRASH', .13, 'ink', (.4, .75, .856), 0, -6, .001)
    box((0, 1.42, -.98), (1.9, .035, .5), 'ink', n, .012, (62, 0, 0), 1)
with prop('vending', 1.85) as n:
    B = box((0, .95, 0), (1.0, 1.78, .85), 'red', n, .03); B.cut(box((-.13, 1.08, .4), (.62, 1.26, .5), 'white', n)); box((-.13, 1.08, .42), (.64, 1.28, .012), 'glass', n); box((-.13, 1.68, .34), (.56, .02, .1), 'lite', n)
    for r in range(5):
        y = .53 + r * .235; box((-.13, y, .28), (.6, .015, .24), 'silver', n)
        for i in range(6): m = ('sky', 'pink', 'lime', 'orange', 'sun', 'navy')[(r * 2 + i) % 6]; (cyl((-.38 + i * .1, y + .075, .32), .032, .13, m, 'y', n, 10, bevel=.006) if r % 2 else box((-.38 + i * .1, y + .075, .32), (.075, .13, .05), m, n, .012, seg=1))
    box((.33, 1.45, .428), (.22, .22, .012), 'litpanel', n, .006); box((.33, 1.13, .43), (.2, .2, .012), 'ink', n, .008); [box((.27 + i * .06, 1.19 - j * .055, .44), (.042, .038, .01), 'silver', n, .004, seg=1) for i in range(3) for j in range(3)]; box((.33, .92, .43), (.12, .03, .02), 'silver', n, .004); box((-.13, .25, .425), (.6, .2, .015), 'ink', n, .01); box((0, .03, 0), (.95, .07, .78), 'ink', n, .01); text('SNACKS', .13, 'white', (0, 1.77, .426), 0, 0, .003)
with prop('fridge', 1.8) as n:
    box((0, .92, -.03), (.8, 1.76, .66), 'silver', n, .025); [box((0, y, .335), (.79, h, .07), 'silver', n, .025, seg=3) for y, h in ((.6, 1.08), (1.48, .62))]; [cyl((-.31, y, .41), .015, h, 'chrome', 'y', n, 12) for y, h in ((.82, .5), (1.45, .4))]; [box((-.31, y, .385), (.02, .03, .05), 'chrome', n) for y in (.6, 1.04, 1.28, 1.62)]; box((.1, 1.55, .372), (.13, .16, .006), 'sun', n).rot('z', 6, (.1, 1.55, 0)); box((.24, 1.4, .372), (.1, .1, .006), 'pink', n).rot('z', -8, (.24, 1.4, 0)); box((0, .03, 0), (.74, .06, .6), 'ink', n)
with prop('piano', 1.0) as n:
    o = [(-.75, .78), (.75, .78), (.75, -.1), (.68, -.5), (.42, -.78), (.25, -1.0), (-.1, -1.12), (-.5, -1.08), (-.72, -.9), (-.75, -.6)]; o = [(x, z + .15) for x, z in o]; B = prism(o, 'y', .62, .95, 'lacquer', n); B.bevel(.015, 2); B.cut(prism([(-.69, .95), (.69, .95), (.69, .62), (-.69, .62)], 'y', .74, 1.1, 'lacquer', n)); B.cut(prism(off([p for p in o if p[1] < .5] + [(-.75, .5), (.75, .5)][::1], -.05, 0) if 0 else [(-.69, .42), (.69, .42), (.69, 0), (.62, -.32), (.36, -.6), (.2, -.8), (-.1, -.9), (-.48, -.86), (-.66, -.7), (-.69, -.4)], 'y', .84, 1.1, 'gold', n))
    [box((-.65 + i * .0269, .765, .78), (.0245, .025, .22), 'ivory', n, .002, seg=1) for i in range(49)]; [box((-.637 + i * .0269, .785, .75), (.014, .025, .13), 'ink', n) for i in range(48) if i % 7 not in (2, 6)]; [bar for bar in ()]; [box((x, .9, -.2), (.004, .004, 1.0), 'silver', n) for x in np.linspace(-.55, .3, 18)]; box((0, 1.03, .44), (.7, .22, .02), 'lacquer', n, .006, (-14, 0, 0))
    [cyl((x, .33, z), .05, .6, 'lacquer', 'y', n, 14, r2=.065) for x, z in ((-.62, .68), (.62, .68), (-.3, -.75))]; [cyl((x, .03, z), .03, .05, 'gold', 'x', n, 12) for x, z in ((-.62, .68), (.62, .68), (-.3, -.75))]; box((0, .12, .62), (.24, .04, .1), 'lacquer', n, .01); [box((x, .1, .7), (.03, .012, .12), 'gold', n, .004, seg=1) for x in (-.07, 0, .07)]; [cyl((x, .4, .62), .012, .52, 'gold', 'y', n, 8) for x in (-.09, .09)]
    L = prism([(x * .99, z) for x, z in o if z < .6] + [(-.74, .42), (.74, .42)][::-1] if 0 else [(-.75, .42), (.75, .42), (.75, .05), (.68, -.35), (.42, -.63), (.25, -.85), (-.1, -.97), (-.5, -.93), (-.72, -.75), (-.75, -.45)], 'y', .955, .985, 'lacquer', n); L.bevel(.006, 1); L.rot('z', 34, (-.75, .96, 0)); tube([(.60, .93, .1), (.40, 1.72, .1)], .012, 'lacquer', n, 8)
with prop('anvil', .5) as n: box((0, .06, 0), (.36, .12, .3), 'iron', n, .02, taper=(.8, .8)); box((0, .2, 0), (.2, .2, .16), 'iron', n, .03); box((.02, .39, 0), (.46, .2, .2), 'iron', n, .02); B = lathe([(.085, 0), (.075, .1), (.045, .2), (0, .27)], 'iron', 'x', (-.2, .41, 0), n, 16); B.rot('y', 180, (-.2, .41, 0)); box((.3, .43, 0), (.14, .1, .17), 'iron', n, .015); text('100 LB', .07, 'silver', (.02, .39, .101), 0, 0, .001)
import sys
finish('props', 2048 if len(sys.argv) < 2 else 1024, .8, 32)
