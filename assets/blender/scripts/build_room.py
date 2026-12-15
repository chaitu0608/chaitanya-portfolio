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
    "wall": mat("wall_plaster", "#2a2a30", 0.92),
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

# ── review renders ───────────────────────────────────────────────────────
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
scene.view_settings.view_transform = "AgX"
scene.render.resolution_x, scene.render.resolution_y = 1400, 700
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs["Color"].default_value = (0.02, 0.025, 0.05, 1)
bg.inputs["Strength"].default_value = 0.4


def light(name, kind, loc, energy, color, size=0.3, target=None):
    L = bpy.data.lights.new(name, kind)
    L.energy, L.color = energy, color
    if kind == "AREA":
        L.size = size
    o = bpy.data.objects.new(name, L)
    coll.objects.link(o)
    o.location = loc
    if target:
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


light("moon", "AREA", (WIN_X, Y1 + 0.6, 2.0), 200, (0.6, 0.7, 1.0), 2.0, (WIN_X, 0, 0))
for x in (0, 2.6, 5.2, 7.8):
    light(f"pool_{x}", "SPOT", (x, 0.6, 2.9), 160, (1.0, 0.75, 0.5), target=(x, 1.4, 0.8))
cam_d = bpy.data.cameras.new("c")
cam_d.lens = 22
cam = bpy.data.objects.new("c", cam_d)
coll.objects.link(cam)
scene.camera = cam
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "room.blend"))
for tag, loc, tgt in (("wide", (5.5, -6.5, 1.8), (5.5, 1.5, 1.2)), ("window", (9.0, -1.5, 1.4), (10.4, 2, 1.5))):
    cam.location = loc
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str(OUT / f"review_{tag}.png")
    bpy.ops.render.render(write_still=True)

# ── export ───────────────────────────────────────────────────────────────
for o in coll.all_objects:
    o.select_set(o.type == "MESH")
bpy.ops.export_scene.gltf(filepath=str(OUT / "room.glb"), export_format="GLB", use_selection=True, export_apply=True, export_yup=True)
print("DONE", OUT)
