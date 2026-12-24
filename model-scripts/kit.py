# kit.py - the modelling toolkit every vehicle and object in the game is built with.
# Everything is in game space: +Z forward, +Y up, +X left, metres. Blender does the bevels, cuts, smooth shading and baked shading.
import bpy, bmesh, math, json, base64, struct, sys, os
import numpy as np
from mathutils import Matrix, Vector, Euler
pi = math.pi
OUT = os.path.dirname(os.path.abspath(__file__)) + '/out/'
def srgb(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]; return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]
# one palette for the whole game: name -> colour, metalness, roughness, extras
PAL = dict(
    paint=(0xc9ced6, .3, .3, {}), paint2=(0x15171b, .1, .35, {}), trim=(0x14161a, .25, .42, {}), black=(0x08090b, 0, .8, {}), rubber=(0x15161a, 0, .9, {}), carbon=(0x23262c, .35, .38, {}),
    alloy=(0xc3c8d0, .85, .28, {}), steel=(0x7d848e, .8, .4, {}), darksteel=(0x3a3e46, .75, .45, {}), chrome=(0xe6e9ee, 1, .12, {}), gold=(0xffc83a, 1, .25, {}), copper=(0x7d5a46, .85, .4, {}),
    leather=(0x3a3d46, 0, .6, {}), leather2=(0x8e2233, 0, .6, {}), fabric=(0x4a5262, 0, .95, {}), plastic=(0x3d414a, 0, .65, {}), greyplastic=(0x8a909b, 0, .6, {}), stitch=(0xff4fc3, 0, .6, {'e': .5}),
    white=(0xeef0f3, .02, .4, {}), cream=(0xd9d4c5, 0, .7, {}), grey=(0x8f959e, .05, .6, {}), dgrey=(0x4a4f58, .1, .6, {}), yellow=(0xf2b71f, .05, .45, {}), orange=(0xe8641b, 0, .5, {}), red=(0xb3122e, .05, .4, {}), blue=(0x1f63b5, .05, .45, {}), green=(0x2f8a4e, 0, .55, {}),
    glass=(0x0b0d12, 0, .04, {'a': .3}), head=(0xf4f6ff, .1, .15, {'e': .05}), tail=(0xc01624, 0, .25, {'e': .15}), amber=(0xff9a1f, 0, .3, {'e': .2}), screen=(0x05070a, 0, .15, {}), led=(0x4dc3ff, 0, .3, {'e': 1.2}), pink=(0xff4fc3, 0, .35, {'e': .6}),
    concrete=(0x9a9b98, 0, .95, {}), wood=(0xb0814b, 0, .85, {}), wood2=(0x8a5f33, 0, .85, {}), tile=(0x16171a, 0, .85, {}), blanket=(0xe4e6e8, 0, .85, {}), deck=(0x6a7078, .5, .55, {}), liner=(0xc9cdd2, 0, .75, {}), hot=(0x4a3f38, .8, .45, {}))
OBJ = []; NODES = {}
def G(p): return (p[0], -p[2], p[1])                       # game -> blender
def reset(**pal):
    bpy.ops.wm.read_factory_settings(use_empty=True); OBJ.clear(); NODES.clear(); PAL.update(pal); node('root', (0, 0, 0))
def node(name, pos, parent=None): NODES[name] = (np.array(pos, float), parent); return name
def _mat(name):
    m = bpy.data.materials.get(name)
    if not m: m = bpy.data.materials.new(name); m.use_nodes = True
    return m
class Part:                                                  # a mesh, plus which moving piece it belongs to
    def __init__(s, V, F, mat, nd='root', fm=None, keep=True):
        me = bpy.data.meshes.new('m'); me.from_pydata([G(v) for v in V], [], [list(map(int, f)) for f in F]); s.o = bpy.data.objects.new('o', me)
        mats = [mat] if isinstance(mat, str) else list(mat); [me.materials.append(_mat(m)) for m in mats]
        if fm is not None: me.polygons.foreach_set('material_index', fm)
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        s.nd = nd; s.ang = 35; s.tag = None
        if keep: OBJ.append(s)
    def mod(s, kind, **k):
        m = s.o.modifiers.new('x', kind); [setattr(m, a, b) for a, b in k.items()]; s.apply(); return s
    def apply(s):                                            # only the pieces being worked on are in the scene, so big models stay quick
        L = [s.o] + [m.object for m in s.o.modifiers if getattr(m, 'object', None)]; col = bpy.context.scene.collection.objects; [col.link(o) for o in L]
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(s.o.evaluated_get(dg)); s.o.modifiers.clear(); s.o.data = me; [col.unlink(o) for o in L]; return s
    def bevel(s, w, seg=2, ang=30): return s.mod('BEVEL', width=w, segments=seg, limit_method='ANGLE', angle_limit=math.radians(ang), harden_normals=False, use_clamp_overlap=True, miter_outer='MITER_ARC')
    def _bool(s, c, op, drop):
        a = s.o.data.copy(); s.mod('BOOLEAN', object=c.o, operation=op, solver='MANIFOLD', material_mode='TRANSFER')
        if not len(s.o.data.polygons) or (op == 'DIFFERENCE' and len(s.o.data.polygons) == len(a.polygons)): s.o.data = a; s.mod('BOOLEAN', object=c.o, operation=op, solver='EXACT', material_mode='TRANSFER', use_self=True)
        if drop: c.drop()
        return s
    def cut(s, *cs, drop=True): [s._bool(c, 'DIFFERENCE', drop) for c in cs]; return s
    def keep(s, c, drop=True): return s._bool(c, 'INTERSECT', drop)
    def add(s, *cs, drop=True): [s._bool(c, 'UNION', drop) for c in cs]; return s
    def drop(s):
        if s in OBJ: OBJ.remove(s)
        bpy.data.objects.remove(s.o)
    def copy(s, nd=None):
        q = object.__new__(Part); q.o = s.o.copy(); q.o.data = s.o.data.copy(); q.nd = nd or s.nd; q.ang = s.ang; q.tag = None; OBJ.append(q); return q
    def tf(s, M): s.o.data.transform(Matrix(M)); return s     # M in blender space
    def move(s, d): return s.tf(Matrix.Translation(G(d)))
    def rot(s, axis, deg, c=(0, 0, 0)):
        a = {'x': (1, 0, 0), 'y': (0, 0, 1), 'z': (0, -1, 0)}[axis] if isinstance(axis, str) else G(axis); T = Matrix.Translation(G(c)); return s.tf(T @ Matrix.Rotation(math.radians(deg), 4, a) @ T.inverted())
    def scale(s, f, c=(0, 0, 0)): f = (f,) * 3 if not hasattr(f, '__len__') else f; T = Matrix.Translation(G(c)); return s.tf(T @ Matrix.Diagonal((f[0], f[2], f[1], 1)) @ T.inverted())
    def flip(s):                                             # mirror left to right, in place
        s.o.data.transform(Matrix.Diagonal((-1, 1, 1, 1))); s.o.data.flip_normals(); return s
    def both(s, nd=None): return s, s.copy(nd).flip()        # this one and its mirror twin
    def smooth(s, ang): s.ang = ang; return s
    def mats(s, *names):
        me = s.o.data; i = np.zeros(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', i); me.materials.clear(); [me.materials.append(_mat(m)) for m in names]; me.polygons.foreach_set('material_index', np.minimum(i, len(names) - 1)); return s
    def paintif(s, mat, fn):                                 # change the material of faces where fn(centre, normal) in game space
        me = s.o.data; names = [m.name for m in me.materials]
        if mat not in names: me.materials.append(_mat(mat)); names.append(mat)
        i = names.index(mat)
        for p in me.polygons:
            c, n = p.center, p.normal
            if fn((c.x, c.z, -c.y), (n.x, n.z, -n.y)): p.material_index = i
        return s
    def tris(s): return sum(len(p.vertices) - 2 for p in s.o.data.polygons)
# ---------- shapes ----------
def loft(rings, mat, nd='root', caps=True, closed=True, fm=None, keep=True):
    n = len(rings[0]); V = [p for r in rings for p in r]; F = []; m = n if closed else n - 1
    for i in range(len(rings) - 1):
        for j in range(m): F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    if caps: F += [tuple(range(n))[::-1], tuple(range((len(rings) - 1) * n, len(rings) * n))]
    return Part(V, F, mat, nd, fm, keep)
def box(c, s, mat, nd='root', r=0.0, rot=None, seg=2, taper=None):
    x, y, z = [v / 2 for v in s]; t = taper or (1, 1)         # taper: top size compared to the bottom, in x and z
    P = loft([[(-x, -y, -z), (x, -y, -z), (x, -y, z), (-x, -y, z)], [(-x * t[0], y, -z * t[1]), (x * t[0], y, -z * t[1]), (x * t[0], y, z * t[1]), (-x * t[0], y, z * t[1])]], mat, nd)
    if r: P.bevel(r, seg)
    if rot:
        for a, d in zip('xyz', rot):
            if d: P.rot(a, d)
    return P.move(c)
AX = {'x': lambda r, a, t: (t, r * math.cos(a), r * math.sin(a)), 'y': lambda r, a, t: (r * math.sin(a), t, r * math.cos(a)), 'z': lambda r, a, t: (r * math.cos(a), r * math.sin(a), t)}
def lathe(pts, mat, axis='z', c=(0, 0, 0), nd='root', seg=32, a0=0, arc=2 * pi, close=False, fm=None):      # pts: (radius, along)
    f = AX[axis]; full = arc > 6.28; n = seg if full else seg + 1; rings = []
    for j in range(n): a = a0 + arc * j / seg; rings.append([f(r, a, t) for r, t in pts])
    k = len(pts); V = [p for r in rings for p in r]; F = []; mi = []
    for j in range(seg):
        for i in range(k if close else k - 1): q = (i + 1) % k; F.append((j * k + i, j * k + q, ((j + 1) % n) * k + q, ((j + 1) % n) * k + i)); mi.append(fm[i] if fm else 0)
    F2 = [];  M2 = []
    for q, m in zip(F, mi):                                   # drop the pinched corners on the axis
        u = []; [u.append(v) for v in q if not any(np.allclose(V[v], V[w], atol=1e-7) for w in u)]
        if len(u) > 2: F2.append(u); M2.append(m)
    return Part(V, F2, mat, nd, M2 if fm else None).move(c)
def cyl(c, r, h, mat, axis='y', nd='root', seg=24, r2=None, bevel=0.0, hole=0):
    r2 = r if r2 is None else r2; b = bevel
    if hole: pts = [(hole, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - b, h / 2), (hole, h / 2)] if b else [(hole, -h / 2), (r, -h / 2), (r2, h / 2), (hole, h / 2)]; return lathe(pts, mat, axis, c, nd, seg, close=True)
    pts = [(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - b, h / 2), (0, h / 2)] if b else [(0, -h / 2), (r, -h / 2), (r2, h / 2), (0, h / 2)]
    return lathe(pts, mat, axis, c, nd, seg)
def ball(c, r, mat, nd='root', seg=24, rings=12, s=(1, 1, 1)):
    return lathe([(r * math.sin(pi * i / rings), -r * math.cos(pi * i / rings)) for i in range(rings + 1)], mat, 'y', (0, 0, 0), nd, seg).scale(s).move(c)
def prism(poly, axis, a, b, mat, nd='root', keep=True):      # extrude an outline. axis x: outline is (z, y); axis z: (x, y); axis y: (x, z)
    f = {'x': lambda p, t: (t, p[1], p[0]), 'z': lambda p, t: (p[0], p[1], t), 'y': lambda p, t: (p[0], t, p[1])}[axis]
    return loft([[f(p, a) for p in poly], [f(p, b) for p in poly]], mat, nd, keep=keep)
def tube(path, r, mat, nd='root', seg=8, closed=False):
    P = [np.array(p, float) for p in path]; n = len(P); rings = []; up = None
    for i in range(n):
        d = P[(i + 1) % n] - P[i - 1] if closed or 0 < i < n - 1 else (P[1] - P[0] if i == 0 else P[-1] - P[-2]); d = d / np.linalg.norm(d)
        if up is None: up = np.array([0, 1., 0]) if abs(d[1]) < .9 else np.array([1., 0, 0])
        u = np.cross(d, up); u /= np.linalg.norm(u); w = np.cross(u, d); up = w; k = 1
        if closed or 0 < i < n - 1: a = P[i] - P[i - 1]; b = P[(i + 1) % n] - P[i]; k = 1 / max(.5, math.cos(math.acos(np.clip(a @ b / np.linalg.norm(a) / np.linalg.norm(b), -1, 1)) / 2))
        rr = r[i] if hasattr(r, '__len__') else r; rings.append([tuple(P[i] + (u * math.cos(q) + w * math.sin(q)) * rr * k) for q in np.linspace(0, 2 * pi, seg, endpoint=False)])
    if closed: rings.append(rings[0]); return loft(rings, mat, nd, caps=False)
    return loft(rings, mat, nd)
def arc(c, r, a0, a1, n, plane='xy'):
    out = []
    for i in range(n): a = math.radians(a0 + (a1 - a0) * i / (n - 1)); u, v = r * math.cos(a), r * math.sin(a); out.append({'xy': (c[0] + u, c[1] + v, c[2]), 'zy': (c[0], c[1] + v, c[2] + u), 'xz': (c[0] + u, c[1], c[2] + v)}[plane])
    return out
class on:                                                    # with on('bumper_F', pos): everything made inside belongs to that part
    def __init__(s, name, pos=(0, 0, 0), up=None): s.n = node(name, pos, up)
    def __enter__(s): s.i = len(OBJ); return s.n
    def __exit__(s, *a):
        for p in OBJ[s.i:]:
            if p.nd == 'root': p.nd = s.n
def rrect(w, h, r, n=4, c=(0, 0)):                            # rounded rectangle outline
    out = []
    for sx, sy, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1): q = math.radians(a + 90 * i / n); out.append((c[0] + sx * (w / 2 - r) + r * math.cos(q), c[1] + sy * (h / 2 - r) + r * math.sin(q)))
    return out
def interp(keys, z, smooth=False):                            # keys: [(z, value or tuple)] - a smooth line through the points
    k = sorted(keys, key=lambda q: q[0]); xs = [q[0] for q in k]; ys = np.array([q[1] for q in k], float)
    if not smooth: return np.array([np.interp(z, xs, ys[:, i]) for i in range(ys.shape[1])]) if ys.ndim > 1 else float(np.interp(z, xs, ys))
    from scipy.interpolate import PchipInterpolator as Pc
    return Pc(xs, ys)(np.clip(z, xs[0], xs[-1]))
def off(poly, d, res=3):                                      # grow or shrink an outline
    from shapely.geometry import Polygon
    q = Polygon(poly).buffer(d, join_style='mitre' if res == 0 else 'round', quad_segs=max(1, res)); return list(q.exterior.coords)[:-1]
def only(p, mat):                                            # keep only the faces with this material
    bm = bmesh.new(); bm.from_mesh(p.o.data); i = [m.name for m in p.o.data.materials].index(mat); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != i], context='FACES'); bm.to_mesh(p.o.data); bm.free(); return p
def bmdel(p, fn):                                            # drop faces where fn(centre) is true, in game space
    bm = bmesh.new(); bm.from_mesh(p.o.data); L = [f for f in bm.faces if fn((f.calc_center_median().x, f.calc_center_median().z, -f.calc_center_median().y))]; bmesh.ops.delete(bm, geom=L, context='FACES'); bm.to_mesh(p.o.data); bm.free(); return p
def skin(solid, poly, axis, a, b, mat, lift=.003, hole=None, nd=None):
    """a thin piece that lies exactly on the surface of a solid, cut to an outline: window glass, seals, panel lines, stripes"""
    p = solid.copy(nd); p.mats(mat)
    if lift: p.mod('DISPLACE', strength=lift, mid_level=0)
    p.keep(prism(poly, axis, a, b, '_c'))
    if hole is not None: p.cut(prism(hole, axis, a - .1, b + .1, '_c'))
    only(p, mat); p.ang = solid.ang; return p
def warp(p, fn):                                             # bend a part: fn takes and gives game-space points
    for v in p.o.data.vertices: q = fn((v.co.x, v.co.z, -v.co.y)); v.co = G(q)
    return p
def wheel(nd, c, R, W, rim, side, spokes=5, style='spoke', seg=36, rimmat='alloy', tread=True, dish=.02, hub='pink'):
    """a tyre with tread and sidewall, and a proper alloy rim. side: +1 if its outside faces +X"""
    node(nd, c); w = W / 2; b = R - rim; s = side
    lathe([(rim - .004, -w * .82), (rim + b * .25, -w * .97), (rim + b * .6, -w), (R - .02, -w * .92), (R, -w * .74), (R, w * .74), (R - .02, w * .92), (rim + b * .6, w), (rim + b * .25, w * .97), (rim - .004, w * .82), (rim - .02, 0)], 'rubber', 'x', c, nd, seg, close=True).smooth(40)
    if tread:
        for t in (-.36, 0, .36): lathe([(R - .012, (t - .05) * W), (R + .0015, (t - .05) * W), (R + .0015, (t + .05) * W), (R - .012, (t + .05) * W)], 'black', 'x', c, nd, seg)
    lathe([(rim - .002, s * w * .84), (rim - .012, s * w * .86), (rim - .03, s * w * .7), (rim - .034, -s * w * .8), (rim - .002, -s * w * .82)], rimmat, 'x', c, nd, seg)      # barrel and lip
    cyl((c[0] - s * w * .15, c[1], c[2]), rim * .72, .022, 'darksteel', 'x', nd, 28, hole=rim * .2)      # brake disc
    face = s * (w * .62 - dish)
    def P2(pts, m, a, t0, t1, bev=.006): p = prism([(q[0], q[1]) for q in pts], 'x', t0, t1, m, nd); p.bevel(bev, 1) if bev else 0; p.rot('x', a); p.move(c)
    if style == 'steel': lathe([(0, face + s * .02), (rim * .3, face + s * .02), (rim * .38, face + s * .055), (rim * .62, face + s * .05), (rim * .72, face), (rim - .03, face + s * .01), (rim - .03, face - s * .02), (0, face - s * .02)], rimmat, 'x', c, nd, seg); [cyl((c[0] + face + s * .004, c[1] + math.cos(a) * rim * .83, c[2] + math.sin(a) * rim * .83), rim * .085, .03, 'black', 'x', nd, 10) for a in np.linspace(0, 2 * pi, 10, endpoint=False)]
    elif style == 'solid': lathe([(0, face + s * .03), (rim * .3, face + s * .03), (rim * .45, face), (rim - .03, face + s * .02), (rim - .03, face - s * .03), (0, face - s * .03)], rimmat, 'x', c, nd, seg)
    else:
        for i in range(spokes):
            a = 360 / spokes * i
            if style == 'twin':
                for q in (-1, 1): P2([(q * rim * .05, rim * .12), (q * rim * .13, rim * .12), (q * rim * .30, rim - .02), (q * rim * .19, rim - .02)], rimmat, a, face - s * .03, face + s * .012)
            else: P2([(-rim * .16, rim * .1), (rim * .16, rim * .1), (rim * .1, rim * .55), (rim * .2, rim - .02), (-rim * .2, rim - .02), (-rim * .1, rim * .55)], rimmat, a, face - s * .035, face + s * .012)
        lathe([(0, face + s * .022), (rim * .16, face + s * .022), (rim * .22, face + s * .008), (rim * .22, face - s * .04)], rimmat, 'x', c, nd, 20)
    if hub: cyl((c[0] + face + s * (.032 if style != 'steel' else .06), c[1], c[2]), rim * .11, .02, hub, 'x', nd, 16, bevel=.004)
    for i in range(5): a = i * 2 * pi / 5 + .3; cyl((c[0] + face + s * (.018 if style != 'steel' else .055), c[1] + math.cos(a) * rim * .17, c[2] + math.sin(a) * rim * .17), .009, .03, 'chrome', 'x', nd, 6)
def seat(c, w=.5, nd='root', mat='leather', mat2='leather2', back=.68, tilt=14, race=False):
    """a proper bucket seat; c is the middle of the cushion's bottom"""
    n0 = len(OBJ); h = .15
    box((0, .075, 0), (w * .62, h, .5), mat2, nd, .035, seg=3); [box((s * w * .4, .1, .01), (w * .19, .19, .5), mat, nd, .045, (0, 0, s * -8), 3) for s in (1, -1)]
    n1 = len(OBJ); box((0, back / 2, 0), (w * .6, back, .1), mat2, nd, .04, seg=3); [box((s * w * .4, back * .46, .035), (w * .2, back * .84, .13), mat, nd, .05, (0, s * 14, 0), 3) for s in (1, -1)]; box((0, back * .93, .0), (w * .72, back * .16, .105), mat, nd, .045, seg=3)
    for y in (.3, .5, .7): box((0, back * y, .052), (w * .56, .008, .006), 'black', nd)
    if not race: box((0, back + .11, -.005), (w * .5, .16, .09), mat, nd, .04, seg=3); [cyl((s * .06, back + .02, -.01), .008, .12, 'steel', 'y', nd, 8) for s in (1, -1)]
    for p in OBJ[n1:]: p.rot('x', -tilt).move((0, .12, -.23))
    box((0, -.03, 0), (w * .7, .05, .44), 'trim', nd, .01)
    for p in OBJ[n0:]: p.move(c)
def steering(nd, c, tilt, R=.18, kind='round'):
    """a steering wheel facing the driver. tilt: degrees the top leans away"""
    node(nd, c); n0 = len(OBJ)
    if kind == 'yoke': tube([(-.09, .1, 0), (-R, .07, 0), (-R, -.06, 0), (-.08, -.1, 0), (.08, -.1, 0), (R, -.06, 0), (R, .07, 0), (.09, .1, 0)], .016, 'leather', nd, 8)
    elif kind == 'flat': tube([(R * math.cos(a), max(R * math.sin(a), -R * .72), 0) for a in np.linspace(0, 2 * pi, 28, endpoint=False)], .016, 'leather', nd, 8, closed=True)
    else: tube([(R * math.cos(a), R * math.sin(a), 0) for a in np.linspace(0, 2 * pi, 28, endpoint=False)], .015, 'leather', nd, 8, closed=True)
    prism(rrect(.12, .085, .025, 3), 'z', .0, .035, 'plastic', nd).bevel(.006, 1); cyl((0, 0, -.003), .02, .008, 'pink', 'z', nd, 16)
    for a in ((0, 180, -90) if kind != 'yoke' else (0, 180)): box((R * .62, 0, .012), (R * .72, .03, .012), 'steel', nd, .004, seg=1).rot('z', a)
    box((R * .62, .024, .004), (.05, .014, .014), 'greyplastic', nd, .003, seg=1); box((-R * .62, .024, .004), (.05, .014, .014), 'greyplastic', nd, .003, seg=1)
    for p in OBJ[n0:]: p.rot('x', tilt).move(c)
    cyl((0, 0, .12), .024, .2, 'plastic', 'z', 'root', 12).rot('x', tilt).move(c)
# ---------- finish: smooth shading, baked shading, export ----------
def finish(name, ao=1024, dist=1.0, samples=48, quality=82, extra=None):
    sc = bpy.context.scene; groups = {}
    for p in OBJ:
        me = p.o.data
        if not len(me.polygons): continue
        me.shade_smooth() if hasattr(me, 'shade_smooth') else None; me.set_sharp_from_angle(angle=math.radians(p.ang)); p.mod('WEIGHTED_NORMAL', keep_sharp=True, weight=60)
        p.o.data.uv_layers.new(name='ao') if not p.o.data.uv_layers else None; groups.setdefault(p.nd + ('|g' if p.o.data.materials[0].name == 'glass' else ''), []).append(p.o)
    [bpy.context.scene.collection.objects.link(o) for L in groups.values() for o in L]
    objs = []
    for nd, os_ in groups.items():
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active = os_[0]
        if len(os_) > 1: bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active; o.name = nd; bpy.ops.object.material_slot_remove_unused(); tr = o.modifiers.new('t', 'TRIANGULATE'); tr.keep_custom_normals = True; dg = bpy.context.evaluated_depsgraph_get(); o.data = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); objs.append(o)
    b64ao = ''
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]
    if ao:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=2.2 / ao, area_weight=.3, correct_aspect=False); bpy.ops.object.mode_set(mode='OBJECT')
        img = bpy.data.images.new('ao', ao, ao, float_buffer=False); img.colorspace_settings.name = 'Non-Color'
        for m in bpy.data.materials:
            nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t
        sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.device = 'CPU'; sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = dist; sc.render.bake.margin = 3; sc.render.bake.use_clear = True
        for o in objs:
            if o.name.endswith('|g'): o.hide_render = True; o.select_set(False)
        bpy.context.view_layer.objects.active = [o for o in objs if not o.name.endswith('|g')][0]
        bpy.ops.object.bake(type='AO')
        px = np.empty(ao * ao * 4, np.float32); img.pixels.foreach_get(px); a = ((.16 + .84 * np.clip(px.reshape(ao, ao, 4)[::-1, :, 0], 0, 1) ** .8) * 255).astype(np.uint8)
        import cv2; a = cv2.fastNlMeansDenoising(a, None, 9, 5, 11) if samples < 100 else a; b64ao = base64.b64encode(cv2.imencode('.jpg', a, [cv2.IMWRITE_JPEG_QUALITY, quality])[1].tobytes()).decode()
    prims = []; blob = bytearray(); tris = 0; mats = {}
    for o in objs:
        me = o.data; nd = o.name.split('|')[0]; piv = NODES[nd][0]; n = len(me.loops); vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]
        nr = np.empty(n * 3, np.float32); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3); uv = np.zeros(n * 2, np.float32)
        if me.uv_layers: me.uv_layers.active.data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2); pos = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1) - piv; nn = np.stack([nr[:, 0], nr[:, 2], -nr[:, 1]], 1); mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi)
        lo = pos.min(0); sz = np.maximum(pos.max(0) - lo, 1e-6); qp = np.round((pos - lo) / sz * 65535).astype(np.uint16); qn = np.round(np.clip(nn, -1, 1) * 127).astype(np.int8); qu = np.round(np.clip(np.stack([uv[:, 0], 1 - uv[:, 1]], 1), 0, 1) * 65535).astype(np.uint16)
        for k in np.unique(mi):
            m = me.materials[k].name; L = np.repeat(mi == k, 3); rec = np.zeros(L.sum(), [('p', '<u2', 3), ('n', 'i1', 3), ('_', 'i1'), ('u', '<u2', 2)]); rec['p'] = qp[L]; rec['n'] = qn[L]; rec['u'] = qu[L]
            un, inv = np.unique(rec, return_inverse=True); wide = len(un) > 65535
            prims.append(dict(node=nd, mat=m, nv=len(un), ni=len(inv), at=len(blob), lo=[round(float(v), 6) for v in lo], sz=[round(float(v), 6) for v in sz], w=int(wide)))
            pv = np.zeros((len(un), 4), np.uint16); pv[:, :3] = un['p']; nv = np.zeros((len(un), 4), np.int8); nv[:, :3] = un['n']; blob += pv.tobytes() + nv.tobytes() + un['u'].tobytes() + inv.astype(np.uint32 if wide else np.uint16).tobytes(); blob += b'\0' * (-len(blob) % 4); tris += len(inv) // 3
            c, me_, ro, ex = PAL[m]; mats[m] = dict(c=c, m=me_, r=ro, **ex)
    nodes = {k: dict(p=[round(float(x), 5) for x in v[0]], up=v[1]) for k, v in NODES.items()}
    d = dict(nodes=nodes, mats=mats, prims=prims, bin=base64.b64encode(bytes(blob)).decode(), ao=b64ao, **(extra or {})); open(OUT + name + '.json', 'w').write(json.dumps(d, separators=(',', ':')))
    print(f'{name}: {tris} triangles, {len(prims)} pieces, {len(json.dumps(d)) / 1e6:.2f} MB')
