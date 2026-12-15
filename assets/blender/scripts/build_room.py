"""The night room: a long loft the portfolio camera travels through.

Run headless:
  Blender -b -P assets/blender/scripts/build_room.py -- <out_dir> [samples]

Writes room.blend, room.glb and review_*.png into <out_dir>.

Everything sits along the back wall (y = +2.0) so the camera can glide in x:
  x = 0     desk stop (the desk itself comes from desk.glb)
  x = 2.6   pinboard           (experience)
  x = 5.2   long bench         (projects)
  x = 7.8   wall shelves       (skills)
  x = 10.2  window on Mumbai   (beyond)
  x = 12.3  door               (contact)
Units are metres. Plank colours are vertex colours so they survive glTF.
"""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = Path(argv[0] if argv else "/tmp/room")
SAMPLES = int(argv[1]) if len(argv) > 1 else 48
OUT.mkdir(parents=True, exist_ok=True)
random.seed(1306)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
coll = scene.collection

X0, X1 = -1.7, 13.5  # room extent along the wall
Y0, Y1 = -3.2, 2.0  # front (open, behind the camera) to back wall
WALL_H = 3.0


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def mat(name, color, rough=0.6, metal=0.0, emit=None, strength=0.0, vcol=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*srgb(color), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*srgb(emit), 1)
        b.inputs["Emission Strength"].default_value = strength
    if vcol:
        a = m.node_tree.nodes.new("ShaderNodeVertexColor")
        a.layer_name = "Col"
        m.node_tree.links.new(a.outputs["Color"], b.inputs["Base Color"])
    return m


M = {
    "plank": mat("floor_planks", "#ffffff", 0.55, vcol=True),
    "wall": mat("wall_plaster", "#4a4842", 0.92),
    "trim": mat("trim", "#1a1a1e", 0.6),
    "cork": mat("cork", "#8a6a45", 0.95),
    "frame": mat("frame_oak", "#5a3b22", 0.5),
    "bench": mat("bench_top", "#6b4126", 0.45),
    "steel": mat("steel_black", "#16171a", 0.4, metal=0.8),
    "shelf": mat("shelf_oak", "#7a5232", 0.5),
    "sill": mat("sill", "#d8d2c6", 0.6),
    "glass": mat("window_glass", "#0a1020", 0.05),
    "sky": mat("night_sky", "#0b1230", 0.9, emit="#0d1638", strength=1.0),
    "door": mat("door", "#1f2a3a", 0.55),
    "brass": mat("brass", "#c9a24a", 0.25, metal=1.0),
    "rug": mat("rug", "#3a2430", 0.98),
    "switch": mat("switch_plate", "#e9e4d8", 0.4),
    "plug": mat("plant_pot", "#c4673f", 0.8),
}


def obj(name, bm, material):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    o.data.materials.append(material)
    return o


def box(name, size, loc, material, bev=0.0, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    o = obj(name, bm, material)
    o.location = loc
    o.rotation_euler = rot
    if bev:
        m = o.modifiers.new("bevel", "BEVEL")
        m.width = bev
        m.segments = 2
        m.limit_method = "ANGLE"
    return o


def cyl(name, r, h, loc, material, seg=24, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=h)
    o = obj(name, bm, material)
    o.location = loc
    o.rotation_euler = rot
    return o


# ── floor: oak planks with per-plank tone, as vertex colours ─────────────
bm = bmesh.new()
col = bm.loops.layers.color.new("Col")
PW = 0.18
y = Y0
row = 0
while y < Y1 - 0.001:
    w = min(PW, Y1 - y)
    x = X0 - random.random() * 1.2
    while x < X1:
        L = random.uniform(1.1, 2.2)
        xa, xb = max(x, X0), min(x + L, X1)
        if xb - xa > 0.05:
            g = 0.0025  # seam
            vs = [bm.verts.new(v) for v in ((xa + g, y + g, 0), (xb - g, y + g, 0), (xb - g, y + w - g, 0), (xa + g, y + w - g, 0))]
            f = bm.faces.new(vs)
            tone = random.uniform(0.78, 1.08)
            base = srgb("#5d3e28")
            c = (base[0] * tone, base[1] * tone * random.uniform(0.96, 1.03), base[2] * tone, 1)
            for lp in f.loops:
                lp[col] = c
        x += L
    y += w
    row += 1
floor = obj("floor", bm, M["plank"])
box("floor_under", (X1 - X0, Y1 - Y0, 0.02), ((X0 + X1) / 2, (Y0 + Y1) / 2, -0.0105), M["trim"])

# ── walls ────────────────────────────────────────────────────────────────
WIN_X, WIN_W, WIN_Z0, WIN_H = 10.2, 2.0, 0.9, 1.6
DOOR_X, DOOR_W, DOOR_H = 12.3, 0.95, 2.15
back = box("wall_back", (X1 - X0, 0.12, WALL_H), ((X0 + X1) / 2, Y1 + 0.06, WALL_H / 2), M["wall"])
for name, cx, w, z0, h in (("win_cut", WIN_X, WIN_W, WIN_Z0, WIN_H), ("door_cut", DOOR_X, DOOR_W, 0.0, DOOR_H)):
    cutter = box(name, (w, 0.4, h), (cx, Y1 + 0.06, z0 + h / 2), M["wall"])
    m = back.modifiers.new(name, "BOOLEAN")
    m.operation = "DIFFERENCE"
    m.object = cutter
    m.solver = "EXACT"
    bpy.context.view_layer.objects.active = back
    bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(cutter)
box("wall_left", (0.12, Y1 - Y0, WALL_H), (X0 - 0.06, (Y0 + Y1) / 2, WALL_H / 2), M["wall"])
box("wall_right", (0.12, Y1 - Y0, WALL_H), (X1 + 0.06, (Y0 + Y1) / 2, WALL_H / 2), M["wall"])
# Skirting and a picture rail along the back wall (broken at the door).
for xa, xb in ((X0, DOOR_X - DOOR_W / 2 - 0.08), (DOOR_X + DOOR_W / 2 + 0.08, X1)):
    box(f"skirting_{xa:.1f}", (xb - xa, 0.02, 0.11), ((xa + xb) / 2, Y1 - 0.01, 0.055), M["trim"], bev=0.004)
box("picture_rail", (X1 - X0, 0.025, 0.03), ((X0 + X1) / 2, Y1 - 0.012, 2.45), M["trim"], bev=0.004)

# ── stop 1: pinboard ─────────────────────────────────────────────────────
PB_X = 2.6
box("pinboard", (1.7, 0.03, 1.1), (PB_X, Y1 - 0.02, 1.55), M["cork"])
for nm, sx, sz, lx, lz in (("t", 1.78, 0.05, 0, 0.575), ("b", 1.78, 0.05, 0, -0.575), ("l", 0.05, 1.2, -0.865, 0), ("r", 0.05, 1.2, 0.865, 0)):
    box(f"pinboard_frame_{nm}", (sx, 0.045, sz), (PB_X + lx, Y1 - 0.03, 1.55 + lz), M["frame"], bev=0.006)

# ── stop 2: long bench (projects) ────────────────────────────────────────
BX = 5.2
box("bench_top", (2.6, 0.7, 0.04), (BX, 1.45, 0.76), M["bench"], bev=0.006)
for sx in (-1, 1):
    x = BX + sx * 1.1
    box(f"bench_leg_{sx}", (0.05, 0.6, 0.04), (x, 1.45, 0.05), M["steel"])
    box(f"bench_post_{sx}", (0.05, 0.05, 0.7), (x, 1.45, 0.39), M["steel"])
    box(f"bench_arm_{sx}", (0.05, 0.6, 0.03), (x, 1.45, 0.725), M["steel"])
box("bench_rail", (2.2, 0.03, 0.03), (BX, 1.45, 0.3), M["steel"])

# ── stop 3: wall shelves (skills) ────────────────────────────────────────
SX = 7.8
for i, z in enumerate((1.05, 1.5, 1.95)):
    box(f"shelf_{i}", (1.6, 0.26, 0.03), (SX, Y1 - 0.13, z), M["shelf"], bev=0.004)
    for sx in (-0.6, 0.6):
        box(f"shelf_bracket_{i}_{sx}", (0.02, 0.2, 0.08), (SX + sx, Y1 - 0.11, z - 0.05), M["steel"])
box("shelf_low", (1.6, 0.4, 0.5), (SX, Y1 - 0.2, 0.25), M["trim"], bev=0.01)

# ── stop 4: window (beyond) ──────────────────────────────────────────────
box("sky", (WIN_W + 1.2, 0.02, WIN_H + 1.0), (WIN_X, Y1 + 0.9, WIN_Z0 + WIN_H / 2), M["sky"])
box("window_glass", (WIN_W, 0.006, WIN_H), (WIN_X, Y1 + 0.02, WIN_Z0 + WIN_H / 2), M["glass"])
FT = 0.06
for nm, sx, sz, lx, lz in (
    ("t", WIN_W + 2 * FT, FT, 0, WIN_H / 2 + FT / 2), ("b", WIN_W + 2 * FT, FT, 0, -WIN_H / 2 - FT / 2),
    ("l", FT, WIN_H, -WIN_W / 2 - FT / 2, 0), ("r", FT, WIN_H, WIN_W / 2 + FT / 2, 0),
    ("mv", 0.035, WIN_H, 0, 0), ("mh", WIN_W, 0.035, 0, 0.18),
):
    box(f"window_frame_{nm}", (sx, 0.09, sz), (WIN_X + lx, Y1 + 0.02, WIN_Z0 + WIN_H / 2 + lz), M["trim"], bev=0.004)
box("window_sill", (WIN_W + 0.3, 0.26, 0.04), (WIN_X, Y1 - 0.1, WIN_Z0 - 0.02), M["sill"], bev=0.006)

# ── stop 5: door (contact) ───────────────────────────────────────────────
box("door_leaf", (DOOR_W - 0.02, 0.045, DOOR_H - 0.01), (DOOR_X, Y1 + 0.03, DOOR_H / 2), M["door"], bev=0.004)
for i, (pz, ph) in enumerate(((1.45, 0.95), (0.5, 0.75))):
    box(f"door_panel_{i}", (DOOR_W - 0.24, 0.012, ph), (DOOR_X, Y1 + 0.003, pz), M["door"], bev=0.01)
cyl("door_knob", 0.03, 0.05, (DOOR_X + DOOR_W / 2 - 0.12, Y1 - 0.02, 1.0), M["brass"], rot=(math.pi / 2, 0, 0))
for nm, sx, sz, lx, lz in (("t", DOOR_W + 0.16, 0.08, 0, DOOR_H + 0.04), ("l", 0.08, DOOR_H, -DOOR_W / 2 - 0.04, DOOR_H / 2), ("r", 0.08, DOOR_H, DOOR_W / 2 + 0.04, DOOR_H / 2)):
    box(f"door_casing_{nm}", (sx, 0.03, sz), (DOOR_X + lx, Y1 - 0.01, lz if nm != "t" else lz), M["trim"], bev=0.004)

# ── small things ─────────────────────────────────────────────────────────
box("rug", (2.6, 1.9, 0.012), (0.0, 0.7, 0.006), M["rug"], bev=0.004)
box("light_switch", (0.08, 0.012, 0.12), (-1.15, Y1 - 0.006, 1.25), M["switch"], bev=0.004)
box("light_switch_rocker", (0.024, 0.012, 0.045), (-1.15, Y1 - 0.014, 1.25), M["switch"], bev=0.003, rot=(math.radians(8), 0, 0))


# ═════════════════════════════════════════════════════════════════════════
# Detail pass: the things that make it a lived-in room, not a set.
# ═════════════════════════════════════════════════════════════════════════
MODE = argv[2] if len(argv) > 2 else "review"  # review | bake
BAKE_RES = int(argv[3]) if len(argv) > 3 else 4096

M.update({
    "ceiling": mat("ceiling", "#24242a", 0.95),
    "beam": mat("beam_oak", "#3a2618", 0.7),
    "panel": mat("wainscot", "#2e3038", 0.6),
    "black_metal": mat("black_metal", "#121214", 0.45, metal=0.7),
    "bulb": mat("bulb", "#fff1dc", 0.3, emit="#ffd9a8", strength=28.0),
    "shade_in": mat("shade_inside", "#e8dcc6", 0.5),
    "paper": mat("card_paper", "#efe9dc", 0.9),
    "card_butter": mat("card_butter", "#f2d27a", 0.9),
    "card_coral": mat("card_coral", "#f08a6c", 0.9),
    "card_blue": mat("card_blue", "#9fb3e8", 0.9),
    "photo": mat("photo_dark", "#2b3340", 0.4),
    "photo_warm": mat("photo_warm", "#6b4a3a", 0.4),
    "pin_red": mat("pin_red", "#c8322a", 0.3),
    "pin_yel": mat("pin_yellow", "#e2b532", 0.3),
    "string": mat("red_string", "#b0281f", 0.8),
    "ceramic": mat("ceramic", "#d9d3c7", 0.35),
    "ceramic_dk": mat("ceramic_dark", "#2c3a3a", 0.4),
    "leaf": mat("leaf", "#2f5a35", 0.6),
    "leaf_lt": mat("leaf_light", "#5f8a3e", 0.6),
    "soil": mat("soil", "#2a1d14", 1.0),
    "curtain": mat("curtain", "#3b4a5e", 0.95),
    "radiator": mat("radiator", "#d6d1c6", 0.45, metal=0.2),
    "pcb": mat("pcb", "#1d5a3a", 0.5),
    "chip": mat("chip", "#111113", 0.4),
    "gold": mat("gold", "#c9a24a", 0.3, metal=1.0),
    "vinyl": mat("vinyl", "#0c0c0d", 0.25),
    "label": mat("record_label", "#f08a6c", 0.6),
    "fabric_dk": mat("fabric_dark", "#22252b", 0.95),
    "tote": mat("tote_canvas", "#cbbf9f", 0.95),
    "mat_coir": mat("doormat", "#6b5232", 1.0),
    "rug_border": mat("rug_border", "#56403f", 0.98),
    "poster_a": mat("poster_coral", "#e86a4a", 0.8),
    "poster_b": mat("poster_navy", "#1f2a4a", 0.8),
    "poster_c": mat("poster_butter", "#f0d27a", 0.8),
    "poster_bg": mat("poster_paper", "#ece4d2", 0.85),
    "outlet": mat("outlet", "#e9e4d8", 0.4),
    "cable": mat("cable", "#0e0e10", 0.5),
})
BOOKS = [mat(f"book_{i}", c, 0.7) for i, c in enumerate(
    ["#8a3b2e", "#2e4a6b", "#c9b48a", "#3d5a3d", "#1d1d22", "#d8763a", "#6b5a8a", "#e8e0cc", "#a8322a", "#24384a"])]


def sphere(name, r, loc, material, seg=16, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    o = obj(name, bm, material)
    o.location = loc
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    return o


def lathe(name, profile, loc, material, seg=32, smooth=True):
    """profile: [(radius, z), ...] spun around Z."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        ring = [bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z)) for k in range(seg)]
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    o = obj(name, bm, material)
    o.location = loc
    if smooth:
        o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    return o


def rod(name, a, b, r, material, seg=8):
    a, b = Vector(a), Vector(b)
    d = b - a
    o = cyl(name, r, d.length, (a + b) / 2, material, seg=seg)
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return o


def torus(name, R, r, loc, material, rot=(0, 0, 0), arc=1.0, seg=32, tseg=8):
    bm = bmesh.new()
    n = seg if arc >= 1 else seg + 1
    rings = []
    for i in range(n):
        u = 2 * math.pi * arc * i / seg
        c, s = math.cos(u), math.sin(u)
        rings.append([bm.verts.new(((R + r * math.cos(2 * math.pi * j / tseg)) * c, (R + r * math.cos(2 * math.pi * j / tseg)) * s, r * math.sin(2 * math.pi * j / tseg))) for j in range(tseg)])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if arc >= 1 else [])
    for A, B in pairs:
        for j in range(tseg):
            bm.faces.new((A[j], A[(j + 1) % tseg], B[(j + 1) % tseg], B[j]))
    o = obj(name, bm, material)
    o.location = loc
    o.rotation_euler = rot
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    return o


BULBS = []  # (location, watts) for the bake lights


# ── ceiling, beams, mouldings ────────────────────────────────────────────
box("ceiling", (X1 - X0 + 0.2, Y1 - Y0 + 0.2, 0.1), ((X0 + X1) / 2, (Y0 + Y1) / 2, WALL_H + 0.05), M["ceiling"])
for i, bx in enumerate((1.3, 3.9, 6.5, 9.1, 11.7)):
    box(f"beam_{i}", (0.16, Y1 - Y0, 0.22), (bx, (Y0 + Y1) / 2, WALL_H - 0.11), M["beam"], bev=0.01)
box("crown", (X1 - X0, 0.06, 0.07), ((X0 + X1) / 2, Y1 - 0.03, WALL_H - 0.035), M["trim"], bev=0.01)
# Wainscot: a chair rail and raised panels below it, broken at the door.
box("chair_rail", (DOOR_X - DOOR_W / 2 - 0.1 - X0, 0.035, 0.045), ((X0 + DOOR_X - DOOR_W / 2 - 0.1) / 2, Y1 - 0.018, 0.95), M["trim"], bev=0.006)
box("chair_rail_r", (X1 - (DOOR_X + DOOR_W / 2 + 0.1), 0.035, 0.045), ((X1 + DOOR_X + DOOR_W / 2 + 0.1) / 2, Y1 - 0.018, 0.95), M["trim"], bev=0.006)
x = X0 + 0.38
k = 0
while x < X1 - 0.3:
    if not (DOOR_X - DOOR_W / 2 - 0.4 < x < DOOR_X + DOOR_W / 2 + 0.4):
        box(f"wainscot_{k}", (0.5, 0.014, 0.6), (x, Y1 - 0.007, 0.5), M["panel"], bev=0.008)
        k += 1
    x += 0.62
for side, sx in (("l", X0 + 0.01), ("r", X1 - 0.01)):
    box(f"skirting_side_{side}", (0.02, Y1 - Y0, 0.11), (sx, (Y0 + Y1) / 2, 0.055), M["trim"])

# ── pendant lamps: cord, metal shade, warm bulb ─────────────────────────
def pendant(name, x, y, drop=2.15):
    rod(f"{name}_cord", (x, y, WALL_H), (x, y, drop + 0.2), 0.004, M["cable"])
    cyl(f"{name}_canopy", 0.05, 0.03, (x, y, WALL_H - 0.015), M["black_metal"])
    lathe(f"{name}_shade", [(0.17, 0), (0.165, 0.03), (0.12, 0.11), (0.05, 0.19), (0.02, 0.21)], (x, y, drop), M["black_metal"])
    lathe(f"{name}_shade_in", [(0.163, 0.002), (0.118, 0.105), (0.048, 0.18)], (x, y, drop), M["shade_in"])
    sphere(f"bulb_{name}", 0.045, (x, y, drop + 0.04), M["bulb"])
    BULBS.append(((x, y, drop + 0.02), 38))


pendant("pend_desk", 0.05, 1.05)
pendant("pend_bench_a", 4.6, 1.3)
pendant("pend_bench_b", 5.8, 1.3)

# Picture lights over the pinboard and the shelves: a brass bar, a glowing strip.
for nm, px, pz, w in (("pinboard", PB_X, 2.2, 0.9), ("shelf", 7.8, 2.32, 1.1)):
    rod(f"plight_{nm}_arm", (px, Y1, pz), (px, Y1 - 0.14, pz + 0.04), 0.008, M["brass"])
    box(f"plight_{nm}_bar", (w, 0.05, 0.035), (px, Y1 - 0.16, pz + 0.04), M["brass"], bev=0.008)
    box(f"bulb_plight_{nm}", (w - 0.04, 0.02, 0.006), (px, Y1 - 0.16, pz + 0.02), M["bulb"])

# ── pinboard: index cards, polaroids, pins, red string ──────────────────
random.seed(608)
FACE = Y1 - 0.037
pins = []
cards = [(-0.6, 0.3), (-0.2, 0.36), (0.25, 0.28), (0.62, 0.33), (-0.55, -0.05), (0.05, 0.02), (0.5, -0.08), (-0.25, -0.33), (0.3, -0.34), (0.66, -0.36)]
for i, (cx, cz) in enumerate(cards):
    tilt = random.uniform(-0.12, 0.12)
    X, Z = PB_X + cx, 1.55 + cz
    if i % 3 == 1:  # polaroid
        box(f"polaroid_{i}", (0.12, 0.003, 0.145), (X, FACE - 0.0015, Z), M["paper"], rot=(0, tilt, 0))
        box(f"polaroid_img_{i}", (0.102, 0.001, 0.102), (X - 0.012 * math.sin(tilt), FACE - 0.0035, Z + 0.012), M["photo_warm" if i % 2 else "photo"], rot=(0, tilt, 0))
    else:
        cm = (M["paper"], M["card_butter"], M["card_coral"], M["card_blue"])[i % 4]
        box(f"card_{i}", (0.16, 0.002, 0.11), (X, FACE - 0.001, Z), cm, rot=(0, tilt, 0))
        for li in range(3):  # ruled lines
            box(f"card_line_{i}_{li}", (0.12, 0.0005, 0.003), (X, FACE - 0.0025, Z + 0.02 - li * 0.022), M["chip"], rot=(0, tilt, 0))
    pz = Z + (0.07 if i % 3 == 1 else 0.05)
    sphere(f"pin_{i}", 0.008, (X, FACE - 0.012, pz), M["pin_red" if i % 2 else "pin_yel"], seg=10)
    rod(f"pin_shaft_{i}", (X, FACE, pz), (X, FACE - 0.012, pz), 0.0012, M["steel"], seg=6)
    pins.append((X, FACE - 0.014, pz))
for i, j in ((0, 1), (1, 5), (5, 2), (2, 3), (5, 7), (7, 8), (8, 6), (4, 5)):
    rod(f"string_{i}_{j}", pins[i], pins[j], 0.0016, M["string"], seg=5)

# ── bench: stool, mug, organiser, notebooks, plant, poster ──────────────
SX0, SY0 = 4.85, 0.75
cyl("stool_seat", 0.17, 0.035, (SX0, SY0, 0.66), M["bench"], seg=32)
torus("stool_ring", 0.17, 0.008, (SX0, SY0, 0.25), M["steel"])
for a in range(3):
    ang = a * 2 * math.pi / 3 + 0.4
    rod(f"stool_leg_{a}", (SX0 + 0.11 * math.cos(ang), SY0 + 0.11 * math.sin(ang), 0.645), (SX0 + 0.21 * math.cos(ang), SY0 + 0.21 * math.sin(ang), 0.0), 0.013, M["steel"])
TOP = 0.782
lathe("bench_mug", [(0.0, 0), (0.038, 0), (0.04, 0.005), (0.04, 0.09), (0.036, 0.09), (0.036, 0.008), (0.0, 0.008)], (6.35, 1.6, TOP), M["ceramic_dk"])
torus("bench_mug_handle", 0.025, 0.006, (6.39, 1.6, TOP + 0.045), M["ceramic_dk"], rot=(math.pi / 2, 0, 0), arc=0.55)
box("organiser", (0.1, 0.08, 0.1), (4.05, 1.68, TOP + 0.05), M["black_metal"], bev=0.004)
for k, c in enumerate((M["pin_red"], M["card_blue"], M["chip"])):
    rod(f"pen_{k}", (4.03 + k * 0.02, 1.68, TOP + 0.05), (4.02 + k * 0.025, 1.69 - k * 0.01, TOP + 0.19), 0.005, c, seg=6)
for k in range(3):
    box(f"notebook_{k}", (0.21, 0.15, 0.014), (6.3, 1.32, TOP + 0.007 + k * 0.015), BOOKS[(k * 3) % 10], bev=0.002, rot=(0, 0, 0.08 * (k - 1)))
lathe("bench_pot", [(0.0, 0), (0.06, 0), (0.075, 0.14), (0.07, 0.14), (0.0, 0.13)], (6.42, 1.68, TOP), M["plug"])
for k in range(9):
    ang = k * 2.4
    blade = box(f"bench_leaf_{k}", (0.03, 0.004, 0.32 + 0.05 * (k % 3)), (6.42 + 0.02 * math.cos(ang), 1.68 + 0.02 * math.sin(ang), TOP + 0.3), M["leaf" if k % 2 else "leaf_lt"], rot=(0.18 * math.sin(ang), 0.18 * math.cos(ang), ang))
# Cable tray under the bench top, a power strip and a wall outlet.
box("bench_tray", (1.6, 0.12, 0.05), (BX, 1.72, 0.66), M["black_metal"])
box("outlet_bench", (0.08, 0.012, 0.12), (6.6, Y1 - 0.006, 0.32), M["outlet"], bev=0.003)
box("outlet_desk", (0.08, 0.012, 0.12), (0.75, Y1 - 0.006, 0.32), M["outlet"], bev=0.003)
rod("cable_desk", (0.75, Y1 - 0.02, 0.3), (0.6, 1.6, 0.005), 0.005, M["cable"])
# Posters: framed prints with a mat, simple geometric riso blocks.
def poster(name, x, z, w, h, blocks):
    box(f"{name}_frame", (w + 0.05, 0.025, h + 0.05), (x, Y1 - 0.013, z), M["black_metal"], bev=0.004)
    box(f"{name}_mat", (w, 0.004, h), (x, Y1 - 0.027, z), M["poster_bg"])
    for i, (bx, bz, bw, bh, m) in enumerate(blocks):
        box(f"{name}_ink_{i}", (bw, 0.002, bh), (x + bx, Y1 - 0.0295, z + bz), M[m])


poster("poster_bench", 5.2, 1.72, 0.5, 0.68, [(0, 0.1, 0.32, 0.32, "poster_a"), (-0.06, -0.16, 0.2, 0.12, "poster_b"), (0.1, -0.2, 0.1, 0.06, "poster_c")])
# A floating oak shelf above the desk: books, a trailing plant, a film camera.
DS_Z = 1.82
box("desk_shelf", (1.0, 0.2, 0.035), (-0.35, Y1 - 0.1, DS_Z), M["shelf"], bev=0.004)
xb = -0.82
for k in range(9):
    w = 0.024 + 0.012 * ((k * 7) % 3)
    h = 0.18 + 0.025 * ((k * 5) % 4)
    box(f"desk_shelf_book_{k}", (w, 0.15, h), (xb + w / 2, Y1 - 0.1, DS_Z + 0.0175 + h / 2), BOOKS[(k * 3 + 2) % 10], bev=0.0015)
    xb += w + 0.002
box("desk_shelf_book_flat", (0.2, 0.15, 0.03), (-0.43, Y1 - 0.1, DS_Z + 0.0325), BOOKS[5], bev=0.002)
lathe("desk_shelf_pot", [(0, 0), (0.05, 0), (0.06, 0.1), (0.0, 0.095)], (0.0, Y1 - 0.1, DS_Z + 0.0175), M["ceramic"])
for k in range(10):
    ang = k * 2.39
    box(f"desk_shelf_blade_{k}", (0.026, 0.004, 0.2 + 0.06 * (k % 3)), (0.0 + 0.018 * math.cos(ang), Y1 - 0.1 + 0.018 * math.sin(ang), DS_Z + 0.2), M["leaf" if k % 3 else "leaf_lt"], rot=(0.2 * math.sin(ang), 0.2 * math.cos(ang), ang))

# ── shelves: books, router, trophy, camera, board, speaker ──────────────
SHY = Y1 - 0.14
for si, z in enumerate((1.05, 1.5, 1.95)):
    x = 7.08 if si != 1 else 7.5
    end = 7.62 if si != 1 else 8.0
    k = 0
    while x < end:
        w = random.uniform(0.022, 0.045)
        h = random.uniform(0.17, 0.26)
        d = random.uniform(0.14, 0.18)
        box(f"book_{si}_{k}", (w, d, h), (x + w / 2, SHY, z + 0.015 + h / 2), BOOKS[random.randrange(10)], bev=0.0015)
        x += w + 0.002
        k += 1
    # a leaning last book
    box(f"book_{si}_lean", (0.03, 0.16, 0.22), (x + 0.07, SHY, z + 0.015 + 0.105), BOOKS[(si * 4) % 10], bev=0.0015, rot=(0, 0.42, 0))
ZS = 1.065
# shelf 0: router with antennas, small plant
box("router", (0.2, 0.13, 0.035), (8.15, SHY, ZS + 0.018), M["chip"], bev=0.006)
for a in (-0.07, 0, 0.07):
    rod(f"router_ant_{a}", (8.15 + a, SHY + 0.06, ZS + 0.03), (8.15 + a * 1.4, SHY + 0.07, ZS + 0.2), 0.005, M["chip"])
box("router_led", (0.12, 0.002, 0.003), (8.15, SHY - 0.066, ZS + 0.025), M["bulb"])
lathe("shelf_pot", [(0, 0), (0.045, 0), (0.05, 0.08), (0, 0.075)], (8.45, SHY, ZS), M["ceramic"])
for k in range(7):
    sphere(f"shelf_leaf_{k}", 0.035, (8.45 + 0.03 * math.cos(k), SHY + 0.03 * math.sin(k), ZS + 0.1 + 0.015 * k), M["leaf_lt" if k % 2 else "leaf"], seg=8, scale=(1, 0.5, 0.35))
# shelf 1: trophy, film camera
ZS = 1.515
lathe("trophy", [(0, 0), (0.05, 0), (0.05, 0.02), (0.015, 0.03), (0.012, 0.09), (0.02, 0.1), (0.055, 0.13), (0.06, 0.2), (0.055, 0.2), (0.0, 0.12)], (7.2, SHY, ZS), M["gold"])
box("trophy_base", (0.12, 0.12, 0.03), (7.2, SHY, ZS + 0.005), M["chip"], bev=0.003)
box("camera_body", (0.13, 0.06, 0.08), (7.36, SHY - 0.02, ZS + 0.04), M["chip"], bev=0.006)
box("camera_top", (0.13, 0.062, 0.012), (7.36, SHY - 0.02, ZS + 0.086), M["steel"], bev=0.003)
cyl("camera_lens", 0.028, 0.05, (7.36, SHY - 0.07, ZS + 0.04), M["black_metal"], rot=(math.pi / 2, 0, 0))
cyl("camera_glass", 0.02, 0.002, (7.36, SHY - 0.096, ZS + 0.04), M["glass"], rot=(math.pi / 2, 0, 0))
# shelf 2: dev board, speaker, bookends
ZS = 1.965
box("pi_board", (0.085, 0.056, 0.004), (8.2, SHY, ZS + 0.01), M["pcb"])
box("pi_chip", (0.014, 0.014, 0.003), (8.19, SHY, ZS + 0.0135), M["chip"])
for k in range(2):
    box(f"pi_usb_{k}", (0.018, 0.014, 0.016), (8.235, SHY - 0.012 + k * 0.024, ZS + 0.02), M["steel"])
box("pi_header", (0.05, 0.005, 0.008), (8.2, SHY + 0.024, ZS + 0.016), M["gold"])
box("speaker", (0.12, 0.12, 0.2), (8.42, SHY, ZS + 0.1), M["fabric_dk"], bev=0.012)
cyl("speaker_cone", 0.035, 0.004, (8.42, SHY - 0.061, ZS + 0.07), M["chip"], rot=(math.pi / 2, 0, 0))
cyl("speaker_tweet", 0.015, 0.004, (8.42, SHY - 0.061, ZS + 0.15), M["chip"], rot=(math.pi / 2, 0, 0))
# low cabinet: drawers, handles, legs, a record player on top
for k in range(3):
    box(f"drawer_{k}", (0.5, 0.012, 0.42), (SX - 0.53 + k * 0.53, Y1 - 0.406, 0.27), M["shelf"], bev=0.004)
    box(f"drawer_pull_{k}", (0.14, 0.018, 0.012), (SX - 0.53 + k * 0.53, Y1 - 0.42, 0.42), M["brass"], bev=0.003)
box("record_base", (0.42, 0.33, 0.07), (SX + 0.3, Y1 - 0.2, 0.535), M["bench"], bev=0.008)
cyl("record_platter", 0.15, 0.012, (SX + 0.26, Y1 - 0.2, 0.576), M["steel"], seg=48)
cyl("record_vinyl", 0.148, 0.003, (SX + 0.26, Y1 - 0.2, 0.584), M["vinyl"], seg=48)
cyl("record_label", 0.045, 0.0035, (SX + 0.26, Y1 - 0.2, 0.585), M["label"], seg=32)
rod("record_arm", (SX + 0.47, Y1 - 0.06, 0.6), (SX + 0.36, Y1 - 0.23, 0.59), 0.004, M["steel"])
cyl("record_pivot", 0.018, 0.03, (SX + 0.47, Y1 - 0.06, 0.585), M["steel"])
box("crate_vinyl", (0.36, 0.3, 0.3), (SX - 0.45, Y1 - 0.2, 0.65), M["frame"], bev=0.008)
for k in range(7):
    box(f"crate_sleeve_{k}", (0.008, 0.28, 0.29), (SX - 0.6 + k * 0.045, Y1 - 0.2, 0.7), BOOKS[(k * 7) % 10], rot=(0, -0.08, 0))

# ── window: curtains on a rod, radiator, sill plant, arc lamp ───────────
def curtain(name, cx, width, h=2.35):
    nx, nz = 24, 6
    bm = bmesh.new()
    vs = [[bm.verts.new((cx - width / 2 + width * i / nx, Y1 - 0.14 + 0.035 * math.sin(i * 1.3), 2.55 - h * j / nz)) for i in range(nx + 1)] for j in range(nz + 1)]
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
    o = obj(name, bm, M["curtain"])
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    sm = o.modifiers.new("thick", "SOLIDIFY")
    sm.thickness = 0.01
    return o


curtain("curtain_l", WIN_X - WIN_W / 2 - 0.18, 0.55)
curtain("curtain_r", WIN_X + WIN_W / 2 + 0.18, 0.55)
rod("curtain_rod", (WIN_X - WIN_W / 2 - 0.55, Y1 - 0.14, 2.6), (WIN_X + WIN_W / 2 + 0.55, Y1 - 0.14, 2.6), 0.012, M["black_metal"])
for s in (-1, 1):
    sphere(f"curtain_finial_{s}", 0.025, (WIN_X + s * (WIN_W / 2 + 0.57), Y1 - 0.14, 2.6), M["black_metal"])
    rod(f"curtain_bracket_{s}", (WIN_X + s * (WIN_W / 2 + 0.45), Y1, 2.6), (WIN_X + s * (WIN_W / 2 + 0.45), Y1 - 0.14, 2.6), 0.008, M["black_metal"])
for k in range(16):
    box(f"radiator_fin_{k}", (0.03, 0.09, 0.5), (WIN_X - 0.6 + k * 0.08, Y1 - 0.1, 0.42), M["radiator"], bev=0.008)
rod("radiator_pipe_t", (WIN_X - 0.64, Y1 - 0.1, 0.62), (WIN_X + 0.64, Y1 - 0.1, 0.62), 0.012, M["radiator"])
rod("radiator_pipe_b", (WIN_X - 0.64, Y1 - 0.1, 0.22), (WIN_X + 0.64, Y1 - 0.1, 0.22), 0.012, M["radiator"])
rod("radiator_feed", (WIN_X - 0.66, Y1 - 0.1, 0.22), (WIN_X - 0.66, Y1 - 0.1, 0.0), 0.01, M["steel"])
SILL = WIN_Z0
lathe("sill_pot", [(0, 0), (0.07, 0), (0.085, 0.17), (0.09, 0.18), (0.0, 0.16)], (WIN_X + 0.62, Y1 - 0.1, SILL), M["ceramic"])
cyl("sill_soil", 0.082, 0.01, (WIN_X + 0.62, Y1 - 0.1, SILL + 0.165), M["soil"])
for k in range(11):
    ang = k * 2.39
    box(f"sill_blade_{k}", (0.035, 0.005, 0.4 + 0.12 * (k % 3)), (WIN_X + 0.62 + 0.03 * math.cos(ang), Y1 - 0.1 + 0.03 * math.sin(ang), SILL + 0.38), M["leaf" if k % 3 else "leaf_lt"], rot=(0.15 * math.sin(ang), 0.15 * math.cos(ang), ang))
lathe("sill_mug", [(0.0, 0), (0.036, 0), (0.038, 0.09), (0.034, 0.09), (0.0, 0.01)], (WIN_X - 0.5, Y1 - 0.08, SILL), M["ceramic"])
for k in range(3):
    box(f"sill_book_{k}", (0.15, 0.2, 0.025), (WIN_X - 0.22, Y1 - 0.1, SILL + 0.013 + k * 0.026), BOOKS[(k * 3 + 1) % 10], bev=0.002, rot=(0, 0, 0.1 * k))
# Arc floor lamp leaning over a reading corner.
AL = Vector((9.0, 0.9, 0))
cyl("arc_base", 0.16, 0.03, (AL.x, AL.y, 0.015), M["black_metal"], seg=32)
pts = [Vector((AL.x + 0.65 * math.sin(u * math.pi / 2) ** 1.4 * 1.0, AL.y, 0.03 + 2.0 * math.sin(u * math.pi * 0.62) / math.sin(math.pi * 0.62))) for u in [i / 10 for i in range(11)]]
for i in range(10):
    rod(f"arc_{i}", pts[i], pts[i + 1], 0.011, M["black_metal"])
tip = pts[-1]
lathe("arc_shade", [(0.2, 0), (0.18, 0.06), (0.1, 0.15), (0.03, 0.18)], (tip.x, tip.y, tip.z - 0.22), M["black_metal"])
lathe("arc_shade_in", [(0.195, 0.002), (0.098, 0.145)], (tip.x, tip.y, tip.z - 0.22), M["shade_in"])
sphere("bulb_arc", 0.05, (tip.x, tip.y, tip.z - 0.18), M["bulb"])
BULBS.append(((tip.x, tip.y, tip.z - 0.21), 34))
# A reading chair under it: a low lounge seat.
box("lounge_seat", (0.7, 0.7, 0.16), (9.45, 0.6, 0.32), M["fabric_dk"], bev=0.05)
box("lounge_back", (0.7, 0.16, 0.5), (9.45, 0.95, 0.6), M["fabric_dk"], bev=0.05, rot=(-0.18, 0, 0))
for sx in (-1, 1):
    box(f"lounge_arm_{sx}", (0.1, 0.7, 0.32), (9.45 + sx * 0.36, 0.62, 0.38), M["fabric_dk"], bev=0.04)
    for sy in (-1, 1):
        rod(f"lounge_leg_{sx}_{sy}", (9.45 + sx * 0.3, 0.6 + sy * 0.28, 0.24), (9.45 + sx * 0.33, 0.6 + sy * 0.31, 0.0), 0.014, M["frame"])
box("throw", (0.4, 0.5, 0.03), (9.3, 0.55, 0.415), M["rug"], bev=0.012, rot=(0, 0, 0.3))

# ── door: coat stand with a tote and headphones, doormat, sconce ────────
CS = Vector((11.45, 1.55, 0))
rod("coat_pole", (CS.x, CS.y, 0.02), (CS.x, CS.y, 1.75), 0.014, M["frame"])
for a in range(4):
    ang = a * math.pi / 2 + 0.4
    rod(f"coat_foot_{a}", (CS.x, CS.y, 0.12), (CS.x + 0.25 * math.cos(ang), CS.y + 0.25 * math.sin(ang), 0.0), 0.011, M["frame"])
    rod(f"coat_hook_{a}", (CS.x, CS.y, 1.62), (CS.x + 0.12 * math.cos(ang), CS.y + 0.12 * math.sin(ang), 1.68), 0.008, M["frame"])
sphere("coat_cap", 0.025, (CS.x, CS.y, 1.76), M["frame"])
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1.0)
bmesh.ops.scale(bm, vec=Vector((0.32, 0.08, 0.36)), verts=bm.verts)
tote = obj("tote", bm, M["tote"])
tote.location = (CS.x + 0.1, CS.y - 0.12, 1.38)
tote.rotation_euler = (0.1, 0, 0.5)
sd = tote.modifiers.new("soft", "SUBSURF")
sd.levels = 2
rod("tote_strap_a", (CS.x + 0.0, CS.y - 0.1, 1.55), (CS.x + 0.08, CS.y - 0.08, 1.665), 0.006, M["tote"])
rod("tote_strap_b", (CS.x + 0.2, CS.y - 0.16, 1.55), (CS.x + 0.08, CS.y - 0.08, 1.665), 0.006, M["tote"])
torus("headphones_band", 0.085, 0.009, (CS.x - 0.1, CS.y + 0.02, 1.6), M["chip"], rot=(math.pi / 2, 0, 0.9), arc=0.5)
for s in (-1, 1):
    cyl(f"headphones_cup_{s}", 0.04, 0.03, (CS.x - 0.1 + s * 0.085 * math.cos(0.9), CS.y + 0.02 + s * 0.085 * math.sin(0.9), 1.6), M["chip"], rot=(0, math.pi / 2, 0.9))
box("doormat", (0.8, 0.5, 0.015), (DOOR_X, Y1 - 0.4, 0.0075), M["mat_coir"], bev=0.004)
box("sconce_plate", (0.1, 0.02, 0.16), (DOOR_X - 0.85, Y1 - 0.01, 1.85), M["brass"], bev=0.004)
lathe("sconce_shade", [(0.04, 0), (0.08, 0.14), (0.078, 0.14), (0.038, 0.0)], (DOOR_X - 0.85, Y1 - 0.12, 1.8), M["shade_in"])
sphere("bulb_sconce", 0.03, (DOOR_X - 0.85, Y1 - 0.12, 1.86), M["bulb"])
BULBS.append(((DOOR_X - 0.85, Y1 - 0.12, 1.87), 18))

# ── rugs ────────────────────────────────────────────────────────────────
box("rug_border_desk", (2.75, 2.05, 0.008), (0.0, 0.7, 0.004), M["rug_border"], bev=0.003)
bpy.data.objects["rug"].location.z = 0.009
box("runner", (5.0, 0.9, 0.01), (7.2, -0.2, 0.005), M["rug"], bev=0.003)
box("runner_border", (5.12, 1.0, 0.008), (7.2, -0.2, 0.004), M["rug_border"], bev=0.003)


# ═════════════════════════════════════════════════════════════════════════
# Lighting: a night room. Moonlight through the window, warm pools from the
# pendants and practicals, and the desk lit by its own lamp and monitor.
# ═════════════════════════════════════════════════════════════════════════
try:
    scene.render.engine = "CYCLES"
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
scene.cycles.sample_clamp_indirect = 4.0
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.8
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs["Color"].default_value = (0.012, 0.016, 0.035, 1)
bg.inputs["Strength"].default_value = 0.25


def light(name, kind, loc, energy, color, size=0.3, target=None, radius=0.05):
    L = bpy.data.lights.new(name, kind)
    L.energy, L.color = energy, color
    if kind == "AREA":
        L.size = size
    else:
        L.shadow_soft_size = radius
    o = bpy.data.objects.new(name, L)
    coll.objects.link(o)
    o.location = loc
    if target:
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


WARM = (1.0, 0.72, 0.45)
# Clear glass, so the moon comes through and throws the window onto the floor.
_g = next(n for n in M["glass"].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
_g.inputs["Transmission Weight"].default_value = 1.0
_g.inputs["Roughness"].default_value = 0.02
_g.inputs["Base Color"].default_value = (1, 1, 1, 1)
light("moon", "AREA", (WIN_X + 0.3, Y1 + 0.55, 2.6), 700, (0.55, 0.66, 1.0), 1.8, (WIN_X - 0.6, -0.6, 0)).visible_camera = False
for i, (loc, w) in enumerate(BULBS):
    light(f"bulb_light_{i}", "POINT", loc, w, WARM, radius=0.04)
for nm, px, pz, w in (("pinboard", PB_X, 2.2, 0.9), ("shelf", 7.8, 2.32, 1.1)):
    L = light(f"plight_{nm}", "AREA", (px, Y1 - 0.2, pz), 55, WARM, target=(px, Y1 - 0.05, pz - 1))
    L.data.shape = "RECTANGLE"
    L.data.size, L.data.size_y = w, 0.04

# The desk, imported as an occluder and light source for the bake only.
DESK_GLB = Path(__file__).resolve().parents[3] / "public/studio/desk/desk.glb"
occluders = []
if DESK_GLB.exists():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(DESK_GLB))
    occluders = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in occluders if o.parent is None]
    for r in roots:
        r.location = (0, 1.17, 0)
    for o in occluders:
        if o.type == "MESH" and (o.name.startswith("plinth") or any(s.material and s.material.name == "plinth" for s in o.material_slots)):
            o.hide_render = True
    bpy.context.view_layer.update()
    byname = {o.name: o for o in occluders}

    def world_center(o):
        cs = [o.matrix_world @ Vector(c) for c in o.bound_box]
        return sum(cs, Vector()) / 8

    lamp = byname.get("lamp_bulb")
    if lamp:
        at = world_center(lamp)
        light("desk_lamp_pool", "SPOT", at + Vector((0, 0, -0.015)), 22, WARM, radius=0.02, target=at + Vector((0, -0.1, -1)))
        L = bpy.data.objects["desk_lamp_pool"].data
        L.spot_size, L.spot_blend = math.radians(120), 0.6
    scr = byname.get("screen")
    if scr:
        at = world_center(scr)
        # The monitor's own glow: a soft cool panel just in front of the glass.
        light("monitor_glow", "AREA", at + Vector((0, -0.03, 0)), 9, (0.72, 0.8, 1.0), 0.5, at + Vector((0, -1, -0.15)))
        bpy.data.objects["monitor_glow"].data.shape = "RECTANGLE"
        bpy.data.objects["monitor_glow"].data.size_y = 0.3
        for slot in scr.material_slots:
            b = next(n for n in slot.material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            b.inputs["Emission Color"].default_value = (0.25, 0.3, 0.45, 1)
            b.inputs["Emission Strength"].default_value = 1.5
    print("DESK LIGHTS", bool(lamp), bool(scr))

cam_d = bpy.data.cameras.new("c")
cam_d.sensor_fit = "VERTICAL"
cam_d.angle_y = math.radians(40)  # the site's camera
cam = bpy.data.objects.new("c", cam_d)
coll.objects.link(cam)
scene.camera = cam


def aim(loc, tgt):
    cam.location = loc
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


# three.js stop poses converted to Blender (x, -z, y).
SHOTS = {
    "desk": ((0.9, -1.9, 1.55), (-0.9, 1.3, 0.8)),
    "pinboard": ((3.35, -1.75, 1.6), (1.75, 2.0, 1.4)),
    "bench": ((5.55, -0.6, 1.3), (4.35, 1.45, 0.9)),
    "shelf": ((8.45, -1.75, 1.55), (6.9, 1.9, 1.35)),
    "window": ((10.75, -1.6, 1.45), (9.35, 2.0, 1.55)),
    "door": ((12.6, -1.7, 1.4), (11.5, 2.0, 1.15)),
}

if MODE == "review":
    scene.render.resolution_x, scene.render.resolution_y = 1152, 720
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "room.blend"))
    want = argv[4].split(",") if len(argv) > 4 else list(SHOTS)
    for tag in want:
        aim(*SHOTS[tag])
        scene.render.filepath = str(OUT / f"review_{tag}.png")
        bpy.ops.render.render(write_still=True)
    print("DONE", OUT)
    raise SystemExit

# ═════════════════════════════════════════════════════════════════════════
# Bake: join the static room into two meshes (shell, props), give each a
# lightmap UV and bake the full lit colour (no reflections) into an atlas.
# three.js shows them unlit, so the browser draws Cycles' lighting for free.
# ═════════════════════════════════════════════════════════════════════════
KEEP = ("sky", "window_glass", "bulb", "light_switch", "camera_glass", "router_led")
SHELL = ("floor", "wall_", "skirting", "picture_rail", "ceiling", "beam_", "crown", "chair_rail", "wainscot", "rug", "runner")
bpy.ops.object.select_all(action="DESELECT")
for o in list(coll.objects):
    if o.type == "MESH" and o.modifiers:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
# The desk bakes too, except the parts the page keeps live: the glowing
# strips and bulb, the overlay targets (monitor, sketch, ID card) and the
# see-through chair mesh. Its plinth and fake floor shadow go.
DESK_LIVE = {"chair_back_mesh", "screen", "sketch_paper", "id_card", "id_photo", "id_line_0", "id_line_1", "id_line_2",
             "led_strip", "light_bar_led", "lamp_bulb", "strip_led"}
for o in occluders:
    if o.type == "MESH" and o.parent:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
for o in list(occluders):
    if o.type != "MESH" or o.name in ("plinth", "floor_ao") or o.hide_render:
        occluders.remove(o)
        bpy.data.objects.remove(o, do_unlink=True)
bpy.context.view_layer.update()
groups = {"shell": [], "props": [], "desk": []}
for o in coll.objects:
    if o.type != "MESH" or o.name.startswith(KEEP) or o.name in DESK_LIVE:
        continue
    if o in occluders:
        groups["desk"].append(o)
        continue
    groups["shell" if o.name.startswith(SHELL) else "props"].append(o)


def join(name, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
        # Unique material copies per group so each can bake to its own image.
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return j


joined = {}
for g, objs in groups.items():
    j = join(f"baked_{g}", objs)
    j.data.materials.foreach_get  # noqa
    for i, slot in enumerate(j.material_slots):
        slot.material = slot.material.copy()
    bpy.ops.object.select_all(action="DESELECT")
    j.select_set(True)
    bpy.context.view_layer.objects.active = j
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.002, scale_to_bounds=True)
    bpy.ops.uv.pack_islands(margin=0.002, rotate=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    joined[g] = j

scene.cycles.samples = SAMPLES
scene.render.bake.margin = 6
scene.render.bake.use_pass_direct = True
scene.render.bake.use_pass_indirect = True
scene.render.bake.use_pass_color = True
for g, j in joined.items():
    img = bpy.data.images.new(f"bake_{g}", BAKE_RES, BAKE_RES, float_buffer=True)
    for slot in j.material_slots:
        nt = slot.material.node_tree
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        nt.nodes.active = node
    bpy.ops.object.select_all(action="DESELECT")
    j.select_set(True)
    bpy.context.view_layer.objects.active = j
    # Combined without glossy: view-independent light, so it holds from every angle.
    scene.render.bake.use_pass_glossy = False
    scene.render.bake.use_pass_transmission = False
    scene.render.bake.use_pass_emit = True
    scene.render.bake.use_pass_diffuse = True
    bpy.ops.object.bake(type="COMBINED")
    # Save through the view transform, so the browser shows exactly this look.
    s = scene.render.image_settings
    s.file_format = "PNG"
    s.color_depth = "8"
    img.save_render(str(OUT / f"bake_{g}.png"), scene=scene)
    print("BAKED", g, flush=True)

# Swap the many materials for one plain one each: three.js puts the atlas on it.
for g, j in joined.items():
    j.data.materials.clear()
    j.data.materials.append(mat(f"baked_{g}", "#ffffff", 1.0))
    for p in j.data.polygons:
        p.material_index = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "room_baked.blend"))
bpy.ops.object.select_all(action="DESELECT")
for o in coll.objects:
    o.select_set(o.type == "MESH")
bpy.ops.export_scene.gltf(filepath=str(OUT / "room.glb"), export_format="GLB", use_selection=True, export_apply=True, export_yup=True, export_texcoords=True, export_normals=True, export_materials="EXPORT")
print("DONE", OUT)
