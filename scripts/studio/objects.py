"""The site's 3D objects. blender -b --factory-startup -P scripts/studio/objects.py -- <out dir> <frames> <scale> <name>..."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

# ---------------------------------------------------------------- shared stock
steel = lambda: mat("steel", "#c9ced2", 0.26, 1, bump=("brushed", 6, 0.12), wear=0.08)
chrome = lambda: mat("chrome", "#e6e9ec", 0.07, 1, wear=0.04)
dark = lambda: mat("dark", "#0b0c0e", 0.42, wear=0.1)
rubber = lambda: mat("rubber", "#0c0c0d", 0.78, bump=("noise", 60, 0.2))
glass = lambda: mat("glass", "#e8fbff", 0.02, trans=1, ior=1.45)
alu = lambda: mat("alu", "#8d9197", 0.34, 1, bump=("noise", 240, 0.05), wear=0.05)
walnut = lambda: mat("walnut", "#8a5330", 0.42, coat=0.25, wood=True, col2="#4a2614", vscale=2.2, bump=("brushed", 5, 0.12))
oak = lambda: mat("oak", "#c89a63", 0.5, coat=0.12, wood=True, col2="#95683a", vscale=2.4, bump=("brushed", 5, 0.15))
pine = lambda: mat("pine", "#d9ab6c", 0.62, wood=True, col2="#a87843", vscale=2.6, bump=("brushed", 5, 0.35))
leaf = lambda: mat("leaf", "#3f7d33", 0.42, sss=0.12, col2="#1f4f22", vscale=6, bump=("noise", 12, 0.3))
clay = lambda: mat("clay", "#efe9df", 0.35, coat=0.4, wear=0.1)


def keyboard(x, y, z, cols, rows, pitch, m, tilt=0):
    k = None
    for r in range(rows):
        c = 0
        while c < cols:
            w = 1
            if r == 0 and 3 <= c < cols - 4: w = cols - 7
            px = x + (c + w / 2 - cols / 2) * pitch; py = y + (r + 0.5 - rows / 2) * pitch
            if w == 1 and k: copy(k, (px, py, z))
            else:
                o = box((pitch * w * 0.86 if w == 1 else pitch * (w - 0.14), pitch * 0.86, pitch * 0.32), (px, py, z), m, pitch * 0.1, seg=2)
                if w == 1: k = o
            c += w


def laptop(img, body, lid=104, glow=1.15, logo=""):
    keys = mat("keys", "#101114", 0.5, wear=0.08)
    slab(3.3, 2.25, 0.16, 0.11, (0, 0, 0.055), body, 0.025)
    box((2.86, 1.06, 0.02), (0, 0.38, 0.108), mat("well", "#0a0b0d", 0.6), 0.01)
    keyboard(0, 0.38, 0.122, 14, 5, 0.2, keys)
    slab(1.14, 0.68, 0.06, 0.012, (0, -0.68, 0.112), body, 0.004)
    with made() as g:
        slab(3.3, 2.16, 0.16, 0.065, (0, 1.08, 0), body, 0.02)
        slab(3.22, 2.08, 0.13, 0.012, (0, 1.08, 0.033), dark(), 0.004)
        pic(3.06, 1.9125, (0, 1.1, 0.0402), mat("scr" + img, img=img, emit=glow, rough=0.5), (0, 0, 0))
        cyl(0.018, 0.004, (0, 2.09, 0.041), glass(), 0)
        text(logo, 0.42, (0, 1.08, -0.034), mat("lidlogo", "#f4f1ea", 0.35, emit=0.35), (180, 0, 180), 0.004)
    group(g.objs, (0, 1.09, 0.12), (180 - lid, 0, 0))
    cyl(0.045, 2.7, (0, 1.1, 0.1), dark(), 0.01, (0, 90, 0))


def plant(x, y, z, s=1, n=16):
    lathe([(0.0, 0), (0.24 * s, 0), (0.31 * s, 0.42 * s), (0.33 * s, 0.44 * s), (0.29 * s, 0.44 * s), (0.27 * s, 0.36 * s), (0, 0.36 * s)], (x, y, z), clay())
    for i in range(n):
        a, t = i * 2.4, i / n
        L, lean = (0.95 - 0.35 * t) * s, 0.25 + 0.75 * t
        v, f = [], []
        for j in range(9):
            u = j / 8; w = 0.1 * s * math.sin(math.pi * min(1, u * 0.93 + 0.07)) ** 0.8
            out = lean * L * u ** 1.6; up = L * (u - 0.32 * lean * u * u)
            v += [(out, -w, up + w * 0.3), (out, 0, up), (out, w, up + w * 0.3)]
            if j: k = j * 3; f += [(k - 3, k - 2, k + 1, k), (k - 2, k - 1, k + 2, k + 1)]
        o = ob("leaf", v, f, leaf(), 0, (x, y, z + 0.36 * s), (0, 0, math.degrees(a)), smooth=180)
        o.modifiers.new("s", "SOLIDIFY").thickness = 0.012 * s


def mug(x, y, z, m, s=1):
    lathe([(0, 0), (0.2 * s, 0), (0.22 * s, 0.03 * s), (0.22 * s, 0.46 * s), (0.2 * s, 0.47 * s), (0.185 * s, 0.45 * s), (0.185 * s, 0.38 * s), (0, 0.38 * s)], (x, y, z), m)
    cyl(0.184 * s, 0.01, (x, y, z + 0.4 * s), mat("coffee", "#2a1208", 0.08, coat=1), 0)
    tube([(0.2, 0, 0.38), (0.34, 0, 0.4), (0.4, 0, 0.25), (0.32, 0, 0.1), (0.2, 0, 0.12)], 0.034 * s, m, loc=(x, y, z), rot=(0, 0, -35)).scale = (s, s, s)


def mango(r, loc, rot, i=0):
    c = [("#ebbd00", "#dc9a00"), ("#f0c800", "#e0a400"), ("#dcbc00", "#7f8c0c"), ("#eab800", "#d47a00")][i % 4]
    m = mat("mango%d" % (i % 4), c[0], 0.4, coat=0.16, sss=0.05, col2=c[1], vscale=1.5 / r * 0.5, bump=("noise", 90, 0.06), wear=0.08)
    def warp(p):
        x = p.x / r
        return Vector((p.x * 1.42, p.y * (0.9 - 0.1 * x), p.z * (0.98 - 0.13 * x) + 0.13 * r * (x * x) * (1 if x > 0 else -0.6)))
    ball(r, loc, m, rot=rot, warp=warp, sub=4)


def leaflet(loc, rot, s=0.4):
    v, f = [], []
    for j in range(9):
        u = j / 8; w = 0.17 * s * math.sin(math.pi * min(1, u * 0.94 + 0.06))
        z = 0.25 * s * math.sin(u * 2.4)
        v += [(u * s, -w, z + w * 0.35), (u * s, 0, z), (u * s, w, z + w * 0.35)]
        if j: k = j * 3; f += [(k - 3, k - 2, k + 1, k), (k - 2, k - 1, k + 2, k + 1)]
    ob("leaf", v, f, leaf(), 0, loc, rot, smooth=180).modifiers.new("s", "SOLIDIFY").thickness = 0.006


def crate(w, d, h, rows=3, m=None):
    m = m or pine(); t = 0.07
    for r in range(rows):
        z = (r + 0.5) * h / rows; hh = h / rows * 0.86
        for y in (-d / 2, d / 2): box((w, t, hh), (0, y, z), m, 0.012, (0, 0, random.uniform(-0.4, 0.4)))
        for x in (-w / 2, w / 2): box((d - t, t, hh), (x, 0, z), m, 0.012, (0, 0, 90))
    for x in (-w / 2 + 0.09, w / 2 - 0.09):
        for y in (-d / 2 + 0.09, d / 2 - 0.09): box((h * 1.02, 0.1, 0.1), (x, y, h * 0.51), m, 0.012, (0, 90, 0))
        for r in range(rows): cyl(0.02, 0.02, (x, -d / 2 - 0.04, (r + 0.5) * h / rows), steel(), 0.004, (90, 0, 0), 16)
    box((w, d, 0.05), (0, 0, 0.03), m, 0.01)


def pile(w, d, z, r, n, layers=2):
    i = 0
    for l in range(layers):
        nx, ny = int(w / (r * 2.05)) - l, int(d / (r * 1.75)) - l
        for a in range(max(nx, 1)):
            for b in range(max(ny, 1)):
                mango(r * random.uniform(0.93, 1.04), ((a - (nx - 1) / 2) * r * 2.1 + random.uniform(-.03, .03), (b - (ny - 1) / 2) * r * 1.8, z + l * r * 1.15), (random.uniform(-25, 25), random.uniform(-18, 18), random.uniform(0, 360)), i); i += 1


def desk(w, d, m=None):
    slab(w, d, 0.1, 0.16, (0, 0, -0.08), m or walnut(), 0.03)


# -------------------------------------------------------------------- chapters
def camera():
    skin = mat("skin", "#16181b", 0.6, bump=("voronoi", 17, 0.75), wear=0.1)
    top = mat("top", "#cdd0d2", 0.24, 1, bump=("noise", 200, 0.05), wear=0.07); blk = mat("blk", "#0d0e10", 0.3, 0.6, coat=0.4, wear=0.08)
    slab(3.1, 0.95, 0.44, 1.3, (0, 0, 0), skin, 0.02)
    slab(3.14, 0.99, 0.46, 0.2, (0, 0, -0.72), top, 0.04); slab(3.14, 0.99, 0.46, 0.44, (0, 0, 0.82), top, 0.05)
    box((1.15, 0.8, 0.26), (0.05, 0.02, 1.14), top, 0.07)
    for x, w in ((0.98, 0.42), (0.05, 0.36), (-0.62, 0.2)): box((w, 0.05, 0.25), (x, -0.5, 0.86), blk, 0.02); box((w - 0.09, 0.05, 0.17), (x, -0.515, 0.86), mat("vf", "#23445c", 0.03, coat=1, emit=0.05), 0.02)
    knurl(0.24, 0.17, (1.12, 0, 1.12), top, depth=0.015); knurl(0.2, 0.12, (-1.12, 0, 1.09), top, depth=0.015); knurl(0.12, 0.1, (0.76, 0, 1.08), chrome(), depth=0.01)
    cyl(0.07, 0.1, (0.76, 0, 1.16), mat("rel", "#c4342b", 0.25, 0.3, coat=1), 0.02)
    box((0.5, 0.3, 0.06), (0.05, 0.1, 1.3), blk, 0.015)
    X, Z = 0.05, -0.02; R = (90, 0, 0); Y = lambda d: (X, -0.47 - d, Z)
    cyl(0.79, 0.12, Y(0.04), chrome(), 0.03, R); cyl(0.7, 0.24, Y(0.2), blk, 0.02, R); knurl(0.74, 0.16, Y(0.36), blk, R, 54, 0.035)
    cyl(0.71, 0.12, Y(0.5), top, 0.02, R); knurl(0.69, 0.13, Y(0.62), blk, R, 60, 0.025); lathe([(0.64, -0.07), (0.64, 0.07)], Y(0.74), blk, R, cap=False)
    lathe([(0.64, 0), (0.64, 0.09), (0.6, 0.1), (0.56, 0.08), (0.44, -0.08), (0.42, -0.14)], Y(0.8), blk, R, cap=False)
    # coated front element: dark glass that picks up violet and amber from the softboxes
    ball(0.45, (X, Y(0.68)[1], Z), mat("lens", "#1a1450", 0.02, 0.55, coat=1, ior=1.8, col2="#0a4a5c", vscale=1.4), (1, 0.36, 1))
    for r, c in ((0.3, "#07080c"), (0.17, "#3a1c6e")): bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.012, location=(X, Y(0.68)[1] - 0.45 * 0.36 * math.sqrt(1 - (r / 0.45) ** 2), Z), rotation=(rad(90), 0, 0)); fin(bpy.context.object, mat("ring" + c, c, 0.1, 0.5, coat=1), smooth=180)
    for i in range(14):
        a = rad(i * 360 / 14); text(["2.8", "4", "5.6", "8", "11", "16", "∞"][i % 7], 0.075, (X + 0.713 * math.sin(a), Y(0.5)[1], Z + 0.713 * math.cos(a)), mat("ink", "#141414", 0.6), (0, math.degrees(a), 0), 0.002)
    text("5cm  1:2", 0.075, (X, -0.47 - 0.885, Z + 0.6), mat("wht", "#f1f1ee", 0.5), depth=0.001)
    # the back: screen, eyepiece, dial and buttons
    slab(1.5, .98, .06, .05, (-.3, .49, -.1), blk, .012, (90, 0, 0)); pic(1.36, .84, (-.3, .521, -.1), mat("lcd", "#0a1720", .04, coat=1, col2="#12384a", vscale=.8, emit=0), (90, 0, 180)); slab(.4, .26, .08, .08, (.05, .5, .88), blk, .02, (90, 0, 0)); slab(.28, .15, .04, .02, (.05, .55, .88), mat("vf"), .004, (90, 0, 0))
    cyl(.19, .05, (.92, .49, -.12), blk, .012, (90, 0, 0)); cyl(.08, .07, (.92, .5, -.12), top, .012, (90, 0, 0)); [cyl(.055, .04, (x, .49, z), blk, .01, (90, 0, 0)) for x, z in ((.72, .3), (1.12, .3), (.72, -.5), (1.12, -.5))]
    for s in (-1, 1): bpy.ops.mesh.primitive_torus_add(major_radius=0.09, minor_radius=0.018, location=(s * 1.62, 0, 0.72), rotation=(rad(90), 0, 0)); fin(bpy.context.object, chrome(), smooth=180)
    return dict(view=(0.5, -1, 0.42), aspect=320 / 300)


def disks():
    for i, (c, x, a, z) in enumerate((("#2b2f7a", -0.16, 7, 0.52), ("#d8542f", 0.12, -5, 0.26), ("#141619", 0, 0, 0))):
        m = mat("abs%d" % i, c, 0.42, bump=("noise", 160, 0.1), wear=0.1)
        with made() as g:
            w, h, t = 1.8, 1.88, 0.16
            prism([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2 - 0.16), (w / 2 - 0.16, h / 2), (-w / 2, h / 2)], t, (0, 0, 0), m, 0.022)
            box((1.06, 0.62, t + 0.025), (0.06, h / 2 - 0.3, 0), steel(), 0.012); box((0.24, 0.42, t + 0.032), (0.32, h / 2 - 0.31, 0), dark(), 0.01)
            slab(1.44, 0.98, 0.05, 0.012, (0, -0.42, t / 2 + 0.002), mat("lab", "#f6efe0", 0.7), 0.003)
            pic(1.4, 0.94, (0, -0.42, t / 2 + 0.0095), mat("flop", img="floppy.png", rough=0.75), (0, 0, 0))
            cyl(.27, .02, (0, -.12, -t / 2), steel(), .005); box((.09, .09, .024), (0, -.12, -t / 2), dark(), .004); box((.12, .05, .024), (.13, -.2, -t / 2), dark(), .004)
            for s in (-1, 1): box((0.11, 0.11, t + 0.004), (s * 0.79, -h / 2 + 0.13, 0), dark(), 0.008)
            box((0.05, 0.62, 0.008), (-0.8, 0.3, t / 2), m, 0.003)
        group(g.objs, (x, z, 0.02 * i), (90, a, 0))
    return dict(view=(0.62, -1, 0.3), aspect=320 / 300)


def mail():
    pap = mat("pap", "#dcb27c", 0.82, col2="#cb9d66", vscale=14, bump=("noise", 45, 0.35)); inn = mat("inn", "#c79a64", 0.85, bump=("noise", 45, 0.35))
    W, H = 2.7, 1.8
    slab(W, H, 0.06, 0.09, (0, 0, 0), pap, 0.03, (90, 0, 0))
    def flap(p, y, m, sag=0.03):
        o = ob("flap", [(a, 0, b) for a, b in p], [tuple(range(len(p)))], m, 0, (0, y, 0)); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.022; b = o.modifiers.new("b", "BEVEL"); b.width = 0.008; b.segments = 2; return o
    flap([(-W / 2 + .02, -H / 2 + .03), (-W / 2 + .02, H / 2 - .03), (-0.1, 0.02), (-0.1, -0.1)], -0.05, inn); flap([(W / 2 - .02, -H / 2 + .03), (0.1, -0.1), (0.1, 0.02), (W / 2 - .02, H / 2 - .03)], -0.05, inn)
    flap([(-W / 2 + .03, -H / 2 + .02), (W / 2 - .03, -H / 2 + .02), (0.12, 0.06), (0, 0.1), (-0.12, 0.06)], -0.078, pap)
    f = flap([(-W / 2 + .02, H / 2 - .02), (-0.14, -0.16), (0, -0.21), (0.14, -0.16), (W / 2 - .02, H / 2 - .02)], -0.105, pap)
    wax = mat("wax", "#a3141c", 0.24, coat=0.6, sss=0.12, bump=("noise", 14, 0.12), wear=0.08)
    pts = [((0.33 + 0.035 * math.sin(i * .9) + .02 * math.sin(i * 2.3)) * math.cos(i * math.pi / 24), (0.33 + 0.035 * math.sin(i * .9) + .02 * math.sin(i * 2.3)) * math.sin(i * math.pi / 24)) for i in range(48)]
    prism(pts, 0.09, (0, -0.17, -0.16), wax, 0.035, (90, 0, 0)); bpy.ops.mesh.primitive_torus_add(major_radius=0.235, minor_radius=0.022, location=(0, -0.215, -0.16), rotation=(rad(90), 0, 0)); fin(bpy.context.object, wax, smooth=180)
    text("C", 0.3, (0, -0.215, -0.165), wax, depth=0.03, font="/System/Library/Fonts/Supplemental/Georgia Bold.ttf")
    # the addressed side
    ink = mat("pen", "#2b2016", .7); s = text("Chaitanya", .24, (.1, .05, -.08), ink, (90, 0, 180), .002, "/System/Library/Fonts/Supplemental/Bradley Hand Bold.ttf")
    for i, w in enumerate((1.1, .8)): box((w, .006, .018), (.1, .05, -.36 - i * .2), ink, 0)
    box((.42, .012, .5), (-1.02, .05, .53), mat("stampw", "#f4ecd9", .8), .004); box((.34, .016, .42), (-1.02, .05, .53), mat("stamp", "#0f7d78", .7, col2="#e08a2b", vscale=2.5), .002)
    for i in range(4): tube([(-.7 + j * .05, .052, .42 + i * .08 + .02 * math.sin(j * .9)) for j in range(14)], .006, ink)
    return dict(view=(0.42, -1, 0.3), aspect=320 / 300, key=0.85)


def toolbox():
    red = mat("red", "#b3161b", 0.3, 0.25, coat=0.9, bump=("noise", 110, 0.05), wear=0.1); W, D = 2.9, 1.3
    box((W, D, 0.92), (0, 0, 0.46), red, 0.05); box((W - .12, D - .12, 0.05), (0, 0, 0.93), dark(), 0.01)
    for y in (-D / 2, D / 2): box((W + .04, 0.07, 0.09), (0, y, 0.93), red, 0.025)
    for x in (-W / 2, W / 2): box((0.07, D + .04, 0.09), (x, 0, 0.93), red, 0.025)
    for z in (0.3, 0.62): box((W * .96, 0.02, 0.025), (0, -D / 2 - .005, z), dark(), 0.006)
    with made() as g: box((W, D, 0.4), (0, D / 2, 0.2), red, 0.05); box((W - .14, D - .14, 0.32), (0, D / 2, 0.26), mat("inside", "#5c0c10", 0.5), 0.02)
    group(g.objs, (0, D / 2, 0.97), (78, 0, 0))
    for x in (-0.85, 0.85): box((0.26, 0.05, 0.4), (x, -D / 2 - .03, 0.86), chrome(), 0.02); box((0.16, 0.05, 0.14), (x, -D / 2 - .06, 0.76), steel(), 0.015)
    tube([(-0.42, -D / 2 - .02, .5), (-0.42, -D / 2 - .16, .5), (-.3, -D / 2 - .2, .5), (.3, -D / 2 - .2, .5), (.42, -D / 2 - .16, .5), (.42, -D / 2 - .02, .5)], 0.04, chrome())
    with made() as g:  # spanner
        pts = [(-.1, -.8), (.1, -.8), (.08, .42), (.24, .56), (.25, .86), (.13, .96), (.11, .72), (-.03, .66), (-.1, .8), (-.02, 1.0), (-.18, .94), (-.26, .72), (-.2, .52), (-.09, .42)]
        prism(pts, 0.085, (0, 0, 0), chrome(), 0.02, (90, 0, 0))
    group(g.objs, (-0.86, -.12, 1.32), (6, -16, 14))
    amber = mat("amber", "#f08a1d", 0.18, trans=0.55, coat=0.6)
    for x, m, a, z in ((-.2, amber, 5, 1.62), (.2, mat("tealg", "#148f86", 0.18, trans=.4, coat=.6), -8, 1.5)):
        with made() as g: knurl(.13, .62, (0, 0, .28), m, teeth=8, depth=.018); lathe([(.13, .59), (.1, .66), (0, .68)], (0, 0, 0), m); cyl(.09, .06, (0, 0, -.05), steel(), .01); cyl(.036, 1.1, (0, 0, -.55), chrome(), 0)
        group(g.objs, (x, .1, z), (4, a, 0))
    with made() as g:  # hammer
        cyl(.075, 1.5, (0, 0, 0), oak(), .02); cyl(.15, .3, (-.26, 0, .82), steel(), .03, (0, 90, 0)); box((.26, .2, .22), (0, 0, .82), steel(), .03); prism([(.1, .8), (.1, 1.0), (.5, .74), (.52, .7)], .16, (0, 0, -.08), steel(), .02, (90, 0, 0))
    group(g.objs, (.82, .12, 1.28), (-4, 10, -18))
    return dict(view=(0.6, -1, 0.5), aspect=1.16)


# ----------------------------------------------------------------- work scenes
def ovi():
    desk(4.4, 2.6)
    slab(1.1, .8, .08, .05, (0, .55, .03), alu(), .012); box((.62, .07, 1.0), (0, .75, .5), alu(), .02, (-6, 0, 0))
    with made() as g: slab(3.1, 1.95, .1, .09, (0, 0, 0), alu(), .02, (90, 0, 0)); slab(3.04, 1.89, .08, .012, (0, -.045, 0), dark(), .003, (90, 0, 0)); pic(2.92, 1.8, (0, -.0525, 0), mat("ovis", img="ovi.png", emit=.95, rough=.5))
    group(g.objs, (0, .6, 1.5), (-4, 0, 0))
    slab(1.9, .62, .06, .05, (-.1, -.72, .04), alu(), .015); keyboard(-.1, -.72, .075, 15, 5, .118, mat("wkey", "#eceeef", .4))
    ball(.2, (1.2, -.72, .05), mat("mouse", "#f2f3f4", .16, coat=1), (.72, 1.12, .42)); plant(-1.8, .55, 0, .9); mug(1.75, .3, 0, mat("tmug", "#0e6f5c", .25, coat=.7))
    for i, c in enumerate(("#d9a441", "#22594c")): box((.62, .85, .09), (1.72, -.55 + .02 * i, .05 + .095 * i), mat("bk" + c, c, .6, bump=("noise", 60, .2)), .012, (0, 0, 8 - 14 * i))
    return dict(view=(0.55, -1, 0.42))


def hirex():
    desk(4.4, 2.8, oak()); laptop("hirex.png", mat("sg", "#4b4e54", .36, 1, bump=("noise", 240, .05), wear=.05), logo="HireX")
    lea = mat("bag", "#6b3417", .48, col2="#4a210d", bump=("voronoi", 24, .25), wear=.1)
    with made() as g: headset()
    group(g.objs, (1.75, -.75, .28), (0, 0, 24), .3)
    box((.62, .9, .1), (-1.8, -.65, .05), lea, .03, (0, 0, 12)); tube([(-1.62, -1.08, .13), (-1.98, -.24, .13)], .03, chrome()); mug(-1.85, .55, 0, clay())
    return dict(view=(0.5, -1, 0.5))


def tree(x, y, z, s):
    cyl(.035 * s, .3 * s, (x, y, z + .15 * s), mat("bark", "#4c3523", .9, bump=("noise", 40, .6)), 0, n=12)
    fol = mat("fol", "#4a7a35", .7, sss=.08, col2="#254c1e", vscale=9, bump=("noise", 26, 1))
    o = Vector((x * 7, y * 5, s))
    ball(.23 * s, (x, y, z + .45 * s), fol, warp=lambda p: p * (1 + .34 * noise.noise(p * 14 + o) + .2 * noise.noise(p * 34 + o)), sub=4)


def seat(m):
    with made() as g: box((.3, .3, .09), (0, 0, .24), m, .035); box((.3, .08, .4), (0, .17, .46), m, .035, (-9, 0, 0)); box((.04, .28, .22), (-.18, .02, .28), dark(), .015); box((.04, .28, .22), (.18, .02, .28), dark(), .015); box((.2, .1, .22), (0, .05, .1), dark(), .01)
    return g.objs


def hall(img, rows=4, cols=9):
    """A lecture hall seen from the back corner, with the stage facing you."""
    plaster = mat("wall", "#2a2522", .8, vary=.2, bump=("noise", 30, .2)); fl = mat("carpet", "#241c22", .95, bump=("noise", 150, .6)); W, D = 5, 4.6
    box((W, D, .12), (0, 0, -.06), fl, .02); 
    with wall((-1, 0), W / 2 - .1):
        box((.12, D, 2.7), (-W / 2, 0, 1.35), plaster, .02)
        for i in range(15): box((.05, .1, 2.5), (-W / 2 + .1, -D / 2 + .3 + i * .3, 1.35), walnut(), .012, (0, 0, 90))
    box((W - .2, 1.35, .26), (0, D / 2 - .75, .13), oak(), .02)
    cur = mat("cur", "#6d1019", .85, sheen=.8, bump=("noise", 60, .2))
    with wall((0, 1), D / 2 - .1):
        box((W, .12, 2.7), (0, D / 2, 1.35), plaster, .02)
        for s in (-1, 1): grid(90, 1, 1.0, 2.3, lambda x, y: .06 * math.sin(x * 46), cur).matrix_world = Matrix.Translation((s * 1.95, D / 2 - .16, 1.42)) @ Matrix.Rotation(rad(90), 4, "X")
        box((2.86, .05, 1.66), (0, D / 2 - .1, 1.45), dark(), .02); pic(2.74, 1.54, (0, D / 2 - .13, 1.45), mat("hs", img=img, emit=1.1, rough=.6))
    box((.42, .34, .72), (1.5, D / 2 - .95, .62), walnut(), .03, (0, 0, -14)); tube([(1.5, D / 2 - 1.0, .98), (1.5, D / 2 - 1.05, 1.15), (1.47, D / 2 - 1.14, 1.2)], .012, dark())
    for r in range(rows):
        y = .55 - r * .72; z = .1 * r
        if r: box((W - .1, .72, .1 * r), (.03, y, .05 * r), fl, .01)
        for c in range(cols):
            if c == cols // 2: continue
            x = (c - (cols - 1) / 2) * .47
            for o in seats: copy(o, (o.location.x + x, -o.location.y + y, o.location.z + z), (-math.degrees(o.rotation_euler.x), 0, 0))
    tube([(-2.2, 1.0, 2.55), (2.3, 1.0, 2.55)], .03, steel(), smooth=False)
    for i in range(5):
        x = -1.6 + i * .8; cyl(.09, .22, (x, 1.03, 2.42), dark(), .02, (32, 0, 0)); cyl(.07, .01, (x, 1.09, 2.32), mat("lamp", "#ffe2b0", .3, emit=9), 0, (32, 0, 0))
        l = bpy.data.lights.new("s", "SPOT"); l.energy = 55; l.spot_size = rad(48); l.color = rgb("#ffdba8")[:3]; o = bpy.data.objects.new("s", l); bpy.context.collection.objects.link(o); o.location = (x, 1.1, 2.3); o.rotation_euler = (rad(34), 0, 0)


def codecell():
    global seats
    seats = seat(mat("velvet", "#2c5a55", .8, sheen=1, bump=("noise", 80, .3))); hall(os.path.join(PUB, "journal/codecell.jpg"))
    for o in seats: o.hide_render = True
    return dict(view=(0.62, -1, 0.62), aspect=960 / 730, key=.55, world=.45)


def crate_scene():
    crate(3.0, 2.0, 1.05); pic(1.7, .345, (0, -1.042, .54), mat("fah", img="crate.png", alpha=True, rough=.8)); pic(1.7, .345, (0, 1.042, .54), mat("fah"), (90, 0, 180)); pile(2.7, 1.8, .74, .335, 0, 2)
    for i in range(7): leaflet((random.uniform(-1.1, 1), random.uniform(-.7, .6), 1.36), (random.uniform(-25, 25), random.uniform(-40, 0), random.uniform(0, 360)), .55)
    mango(.36, (1.95, -.95, .33), (10, 5, 40), 0); mango(.34, (1.6, -1.45, .31), (0, 12, 150), 3); leaflet((1.75, -1.2, .6), (10, -20, 200), .5)
    return dict(view=(0.55, -1, 0.52))


def limb(pts, m, loc=(0, 0, 0)):
    """A tapered, rounded limb through (x, y, z, radius) points."""
    o = tube([p[:3] for p in pts], 1, m, loc=loc); o.data.bevel_resolution = 5
    for q, p in zip(o.data.splines[0].points, pts): q.radius = p[3]
    ball(pts[0][3], [a + b for a, b in zip(loc, pts[0])], m, sub=3); ball(pts[-1][3], [a + b for a, b in zip(loc, pts[-1])], m, sub=3)
    return o


skin = lambda: mat("skin", "#c08a63", .5, sss=.15)
hair = lambda: mat("hair", "#0d0b0b", .55, bump=("noise", 60, .8))


def person(x, y, z, shirt, legs, turn=0, sit=False, walk=False, bag=None, s=.3):
    """Somebody about s tall."""
    with made() as g:
        sh, tr, bk = mat("p" + shirt, shirt, .8), mat("p" + legs, legs, .85), mat("shoe", "#1a1715", .6)
        h = .28 if sit else .5
        for i in (-1, 1):
            f = i * .1 if walk else 0
            if sit: limb([(i * .07, 0, .28, .06), (i * .08, -.24, .29, .052), (i * .08, -.27, .03, .038)], tr)
            else: limb([(i * .06, 0, .5, .062), (i * .065, f * -.6, .27, .05), (i * .065, f, .04, .036)], tr)
            ball(.045, (i * .07, (-.31 if sit else f - .03), .025), bk, (.8, 1.7, .6), sub=2)
            limb([(i * .125, 0, h + .3, .042), (i * .17, -.02, h + .12, .034), (i * .13, -.12 if sit else -f * .8, h + (.02 if sit else -.02), .028)], sh); ball(.03, (i * .13, -.14 if sit else -f * .8, h + (.0 if sit else -.05)), skin(), sub=2)
        limb([(0, 0, h, .088), (0, 0, h + .17, .098), (0, 0, h + .31, .078)], sh); limb([(0, 0, h + .34, .036), (0, -.005, h + .4, .036)], skin())
        ball(.074, (0, -.005, h + .47), skin(), (.9, 1, 1.12), sub=3); ball(.08, (0, .014, h + .495), hair(), (.95, 1, .95), sub=3)
        if bag: box((.17, .1, .24), (0, .12, h + .2), mat("bag" + bag, bag, .7), .035)
    return group(g.objs, (x, y, z), (0, 0, turn), s)


def campus():
    """The K. J. Somaiya College of Engineering entrance: a canted porch over a stair that fans out."""
    white = mat("wh", "#eeebe3", .82, vary=.07, vscale=1.4, bump=("noise", 45, .12)); terra = mat("terra", "#a8694c", .8, vary=.18, bump=("noise", 40, .2))
    stone = mat("stone", "#b7aa94", .85, col2="#968b78", vscale=34, bump=("noise", 40, .35)); basalt = mat("basalt", "#3a3532", .75, col2="#241f1e", vscale=6, bump=("noise", 34, .5))
    void = mat("void", "#15161a", .4); grille = mat("gr", "#3c3f43", .4, .8); roof = mat("rf", "#cfcac0", .9, bump=("noise", 40, .2)); ink = mat("ink", "#16181b", .5)
    slab(5.0, 4.5, .08, .16, (0, -.1, -.08), basalt, .02)
    def up(pts, z0, z1, m, b=.012): return prism(pts, z1 - z0, (0, 0, (z0 + z1) / 2), m, b)
    def rect(x0, x1, y0, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    # basalt terraces, then the landing
    for i, (y0, h) in enumerate(((-2.25, .06), (-2.1, .12), (-1.95, .18), (-1.8, .24))):
        up(rect(-1.45, 1.45, y0, 1.9), 0, h, basalt)
        for s in (-1, 1): up(rect(*sorted((s * 1.45, s * 2.4)), y0 + .02, -.2), 0, h + .1 if i else .1, basalt)
    up(rect(-1.44, 1.44, -1.74, 0), .2, .25, mat("land", "#b98d80", .8, vary=.15, bump=("noise", 40, .3)))
    # the stair fans out from the porch
    for k in range(11):
        t = .8 - k * .05
        up([(-1.02 - .058 * k, .3), (-.56 - .04 * k, -.42 - .098 * k), (.56 + .04 * k, -.42 - .098 * k), (1.02 + .058 * k, .3)], .24, t, stone, .006)
    # sloping terracotta rails and their capped piers
    for s in (-1, 1):
        a, b = Vector((s * 1.1, .12, 0)), Vector((s * 1.78, -1.0, 0)); d = (b - a).normalized(); n = Vector((-d.y, d.x, 0)) * .045
        for m, z0, z1, w in ((white, None, 0, 1), (terra, -.12, .02, 1.25)):
            v = []
            for p, z in ((a, 1.02), (b, .44)):
                for q in (-1, 1): v += [tuple(p + n * q * w + Vector((0, 0, .1 if z0 is None else z + z0))), tuple(p + n * q * w + Vector((0, 0, z + z1)))]
            ob("rail", v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (1, 5, 7, 3), (0, 2, 6, 4)], m, .008)
        x, y = s * 1.2, -.98; box((.34, .34, .36), (x, y, .43), white, .012)
        ob("cap", [(x - .22, y - .22, .61), (x + .22, y - .22, .61), (x + .22, y + .22, .61), (x - .22, y + .22, .61), (x, y, .75)], [(3, 2, 1, 0), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], terra, .008)
    # the porch: canted fascia on square columns, a dark hall behind collapsible grilles
    front = [(-2.35, .18), (-1.02, .18), (-.5, -.36), (.5, -.36), (1.02, .18), (2.35, .18)]
    up(front + [(2.35, 1.8), (-2.35, 1.8)], 1.5, 2.02, white, .015); up([(x * .985, y + .04) for x, y in front] + [(2.3, 1.76), (-2.3, 1.76)], 2.0, 2.04, roof, .004)
    for x0, x1 in ((-2.35, -1.02), (1.02, 2.35)): up(rect(x0, x1, .2, 1.8), 0, 1.52, white)
    box((2.1, .05, .72), (0, .62, 1.14), void, .004); box((2.04, 1.4, .02), (0, .3, 1.497), mat("ceil", "#8f8a80", .9), 0)
    for x in (-.3, .3): l = bpy.data.lights.new("p", "POINT"); l.energy = 5; l.color = rgb("#ffd9a0")[:3]; l.shadow_soft_size = .08; o = bpy.data.objects.new("p", l); bpy.context.collection.objects.link(o); o.location = (x, .25, 1.38)
    for x, y, r in ((-.5, -.29, 0), (.5, -.29, 0), (-.97, .2, 0), (.97, .2, 0)):
        box((.13, .13, .76), (x, y, 1.13), white, .008); box((.16, .16, .16), (x, y, .87), terra, .008)
    for s in (-1, 1):
        for i in range(13): box((.012, .012, .62), (s * (.56 + i * .03), -.22 + i * .031, 1.12), grille, 0)
        for r in (-38, 38):
            for i in range(6): box((.62, .008, .008), (s * .74, -.035, .92 + i * .085), grille, 0, (0, r, s * 46))
        box((.52, .06, .1), (s * .74, -.035, 1.45), grille, .02, (0, 0, s * 46))
    # upstairs: the open gallery on the left, the blank hall behind, the tall wing of windows
    up(rect(-1.75, -.1, .42, 1.8), 2.0, 2.16, white); up(rect(-1.7, -.15, .62, 1.75), 2.1, 2.62, void, .004); up(rect(-1.75, -.1, .42, 1.8), 2.56, 2.8, white)
    for i in range(6): box((.075, .1, .44), (-1.68 + i * .3, .48, 2.36), terra, .006)
    for z in (2.22, 2.28): box((1.6, .012, .012), (-.93, .46, z), grille, 0)
    up(rect(-2.35, -1.75, .7, 1.8), 2.0, 2.45, white); up(rect(-.1, 1.12, .6, 1.8), 2.0, 3.75, white, .015); up(rect(-.06, 1.08, .64, 1.76), 3.73, 3.77, roof, 0)
    box((.2, .02, .16), (.18, .595, 2.36), void, .004); box((.2, .02, .16), (.55, .595, 2.36), void, .004)
    X0, X1, Y0, Y1, F = 1.12, 2.35, .3, 1.8, 5
    up(rect(X0 + .05, X1 - .05, Y0 + .06, Y1 - .06), 2.0, 3.5, void, .004); up(rect(X0, X1, Y0, Y1), 3.42, 3.6, white); up(rect(X0 + .04, X1 - .04, Y0 + .04, Y1 - .04), 3.59, 3.62, roof, 0)
    def bays(at, n, L, rot, z0, floors, h):
        """Windows between terracotta fins, on a wall of length L."""
        with made() as g:
            for i in range(n + 1): box((.05, .13, floors * h), (-L / 2 + i * L / n, 0, floors * h / 2), terra if i % 2 else white, .006)
            for f in range(floors + 1): box((L, .09, .075), (0, .01, f * h), white, .006)
            for f in range(floors):
                for i in range(n):
                    x = -L / 2 + (i + .5) * L / n; w = L / n - .06
                    box((w, .012, h - .1), (x, .05, (f + .5) * h), mat("lit", "#ffd694", .5, emit=1.1) if (i * 5 + f * 3) % 11 == 0 else mat("pane", "#26313a", .15, coat=.6), 0)
                    for q in range(1, 4): box((w, .01, .008), (x, .03, f * h + .05 + q * (h - .1) / 4), grille, 0)
        group(g.objs, (*at, z0), (0, 0, rot))
    bays(((X0 + X1) / 2, Y0 + .02), 5, X1 - X0, 0, 2.05, 5, .275); bays((X1 - .02, (Y0 + Y1) / 2), 6, Y1 - Y0, 90, 2.05, 5, .275); bays(((X0 + X1) / 2, Y1 - .02), 5, X1 - X0, 180, 2.05, 5, .275)
    bays((2.34, 1.0), 4, 1.3, 90, .45, 3, .33); bays((1.2, 1.79), 6, 2.1, 180, .4, 3, .34); bays((-1.2, 1.79), 6, 2.1, 180, .4, 3, .34); bays((-2.34, 1.0), 4, 1.3, -90, .6, 2, .36); bays((-.93, 1.79), 5, 1.55, 180, 2.1, 1, .5); bays((.5, 1.79), 3, 1.0, 180, 2.1, 4, .36)
    # the lettering
    text("K. J. SOMAIYA", .125, (0, -.375, 1.83), ink, depth=.008); text("COLLEGE OF ENGINEERING", .105, (0, -.375, 1.66), ink, depth=.008)
    text("SMT. SAKARBEN KARAMSHI SOMAIYA", .058, (-1.72, .19, 1.3), ink, depth=.005); text("SABHAGRUHA", .062, (-1.72, .19, 1.2), ink, depth=.005)
    for i in range(3): cyl(.006, .3 + .08 * i, (-1.9 + i * .1, 1.3, 2.6), steel(), 0, n=8)
    lathe([(0, 0), (.05, .02), (.06, .06), (0, .1)], (-.32, .1, 2.2), clay()); cyl(.01, .2, (-.32, .1, 2.12), steel(), 0, n=8)
    # planting and people
    big = mat("almond", "#4e8a35", .45, sss=.12, col2="#2a5c22", vscale=5, bump=("noise", 14, .3))
    for x, y, h, k in ((-1.95, -1.35, 1.35, 8), (1.95, -1.3, 1.5, 9), (2.12, -.6, 1.05, 6), (-2.15, -.55, 1.0, 6)):
        limb([(x, y, .25, .032), (x + .04, y, .25 + h * .5, .026), (x + .02, y + .03, .25 + h, .016)], mat("bark", "#6a5442", .9, bump=("noise", 40, .6)))
        for c in range(k):
            a, u = c * 2.4, c / k; r = .3 * (1 - .5 * u); cx, cy, cz = x + r * math.cos(a), y + r * math.sin(a), .25 + h * (.66 + .42 * u)
            limb([(x + .03, y, cz - .13, .012), (cx, cy, cz, .008)], mat("bark"))
            for q in range(11):
                b = q * 2.4; L = random.uniform(.16, .25); e = random.uniform(-.1, .6)
                o = ball(L / 2, (cx + math.cos(b) * L * .42, cy + math.sin(b) * L * .42, cz + e * L * .4), big, (1, .42, .09), (0, -math.degrees(e) * .7, math.degrees(b)), sub=2)
    for x in (-1.25, 1.25):
        lathe([(0, 0), (.09, 0), (.13, .15), (.145, .16), (.12, .17), (0, .15)], (x, -1.52, .25), mat("pot", "#9c3f27", .55, vary=.15, bump=("noise", 30, .2)))
        for i in range(34):
            a = i * 2.4; L = random.uniform(.2, .34)
            leaflet((x, -1.52, .4), (0, -random.uniform(25, 75), math.degrees(a)), L)
    person(-2.02, -1.62, .34, "#17181a", "#2c3a52", 20, sit=True); person(-1.82, -1.6, .34, "#1d1a1c", "#30353d", -15, sit=True)
    person(.62, -1.25, .3, "#1a1a1c", "#4d6a8c", 25, walk=True, bag="#b3202c", s=.34); person(-.05, .02, .8, "#6f93c4", "#20242e", 0, s=.32); person(1.75, -.75, .34, "#3d6ea8", "#3a3a40", -60, walk=True)
    return dict(view=(-.3, -1, .4), aspect=600 / 540, key=.62, world=.5, lens=70, fit=.97)


def tyre(x, y, r=.5):
    """An all-terrain wheel; the outer face looks along the sign of y."""
    s = 1 if y > 0 else -1; blk = mat("rim", "#17191b", .34, .7, coat=.3, wear=.08)
    with made() as g:
        lathe([(r * .6, -.13), (r * .9, -.145), (r * .97, -.12), (r * .985, 0), (r * .97, .12), (r * .9, .145), (r * .6, .13)], (0, 0, 0), rubber(), cap=False)
        for i in range(34):
            a = i * 360 / 34; c, q = math.cos(rad(a)) * r * .975, math.sin(rad(a)) * r * .975
            box((.05, .055, .13), (c, q, -.07 if i % 2 else .07), rubber(), .008, (0, 0, a + 14)); box((.04, .05, .05), (c * .965, q * .965, .125 if i % 2 else -.125), rubber(), .008, (0, 0, a))
        lathe([(r * .62, .12), (r * .6, .135), (r * .55, .12), (r * .53, .02), (0, .02)], (0, 0, 0), blk); bpy.ops.mesh.primitive_torus_add(major_radius=r * .57, minor_radius=.018, location=(0, 0, .125)); fin(bpy.context.object, mat("spoke", "#e9e2d2", .3, coat=.6, wear=.05), smooth=180); lathe([(r * .61, -.12), (0, -.1)], (0, 0, 0), blk)
        for i in range(6):
            a = i * 60; box((r * .46, .11, .07), (math.cos(rad(a)) * r * .34, math.sin(rad(a)) * r * .34, .1), mat("spoke", "#e9e2d2", .3, coat=.6, wear=.05), .02, (0, 5, a)); cyl(.016, .02, (math.cos(rad(a + 30)) * .1, math.sin(rad(a + 30)) * .1, .07), chrome(), .003, n=10)
        cyl(.075, .1, (0, 0, .09), blk, .015)
    group(g.objs, (x, y, r), (-90 * s, 0, 0))


def pickup():
    """An electric flatbed whose cargo boxes, side panels and racks all bolt on and off."""
    paint = mat("paint", "#0f8f86", .26, .25, coat=1, wear=.05); cream = mat("cream", "#efe4cd", .38, coat=.5, wear=.06)
    gls = mat("tint", "#0b151a", .03, .2, coat=1); trim = mat("trim", "#141618", .62, bump=("noise", 130, .25), wear=.08); org = mat("org", "#f08a1d", .4, coat=.4)
    bolt = lambda x, y, z, rot=(90, 0, 0): cyl(.02, .02, (x, y, z), chrome(), .004, rot, 6)
    # the platform: battery pack, frame rails, axles
    box((4.9, .9, .16), (0, 0, .68), trim, .03); slab(2.1, 1.44, .1, .2, (.02, 0, .5), alu(), .02); fx, rx = 1.72, -1.62
    for x in (fx, rx):
        cyl(.05, 1.4, (x, 0, .5), steel(), .01, (90, 0, 0))
        for s in (-1, 1): tyre(x, s * .83)
    # the cab: painted tub, dark glass, pillars and a separate roof
    arch = lambda x, r: [(x + r * math.cos(rad(a)), .5 + r * math.sin(rad(a))) for a in range(10, 171, 10)]
    prism([(.3, .6)] + [(.3, 1.34), (2.08, 1.34), (2.5, 1.27), (2.68, 1.18), (2.74, 1.02), (2.74, .6)] + arch(fx, .6), 1.76, (0, 0, 0), paint, .05, (90, 0, 0))
    def lump(b, t, z0, z1, m, bev): return ob("lump", [(b[0], -b[2], z0), (b[1], -b[2], z0), (b[1], b[2], z0), (b[0], b[2], z0), (t[0], -t[2], z1), (t[1], -t[2], z1), (t[1], t[2], z1), (t[0], t[2], z1)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, bev)
    B, T = (.36, 2.06, .82), (.46, 1.6, .69); lump(B, T, 1.3, 2.06, gls, .04)
    lump((.4, 1.68, .73), (.46, 1.58, .67), 2.03, 2.13, cream, .04)
    for s in (-1, 1):
        for x0, x1 in ((B[0], T[0]), (B[1], T[1])): tube([(x0, s * B[2], 1.32), (x1, s * T[2], 2.06)], .042, paint, smooth=False)
        tube([(.98, s * .825, 1.32), (.98, s * .695, 2.06)], .03, paint, smooth=False)
        y = s * .884; tube([(.98, y, 1.3), (.98, y, .72), (1.1, y, .7)], .007, dark(), smooth=False); tube([(1.98, y, 1.3), (1.98, y, 1.1)], .007, dark(), smooth=False); tube([(.33, y, 1.32), (2.08, y, 1.32)], .014, trim, smooth=False)
        box((.2, .03, .045), (1.12, y, 1.2), trim, .012); tube([(1.92, s * .84, 1.4), (1.98, s * 1.02, 1.46)], .02, trim); box((.07, .2, .2), (1.99, s * 1.08, 1.53), trim, .03); pic(.16, .15, (1.952, s * 1.08, 1.53), chrome(), (90, 0, -90))
        # bolt-on arches
        for x in (fx, rx):
            pts = arch(x, .67) + arch(x, .575)[::-1]; prism(pts, .16, (0, s * .87, 0), trim, .015, (90, 0, 0))
            for a in (25, 60, 90, 120, 155): bolt(x + .622 * math.cos(rad(a)), s * .955, .5 + .622 * math.sin(rad(a)))
        box((1.0, .16, .05), (.55, s * .86, .5), trim, .015); [box((.05, .14, .012), (.15 + i * .1, s * .86, .53), alu(), .004) for i in range(9)]
        # lights
        with made() as g: slab(.42, .22, .07, .04, (0, 0, 0), dark(), .01); slab(.34, .045, .02, .02, (0, .05, .02), mat("drl", "#fff6e0", .2, emit=4), .004); [cyl(.045, .02, (x, -.03, .022), mat("lens2", "#dfeaf2", .05, coat=1, emit=.7), .006) for x in (-.09, .09)]
        group(g.objs, (2.74, s * .58, 1.02), (90, 0, 90)); box((.03, .1, .05), (2.76, s * .58, .8), org, .012)
        tube([(2.8, s * .42, .62), (2.92, s * .42, .62), (2.92, s * .42, .52), (2.8, s * .42, .52)], .02, org)
    box((.04, .62, .18), (2.745, 0, 1.02), trim, .02); [box((.02, .5, .02), (2.77, 0, .97 + i * .05), alu(), .005) for i in range(3)]
    box((.2, 1.74, .2), (2.78, 0, .62), trim, .05); box((.03, .7, .1), (2.88, 0, .62), alu(), .015)
    for s in (-1, 1): tube([(2.09, s * .1, 1.36), (1.93, s * .5, 1.56)], .009, dark())
    # roof rack and light bar
    for s in (-1, 1): tube([(.44, s * .6, 2.13), (.5, s * .6, 2.23), (1.5, s * .6, 2.23), (1.56, s * .6, 2.13)], .022, trim, smooth=False)
    for i in range(5): box((.05, 1.2, .02), (.56 + i * .22, 0, 2.235), trim, .006)
    box((.07, 1.0, .08), (1.57, 0, 2.27), dark(), .02); [box((.012, .1, .045), (1.607, -.42 + i * .12, 2.27), mat("bar", "#fff3d0", .2, emit=2.2), .004) for i in range(8)]
    # the flat bed with its track rails
    D0, D1, DZ = -2.68, .2, 1.18; L = D1 - D0; X = (D0 + D1) / 2
    box((L, 1.84, .1), (X, 0, DZ - .05), trim, .02); [box((L - .1, .05, .012), (X, y, DZ + .004), alu(), .003) for y in (-.7, -.35, 0, .35, .7)]
    for x in (-.9, .1, -2.45): box((.12, 1.0, .32), (x, 0, .93), trim, .02)
    for s in (-1, 1):
        for a, b in ((D0 + .02, X - .015), (X + .015, D1 - .02)):  # drop-down side panels
            c, w = (a + b) / 2, b - a; box((w, .045, .3), (c, s * .915, DZ + .16), paint, .015)
            for z in (.08, .16, .24): box((w - .14, .012, .028), (c, s * .94, DZ + z), mat("paintd", "#0b6d67", .35, .2, coat=.8), .006)
            for x in (a + .12, b - .12): box((.07, .03, .1), (x, s * .945, DZ + .01), alu(), .01); bolt(x, s * .965, DZ + .01)
        box((.06, .07, .34), (X, s * .915, DZ + .16), trim, .012); box((.06, .07, .34), (D0, s * .915, DZ + .16), trim, .012)
        # under-bed lockers, each its own module
        for a, b, m in ((-.93, .14, cream), (-2.64, -2.3, cream)):
            c, w = (a + b) / 2, b - a; box((w, .5, .4), (c, s * .64, .87), m, .03); box((w - .08, .02, .32), (c, s * .89, .87), m, .012); box((min(.16, w * .5), .03, .05), (c, s * .905, .97), trim, .01)
        box((.03, .16, .1), (D0 - .015, s * .74, 1.08), mat("tail", "#d3121c", .15, coat=1, emit=1.1), .012); box((.03, .06, .1), (D0 - .015, s * .61, 1.08), org, .012)
    box((.045, 1.78, .3), (D0, 0, DZ + .16), paint, .015); [box((.012, 1.5, .028), (D0 - .025, 0, DZ + z), mat("paintd"), .006) for z in (.08, .24)]; text("CFA", .15, (D0 - .026, 0, DZ + .16), cream, (90, 0, -90), .006)
    box((.14, 1.7, .12), (D0 + .02, 0, .7), trim, .03); box((.012, .42, .12), (D0 - .055, 0, .7), mat("plate", "#f2c12e", .5), .004); box((.2, .12, .08), (D0 - .08, 0, .58), steel(), .015)
    # headboard hoop
    tube([(.12, -.84, DZ), (.12, -.84, 1.95), (.12, -.7, 2.12), (.12, .7, 2.12), (.12, .84, 1.95), (.12, .84, DZ)], .035, trim, smooth=False); [tube([(.12, -.84, z), (.12, .84, z)], .018, trim, smooth=False) for z in (1.5, 1.8)]
    # three cargo modules, sitting on the rails
    for x in (-.4, -1.29):
        with made() as g: crate(.8, 1.5, .56); pile(.72, 1.44, .5, .152, 0, 2); [leaflet((random.uniform(-.25, .1), random.uniform(-.55, .55), .8), (random.uniform(-20, 20), random.uniform(-35, 5), random.uniform(0, 360)), .3) for _ in range(4)]
        group(g.objs, (x, 0, DZ + .02))
    x = -2.16; box((.78, 1.5, .5), (x, 0, DZ + .27), cream, .06); box((.82, 1.54, .13), (x, 0, DZ + .58), paint, .045)
    for y in (-.5, 0, .5): box((.6, .3, .03), (x, y, DZ + .655), mat("paintd"), .012)
    for s in (-1, 1):
        tube([(x - .16, s * .75, DZ + .36), (x - .16, s * .82, DZ + .36), (x + .16, s * .82, DZ + .36), (x + .16, s * .75, DZ + .36)], .018, trim, smooth=False)
        for y in (-.4, .4): box((.03, .12, .16), (x + s * .4, y, DZ + .5), trim, .01)
    return dict(view=(0.72, -1, 0.42), aspect=480 / 328)


def whynot():
    laptop("whynot.png", mat("cop", "#c06a34", .34, 1, bump=("noise", 240, .05), wear=.05), 106, logo="WhyNot")
    return dict(view=(0.5, -1, 0.42))


# -------------------------------------------------------------------- journal
def bench():
    desk(4.6, 2.8); laptop("code.png", alu(), logo="</>"); mug(-2.0, -.3, 0, mat("omug", "#d9692b", .25, coat=.8)); plant(-1.95, .8, 0, .9)
    pcb = mat("pcb", "#0d5a3c", .35, coat=.5); box((.62, .42, .04), (2.0, -.75, .04), pcb, .008); box((.16, .16, .04), (1.95, -.73, .08), dark(), .005)
    for i in range(10): cyl(.012, .07, (1.74 + i * .055, -.58, .09), mat("gold", "#e0b04a", .2, 1), 0, n=10)
    tube([(2.3, -.75, .06), (2.45, -.4, .03), (2.0, .1, .03), (2.1, .6, .03)], .018, mat("wire", "#c4342b", .4)); return dict(view=(0.5, -1, 0.5), aspect=4 / 3)


def plate(x, y, z, food):
    lathe([(0, 0), (.2, 0), (.33, .035), (.34, .05), (.32, .05), (.2, .02), (0, .02)], (x, y, z), clay())
    r = random.Random(x * 9 + y)
    for i in range(7): ball(.075, (x + r.uniform(-.12, .12), y + r.uniform(-.12, .12), z + .06), food[i % len(food)], (1.2, 1, .7), (0, 0, r.uniform(0, 180)), warp=lambda p: p * (1 + .25 * noise.noise(p * 24)), sub=3)
    leaflet((x - .05, y, z + .11), (0, -10, 40 * i), .16)


def table(night):
    wd = walnut() if night else oak(); box((3.4, 1.5, .1), (0, 0, 1.0), wd, .03)
    for x in (-1.5, 1.5):
        for y in (-.6, .6): box((.1, .1, .95), (x, y, .48), wd, .015)
    food = [mat("f1", "#b5471f", .4, sss=.1, coat=.3), mat("f2", "#d99a35", .45, sss=.1), mat("f3", "#5f8a37", .5, sss=.1)]
    for x in (-1.1, 0, 1.1):
        for y in (-.45, .45):
            plate(x, y, 1.05, food); box((.02, .26, .01), (x + .42, y, 1.056), chrome(), .004)
            lathe([(0, 0), (.075, 0), (.09, .22), (.083, .22), (.07, .015), (0, .015)], (x - .42, y + .16 * (1 if y < 0 else -1), 1.05), glass(), n=40)
            with made() as g: box((.52, .5, .07), (0, 0, .58), wd, .025); box((.52, .06, .5), (0, .24, .95), wd, .025, (-6, 0, 0)); [box((.06, .06, .58), (a, b, .29), wd, .01) for a in (-.21, .21) for b in (-.2, .2)]
            group(g.objs, (x, y * 2.15, 0), (0, 0, 0 if y > 0 else 180))
    return wd


def cafe():
    table(False); box((4.6, 3.4, .12), (0, 0, -.06), mat("tile", "#cfc6b6", .35, coat=.4, vary=.15), .02); 
    with wall((0, 1), 1.7):
        box((4.6, .1, 2.9), (0, 1.75, 1.45), mat("grn", "#24493d", .75, vary=.15, bump=("noise", 30, .15)), .02)
        for i, c in enumerate(("#e9b872", "#c9583d", "#dfe5da")): box((.7, .05, .9), (-1.3 + i * 1.3, 1.68, 1.9), walnut(), .02); box((.6, .052, .8), (-1.3 + i * 1.3, 1.675, 1.9), mat("art" + c, c, .8, col2="#2b5a50", vscale=1.6), 0)
    for x in (-1.2, 0, 1.2): lathe([(.05, .22), (.12, .2), (.3, 0), (.29, 0), (.1, .18)], (x, 0, 2.15), mat("brass", "#c99a45", .22, 1, wear=.08)); ball(.09, (x, 0, 2.2), mat("bulb", "#ffd9a0", .3, emit=9), sub=3); tube([(x, 0, 2.36), (x, 0, 2.9)], .01, dark(), smooth=False)
    plant(-1.95, 1.3, 0, 1.6); return dict(view=(0.5, -1, 0.55), aspect=4 / 3, key=.7)


def dinner():
    table(True); box((4.6, 3.4, .12), (0, 0, -.06), mat("dfl", "#1d1511", .4, coat=.3, wood=True, col2="#0d0906"), .02)
    with wall((0, 1), 1.7):
        box((4.6, .1, 2.9), (0, 1.75, 1.45), mat("brk", "#3b2218", .85, vary=.3, bump=("noise", 18, .5)), .02)
        for z in (1.3, 1.85, 2.4):
            box((4.1, .3, .05), (0, 1.55, z), walnut(), .01); box((4.1, .02, .02), (0, 1.42, z - .035), mat("led", "#ffb45e", .3, emit=7), 0)
            for i in range(22):
                c = random.choice(("#3f6b2c", "#8a3a14", "#c98a2e", "#d9e4e0")); s = random.uniform(.85, 1.1)
                lathe([(0, 0), (.05, 0), (.055, .02), (.055, .2), (.02, .28), (.02, .36), (0, .36)], (-1.9 + i * .181, 1.55, z + .025), mat("btl" + c, c, .06, trans=.75, coat=.5), n=20).scale = (1, 1, s)
    for x in (-.55, .55): cyl(.045, .16, (x, 0, 1.13), mat("candle", "#fff0d2", .5, sss=.4, emit=.6), .01); ball(.03, (x, 0, 1.26), mat("flame", "#ffa63d", .3, emit=26), (.7, .7, 1.7), sub=2)
    return dict(view=(0.5, -1, 0.55), aspect=4 / 3, key=.42, world=.35)


def mountain():
    """Asleep in the meadow: hands behind the head, the pines and the big hill beyond."""
    W, D = 4.8, 3.9
    def H(x, y):
        n = lambda f, k=0: noise.noise(Vector((x * f + k, y * f, 1.7)))
        roll = .1 * n(.6) + .035 * n(2.4) + .12 * max(0, y) + .1 * max(0, abs(x) - 1.2) ** 1.5
        edge = max(0, 1 - (abs(x) / 2.42) ** 6) * max(0, min(1, (1.96 - y) * 5))
        def hill(cx, cy, w, d, h): r = ((x - cx) / w) ** 2 + ((y - cy) / d) ** 2; return h * max(0, 1 - r ** .72)
        up = max(hill(.25, 1.55, 1.75, 1.05, 1.42), hill(-1.6, 1.6, 1.1, .8, .72), hill(1.75, 1.6, 1.0, .75, .7))
        ridge = 1 - abs(n(1.9, 4)) * .8 + .16 * n(5.5, 2) + .07 * n(13)
        if abs(x) > W / 2 - .012 or abs(y) > D / 2 - .012: return -.055  # the turf wraps over the edge
        return .1 + roll + edge * up * max(0, .55 + .5 * ridge)
    m = mat("hill", "#4a6a4a", .92, bump=("noise", 30, .7)); N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    geo = N.new("ShaderNodeTexCoord"); sx = N.new("ShaderNodeSeparateXYZ"); L.new(geo.outputs["Object"], sx.inputs[0]); ns = N.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 7; ns.inputs["Detail"].default_value = 10; L.new(geo.outputs["Object"], ns.inputs["Vector"])
    ad = N.new("ShaderNodeMath"); ad.operation = "MULTIPLY_ADD"; ad.inputs[1].default_value = .55; L.new(ns.outputs["Fac"], ad.inputs[0]); L.new(sx.outputs["Z"], ad.inputs[2]); dv = N.new("ShaderNodeMath"); dv.operation = "DIVIDE"; dv.inputs[1].default_value = 2.0; L.new(ad.outputs[0], dv.inputs[0])
    r = N.new("ShaderNodeValToRGB"); L.new(dv.outputs[0], r.inputs[0]); e = r.color_ramp.elements
    e[0].position = .1; e[0].color = rgb("#5c7532"); e[1].position = .9; e[1].color = rgb("#7d8f7c")
    for p, c in ((.2, "#6f8a3a"), (.3, "#557535"), (.36, "#2c4d31"), (.55, "#35583f"), (.72, "#56735a")): e.new(p).color = rgb(c)
    # pale scree runs down the gullies
    mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (5.5, 1.1, .5); L.new(geo.outputs["Object"], mp.inputs["Vector"]); st = N.new("ShaderNodeTexNoise"); st.inputs["Scale"].default_value = 1.5; st.inputs["Detail"].default_value = 5; L.new(mp.outputs["Vector"], st.inputs["Vector"])
    sr = N.new("ShaderNodeValToRGB"); sr.color_ramp.elements[0].position = .63; sr.color_ramp.elements[1].position = .69; L.new(st.outputs["Fac"], sr.inputs["Fac"]); hg = N.new("ShaderNodeMapRange"); hg.inputs["From Min"].default_value = .55; hg.inputs["From Max"].default_value = .8; L.new(sx.outputs["Z"], hg.inputs["Value"])
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; L.new(sr.outputs["Color"], mu.inputs[0]); L.new(hg.outputs["Result"], mu.inputs[1]); mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; cs = [i for i in mx.inputs if i.type == "RGBA"]
    L.new(mu.outputs[0], mx.inputs[0]); L.new(r.outputs["Color"], cs[0]); cs[1].default_value = rgb("#c9bfa6"); L.new(next(o for o in mx.outputs if o.type == "RGBA"), b.inputs["Base Color"])
    grid(300, 240, W, D, H, m); box((W, D, .34), (0, 0, -.22), mat("soil", "#4a3526", .95, vary=.4, bump=("noise", 20, .7)), .03)
    # pines: a dark wood along the foot of the hill, a few tall ones to the left
    pg = mat("pg", "#1f4028", .85, col2="#0f281a", vscale=12, bump=("noise", 50, 1)); pr = []
    for k in range(7): pr += [(.1 * (1 - k / 7.4), .06 + k * .07), (.035 * (1 - k / 8), .13 + k * .07)]
    proto = lathe([(0, .05)] + pr + [(0, .6)], (0, 0, -8), pg, n=16); proto.hide_render = True
    for q in proto.data.vertices: q.co += Vector((q.co.x, q.co.y, 0)) * .6 * noise.noise(q.co * 40)
    def pinetree(x, y, s): o = copy(proto, (x, y, H(x, y) - .03), (0, 0, random.uniform(0, 360)), (s, s, s * random.uniform(1, 1.3))); o.hide_render = False
    for i in range(170):
        x = random.uniform(-2.3, 2.3); wood = random.uniform(0, 1) ** 1.5
        if x < -.6 and random.random() < .6: continue
        pinetree(x, .52 + .4 * wood - .1 * max(0, x), random.uniform(.5, .85))
    for x, y, s in ((-1.75, .42, 1.1), (-1.6, .5, .95), (-1.2, .46, 1.15), (-1.05, .55, .9), (-2.15, .3, .9), (-.72, .5, 1), (2.15, .1, 1.15), (2.0, .25, 1), (2.25, -.12, .95)): pinetree(x, y, s)
    for i in range(5): x = -.2 + i * .3 + random.uniform(-.06, .06); y = .36; box((.15, .09, .07), (x, y, H(x, y) + .03), mat("hut", "#7a4a30", .85), .01, (0, 0, random.uniform(-20, 20))); box((.17, .11, .025), (x, y, H(x, y) + .075), mat("tin", "#5e6066", .6), .006)
    tuft = mat("tuft", "#748f3b", .9, col2="#4c682a", vscale=20); tp = ob("t", [(-.008, 0, 0), (.008, 0, 0), (.004, .01, .05), (-.012, 0, 0), (0, .006, 0), (-.018, -.008, .042)], [(0, 1, 2), (3, 4, 5)], tuft, 0, (0, 0, -8)); tp.hide_render = True
    for _ in range(2600):
        x, y = random.uniform(-2.36, 2.36), random.uniform(-1.9, .4); o = copy(tp, (x, y, H(x, y) - .004), (random.uniform(-20, 20), random.uniform(-20, 20), random.uniform(0, 360)), (random.uniform(.6, 1.25),) * 3); o.hide_render = False
    for _ in range(26): x, y = random.uniform(-2.2, 2.2), random.uniform(-1.8, .3); ball(random.uniform(.012, .03), (x, y, H(x, y) + .005), mat("peb", "#cfcabb", .8), (1, .8, .6), sub=2)
    # the sleeper
    shirt = mat("stripes", "#dfe8f3", .8, sheen=.2); N, L = shirt.node_tree.nodes, shirt.node_tree.links; b = next(n for n in N if n.type == "BSDF_PRINCIPLED"); tc = N.new("ShaderNodeTexCoord"); wv = N.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.bands_direction = "Y"; wv.inputs["Scale"].default_value = 9
    cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.interpolation = "CONSTANT"; cr.color_ramp.elements[0].color = rgb("#4f6c9c"); cr.color_ramp.elements[1].position = .36; cr.color_ramp.elements[1].color = rgb("#e6edf5"); geo2 = N.new("ShaderNodeNewGeometry"); L.new(tc.outputs["Object"], wv.inputs["Vector"]); L.new(wv.outputs["Color"], cr.inputs["Fac"]); L.new(cr.outputs["Color"], b.inputs["Base Color"])
    # on the body the stripes run from collar to hem, so they are spaced by angle
    body = mat("stripes2", "#dfe8f3", .8, sheen=.2); N, L = body.node_tree.nodes, body.node_tree.links; b = next(n for n in N if n.type == "BSDF_PRINCIPLED"); tc = N.new("ShaderNodeTexCoord"); sp = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sp.inputs[0])
    def op(kind, x, y=None):
        n = N.new("ShaderNodeMath"); n.operation = kind
        for i, v in enumerate((x, y)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    ang = op("ARCTAN2", op("MULTIPLY", sp.outputs["Z"], 1.6), sp.outputs["Y"]); cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.interpolation = "CONSTANT"; cr.color_ramp.elements[0].color = rgb("#4f6c9c"); cr.color_ramp.elements[1].position = .34; cr.color_ramp.elements[1].color = rgb("#e6edf5")
    L.new(op("FRACT", op("MULTIPLY", ang, 5.4)), cr.inputs["Fac"]); L.new(cr.outputs["Color"], b.inputs["Base Color"])
    jeans = mat("jeans", "#17181d", .85, bump=("noise", 60, .3)); shoe = mat("sneak", "#f3f1ec", .55); red = mat("red", "#d0402f", .5)
    with made() as g:
        for x, z, q in ((-.2, .135, (.36, .2, .125)), (.06, .12, (.2, .175, .11)), (-.4, .135, (.13, .225, .1))): ball(1, (x, 0, z), body, warp=lambda p, q=q: Vector((p.x * q[0], p.y * q[1], p.z * q[2])), sub=5)
        ball(1, (.2, 0, .115), jeans, (.14, .165, .105), sub=4)
        limb([(.22, .085, .115, .088), (.55, .075, .12, .068), (.9, .02, .09, .044)], jeans); limb([(.22, -.085, .115, .09), (.55, -.07, .135, .07), (.92, .03, .165, .046)], jeans)
        for y, z, a in ((.02, .09, 20), (.035, .19, -8)):
            ball(1, (.98, y, z + .055), shoe, (.05, .052, .125), (a * .4, 12, 0), sub=3); ball(1, (1.008, y, z + .05), red, (.03, .035, .085), (a * .4, 12, 0), sub=3)
        limb([(-.5, 0, .14, .055), (-.6, 0, .155, .052)], skin()); ball(.118, (-.69, 0, .175), skin(), (1.12, .92, 1), sub=4); ball(.128, (-.735, 0, .165), hair(), (1.05, .98, 1.02), warp=lambda p: p * (1 + .12 * noise.noise(p * 40)), sub=4)
        ball(.024, (-.655, 0, .292), skin(), (1.4, .8, .9), sub=2)
        for s in (-1, 1):
            limb([(-.42, s * .19, .14, .07), (-.52, s * .33, .11, .062), (-.6, s * .4, .1, .052)], shirt); limb([(-.58, s * .39, .1, .045), (-.66, s * .42, .1, .042), (-.75, s * .24, .1, .034), (-.76, s * .1, .1, .036)], skin())
            ball(.02, (-.68, s * .108, .18), skin(), (1, .5, 1.3), sub=2)
    group(g.objs, (-.1, -.85, H(-.1, -.85) - .012), (0, 0, -7), 1.28)
    return dict(view=(.12, -1, .36), aspect=4 / 3, key=.62, world=.5, lens=70)


def card(img, c):
    lan = mat("lan" + c, c, .8, sheen=.4, bump=("weave", 60, .5))
    slab(1.5, 2.06, .1, .06, (0, 0, 0), mat("pvc", "#e9edf0", .2, coat=1), .015, (90, 0, 0)); pic(1.42, 1.9525, (0, -.0315, -.01), mat("cd" + img, img=img, rough=.6)); pic(1.42, 1.9525, (0, .0315, -.01), mat("cd" + img), (90, 0, 180)); slab(.34, .07, .034, .07, (0, 0, .93), dark(), .004, (90, 0, 0))
    tube([(0, -.05, .86), (0, -.09, 1.0), (0, 0, 1.16), (0, .08, 1.02), (0, .04, .86)], .022, chrome()); lathe([(0, 0), (.06, 0), (.07, .05), (.07, .2), (.05, .24), (0, .24)], (0, 0, 1.13), chrome(), n=32)
    for s in (-1, 1):
        o = tube([(0, 0, 1.36), (s * .12, 0, 1.5), (s * .5, .05, 1.95), (s * .52, .12, 2.4), (s * .2, .16, 2.66), (0, .16, 2.68)], .055, lan); o.scale = (1, .32, 1)


def badge():
    card("badge.png", "#7a3ff2"); return dict(view=(0.45, -1, 0.18), aspect=4 / 3)


def codepass():
    card("pass.png", "#ef7a3c"); return dict(view=(0.45, -1, 0.18), aspect=4 / 3)


def eth():
    g1 = mat("ethg", "#a9b8ff", .03, trans=.92, ior=1.5, coat=.6); core = mat("ethc", "#6d7dff", .1, .7, coat=1, emit=.12)
    def octa(r, z0, z1, m, z=0): ob("o", [(r, 0, z), (0, r * .62, z), (-r, 0, z), (0, -r * .62, z), (0, 0, z0), (0, 0, z1)], [(0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 0, 5), (1, 0, 4), (2, 1, 4), (3, 2, 4), (0, 3, 4)], m, .018)
    octa(.95, -.32, 1.5, g1); octa(.5, -.1, .95, core, .08); ob("low", [(.95, 0, -.16), (0, .59, -.16), (-.95, 0, -.16), (0, -.59, -.16), (0, 0, -.48), (0, 0, -1.45)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)], g1, .018)
    lathe([(0, 0), (.85, 0), (.88, .03), (.88, .14), (.84, .17), (0, .17)], (0, 0, -1.8), mat("mar", "#1c1f27", .15, coat=1, col2="#4b5266", vscale=3)); tube([(0, 0, -1.65), (0, 0, -1.4)], .025, chrome(), smooth=False)
    return dict(view=(0.4, -1, 0.3), aspect=4 / 3, world=1.1)


def neon():
    box((4.0, .16, 2.3), (0, 0, 1.15), dark(), .02); proto = []
    for i in range(5):
        with made() as g: leaflet((0, 0, -9), (0, 0, 0), random.uniform(.34, .5))
        proto += g.objs
    f = "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"
    with made() as side:
        for i in range(1300):
            o = copy(proto[i % 5], (random.uniform(-1.95, 1.95), random.uniform(-.22, -.04), random.uniform(.05, 2.25))); o.rotation_euler = (random.uniform(0, 6.3), random.uniform(-.9, .9), random.uniform(3.4, 6.0))
        text("#devfest", .74, (0, -.66, 1.45), mat("neon", "#fff0d0", .3, emit=5), depth=.03, font=f); text("Mumbai", .74, (0, -.66, .8), mat("neon2", "#ffb347", .3, emit=4), depth=.03, font=f)
    for o in side.objs: d = copy(o, o.location); d.matrix_world = Matrix.Rotation(math.pi, 4, "Z") @ o.matrix_basis
    for o in proto: o.hide_render = True; o.location = (0, 0, 1)
    box((4.3, 1.5, .12), (0, 0, -.06), oak(), .02)
    return dict(view=(0.4, -1, 0.3), aspect=4 / 3, key=.6)


def mic():
    """A microphone on a lit stage."""
    fl = mat("sf", "#6e4426", .3, coat=.5, wood=True, col2="#3d2212"); box((4, 2.6, .22), (0, 0, -.11), fl, .03); cur = mat("cur2", "#7c0f1a", .85, sheen=.9, bump=("noise", 60, .2))
    with wall((0, 1), 1.0): grid(260, 1, 4, 3.2, lambda x, y: .1 * math.sin(x * 21) + .03 * math.sin(x * 57), cur).matrix_world = Matrix.Translation((0, 1.1, 1.6)) @ Matrix.Rotation(rad(90), 4, "X")
    lathe([(0, 0), (.42, 0), (.44, .03), (.4, .06), (.06, .1), (0, .1)], (0, -.2, 0), dark()); cyl(.025, 1.8, (0, -.2, .95), chrome(), 0); cyl(.04, .3, (0, -.2, 1.2), dark(), .01)
    with made() as g: lathe([(0, 0), (.075, 0), (.12, .55), (.125, .6), (0, .6)], (0, 0, 0), dark()); cyl(.15, .06, (0, 0, .63), chrome(), .015); ball(.17, (0, 0, .78), mat("grl", "#aeb4ba", .3, 1, bump=("weave", 130, 1)), (1, 1, 1.08), sub=5)
    group(g.objs, (0, -.32, 1.72), (24, 0, 0)); tube([(0, -.4, 1.75), (.1, -.1, 1.5), (.12, -.1, .8), (.3, -.3, .05), (1.2, -.6, .02), (1.6, .3, .02)], .02, rubber())
    for x, c in ((-1.5, "#ffc98a"), (1.5, "#9fd0ff"), (0, "#fff0d8")):
        l = bpy.data.lights.new("s", "SPOT"); l.energy = 420; l.spot_size = rad(34); l.spot_blend = .5; l.color = rgb(c)[:3]; o = bpy.data.objects.new("s", l); bpy.context.collection.objects.link(o); o.location = (x, -2.4, 4); o.rotation_euler = (Vector((0, .1, .8)) - o.location).to_track_quat("-Z", "Y").to_euler()
    return dict(view=(0.4, -1, 0.35), aspect=4 / 3, key=.35, world=.35)


def indiagate():
    st = mat("sand", "#d8b98c", .8, vary=.22, vscale=2.5, bump=("noise", 26, .35)); hi = mat("sand2", "#e6cda3", .75, vary=.15, bump=("noise", 40, .25))
    slab(4.0, 2.6, .1, .14, (0, 0, -.07), mat("lawn", "#4e7d36", .95, col2="#2f5a24", vscale=14, bump=("noise", 90, 1)), .02); slab(1.5, 2.6, .02, .02, (0, 0, .01), mat("path", "#b9886a", .85, vary=.2, bump=("noise", 40, .3)), .004)
    slab(2.7, 1.5, .05, .1, (0, 0, .06), hi, .015); slab(2.45, 1.25, .05, .1, (0, 0, .15), hi, .015)
    def arch(w, h, r, spring, d, z, m):  # a wall with an arched opening
        pts = [(-w / 2, 0), (-r, 0), (-r, spring)] + [(-r * math.cos(rad(a)), spring + r * math.sin(rad(a))) for a in range(9, 180, 9)] + [(r, spring), (r, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]
        return pts, d, z, m
    pts, d, z, m = arch(2.0, 2.15, .42, 1.2, .95, .2, st)
    o = prism(pts, d, (0, 0, z), m, .012, (90, 0, 0))
    for s in (-1, 1):
        ring = [(.42 * math.cos(rad(a)), 1.2 + .42 * math.sin(rad(a))) for a in range(0, 181, 9)] + [(.5 * math.cos(rad(a)), 1.2 + .5 * math.sin(rad(a))) for a in range(180, -1, -9)]
        prism(ring, .05, (0, s * .49, .2), hi, .008, (90, 0, 0)); box((.1, .04, .6), (-.6, s * .48, .9), hi, .01); box((.1, .04, .6), (.6, s * .48, .9), hi, .01)
        side = [(-.17, .1), (.17, .1), (.17, .75)] + [(.17 * math.cos(rad(a)), .75 + .17 * math.sin(rad(a))) for a in range(15, 180, 15)] + [(-.17, .75)]
        prism(side, .02, (s * 1.001, 0, .2), mat("deep", "#3b2a1c", .95), 0, (90, 0, 90))
    for zz, w, dd, h in ((1.36, 2.1, 1.05, .07), (2.2, 2.12, 1.07, .06), (2.38, 2.24, 1.18, .1), (2.55, 1.95, .95, .26), (2.72, 2.02, 1.0, .06), (2.82, 1.5, .8, .16), (2.95, 1.05, .62, .12)): 
        if zz == 1.36:
            for x in (-.76, .76): box((.6, dd, h), (x, 0, zz), hi, .012)
        else: box((w, dd, h), (0, 0, zz), hi, .015)
    lathe([(0, 0), (.24, 0), (.28, .05), (.2, .08), (0, .06)], (0, 0, 3.0), st); text("INDIA", .17, (0, -.49, 2.555), mat("cut", "#6b4a2c", .9), depth=.008); text("INDIA", .17, (0, .49, 2.555), mat("cut"), (90, 0, 180), .008)
    cyl(.05, .3, (0, 0, .34), dark(), .01); ball(.05, (0, 0, .55), mat("fl", "#ffa63d", .3, emit=22), (.8, .8, 1.7), sub=2)
    for x, y, s in ((-1.7, .9, 1), (-1.65, .2, .85), (1.7, .9, 1.05), (1.65, .15, .9), (-1.7, -.8, .8), (1.7, -.85, .85)): tree(x, y, 0, s)
    return dict(view=(0.45, -1, 0.34), aspect=4 / 3)


def fuse(objs, m, voxel=.012, soft=6):
    """Melt overlapping shapes into one skin."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.convert(target="MESH"); bpy.ops.object.join(); o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.data.materials.clear(); o.data.materials.append(m)
    d = o.modifiers.new("r", "REMESH"); d.mode = "VOXEL"; d.voxel_size = voxel; d.use_smooth_shade = True
    d = o.modifiers.new("s", "SMOOTH"); d.factor = .5; d.iterations = soft
    return o


def delhi():
    """ETHGlobal New Delhi: thumbs up in front of the painted kite. kite.png and tee.png come from the photo."""
    W, H, Y = 2.62, 2.3, .52
    alu2 = mat("truss", "#a4abb5", .3, 1); dk = mat("lblack", "#121316", .4); lamp = mat("lamp", "#eef4ff", .4, emit=16); red = mat("pom", "#e3263a", .8); gold = mat("goldt", "#f0952b", .5)
    slab(W + .1, 1.62, .07, .09, (0, 0, -.045), mat("tile", "#cbb9a0", .32, coat=.35, vary=.14, vscale=4), .015); slab(W + .16, 1.68, .1, .07, (0, 0, -.12), mat("rim", "#14161b", .3, coat=.5), .02)
    for x in (-.62, .62): box((.006, 1.6, .002), (x, 0, .001), mat("joint", "#8f7f6a", .8), 0)
    box((W, .006, .002), (0, -.2, .001), mat("joint"), 0)
    # the truss and its lights stay standing while the wall fades
    def truss(a, b, n):
        a, b = Vector(a), Vector(b); s = (Vector((.05, 0, 0)) if abs(a.x - b.x) < .01 else Vector((0, 0, .05))); t = Vector((0, .045, 0))
        for u in (-1, 1):
            for v in (-1, 1): tube([a + s * u + t * v, b + s * u + t * v], .011, alu2, smooth=False)
            tube([a.lerp(b, k / n) + s * (1 if k % 2 else -1) + t * u for k in range(n + 1)], .006, alu2, smooth=False)
    for i in (-1, 1): truss((i * (W / 2 - .06), Y + .1, 0), (i * (W / 2 - .06), Y + .1, H + .08), 14); box((.2, .2, .02), (i * (W / 2 - .06), Y + .1, .01), alu2, .004)
    truss((-W / 2 + .01, Y + .1, H + .08), (W / 2 - .01, Y + .1, H + .08), 16)
    for k, c in enumerate(("#7a3cff", "#2f6bff", "#ffd08a", "#22c8d8", "#8a46ff")):
        x = -1.0 + k * .5; o = cyl(.055, .13, (x, Y - .02, H + .02), dk, .01, (62, 0, 0), 32); d = o.matrix_basis.to_3x3() @ Vector((0, 0, 1)); q = cyl(.045, .01, Vector((x, Y - .02, H + .02)) + d * .064, mat("par" + str(k), c, .4, emit=9), .002, (62, 0, 0), 32)
    with wall((0, 1), Y):
        box((W - .24, .05, H - .02), (0, Y, H / 2), mat("felt", "#10141f", .92, sheen=.25, bump=("weave", 220, .15)), .008)
        def kite(cx, cz, w, h, m, back):
            v = [(cx, 0, cz + h), (cx + w, 0, cz), (cx, 0, cz - h), (cx - w, 0, cz)]
            o = ob("kite", [(a, Y - .068, c) for a, _, c in v], [(3, 2, 1, 0)], m, 0)
            uv = o.data.uv_layers.new(); at = {0: (0, 1), 1: (1, 1), 2: (1, 0), 3: (0, 0)}
            for l, k in zip(uv.data, (3, 2, 1, 0)): l.uv = at[k]
            prism([(a, c) for a, _, c in reversed(v)], .028, (0, Y - .052, 0), back, .004, (90, 0, 0))
        kite(-.36, 1.36, .86, .84, mat("kiteart", img="kite.png", rough=.62), mat("kback", "#161a2a", .7))
        # its tail, and the two pompoms
        prism([(-.62, .22), (-.1, .22), (-.36, .52)], .03, (0, Y - .055, 0), mat("kback"), .004, (90, 0, 0))
        for x, z, a in ((-.36, .42, 0), (-.36, .3, 180)):
            for k in (-52, -26, 0, 26, 52): ball(1, (x + .045 * math.sin(rad(k + a)), Y - .074, z + .045 * math.cos(rad(k + a))), gold if k else mat("goldl", "#f6c766", .5), (.013, .006, .042), (0, k + a, 0), sub=2)
        for i in (-1, 1):
            tube([(-.36 + i * .06, Y - .074, .26), (-.36 + i * .15, Y - .074, .25), (-.36 + i * .17, Y - .074, .3), (-.36 + i * .13, Y - .074, .33)], .006, gold)
            tube([(-.36 + i * .13, Y - .07, .22), (-.36 + i * .13, Y - .07, .1)], .003, gold, smooth=False); ball(.02, (-.36 + i * .13, Y - .075, .17), mat("pomo", "#ff7a2a", .8), sub=2); ball(.026, (-.36 + i * .13, Y - .075, .1), red, sub=3)
        # the blue paper kite
        teal = mat("teal", "#1fb2c4", .32, coat=.4, vary=.22, vscale=5); o = [(1.0, 1.72), (1.27, 1.42), (1.0, 1.14), (.73, 1.42)]
        ob("paper", [(1.0, Y - .1, 1.42)] + [(x, Y - .05, z) for x, z in o], [(0, 2, 1), (0, 3, 2), (0, 4, 3), (0, 1, 4)], teal, 0, smooth=5)
        tube([(1.0, Y - .055, 1.73), (1.0, Y - .106, 1.42), (1.0, Y - .055, 1.13)], .005, dk, smooth=False); tube([(.73, Y - .052, 1.42), (.85, Y - .09, 1.52), (1.0, Y - .105, 1.555), (1.15, Y - .09, 1.52), (1.27, Y - .052, 1.42)], .0045, dk)
    area((.1, -1.5, 2.3), .8, 34, "#fff0dc", (.4, 0, 1.2))

    # him
    room = set(bpy.data.objects)
    tee = mat("tee", "#101114", .88, sheen=.12, bump=("noise", 150, .12)); pants = mat("cargo", "#a59f8a", .86, sheen=.12, vary=.12, vscale=7, bump=("noise", 160, .2)); seam = mat("seam", "#86806d", .9)
    tan = mat("tan", "#b97f5b", .46, sss=.12); lip = mat("lip", "#a8594d", .42, sss=.08); hr = mat("hairb", "#060507", .42, coat=.15); white = mat("sole2", "#e9e8e4", .5); shoe = mat("shoeb", "#131418", .5, bump=("noise", 120, .3))
    with made() as g:
        ball(1, (0, .01, .86), pants, (.178, .115, .11), sub=4)
        for i in (-1, 1): limb([(i * .088, .005, .86, .1), (i * .104, -.01, .62, .096), (i * .116, -.012, .4, .086), (i * .124, 0, .2, .083), (i * .126, 0, .1, .084)], pants)
        for i, z in ((-1, .17), (1, .19), (-1, .25), (1, .44), (-1, .46)): limb([(i * .126 - .06, -.055, z - .01, .014), (i * .126, -.078, z + .008, .018), (i * .126 + .06, -.055, z - .006, .014)], pants)
    fuse(g.objs, pants, .009, 5)
    for i in (-1, 1):
        slab(.13, .19, .02, .03, (i * .205, .005, .56), pants, .01, (90, 0, i * 82)); slab(.136, .05, .012, .034, (i * .207, .005, .64), seam, .006, (90, 0, i * 82))
        tube([(i * .155, -.085, .84), (i * .115, -.108, .76), (i * .06, -.108, .745)], .003, seam)
        turn2 = i * 14; ball(1, (i * .14, -.055, .062), shoe, (.056, .128, .055), (0, 0, turn2), sub=4); ball(1, (i * .128, .0, .1), shoe, (.05, .065, .05), sub=3)
        slab(.112, .265, .054, .032, (i * .14, -.055, .018), white, .01, (0, 0, turn2)); limb([(i * .185, -.03, .06, .007), (i * .196, -.075, .05, .01), (i * .18, -.13, .075, .004)], white)
        for k in range(3): limb([(i * .15 - .022, -.115 + k * .028, .1 + k * .009, .005), (i * .15 + .022, -.115 + k * .028, .1 + k * .009, .005)], mat("lace", "#3a3d45", .7))
    with made() as g:
        def cloth(p):
            q = Vector([math.copysign(abs(v) ** .72, v) for v in p]); return Vector((q.x * (.205 - .012 * q.z), q.y * (.128 + .008 * q.x * q.x), q.z * .33))
        ball(1, (0, 0, 1.14), tee, warp=cloth, sub=5); limb([(-.17, .005, 1.425, .075), (.17, .005, 1.425, .075)], tee)
        for i in (-1, 1): limb([(i * .185, .005, 1.415, .082), (i * .25, 0, 1.31, .088), (i * .3, -.012, 1.2, .09)], tee)
        for i in (-1, 1): limb([(i * .12, -.1, 1.3, .012), (i * .165, -.1, 1.2, .016), (i * .17, -.095, 1.08, .01)], tee); limb([(i * .19, -.06, .9, .012), (i * .1, -.115, .935, .015), (i * .02, -.12, .91, .01)], tee)
    body = fuse(g.objs, tee, .0085, 6)
    def drape(nx, ny, fn, m, off, thick=0):
        """A patch that lies on his front. fn(u, v) gives x and z."""
        v = [(*[fn(i / nx, j / ny)[0]], -.6, fn(i / nx, j / ny)[1]) for j in range(ny + 1) for i in range(nx + 1)]
        f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
        o = ob("drape", v, f, m, 0, smooth=180); uv = o.data.uv_layers.new()
        for l in o.data.loops: k = l.vertex_index; uv.data[l.index].uv = (k % (nx + 1) / nx, k // (nx + 1) / ny)
        w = o.modifiers.new("w", "SHRINKWRAP"); w.target = body; w.wrap_method = "PROJECT"; w.use_project_y = True; w.use_positive_direction = True; w.use_negative_direction = False; w.offset = off
        if thick: k = o.modifiers.new("t", "SOLIDIFY"); k.thickness = thick
        return o
    drape(40, 54, lambda u, v: ((u - .5) * .31, .895 + v * .425), mat("print", img="tee.png", alpha=True, rough=.7), .003)
    strap = mat("strap", "#ead9b4", .6); mark = mat("strapm", "#7d4a2c", .7)
    for i in (-1, 1):
        at = lambda u, v, i=i: (i * (.004 + .08 * v ** .9) + (u - .5) * .026, 1.165 + v * .315)
        drape(2, 30, at, strap, .007, .003)
        for k in range(9): drape(1, 2, lambda u, v, k=k, at=at: at(.2 + u * .6, .06 + k * .105 + v * .035), mark, .0088)
        limb([(i * .083, -.085, 1.482, .009), (i * .085, -.01, 1.512, .009), (i * .05, .07, 1.505, .009)], strap)
    tube([(0, -.142, 1.17), (0, -.15, 1.135)], .005, alu2, smooth=False); slab(.1, .128, .008, .006, (.004, -.152, 1.07), mat("card", "#f3f2ee", .4, coat=.3), .002, (86, 0, 3))
    for k, c in enumerate(("#ff6a5a", "#f8c93c", "#37b37e", "#4f86ff")): a = rad(45 + 90 * k); cyl(.012, .004, (.004 + .013 * math.cos(a), -.157, 1.083 + .013 * math.sin(a)), mat("cd" + str(k), c, .5), .001, (90, 0, 0), 20)
    box((.055, .003, .008), (.004, -.157, 1.042), dk, 0)
    o = lathe([(.066, -.008), (.074, -.01), (.076, .004), (.068, .008)], (0, -.004, 1.492), mat("rib2", "#15161a", .95), (12, 0, 0), cap=False)
    limb([(0, .012, 1.44, .056), (0, 0, 1.58, .054)], tan)
    # both thumbs up
    for i in (-1, 1):
        e, h = Vector((i * .315, -.03, 1.155)), Vector((i * (.205 if i > 0 else .215), -.235, 1.165)); limb([(i * .305, -.015, 1.19, .05), (*e, .05), (*e.lerp(h, .55), .043), (*h, .03)], tan)
        c = h + Vector((-i * .025, -.05, .008))
        with made() as f:
            ball(1, c, tan, (.036, .048, .046), sub=4)
            for k in range(4): z = c.z + .032 - k * .0215; limb([(c.x + i * .022, c.y - .03, z, .0125), (c.x - i * .008, c.y - .052, z, .0135), (c.x - i * .034, c.y - .036, z - .002, .012), (c.x - i * .034, c.y - .008, z - .003, .0105)], tan)
            limb([(c.x + i * .012, c.y + .004, c.z + .03, .018), (c.x + i * .008, c.y - .012, c.z + .064, .0155), (c.x + i * .014, c.y - .008, c.z + .096, .0135)], tan)
        fuse(f.objs, tan, .0045, 3)
        w = e.lerp(h, .8); d = (h - e).normalized(); b = lathe([(.036, -.012), (.041, -.012), (.041, .012), (.036, .012)], w, dk if i > 0 else mat("wrist", "#dfe6f5", .6), cap=False); b.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
        if i > 0: o = cyl(.024, .014, w + Vector((.03, -.028, .012)), dk, .003, n=32); o.rotation_euler = Vector((.7, -.65, .3)).to_track_quat("Z", "Y").to_euler(); o = cyl(.02, .015, w + Vector((.031, -.029, .0125)), mat("dial", "#2b3950", .15, coat=1), .002, n=32); o.rotation_euler = Vector((.7, -.65, .3)).to_track_quat("Z", "Y").to_euler()

    # the head
    with made() as g:
        def skull(p):
            j = max(0, -p.z); return Vector((p.x * (.31 - .085 * j * j), p.y * (.34 - .04 * j) - .035 * j * j, p.z * (.39 + .045 * j)))
        with made() as f:
            ball(1, (0, 0, 0), tan, warp=skull, sub=5)
            limb([(0, -.3, .05, .03), (0, -.345, -.04, .034), (0, -.362, -.09, .042)], tan); ball(1, (0, -.205, -.35), tan, (.1, .06, .05), sub=4)
            for i in (-1, 1): ball(.029, (i * .036, -.338, -.1), tan, sub=3); ball(1, (i * .31, .03, -.03), tan, (.045, .075, .1), (0, i * 8, i * -20), sub=4); limb([(i * .22, -.25, .09, .03), (i * .1, -.3, .1, .032)], tan); ball(1, (i * .165, -.235, -.13), tan, (.075, .06, .06), sub=4)
        fuse(f.objs, tan, .011, 7)
        for i in (-1, 1):
            ball(1, (i * .335, .012, -.03), mat("ear", "#a26a4b", .5), (.016, .036, .055), (0, i * 8, i * -20), sub=3)
            ball(1, (i * .13, -.29, -.002), mat("white", "#e9e2da", .3), (.05, .03, .021), sub=4); ball(1, (i * .13, -.309, -.003), mat("iris", "#1a0e0a", .12, coat=1), (.026, .02, .023), sub=3)
            limb([(i * .186, -.275, .01, .013), (i * .13, -.308, .024, .018), (i * .074, -.303, .008, .012)], tan)
            limb([(i * .225, -.255, .118, .014), (i * .15, -.3, .14, .023), (i * .065, -.322, .12, .018)], hr)
            cx = [(i * .143 + .115 * math.copysign(abs(math.cos(rad(a))) ** .5, math.cos(rad(a))), math.sin(rad(a))) for a in range(0, 360, 12)]
            tube([(x, -.35 + .055 * (abs(x) / .26) ** 2, -.004 + .08 * math.copysign(abs(q) ** .6, q)) for x, q in cx], .0165, dk, True); limb([(i * .256, -.3, .04, .014), (i * .315, -.12, .04, .012), (i * .33, .05, .03, .011)], dk)
        tube([(-.04, -.35, .02), (0, -.362, .034), (.04, -.35, .02)], .015, dk)
        limb([(-.098, -.268, -.195, .008), (-.045, -.308, -.21, .017), (.045, -.308, -.21, .017), (.098, -.268, -.195, .008)], lip); limb([(-.07, -.28, -.215, .01), (0, -.312, -.236, .023), (.07, -.28, -.215, .01)], lip)
        # thick black hair, brushed forward, falling over the forehead to one side
        ball(1, (0, .05, .11), hr, warp=lambda p: Vector((p.x * .335, p.y * .335, p.z * .37)) * (1 + .04 * noise.noise(p * 6)), sub=5)
        def lock(o, d, n, sway, t, drop=.5):
            u = d.orthogonal().normalized(); u.rotate(Matrix.Rotation(random.uniform(0, 6.3), 3, d)); v = d.cross(u); a0 = random.uniform(0, 6.3); w = random.uniform(1.4, 2.6); N = 7
            P = [o + d * n * k / N + Vector((0, 0, -drop * n)) * (k / N) ** 2 + (u * math.cos(a0 + w * k / N) + v * math.sin(a0 + w * k / N) - u * math.cos(a0) - v * math.sin(a0)) * sway for k in range(N + 1)]
            c = tube(P, 1, hr); c.data.bevel_resolution = 2; c.data.resolution_u = 4
            for q, k in zip(c.data.splines[0].points, range(N + 1)): q.radius = t * (1 - (k / N) ** 2.4) + .0015
        for k in range(560):
            z = 1 - k / 560 * 1.02; a = k * 137.508; h = math.sqrt(max(0, 1 - z * z)); d = Vector((h * math.cos(rad(a)), h * math.sin(rad(a)), z))
            if d.z < .5 and d.y < -.3: continue
            top = min(1, max(0, (d.z - .02) / .5)); o = Vector((d.x * .315, .045 + d.y * .32, .12 + d.z * .35))
            e = (d * .75 + Vector((random.uniform(-.35, .35) - .2 * top, random.uniform(-.3, .3) - .6 * top, random.uniform(-.1, .2) - .5 * (1 - top)))).normalized()
            lock(o, e, random.uniform(.8, 1.2) * (.09 + .15 * top), .01 + .014 * top, .015 + .009 * top, .3 + .4 * (1 - top))
        for k in range(150):
            row = k // 30; x = -.29 + .58 * (k % 30) / 29 + random.uniform(-.015, .015); o = Vector((x, -.13 - .035 * row - .07 * (1 - (x / .32) ** 2), .45 - row * .042 - .5 * abs(x) ** 2))
            lock(o, Vector((x * .5 - .3 + random.uniform(-.2, .2), -.72, -.08 + random.uniform(-.2, .2))).normalized(), random.uniform(.15, .24), random.uniform(.015, .03), random.uniform(.016, .023), random.uniform(.55, .95))
    group(g.objs, (.0, -.022, 1.685), (4, -3, 5), .375)
    group([o for o in bpy.data.objects if o not in room and o.parent is None], (.56, -.22, 0), (0, 0, -7), 1.06)
    return dict(view=(.1, -1, .16), aspect=224 / 210, key=.6, world=.6, lens=80, fit=.985)


def jio():
    """The Jio campus: two glass towers behind the beige hall with the blue disc."""
    road = mat("road", "#7d868c", .55, vary=.08); rim = mat("rim", "#0b0d11", .28, coat=.5); bg = mat("beige", "#d9b88f", .62); lid = mat("lid", "#dbcab8", .6); step = mat("step", "#a89880", .7)
    line = mat("mull", "#8c9ba1", .5, .2); cap = mat("cap", "#91a2ab", .38, .35); deck = mat("deck", "#5c7185", .45, .2); fan = mat("fan", "#15242c", .4); unit = mat("unit", "#c2cbca", .45)
    front = [mat(f"gfront{k}", c, .42, .45) for k, c in enumerate(("#86a7aa", "#6f969c", "#4f7f8a", "#3b6c7b", "#2f5d70"))]; side = mat("gside", "#356a8a", .36, .5); wing = mat("gwing", "#3d647b", .4, .4); night = mat("night", "#0a1f27", .15, .3)
    warm, cool = mat("warm", "#ffcf9e", .4, emit=1.7), mat("cool", "#e9f2ff", .4, emit=1.7)
    slab(4.5, 3.5, .1, .16, (0, 0, -.08), road, .02); slab(4.56, 3.56, .12, .22, (0, 0, -.2), rim, .06)
    def tower(x, y, w, d, h, s, lit):
        """s: which end the solid wing stands on. lit: {(column, floor from the top): material}"""
        n = round(h / .172); fh = h / n; ww = .4; bx = x + s * -ww / 2; bw = w - ww
        box((bw - .02, d - .02, h), (bx, y, h / 2), night, 0)
        def face(cols, width, at, m, turn, lights=()):
            for c in range(cols):
                for r in range(n):
                    u = (c + .5) / cols * width - width / 2; g = m[min(4, r * 6 // n)] if isinstance(m, list) else m; k = lights.get((c, r), g) if lights else g; px, py = at(u)
                    o = box((width / cols - .012, .03, fh - .014), (px, py, h - (r + .5) * fh), k, 0, (0, 0, turn))
                    for q in o.data.polygons: q.use_smooth = False
                    if k is g: o.rotation_euler.x += random.uniform(-.006, .006); o.rotation_euler.z += random.uniform(-.006, .006)
            for c in range(cols + 1): u = c / cols * width - width / 2; px, py = at(u); box((.014 if cols < 7 else .008, .05, h), (px, py, h / 2), line, 0, (0, 0, turn))
        fr = .0
        face(6, bw, lambda u: (bx + u, y - d / 2), front, 0, lit); face(6, bw, lambda u: (bx - u, y + d / 2), front, 180, {(5 - c, (r * 5 + 3) % n): m for (c, r), m in lit.items()})
        face(9, d, lambda u: (bx - s * bw / 2, y + u), side, 90)
        for r in range(n + 1): box((bw + .035, d + .035, .012), (bx, y, r * fh), line, 0)
        # the solid wing, a little taller
        wx = x + s * (w / 2 - ww / 2); hh = h + .2; box((ww, d + .1, hh), (wx, y, hh / 2), wing, .004)
        for r in range(1, n + 2): box((ww + .03, d + .13, .012), (wx, y, r * fh), line, 0)
        for c in range(9): box((.02, .012, hh), (wx + s * ww / 2, y - d / 2 + (c + .5) * d / 9, hh / 2), line, 0)
        box((ww + .03, d + .13, .03), (wx, y, hh + .01), cap, .004)
        box((bw - .1, d - .08, .13), (bx - s * .0, y, h + .06), deck, .02)
        for k in range(4):
            ux = bx - bw / 2 + .2 + k * (bw - .4) / 3; box((.17, .5, .13), (ux, y + .1, h + .18), unit, .02)
            for q in (-1, 1): cyl(.062, .02, (ux, y + .1 + q * .125, h + .248), fan, .004, n=24)
    W, C, N = warm, cool, night
    tower(-1.0, .72, 1.42, 1.0, 3.2, -1, {(2, 1): N, (3, 2): C, (5, 2): C, (0, 5): W, (2, 5): C, (3, 5): W, (2, 6): C, (3, 8): C, (4, 14): N, (1, 15): N})
    tower(1.08, .8, 1.42, 1.0, 2.62, 1, {(0, 2): C, (3, 2): N, (4, 2): C, (1, 4): W, (3, 4): W, (5, 4): C, (4, 5): N, (0, 6): C, (1, 6): N, (1, 7): C, (4, 10): N, (5, 10): N, (2, 11): W, (1, 11): N})
    # the hall: a long roof that bows down toward the right
    L, R, fy, by = -1.98, 1.72, -.95, -.12; top = lambda x: .98 + .1 * math.cos((x - L) / (R - L) * math.pi * .62) - .16 * ((x - L) / (R - L)) ** 2; xs = [L + (R - L) * i / 24 for i in range(25)]
    pts = [(L, 0)] + [(x, top(x)) for x in xs] + [(R, 0)]
    prism(pts, by - fy, (0, (fy + by) / 2, 0), bg, .01, (90, 0, 0)); over = [(x, top(x) + .035) for x in xs] + [(x, top(x) - .03) for x in reversed(xs)]; over[0] = (L - .03, over[0][1]); over[24] = (R + .03, over[24][1]); prism(over, by - fy + .1, (0, (fy + by) / 2, 0), lid, .012, (90, 0, 0))
    box((.02, by - fy - .16, .12), (R + .005, (fy + by) / 2, .62), lid, .004)
    gl = mat("lobby", "#0b1a1d", .1, .3, coat=.6)
    box((1.98, .04, .74), (-.22, fy - .005, .38), gl, .003)
    for k in range(12): box((.012, .02, .72), (-1.14 + k * .167, fy - .03, .38), mat("rod", "#6f7f80", .35, .6), 0)
    for x in (-1.22, -.72, -.22, .28, .78): cyl(.04, .78, (x, fy - .06, .39), bg, .006, n=24)
    prism([(-.86, 0), (.44, 0), (.4, .34), (-.9, .34)], .035, (0, fy - .44, .52), dark(), .006, (6, 0, 0))
    for x in (-.8, -.42, 0, .36):
        tube([(x, fy - .4, .54), (x + .1, fy - .03, .84)], .009, cap, smooth=False); ball(.02, (x, fy - .36, .488), mat("dl", "#ffd9a8", .4, emit=9), sub=2)
    for k in range(3): box((1.32 - k * .06, .56 - k * .13, .055), (-.2, fy - .34 + k * .05, .03 + k * .055), step, .008)
    disc = (1.32, fy - .05, .56); cyl(.27, .09, disc, mat("blue", "#0b3fae", .35, coat=.4), .02, (90, 0, 0)); text("Jio", .27, (disc[0], disc[1] - .05, disc[2]), mat("wht", "#ffffff", .4, emit=.35), depth=.012, font="/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf")
    # planting
    g1, g2, g3 = mat("leaf1", "#5f8a2c", .65, sss=.05, vary=.25), mat("leaf2", "#9db52b", .6, sss=.05, vary=.2), mat("leaf3", "#3f6a22", .7, vary=.25); bark = mat("bark", "#6b4128", .85)
    for x0, x1, y in ((-1.98, -.98, -1.34), (.6, 1.7, -1.34)):
        box((x1 - x0, .26, .12), ((x0 + x1) / 2, y, .06), bg, .012)
        for k in range(26): ball(random.uniform(.05, .088), (random.uniform(x0 + .06, x1 - .06), y + random.uniform(-.09, .09), .15 + random.uniform(0, .05)), random.choice((g1, g1, g2, g3)), (1, 1, .9), sub=3)
    for x, y, s in ((2.02, -.92, 1), (2.06, -.5, 1.05), (2.06, -.08, 1.1), (2.06, .36, 1.15), (-2.08, -.55, .95), (-2.08, -.1, 1.1), (-1.6, 1.52, 1), (-.5, 1.52, .9), (.6, 1.55, 1), (1.7, 1.52, 1.05)):
        cyl(.022 * s, .3 * s, (x, y, .15 * s), bark, .003, n=12)
        for dx, dy, dz, r, m in ((-.05, -.03, .36, .11, g2), (.06, .02, .37, .115, g1), (0, .04, .47, .11, g1), (.01, -.06, .42, .09, g2), (-.03, .05, .4, .1, g3)): ball(r * s, (x + dx * s, y + dy * s, dz * s), m, (1, 1, 1.05), sub=3)
    return dict(view=(.4, -1, .37), aspect=1, key=.72, world=.6, lens=75, fit=.99)


# name: (builder, frame width)
ALL = dict(camera=(camera, 224), disks=(disks, 224), mail=(mail, 224), delhi=(delhi, 224), toolbox=(toolbox, 224),
           ovi=(ovi, 320), hirex=(hirex, 320), jio=(jio, 320), codecell=(codecell, 320), mango=(crate_scene, 320), campus=(campus, 320),
           pickup=(pickup, 480), whynot=(whynot, 360),
           bench=(bench, 240), cafe=(cafe, 240), dinner=(dinner, 240), mountain=(mountain, 240), badge=(badge, 240), codepass=(codepass, 240), eth=(eth, 240), neon=(neon, 240), mic=(mic, 240), indiagate=(indiagate, 240))

if __name__ == "__main__":
    out, frames, scale, *names = sys.argv[sys.argv.index("--") + 1:]
    for n in names or ALL:
        reset(); fn, w = ALL[n]
        try: o = fn()
        except Exception as e:
            import traceback; traceback.print_exc(); print("FAILED", n); continue
        turn = group([x for x in bpy.data.objects])
        aspect = o.setdefault("aspect", 1.25)
        stage(turn, **o); render(turn, os.path.join(out, n), round(w * float(scale)), aspect, int(frames)); print("DONE", n, flush=True)
