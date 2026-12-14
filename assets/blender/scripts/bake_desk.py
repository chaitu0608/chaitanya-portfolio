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
movable = set(objs["chair"].children_recursive) if "chair" in objs else set()
for o in ctx_coll.all_objects:
    # The chair is draggable at runtime, so its occlusion must not be baked
    # into the floor; it casts a live shadow instead.
    if o.name.startswith("poster_") or o in movable:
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

# --------------------------------------- bake surface detail into textures
# The procedural roughness grain and micro bump exist only as Blender nodes and
# do not survive glTF. Bake them to roughness + tangent normal maps on the big
# hero surfaces, where the key light's highlight shows them.
DETAIL = {"plinth": 1024, "desk_top": 2048, "desk_mat": 1024}


def bake_detail(o, res):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    if not o.data.uv_layers:
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.01, scale_to_bounds=True)
        bpy.ops.object.mode_set(mode="OBJECT")
    m = o.data.materials[0]
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    maps = {}
    colour = any(n.type == "VALTORGB" for n in nt.nodes)  # procedural base colour (walnut)
    for kind in ("ROUGHNESS", "NORMAL") + (("DIFFUSE",) if colour else ()):
        im = bpy.data.images.new(f"{m.name}_{kind.lower()}", res, res, alpha=False)
        im.colorspace_settings.name = "sRGB" if kind == "DIFFUSE" else "Non-Color"
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = im
        nt.nodes.active = node
        scene.render.bake.normal_space = "TANGENT"
        if kind == "DIFFUSE":
            bpy.ops.object.bake(type=kind, pass_filter={"COLOR"}, margin=6)
        else:
            bpy.ops.object.bake(type=kind, margin=6)
        maps[kind] = node
    # Swap the procedural inputs for the baked maps.
    for link in list(b.inputs["Roughness"].links) + list(b.inputs["Normal"].links):
        nt.links.remove(link)
    for n in list(nt.nodes):
        if n.type in {"TEX_NOISE", "MAP_RANGE", "BUMP", "MAPPING", "TEX_COORD", "VALTORGB"}:
            nt.nodes.remove(n)
    nt.links.new(maps["ROUGHNESS"].outputs["Color"], b.inputs["Roughness"])
    if "DIFFUSE" in maps:
        nt.links.new(maps["DIFFUSE"].outputs["Color"], b.inputs["Base Color"])
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(maps["NORMAL"].outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], b.inputs["Normal"])
    for node in maps.values():
        node.image.pack()
    print("detail baked", o.name, res)


scene.cycles.samples = 16  # roughness and normal bakes converge almost at once
for o in list(ctx_coll.all_objects):
    if o.type == "MESH" and o.data.materials and o.data.materials[0] and o.data.materials[0].name in DETAIL:
        bake_detail(o, DETAIL[o.data.materials[0].name])

# ----------------------------------------- merge static parts per material
# Interactive groups keep their own nodes; everything else under the desk
# root (legs, frame, apron, top, LED strips, beam) folds into one mesh per
# material so the scene draws in fewer calls.
KEEP_ROOTS = {"monitor", "keyboard", "mouse", "id_card_root", "chair", "mug", "plant", "books"}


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

# Inside each interactive group, fold parts that share a material too: the
# group still moves as one, it just draws in fewer calls. Parts the runtime
# looks up by name stay separate.
NAMED = {"screen", "lanyard", "id_card", "id_photo", "id_clip", "keyboard_keys", "keyboard_mods", "keyboard_accents"}


def fold_group(root):
    parts = [o for o in root.children_recursive if o.type == "MESH" and not o.name.startswith(("poster_", "id_line")) and o.name not in NAMED]
    groups = {}
    for o in parts:
        key = tuple(m.name for m in o.data.materials if m)
        groups.setdefault(key, []).append(o)
    n = 0
    for key, group in groups.items():
        if len(group) < 2:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in group:
            o.select_set(True)
            # Apply modifiers first so solidify/bevel survive the join.
            bpy.context.view_layer.objects.active = o
            for mod in list(o.modifiers):
                try:
                    bpy.ops.object.modifier_apply(modifier=mod.name)
                except RuntimeError:
                    pass
        bpy.context.view_layer.objects.active = group[0]
        bpy.ops.object.join()
        bpy.context.active_object.name = f"{root.name}_{key[0] if key else 'part'}"
        n += len(group) - 1
    return n


folded = sum(fold_group(objs[r]) for r in ("chair", "monitor", "mug", "plant", "books", "mouse") if r in objs)
print("folded away", folded, "objects")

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
    export_image_format="WEBP",
    export_image_quality=88,
)
print("DONE", OUT)
