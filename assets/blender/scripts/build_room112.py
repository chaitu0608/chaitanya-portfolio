"""Room 112: CodeCell's tiny club room at KJSCE, late at night.

Run headless:
  Blender -b -P assets/blender/scripts/build_room112.py -- <out_dir> [samples] [width] [height]

Writes <out_dir>/room112.png, room112_depth.png and room112.blend.

A small Indian college room: oil-paint dado and whitewash above, Kota stone
floor, two tube lights, a ceiling fan, a barred window onto the night, two
metal desks pushed together with laptops, notepads, cutting-chai glasses and
an extension board, monobloc chairs, posters and a whiteboard. Props are
Poly Haven CC0 models (assets/blender/_cache, fetched by polyhaven_fetch.py)
plus our own laptop (assets/blender/source/laptop.blend).
"""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = Path(argv[0] if argv else "/tmp/room112")
SAMPLES = int(argv[1]) if len(argv) > 1 else 128
W = int(argv[2]) if len(argv) > 2 else 1920
H = int(argv[3]) if len(argv) > 3 else 1080
OUT.mkdir(parents=True, exist_ok=True)
ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "_cache"
random.seed(112)

if not bpy.app.background:  # this script resets Blender; never run it in an open session
    raise SystemExit("Run headless: Blender -b -P <script> -- <outdir>")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
coll = scene.collection

# room size (m): x across, y deep, z up. Camera stands by the door at +x,-y.
RX, RY, RZ = 4.2, 5.0, 3.05


def hexc(h, a=1.0):
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (*c, a)


def principled(name, color, rough=0.5, metal=0.0, **extra):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = hexc(color) if isinstance(color, str) else color
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    for k, v in extra.items():
        b.inputs[k].default_value = v
    return m


def emission(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = hexc(color)
    e.inputs["Strength"].default_value = strength
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def box(name, size, loc, mat=None, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    if mat:
        o.data.materials.append(mat)
    o.location = loc
    o.rotation_euler = rot
    return o


def cyl(name, r1, r2, depth, loc, mat, seg=24):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=depth)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    o.data.materials.append(mat)
    o.location = loc
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def asset(asset_id, loc=(0, 0, 0), rot_z=0.0, scale=1.0):
    """Import a cached Poly Haven glTF under one empty, so it moves as one."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(CACHE / asset_id / f"{asset_id}.gltf"))
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new(f"{asset_id}_root", None)
    coll.objects.link(root)
    for o in new:
        if o.parent is None:
            o.parent = root
    root.location = loc
    root.rotation_euler = (0, 0, rot_z)
    root.scale = (scale, scale, scale)
    return root


def text_plane(name, body, size, loc, rot, color="#1a1a1a", font_mat=None, extrude=0.0):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    t = bpy.context.object
    t.name = name
    t.data.body = body
    t.data.size = size
    t.data.extrude = extrude
    t.data.align_x = "LEFT"
    t.data.materials.append(font_mat or principled(f"{name}_ink", color, rough=0.6))
    return t


# ── materials ────────────────────────────────────────────────────────────
def wall_mat(name, top, bottom, split):
    """Whitewash above a glossy oil-paint dado, with grime and hand marks."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    step = nt.nodes.new("ShaderNodeMath")
    step.operation = "GREATER_THAN"
    step.inputs[1].default_value = split
    nt.links.new(sep.outputs["Z"], step.inputs[0])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs[6].default_value = hexc(bottom)
    mix.inputs[7].default_value = hexc(top)
    nt.links.new(step.outputs[0], mix.inputs[0])
    # grime: big soft noise darkening, stronger near the floor
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 1.6
    n.inputs["Detail"].default_value = 9
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (0.72, 0.7, 0.66, 1)
    ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"])
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs[0].default_value = 1.0
    nt.links.new(mix.outputs[2], mul.inputs[6])
    nt.links.new(ramp.outputs["Color"], mul.inputs[7])
    nt.links.new(mul.outputs[2], b.inputs["Base Color"])
    rough = nt.nodes.new("ShaderNodeMix")
    rough.inputs[2].default_value = 0.32
    rough.inputs[3].default_value = 0.92
    nt.links.new(step.outputs[0], rough.inputs[0])
    nt.links.new(rough.outputs[0], b.inputs["Roughness"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05
    n2 = nt.nodes.new("ShaderNodeTexNoise")
    n2.inputs["Scale"].default_value = 60
    nt.links.new(n2.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def kota_floor():
    """Grey-green Kota stone slabs, 60 cm, slightly glossy, with grout."""
    m = bpy.data.materials.new("kota")
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.0
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Brick Width"].default_value = 0.6
    brick.inputs["Row Height"].default_value = 0.6
    brick.inputs["Mortar Size"].default_value = 0.004
    brick.inputs["Color1"].default_value = hexc("#7d8478")
    brick.inputs["Color2"].default_value = hexc("#6c7369")
    brick.inputs["Mortar"].default_value = hexc("#3a3b37")
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 7
    n.inputs["Detail"].default_value = 12
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "OVERLAY"
    mix.inputs[0].default_value = 0.35
    nt.links.new(brick.outputs["Color"], mix.inputs[6])
    nt.links.new(n.outputs["Color"], mix.inputs[7])
    nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    rr = nt.nodes.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value = 0.18
    rr.inputs["To Max"].default_value = 0.45
    nt.links.new(n.outputs["Fac"], rr.inputs["Value"])
    nt.links.new(rr.outputs["Result"], b.inputs["Roughness"])
    return m


def code_screen(name, seed):
    """A dark editor full of syntax-coloured lines, glowing."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    uv = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (5.0, 26.0, 1)
    nt.links.new(uv.outputs["UV"], mp.inputs["Vector"])
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.31 + seed * 0.07
    brick.inputs["Brick Width"].default_value = 0.26
    brick.inputs["Row Height"].default_value = 0.5
    brick.inputs["Mortar Size"].default_value = 0.12
    brick.inputs["Bias"].default_value = 0.1
    brick.inputs["Color1"].default_value = hexc("#7fd1ff")
    brick.inputs["Color2"].default_value = hexc("#ffb86b")
    brick.inputs["Mortar"].default_value = hexc("#14161c")
    nt.links.new(mp.outputs[0], brick.inputs["Vector"])
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(brick.outputs["Color"], em.inputs["Color"])
    em.inputs["Strength"].default_value = 1.6
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


PLASTER = wall_mat("walls", "#e9e4d6", "#8fae94", 1.35)
CEIL = principled("ceiling", "#efece4", rough=0.95)
FLOOR = kota_floor()
STEEL_GREY = principled("grille", "#3b3f42", rough=0.45, metal=0.8)
WOOD_DOOR = principled("door", "#6b4a2e", rough=0.5)
GLASS = principled("chai_glass", "#ffffff", rough=0.02, **{"Transmission Weight": 1.0, "IOR": 1.5})
CHAI = principled("chai", "#a86a32", rough=0.15)
PAPER = principled("paper", "#f1ede2", rough=0.85)
WHITEBOARD = principled("whiteboard", "#f4f4f0", rough=0.12)
MARKER_B = principled("marker_blue", "#2346a8", rough=0.5)
MARKER_R = principled("marker_red", "#b8322a", rough=0.5)
CABLE = principled("cable", "#141414", rough=0.4)
NIGHT = emission("night_sky", "#1b2740", 0.9)

# ── the room shell ───────────────────────────────────────────────────────
box("floor", (RX, RY, 0.05), (0, 0, -0.025), FLOOR)
box("ceiling", (RX, RY, 0.05), (0, 0, RZ + 0.025), CEIL)
box("wall_back", (RX, 0.15, RZ), (0, RY / 2 + 0.075, RZ / 2), PLASTER)
box("wall_left", (0.15, RY, RZ), (-RX / 2 - 0.075, 0, RZ / 2), PLASTER)
box("wall_right", (0.15, RY, RZ), (RX / 2 + 0.075, 0, RZ / 2), PLASTER)
box("wall_front", (RX, 0.15, RZ), (0, -RY / 2 - 0.075, RZ / 2), PLASTER)
# skirting
for nm, sz, lc in [
    ("sk_back", (RX, 0.02, 0.1), (0, RY / 2 - 0.01, 0.05)),
    ("sk_left", (0.02, RY, 0.1), (-RX / 2 + 0.01, 0, 0.05)),
    ("sk_right", (0.02, RY, 0.1), (RX / 2 - 0.01, 0, 0.05)),
]:
    box(nm, sz, lc, principled(nm, "#5d6b5f", rough=0.4))

# window in the left wall: opening, sky beyond, MS grille and a ledge
WIN_Y, WIN_Z, WIN_W, WIN_H = 0.6, 1.75, 1.6, 1.3
bpy.ops.object.select_all(action="DESELECT")
cut = box("win_cut", (0.6, WIN_W, WIN_H), (-RX / 2 - 0.075, WIN_Y, WIN_Z))
wl = bpy.data.objects["wall_left"]
mod = wl.modifiers.new("win", "BOOLEAN")
mod.object = cut
mod.operation = "DIFFERENCE"
bpy.context.view_layer.objects.active = wl
bpy.ops.object.modifier_apply(modifier="win")
bpy.data.objects.remove(cut)
box("night", (0.05, WIN_W + 2, WIN_H + 2), (-RX / 2 - 1.2, WIN_Y, WIN_Z), NIGHT)
for k in range(9):  # vertical bars
    y = WIN_Y - WIN_W / 2 + (k + 0.5) * WIN_W / 9
    box(f"bar_{k}", (0.025, 0.025, WIN_H), (-RX / 2 - 0.04, y, WIN_Z), STEEL_GREY)
for z in (WIN_Z - WIN_H / 2 + 0.02, WIN_Z, WIN_Z + WIN_H / 2 - 0.02):
    box(f"rail_{z:.2f}", (0.03, WIN_W, 0.03), (-RX / 2 - 0.04, WIN_Y, z), STEEL_GREY)
box("sill", (0.28, WIN_W + 0.1, 0.05), (-RX / 2 + 0.06, WIN_Y, WIN_Z - WIN_H / 2 - 0.02), principled("sill", "#9aa49a", rough=0.35))

# ── furniture ────────────────────────────────────────────────────────────
# two metal desks pushed together into one long table along the room
asset("metal_office_desk", (-0.35, 0.95, 0), math.radians(90))
asset("metal_office_desk", (0.62, 0.95, 0), math.radians(-90))
TABLE_Z = 0.788
for i, (x, y, r) in enumerate([(-1.0, 0.3, 80), (-1.05, 1.5, 100), (1.25, 0.5, -95), (1.3, 1.65, -70), (0.2, -0.55, 8)]):
    asset("plastic_monobloc_chair_01", (x, y, 0), math.radians(r + random.uniform(-12, 12)))

# ── on the table ─────────────────────────────────────────────────────────
def laptop(loc, rot_z, seed):
    with bpy.data.libraries.load(str(ROOT / "source" / "laptop.blend")) as (src, dst):
        dst.objects = [n for n in src.objects if n in ("Base", "Lid", "Screen")]
    root = bpy.data.objects.new(f"laptop_{seed}", None)
    coll.objects.link(root)
    for o in dst.objects:
        coll.objects.link(o)
        if o.name.startswith("Screen"):
            o.data.materials.clear()
            o.data.materials.append(code_screen(f"code_{seed}", seed))
        if o.parent is None:
            o.parent = root
        if o.name.startswith("Lid"):
            o.rotation_euler = (-math.radians(108 + seed * 4), 0, 0)
    root.location = loc
    root.rotation_euler = (0, 0, rot_z)
    return root


laptop((-0.55, 0.45, TABLE_Z), math.radians(-100), 0)
laptop((-0.5, 1.55, TABLE_Z), math.radians(-75), 1)
laptop((0.75, 1.15, TABLE_Z), math.radians(95), 2)
n = asset("office_notepads", (0.15, 0.55, TABLE_Z), math.radians(20))
n.scale = (0.7, 0.7, 0.7)
asset("stationery_supplies", (0.35, 1.7, TABLE_Z + 0.07), math.radians(-30))

# cutting-chai glasses: small ribbed glass tumblers, half full
for i, (x, y) in enumerate([(-0.15, 0.25), (0.05, 1.35), (-0.25, 1.85), (0.55, 0.3)]):
    cyl(f"chai_glass_{i}", 0.026, 0.032, 0.085, (x, y, TABLE_Z + 0.0425), GLASS, 18)
    cyl(f"chai_{i}", 0.024, 0.029, 0.05, (x, y, TABLE_Z + 0.026), CHAI, 18)

# extension board with a tangle of chargers
box("ext_board", (0.32, 0.07, 0.04), (0.1, 1.05, TABLE_Z + 0.02), principled("ext", "#efeee8", rough=0.4))
for k in range(5):
    x = 0.0 + k * 0.05
    box(f"plug_{k}", (0.03, 0.03, 0.04), (x, 1.05, TABLE_Z + 0.06), principled(f"plug{k}", "#1c1c1c", rough=0.4))
    bpy.ops.curve.primitive_bezier_curve_add(location=(0, 0, 0))
    cv = bpy.context.object
    cv.name = f"cable_{k}"
    pts = cv.data.splines[0].bezier_points
    pts[0].co = (x, 1.05, TABLE_Z + 0.06)
    pts[0].handle_right = (x + random.uniform(-0.2, 0.2), 1.05 + random.uniform(-0.3, 0.3), TABLE_Z + 0.01)
    pts[0].handle_left = pts[0].co
    end = (random.uniform(-0.6, 0.7), random.uniform(0.3, 1.8), TABLE_Z + 0.005)
    pts[1].co = end
    pts[1].handle_left = (end[0] + random.uniform(-0.2, 0.2), end[1] + random.uniform(-0.2, 0.2), TABLE_Z + 0.005)
    pts[1].handle_right = end
    cv.data.bevel_depth = 0.0035
    cv.data.materials.append(CABLE)

# ── walls: whiteboard, posters, clock, notice, room number ──────────────
box("whiteboard", (1.8, 0.03, 1.1), (0.2, RY / 2 - 0.02, 1.55), WHITEBOARD)
box("wb_frame", (1.86, 0.035, 1.16), (0.2, RY / 2 - 0.005, 1.55), principled("wb_frame", "#b9bcbf", rough=0.3, metal=0.9))
text_plane("wb_text", "sprint: hackathon\n- auth   done\n- infra  done\n- demo by 9am\n\nship it!", 0.085, (-0.58, RY / 2 - 0.045, 1.98), (math.radians(90), 0, 0), font_mat=MARKER_B)
text_plane("wb_text2", "API -> queue -> worker", 0.06, (0.35, RY / 2 - 0.045, 1.2), (math.radians(90), 0, 0), font_mat=MARKER_R)
text_plane("room_no", "ROOM NO. 112", 0.1, (1.25, RY / 2 - 0.005, 2.55), (math.radians(90), 0, 0), color="#2b3a2e")

POSTER_COLS = ["#ffcf3a", "#ff5b3a", "#1d2c4f", "#e8e3d6"]
for i, (y, z, w, h, txt) in enumerate([(-0.9, 1.9, 0.6, 0.84, "CODECELL\nHACK\nNIGHT"), (-1.7, 1.75, 0.42, 0.6, "BUILD\nSHIP\nREPEAT"), (1.9, 2.05, 0.5, 0.7, "KJSCE\nTECH\nFEST")]):
    col = POSTER_COLS[i % len(POSTER_COLS)]
    box(f"poster_{i}", (0.005, w, h), (-RX / 2 + 0.005, y, z), principled(f"poster_{i}", col, rough=0.7))
    text_plane(f"poster_t_{i}", txt, 0.09, (-RX / 2 + 0.012, y - w / 2 + 0.05, z + h / 2 - 0.15), (math.radians(90), 0, math.radians(90)), color="#16161a" if col != "#1d2c4f" else "#f4efe6")

clock = asset("wall_clock", (RX / 2 - 0.01, 0.9, 2.45), math.radians(90))
box("notice", (0.005, 0.7, 0.5), (RX / 2 - 0.005, -0.4, 1.7), principled("corkboard", "#a5784c", rough=0.9))
for k in range(5):
    box(f"note_{k}", (0.003, random.uniform(0.1, 0.18), random.uniform(0.12, 0.2)), (RX / 2 - 0.009, -0.4 + random.uniform(-0.25, 0.25), 1.7 + random.uniform(-0.15, 0.15)), PAPER, rot=(random.uniform(-0.1, 0.1), 0, 0))

# corner: cardboard boxes, a trash bag, a water can
asset("cardboard_box_01", (-1.65, 2.15, 0), math.radians(12))
asset("cardboard_box_01", (-1.62, 2.18, 0.36), math.radians(-8)).scale = (0.8, 0.8, 0.8)
asset("trashbag", (1.7, 2.2, 0), 0.4)
asset("plastic_bottle_gallon", (1.55, -2.0, 0), 0.2)

# ── lights: two tube lights, a ceiling fan, laptop glow, night through window
fan = asset("ceiling_fan", (0.1, 0.6, RZ), 0.3)
BATTEN = principled("batten", "#e8e8e4", rough=0.35, metal=0.2)
for i, y in enumerate((-0.6, 1.4)):
    on = i == 0
    box(f"batten_{i}", (0.06, 1.24, 0.05), (-RX / 2 + 0.03, y, 2.55), BATTEN)
    tube = cyl(f"tube_{i}", 0.014, 0.014, 1.2, (-RX / 2 + 0.065, y, 2.53), emission(f"tube_{i}", "#eef5ff", 14 if on else 0.0) if on else principled(f"tube_off_{i}", "#dfe3e6", rough=0.2), 12)
    tube.rotation_euler = (math.radians(90), 0, 0)
    if on:
        bpy.ops.object.light_add(type="AREA", location=(-RX / 2 + 0.12, y, 2.5))
        a = bpy.context.object
        a.data.shape = "RECTANGLE"
        a.data.size = 0.05
        a.data.size_y = 1.2
        a.data.energy = 70
        a.data.color = (0.9, 0.96, 1.0)
        a.rotation_euler = (0, math.radians(-90), 0)
# laptop spill: a soft cool glow above each screen
for (x, y) in [(-0.55, 0.45), (-0.5, 1.55), (0.75, 1.15)]:
    bpy.ops.object.light_add(type="POINT", location=(x, y, TABLE_Z + 0.3))
    pl = bpy.context.object
    pl.data.energy = 6
    pl.data.color = (0.6, 0.8, 1.0)
    pl.data.shadow_soft_size = 0.2
# soft warm bounce from the corridor through the door gap
bpy.ops.object.light_add(type="AREA", location=(RX / 2 - 0.2, -RY / 2 + 0.3, 1.2))
d = bpy.context.object
d.data.size = 0.8
d.data.energy = 25
d.data.color = (1.0, 0.8, 0.55)
d.rotation_euler = (math.radians(70), 0, math.radians(135))

world = bpy.data.worlds.new("night")
scene.world = world
world.use_nodes = True
next(n for n in world.node_tree.nodes if n.type == "BACKGROUND").inputs["Color"].default_value = (0.01, 0.014, 0.025, 1)

# ── camera: by the door, a little high, wide ─────────────────────────────
cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 22
cam_data.sensor_width = 36
cam_data.dof.use_dof = True
cam_data.dof.aperture_fstop = 4.0
cam = bpy.data.objects.new("cam", cam_data)
coll.objects.link(cam)
scene.camera = cam
cam.location = (RX / 2 - 0.35, -RY / 2 + 0.35, 1.72)
target = Vector((-0.45, 1.3, 0.95))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
cam_data.dof.focus_distance = (Vector((0.0, 0.9, TABLE_Z)) - cam.location).length

# ── render ───────────────────────────────────────────────────────────────
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for dv in prefs.devices:
        dv.use = True
    scene.cycles.device = "GPU"
except Exception:
    pass
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 8
scene.render.resolution_x = W
scene.render.resolution_y = H
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
except TypeError:
    pass
scene.view_settings.exposure = -0.35
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = str(OUT / "room112.png")
if "--depth-only" not in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "room112.blend"))
if "--depth-only" not in sys.argv:
    bpy.ops.render.render(write_still=True)
    print("RENDERED", flush=True)

# Depth plate for parallax: surfaces emit nearness (white = near), half res.
dm = bpy.data.materials.new("depth")
dm.use_nodes = True
dn = dm.node_tree
dn.nodes.clear()
do = dn.nodes.new("ShaderNodeOutputMaterial")
cd = dn.nodes.new("ShaderNodeCameraData")
mr = dn.nodes.new("ShaderNodeMapRange")
mr.inputs["From Min"].default_value = 0.5
mr.inputs["From Max"].default_value = 7.0
mr.inputs["To Min"].default_value = 1
mr.inputs["To Max"].default_value = 0
dn.links.new(cd.outputs["View Distance"], mr.inputs["Value"])
de = dn.nodes.new("ShaderNodeEmission")
dn.links.new(mr.outputs["Result"], de.inputs["Color"])
dn.links.new(de.outputs[0], do.inputs["Surface"])
scene.view_layers[0].material_override = dm
scene.world = bpy.data.worlds.new("black")
scene.world.use_nodes = True
next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND").inputs["Color"].default_value = (0, 0, 0, 1)
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.view_settings.exposure = 0
scene.cycles.samples = 16
scene.cycles.use_denoising = False
cam.data.dof.use_dof = False
scene.render.resolution_x = W // 2
scene.render.resolution_y = H // 2
for o in bpy.data.objects:
    if o.type == "LIGHT":
        o.hide_render = True
scene.render.filepath = str(OUT / "room112_depth.png")
bpy.ops.render.render(write_still=True)
print("DEPTH", flush=True)
