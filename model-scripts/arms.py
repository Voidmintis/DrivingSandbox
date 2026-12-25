# arms.py - the three missiles in the game, drawn from scratch and pointing along +Z, with the middle at zero
from kit import *
reset(mbody=(0xc9ced2, .15, .45, {}), mgrey=(0x8d959c, .15, .5, {}), mnose=(0xe6e2d6, 0, .45, {}), mdark=(0x3a3f45, .3, .5, {}), mol=(0x4c5038, .08, .6, {}), seek=(0x231a34, .7, .06, {}), band=(0xf2b71f, .05, .45, {}), band2=(0x8a5a2c, .05, .5, {}))
def fins(nd, r, pts, t, mat, roll=45, n=4):                 # pts: outline in (z, out from the skin)
    for i in range(n): prism([(z, r + h) for z, h in pts], 'x', -t, t, mat, nd).bevel(t * .8, 1).rot('z', roll + i * 360 / n)
def missile(nd, L, r, mat, nose, bands):
    z = L / 2; node(nd, (0, 0, 0))
    lathe([(r, -z + .02), (r, z - nose), (r * .98, z - nose)], mat, 'z', nd=nd, seg=20); lathe([(0, -z + .06), (r * .55, -z + .06), (r * .72, -z), (r, -z), (r, -z + .02)], 'mdark', 'z', nd=nd, seg=20)
    for a, w, m in bands: lathe([(r * 1.012, z - a), (r * 1.012, z - a - w)], m, 'z', nd=nd, seg=20)
    return z
z = missile('mshort', 2.9, .066, 'mbody', .34, ((.55, .04, 'band2'), (1.05, .04, 'band')))
lathe([(.0648, z - .34), (.060, z - .2), (.050, z - .08), (.046, z - .06)], 'mgrey', 'z', nd='mshort', seg=20).smooth(50); lathe([(.046, z - .06), (.040, z - .025), (.022, z - .004), (0, z)], 'seek', 'z', nd='mshort', seg=18).smooth(60)
fins('mshort', .06, [(z - .30, 0), (z - .50, .13), (z - .56, .13), (z - .52, 0)], .004, 'mgrey'); fins('mshort', .06, [(-z + .62, 0), (-z + .30, .22), (-z + .04, .22), (-z + .04, 0)], .005, 'mgrey')
z = missile('mlong', 3.6, .089, 'mbody', .62, ((.80, .05, 'band'), (1.75, .05, 'band2')))
lathe([(.0875, z - .62), (.082, z - .45), (.066, z - .26), (.040, z - .1), (.012, z - .012), (0, z)], 'mnose', 'z', nd='mlong', seg=20).smooth(60)
fins('mlong', .083, [(.15, 0), (-.22, .18), (-.30, .18), (-.34, 0)], .005, 'mgrey'); fins('mlong', .083, [(-z + .42, 0), (-z + .22, .2), (-z + .06, .2), (-z + .02, 0)], .005, 'mgrey')
z = missile('mfat', 1.63, .089, 'mol', .16, ((.30, .035, 'band'), (.78, .035, 'band2')))
lathe([(.0875, z - .16), (.085, z - .11), (.080, z - .085)], 'mdark', 'z', nd='mfat', seg=20); lathe([(.080, z - .085), (.066, z - .035), (.036, z - .006), (0, z)], 'seek', 'z', nd='mfat', seg=20).smooth(60)
fins('mfat', .083, [(z - .22, 0), (z - .30, .055), (z - .36, .055), (z - .38, 0)], .005, 'mdark'); fins('mfat', .083, [(-z + .46, 0), (-z + .30, .075), (-z + .03, .075), (-z + .02, 0)], .005, 'mdark')
finish('arms', 256, .4, 32)
