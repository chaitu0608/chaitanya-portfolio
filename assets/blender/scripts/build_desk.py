"""Workstation diorama for the portfolio hero.

Run headless:  Blender -b -P build_desk.py -- <out_dir> [samples] [size]
Writes desk.blend, desk.glb (web) and desk-poster.png (Cycles still, transparent).
Units are metres; front of the desk faces -Y, the chair sits at -Y.
"""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/desk"
SAMPLES = int(argv[1]) if len(argv) > 1 else 64
SIZE = int(argv[2]) if len(argv) > 2 else 1000
RENDER = SAMPLES > 0
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
coll = scene.collection

# ------------------------------------------------------------------ materials
def principled(m):
    return next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")

def setin(bsdf, name, value):
    if name in bsdf.inputs:
        bsdf.inputs[name].default_value = value

def mat(name, color, rough=0.5, metal=0.0, coat=0.0, emit=None, strength=0.0, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = principled(m)
    setin(b, "Base Color", (*color, 1))
    setin(b, "Roughness", rough)
    setin(b, "Metallic", metal)
    setin(b, "Coat Weight", coat)
    setin(b, "Coat Roughness", 0.3)
    setin(b, "Sheen Weight", sheen)
    if emit:
        setin(b, "Emission Color", (*emit, 1))
        setin(b, "Emission Strength", strength)
    return m

def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def grain(m, scale=180.0, lo=-0.08, hi=0.08, bump=0.0, stretch=None):
    """Noise-driven roughness variation (and optional brushed stretch / micro bump)."""
    nt = m.node_tree
    b = principled(m)
    base = b.inputs["Roughness"].default_value
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    if stretch:
        mp.inputs["Scale"].default_value = stretch
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = 8
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = base + lo
    mr.inputs["To Max"].default_value = base + hi
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
    nt.links.new(nz.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
    if bump:
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = 0.0004
        nt.links.new(nz.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m

M = {
    "plinth": mat("plinth", srgb("#121315"), 0.5, coat=0.3),
    "desk": mat("desk_top", srgb("#6b4126"), 0.48, coat=0.22),
    "steel": mat("steel", srgb("#e7e2d8"), 0.42),  # warm white powder coat
    "alu": mat("aluminium", srgb("#c9ccd1"), 0.22, metal=1.0),
    "black": mat("black_plastic", srgb("#141518"), 0.45),
    "bezel": mat("bezel", srgb("#0c0d0f"), 0.3, coat=0.4),
    "keys": mat("keycaps", srgb("#ece4d1"), 0.5),
    "keys_mod": mat("keycaps_mod", srgb("#8e897e"), 0.5),
    "keys_accent": mat("keycaps_accent", srgb("#ff5b3a"), 0.45),
    "kbbase": mat("keyboard_base", srgb("#b9bdc4"), 0.3, metal=1.0),
    "mat": mat("desk_mat", srgb("#1d3b2d"), 0.92, sheen=0.1),
    "mouse": mat("mouse", srgb("#ece4d1"), 0.35, coat=0.3),
    "led": mat("led_strip", (1, 0.55, 0.25), 0.5, emit=(1.0, 0.62, 0.32), strength=26),
    "screen": mat("screen", srgb("#07100c"), 0.12, coat=0.45, emit=srgb("#08160f"), strength=1.0),
    "green": mat("screen_text", (0.1, 1, 0.45), 0.5, emit=(0.18, 1.0, 0.5), strength=6),
    "lanyard": mat("lanyard", srgb("#1f8f63"), 0.8, sheen=0.15),
    "card": mat("id_card", srgb("#f2f2ef"), 0.35, coat=0.5),
    "photo": mat("id_photo", srgb("#3a3f46"), 0.5),
    "chrome": mat("chrome", srgb("#e4e6ea"), 0.12, metal=1.0),
    "rubber": mat("rubber", srgb("#0e0f10"), 0.8),
    "fabric": mat("chair_fabric", srgb("#2741c4"), 0.88),
    "ceramic": mat("ceramic", srgb("#ff5b3a"), 0.22, coat=0.6),
    "coffee": mat("coffee", srgb("#2a1408"), 0.08, coat=1.0),
    "terracotta": mat("terracotta", srgb("#c4673f"), 0.82),
    "soil": mat("soil", srgb("#2b1d14"), 0.95),
    "leaf": mat("leaf", srgb("#3f8a4f"), 0.5, coat=0.15),
    "leaf_edge": mat("leaf_edge", srgb("#c9c46a"), 0.55),
    "book_a": mat("book_cobalt", srgb("#2741c4"), 0.6),
    "book_b": mat("book_cream", srgb("#ece4d1"), 0.7),
    "pages": mat("pages", srgb("#f4f0e6"), 0.9),
    "bar_led": mat("bar_led", (1, 0.85, 0.7), 0.4, emit=(1.0, 0.82, 0.62), strength=30),
    "polish": mat("polished_alu", srgb("#d6d8dc"), 0.12, metal=1.0),
    "seat": mat("chair_seat", srgb("#1a1b20"), 0.85, sheen=0.12),
    "lumbar": mat("chair_lumbar", srgb("#ff5b3a"), 0.6),
}

# Woven mesh for the chair back: a texture with real holes (alpha).
def lattice_image(n=256):
    img = bpy.data.images.new("chair_mesh_weave", n, n, alpha=True)
    y, x = np.mgrid[0:n, 0:n] / n
    a = np.abs(((x + y) * 30) % 1 - 0.5) < 0.2
    b = np.abs(((x - y) * 30) % 1 - 0.5) < 0.2
    alpha = np.where(a | b, 1.0, 0.0)
    px = np.zeros((n, n, 4), np.float32)
    px[..., :3] = (0.022, 0.024, 0.03)  # graphite weave
    px[..., 3] = alpha
    img.pixels.foreach_set(px.ravel())
    img.pack()
    return img

def mesh_material():
    m = bpy.data.materials.new("chair_mesh")
    m.use_nodes = True
    nt = m.node_tree
    b = principled(m)
    setin(b, "Roughness", 0.7)
    setin(b, "Sheen Weight", 0.4)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = lattice_image()
    nt.links.new(tex.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(tex.outputs["Alpha"], b.inputs["Alpha"])
    try:
        m.surface_render_method = "DITHERED"
    except Exception:
        pass
    try:
        m.blend_method = "CLIP"
    except Exception:
        pass
    m.use_backface_culling = False
    return m

M["weave"] = mesh_material()
grain(M["plinth"], 140, -0.06, 0.08, bump=0.05)
grain(M["desk"], 220, -0.07, 0.07, bump=0.04)


def walnut(m):
    """Streaked walnut grain into Base Color (baked to a texture in pass 2)."""
    nt = m.node_tree
    b = principled(m)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.6, 38.0, 1.6)  # long grain along the desk's width
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 2.4
    nz.inputs["Detail"].default_value = 12
    nz.inputs["Distortion"].default_value = 0.6
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.36
    ramp.color_ramp.elements[0].color = (*srgb("#3e2313"), 1)
    ramp.color_ramp.elements[1].position = 0.7
    ramp.color_ramp.elements[1].color = (*srgb("#8a5833"), 1)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
    nt.links.new(nz.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])


walnut(M["desk"])
grain(M["mat"], 600, -0.04, 0.04, bump=0.15)
grain(M["steel"], 160, -0.05, 0.05, bump=0.03)  # powder-coat orange peel
grain(M["alu"], 90, -0.05, 0.06, stretch=(60, 1, 1))
setin(principled(M["alu"]), "Anisotropic", 0.55)
for k in ("fabric", "lanyard", "mat"):
    b = principled(M[k])
    setin(b, "Sheen Tint", (0.25, 0.25, 0.25, 1))

# ------------------------------------------------------------------ helpers
def obj_from_bm(name, bm, material, parent=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    o.data.materials.append(material)
    if parent:
        o.parent = parent
    return o

def bevel(o, width, seg=3, angle=40):
    if width <= 0:
        return o
    m = o.modifiers.new("bevel", "BEVEL")
    m.width = width
    m.segments = seg
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(angle)
    m.harden_normals = True
    return o

def box(name, size, loc, material, bev=0.0, seg=3, rot=(0, 0, 0), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    o = obj_from_bm(name, bm, material, parent)
    o.location = loc
    o.rotation_euler = rot
    return bevel(o, bev, seg)

def bar(name, p1, p2, w, d, material, bev=0.004, parent=None, up=Vector((0, 0, 1))):
    p1, p2 = Vector(p1), Vector(p2)
    v = p2 - p1
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((w, d, v.length)), verts=bm.verts)
    o = obj_from_bm(name, bm, material, parent)
    o.location = (p1 + p2) / 2
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = up.rotation_difference(v.normalized())
    return bevel(o, bev, 2)

def cyl(name, r, h, loc, material, seg=40, rot=(0, 0, 0), r2=None, bev=0.0, parent=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg,
                          radius1=r, radius2=r if r2 is None else r2, depth=h)
    o = obj_from_bm(name, bm, material, parent)
    o.location = loc
    o.rotation_euler = rot
    return bevel(o, bev, 2, 30)

def tube_curve(name, pts, radius, material, parent=None, flat=None, closed=False):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (*q, 1)
    sp.use_cyclic_u = closed
    if flat:
        cu.extrude = flat
        cu.bevel_depth = 0
    else:
        cu.bevel_depth = radius
        cu.bevel_resolution = 4
    cu.use_fill_caps = True
    o = bpy.data.objects.new(name, cu)
    coll.objects.link(o)
    o.data.materials.append(material)
    if parent:
        o.parent = parent
    return o

def smooth_path(pts, n=8, closed=False):
    """Catmull-Rom through pts."""
    P = [Vector(p) for p in pts]
    out = []
    count = len(P) if closed else len(P) - 1
    for i in range(count):
        p0 = P[(i - 1) % len(P)] if closed else P[max(i - 1, 0)]
        p1 = P[i % len(P)]
        p2 = P[(i + 1) % len(P)]
        p3 = P[(i + 2) % len(P)] if closed else P[min(i + 2, len(P) - 1)]
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    if not closed:
        out.append(P[-1])
    return [tuple(v) for v in out]

def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    coll.objects.link(e)
    e.location = loc
    if parent:
        e.parent = parent
    return e

# ------------------------------------------------------------------ plinth
PL = 1.95
plinth = box("plinth", (PL, PL, 0.16), (0, 0, -0.08), M["plinth"])
pm = plinth.modifiers["bevel"] if "bevel" in plinth.modifiers else plinth.modifiers.new("bevel", "BEVEL")
pm.width, pm.segments, pm.limit_method = 0.045, 1, "ANGLE"  # 45-degree chamfer
rim = plinth.modifiers.new("rim", "BEVEL")  # satin highlight on the chamfer edges
rim.width, rim.segments, rim.limit_method = 0.004, 2, "ANGLE"

# ------------------------------------------------------------------ desk
desk = empty("desk", (0, 0.18, 0))
DW, DD, DH, DT = 1.42, 0.7, 0.745, 0.028
box("desk_top", (DW, DD, DT), (0, 0, DH - DT / 2), M["desk"], bev=0.01, seg=4, parent=desk)
# Underside apron (keeps the top looking thick from below)
box("desk_apron", (DW - 0.12, DD - 0.14, 0.03), (0, 0, DH - DT - 0.015), M["black"], bev=0.003, parent=desk)
# Warm LED strip on the front and right edges, tucked under the lip
box("led_strip", (DW - 0.06, 0.006, 0.004), (0, -DD / 2 + 0.012, DH - DT - 0.004), M["led"], parent=desk)
box("led_strip_side", (0.006, DD - 0.06, 0.004), (DW / 2 - 0.012, 0, DH - DT - 0.004), M["led"], parent=desk)

# Trapezoid steel frames
for side in (-1, 1):
    x = side * (DW / 2 - 0.1)
    top_f, top_b = Vector((x, -0.26, DH - DT - 0.03)), Vector((x, 0.26, DH - DT - 0.03))
    bot_f, bot_b = Vector((x, -0.33, 0.012)), Vector((x, 0.33, 0.012))
    bar(f"leg_top_{side}", top_f + Vector((0, -0.02, 0)), top_b + Vector((0, 0.02, 0)), 0.045, 0.026, M["steel"], parent=desk, up=Vector((0, 0, 1)))
    bar(f"leg_front_{side}", top_f, bot_f, 0.045, 0.026, M["steel"], parent=desk)
    bar(f"leg_back_{side}", top_b, bot_b, 0.045, 0.026, M["steel"], parent=desk)
    bar(f"leg_foot_{side}", bot_f + Vector((0, -0.01, 0)), bot_b + Vector((0, 0.01, 0)), 0.045, 0.026, M["steel"], parent=desk)
    for y in (-0.33, 0.33):
        cyl(f"leveler_{side}_{y}", 0.012, 0.006, (x, y, 0.003), M["rubber"], seg=16, parent=desk)
# Cross beam
bar("leg_beam", (-(DW / 2 - 0.1), 0.2, DH - 0.2), ((DW / 2 - 0.1), 0.2, DH - 0.2), 0.03, 0.03, M["steel"], parent=desk)

T = DH  # desk surface height (desk-local)

# Desk mat
box("desk_mat", (0.86, 0.34, 0.003), (-0.06, -0.08, T + 0.0015), M["mat"], bev=0.0012, seg=2, parent=desk)

# Keyboard: aluminium base + every keycap
kb_root = empty("keyboard", (-0.1, -0.09, T + 0.003), desk)
kb_root.scale = (1.22, 1.22, 1.22)
KB = Vector((0, 0, 0))
box("keyboard_base", (0.355, 0.125, 0.016), KB + Vector((0, 0, 0.008)), M["kbbase"], bev=0.004, seg=3, parent=kb_root)
bm = bmesh.new()
bm_mod = bmesh.new()
bm_acc = bmesh.new()
U = 0.0191
rows = [
    [1] * 15 + [1],
    [1.5] + [1] * 12 + [1.5, 1],
    [1.75] + [1] * 11 + [2.25, 1],
    [2.25] + [1] * 10 + [1.75, 1, 1],
    [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1],
]
y0 = 0.045
for r, row in enumerate(rows):
    x = -0.1675
    for w in row:
        cx = x + w * U / 2
        cap = bmesh.new()
        bmesh.ops.create_cube(cap, size=1.0)
        bmesh.ops.scale(cap, vec=Vector((w * U - 0.0026, U - 0.0026, 0.0085)), verts=cap.verts)
        # Taper the top of the cap
        for v in cap.verts:
            if v.co.z > 0:
                v.co.x *= 0.86 if w == 1 else 0.96
                v.co.y *= 0.82
        bmesh.ops.translate(cap, vec=Vector((cx, y0 - r * U + (0.0015 * r), 0.0195 + 0.0012 * (4 - r))), verts=cap.verts)
        tmp = bpy.data.meshes.new("tmp")
        cap.to_mesh(tmp)
        cap.free()
        # Retro two-tone: cream alphas, warm-grey modifiers, coral Esc and Enter.
        accent = (r == 0 and x < -0.16) or (r == 2 and w == 2.25)
        modifier = not accent and (w != 1 or (r == 0 and x > 0.1) or row is rows[-1] and w != 6.25)
        (bm_acc if accent else bm_mod if modifier else bm).from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
        x += w * U
keys = obj_from_bm("keyboard_keys", bm, M["keys"], kb_root)
keys.location = KB
bevel(keys, 0.0012, 2, 30)
# The coloured caps ride with the alphas so a key press moves them together.
for nm, b_, mt in (("keyboard_mods", bm_mod, M["keys_mod"]), ("keyboard_accents", bm_acc, M["keys_accent"])):
    o = obj_from_bm(nm, b_, mt, keys)
    bevel(o, 0.0012, 2, 30)

# Mouse
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=1)
for v in bm.verts:
    v.co.x *= 0.031
    v.co.y *= 0.058 * (1.0 - 0.12 * max(0, v.co.y))
    v.co.z = max(v.co.z, -0.15) * 0.024
mouse = obj_from_bm("mouse", bm, M["mouse"], desk)
mouse.location = (0.25, -0.1, T + 0.0035)
mouse.scale = (1.2, 1.2, 1.2)
mouse.rotation_euler = (0, 0, math.radians(-8))

# Mug: coral glazed ceramic with coffee in it
mug = empty("mug", (-0.6, -0.06, T), desk)
cyl("mug_body", 0.038, 0.092, (0, 0, 0.046), M["ceramic"], seg=40, bev=0.004, parent=mug)
cyl("mug_coffee", 0.033, 0.002, (0, 0, 0.082), M["coffee"], seg=32, parent=mug)
tube_curve("mug_handle", [(0.034, 0, 0.072), (0.058, 0, 0.068), (0.064, 0, 0.046), (0.056, 0, 0.026), (0.034, 0, 0.022)], 0.0055, M["ceramic"], parent=mug)

# Snake plant in a terracotta pot, back left
plant = empty("plant", (-0.56, 0.22, T), desk)
cyl("plant_pot", 0.047, 0.1, (0, 0, 0.05), M["terracotta"], seg=32, r2=0.06, bev=0.004, parent=plant)
cyl("plant_soil", 0.055, 0.004, (0, 0, 0.094), M["soil"], seg=28, parent=plant)
import random as _r
_r.seed(7)
def leaf(name, angle, lean, height, width, parent):
    """A snake-plant blade: a tapered strip that bows outward, with a
    slight keel and twist. Thin solid so it lights from both sides."""
    bm = bmesh.new()
    n = 10
    rows = []
    for k in range(n + 1):
        t = k / n
        w = width * (1 - t) ** 0.55 * (0.75 + 0.25 * math.sin(math.pi * min(1, t * 1.3)))
        r = lean * t * t
        z = height * t
        tw = 0.5 * t
        ca, sa = math.cos(angle + tw), math.sin(angle + tw)
        cx, cy = math.cos(angle) * (0.02 + r), math.sin(angle) * (0.02 + r)
        # across-blade axis is perpendicular to the lean direction
        ax, ay = -sa, ca
        keel = 0.004 * (1 - t)
        rows.append([
            bm.verts.new((cx - ax * w / 2, cy - ay * w / 2, z)),
            bm.verts.new((cx + math.cos(angle) * keel, cy + math.sin(angle) * keel, z)),
            bm.verts.new((cx + ax * w / 2, cy + ay * w / 2, z)),
        ])
    for k in range(n):
        for j in range(2):
            bm.faces.new((rows[k][j], rows[k][j + 1], rows[k + 1][j + 1], rows[k + 1][j]))
    o = obj_from_bm(name, bm, M["leaf"], parent)
    o.location.z = 0.094
    sol = o.modifiers.new("thick", "SOLIDIFY")
    sol.thickness = 0.0016
    o.data.materials.append(M["leaf_edge"])
    sol.material_offset_rim = 1
    for poly in o.data.polygons:
        poly.use_smooth = True
    return o


for i in range(11):
    a = i * 2.39996
    leaf(f"plant_leaf_{i}", a, 0.03 + _r.random() * 0.05, 0.2 + _r.random() * 0.17, 0.036 - i * 0.0012, plant)

# Two books stacked at the back right
books = empty("books", (0.55, 0.2, T), desk)
books.rotation_euler = (0, 0, math.radians(-18))
box("book_0", (0.17, 0.12, 0.026), (0, 0, 0.013), M["book_a"], bev=0.002, parent=books)
box("book_0_pages", (0.163, 0.112, 0.02), (0.005, 0, 0.013), M["pages"], parent=books)
box("book_1", (0.15, 0.105, 0.022), (0.005, 0.004, 0.037), M["book_b"], bev=0.002, rot=(0, 0, math.radians(9)), parent=books)
box("book_1_pages", (0.143, 0.097, 0.017), (0.009, 0.004, 0.037), M["pages"], rot=(0, 0, math.radians(9)), parent=books)

# Monitor: a thin 27-inch panel on a flat aluminium foot, a light bar on top.
mon = empty("monitor", (0.08, 0.17, T), desk)
box("monitor_base", (0.23, 0.16, 0.006), (0, 0.01, 0.003), M["alu"], bev=0.0025, seg=3, parent=mon)
box("monitor_neck", (0.06, 0.009, 0.36), (0, 0.06, 0.18), M["alu"], bev=0.003, seg=3, parent=mon, rot=(math.radians(-8), 0, 0))
box("monitor_hinge", (0.08, 0.02, 0.03), (0, 0.035, 0.33), M["alu"], bev=0.006, seg=3, parent=mon)
PW, PH = 0.62, 0.36
panel_c = Vector((0, -0.004, 0.35))
box("monitor_back", (PW, 0.012, PH), panel_c + Vector((0, 0.008, 0)), M["alu"], bev=0.006, seg=4, parent=mon)
box("monitor_bezel", (PW - 0.004, 0.004, PH - 0.004), panel_c, M["bezel"], bev=0.002, seg=2, parent=mon)
scr = box("screen", (PW - 0.016, 0.001, PH - 0.016), panel_c + Vector((0, -0.0022, 0.0)), M["screen"], parent=mon)
cyl("monitor_cam", 0.0022, 0.001, panel_c + Vector((0, -0.0025, PH / 2 - 0.004)), M["bezel"], seg=12, rot=(math.radians(90), 0, 0), parent=mon)
# Light bar clipped over the top edge, glowing down onto the keys.
lb = empty("light_bar", panel_c + Vector((0, -0.004, PH / 2 + 0.014)), mon)
cyl("light_bar_body", 0.0095, 0.44, (0, 0, 0), M["black"], seg=24, rot=(0, math.pi / 2, 0), bev=0.002, parent=lb)
box("light_bar_led", (0.42, 0.006, 0.002), (0, -0.004, -0.0085), M["bar_led"], parent=lb)
box("light_bar_clip", (0.04, 0.03, 0.03), (0, 0.016, -0.008), M["black"], bev=0.004, parent=lb)

# Power cable: out of the monitor back, down the neck, through a grommet
cyl("desk_grommet", 0.022, 0.004, (0.08, 0.17 + 0.12, T + 0.001), M["alu"], seg=24, parent=desk)
cable = smooth_path([(0.0, 0.05, 0.27), (0.0, 0.075, 0.2), (0.0, 0.09, 0.08), (0.0, 0.11, 0.015), (0.0, 0.12, 0.0), (0.0, 0.12, -0.05)], 8)
tube_curve("monitor_cable", cable, 0.0035, M["rubber"], parent=mon)
# Poster-only terminal text (the site paints the screen live)
bpy.ops.object.text_add()
txt = bpy.context.object
txt.name = "poster_text"
txt.data.body = "whoami"
txt.data.size = 0.05
txt.data.materials.append(M["green"])
txt.parent = mon
txt.location = panel_c + Vector((-PW / 2 + 0.04, -0.0045, PH / 2 - 0.08))
txt.rotation_euler = (math.radians(90), 0, 0)
box("poster_cursor", (0.022, 0.001, 0.042), panel_c + Vector((-PW / 2 + 0.235, -0.0045, PH / 2 - 0.063)), M["green"], parent=mon)

# ID card + lanyard, front-right corner
card_root = empty("id_card_root", (0.47, -0.17, T), desk)
card_root.scale = (1.6, 1.6, 1.0)
card_root.rotation_euler = (0, 0, math.radians(14))
box("id_card", (0.088, 0.056, 0.0018), (0, 0, 0.0012), M["card"], bev=0.004, seg=3, parent=card_root)
box("id_photo", (0.022, 0.028, 0.0004), (-0.026, -0.002, 0.0023), M["photo"], parent=card_root)
for i, w in enumerate((0.04, 0.03, 0.035)):
    box(f"id_line_{i}", (w, 0.003, 0.0004), (0.008 + w / 2 - 0.01, 0.01 - i * 0.008, 0.0023), M["photo"], parent=card_root)
box("id_clip", (0.012, 0.018, 0.004), (0.05, 0, 0.003), M["chrome"], bev=0.0015, parent=card_root)
# Strap lies slack: a long teardrop that folds back over itself near the clip
loop = [(0.056, 0, 0.0035), (0.085, 0.012, 0.003), (0.12, 0.045, 0.0028), (0.15, 0.1, 0.0028), (0.155, 0.16, 0.0028),
        (0.12, 0.2, 0.0028), (0.07, 0.205, 0.0028), (0.035, 0.17, 0.0028), (0.045, 0.11, 0.0034), (0.068, 0.04, 0.0042), (0.062, 0.006, 0.0048)]
lan = tube_curve("lanyard", smooth_path(loop, 10), 0, M["lanyard"], parent=card_root, flat=0.0085)
lan.rotation_euler = (0, 0, 0)
lan_tw = lan.data
lan_tw.twist_mode = "Z_UP"

# ------------------------------------------------------------------ desk detail
# Small things from a long hackathon night: a lamp, a sketch of the idea, a
# phone, a bottle, a takeaway coffee, event wristbands, sticky notes, a power
# strip and two balled-up drafts. All of it sits under "props", which the
# bake folds into one mesh per material.
P = {
    "lamp": mat("lamp_body", srgb("#1b1c20"), 0.38, metal=0.6),
    "lamp_in": mat("lamp_inner", srgb("#f3e7cf"), 0.5, emit=srgb("#ffcf8a"), strength=1.5),
    "bulb": mat("lamp_bulb", (1, 0.8, 0.55), 0.3, emit=(1.0, 0.72, 0.42), strength=40),
    "paper": mat("sketch_paper", srgb("#f1ece0"), 0.92),
    "pen": mat("pen", srgb("#2741c4"), 0.35, coat=0.4),
    "phone": mat("phone", srgb("#16171b"), 0.25, coat=0.6),
    "lens": mat("phone_lens", srgb("#050507"), 0.05, coat=1.0),
    "steel": mat("bottle_steel", srgb("#b9bcc2"), 0.28, metal=1.0),
    "band": mat("bottle_band", srgb("#ffc94d"), 0.55),
    "kraft": mat("kraft", srgb("#b98a5a"), 0.85),
    "sleeve": mat("cup_sleeve", srgb("#5a3a24"), 0.9),
    "lid": mat("cup_lid", srgb("#f3f1ec"), 0.4),
    "wrist_a": mat("wristband_violet", srgb("#6b3fd0"), 0.55, sheen=0.2),
    "wrist_b": mat("wristband_cream", srgb("#efe9dc"), 0.6, sheen=0.2),
    "note_a": mat("note_butter", srgb("#ffc94d"), 0.85),
    "note_b": mat("note_coral", srgb("#ff7a5c"), 0.85),
    "strip": mat("power_strip", srgb("#ecebe7"), 0.5),
    "socket": mat("socket", srgb("#2a2b2f"), 0.7),
    "red": mat("power_led", (1, 0.1, 0.05), 0.4, emit=(1, 0.08, 0.04), strength=12),
    "crumple": mat("crumpled", srgb("#f4f1ea"), 0.95),
}
grain(P["steel"], 90, -0.05, 0.06, stretch=(1, 1, 60))
props = empty("props", (0, 0, 0), desk)

# Modern LED task lamp, back left: a weighted disc, a slim mast and a flat
# head that reaches out over the sketch, lit from a strip on its underside.
lamp = empty("lamp", (-0.36, 0.24, T), props)
cyl("lamp_base", 0.075, 0.014, (0, 0, 0.007), P["lamp"], seg=48, bev=0.005, parent=lamp)
cyl("lamp_base_ring", 0.0755, 0.002, (0, 0, 0.0005), P["steel"], seg=48, parent=lamp)
cyl("lamp_mast", 0.0065, 0.4, (0, 0, 0.214), P["lamp"], seg=20, parent=lamp)
cyl("lamp_dial", 0.012, 0.012, (0, 0, 0.02), P["steel"], seg=24, bev=0.002, parent=lamp)
cyl("lamp_elbow", 0.012, 0.03, (0, 0, 0.415), P["steel"], seg=24, rot=(0, math.pi / 2, 0), bev=0.002, parent=lamp)
head = empty("lamp_head", (0, 0, 0.415), lamp)
head.rotation_euler = (math.radians(-6), 0, 0)  # dips slightly toward the front
box("lamp_arm", (0.018, 0.3, 0.012), (0, -0.15, 0), P["lamp"], bev=0.005, seg=3, parent=head)
box("lamp_bulb", (0.012, 0.25, 0.002), (0, -0.165, -0.0068), P["bulb"], bev=0.0008, seg=1, parent=head)
box("lamp_touch", (0.008, 0.02, 0.001), (0, -0.04, 0.0065), P["steel"], parent=head)
# Poster-only warm pool under the head (the page adds its own spot light).
bpy.context.view_layer.update()
bulb_w = bpy.data.objects["lamp_bulb"].matrix_world.translation.copy()
sp = bpy.data.lights.new("lamp_spot", "AREA")
sp.energy, sp.color, sp.size = 22, (1.0, 0.74, 0.48), 0.2
spo = bpy.data.objects.new("lamp_spot", sp)
coll.objects.link(spo)
spo.location = bulb_w + Vector((0, 0, -0.012))
spo.rotation_euler = (0, 0, 0)  # area lights face -Z: straight down

# The sketch: a sheet on the mat with a pen across it. The page draws the
# ink live onto a plane over "sketch_paper".
sk = empty("sketch", (-0.42, -0.2, T + 0.003), props)
sk.rotation_euler = (0, 0, math.radians(7))
box("sketch_paper", (0.21, 0.148, 0.0006), (0, 0, 0.0003), P["paper"], parent=sk)
cyl("pen_body", 0.0048, 0.13, (0.03, -0.02, 0.0055), P["pen"], seg=16, rot=(0, math.pi / 2, math.radians(-24)), bev=0.001, parent=sk)
cyl("pen_tip", 0.0048, 0.014, (0.03 + 0.072 * math.cos(math.radians(-24)), -0.02 + 0.072 * math.sin(math.radians(-24)), 0.0055), P["steel"], seg=16, r2=0.0008, rot=(0, math.pi / 2, math.radians(-24)), parent=sk)

# Phone, face up, right of the mouse.
ph = empty("phone", (0.37, 0.0, T), props)
ph.rotation_euler = (0, 0, math.radians(-14))
box("phone_body", (0.072, 0.15, 0.008), (0, 0, 0.004), P["phone"], bev=0.006, seg=4, parent=ph)
box("phone_bump", (0.03, 0.03, 0.0016), (-0.016, 0.052, -0.0008), P["phone"], bev=0.004, seg=3, parent=ph)
cyl("phone_cam", 0.004, 0.0004, (0, 0.068, 0.0081), P["lens"], seg=16, parent=ph)

# Steel bottle with a butter band, back right of the monitor.
bt = empty("bottle", (0.44, 0.3, T), props)
cyl("bottle_body", 0.035, 0.22, (0, 0, 0.11), P["steel"], seg=40, bev=0.006, parent=bt)
cyl("bottle_band", 0.0356, 0.05, (0, 0, 0.12), P["band"], seg=40, parent=bt)
cyl("bottle_neck", 0.026, 0.02, (0, 0, 0.228), P["steel"], seg=32, r2=0.022, parent=bt)
cyl("bottle_cap", 0.024, 0.032, (0, 0, 0.252), P["lamp"], seg=32, bev=0.004, parent=bt)
tube_curve("bottle_loop", [(-0.012, 0, 0.266), (-0.01, 0, 0.282), (0.01, 0, 0.282), (0.012, 0, 0.266)], 0.003, P["lamp"], parent=bt)

# Takeaway coffee, front right.
cup = empty("cup", (0.63, -0.04, T), props)
cyl("cup_body", 0.029, 0.1, (0, 0, 0.05), P["kraft"], seg=40, r2=0.037, parent=cup)
cyl("cup_sleeve", 0.0335, 0.04, (0, 0, 0.05), P["sleeve"], seg=40, r2=0.0355, parent=cup)
cyl("cup_lid", 0.039, 0.012, (0, 0, 0.104), P["lid"], seg=40, r2=0.034, bev=0.002, parent=cup)
cyl("cup_sip", 0.006, 0.004, (0.022, 0, 0.111), P["lamp"], seg=12, parent=cup)


def band(name, loc, rz, material, parent):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.036, minor_radius=0.0045, major_segments=48, minor_segments=8)
    o = bpy.context.active_object
    o.name = name
    for c in o.users_collection:
        c.objects.unlink(o)
    coll.objects.link(o)
    o.scale = (1.0, 0.82, 0.55)
    o.location = loc
    o.rotation_euler = (0, 0, rz)
    o.data.materials.append(material)
    for poly in o.data.polygons:
        poly.use_smooth = True
    o.parent = parent
    return o


band("wristband_0", (0.24, -0.27, T + 0.003), 0.3, P["wrist_a"], props)
band("wristband_1", (0.29, -0.25, T + 0.006), -0.4, P["wrist_b"], props)

# Sticky notes beside the monitor base.
box("note_0", (0.062, 0.062, 0.0012), (0.25, 0.09, T + 0.0006), P["note_a"], rot=(0, 0, math.radians(11)), parent=props)
box("note_1", (0.062, 0.062, 0.0012), (0.28, 0.06, T + 0.0018), P["note_b"], rot=(0, 0, math.radians(-7)), parent=props)

# Power strip with a charger, back edge.
ps = empty("power", (-0.12, 0.29, T), props)
box("strip_body", (0.3, 0.052, 0.034), (0, 0, 0.017), P["strip"], bev=0.006, seg=3, parent=ps)
for i in range(4):
    cyl(f"strip_socket_{i}", 0.014, 0.002, (-0.1 + i * 0.065, 0, 0.0341), P["socket"], seg=24, parent=ps)
cyl("strip_led", 0.003, 0.002, (0.138, 0, 0.0342), P["red"], seg=12, parent=ps)
box("charger", (0.04, 0.04, 0.03), (-0.1, 0, 0.049), P["strip"], bev=0.006, seg=3, parent=ps)
tube_curve("charger_cable", smooth_path([(-0.1, -0.012, 0.064), (-0.1, -0.06, 0.07), (-0.14, -0.12, 0.004), (-0.24, -0.16, 0.003), (-0.27, -0.24, 0.003)], 8), 0.0026, P["strip"], parent=ps)
tube_curve("strip_cable", smooth_path([(-0.15, 0, 0.012), (-0.18, 0.02, 0.006), (-0.2, 0.05, 0.003), (-0.22, 0.08, -0.05)], 8), 0.003, P["strip"], parent=ps)

# Two balled-up drafts near the mug.
_r.seed(112)
for i, (x, y, r) in enumerate(((-0.5, 0.04, 0.024), (-0.46, 0.09, 0.02))):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    for v in bm.verts:
        v.co *= 0.72 + 0.4 * _r.random()
    o = obj_from_bm(f"crumple_{i}", bm, P["crumple"], props)
    o.location = (x, y, T + r * 0.8)
    for poly in o.data.polygons:
        poly.use_smooth = False

# ------------------------------------------------------------------ chair
# A modern task chair: polished five-star base, twin-wheel casters, waterfall
# seat, a tall graphite mesh back with headrest and a coral lumbar pad.
chair = empty("chair", (-0.2, -0.42, 0))
chair.rotation_euler = (0, 0, math.radians(-12))
cyl("chair_hub", 0.05, 0.045, (0, 0, 0.1), M["polish"], seg=32, r2=0.038, bev=0.006, parent=chair)
for i in range(5):
    a = math.radians(90 + i * 72)
    d = Vector((math.cos(a), math.sin(a), 0))
    tip = d * 0.33 + Vector((0, 0, 0.074))
    # Tapered spoke: wide at the hub, slim and slightly raised at the tip.
    bm = bmesh.new()
    prof = [(0.0, 0.026, 0.03), (0.33, 0.014, 0.018)]
    vs = []
    for t, hw, hh in prof:
        c = d * (0.03 + t) + Vector((0, 0, 0.1 - (0.1 - 0.074) * t / 0.33))
        side = Vector((-d.y, d.x, 0)) * hw
        vs.append([bm.verts.new(c + side + Vector((0, 0, hh / 2))), bm.verts.new(c - side + Vector((0, 0, hh / 2))),
                   bm.verts.new(c - side - Vector((0, 0, hh / 2))), bm.verts.new(c + side - Vector((0, 0, hh / 2)))])
    for k in range(4):
        bm.faces.new((vs[0][k], vs[0][(k + 1) % 4], vs[1][(k + 1) % 4], vs[1][k]))
    bm.faces.new(vs[1])
    sp_ = obj_from_bm(f"chair_spoke_{i}", bm, M["polish"], chair)
    bevel(sp_, 0.004, 2, 30)
    cyl(f"chair_fork_{i}", 0.011, 0.026, tip + Vector((0, 0, -0.018)), M["black"], seg=12, parent=chair)
    for side in (-1, 1):
        off = Vector((-d.y, d.x, 0)) * 0.011 * side
        cyl(f"chair_caster_{i}_{side}", 0.028, 0.012, tip + off + Vector((0, 0, -0.046)), M["rubber"], seg=28, bev=0.004,
            rot=(0, math.radians(90), a + math.pi / 2), parent=chair)
cyl("chair_sleeve", 0.026, 0.14, (0, 0, 0.2), M["black"], seg=28, r2=0.024, bev=0.003, parent=chair)
cyl("chair_piston", 0.017, 0.15, (0, 0, 0.33), M["chrome"], seg=24, parent=chair)
box("chair_mechanism", (0.22, 0.26, 0.04), (0, 0, 0.42), M["black"], bev=0.012, parent=chair)
cyl("chair_lever", 0.005, 0.12, (0.13, 0.06, 0.41), M["black"], seg=12, rot=(0, math.radians(90), 0), parent=chair)
# Waterfall seat: a cushion whose front edge rolls down.
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1.0)
bmesh.ops.scale(bm, vec=Vector((0.5, 0.5, 0.07)), verts=bm.verts)
bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=6, use_grid_fill=True)
for v in bm.verts:
    if v.co.y < -0.15:  # front 0.1 m curls down
        k = (-0.15 - v.co.y) / 0.1
        v.co.z -= 0.035 * k * k
    v.co.z += 0.012 * (1 - (2 * v.co.x) ** 2) * (v.co.z > 0)  # crowned top
seat = obj_from_bm("chair_seat", bm, M["seat"], chair)
seat.location = (0, 0.02, 0.475)
bevel(seat, 0.025, 4, 30)
sub = seat.modifiers.new("smooth", "SUBSURF")
sub.levels = 1
sub.render_levels = 1
box("chair_seat_shell", (0.44, 0.44, 0.02), (0, 0.02, 0.442), M["black"], bev=0.008, parent=chair)
# Spine: one curved blade from under the seat up behind the back.
spine = smooth_path([(0, -0.08, 0.43), (0, -0.24, 0.46), (0, -0.3, 0.56), (0, -0.3, 0.68)], 8)
tube_curve("chair_spine", spine, 0.022, M["polish"], parent=chair)

# Tall curved mesh back with a tubular frame.
R = 0.4
def back_point(u, v):
    tilt = math.radians(11)
    y = -0.29 + R * (1 - math.cos(u / R)) - v * math.sin(tilt) + 0.03 * math.sin(math.pi * v / BH)
    return Vector((R * math.sin(u / R), y, 0.56 + v * math.cos(tilt)))
BW, BH = 0.235, 0.6
bm = bmesh.new()
res_u, res_v = 28, 28
grid = [[bm.verts.new(back_point(-BW * (1 - 0.12 * (j / res_v) ** 2) + 2 * BW * (1 - 0.12 * (j / res_v) ** 2) * i / res_u, BH * j / res_v)) for i in range(res_u + 1)] for j in range(res_v + 1)]
uv_layer = bm.loops.layers.uv.new()
for j in range(res_v):
    for i in range(res_u):
        f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
        for loop_, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
            loop_[uv_layer].uv = (a / res_u * 2.2, b / res_v * 2.8)
outline = [tuple(grid[j][0].co) for j in range(res_v + 1)] + [tuple(grid[res_v][i].co) for i in range(1, res_u + 1)] + \
          [tuple(grid[j][res_u].co) for j in range(res_v - 1, -1, -1)] + [tuple(grid[0][i].co) for i in range(res_u - 1, 0, -1)]
back = obj_from_bm("chair_back_mesh", bm, M["weave"], chair)
tube_curve("chair_back_frame", outline, 0.012, M["black"], parent=chair, closed=True)
# Lumbar pad, coral, on a short rail.
lp = [tuple(back_point(-0.14 + 0.28 * k / 10, 0.14) + Vector((0, 0.012, 0))) for k in range(11)]
tube_curve("chair_lumbar", lp, 0.014, M["lumbar"], parent=chair)
# Headrest on two stems.
hr_c = back_point(0, BH + 0.08)
for s in (-1, 1):
    bar(f"chair_hr_stem_{s}", back_point(s * 0.06, BH - 0.02) + Vector((0, 0.01, 0)), hr_c + Vector((s * 0.06, 0.012, -0.03)), 0.012, 0.008, M["black"], parent=chair)
hr = box("chair_headrest", (0.26, 0.04, 0.1), hr_c, M["seat"], bev=0.018, seg=4, rot=(math.radians(-11), 0, 0), parent=chair)

# Height-adjustable arms with soft pads.
for s in (-1, 1):
    tube_curve(f"chair_arm_bracket_{s}", smooth_path([(s * 0.1, 0.02, 0.43), (s * 0.24, 0.0, 0.44), (s * 0.255, -0.01, 0.5)], 8), 0.014, M["black"], parent=chair)
    box(f"chair_arm_post_{s}", (0.03, 0.045, 0.16), (s * 0.255, -0.01, 0.57), M["black"], bev=0.008, parent=chair)
    box(f"chair_arm_pad_{s}", (0.08, 0.24, 0.028), (s * 0.255, 0.01, 0.66), M["seat"], bev=0.013, seg=4, parent=chair)

# ------------------------------------------------------------------ lights + camera (poster only)
world = bpy.data.worlds.new("studio")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.78, 0.8, 0.84, 1)
bg.inputs[1].default_value = 0.12

def area(name, loc, energy, color, size, target=(0, 0, 0.3)):
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy, ld.color, ld.size = energy, color, size
    o = bpy.data.objects.new(name, ld)
    coll.objects.link(o)
    o.location = loc
    d = Vector(target) - Vector(loc)
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return o

area("key", (1.6, -2.2, 4.2), 700, (0.88, 0.93, 1.0), 2.4)
area("fill", (-3.0, -0.6, 1.8), 140, (0.95, 0.96, 1.0), 3.0)
area("rim", (-0.6, 3.2, 2.6), 380, (0.85, 0.92, 1.0), 2.0)
area("lip_spill", (0, 0.18 - 0.33, 0.70), 5, (1.0, 0.6, 0.32), 1.2, target=(0, -0.22, 0))
area("lip_spill_side", (0.68, 0.18, 0.70), 3, (1.0, 0.6, 0.32), 0.6, target=(0.75, 0.18, 0))

cam_d = bpy.data.cameras.new("iso")
cam_d.type = "ORTHO"
cam_d.ortho_scale = 2.85
cam = bpy.data.objects.new("iso", cam_d)
coll.objects.link(cam)
az, el = math.radians(-35), math.radians(32)
dist = 12
target = Vector((0, 0.02, 0.36))
cam.location = target + Vector((math.sin(az) * math.cos(el) * dist * -1, -math.cos(az) * math.cos(el) * dist, math.sin(el) * dist))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "desk.blend"))

# ------------------------------------------------------------------ render
if RENDER:
    try:
        scene.render.engine = "CYCLES"
    except TypeError as e:
        print("engine", e)
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        scene.cycles.device = "GPU"
    except Exception as e:
        print("gpu", e)
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.resolution_x = SIZE
    scene.render.resolution_y = int(SIZE * 0.82)
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast" if "AgX - Medium High Contrast" in [i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties["look"].enum_items] else "None"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = os.path.join(OUT, "desk-poster.png")
    bpy.ops.render.render(write_still=True)

# ------------------------------------------------------------------ export
for o in list(coll.all_objects):
    o.select_set(False)
for o in list(coll.all_objects):
    if o.type == "CURVE":
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.convert(target="MESH")
        o.select_set(False)
for o in coll.all_objects:
    poster_only = o.name.startswith("poster_") or o.type in {"LIGHT", "CAMERA"}
    o.select_set(not poster_only)
bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT, "desk.glb"),
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_yup=True,
)
print("DONE", OUT)
