"""Twin office towers with a sky bridge, on a street-corner plinth, at dusk.

Run headless:
  Blender -b -P assets/blender/scripts/build_towers.py -- <out_dir> [samples] [width] [height]

Writes <out_dir>/towers.blend and <out_dir>/towers.png (transparent).
A generic glass-tower pair: not a survey of any specific building.
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = Path(argv[0] if argv else "/tmp/towers")
SAMPLES = int(argv[1]) if len(argv) > 1 else 160
W = int(argv[2]) if len(argv) > 2 else 960
H = int(argv[3]) if len(argv) > 3 else 730
OUT.mkdir(parents=True, exist_ok=True)
random.seed(112)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ── materials ────────────────────────────────────────────────────────────
def principled(name, color, rough=0.5, metal=0.0, **extra):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    for k, v in extra.items():
        b.inputs[k].default_value = v
    return m


def hexc(h):
    h = h.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


glass = principled("glass", hexc("#1b2a3a"), rough=0.06, metal=0.0)
gb = next(n for n in glass.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
gb.inputs["Transmission Weight"].default_value = 0.72
gb.inputs["IOR"].default_value = 1.45
mullion = principled("mullion", hexc("#c9ccd1"), rough=0.32, metal=0.9)
spandrel = principled("spandrel", hexc("#2d3440"), rough=0.4, metal=0.6)
concrete = principled("concrete", hexc("#9a958c"), rough=0.85)
roof = principled("roof", hexc("#6f6c66"), rough=0.9)
plinth = principled("plinth", hexc("#1d1d21"), rough=0.6)
asphalt = principled("asphalt", hexc("#2a2b2e"), rough=0.92)
paving = principled("paving", hexc("#8c8984"), rough=0.8)
paint = principled("paint", hexc("#efe9dc"), rough=0.6)
bark = principled("bark", hexc("#3b2a1e"), rough=0.9)
leaf = principled("leaf", hexc("#2f6b45"), rough=0.7)
beacon = principled("beacon", hexc("#ff5b3a"), rough=0.4, **{"Emission Color": (*hexc("#ff5b3a"), 1), "Emission Strength": 18.0})
lamp = principled("lamp", hexc("#ffd9a0"), rough=0.4, **{"Emission Color": (*hexc("#ffcf8a"), 1), "Emission Strength": 12.0})


def interior_material():
    """Rooms behind the glass: a warm lit grid with some dark offices."""
    m = bpy.data.materials.new("interior")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    # Cell index from object coords: one cell per bay and floor.
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(coord.outputs["Object"], sep.inputs[0])
    mul_xy = nt.nodes.new("ShaderNodeMath"); mul_xy.operation = "ADD"
    nt.links.new(sep.outputs["X"], mul_xy.inputs[0]); nt.links.new(sep.outputs["Y"], mul_xy.inputs[1])
    bay = nt.nodes.new("ShaderNodeMath"); bay.operation = "MULTIPLY"; bay.inputs[1].default_value = 9 / 0.62
    nt.links.new(mul_xy.outputs[0], bay.inputs[0])
    bayf = nt.nodes.new("ShaderNodeMath"); bayf.operation = "FLOOR"
    nt.links.new(bay.outputs[0], bayf.inputs[0])
    flr = nt.nodes.new("ShaderNodeMath"); flr.operation = "MULTIPLY"; flr.inputs[1].default_value = 1 / 0.072
    nt.links.new(sep.outputs["Z"], flr.inputs[0])
    flrf = nt.nodes.new("ShaderNodeMath"); flrf.operation = "FLOOR"
    nt.links.new(flr.outputs[0], flrf.inputs[0])
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(bayf.outputs[0], comb.inputs["X"]); nt.links.new(flrf.outputs[0], comb.inputs["Y"])
    rnd = nt.nodes.new("ShaderNodeTexWhiteNoise"); rnd.noise_dimensions = "3D"
    nt.links.new(comb.outputs[0], rnd.inputs["Vector"])
    # Object random so the two towers differ.
    info = nt.nodes.new("ShaderNodeObjectInfo")
    add = nt.nodes.new("ShaderNodeVectorMath"); add.operation = "ADD"
    nt.links.new(comb.outputs[0], add.inputs[0]); nt.links.new(info.outputs["Location"], add.inputs[1])
    nt.links.new(add.outputs[0], rnd.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position = 0.0; els[0].color = (*hexc("#0b0f16"), 1)
    els[1].position = 0.58; els[1].color = (*hexc("#0b0f16"), 1)
    e = els.new(0.6); e.color = (*hexc("#ffc98a"), 1)
    e = els.new(0.82); e.color = (*hexc("#fff1dc"), 1)
    e = els.new(0.94); e.color = (*hexc("#a9c4ff"), 1)
    ramp.color_ramp.interpolation = "CONSTANT"
    nt.links.new(rnd.outputs["Value"], ramp.inputs["Fac"])
    strength = nt.nodes.new("ShaderNodeMath"); strength.operation = "MULTIPLY"; strength.inputs[1].default_value = 3.2
    bw = nt.nodes.new("ShaderNodeRGBToBW")
    nt.links.new(ramp.outputs["Color"], bw.inputs[0]); nt.links.new(bw.outputs[0], strength.inputs[0])
    nt.links.new(ramp.outputs["Color"], emit.inputs["Color"])
    nt.links.new(strength.outputs[0], emit.inputs["Strength"])
    nt.links.new(emit.outputs[0], out.inputs["Surface"])
    return m


interior = interior_material()


# ── helpers ──────────────────────────────────────────────────────────────
def box(name, size, loc, mat, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    if bevel:
        m = o.modifiers.new("bevel", "BEVEL")
        m.width = bevel
        m.segments = 2
        m.limit_method = "ANGLE"
    return o


def array(o, count, offset):
    m = o.modifiers.new("array", "ARRAY")
    m.count = count
    m.use_relative_offset = False
    m.use_constant_offset = True
    m.constant_offset_displace = offset
    return o


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


# ── site ─────────────────────────────────────────────────────────────────
SX, SY = 3.0, 2.3
box("plinth", (SX, SY, 0.16), (0, 0, -0.08), plinth, bevel=0.03)
box("road", (SX - 0.04, 0.46, 0.012), (0, -SY / 2 + 0.25, 0.006), asphalt)
dashes = box("dash", (0.12, 0.018, 0.004), (-SX / 2 + 0.2, -SY / 2 + 0.25, 0.014), paint)
array(dashes, 11, (0.27, 0, 0))
box("kerb", (SX - 0.04, 0.05, 0.03), (0, -SY / 2 + 0.5, 0.015), concrete)
box("plaza", (SX - 0.04, SY - 0.56, 0.02), (0, 0.27, 0.01), paving)
# paving joints
joints = box("joint", (SX - 0.06, 0.004, 0.003), (0, -SY / 2 + 0.6, 0.0215), plinth)
array(joints, 15, (0, 0.11, 0))

# ── towers ───────────────────────────────────────────────────────────────
FLOORS = 30
FH = 0.072
TW = 0.62  # footprint
BASE = 0.2  # podium height
TOWERS = [(-0.62, 0.42), (0.62, 0.30)]
for ti, (tx, ty) in enumerate(TOWERS):
    h = FLOORS * FH
    z0 = BASE
    # rooms behind glass, then the glass skin
    room = box(f"rooms_{ti}", (TW - 0.03, TW - 0.03, h - 0.02), (tx, ty, z0 + h / 2), interior)
    skin = box(f"glass_{ti}", (TW, TW, h), (tx, ty, z0 + h / 2), glass)
    # floor plates show as thin bands at every level
    slab = box(f"slab_{ti}", (TW + 0.012, TW + 0.012, 0.012), (tx, ty, z0 + FH), spandrel)
    array(slab, FLOORS - 1, (0, 0, FH))
    # vertical mullions on each face
    parts = []
    bays = 9
    step = TW / bays
    for side in range(4):
        ang = side * math.pi / 2
        nx, ny = math.cos(ang), math.sin(ang)
        tx2, ty2 = -ny, nx
        start = Vector((tx + nx * (TW / 2 + 0.006) - tx2 * TW / 2, ty + ny * (TW / 2 + 0.006) - ty2 * TW / 2, z0 + h / 2))
        size = (0.008 if abs(nx) < 0.5 else 0.014, 0.014 if abs(nx) < 0.5 else 0.008, h)
        fin = box(f"fin_{ti}_{side}", size, start, mullion)
        array(fin, bays + 1, (tx2 * step, ty2 * step, 0))
        parts.append(fin)
    join(parts, f"mullions_{ti}")
    # double-height lobby and a crown
    box(f"lobby_{ti}", (TW + 0.02, TW + 0.02, 0.01), (tx, ty, z0 + 0.005), concrete)
    crown = box(f"crown_{ti}", (TW + 0.03, TW + 0.03, 0.05), (tx, ty, z0 + h + 0.025), concrete, bevel=0.006)
    louvre = box(f"plant_{ti}", (TW * 0.6, TW * 0.5, 0.1), (tx, ty + 0.03, z0 + h + 0.1), spandrel, bevel=0.004)
    slats = box(f"slat_{ti}", (TW * 0.6 + 0.004, 0.006, 0.004), (tx, ty + 0.03 - TW * 0.25 - 0.003, z0 + h + 0.065), mullion)
    array(slats, 8, (0, 0, 0.011))
    mast = box(f"mast_{ti}", (0.012, 0.012, 0.22), (tx + TW * 0.3, ty - TW * 0.3, z0 + h + 0.16), mullion)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.012, location=(tx + TW * 0.3, ty - TW * 0.3, z0 + h + 0.28))
    bpy.context.object.data.materials.append(beacon)
    bpy.context.object.name = f"beacon_{ti}"

# podium joining the two towers
box("podium", (2.2, 0.82, BASE), (0, 0.36, BASE / 2), glass)
box("podium_rooms", (2.16, 0.78, BASE - 0.02), (0, 0.36, BASE / 2), interior)
box("podium_roof", (2.24, 0.86, 0.02), (0, 0.36, BASE + 0.01), concrete, bevel=0.004)
box("canopy", (0.7, 0.22, 0.012), (0, -0.12, 0.12), mullion, bevel=0.003)
for x in (-0.3, 0.3):
    box(f"canopy_post_{x}", (0.01, 0.01, 0.12), (x, -0.2, 0.06), mullion)

# sky bridge at two-thirds height, with diagonal trusses
zb = BASE + FH * 19.5
bx0, bx1 = TOWERS[0][0] + TW / 2, TOWERS[1][0] - TW / 2
bl = bx1 - bx0
by = 0.36
box("bridge_glass", (bl, 0.2, 0.15), ((bx0 + bx1) / 2, by, zb), glass)
box("bridge_floor", (bl + 0.02, 0.22, 0.02), ((bx0 + bx1) / 2, by, zb - 0.085), spandrel)
box("bridge_roof", (bl + 0.02, 0.22, 0.016), ((bx0 + bx1) / 2, by, zb + 0.083), spandrel)
truss = []
n = 4
seg = bl / n
for side in (-0.105, 0.105):
    for i in range(n):
        x = bx0 + seg * (i + 0.5)
        t = box(f"truss_{side}_{i}", (math.hypot(seg, 0.15), 0.008, 0.008), (x, by + side, zb), mullion)
        t.rotation_euler = (0, (1 if i % 2 else -1) * math.atan2(0.15, seg), 0)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
        truss.append(t)

# ── trees and lamps along the kerb ───────────────────────────────────────
for i in range(9):
    x = -SX / 2 + 0.25 + i * 0.32
    y = -SY / 2 + 0.6
    box(f"trunk_{i}", (0.014, 0.014, 0.11), (x, y, 0.075), bark)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.065, location=(x, y, 0.17))
    c = bpy.context.object
    c.name = f"canopy_{i}"
    c.scale = (1, 1, 1.15 + random.random() * 0.2)
    d = c.modifiers.new("lumps", "DISPLACE")
    tex = bpy.data.textures.new(f"lumps_{i}", "CLOUDS")
    tex.noise_scale = 0.04
    d.texture = tex
    d.strength = 0.03
    c.data.materials.append(leaf)
    bpy.ops.object.shade_smooth()
    if i % 2 == 0:
        lx = x + 0.16
        box(f"lamp_post_{i}", (0.008, 0.008, 0.2), (lx, y - 0.02, 0.12), mullion)
        box(f"lamp_head_{i}", (0.03, 0.016, 0.01), (lx, y - 0.032, 0.222), lamp)

# ── light, world, camera ─────────────────────────────────────────────────
world = bpy.data.worlds.new("dusk")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
sky = world.node_tree.nodes.new("ShaderNodeTexGradient")
coord = world.node_tree.nodes.new("ShaderNodeTexCoord")
mapping = world.node_tree.nodes.new("ShaderNodeMapping")
mapping.inputs["Rotation"].default_value = (0, math.radians(-90), 0)
ramp = world.node_tree.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = (*hexc("#c8bcb4"), 1)
ramp.color_ramp.elements[1].color = (*hexc("#3a5a9a"), 1)
world.node_tree.links.new(coord.outputs["Generated"], mapping.inputs[0])
world.node_tree.links.new(mapping.outputs[0], sky.inputs[0])
world.node_tree.links.new(sky.outputs[0], ramp.inputs[0])
world.node_tree.links.new(ramp.outputs[0], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 0.42

bpy.ops.object.light_add(type="SUN", location=(4, -3, 5))
sun = bpy.context.object
sun.data.energy = 1.6
sun.data.color = hexc("#ffd2a8")
sun.data.angle = math.radians(3)
sun.rotation_euler = (math.radians(68), 0, math.radians(-128))
bpy.ops.object.light_add(type="AREA", location=(-3, -2, 4))
fill = bpy.context.object
fill.data.energy = 160
fill.data.size = 4
fill.data.color = hexc("#8fb0ff")
fill.rotation_euler = (math.radians(50), 0, math.radians(-60))

bpy.ops.object.camera_add()
cam = bpy.context.object
scene.camera = cam
cam.data.type = "ORTHO"
cam.data.ortho_scale = 4.95
cam.rotation_euler = (math.radians(58), 0, math.radians(30))
target = Vector((-0.05, 0.05, 1.0))
cam.location = target + cam.rotation_euler.to_matrix() @ Vector((0, 0, 12))

scene.render.engine = "CYCLES"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
except Exception as exc:  # CPU fallback
    print("GPU unavailable:", exc)
scene.render.resolution_x = W
scene.render.resolution_y = H
scene.render.film_transparent = True
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.filepath = str(OUT / "towers.png")

bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "towers.blend"))
bpy.ops.render.render(write_still=True)
print("DONE", OUT)
