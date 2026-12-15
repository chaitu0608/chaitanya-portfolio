"""A thin aluminium laptop for the projects chapter.

Run headless:
  Blender -b -P assets/blender/scripts/build_laptop.py -- <out_dir> [samples] [angle_deg]

Writes into <out_dir>:
  laptop.blend      the source scene (never overwrites an existing file of the same
                    name elsewhere; the out dir is yours)
  laptop.glb        web model: nodes "Base", "Lid" (origin on the hinge axis,
                    closed at rotation 0), "Screen" (child of Lid, UVs 0..1)
  review_*.png      Cycles review renders from several angles

A generic laptop, not a copy of any brand's product: no logo, own monogram.
Units are metres at real size (about 30 cm wide).
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = Path(argv[0] if argv else "/tmp/laptop")
SAMPLES = int(argv[1]) if len(argv) > 1 else 96
OPEN = math.radians(float(argv[2]) if len(argv) > 2 else 112)
OUT.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ── dimensions (m) ───────────────────────────────────────────────────────
W, D, H = 0.304, 0.214, 0.0118  # base
LT = 0.0052  # lid thickness
HINGE_Y = D / 2 - 0.0062  # hinge axis, a little in from the back edge
HINGE_Z = H + 0.0004
LID_D = 0.2105  # lid depth from hinge to front edge
R_CORNER = 0.0115


def hexc(h):
    h = h.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


def principled(name, color, rough=0.5, metal=0.0, **extra):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*hexc(color), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    for k, v in extra.items():
        b.inputs[k].default_value = v
    return m


# Graphite anodised aluminium, near-black glass, matte keycaps.
alu = principled("aluminium", "#3a3c42", rough=0.34, metal=1.0)
alu_dark = principled("aluminium_dark", "#26272b", rough=0.42, metal=1.0)
keycap = principled("keycap", "#121316", rough=0.62)
glass = principled("bezel_glass", "#060607", rough=0.08, **{"Coat Weight": 0.6, "Coat Roughness": 0.03})
pad = principled("trackpad", "#34363c", rough=0.3, metal=0.85)
rubber = principled("rubber", "#141414", rough=0.9)
port = principled("port", "#050505", rough=0.7)
mono = principled("monogram", "#8d9099", rough=0.12, metal=1.0)
lens = principled("lens", "#0b1020", rough=0.05)
screen = principled("screen", "#0c0c0f", rough=0.3, **{"Emission Color": (*hexc("#202538"), 1), "Emission Strength": 1.0})
backlight = principled("backlight", "#0a0a0c", rough=0.9, **{"Emission Color": (*hexc("#ff6a45"), 1), "Emission Strength": 0.18})


# ── helpers ──────────────────────────────────────────────────────────────
def link(obj):
    scene.collection.objects.link(obj)
    return obj


def box(name, size, loc, mat=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    ob.location = loc
    if mat:
        me.materials.append(mat)
    return ob


def apply_mods(ob):
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def round_vertical(ob, radius, segs=10):
    """Bevel only the four vertical edges: the rounded plan-view corners."""
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    edges = [e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).normalized().z) > 0.99]
    bmesh.ops.bevel(bm, geom=edges, offset=radius, segments=segs, affect="EDGES", profile=0.5)
    bm.to_mesh(me)
    bm.free()


def soften(ob, width, segs=3):
    m = ob.modifiers.new("soften", "BEVEL")
    m.width = width
    m.segments = segs
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(40)
    apply_mods(ob)


def cut(target, cutter):
    m = target.modifiers.new("cut", "BOOLEAN")
    m.operation = "DIFFERENCE"
    m.object = cutter
    m.solver = "EXACT"
    apply_mods(target)
    bpy.data.objects.remove(cutter)


def smooth(ob, angle=35):
    # Flat, wide faces stay flat-shaded: smoothing them across boolean cuts
    # streaks the palm rest. Only the rounded sides and bevels are smoothed.
    for p in ob.data.polygons:
        p.use_smooth = abs(p.normal.z) < 0.98
    bpy.context.view_layer.objects.active = ob
    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except RuntimeError:
        pass
    try:
        ob.data.set_sharp_from_angle(angle=math.radians(angle))
    except AttributeError:
        pass


def join(name, parts):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    ob.data.name = name
    return ob


def put_origin_at_world_zero(ob):
    """Bake the object's offset into its mesh so its origin is (0, 0, 0)."""
    ob.data.transform(ob.matrix_basis)
    ob.matrix_basis.identity()


def rounded_slab(name, w, d, h, loc, r, mat, soft=0.0012):
    ob = box(name, (w, d, h), loc, mat)
    round_vertical(ob, r)
    soften(ob, soft)
    return ob


# ── base ─────────────────────────────────────────────────────────────────
base = rounded_slab("Base", W, D, H, (0, 0, H / 2), R_CORNER, alu, soft=0.0016)

# Keyboard well, trackpad well, thumb scoop and ports, cut into the body.
KB_W, KB_D = 0.2745, 0.1105
KB_Y = 0.0375
well = box("well", (KB_W, KB_D, 0.003), (0, KB_Y, H + 0.0012))
round_vertical(well, 0.004, 6)
cut(base, well)

TP_W, TP_D = 0.136, 0.0735
TP_Y = -0.0605
tpw = box("tpw", (TP_W + 0.0008, TP_D + 0.0008, 0.002), (0, TP_Y, H + 0.0007))
round_vertical(tpw, 0.006, 8)
cut(base, tpw)

scoop = bpy.data.objects.new("scoop", bpy.data.meshes.new("scoop"))
link(scoop)
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=16, radius=1.0)
bmesh.ops.scale(bm, vec=Vector((0.026, 0.006, 0.0042)), verts=bm.verts)
bm.to_mesh(scoop.data)
bm.free()
scoop.location = (0, -D / 2 - 0.0028, H)
cut(base, scoop)

for i, x in enumerate((-0.098, -0.0835)):  # two USB-C on the left side
    slot = box(f"usb{i}", (0.006, 0.0088, 0.0032), (-W / 2, x + 0.06, H * 0.48))
    round_vertical(slot, 0.0001, 1)
    m = slot.modifiers.new("r", "BEVEL")
    m.width = 0.0014
    m.segments = 4
    apply_mods(slot)
    cut(base, slot)
jack = bpy.data.objects.new("jack", bpy.data.meshes.new("jack"))
link(jack)
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.0019, radius2=0.0019, depth=0.01)
bm.to_mesh(jack.data)
bm.free()
jack.rotation_euler = (0, math.pi / 2, 0)
jack.location = (W / 2, 0.045, H * 0.5)
cut(base, jack)
smooth(base)

# Port interiors, so the holes read as ports and not as voids.
port_backs = []
for i, x in enumerate((-0.098, -0.0835)):
    port_backs.append(box(f"usbin{i}", (0.0006, 0.0082, 0.0026), (-W / 2 + 0.0026, x + 0.06, H * 0.48), port))
for o in port_backs:
    o.parent = base

# Keyboard backlight: an emissive floor in the well, visible between the caps.
glow = box("glow", (KB_W - 0.002, KB_D - 0.002, 0.0002), (0, KB_Y, H - 0.0002), backlight)

# Keycaps on an 18.7 mm pitch: a half-height function row, then five rows.
U = 0.0187
GAP = 0.0019
rows = [
    [1.0357] * 14,
    [1] * 13 + [1.5],
    [1.5] + [1] * 13,
    [1.8] + [1] * 11 + [1.7],
    [2.3] + [1] * 10 + [2.2],
    [1, 1, 1, 1.25, 5.0, 1.25, 1, "ARROWS"],
]
caps = []
y = KB_Y + KB_D / 2 - 0.0042
for r, row in enumerate(rows):
    hgt = U * 0.52 if r == 0 else U
    yc = y - hgt / 2
    x = -14.5 * U / 2
    for k in row:
        if k == "ARROWS":
            # Inverted T: left, up/down halves, right.
            for j in range(3):
                cx = x + U * (j + 0.5)
                if j == 1:
                    caps.append(box("cap", (U - GAP, U / 2 - GAP, 0.0011), (cx, yc + U / 4, H + 0.00015)))
                    caps.append(box("cap", (U - GAP, U / 2 - GAP, 0.0011), (cx, yc - U / 4, H + 0.00015)))
                else:
                    caps.append(box("cap", (U - GAP, U / 2 - GAP, 0.0011), (cx, yc - U / 4, H + 0.00015)))
            x += 3 * U
            continue
        w = k * U
        caps.append(box("cap", (w - GAP, hgt - GAP, 0.0011), (x + w / 2, yc, H + 0.00015)))
        x += w
    y -= hgt
for c in caps:
    m = c.modifiers.new("b", "BEVEL")
    m.width = 0.0007
    m.segments = 2
    apply_mods(c)
keys = join("Keys", caps)
keys.data.materials.clear()
keys.data.materials.append(keycap)
smooth(keys, 50)

# Power key at the end of the function row gets a ring.
trackpad = rounded_slab("Trackpad", TP_W, TP_D, 0.0008, (0, TP_Y, H - 0.0001), 0.0058, pad, soft=0.0003)

feet = []
for sx in (-1, 1):
    for sy in (-1, 1):
        f = bpy.data.objects.new("foot", bpy.data.meshes.new("foot"))
        link(f)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.0052, radius2=0.0048, depth=0.0009)
        bm.to_mesh(f.data)
        bm.free()
        f.location = (sx * (W / 2 - 0.024), sy * (D / 2 - 0.021), -0.00045)
        f.data.materials.append(rubber)
        feet.append(f)

# Hinge barrel along the back.
hinge = bpy.data.objects.new("hinge", bpy.data.meshes.new("hinge"))
link(hinge)
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=0.0043, radius2=0.0043, depth=W - 0.06)
bm.to_mesh(hinge.data)
bm.free()
hinge.rotation_euler = (0, math.pi / 2, 0)
hinge.location = (0, HINGE_Y, HINGE_Z - 0.0012)
hinge.data.materials.append(alu_dark)
smooth(hinge, 80)

base_parts = join("Base", [base, glow, keys, trackpad, hinge, *feet, *port_backs])
put_origin_at_world_zero(base_parts)

# ── lid (built closed, origin on the hinge axis) ─────────────────────────
lid = rounded_slab("Lid", W, LID_D, LT, (0, -LID_D / 2, LT / 2), R_CORNER, alu, soft=0.0014)
smooth(lid)

# Black glass covers the inside face; the panel sits just under it.
bez = box("bezel", (W - 0.0022, LID_D - 0.0022, 0.0004), (0, -LID_D / 2, -0.0001), glass)
round_vertical(bez, R_CORNER - 0.001)
SCR_W, SCR_H = 0.2868, 0.1793  # 16:10
scr_y = -LID_D / 2 + 0.0034  # top bezel thinner toward the hinge? no: wider chin at the hinge
cam = bpy.data.objects.new("cam", bpy.data.meshes.new("cam"))
link(cam)
bm = bmesh.new()
bmesh.ops.create_circle(bm, cap_ends=True, segments=20, radius=0.0011)
bm.to_mesh(cam.data)
bm.free()
cam.location = (0, -LID_D + 0.0052, -0.0004)
cam.rotation_euler = (math.pi, 0, 0)
cam.data.materials.append(lens)

# Screen plane: faces down (-Z) when closed, UV 0..1 with v=1 at the top edge
# (the lid's free edge, at -Y), so an image reads upright once the lid opens.
me = bpy.data.meshes.new("Screen")
sy0 = -LID_D + 0.0085  # top (free edge) of the active area
sy1 = sy0 + SCR_H
z = -0.0006
verts = [(-SCR_W / 2, sy1, z), (SCR_W / 2, sy1, z), (SCR_W / 2, sy0, z), (-SCR_W / 2, sy0, z)]
me.from_pydata(verts, [], [(0, 1, 2, 3)])  # wound to face -Z, out of the lid
uv = me.uv_layers.new(name="UVMap")
for loop in me.loops:
    vx, vy, _ = verts[loop.vertex_index]
    uv.data[loop.index].uv = ((vx + SCR_W / 2) / SCR_W, (vy - sy0) / SCR_H * -1 + 1)
screen_ob = link(bpy.data.objects.new("Screen", me))
me.materials.append(screen)

# Monogram on the outside of the lid.
bpy.ops.object.text_add(location=(0, -LID_D / 2, LT + 0.00005))
txt = bpy.context.active_object
txt.data.body = "CD"
txt.data.align_x = "CENTER"
txt.data.align_y = "CENTER"
txt.data.size = 0.03
txt.data.extrude = 0.00004
txt.data.space_character = 0.92
txt.rotation_euler = (0, 0, math.pi)
bpy.ops.object.convert(target="MESH")
txt.data.materials.clear()
txt.data.materials.append(mono)

lid_obj = join("Lid", [lid, bez, cam, txt])
put_origin_at_world_zero(lid_obj)  # built around the hinge, so this is the hinge axis
lid_obj.location = (0, HINGE_Y, HINGE_Z)
screen_ob.parent = lid_obj
lid_obj.rotation_euler = (-OPEN, 0, 0)

base_parts.data.name = "Base"
print("tris", {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (base_parts, lid_obj, screen_ob)})

# ── review scene ─────────────────────────────────────────────────────────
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
scene.render.film_transparent = False
scene.view_settings.view_transform = "AgX"
scene.render.resolution_x = 1200
scene.render.resolution_y = 800

world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs["Color"].default_value = (*hexc("#15161a"), 1)
bg.inputs["Strength"].default_value = 0.6

floor = box("floor", (3, 3, 0.002), (0, 0, -0.002), principled("floor", "#1a1b1f", rough=0.55))


def area(name, loc, energy, size, color="#ffffff"):
    L = bpy.data.lights.new(name, "AREA")
    L.energy = energy
    L.size = size
    L.color = hexc(color)
    o = link(bpy.data.objects.new(name, L))
    o.location = loc
    d = Vector((0, 0, 0.05)) - o.location
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return o


area("key", (0.45, -0.5, 0.6), 60, 0.5)
area("rim", (-0.4, 0.5, 0.35), 40, 0.4, "#9fb2ff")
area("fill", (-0.6, -0.4, 0.2), 12, 0.6, "#ffd2b0")

cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 70
cam_ob = link(bpy.data.objects.new("cam", cam_data))
scene.camera = cam_ob


def shoot(tag, loc, target=(0, 0.01, 0.07)):
    cam_ob.location = loc
    cam_ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str(OUT / f"review_{tag}.png")
    bpy.ops.render.render(write_still=True)


bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "laptop.blend"))
shoot("front34", (0.42, -0.62, 0.36))
shoot("keys", (0.05, -0.24, 0.3), (0, 0.02, 0.012))
shoot("side", (-0.62, -0.18, 0.12), (0, 0.0, 0.05))
shoot("back", (-0.35, 0.6, 0.3))

# ── export ───────────────────────────────────────────────────────────────
for o in list(scene.objects):
    o.select_set(o.name in ("Base", "Lid", "Screen"))
lid_obj.rotation_euler = (0, 0, 0)  # export closed; the page opens it
bpy.ops.export_scene.gltf(
    filepath=str(OUT / "laptop.glb"),
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_yup=True,
    export_materials="EXPORT",
)
print("done", OUT)
