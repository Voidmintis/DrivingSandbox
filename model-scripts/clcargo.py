# The cargo version of the CL-1201: one hall from the tail ramp to the cockpit wall. Shares its helpers and its cockpit with clin.py
src = open('/home/claude/models/clin.py').read(); cut = lambda a, b: src[src.index(a):src.index(b)]
exec(src[:src.index('# ---------- crew deck')]); exec(cut('# ---------- cockpit', '# ---------- front rooms'))
import numpy as np
H, D2, TOP, B, BK, RZ0, RZ1 = 7.4, 13.0, 22.4, 38.2, -56, 14.0, 38.2       # half width, upper deck, roof, start of the upper deck, back, ramp foot and head
# skin of the hall: wall panels, sloping shoulders, roof
def shell(z0, z1, yb, h=H, sh=20.3, rt=6.0):
    for s in (1, -1):
        bx(s * h, s * (h + .1), yb, sh, z0, z1, 'wallb'); loft([[(s * h, sh, z), (s * rt, TOP, z), (s * (rt + .1), TOP + .1, z), (s * (h + .1), sh + .1, z)] for z in (z0, z1)], 'wallb'); SOL.append(r3(s * (h + .25), (yb + TOP) / 2, (z0 + z1) / 2, .25, (TOP - yb) / 2, (z1 - z0) / 2))
    bx(-rt, rt, TOP, TOP + .1, z0, z1, 'wallp'); SOL.append(r3(0, TOP + .2, (z0 + z1) / 2, h, .2, (z1 - z0) / 2))
shell(BK, B, L); shell(B, 58, D2); shell(58, 66, D2, 7.0, 19.8, 5.2)
for s in (1, -1): bx(s * 7.0, s * 7.5, D2, TOP, 57.95, 58.05, 'wallb')
# back wall with the big opening, front walls
for s in (1, -1): bx(s * 6.45, s * H, L, 15.35, BK, BK + .12, 'wallb', solid=True); [bx(s * 6.4, s * 6.55, L, 15.3, BK - .02, BK + .3, 'yellow')]
bx(-H, H, 15.3, TOP, BK, BK + .12, 'wallb', solid=True); bx(-6.5, 6.5, 15.18, 15.42, BK - .02, BK + .3, 'yellow')
bx(-H, .15, L, D2 - .3, B - .1, B, 'wallb', solid=True); bx(-7.0, 7.0, D2, F, 65.86, 65.98, 'wallb', solid=True); bx(-7.0, 7.0, 19.35, TOP, 65.86, 65.98, 'wallb', solid=True); [bx(s * 6.3, s * 7.0, F, 19.4, 65.86, 65.98, 'wallb', solid=True) for s in (1, -1)]
# floors
slab(-H, H, L, BK, B, 'floorg'); slab(-H, H, D2, B, 66, 'floorg', .3)
sl = (D2 - L) / (RZ1 - RZ0); P = [(RZ0, L), (RZ1, D2), (RZ1, D2 - .4), (RZ0, L - .1)]; prism(P, 'x', .2, 7.2, 'deck'); prism([(RZ0 + .5, L), (RZ1, D2 - .35), (RZ1, L)], 'x', .2, .32, 'wallb')
[prism([(z, L + (z - RZ0) * sl + .001), (z + .22, L + (z + .22 - RZ0) * sl + .001), (z + .22, L + (z + .22 - RZ0) * sl + .04), (z, L + (z - RZ0) * sl + .04)], 'x', .45, 6.95, 'dgrey') for z in np.arange(RZ0 + .5, RZ1 - .4, .9)]
HULL.append([r3(x, y, z) for x in (.2, 7.3) for z, y in P]); HULL.append([r3(x, y, z) for x in (.2, .34) for z, y in ((RZ0, L), (RZ1, D2), (RZ1, L))])
[prism([(RZ0, L), (RZ1, D2), (RZ1, D2 + .5), (RZ0 + .4, L + .5)], 'x', x, x + .16, 'yellow') for x in (.2, 7.08)]; HULL.append([r3(x, y, z) for x in (.2, .36) for z, y in ((RZ0, L), (RZ1, D2), (RZ1, D2 + 1), (RZ0, L + 1))])
bx(-H, .2, D2, D2 + .45, B - .02, B + .22, 'yellow', solid=True); rails([(-H, B + .1), (.2, B + .1)], D2)
# ribs, roof frames, lamps
def ribs(z0, z1, yb, st=6):
    for z in np.arange(z0, z1, st):
        for s in (1, -1): bx(s * (H - .16), s * H, yb, 20.3, z - .2, z + .2, 'greyplastic'); loft([[(s * (H - .16), 20.25, q), (s * 5.95, TOP - .16, q), (s * 6.0, TOP, q), (s * H, 20.3, q)] for q in (z - .2, z + .2)], 'greyplastic')
        bx(-6, 6, TOP - .25, TOP, z - .2, z + .2, 'greyplastic')
ribs(-53, 57, L); [bx(s * 3.2 - .4, s * 3.2 + .4, TOP - .34, TOP - .26, z - 1.6, z + 1.6, 'lampw') for s in (1, -1) for z in range(-50, 64, 6)]; [bx(s * (H - .1), s * (H - .02), 11.6, 11.8, z - 1.4, z + 1.4, 'lampw') for s in (1, -1) for z in range(-50, 12, 6)]
# floor markings, tie-down rings, roller tracks
[bx(x - .07, x + .07, L, L + .012, BK + .4, 13.4, 'yellow') for x in (-6.4, 6.4)]; [bx(x - .05, x + .05, L, L + .012, BK + .4, 13.4, 'white') for x in (0,)]; [cyl((x, L + .01, z), .12, .03, 'steel', seg=10) for x in (-5.2, -1.9, 1.9, 5.2) for z in range(-54, 14, 4)]
for x in (-3.5, 3.5): [bx(x + q - .06, x + q + .06, L, L + .035, BK + 1, 12, 'dgrey') for q in (-.9, .9)]; [cyl((x + q, L + .02, z), .05, .1, 'chrome', 'x', seg=8) for q in (-.9, .9) for z in np.arange(BK + 1.5, 12, 1.0)]
[bx(x - .07, x + .07, D2, D2 + .012, B + .5, 57.5, 'yellow') for x in (-6.4, 6.6)]; [cyl((x, D2 + .01, z), .12, .03, 'steel', seg=10) for x in (-5.2, -1.9, 1.9, 5.2) for z in range(41, 60, 4)]
for i in range(9): [prism([(q, L + .001), (q + .5, L + .001), (q + .5, L + .013), (q, L + .013)], 'x', -6.2 + i * 1.4, -5.5 + i * 1.4, 'yellow') for q in (BK + .5,)]
# strap racks, extinguishers, an overhead crane on rails
[bx(s * (H - .4), s * (H - .04), L + 2.6, L + 3.3, z + 1.0, z + 4.8, 'red' if i % 3 == 0 else 'yellow', r=.04) for s in (1, -1) for i, z in enumerate(range(-53, 6, 6))]; [cyl((s * (H - .22), L + 1.2, z), .11, .6, 'red', seg=12, bevel=.03) for s in (1, -1) for z in (-50, -26, -2)]
[bx(s * 6.1, s * 6.4, 20.4, 20.75, BK + 1, 57, 'steel') for s in (1, -1)]; bx(-6.4, 6.4, 20.75, 21.4, -8.4, -7.8, 'yellow', r=.03); bx(-6.4, 6.4, 20.75, 21.4, -6.2, -5.6, 'yellow', r=.03); bx(1.0, 2.6, 21.0, 21.7, -8.0, -6.0, 'dgrey', r=.05); cyl((1.8, 19.6, -7), .03, 2.6, 'black', seg=6); box((1.8, 18.2, -7), (.5, .6, .4), 'yellow', r=.05); tube([(1.8, 17.9, -7), (1.8, 17.6, -7), (1.95, 17.42, -7), (2.08, 17.55, -7)], .05, 'steel', seg=8)
# two containers parked beside the inner ramp
def cont(x, y, z, m, l=6.06): bx(x - 1.22, x + 1.22, y, y + 2.59, z - l / 2, z + l / 2, m, r=.03, solid=True); [bx(x + s * 1.22, x + s * 1.26, y + .15, y + 2.45, z - l / 2 + .2 + i * .42, z - l / 2 + .42 + i * .42, m) for s in (1, -1) for i in range(int(l / .42))]
cont(-6.0, L, 34.6, 'blue'); cont(-6.0, L + 2.6, 34.6, 'orange'); cont(-3.3, L, 34.6, 'greenp')
# up to the cockpit door
bx(-1.6, 1.6, F - .2, F, 64.2, 65.9, 'deck', solid=True); [bx(s * 1.5, s * 1.6, D2, F - .2, 64.3, 64.4, 'steel') for s in (1, -1)]; flight(-1.1, 1.1, 60.0, D2, 64.2, F); [rails([(s * 1.55, 64.25), (s * 1.55, 65.85)], F) for s in (1, -1)]
desk('x', -6.86, 60.4, 64.6, 1, D2, seed=2); chair(-5.6, 62.5, -90, D2)      # the loadmaster's desk
print(len(OBJ), len(SOL), len(DOORS)); finish('clcargo', 2048, 3.0, samples=20, quality=76, extra=dict(sol=SOL, hull=HULL, doors=DOORS))
