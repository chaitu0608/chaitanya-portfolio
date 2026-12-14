"""Pass 2 for the hero workstation: bake contact occlusion, merge static parts, export.

Reads desk.blend written by build_desk.py and never overwrites it. Writes
desk_baked.blend, floor_ao.png and desk.glb into OUT.

    Blender -b assets/blender/source/desk.blend -P bake_desk.py -- <out_dir> [samples]
"""
import os
import sys

import bpy
import numpy as np

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else ".")
SAMPLES = int(argv[1]) if len(argv) > 1 else 256
os.makedirs(OUT, exist_ok=True)

scene = bpy.context.scene
objs = bpy.data.objects
ctx_coll = objs["plinth"].users_collection[0]

# ------------------------------------------------------------ cycles setup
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
except Exception as e:  # CPU fallback is fine, only slower
    print("gpu", e)
scene.cycles.samples = SAMPLES

# Curves (lanyard, cables, chair frame) must be meshes to cast occlusion
# and to export; do it once up front.
for o in list(ctx_coll.all_objects):
    if o.type == "CURVE":
        bpy.ops.object.select_all(action="DESELECT")
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.convert(target="MESH")

# --------------------------------------------- contact occlusion on the floor
PL = objs["plinth"].dimensions.x
top = objs["plinth"].matrix_world.translation.z + objs["plinth"].dimensions.z / 2
size = PL - 0.1  # stay inside the chamfer
bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, top + 0.0006))
floor = bpy.context.active_object
floor.name = "floor_ao"
for c in floor.users_collection:
    c.objects.unlink(floor)
ctx_coll.objects.link(floor)

RES = 512
img = bpy.data.images.new("floor_ao_bake", RES, RES, alpha=False, float_buffer=True)
m = bpy.data.materials.new("floor_ao")
m.use_nodes = True
nt = m.node_tree
tex = nt.nodes.new("ShaderNodeTexImage")
tex.image = img
nt.nodes.active = tex
floor.data.materials.append(m)

# Lights and the poster-only props must not shade the bake.
hidden = []
for o in ctx_coll.all_objects:
    if o.name.startswith("poster_"):
        hidden.append((o, o.hide_render))
        o.hide_render = True

bpy.ops.object.select_all(action="DESELECT")
floor.select_set(True)
bpy.context.view_layer.objects.active = floor
scene.cycles.bake_type = "AO"
scene.world.light_settings.distance = 0.85
scene.render.bake.margin = 4
bpy.ops.object.bake(type="AO")
for o, h in hidden:
    o.hide_render = h

# AO (1 = open, 0 = occluded) -> black with alpha = occlusion, soft rolled-off.
px = np.empty(RES * RES * 4, dtype=np.float32)
img.pixels.foreach_get(px)
ao = px.reshape(-1, 4)[:, 0]
occ = np.clip((1.0 - ao) * 1.3, 0.0, 1.0) ** 1.15 * 0.78
# Denoise with two box passes (separable), then zero the faint tail so the
# PNG compresses: the far floor is fully clear.
img2 = occ.reshape(RES, RES)
for _ in range(2):
    for axis in (0, 1):
        img2 = sum(np.roll(img2, k, axis=axis) for k in (-2, -1, 0, 1, 2)) / 5.0
occ = np.clip((img2 - 0.025) / 0.975, 0.0, 1.0).ravel()
occ = np.round(occ * 255) / 255
out = np.zeros((RES * RES, 4), dtype=np.float32)
out[:, 3] = occ
png = bpy.data.images.new("floor_ao", RES, RES, alpha=True)
png.pixels.foreach_set(out.ravel())
png.filepath_raw = os.path.join(OUT, "floor_ao.png")
png.file_format = "PNG"
png.save()
print("AO occ mean", float(occ.mean()), "max", float(occ.max()))

# Rebuild the floor material for export: black base, alpha from the bake.
nt.nodes.clear()
bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
outn = nt.nodes.new("ShaderNodeOutputMaterial")
t2 = nt.nodes.new("ShaderNodeTexImage")
t2.image = png
bsdf.inputs["Base Color"].default_value = (0, 0, 0, 1)
bsdf.inputs["Roughness"].default_value = 1.0
nt.links.new(t2.outputs["Alpha"], bsdf.inputs["Alpha"])
nt.links.new(bsdf.outputs[0], outn.inputs[0])
try:
    m.surface_render_method = "BLENDED"
except Exception:
    m.blend_method = "BLEND"

# ----------------------------------------- merge static parts per material
# Interactive groups keep their own nodes; everything else under the desk
# root (legs, frame, apron, top, LED strips, beam) folds into one mesh per
# material so the scene draws in fewer calls.
KEEP_ROOTS = {"monitor", "keyboard", "mouse", "id_card_root", "chair"}


def under_keep(o):
    p = o
    while p is not None:
        if p.name in KEEP_ROOTS:
            return True
        p = p.parent
    return False


static = [o for o in objs["desk"].children_recursive if o.type == "MESH" and not under_keep(o)]
by_mat = {}
for o in static:
    if o.name.startswith("poster_") or not o.data.materials:
        continue
    by_mat.setdefault(o.data.materials[0].name, []).append(o)
merged = 0
for name, group in by_mat.items():
    if len(group) < 2:
        continue
    # Keep the screen/LED names the runtime looks up.
    keep_name = next((o.name for o in group if o.name in {"led_strip"}), f"desk_{name}")
    bpy.ops.object.select_all(action="DESELECT")
    for o in group:
        o.select_set(True)
    bpy.context.view_layer.objects.active = group[0]
    bpy.ops.object.join()
    bpy.context.active_object.name = keep_name
    merged += len(group) - 1
print("merged away", merged, "objects")

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "desk_baked.blend"), copy=True)

# ------------------------------------------------------------------ export
bpy.ops.object.select_all(action="DESELECT")
for o in ctx_coll.all_objects:
    o.select_set(not (o.name.startswith("poster_") or o.type in {"LIGHT", "CAMERA"}))
bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT, "desk.glb"),
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_yup=True,
    # Blender 5 picks the image format from the source; PNG keeps alpha exact.
)
print("DONE", OUT)
