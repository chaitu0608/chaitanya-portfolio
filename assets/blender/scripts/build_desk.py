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
}

# Woven mesh for the chair back: a texture with real holes (alpha).
def lattice_image(n=256):
    img = bpy.data.images.new("chair_mesh_weave", n, n, alpha=True)
    y, x = np.mgrid[0:n, 0:n] / n
    a = np.abs(((x + y) * 18) % 1 - 0.5) < 0.16
    b = np.abs(((x - y) * 18) % 1 - 0.5) < 0.16
    alpha = np.where(a | b, 1.0, 0.0)
    px = np.zeros((n, n, 4), np.float32)
    px[..., :3] = (0.02, 0.045, 0.32)  # cobalt weave, matching the seat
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

# Monitor
mon = empty("monitor", (0.08, 0.17, T), desk)
box("monitor_base", (0.24, 0.17, 0.008), (0, 0.0, 0.004), M["alu"], bev=0.004, seg=4, parent=mon)
box("monitor_neck", (0.055, 0.012, 0.32), (0, 0.02, 0.17), M["alu"], bev=0.004, seg=3, parent=mon, rot=(math.radians(-6), 0, 0))
box("monitor_hinge", (0.07, 0.03, 0.04), (0, 0.025, 0.31), M["alu"], bev=0.006, seg=3, parent=mon)
PW, PH = 0.62, 0.36
panel_c = Vector((0, -0.004, 0.33))
box("monitor_back", (PW, 0.026, PH), panel_c + Vector((0, 0.014, 0)), M["bezel"], bev=0.008, seg=4, parent=mon)
box("monitor_bulge", (0.3, 0.03, 0.2), panel_c + Vector((0, 0.03, -0.02)), M["bezel"], bev=0.02, seg=4, parent=mon)
box("monitor_bezel", (PW, 0.006, PH), panel_c, M["bezel"], bev=0.003, seg=2, parent=mon)
scr = box("screen", (PW - 0.018, 0.001, PH - 0.03), panel_c + Vector((0, -0.0032, 0.006)), M["screen"], parent=mon)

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

# ------------------------------------------------------------------ chair
chair = empty("chair", (-0.2, -0.42, 0))
chair.rotation_euler = (0, 0, math.radians(-12))
# Base: five spokes + casters
cyl("chair_hub", 0.045, 0.05, (0, 0, 0.09), M["black"], seg=24, bev=0.006, parent=chair)
for i in range(5):
    a = math.radians(90 + i * 72)
    tip = Vector((math.cos(a) * 0.31, math.sin(a) * 0.31, 0.072))
    bar(f"chair_spoke_{i}", (0, 0, 0.09), tip, 0.04, 0.03, M["black"], bev=0.008, parent=chair)
    cyl(f"chair_fork_{i}", 0.012, 0.03, tip + Vector((0, 0, -0.02)), M["black"], seg=12, parent=chair)
    w = cyl(f"chair_caster_{i}", 0.026, 0.024, tip + Vector((0, 0, -0.044)), M["rubber"], seg=24, bev=0.004,
            rot=(0, math.radians(90), a), parent=chair)
# Gas lift
cyl("chair_sleeve", 0.03, 0.16, (0, 0, 0.19), M["black"], seg=24, r2=0.026, bev=0.003, parent=chair)
cyl("chair_piston", 0.019, 0.16, (0, 0, 0.33), M["chrome"], seg=24, parent=chair)
box("chair_mechanism", (0.2, 0.22, 0.045), (0, 0, 0.42), M["black"], bev=0.01, parent=chair)
# Seat cushion with woven top
box("chair_seat_frame", (0.5, 0.48, 0.05), (0, 0.02, 0.465), M["black"], bev=0.022, seg=4, parent=chair)
box("chair_seat", (0.46, 0.44, 0.02), (0, 0.02, 0.495), M["fabric"], bev=0.009, seg=3, parent=chair)
# Spine
spine = smooth_path([(0, -0.12, 0.44), (0, -0.25, 0.47), (0, -0.29, 0.56), (0, -0.28, 0.64)], 8)
tube_curve("chair_spine", spine, 0.028, M["black"], parent=chair)

# Curved woven back with a tubular frame
R = 0.42
def back_point(u, v):
    tilt = math.radians(12)
    y = -0.27 + R * (1 - math.cos(u / R)) - v * math.sin(tilt)
    return Vector((R * math.sin(u / R), y, 0.58 + v * math.cos(tilt)))
BW, BH = 0.23, 0.5
bm = bmesh.new()
res_u, res_v = 24, 20
grid = [[bm.verts.new(back_point(-BW + 2 * BW * i / res_u, BH * j / res_v)) for i in range(res_u + 1)] for j in range(res_v + 1)]
uv_layer = bm.loops.layers.uv.new()
for j in range(res_v):
    for i in range(res_u):
        f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
        for loop_, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
            loop_[uv_layer].uv = (a / res_u * 2.2, b / res_v * 2.4)
back = obj_from_bm("chair_back_mesh", bm, M["weave"], chair)
# Frame outline (rounded rectangle in u,v space)
outline = []
rr = 0.06
for cu, cv, a0 in ((BW - rr, rr, -90), (BW - rr, BH - rr, 0), (-BW + rr, BH - rr, 90), (-BW + rr, rr, 180)):
    for k in range(9):
        a = math.radians(a0 + k * 90 / 8)
        outline.append(back_point(cu + rr * math.cos(a), cv + rr * math.sin(a)))
tube_curve("chair_back_frame", [tuple(p) for p in outline], 0.014, M["black"], parent=chair, closed=True)
tube_curve("chair_lumbar", [tuple(back_point(-BW + 0.02 + 2 * (BW - 0.02) * k / 12, 0.16)) for k in range(13)], 0.011, M["black"], parent=chair)

# Arms
for s in (-1, 1):
    tube_curve(f"chair_arm_post_{s}", smooth_path([(s * 0.13, 0.0, 0.44), (s * 0.25, -0.02, 0.45), (s * 0.27, -0.03, 0.55), (s * 0.265, -0.02, 0.64)], 8), 0.017, M["black"], parent=chair)
    box(f"chair_arm_pad_{s}", (0.075, 0.25, 0.026), (s * 0.265, 0.0, 0.655), M["rubber"], bev=0.011, seg=4, parent=chair)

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
