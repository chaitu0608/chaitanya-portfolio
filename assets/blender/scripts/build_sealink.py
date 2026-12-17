"""Bandra-Worli Sea Link at dusk: the hero plate of the Mumbai miniature.

Run headless:
  Blender -b -P assets/blender/scripts/build_sealink.py -- <out_dir> [samples] [width] [height]

Writes into <out_dir>: sealink.png (beauty), sealink_depth.png (normalised
depth for parallax, near = white), sealink.blend.

Real scale in metres. The bridge is modelled after the real one in its
proportions (inverted-Y concrete towers, two cable planes fanning to the
deck, twin carriageways on piers), not copied from any drawing.
"""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = Path(argv[0] if argv else "/tmp/sealink")
SAMPLES = int(argv[1]) if len(argv) > 1 else 128
W = int(argv[2]) if len(argv) > 2 else 1920
H = int(argv[3]) if len(argv) > 3 else 1080
OUT.mkdir(parents=True, exist_ok=True)
random.seed(7)

if not bpy.app.background:  # this script resets Blender; never run it in an open session
    raise SystemExit("Run headless: Blender -b -P <script> -- <outdir>")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
coll = scene.collection


# ── helpers ──────────────────────────────────────────────────────────────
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


def obj_from_bm(name, bm, mat=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    if mat:
        o.data.materials.append(mat)
    return o


def box(name, size, loc, mat=None, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    o = obj_from_bm(name, bm, mat)
    o.location = loc
    o.rotation_euler = rot
    return o


def tube(name, a, b, r, mat, seg=8):
    """A cylinder from point a to point b."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=d.length)
    o = obj_from_bm(name, bm, mat)
    o.location = (a + b) / 2
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return o


def join(name, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = name
    return j


# ── materials ────────────────────────────────────────────────────────────
def concrete_mat():
    m = principled("concrete", "#b9b2a6", rough=0.82)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 0.6
    noise.inputs["Detail"].default_value = 8
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = hexc("#8f897f")
    ramp.color_ramp.elements[1].color = hexc("#c9c2b5")
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.15
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


CONCRETE = concrete_mat()
ASPHALT = principled("asphalt", "#2a2a2c", rough=0.6)
STEEL = principled("cable", "#d8d6d0", rough=0.3, metal=1.0)
RAIL = principled("rail", "#9a9690", rough=0.4, metal=0.8)
LAMP_W = emission("lamp_warm", "#ffc982", 60)
LAMP_COOL = emission("lamp_cool", "#e8eeff", 40)
HEAD = emission("headlight", "#fff2d8", 120)
TAIL = emission("taillight", "#ff2a1c", 60)
CAR_PAINT = [principled(f"car_{i}", c, rough=0.25, metal=0.6) for i, c in enumerate(["#1d1f24", "#c9c9c6", "#5a1414", "#2a3b52", "#e8e4da"])]


def water_mat():
    m = bpy.data.materials.new("sea")
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = hexc("#0b1a24")
    b.inputs["Roughness"].default_value = 0.06
    b.inputs["IOR"].default_value = 1.333
    b.inputs["Specular IOR Level"].default_value = 0.6
    return m


def window_mat(seed):
    """Tower facade: a grid of windows, some lit warm, some cool, most dark."""
    m = bpy.data.materials.new(f"facade_{seed}")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    # Window grid in object space: 3.2 m floors, 2.4 m bays.
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    def mathn(op, a=None, b=None, v=None):
        n = nt.nodes.new("ShaderNodeMath")
        n.operation = op
        if v is not None:
            n.inputs[1].default_value = v
        if a is not None:
            nt.links.new(a, n.inputs[0])
        if b is not None:
            nt.links.new(b, n.inputs[1])
        return n
    # horizontal coordinate along the face = x + y
    hsum = mathn("ADD", sep.outputs["X"], sep.outputs["Y"])
    col = mathn("DIVIDE", hsum.outputs[0], v=2.4)
    row = mathn("DIVIDE", sep.outputs["Z"], v=3.2)
    colf = mathn("FRACT", col.outputs[0])
    rowf = mathn("FRACT", row.outputs[0])
    # window = inside 15..85% of bay and 25..80% of floor
    def band(x, lo, hi):
        a = mathn("GREATER_THAN", x, v=lo)
        b = mathn("LESS_THAN", x, v=hi)
        return mathn("MULTIPLY", a.outputs[0], b.outputs[0])
    win = mathn("MULTIPLY", band(colf.outputs[0], 0.14, 0.86).outputs[0], band(rowf.outputs[0], 0.38, 0.72).outputs[0])
    # per-window random: white noise on (floor(col), floor(row))
    cfl = mathn("FLOOR", col.outputs[0])
    rfl = mathn("FLOOR", row.outputs[0])
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(cfl.outputs[0], comb.inputs["X"])
    nt.links.new(rfl.outputs[0], comb.inputs["Y"])
    comb.inputs["Z"].default_value = seed
    wn = nt.nodes.new("ShaderNodeTexWhiteNoise")
    wn.noise_dimensions = "3D"
    nt.links.new(comb.outputs[0], wn.inputs["Vector"])
    lit = mathn("GREATER_THAN", wn.outputs["Value"], v=0.86)
    litwin = mathn("MULTIPLY", win.outputs[0], lit.outputs[0])
    # warm vs cool lit windows
    tint = nt.nodes.new("ShaderNodeValToRGB")
    tint.color_ramp.elements[0].color = hexc("#ffb866")
    tint.color_ramp.elements[1].color = hexc("#dfe8ff")
    tint.color_ramp.interpolation = "CONSTANT"
    tint.color_ramp.elements[1].position = 0.72
    nt.links.new(wn.outputs["Color"], tint.inputs["Fac"]) if False else nt.links.new(wn.outputs["Value"], tint.inputs["Fac"])
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(tint.outputs["Color"], em.inputs["Color"])
    strength = mathn("MULTIPLY", litwin.outputs[0], v=1.4)
    nt.links.new(strength.outputs[0], em.inputs["Strength"])
    wall = nt.nodes.new("ShaderNodeBsdfPrincipled")
    wall.inputs["Base Color"].default_value = hexc(random.choice(["#3a3d44", "#4a4640", "#2c3038", "#55524c"]))
    wall.inputs["Roughness"].default_value = 0.35
    wall.inputs["Metallic"].default_value = 0.2
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(wall.outputs[0], add.inputs[0])
    nt.links.new(em.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs[0])
    return m


# ── the bridge ───────────────────────────────────────────────────────────
# The deck runs along +x. Main tower at x = 0; spans of 250 m each side.
DECK_Z = 22.0
DECK_W = 2 * 8.5 + 3  # twin carriageways (8.5 m) and a 3 m central gap
TOWER_H = 126.0
X0, X1 = -900.0, 2600.0
parts = []

# carriageways: deck box girders with a slight dark underside
for side in (-1, 1):
    y = side * (DECK_W / 4 + 0.75)
    parts.append(box(f"deck_{side}", (X1 - X0, 8.5, 1.8), ((X0 + X1) / 2, y, DECK_Z - 0.9), CONCRETE))
    parts.append(box(f"road_{side}", (X1 - X0, 8.0, 0.08), ((X0 + X1) / 2, y, DECK_Z + 0.04), ASPHALT))
    # parapets
    for e in (-1, 1):
        parts.append(box(f"parapet_{side}_{e}", (X1 - X0, 0.35, 1.1), ((X0 + X1) / 2, y + e * 4.2, DECK_Z + 0.55), CONCRETE))
deck = join("deck", parts)

# approach piers every 50 m outside the cable-stayed span
piers = []
for x in range(int(X0), int(X1), 50):
    if -260 < x < 260:
        continue
    for side in (-1, 1):
        y = side * (DECK_W / 4 + 0.75)
        piers.append(box(f"pier_{x}_{side}", (3.0, 4.5, DECK_Z), (x, y, DECK_Z / 2 - 1.8), CONCRETE))
    piers.append(box(f"pierhead_{x}", (3.6, DECK_W + 2, 2.2), (x, 0, DECK_Z - 2.6), CONCRETE))
join("piers", piers)

# main tower: inverted Y. Two legs from the water either side of the deck,
# meeting above the deck into one shaft that tapers to the head.
tw = []
LEG_BASE = DECK_W / 2 + 6
MEET_Z = DECK_Z + 38
for side in (-1, 1):
    bm = bmesh.new()
    # tapered leg: a lofted box from (y = side*LEG_BASE, z=0) to (y=side*1.6, z=MEET_Z)
    verts_bot = [(-4.0, -2.2), (4.0, -2.2), (4.0, 2.2), (-4.0, 2.2)]
    verts_top = [(-3.2, -1.6), (3.2, -1.6), (3.2, 1.6), (-3.2, 1.6)]
    vb = [bm.verts.new((x, side * LEG_BASE + y, 0)) for x, y in verts_bot]
    vt = [bm.verts.new((x, side * 1.8 + y, MEET_Z)) for x, y in verts_top]
    for i in range(4):
        bm.faces.new((vb[i], vb[(i + 1) % 4], vt[(i + 1) % 4], vt[i]))
    bm.faces.new(vb[::-1])
    bm.faces.new(vt)
    tw.append(obj_from_bm(f"leg_{side}", bm, CONCRETE))
# shaft above the meeting point, tapering
bm = bmesh.new()
vb = [bm.verts.new((x, y, MEET_Z - 2)) for x, y in [(-4.0, -4.6), (4.0, -4.6), (4.0, 4.6), (-4.0, 4.6)]]
vt = [bm.verts.new((x, y, TOWER_H)) for x, y in [(-2.6, -2.2), (2.6, -2.2), (2.6, 2.2), (-2.6, 2.2)]]
for i in range(4):
    bm.faces.new((vb[i], vb[(i + 1) % 4], vt[(i + 1) % 4], vt[i]))
bm.faces.new(vb[::-1])
bm.faces.new(vt)
tw.append(obj_from_bm("shaft", bm, CONCRETE))
# cross beam under the deck and a pile cap at the waterline
tw.append(box("tower_beam", (7.0, 2 * LEG_BASE, 3.0), (0, 0, DECK_Z - 3.4), CONCRETE))
tw.append(box("pile_cap", (16, 2 * LEG_BASE + 12, 5), (0, 0, 1.0), CONCRETE))
tower = join("tower", tw)
for p in tower.data.polygons:
    p.use_smooth = False

# stay cables: two planes from the shaft head to the deck edges, fanned.
cables = []
N = 20
for s in (-1, 1):  # span side
    for i in range(N):
        t = (i + 1) / N
        x_deck = s * (14 + t * 232)
        z_top = TOWER_H - 6 - (1 - t) * 44 * 0.9  # longer cables anchor higher
        for side in (-1, 1):
            y_deck = side * (DECK_W / 2 - 0.4)
            cables.append(tube(f"cable_{s}_{i}_{side}", (s * 1.4, side * 1.2, z_top), (x_deck, y_deck, DECK_Z + 0.6), 0.11, STEEL, 6))
join("cables", cables)

# street lamps on both parapets, every 30 m, warm
lamps = []
for x in range(int(X0) + 10, int(X1), 30):
    for side in (-1, 1):
        y = side * (DECK_W / 2 + 0.2)
        lamps.append(tube(f"pole_{x}_{side}", (x, y, DECK_Z), (x, y, DECK_Z + 10), 0.12, RAIL, 6))
        arm_end = (x, y - side * 1.8, DECK_Z + 10)
        lamps.append(tube(f"arm_{x}_{side}", (x, y, DECK_Z + 10), arm_end, 0.08, RAIL, 6))
        head = box(f"lamp_{x}_{side}", (0.9, 0.4, 0.18), (arm_end[0], arm_end[1], DECK_Z + 9.9), LAMP_W)
        lamps.append(head)
join("lamps", lamps)

# tower floodlight: warm wash from the pile cap, and LED points up the cables
for side in (-1, 1):
    bpy.ops.object.light_add(type="SPOT", location=(18, side * 26, 4))
    sp = bpy.context.object
    sp.data.energy = 4.0e6
    sp.data.color = (1.0, 0.82, 0.6)
    sp.data.spot_size = math.radians(24)
    sp.data.spot_blend = 0.6
    sp.data.shadow_soft_size = 1.5
    d = Vector((0, side * 2, 90)) - sp.location
    sp.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

# lamp pools on the road (cheap fill so the deck reads lit)
for x in range(int(X0) + 10, int(X1), 60):
    bpy.ops.object.light_add(type="POINT", location=(x, 0, DECK_Z + 9))
    pl = bpy.context.object
    pl.data.energy = 9000
    pl.data.color = (1.0, 0.78, 0.5)
    pl.data.shadow_soft_size = 0.6

# traffic: cars with head and tail lights in both directions
cars = []
for i in range(46):
    x = random.uniform(X0 + 40, X1 - 40)
    side = random.choice((-1, 1))
    lane = random.choice((-1, 1)) * 2.0
    y = side * (DECK_W / 4 + 0.75) + lane
    body = box(f"car_{i}", (4.4, 1.8, 1.3), (x, y, DECK_Z + 0.75), random.choice(CAR_PAINT))
    cars.append(body)
    dirx = side  # +y side drives +x
    front = x + dirx * 2.22
    back = x - dirx * 2.22
    for e in (-0.6, 0.6):
        cars.append(box(f"head_{i}_{e}", (0.06, 0.28, 0.14), (front, y + e, DECK_Z + 0.85), HEAD))
        cars.append(box(f"tail_{i}_{e}", (0.06, 0.3, 0.12), (back, y + e, DECK_Z + 0.9), TAIL))
join("traffic", cars)

# ── sea ──────────────────────────────────────────────────────────────────
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
sea = bpy.context.object
sea.name = "sea"
oc = sea.modifiers.new("ocean", "OCEAN")
oc.geometry_mode = "GENERATE"
oc.size = 1.0
oc.spatial_size = 400
oc.repeat_x = 18
oc.repeat_y = 18
oc.resolution = 12
oc.wave_scale = 0.6
oc.choppiness = 0.9
oc.wind_velocity = 9
oc.random_seed = 3
sea.location = (-2400, -2400, 0)
sea.data.materials.append(water_mat())
for p in sea.data.polygons:
    p.use_smooth = True

# ── Worli skyline behind the far end of the bridge ───────────────────────
towers = []
for i in range(110):
    x = random.uniform(2700, 5200)
    y = random.uniform(-1400, 1600)
    hgt = random.choice([random.uniform(30, 70), random.uniform(70, 140), random.uniform(140, 220)])
    if random.random() < 0.12:
        hgt = random.uniform(240, 330)  # the few supertalls of Worli and Lower Parel
    w = random.uniform(24, 52)
    d = random.uniform(24, 44)
    t = box(f"bldg_{i}", (w, d, hgt), (x, y, hgt / 2), window_mat(i))
    towers.append(t)
    if hgt > 150:
        box(f"aviation_{i}", (2.5, 2.5, 2.5), (x, y, hgt + 2), emission(f"av_{i}", "#ff3020", 300))
# low-rise city fabric along the shore: a band of small lit blocks
for i in range(260):
    x = random.uniform(2550, 5200)
    y = random.uniform(-1500, 1700)
    hgt = random.uniform(8, 28)
    box(f"low_{i}", (random.uniform(18, 40), random.uniform(18, 40), hgt), (x, y, hgt / 2), window_mat(500 + i % 40))

# the shore line below the skyline
box("shore", (80, 3600, 5), (2560, 100, 1.0), CONCRETE)

# ── sky, haze, sun ───────────────────────────────────────────────────────
world = bpy.data.worlds.new("dusk")
scene.world = world
world.use_nodes = True
wnt = world.node_tree
bg = next(n for n in wnt.nodes if n.type == "BACKGROUND")
sky = wnt.nodes.new("ShaderNodeTexSky")
for t in ("NISHITA", "MULTIPLE_SCATTERING", "SINGLE_SCATTERING"):
    try:
        sky.sky_type = t
        break
    except TypeError:
        continue
try:
    sky.sun_elevation = math.radians(-1.5)  # just below the horizon: civil dusk
    sky.sun_rotation = math.radians(250)  # sun over the Arabian Sea, to the west
    sky.altitude = 40
    sky.air_density = 1.6
    sky.dust_density = 3.5
    sky.ozone_density = 1.2
except AttributeError:
    pass
wnt.links.new(sky.outputs[0], bg.inputs[0])
bg.inputs["Strength"].default_value = 0.9

# a low sun-coloured glow along the western horizon (afterglow)
bpy.ops.object.light_add(type="SUN", location=(0, 0, 100))
sun = bpy.context.object
sun.data.energy = 0.35
sun.data.color = (1.0, 0.55, 0.32)
sun.data.angle = math.radians(3)
sun.rotation_euler = (math.radians(88), 0, math.radians(250 - 90))

# Haze: a faint volume over the bay, so the far city sits in sea air.
bpy.ops.mesh.primitive_cube_add(size=1, location=(2000, 0, 2500))
haze = bpy.context.object
haze.name = "haze"
haze.scale = (40000, 40000, 5000)
hm = bpy.data.materials.new("haze")
hm.use_nodes = True
hnt = hm.node_tree
hnt.nodes.clear()
ho = hnt.nodes.new("ShaderNodeOutputMaterial")
hv = hnt.nodes.new("ShaderNodeVolumePrincipled")
hv.inputs["Color"].default_value = hexc("#9a8aa8")
hv.inputs["Density"].default_value = 0.00009
hv.inputs["Anisotropy"].default_value = 0.6
hnt.links.new(hv.outputs[0], ho.inputs["Volume"])
haze.data.materials.append(hm)

# ── camera ───────────────────────────────────────────────────────────────
cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 35
cam_data.sensor_width = 36
cam_data.clip_end = 6000
cam_data.dof.use_dof = False
cam = bpy.data.objects.new("cam", cam_data)
coll.objects.link(cam)
scene.camera = cam
cam.location = (-330, 250, 7)
target = Vector((380, -70, 44))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()

# ── render ───────────────────────────────────────────────────────────────
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
except Exception:
    pass
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.render.resolution_x = W
scene.render.resolution_y = H
scene.render.film_transparent = False
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
except TypeError:
    pass
scene.view_settings.exposure = 0.4

# compositor: bloom on lamps, mist for depth
scene.view_layers[0].use_pass_z = True
scene.view_layers[0].use_pass_mist = True
scene.world.mist_settings.start = 120
scene.world.mist_settings.depth = 2400
scene.world.mist_settings.falloff = "QUADRATIC"

scene.render.image_settings.file_format = "PNG"
scene.render.filepath = str(OUT / "sealink.png")
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "sealink.blend"))
bpy.ops.render.render(write_still=True)
print("RENDERED", OUT / "sealink.png", flush=True)

# Depth plate for parallax: every surface emits its nearness (white = near),
# the sky stays black. Half resolution is plenty for a displacement map.
dm = bpy.data.materials.new("depth")
dm.use_nodes = True
dn = dm.node_tree
dn.nodes.clear()
do = dn.nodes.new("ShaderNodeOutputMaterial")
cd = dn.nodes.new("ShaderNodeCameraData")
mr = dn.nodes.new("ShaderNodeMapRange")
mr.inputs["From Min"].default_value = 0
mr.inputs["From Max"].default_value = 1800
mr.inputs["To Min"].default_value = 1
mr.inputs["To Max"].default_value = 0
dn.links.new(cd.outputs["View Distance"], mr.inputs["Value"])
de = dn.nodes.new("ShaderNodeEmission")
dn.links.new(mr.outputs["Result"], de.inputs["Color"])
dn.links.new(de.outputs[0], do.inputs["Surface"])
scene.view_layers[0].material_override = dm
bpy.data.objects["haze"].hide_render = True
bpy.data.objects["sea"].modifiers["ocean"].show_render = True
scene.world = bpy.data.worlds.new("black")
scene.world.use_nodes = True
next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND").inputs["Color"].default_value = (0, 0, 0, 1)
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.view_settings.exposure = 0
scene.cycles.samples = 16
scene.cycles.use_denoising = False
scene.render.resolution_x = W // 2
scene.render.resolution_y = H // 2
for o in bpy.data.objects:
    if o.type == "LIGHT":
        o.hide_render = True
scene.render.filepath = str(OUT / "sealink_depth.png")
bpy.ops.render.render(write_still=True)
print("DEPTH", OUT / "sealink_depth.png", flush=True)
