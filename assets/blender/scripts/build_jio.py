"""Reliance Corporate Park, Ghansoli, Navi Mumbai, at blue hour: the Jio plate.

Run headless:
  Blender -b -P assets/blender/scripts/build_jio.py -- <out_dir> [samples] [width] [height]

Writes into <out_dir>: jio.png (beauty), jio_depth.png (normalised depth for
parallax, near = white, half resolution) and jio.blend.

Low-rise glass office blocks with slim aluminium mullions, floors lit from
inside (ceiling panels, desks, blinds), a wet granite walkway between lawns,
royal palms, bollards and pole lights, and a round blue "jio" sign on a low
stone wall. Real scale in metres. Grass and trees are Poly Haven CC0 models
from assets/blender/_cache (fetched by polyhaven_fetch.py); palms, buildings
and street furniture are modelled here.
"""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = Path(argv[0] if argv else "/tmp/jio")
SAMPLES = int(argv[1]) if len(argv) > 1 else 128
W = int(argv[2]) if len(argv) > 2 else 1920
H = int(argv[3]) if len(argv) > 3 else 1080
OUT.mkdir(parents=True, exist_ok=True)
ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "_cache"
random.seed(43)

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


def noisy_rough(m, lo, hi, scale=8.0, bump=0.0):
    """Drive a material's roughness (and optionally a bump) from noise."""
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 8
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = lo
    mr.inputs["To Max"].default_value = hi
    nt.links.new(n.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
    if bump:
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = 0.02
        nt.links.new(n.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def link(o, parent=None):
    coll.objects.link(o)
    if parent is not None:
        o.parent = parent
    return o


def mesh_obj(name, bm, mat=None, parent=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    link(o, parent)
    if mat:
        if isinstance(mat, (list, tuple)):
            for mm in mat:
                o.data.materials.append(mm)
        else:
            o.data.materials.append(mat)
    return o


def bm_box(bm, size, center, mi=0):
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r["verts"]:
        v.co = Vector((v.co.x * size[0] + center[0], v.co.y * size[1] + center[1], v.co.z * size[2] + center[2]))
    for f in {f for v in r["verts"] for f in v.link_faces}:
        f.material_index = mi


def box(name, size, loc, mat=None, rot=(0, 0, 0), parent=None, bevel=0.0):
    bm = bmesh.new()
    bm_box(bm, size, (0, 0, 0))
    o = mesh_obj(name, bm, mat, parent)
    o.location = loc
    o.rotation_euler = rot
    if bevel:
        bv = o.modifiers.new("bevel", "BEVEL")
        bv.width = bevel
        bv.segments = 2
        bv.limit_method = "ANGLE"
        bv.harden_normals = False
    return o


def cyl(name, r1, r2, depth, loc, mat, seg=24, parent=None, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=depth)
    o = mesh_obj(name, bm, mat, parent)
    o.location = loc
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def light(kind, loc, energy, color, size=0.1, rot=(0, 0, 0), parent=None, **kw):
    ld = bpy.data.lights.new(f"{kind.lower()}_l", kind)
    ld.energy = energy
    ld.color = color
    if kind in ("POINT", "SPOT"):
        ld.shadow_soft_size = size
    elif kind == "AREA":
        ld.size = size
    for k, v in kw.items():
        setattr(ld, k, v)
    o = bpy.data.objects.new(ld.name, ld)
    link(o, parent)
    o.location = loc
    o.rotation_euler = rot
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


_asset_src = {}


def asset_source(asset_id):
    """Import an asset once into a hidden collection, every piece re-centred
    on its own origin with its base at z = 0 (for instancing and scatter)."""
    if asset_id in _asset_src:
        return _asset_src[asset_id]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(CACHE / asset_id / f"{asset_id}.gltf"))
    bpy.context.view_layer.update()
    new = [o for o in bpy.data.objects if o not in before]
    src = bpy.data.collections.new(f"src_{asset_id}")
    pieces = []
    for o in new:
        if o.type != "MESH":
            continue
        mw = o.matrix_world.copy()
        o.parent = None
        o.data.transform(mw)
        o.matrix_world = Matrix.Identity(4)
        xs = [v.co.x for v in o.data.vertices]
        ys = [v.co.y for v in o.data.vertices]
        zs = [v.co.z for v in o.data.vertices]
        o.data.transform(Matrix.Translation((-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, -min(zs))))
        for c in list(o.users_collection):
            c.objects.unlink(o)
        src.objects.link(o)
        pieces.append(o)
    for o in new:
        if o.type != "MESH":
            bpy.data.objects.remove(o)
    _asset_src[asset_id] = (src, pieces)
    return src, pieces


def instance(asset_id, loc, rot_z=0.0, scale=1.0, piece=None):
    """Place a collection instance (or one piece as a linked duplicate)."""
    src, pieces = asset_source(asset_id)
    if piece is not None:
        o = bpy.data.objects.new(f"{asset_id}_i", pieces[piece].data)
        coll.objects.link(o)
    else:
        o = bpy.data.objects.new(f"{asset_id}_i", None)
        o.instance_type = "COLLECTION"
        o.instance_collection = src
        coll.objects.link(o)
    o.location = loc
    o.rotation_euler = (0, 0, rot_z)
    o.scale = (scale, scale, scale) if not isinstance(scale, tuple) else scale
    return o


# ── materials ────────────────────────────────────────────────────────────
def glass_mat(name, tint="#a9c0c8", rough=0.02):
    """Thin architectural glass: tinted see-through plus a Fresnel reflection."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    tr.inputs["Color"].default_value = hexc(tint)
    gl = nt.nodes.new("ShaderNodeBsdfGlossy")
    gl.inputs["Color"].default_value = (0.9, 0.93, 0.95, 1)
    # tiny ripple in reflections, like real float glass in big panes
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 0.35
    nz.inputs["Detail"].default_value = 2
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = rough
    mr.inputs["To Max"].default_value = rough + 0.035
    nt.links.new(nz.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], gl.inputs["Roughness"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.04
    nt.links.new(nz.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], gl.inputs["Normal"])
    fr = nt.nodes.new("ShaderNodeLayerWeight")
    fr.inputs["Blend"].default_value = 0.22
    mapf = nt.nodes.new("ShaderNodeMapRange")
    mapf.inputs["To Min"].default_value = 0.09
    mapf.inputs["To Max"].default_value = 1.0
    nt.links.new(fr.outputs["Fresnel"], mapf.inputs["Value"])
    mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(mapf.outputs["Result"], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(gl.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    return m


def ceiling_mat(name, strength, color="#f3f6ff"):
    """Office ceiling: grey tiles with a grid of 600 mm LED panels."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])

    def band(val, period, lo, hi):
        d = nt.nodes.new("ShaderNodeMath")
        d.operation = "DIVIDE"
        d.inputs[1].default_value = period
        nt.links.new(val, d.inputs[0])
        f = nt.nodes.new("ShaderNodeMath")
        f.operation = "FRACT"
        nt.links.new(d.outputs[0], f.inputs[0])
        a = nt.nodes.new("ShaderNodeMath")
        a.operation = "GREATER_THAN"
        a.inputs[1].default_value = lo
        nt.links.new(f.outputs[0], a.inputs[0])
        b = nt.nodes.new("ShaderNodeMath")
        b.operation = "LESS_THAN"
        b.inputs[1].default_value = hi
        nt.links.new(f.outputs[0], b.inputs[0])
        mm = nt.nodes.new("ShaderNodeMath")
        mm.operation = "MULTIPLY"
        nt.links.new(a.outputs[0], mm.inputs[0])
        nt.links.new(b.outputs[0], mm.inputs[1])
        return mm.outputs[0]

    bx = band(sep.outputs["X"], 2.4, 0.375, 0.625)
    by = band(sep.outputs["Y"], 2.4, 0.375, 0.625)
    pm = nt.nodes.new("ShaderNodeMath")
    pm.operation = "MULTIPLY"
    nt.links.new(bx, pm.inputs[0])
    nt.links.new(by, pm.inputs[1])
    tile = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tile.inputs["Base Color"].default_value = hexc("#c9c8c2")
    tile.inputs["Roughness"].default_value = 0.9
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = hexc(color)
    em.inputs["Strength"].default_value = strength
    mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(pm.outputs[0], mx.inputs[0])
    nt.links.new(tile.outputs[0], mx.inputs[1])
    nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    return m


def paver_mat():
    """Wet flamed-granite pavers: darker where damp, mirror-like in puddles."""
    m = bpy.data.materials.new("pavers")
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = 0.5
    br.inputs["Scale"].default_value = 1.0
    br.inputs["Brick Width"].default_value = 0.6
    br.inputs["Row Height"].default_value = 0.3
    br.inputs["Mortar Size"].default_value = 0.006
    br.inputs["Color1"].default_value = hexc("#8d8a83")
    br.inputs["Color2"].default_value = hexc("#77746d")
    br.inputs["Mortar"].default_value = hexc("#2c2b28")
    br.inputs["Bias"].default_value = 0.0
    nt.links.new(tc.outputs["Object"], br.inputs["Vector"])
    fine = nt.nodes.new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = 40
    fine.inputs["Detail"].default_value = 10
    nt.links.new(tc.outputs["Object"], fine.inputs["Vector"])
    ov = nt.nodes.new("ShaderNodeMix")
    ov.data_type = "RGBA"
    ov.blend_type = "OVERLAY"
    ov.inputs[0].default_value = 0.4
    nt.links.new(br.outputs["Color"], ov.inputs[6])
    nt.links.new(fine.outputs["Color"], ov.inputs[7])
    # puddle mask
    wet = nt.nodes.new("ShaderNodeTexNoise")
    wet.inputs["Scale"].default_value = 0.28
    wet.inputs["Detail"].default_value = 5
    wet.inputs["Roughness"].default_value = 0.6
    nt.links.new(tc.outputs["Object"], wet.inputs["Vector"])
    pm = nt.nodes.new("ShaderNodeMapRange")
    pm.inputs["From Min"].default_value = 0.5
    pm.inputs["From Max"].default_value = 0.58
    nt.links.new(wet.outputs["Fac"], pm.inputs["Value"])
    dark = nt.nodes.new("ShaderNodeMix")
    dark.data_type = "RGBA"
    dark.blend_type = "MULTIPLY"
    dark.inputs[0].default_value = 1.0
    nt.links.new(ov.outputs[2], dark.inputs[6])
    dk = nt.nodes.new("ShaderNodeMix")
    dk.data_type = "RGBA"
    dk.inputs[6].default_value = (0.62, 0.62, 0.62, 1)
    dk.inputs[7].default_value = (0.38, 0.38, 0.4, 1)
    nt.links.new(pm.outputs["Result"], dk.inputs[0])
    nt.links.new(dk.outputs[2], dark.inputs[7])
    nt.links.new(dark.outputs[2], b.inputs["Base Color"])
    rr = nt.nodes.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value = 0.32
    rr.inputs["To Max"].default_value = 0.025
    nt.links.new(pm.outputs["Result"], rr.inputs["Value"])
    # mortar joints stay rougher
    jr = nt.nodes.new("ShaderNodeMath")
    jr.operation = "MAXIMUM"
    nt.links.new(rr.outputs["Result"], jr.inputs[0])
    inv = nt.nodes.new("ShaderNodeMath")
    inv.operation = "MULTIPLY"
    inv.inputs[1].default_value = 0.0
    nt.links.new(br.outputs["Fac"], inv.inputs[0])
    nt.links.new(inv.outputs[0], jr.inputs[1])
    nt.links.new(jr.outputs[0], b.inputs["Roughness"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.25
    bp.inputs["Distance"].default_value = 0.004
    hm = nt.nodes.new("ShaderNodeMath")
    hm.operation = "SUBTRACT"
    hm.inputs[0].default_value = 1.0
    nt.links.new(br.outputs["Fac"], hm.inputs[1])
    hm2 = nt.nodes.new("ShaderNodeMath")
    hm2.operation = "ADD"
    nt.links.new(hm.outputs[0], hm2.inputs[0])
    fm = nt.nodes.new("ShaderNodeMath")
    fm.operation = "MULTIPLY"
    fm.inputs[1].default_value = 0.15
    nt.links.new(fine.outputs["Fac"], fm.inputs[0])
    nt.links.new(fm.outputs[0], hm2.inputs[1])
    nt.links.new(hm2.outputs[0], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def lawn_mat(name="lawn"):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 0.6
    n.inputs["Detail"].default_value = 12
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    v = nt.nodes.new("ShaderNodeTexVoronoi")
    v.inputs["Scale"].default_value = 90
    nt.links.new(tc.outputs["Object"], v.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = hexc("#1f2e14")
    ramp.color_ramp.elements[1].color = hexc("#4f6a2a")
    nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"])
    mx = nt.nodes.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.blend_type = "MULTIPLY"
    mx.inputs[0].default_value = 0.5
    nt.links.new(ramp.outputs["Color"], mx.inputs[6])
    nt.links.new(v.outputs["Color"], mx.inputs[7])
    nt.links.new(mx.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.75
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.6
    nt.links.new(v.outputs["Distance"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def leafy_mat(name, c1, c2, scale=9):
    """Clipped hedge foliage: clumpy dark greens with strong bump."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    v = nt.nodes.new("ShaderNodeTexVoronoi")
    v.inputs["Scale"].default_value = scale * 4
    nt.links.new(tc.outputs["Object"], v.inputs["Vector"])
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 10
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = hexc(c1)
    ramp.color_ramp.elements[1].color = hexc(c2)
    nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.55
    b.inputs["Subsurface Weight"].default_value = 0.15
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.9
    nt.links.new(v.outputs["Distance"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def panel_mat(name, c1, c2, w=1.2, h=0.6):
    """Aluminium composite / stone cladding with panel joints."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = 0.0
    br.inputs["Brick Width"].default_value = w
    br.inputs["Row Height"].default_value = h
    br.inputs["Mortar Size"].default_value = 0.008
    br.inputs["Color1"].default_value = hexc(c1)
    br.inputs["Color2"].default_value = hexc(c2)
    br.inputs["Mortar"].default_value = hexc("#202020")
    # Brick texture works in the XY plane: feed it (x + y, z) so walls get joints
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    ad = nt.nodes.new("ShaderNodeMath")
    ad.operation = "ADD"
    nt.links.new(sep.outputs["X"], ad.inputs[0])
    nt.links.new(sep.outputs["Y"], ad.inputs[1])
    cmb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(ad.outputs[0], cmb.inputs["X"])
    nt.links.new(sep.outputs["Z"], cmb.inputs["Y"])
    nt.links.new(cmb.outputs[0], br.inputs["Vector"])
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 3
    nz.inputs["Detail"].default_value = 8
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    ov = nt.nodes.new("ShaderNodeMix")
    ov.data_type = "RGBA"
    ov.blend_type = "OVERLAY"
    ov.inputs[0].default_value = 0.25
    nt.links.new(br.outputs["Color"], ov.inputs[6])
    nt.links.new(nz.outputs["Color"], ov.inputs[7])
    nt.links.new(ov.outputs[2], b.inputs["Base Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.28
    mr.inputs["To Max"].default_value = 0.55
    nt.links.new(nz.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
    b.inputs["Metallic"].default_value = 0.3
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.3
    bp.inputs["Distance"].default_value = 0.005
    nt.links.new(br.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


GLASS = glass_mat("curtain_glass", "#c2cbc6")
ALU = noisy_rough(principled("aluminium", "#a7abad", rough=0.35, metal=1.0), 0.25, 0.45, 14)
SPANDREL = noisy_rough(principled("spandrel", "#20252b", rough=0.12, metal=0.3), 0.08, 0.2, 2)
SLAB = principled("slab_edge", "#6d6c68", rough=0.85)
CARPET = principled("carpet", "#3b3d40", rough=0.95)
CORE = noisy_rough(principled("core_wall", "#d9d6cf", rough=0.8), 0.7, 0.9, 3)
DESK_TOP = principled("desk_top", "#d8d2c4", rough=0.4)
DARK_PLASTIC = principled("dark_plastic", "#1b1c1e", rough=0.5)
SCREEN_ON = emission("monitor_on", "#bcd2ff", 2.0)
FABRIC = principled("partition", "#5e6670", rough=0.95)
BLIND = principled("blind", "#d8cfbd", rough=0.9, **{"Transmission Weight": 0.0})
CLADDING = panel_mat("cladding", "#8d8f8e", "#858886")
SIDE_GLASS = noisy_rough(panel_mat("side_glass", "#2b323b", "#262c34", 1.5, 1.0), 0.06, 0.16, 2)
GRANITE = noisy_rough(panel_mat("granite", "#4a4845", "#3f3d3a", 0.9, 0.45), 0.25, 0.5, 6)
KERB = noisy_rough(principled("kerb", "#9a978f", rough=0.5), 0.15, 0.55, 4, 0.2)
PAVERS = paver_mat()
LAWN = lawn_mat()
HEDGE = leafy_mat("hedge", "#16230f", "#3c5422")
POLE = noisy_rough(principled("pole_paint", "#2b2d2f", rough=0.4, metal=0.6), 0.3, 0.55, 10)
LED_WARM = emission("led_warm", "#ffd7a0", 40)
SOIL = principled("soil", "#2a2118", rough=0.95)

# per-zone interior light states
LIT = [ceiling_mat("ceil_lit", 8.0, "#f1f4ff"), ceiling_mat("ceil_lit_w", 8.0, "#ffe9cc"), ceiling_mat("ceil_dim", 2.2), ceiling_mat("ceil_off", 0.0)]


# ── an office block ──────────────────────────────────────────────────────
def desk_mesh():
    bm = bmesh.new()
    bm_box(bm, (1.6, 0.8, 0.03), (0, 0, 0.74), 0)  # top
    bm_box(bm, (1.5, 0.02, 0.45), (0, 0.38, 0.5), 1)  # modesty panel
    bm_box(bm, (0.04, 0.7, 0.72), (-0.76, 0, 0.36), 1)
    bm_box(bm, (0.04, 0.7, 0.72), (0.76, 0, 0.36), 1)
    bm_box(bm, (1.6, 0.03, 0.42), (0, 0.41, 0.96), 3)  # fabric screen
    bm_box(bm, (0.56, 0.03, 0.34), (-0.35, 0.22, 1.02), 1)  # monitor
    bm_box(bm, (0.54, 0.005, 0.31), (-0.35, 0.2045, 1.025), 2)  # its screen
    bm_box(bm, (0.56, 0.03, 0.34), (0.35, 0.22, 1.02), 1)
    bm_box(bm, (0.54, 0.005, 0.31), (0.35, 0.2045, 1.025), 2)
    # two task chairs
    for x in (-0.4, 0.4):
        bm_box(bm, (0.5, 0.48, 0.08), (x, -0.55, 0.47), 1)
        bm_box(bm, (0.46, 0.06, 0.55), (x, -0.8, 0.82), 1)
        bm_box(bm, (0.05, 0.05, 0.42), (x, -0.55, 0.22), 1)
    me = bpy.data.meshes.new("desk")
    bm.to_mesh(me)
    bm.free()
    for mm in (DESK_TOP, DARK_PLASTIC, SCREEN_ON, FABRIC):
        me.materials.append(mm)
    return me


def desk_mesh_off():
    me = DESK.copy()
    me.materials[2] = DARK_PLASTIC
    return me


DESK = desk_mesh()
DESK_OFF = desk_mesh_off()


def office_block(name, origin, angle, L, D, floors, seed, lit_bias=0.75, canopy_at=None):
    """Glass curtain-wall block. Local x runs along the front facade, local y
    goes into the building, the facade glass sits on y = 0."""
    rnd = random.Random(seed)
    root = bpy.data.objects.new(name, None)
    coll.objects.link(root)
    hts = [5.0] + [4.0] * (floors - 1)
    z0s = [sum(hts[:k]) for k in range(floors)]
    top = sum(hts)
    BAY = 1.5
    ZONE = 9.0

    # slabs, interior floors, core, roof
    for k in range(floors):
        z0, h = z0s[k], hts[k]
        box(f"{name}_slab{k}", (L - 0.2, D - 0.4, 0.3), (L / 2, D / 2, z0 - 0.15 if k else -0.15), SLAB, parent=root)
        box(f"{name}_carpet{k}", (L - 0.3, D - 0.6, 0.01), (L / 2, D / 2, z0 + 0.005), CARPET, parent=root)
        box(f"{name}_core{k}", (L - 2.0, 0.3, h), (L / 2, D * 0.62, z0 + h / 2), CORE, parent=root)
        # ceiling zones with their own light state, plus an area light each
        nz = int(L // ZONE)
        zw = L / nz
        for zi in range(nz):
            r = rnd.random()
            if k == 0:
                state = 1
            elif r < lit_bias * 0.45:
                state = 0
            elif r < lit_bias:
                state = 1
            elif r < lit_bias + 0.12:
                state = 2
            else:
                state = 3
            cz = z0 + h - 0.8
            c = box(f"{name}_ceil{k}_{zi}", (zw, D * 0.62 - 0.3, 0.02), (zw * (zi + 0.5), D * 0.31, cz), LIT[state], parent=root)
            if state < 3:
                e = {0: 520, 1: 560, 2: 120}[state] * (1.6 if k == 0 else 1.0)
                col = (1.0, 0.9, 0.78) if state == 1 else (0.92, 0.96, 1.0)
                lt = light("AREA", (zw * (zi + 0.5), D * 0.3, cz - 0.05), e, col, size=1.0, parent=root, shape="RECTANGLE")
                lt.data.size = zw * 0.9
                lt.data.size_y = D * 0.5
            # desks in the zone (offices), lobby gets a reception and plants
            if k > 0:
                dm = DESK if state < 2 else DESK_OFF
                for row in (2.3, 4.9, 7.5):
                    for dx in range(int(zw // 2.0)):
                        if rnd.random() < 0.12:
                            continue
                        d = bpy.data.objects.new(f"{name}_desk", dm)
                        link(d, root)
                        d.location = (zw * zi + 1.1 + dx * 2.0, row, z0)
                        d.rotation_euler = (0, 0, math.pi if rnd.random() < 0.15 else 0)
                # blinds: some zones have roller blinds part-way down
                if rnd.random() < 0.3:
                    drop = rnd.uniform(0.6, h - 1.2)
                    box(f"{name}_blind{k}_{zi}", (zw - 0.1, 0.01, drop), (zw * (zi + 0.5), 0.18, z0 + h - 0.8 - drop / 2), BLIND, parent=root)
        # interior columns, 9 m grid, just behind the glass
        for xi in range(int(L // ZONE) + 1):
            cyl(f"{name}_col{k}_{xi}", 0.3, 0.3, h, (min(xi * ZONE, L - 0.5) + (0.5 if xi == 0 else 0), 1.6, z0 + h / 2), CORE, 20, parent=root)
    box(f"{name}_roof", (L, D, 0.4), (L / 2, D / 2, top - 0.2), SLAB, parent=root)
    # side and back walls
    # side walls: glazed for the front 60 % (open office), clad behind the core
    GD = D * 0.6
    for sx, nm in ((0.0, "l"), (L, "r")):
        inset = 0.2 if sx == 0 else -0.2
        box(f"{name}_side_{nm}", (0.4, D - GD, top + 1.4), (sx + inset, GD + (D - GD) / 2, (top + 1.4) / 2), SIDE_GLASS, parent=root, bevel=0.02)
        box(f"{name}_sideglass_{nm}", (0.012, GD, top), (sx, GD / 2, top / 2), GLASS, parent=root)
        for k in range(1, floors):
            box(f"{name}_sidespan_{nm}{k}", (0.03, GD, 1.1), (sx + (-0.03 if sx == 0 else 0.03), GD / 2, z0s[k] - 0.35), SPANDREL, parent=root)
        box(f"{name}_sidepar_{nm}", (0.06, GD, 1.8), (sx + (-0.04 if sx == 0 else 0.04), GD / 2, top + 0.3), SPANDREL, parent=root)
        bm = bmesh.new()
        nbs = int(GD / BAY)
        for i in range(nbs + 1):
            y = i * GD / nbs
            bm_box(bm, (0.2, 0.065, top + 1.2), (sx + (-0.1 if sx == 0 else 0.1), y, (top + 1.2) / 2))
        for k in range(1, floors):
            for zz in (z0s[k] - 0.9, z0s[k] + 0.2):
                bm_box(bm, (0.14, GD, 0.06), (sx + (-0.08 if sx == 0 else 0.08), GD / 2, zz))
        sm = mesh_obj(f"{name}_sidemull_{nm}", bm, ALU, root)
    box(f"{name}_back", (L, 0.4, top + 1.4), (L / 2, D - 0.2, (top + 1.4) / 2), CLADDING, parent=root)

    # curtain wall: glass, spandrels at each slab, mullions, transoms
    box(f"{name}_glass", (L - 0.8, 0.012, top), (L / 2, 0.0, top / 2), GLASS, parent=root)
    for k in range(1, floors):
        z = z0s[k]
        box(f"{name}_spandrel{k}", (L - 0.8, 0.03, 1.1), (L / 2, -0.03, z - 0.35), SPANDREL, parent=root)
    box(f"{name}_parapet", (L - 0.4, 0.06, 1.8), (L / 2, -0.04, top + 0.3), SPANDREL, parent=root)
    box(f"{name}_coping", (L + 0.1, 0.5, 0.12), (L / 2, 0.1, top + 1.24), ALU, parent=root, bevel=0.01)
    nb = int((L - 0.8) / BAY)
    bm = bmesh.new()
    for i in range(nb + 1):
        x = 0.4 + i * (L - 0.8) / nb
        bm_box(bm, (0.065, 0.2, top + 1.2), (x, -0.1, (top + 1.2) / 2))
    for k in range(1, floors):
        for zz in (z0s[k] - 0.9, z0s[k] + 0.2):
            bm_box(bm, (L - 0.8, 0.14, 0.06), (L / 2, -0.08, zz))
    bm_box(bm, (L - 0.8, 0.14, 0.08), (L / 2, -0.08, 2.6))  # lobby transom
    bm_box(bm, (L - 0.4, 0.3, 0.25), (L / 2, -0.1, 0.12))  # sill on the plinth
    mul = mesh_obj(f"{name}_mullions", bm, ALU, root)
    bv = mul.modifiers.new("bevel", "BEVEL")
    bv.width = 0.008
    bv.segments = 2

    # granite plinth around the base
    box(f"{name}_plinth", (L + 1.2, 1.2, 0.35), (L / 2, -0.5, 0.0), GRANITE, parent=root, bevel=0.015)
    if canopy_at is not None:
        cx = canopy_at
        box(f"{name}_canopy", (12, 5.0, 0.45), (cx, -2.4, 5.3), CLADDING, parent=root, bevel=0.03)
        for sx in (-5, 5):
            cyl(f"{name}_canopy_col{sx}", 0.13, 0.13, 5.1, (cx + sx, -4.3, 2.55), POLE, 20, parent=root)
        for sx in range(-5, 6, 2):
            for sy in (-1.2, -3.6):
                cyl(f"{name}_dl", 0.07, 0.07, 0.02, (cx + sx, sy, 5.07), LED_WARM, 16, parent=root)
                light("POINT", (cx + sx, sy, 4.95), 60, (1.0, 0.82, 0.6), size=0.06, parent=root)
    # rooftop plant
    for i in range(3):
        box(f"{name}_ahu{i}", (rnd.uniform(3, 6), rnd.uniform(2.5, 4), rnd.uniform(1.5, 2.4)), (rnd.uniform(6, L - 6), D * rnd.uniform(0.45, 0.75), top + 1.0), CLADDING, parent=root, bevel=0.02)
    root.location = origin
    root.rotation_euler = (0, 0, angle)
    return root


# Main block: facade from (6, 40) receding to the right
A_ANG = math.radians(22)
A0 = Vector((4.0, 38.0, 0.35))
office_block("block_a", A0, A_ANG, 72, 22, 5, 11, lit_bias=0.78, canopy_at=22)
# Second block further back on the right, at an angle
office_block("block_b", Vector((70, 82, 0.35)), math.radians(-8), 60, 22, 6, 23, lit_bias=0.6)
# A third, far, mostly hidden behind trees on the left-centre
office_block("block_c", Vector((-70, 150, 0.35)), math.radians(8), 66, 22, 4, 37, lit_bias=0.55)


def along(t, a=A0, ang=A_ANG, dy=0.0):
    """Point on block A's frontage at distance t, pushed dy in front."""
    d = Vector((math.cos(ang), math.sin(ang), 0))
    n = Vector((math.sin(ang), -math.cos(ang), 0))
    return a + d * t + n * dy


# ── ground ───────────────────────────────────────────────────────────────
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 300, 0))
ground = bpy.context.object
ground.name = "ground_lawn"
ground.scale = (2400, 1600, 1)
ground.data.materials.append(LAWN)

# walkway: from behind the camera to the canopy at block A
WALK_A = Vector((0.6, -6.0, 0))
WALK_B = along(22, dy=-0.4)
WALK_B.z = 0
WALK_W = 3.6
wd = (WALK_B - WALK_A).normalized()
wn = Vector((-wd.y, wd.x, 0))
wlen = (WALK_B - WALK_A).length
wang = math.atan2(wd.y, wd.x)
walk = box("walkway", (wlen, WALK_W, 0.06), ((WALK_A + WALK_B) / 2 + Vector((0, 0, 0.03))), PAVERS, rot=(0, 0, wang))
for s in (-1, 1):
    box(f"kerb_{s}", (wlen, 0.15, 0.12), ((WALK_A + WALK_B) / 2 + wn * s * (WALK_W / 2 + 0.075) + Vector((0, 0, 0.06))), KERB, rot=(0, 0, wang), bevel=0.012)
# forecourt along the facade
fc_c = along(36, dy=6.5)
box("forecourt", (76, 10.0, 0.06), (fc_c.x, fc_c.y, 0.03), PAVERS, rot=(0, 0, A_ANG))


def on_walk(t, off):
    """Point on the walkway centreline at fraction t, offset off across."""
    p = WALK_A + (WALK_B - WALK_A) * t + wn * off
    return Vector((p.x, p.y, 0))


# ── grass: Poly Haven bermuda and medium grass, scattered on lawn patches ─
gsrc, gpieces = asset_source("grass_bermuda_01")
g2src, g2pieces = asset_source("grass_medium_01")
grass_col = bpy.data.collections.new("grass_mix")
for o in gpieces + g2pieces[:6]:
    grass_col.objects.link(o)


def scatter(o, src_col, density, smin=0.7, smax=1.3, seed=0, tilt=0.12):
    """Geometry-nodes scatter of a collection's pieces over an object's faces."""
    ng = bpy.data.node_groups.new(f"scatter_{o.name}", "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = ng.nodes
    gi = N.new("NodeGroupInput")
    go = N.new("NodeGroupOutput")
    dist = N.new("GeometryNodeDistributePointsOnFaces")
    dist.inputs["Density"].default_value = density
    dist.inputs["Seed"].default_value = seed
    ci = N.new("GeometryNodeCollectionInfo")
    ci.inputs["Collection"].default_value = src_col
    for nm in ("Separate Children", "Reset Children"):
        if nm in ci.inputs:
            ci.inputs[nm].default_value = True
    if hasattr(ci, "transform_space"):
        ci.transform_space = "ORIGINAL"
    iop = N.new("GeometryNodeInstanceOnPoints")
    iop.inputs["Pick Instance"].default_value = True
    def rand(dtype, lo, hi, sd):
        n = N.new("FunctionNodeRandomValue")
        n.data_type = dtype
        ins = [i for i in n.inputs if i.enabled]
        ins[0].default_value = lo
        ins[1].default_value = hi
        n.inputs["Seed"].default_value = sd
        return [x for x in n.outputs if x.enabled][0]

    rv = rand("FLOAT_VECTOR", (-tilt, -tilt, 0), (tilt, tilt, 6.283), seed + 1)
    rs = rand("FLOAT", smin, smax, seed + 2)
    ri = rand("INT", 0, 1000, seed + 3)
    jg = N.new("GeometryNodeJoinGeometry")
    L = ng.links
    L.new(gi.outputs[0], dist.inputs["Mesh"])
    L.new(dist.outputs["Points"], iop.inputs["Points"])
    L.new(ci.outputs[0], iop.inputs["Instance"])
    L.new(rv, iop.inputs["Rotation"])
    L.new(rs, iop.inputs["Scale"])
    L.new(ri, iop.inputs["Instance Index"])
    L.new(gi.outputs[0], jg.inputs[0])
    L.new(iop.outputs[0], jg.inputs[0])
    L.new(jg.outputs[0], go.inputs[0])
    md = o.modifiers.new("scatter", "NODES")
    md.node_group = ng
    return o


def lawn_patch(name, verts, density, size=1.0):
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0.005)) for x, y in verts]
    bm.faces.new(vs)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    o = mesh_obj(name, bm, LAWN)
    scatter(o, grass_col, density, 0.8 * size, 1.4 * size, seed=len(name))
    return o


# one lawn sheet around the camera, with the walkway, forecourt and sign cut out
def near_walk(p, pad):
    v = p - WALK_A
    t = v.dot(wd)
    return -2 < t < wlen + 2 and abs(v.dot(wn)) < WALK_W / 2 + pad


bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=70, y_segments=50, size=0.5)
for v in bm.verts:
    v.co = Vector((v.co.x * 70 - 4, v.co.y * 50 + 18, 0.005))
kill = []
for f in bm.faces:
    c = f.calc_center_median()
    fpt = (c - A0)
    in_front = fpt.dot(Vector((math.sin(A_ANG), -math.cos(A_ANG), 0)))
    if near_walk(c, 0.25) or in_front < 12.6:
        kill.append(f)
bmesh.ops.delete(bm, geom=kill, context="FACES")
lawn_near = mesh_obj("lawn_near", bm, LAWN)
scatter(lawn_near, grass_col, 70, 0.8, 1.4, seed=5)

# ── hedges and planting ─────────────────────────────────────────────────
def hedge(name, a, b, w=0.9, h=0.9):
    a, b = Vector(a), Vector(b)
    d = b - a
    o = box(name, (d.length, w, h), ((a + b) / 2 + Vector((0, 0, h / 2))), HEDGE, rot=(0, 0, math.atan2(d.y, d.x)))
    o.data.materials.clear()
    o.data.materials.append(HEDGE)
    s = o.modifiers.new("sub", "SUBSURF")
    s.subdivision_type = "SIMPLE"
    s.levels = s.render_levels = 5
    tex = bpy.data.textures.new(f"{name}_t", "CLOUDS")
    tex.noise_scale = 0.18
    tex.noise_depth = 3
    dsp = o.modifiers.new("disp", "DISPLACE")
    dsp.texture = tex
    dsp.strength = 0.12
    dsp.mid_level = 0.5
    dsp.texture_coords = "GLOBAL"
    bv = o.modifiers.new("smooth", "SMOOTH")
    bv.factor = 0.6
    bv.iterations = 4
    for p in o.data.polygons:
        p.use_smooth = True
    return o


# hedge band in front of block A, broken by the walkway
for t0, t1 in ((-6, 17), (27, 70)):
    hedge(f"hedge_a_{t0}", along(t0, dy=11.8), along(t1, dy=11.8), 1.1, 0.85)
hedge("hedge_walk_r", on_walk(0.62, WALK_W / 2 + 1.2), on_walk(0.86, WALK_W / 2 + 1.2), 0.8, 0.7)
hedge("hedge_walk_l", on_walk(0.6, -WALK_W / 2 - 1.2), on_walk(0.86, -WALK_W / 2 - 1.2), 0.8, 0.7)


# ── royal palms ──────────────────────────────────────────────────────────
TRUNK = bpy.data.materials.new("palm_trunk")
TRUNK.use_nodes = True
_nt = TRUNK.node_tree
_b = next(n for n in _nt.nodes if n.type == "BSDF_PRINCIPLED")
_tc = _nt.nodes.new("ShaderNodeTexCoord")
_wv = _nt.nodes.new("ShaderNodeTexWave")
_wv.wave_type = "BANDS"
_wv.bands_direction = "Z"
_wv.inputs["Scale"].default_value = 6
_wv.inputs["Distortion"].default_value = 4
_wv.inputs["Detail"].default_value = 6
_nt.links.new(_tc.outputs["Object"], _wv.inputs["Vector"])
_rp = _nt.nodes.new("ShaderNodeValToRGB")
_rp.color_ramp.elements[0].color = hexc("#3e3b36")
_rp.color_ramp.elements[1].color = hexc("#625e56")
_nt.links.new(_wv.outputs["Fac"], _rp.inputs["Fac"])
_nt.links.new(_rp.outputs["Color"], _b.inputs["Base Color"])
_b.inputs["Roughness"].default_value = 0.85
_bp = _nt.nodes.new("ShaderNodeBump")
_bp.inputs["Strength"].default_value = 0.5
_nt.links.new(_wv.outputs["Fac"], _bp.inputs["Height"])
_nt.links.new(_bp.outputs["Normal"], _b.inputs["Normal"])
CROWNSHAFT = noisy_rough(principled("crownshaft", "#4d6b33", rough=0.4), 0.3, 0.5, 6, 0.1)
FROND = principled("frond", "#3d5a22", rough=0.45, **{"Subsurface Weight": 0.0})
_fnt = FROND.node_tree
_fb = next(n for n in _fnt.nodes if n.type == "BSDF_PRINCIPLED")
_fo = next(n for n in _fnt.nodes if n.type == "OUTPUT_MATERIAL")
_tl = _fnt.nodes.new("ShaderNodeBsdfTranslucent")
_tl.inputs["Color"].default_value = hexc("#6f8a2a")
_mx = _fnt.nodes.new("ShaderNodeMixShader")
_mx.inputs[0].default_value = 0.3
_fnt.links.new(_fb.outputs[0], _mx.inputs[1])
_fnt.links.new(_tl.outputs[0], _mx.inputs[2])
_fnt.links.new(_mx.outputs[0], _fo.inputs[0])
_oc = _fnt.nodes.new("ShaderNodeObjectInfo")
_hr = _fnt.nodes.new("ShaderNodeHueSaturation")
_hr.inputs["Color"].default_value = hexc("#3d5a22")
_mr = _fnt.nodes.new("ShaderNodeMapRange")
_mr.inputs["To Min"].default_value = 0.6
_mr.inputs["To Max"].default_value = 1.25
_fnt.links.new(_oc.outputs["Random"], _mr.inputs["Value"])
_fnt.links.new(_mr.outputs["Result"], _hr.inputs["Value"])
_fnt.links.new(_hr.outputs["Color"], _fb.inputs["Base Color"])


def palm(loc, height, seed, uplight=True):
    """Royal palm: smooth grey ringed trunk, green crownshaft, arching fronds."""
    rnd = random.Random(seed)
    root = bpy.data.objects.new(f"palm_{seed}", None)
    coll.objects.link(root)
    lean = Vector((rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), 0))
    # trunk
    bm = bmesh.new()
    rings = 40
    seg = 18
    trunk_h = height - 1.8
    prev = None
    for i in range(rings + 1):
        t = i / rings
        z = t * trunk_h
        r = 0.3 * (1 - t) + 0.19 * t + 0.05 * math.sin(t * math.pi * 1.2)
        if t < 0.04:
            r += 0.12 * (1 - t / 0.04)  # root flare
        c = lean * (t * t)
        ring = [bm.verts.new((c.x + r * math.cos(a * 2 * math.pi / seg), c.y + r * math.sin(a * 2 * math.pi / seg), z)) for a in range(seg)]
        if prev:
            for a in range(seg):
                bm.faces.new((prev[a], prev[(a + 1) % seg], ring[(a + 1) % seg], ring[a]))
        prev = ring
    tr = mesh_obj(f"palm_trunk_{seed}", bm, TRUNK, root)
    for p in tr.data.polygons:
        p.use_smooth = True
    top = Vector((lean.x, lean.y, trunk_h))
    cs = cyl(f"palm_cs_{seed}", 0.21, 0.17, 1.9, top + Vector((0, 0, 0.9)), CROWNSHAFT, 18, parent=root)
    crown = top + Vector((0, 0, 1.85))
    # fronds
    bm = bmesh.new()
    nf = 15
    for f in range(nf):
        az = f * 2 * math.pi / nf + rnd.uniform(-0.2, 0.2)
        elev = rnd.uniform(-0.25, 1.05) if f % 3 else rnd.uniform(0.6, 1.2)
        flen = rnd.uniform(3.0, 3.8)
        droop = rnd.uniform(0.9, 1.6)
        steps = 26
        pts = []
        p = crown.copy()
        for s in range(steps + 1):
            t = s / steps
            e = elev - droop * t * t * 1.4
            d = Vector((math.cos(az) * math.cos(e), math.sin(az) * math.cos(e), math.sin(e)))
            pts.append(p.copy())
            p = p + d * (flen / steps)
        # rachis: a thin strip
        for s in range(steps):
            a, b2 = pts[s], pts[s + 1]
            side = Vector((-math.sin(az), math.cos(az), 0)) * 0.025 * (1 - s / steps)
            v = [bm.verts.new(a - side), bm.verts.new(a + side), bm.verts.new(b2 + side), bm.verts.new(b2 - side)]
            bm.faces.new(v)
        # leaflets in two ranks, drooping, spaced along the rachis
        for s in range(3, steps):
            for k2 in (0, 1):
                t = (s + k2 * 0.5) / steps
                base = pts[s].lerp(pts[min(s + 1, steps)], k2 * 0.5)
                tang = (pts[min(s + 1, steps)] - pts[s]).normalized()
                side_dir = tang.cross(Vector((0, 0, 1)))
                if side_dir.length < 1e-4:
                    side_dir = Vector((1, 0, 0))
                side_dir.normalize()
                ll = 0.95 * math.sin(math.pi * min(1, t * 1.05)) ** 0.7 + 0.12
                for sd in (-1, 1):
                    dirv = (side_dir * sd * 0.8 + tang * 0.45 + Vector((0, 0, rnd.uniform(-0.55, 0.15)))).normalized()
                    mid = base + dirv * ll * 0.5 + Vector((0, 0, -0.06 * ll))
                    tip = base + dirv * ll + Vector((0, 0, -0.25 * ll))
                    wv = tang * 0.022
                    v = [bm.verts.new(base - wv), bm.verts.new(base + wv), bm.verts.new(mid + wv * 1.4), bm.verts.new(mid - wv * 1.4)]
                    bm.faces.new(v)
                    v2 = [v[3], v[2], bm.verts.new(tip)]
                    bm.faces.new(v2)
    fr = mesh_obj(f"palm_fronds_{seed}", bm, FROND, root)
    root.location = loc
    root.rotation_euler = (0, 0, rnd.uniform(0, 6.28))
    if uplight:
        toward = (Vector((1.0, -5.0, 0)) - Vector(loc)).normalized()
        lp = Vector(loc) + toward * 0.8 + Vector((0, 0, 0.08))
        aim = (-toward * 0.22 + Vector((0, 0, 1))).normalized()
        light("SPOT", lp, 220, (1.0, 0.8, 0.55), size=0.04, rot=aim.to_track_quat("-Z", "Y").to_euler(), spot_size=math.radians(24), spot_blend=0.5)
        box(f"uplight_{seed}", (0.18, 0.18, 0.08), lp - Vector((0, 0, 0.06)), POLE, bevel=0.01)
    return root


# palms along the walkway (both sides) and along the forecourt
for i, t in enumerate((0.42, 0.66)):
    palm(on_walk(t, -WALK_W / 2 - 2.4), random.uniform(8.5, 10.0), 100 + i)
    palm(on_walk(t + 0.1, WALK_W / 2 + 2.6), random.uniform(8.5, 10.0), 200 + i)
for i, t in enumerate(range(34, 72, 9)):
    palm(along(t, dy=13.6), random.uniform(11, 13.5), 300 + i)
# a pair of palms far left, on the open lawn


# broadleaf trees (Poly Haven island trees) as background massing
for i in range(26):
    x = random.uniform(-160, -20)
    y = random.uniform(95, 190)
    instance(random.choice(["island_tree_01", "island_tree_02"]), (x, y, 0), random.uniform(0, 6.28), random.uniform(1.6, 2.4))
for i in range(10):
    x = random.uniform(-60, 60)
    y = random.uniform(60, 90) if random.random() < 0.5 else random.uniform(-6, 0)
    if -8 < x < 30:
        continue
    instance(random.choice(["island_tree_01", "island_tree_02"]), (x, y, 0), random.uniform(0, 6.28), random.uniform(1.2, 1.7))
instance("island_tree_01", (24, 18, 0), 1.2, 1.3)

# ── street furniture: bollards along the walkway, pole lights ───────────
def bollard(p, n):
    cyl(f"bollard_{n}", 0.085, 0.085, 0.9, p + Vector((0, 0, 0.45)), POLE, 24)
    cyl(f"bollard_cap_{n}", 0.1, 0.1, 0.06, p + Vector((0, 0, 0.93)), POLE, 24)
    cyl(f"bollard_led_{n}", 0.087, 0.087, 0.09, p + Vector((0, 0, 0.82)), LED_WARM, 24)
    light("POINT", p + Vector((0, 0, 0.82)), 14, (1.0, 0.78, 0.52), size=0.09)


for i, t in enumerate([x / 9 for x in range(0, 9)]):
    bollard(on_walk(t, -WALK_W / 2 - 0.4), f"l{i}")
    bollard(on_walk(t + 0.055, WALK_W / 2 + 0.4), f"r{i}")


# low garden spike lights in the near lawn (left of the walkway): warm
# pools that give the grass some texture without lighting the whole lawn
def spike(p, n):
    cyl(f"spike_{n}", 0.035, 0.03, 0.28, p + Vector((0, 0, 0.14)), POLE, 12)
    cyl(f"spike_lens_{n}", 0.04, 0.04, 0.02, p + Vector((0, 0, 0.29)), LED_WARM, 12)
    light("POINT", p + Vector((0, 0, 0.32)), float(__import__("os").environ.get("SPIKE", "22")), (1.0, 0.74, 0.46), size=0.05)


for i, (t, off) in enumerate([(0.04, 3.2), (0.1, 5.6), (0.17, 3.8), (0.24, 7.0), (0.3, 4.6)]):
    spike(on_walk(t, WALK_W / 2 + off), i)


def pole_light(p, n, h=6.0, face=0.0):
    cyl(f"pole_{n}", 0.06, 0.05, h, p + Vector((0, 0, h / 2)), POLE, 16)
    hd = box(f"pole_head_{n}", (0.7, 0.24, 0.08), p + Vector((0.3 * math.cos(face), 0.3 * math.sin(face), h + 0.02)), POLE, rot=(0, 0, face), bevel=0.01)
    box(f"pole_lens_{n}", (0.62, 0.18, 0.01), p + Vector((0.3 * math.cos(face), 0.3 * math.sin(face), h - 0.025)), emission(f"lens_{n}", "#ffe3bb", 60), rot=(0, 0, face))
    light("SPOT", p + Vector((0.3 * math.cos(face), 0.3 * math.sin(face), h - 0.05)), 900, (1.0, 0.83, 0.62), size=0.25, rot=(0, 0, 0), spot_size=math.radians(120), spot_blend=0.8)


for i, t in enumerate((8, 30, 52)):
    pole_light(along(t, dy=9.2), f"f{i}", 6.0, A_ANG + math.pi / 2)
pole_light(on_walk(0.45, WALK_W / 2 + 1.0), "w0", 6.0, wang + math.pi)

# ── the sign: round blue disc with "jio" on a low granite wall ──────────
SIGN_P = on_walk(0.3, -4.4)
sign_root = bpy.data.objects.new("sign", None)
coll.objects.link(sign_root)
box("sign_wall", (3.8, 0.6, 1.25), (0, 0, 0.625), GRANITE, parent=sign_root, bevel=0.02)
box("sign_wall_cap", (3.9, 0.7, 0.06), (0, 0, 1.28), KERB, parent=sign_root, bevel=0.01)
JIO_BLUE = bpy.data.materials.new("jio_blue")
JIO_BLUE.use_nodes = True
_jb = next(n for n in JIO_BLUE.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
_jb.inputs["Base Color"].default_value = hexc("#0f3cc9")
_jb.inputs["Roughness"].default_value = 0.22
_jb.inputs["Coat Weight"].default_value = 0.6
_jb.inputs["Emission Color"].default_value = hexc("#1640d8")
_jb.inputs["Emission Strength"].default_value = 0.25
disc = cyl("sign_disc", 0.74, 0.74, 0.07, (-0.4, -0.34, 1.5), JIO_BLUE, 96, parent=sign_root)
disc.rotation_euler = (math.radians(90), 0, 0)
cyl("sign_rim", 0.755, 0.755, 0.05, (-0.4, -0.31, 1.5), ALU, 96, parent=sign_root).rotation_euler = (math.radians(90), 0, 0)
WHITE_LIT = principled("sign_white", "#f7f7f5", rough=0.3, **{"Emission Color": hexc("#ffffff"), "Emission Strength": 1.2})
bpy.ops.object.text_add(location=(0.9, -0.38, 1.42), rotation=(math.radians(90), 0, 0))
txt = bpy.context.object
txt.name = "sign_text"
txt.data.body = "jio"
font_path = Path("/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf")
if font_path.exists():
    txt.data.font = bpy.data.fonts.load(str(font_path))
txt.data.size = 0.62
txt.data.align_x = "CENTER"
txt.data.align_y = "CENTER"
txt.data.extrude = 0.008
txt.data.materials.append(WHITE_LIT)
txt.parent = sign_root
txt.location = (-0.4, -0.385, 1.52)
# ground uplight washing the wall
light("SPOT", (-0.4, -1.3, 0.08), 45, (1.0, 0.85, 0.66), size=0.05, rot=(math.radians(118), 0, 0), parent=sign_root, spot_size=math.radians(70), spot_blend=0.9)
light("SPOT", (1.1, -1.2, 0.08), 30, (1.0, 0.85, 0.66), size=0.05, rot=(math.radians(120), 0, 0), parent=sign_root, spot_size=math.radians(60), spot_blend=0.9)
sign_root.location = SIGN_P
to_cam = Vector((0, 0, 0)) - SIGN_P
sign_root.rotation_euler = (0, 0, math.atan2(to_cam.y, to_cam.x) + math.pi / 2 + math.radians(14))
# a low hedge behind the sign wall
hedge("hedge_sign", SIGN_P + Vector((-2.4, 1.2, 0)), SIGN_P + Vector((2.6, 0.4, 0)), 0.8, 0.95)

# ── distant hills (Parsik hill range east of Ghansoli) ──────────────────
bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=160, y_segments=20, size=1)
hills = mesh_obj("hills", bm, principled("hills", "#1c2430", rough=0.9))
hills.scale = (2600, 300, 1)
hills.location = (300, 1300, 0)
htex = bpy.data.textures.new("hills_t", "CLOUDS")
htex.noise_scale = 0.35
hd = hills.modifiers.new("disp", "DISPLACE")
hd.texture = htex
hd.strength = 160
hd.texture_coords = "LOCAL"
hd.direction = "Z"

# ── sky ──────────────────────────────────────────────────────────────────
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
SUN_ROT = math.radians(float(__import__("os").environ.get("SUN_ROT", "323")))
try:
    sky.sun_elevation = math.radians(-3.2)
    sky.sun_rotation = SUN_ROT
    sky.altitude = 30
    sky.air_density = 1.4
    sky.dust_density = 2.6
    sky.ozone_density = 3.0
except AttributeError:
    pass
wnt.links.new(sky.outputs[0], bg.inputs[0])
bg.inputs["Strength"].default_value = 1.0

# ── camera ───────────────────────────────────────────────────────────────
cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 26
cam_data.sensor_width = 36
cam_data.clip_end = 5000
cam_data.dof.use_dof = True
cam_data.dof.aperture_fstop = 8.0
cam = bpy.data.objects.new("cam", cam_data)
coll.objects.link(cam)
scene.camera = cam
cam.location = on_walk(0.0, -0.9) + Vector((0, 0, 1.62)) + wd * 1.0
target = Vector((9.0, 40.0, 6.5))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
cam_data.dof.focus_distance = (SIGN_P - cam.location).length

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
scene.cycles.transparent_max_bounces = 24
scene.cycles.use_light_tree = True
scene.render.resolution_x = W
scene.render.resolution_y = H
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
except TypeError:
    pass
scene.view_settings.exposure = float(__import__("os").environ.get("EXPO", "1.1"))


def add_bloom(threshold=1.0, strength=0.4, size=0.6):
    try:
        ng = bpy.data.node_groups.new("comp", "CompositorNodeTree")
        ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        rl = ng.nodes.new("CompositorNodeRLayers")
        g = ng.nodes.new("CompositorNodeGlare")
        for v in ("Bloom", "BLOOM", "Fog Glow", "FOG_GLOW"):
            try:
                g.inputs["Type"].default_value = v
                break
            except Exception:
                continue
        g.inputs["Threshold"].default_value = threshold
        g.inputs["Strength"].default_value = strength
        try:
            g.inputs["Size"].default_value = size
        except Exception:
            pass
        out = ng.nodes.new("NodeGroupOutput")
        ng.links.new(rl.outputs["Image"], g.inputs["Image"])
        ng.links.new(g.outputs[0], out.inputs[0])
        scene.compositing_node_group = ng
        scene.render.use_compositing = True
    except Exception as e:  # compositor API differs between versions
        print("BLOOM SKIPPED", e)


add_bloom(1.2, 0.35, 0.55)
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = str(OUT / "jio.png")
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "jio.blend"))
bpy.ops.render.render(write_still=True)
print("RENDERED", OUT / "jio.png", flush=True)

if __import__("os").environ.get("NODEPTH"):
    sys.exit(0)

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
mr.inputs["From Max"].default_value = 160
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
scene.render.use_compositing = False
cam_data.dof.use_dof = False
scene.cycles.samples = 16
scene.cycles.use_denoising = False
scene.render.resolution_x = W // 2
scene.render.resolution_y = H // 2
for o in bpy.data.objects:
    if o.type == "LIGHT":
        o.hide_render = True
scene.render.filepath = str(OUT / "jio_depth.png")
bpy.ops.render.render(write_still=True)
print("DEPTH", OUT / "jio_depth.png", flush=True)
