"""APMC fruit market, Vashi, at dawn: the APMC plate.

Run headless:
  Blender -b -P assets/blender/scripts/build_apmc.py -- <out_dir> [samples] [width] [height]

Writes into <out_dir>: apmc.png (beauty), apmc_depth.png (normalised depth for
parallax, near = white, half resolution) and apmc.blend.

A vast open market shed (corrugated roof with fibreglass skylights on steel
trusses, tube lights still on) at first light. A small Tata 407-style tempo,
modelled here, is being loaded with wooden crates of mangoes; red plastic
crates of strawberries, stacks of crates, a hand truck, cardboard boxes and
straw on a damp concrete floor. Real scale in metres. Hand truck, plastic
crates and boxes are Poly Haven CC0 models from assets/blender/_cache.
"""
import math
import os
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = Path(argv[0] if argv else "/tmp/apmc")
SAMPLES = int(argv[1]) if len(argv) > 1 else 128
W = int(argv[2]) if len(argv) > 2 else 1920
H = int(argv[3]) if len(argv) > 3 else 1080
OUT.mkdir(parents=True, exist_ok=True)
ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "_cache"
random.seed(407)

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



def scatter(o, src_col, density, smin=0.7, smax=1.3, seed=0, tilt=0.12, keep_base=True):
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
    if keep_base:
        L.new(gi.outputs[0], jg.inputs[0])
    L.new(iop.outputs[0], jg.inputs[0])
    L.new(jg.outputs[0], go.inputs[0])
    md = o.modifiers.new("scatter", "NODES")
    md.node_group = ng
    return o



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





def node_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    return m, nt, next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")


def grime_mat(name, c_clean, c_dirty, rough=(0.4, 0.8), metal=0.0, scale=3.0, bump=0.15, coord="Object", split=None):
    """Painted or raw surface with large-scale grime and noise roughness.
    split=(z, color) paints everything above z in a second colour."""
    m, nt, b = node_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 10
    n.inputs["Roughness"].default_value = 0.6
    nt.links.new(tc.outputs[coord], n.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[0].color = hexc(c_dirty)
    ramp.color_ramp.elements[1].color = hexc(c_clean)
    nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"])
    col_out = ramp.outputs["Color"]
    if split is not None:
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(tc.outputs["Object"], sep.inputs[0])
        gt = nt.nodes.new("ShaderNodeMath")
        gt.operation = "GREATER_THAN"
        gt.inputs[1].default_value = split[0]
        nt.links.new(sep.outputs["Z"], gt.inputs[0])
        top = nt.nodes.new("ShaderNodeMix")
        top.data_type = "RGBA"
        top.blend_type = "MULTIPLY"
        top.inputs[0].default_value = 1.0
        nt.links.new(ramp.outputs["Color"], top.inputs[6])
        top.inputs[7].default_value = hexc(split[1])
        mx = nt.nodes.new("ShaderNodeMix")
        mx.data_type = "RGBA"
        nt.links.new(gt.outputs[0], mx.inputs[0])
        # below the split: clean colour scaled by grime ratio
        nt.links.new(ramp.outputs["Color"], mx.inputs[6])
        nt.links.new(top.outputs[2], mx.inputs[7])
        col_out = mx.outputs[2]
    nt.links.new(col_out, b.inputs["Base Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = rough[1]
    mr.inputs["To Max"].default_value = rough[0]
    nt.links.new(n.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
    b.inputs["Metallic"].default_value = metal
    if bump:
        n2 = nt.nodes.new("ShaderNodeTexNoise")
        n2.inputs["Scale"].default_value = scale * 30
        n2.inputs["Detail"].default_value = 6
        nt.links.new(tc.outputs[coord], n2.inputs["Vector"])
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = 0.003
        nt.links.new(n2.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def concrete_floor():
    """Damp market concrete: trowel marks, stains, saw-cut joints, puddles."""
    m, nt, b = node_mat("floor")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 0.55
    n.inputs["Detail"].default_value = 14
    n.inputs["Roughness"].default_value = 0.7
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.3
    ramp.color_ramp.elements[0].color = hexc("#4a4640")
    ramp.color_ramp.elements[1].color = hexc("#a39d91")
    nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"])
    # saw-cut joints every 4 m
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = 0.0
    br.inputs["Brick Width"].default_value = 4.0
    br.inputs["Row Height"].default_value = 4.0
    br.inputs["Mortar Size"].default_value = 0.008
    br.inputs["Color1"].default_value = (1, 1, 1, 1)
    br.inputs["Color2"].default_value = (0.92, 0.92, 0.92, 1)
    br.inputs["Mortar"].default_value = (0.25, 0.25, 0.25, 1)
    nt.links.new(tc.outputs["Object"], br.inputs["Vector"])
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs[0].default_value = 1.0
    nt.links.new(ramp.outputs["Color"], mul.inputs[6])
    nt.links.new(br.outputs["Color"], mul.inputs[7])
    # puddles and damp
    w = nt.nodes.new("ShaderNodeTexNoise")
    w.inputs["Scale"].default_value = 0.22
    w.inputs["Detail"].default_value = 6
    w.inputs["Roughness"].default_value = 0.65
    nt.links.new(tc.outputs["Object"], w.inputs["Vector"])
    pud = nt.nodes.new("ShaderNodeMapRange")
    pud.inputs["From Min"].default_value = 0.55
    pud.inputs["From Max"].default_value = 0.58
    nt.links.new(w.outputs["Fac"], pud.inputs["Value"])
    damp = nt.nodes.new("ShaderNodeMapRange")
    damp.inputs["From Min"].default_value = 0.38
    damp.inputs["From Max"].default_value = 0.55
    nt.links.new(w.outputs["Fac"], damp.inputs["Value"])
    dk = nt.nodes.new("ShaderNodeMix")
    dk.data_type = "RGBA"
    dk.blend_type = "MULTIPLY"
    nt.links.new(damp.outputs["Result"], dk.inputs[0])
    nt.links.new(mul.outputs[2], dk.inputs[6])
    dk.inputs[7].default_value = (0.6, 0.6, 0.6, 1)
    nt.links.new(dk.outputs[2], b.inputs["Base Color"])
    r1 = nt.nodes.new("ShaderNodeMapRange")
    r1.inputs["To Min"].default_value = 0.78
    r1.inputs["To Max"].default_value = 0.4
    nt.links.new(damp.outputs["Result"], r1.inputs["Value"])
    r2 = nt.nodes.new("ShaderNodeMix")
    nt.links.new(pud.outputs["Result"], r2.inputs[0])
    nt.links.new(r1.outputs["Result"], r2.inputs[2])
    r2.inputs[3].default_value = 0.02
    nt.links.new(r2.outputs[0], b.inputs["Roughness"])
    # pitting bump, flattened inside puddles
    pit = nt.nodes.new("ShaderNodeTexNoise")
    pit.inputs["Scale"].default_value = 60
    pit.inputs["Detail"].default_value = 8
    nt.links.new(tc.outputs["Object"], pit.inputs["Vector"])
    bs = nt.nodes.new("ShaderNodeMapRange")
    bs.inputs["To Min"].default_value = 0.25
    bs.inputs["To Max"].default_value = 0.0
    nt.links.new(pud.outputs["Result"], bs.inputs["Value"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Distance"].default_value = 0.003
    nt.links.new(bs.outputs["Result"], bp.inputs["Strength"])
    nt.links.new(pit.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def roof_sheet_mat():
    """Underside of old galvanised sheets: grey, streaky, with rust runs."""
    m, nt, b = node_mat("roof_sheet")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (6.0, 0.25, 1.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 1.2
    n.inputs["Detail"].default_value = 10
    nt.links.new(mp.outputs[0], n.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = hexc("#4a3a2c")
    ramp.color_ramp.elements[0].position = 0.3
    e = ramp.color_ramp.elements.new(0.5)
    e.color = hexc("#76746e")
    ramp.color_ramp.elements[1].color = hexc("#a7a6a0")
    nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.85
    mr.inputs["To Max"].default_value = 0.4
    nt.links.new(n.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
    b.inputs["Metallic"].default_value = 0.6
    return m


def skylight_mat():
    """Old fibreglass skylight sheet: milky, yellowed, glowing with the sky."""
    m = bpy.data.materials.new("skylight")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tl = nt.nodes.new("ShaderNodeBsdfTranslucent")
    tl.inputs["Color"].default_value = hexc("#d9cfae")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    tr.inputs["Color"].default_value = hexc("#9c9580")
    df = nt.nodes.new("ShaderNodeBsdfDiffuse")
    df.inputs["Color"].default_value = hexc("#8d8670")
    m1 = nt.nodes.new("ShaderNodeMixShader")
    m1.inputs[0].default_value = 0.35
    nt.links.new(tl.outputs[0], m1.inputs[1])
    nt.links.new(tr.outputs[0], m1.inputs[2])
    m2 = nt.nodes.new("ShaderNodeMixShader")
    m2.inputs[0].default_value = 0.25
    nt.links.new(m1.outputs[0], m2.inputs[1])
    nt.links.new(df.outputs[0], m2.inputs[2])
    nt.links.new(m2.outputs[0], out.inputs[0])
    return m


def wood_mat(name, c1, c2, rot_grain=False):
    """Rough sawn pine for fruit crates: grain, weathering, dirty edges."""
    m, nt, b = node_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.0, 22.0, 22.0) if not rot_grain else (22.0, 1.0, 22.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    wv = nt.nodes.new("ShaderNodeTexWave")
    wv.wave_type = "BANDS"
    wv.inputs["Scale"].default_value = 1.0
    wv.inputs["Distortion"].default_value = 6
    wv.inputs["Detail"].default_value = 4
    nt.links.new(mp.outputs[0], wv.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = hexc(c2)
    ramp.color_ramp.elements[1].color = hexc(c1)
    nt.links.new(wv.outputs["Fac"], ramp.inputs["Fac"])
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    hs = nt.nodes.new("ShaderNodeHueSaturation")
    vr = nt.nodes.new("ShaderNodeMapRange")
    vr.inputs["To Min"].default_value = 0.65
    vr.inputs["To Max"].default_value = 1.1
    nt.links.new(oi.outputs["Random"], vr.inputs["Value"])
    nt.links.new(vr.outputs["Result"], hs.inputs["Value"])
    nt.links.new(ramp.outputs["Color"], hs.inputs["Color"])
    g = nt.nodes.new("ShaderNodeTexNoise")
    g.inputs["Scale"].default_value = 7
    g.inputs["Detail"].default_value = 8
    nt.links.new(tc.outputs["Object"], g.inputs["Vector"])
    gr = nt.nodes.new("ShaderNodeValToRGB")
    gr.color_ramp.elements[0].position = 0.3
    gr.color_ramp.elements[0].color = (0.68, 0.64, 0.58, 1)
    gr.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(g.outputs["Fac"], gr.inputs["Fac"])
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs[0].default_value = 1.0
    nt.links.new(hs.outputs["Color"], mul.inputs[6])
    nt.links.new(gr.outputs["Color"], mul.inputs[7])
    nt.links.new(mul.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.85
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.35
    bp.inputs["Distance"].default_value = 0.002
    nt.links.new(wv.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def mango_mat():
    """Alphonso-type mango: yellow-orange, green shoulders, red blush, waxy."""
    m, nt, b = node_mat("mango")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    # offset noise per fruit so no two look alike
    ad = nt.nodes.new("ShaderNodeVectorMath")
    ad.operation = "ADD"
    nt.links.new(tc.outputs["Object"], ad.inputs[0])
    sc = nt.nodes.new("ShaderNodeVectorMath")
    sc.operation = "SCALE"
    sc.inputs["Scale"].default_value = 37.0
    nt.links.new(oi.outputs["Random"], sc.inputs[0])
    nt.links.new(sc.outputs[0], ad.inputs[1])
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 14
    n.inputs["Detail"].default_value = 4
    nt.links.new(ad.outputs[0], n.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position = 0.28
    els[0].color = hexc("#7d8a24")
    e1 = els.new(0.45)
    e1.color = hexc("#e9a321")
    e2 = els.new(0.62)
    e2.color = hexc("#f2b631")
    els[-1].position = 0.8
    els[-1].color = hexc("#b9461c")
    # blush on the shoulder (object +Z side), green toward the stalk end
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    zb = nt.nodes.new("ShaderNodeMath")
    zb.operation = "MULTIPLY_ADD"
    zb.inputs[1].default_value = 4.0
    zb.inputs[2].default_value = 0.0
    nt.links.new(sep.outputs["Z"], zb.inputs[0])
    tot = nt.nodes.new("ShaderNodeMath")
    tot.operation = "ADD"
    nt.links.new(n.outputs["Fac"], tot.inputs[0])
    nt.links.new(zb.outputs[0], tot.inputs[1])
    rb = nt.nodes.new("ShaderNodeMath")
    rb.operation = "MULTIPLY_ADD"
    rb.inputs[1].default_value = 0.25
    rb.inputs[2].default_value = -0.12
    nt.links.new(oi.outputs["Random"], rb.inputs[0])
    tot2 = nt.nodes.new("ShaderNodeMath")
    tot2.operation = "ADD"
    nt.links.new(tot.outputs[0], tot2.inputs[0])
    nt.links.new(rb.outputs[0], tot2.inputs[1])
    nt.links.new(tot2.outputs[0], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.42
    b.inputs["Subsurface Weight"].default_value = 0.35
    b.inputs["Subsurface Radius"].default_value = (0.012, 0.008, 0.003)
    b.inputs["Coat Weight"].default_value = 0.25
    b.inputs["Coat Roughness"].default_value = 0.35
    b.inputs["Sheen Weight"].default_value = 0.15
    # lenticels: tiny pale dots as a bump
    v = nt.nodes.new("ShaderNodeTexVoronoi")
    v.inputs["Scale"].default_value = 220
    nt.links.new(tc.outputs["Object"], v.inputs["Vector"])
    lm = nt.nodes.new("ShaderNodeMapRange")
    lm.inputs["From Min"].default_value = 0.0
    lm.inputs["From Max"].default_value = 0.12
    nt.links.new(v.outputs["Distance"], lm.inputs["Value"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.12
    bp.inputs["Distance"].default_value = 0.0005
    nt.links.new(lm.outputs["Result"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def strawberry_mat():
    m, nt, b = node_mat("strawberry")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = hexc("#8e0a10")
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[1].color = hexc("#d8503a")
    zz = nt.nodes.new("ShaderNodeMapRange")
    zz.inputs["From Min"].default_value = 0.012
    zz.inputs["From Max"].default_value = 0.03
    nt.links.new(sep.outputs["Z"], zz.inputs["Value"])
    nt.links.new(zz.outputs["Result"], ramp.inputs["Fac"])
    hs = nt.nodes.new("ShaderNodeHueSaturation")
    vr = nt.nodes.new("ShaderNodeMapRange")
    vr.inputs["To Min"].default_value = 0.7
    vr.inputs["To Max"].default_value = 1.15
    nt.links.new(oi.outputs["Random"], vr.inputs["Value"])
    nt.links.new(vr.outputs["Result"], hs.inputs["Value"])
    nt.links.new(ramp.outputs["Color"], hs.inputs["Color"])
    # achenes: little seeds in pits
    v = nt.nodes.new("ShaderNodeTexVoronoi")
    v.inputs["Scale"].default_value = 340
    nt.links.new(tc.outputs["Object"], v.inputs["Vector"])
    sm = nt.nodes.new("ShaderNodeMapRange")
    sm.inputs["From Min"].default_value = 0.0
    sm.inputs["From Max"].default_value = 0.18
    sm.inputs["To Min"].default_value = 1.0
    sm.inputs["To Max"].default_value = 0.0
    nt.links.new(v.outputs["Distance"], sm.inputs["Value"])
    seed = nt.nodes.new("ShaderNodeMix")
    seed.data_type = "RGBA"
    nt.links.new(sm.outputs["Result"], seed.inputs[0])
    nt.links.new(hs.outputs["Color"], seed.inputs[6])
    seed.inputs[7].default_value = hexc("#d9b44a")
    nt.links.new(seed.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.28
    b.inputs["Subsurface Weight"].default_value = 0.3
    b.inputs["Subsurface Radius"].default_value = (0.006, 0.002, 0.001)
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.5
    bp.inputs["Distance"].default_value = 0.0006
    nt.links.new(v.outputs["Distance"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


FLOOR = concrete_floor()
STEEL = grime_mat("steel_paint", "#5f6a63", "#3a2f26", (0.45, 0.85), 0.3, 1.2, 0.2)
ROOF = roof_sheet_mat()
SKY_SHEET = skylight_mat()
BATTEN = grime_mat("batten", "#d9d8d0", "#8e8a7c", (0.35, 0.6), 0.1, 6, 0.0)
TUBE = emission("tube", "#eef6ff", 32)
CRATE_WOOD = wood_mat("crate_wood", "#dcc199", "#b39370")
PALLET_WOOD = wood_mat("pallet_wood", "#a78c66", "#6c5a42")
MANGO = mango_mat()
STRAW = grime_mat("straw", "#d8bf7a", "#9a7f44", (0.55, 0.8), 0.0, 20, 0.0)
STRAWBERRY = strawberry_mat()
CALYX = principled("calyx", "#3f6a22", rough=0.5)
CAB_PAINT = grime_mat("cab_paint", "#5d8db3", "#334453", (0.3, 0.75), 0.15, 2.5, 0.08, split=(1.55, "#f2ecd8"))
BED_PAINT = grime_mat("bed_paint", "#c99a2e", "#5c4426", (0.4, 0.85), 0.1, 2.0, 0.1)
CHASSIS = grime_mat("chassis", "#1e1e1c", "#3b2d22", (0.5, 0.85), 0.4, 3, 0.1)
TYRE = grime_mat("tyre", "#1c1c1c", "#4a4136", (0.6, 0.9), 0.0, 4, 0.4)
RIM = grime_mat("rim", "#c9c6bd", "#4a3a2a", (0.35, 0.7), 0.6, 5, 0.05)
CHROME = principled("chrome", "#c8c8c8", rough=0.18, metal=1.0)
GLASS = glass_mat("windscreen", "#8d9a96", 0.03)
HEADLAMP = principled("headlamp", "#e8e6df", rough=0.05, metal=0.2)
TAIL = principled("tail_lens", "#8a0d0a", rough=0.2, **{"Emission Color": hexc("#ff2010"), "Emission Strength": 0.0})
RUBBER = principled("rubber", "#121212", rough=0.7)
TARP = grime_mat("tarp", "#2b5fa8", "#22324a", (0.35, 0.6), 0.0, 3, 0.2)
PLATE = principled("plate", "#f1c40f", rough=0.35)
INK = principled("plate_ink", "#111111", rough=0.4)
SEAT = principled("seat", "#2b2622", rough=0.6)


# ── the shed ─────────────────────────────────────────────────────────────
_before_shed = set(bpy.data.objects)
XOFF = 20.1  # the shed's centre line; its open left side is at x = XOFF - SX
SX = 21.0  # half width
Y0, Y1 = -24.0, 88.0
EAVE, RIDGE = 8.5, 11.5
BAYS = list(range(int(Y0), int(Y1) + 1, 8))


def roof_z(x):
    return EAVE + (RIDGE - EAVE) * (1 - abs(x) / SX)


def i_beam(name, a, b, depth=0.4, flange=0.2, t=0.016, mat=STEEL):
    """An I-section from point a to b (depth in the local x of the member)."""
    a, b = Vector(a), Vector(b)
    d = b - a
    L = d.length
    bm = bmesh.new()
    bm_box(bm, (depth, t, L), (0, 0, L / 2))
    bm_box(bm, (t * 1.2, flange, L), (depth / 2, 0, L / 2))
    bm_box(bm, (t * 1.2, flange, L), (-depth / 2, 0, L / 2))
    o = mesh_obj(name, bm, mat)
    o.location = a
    o.rotation_euler = d.to_track_quat("Z", "X").to_euler()
    return o


def tube_between(name, a, b, r, mat, seg=10):
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=d.length)
    o = mesh_obj(name, bm, mat)
    o.location = (a + b) / 2
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return o


truss_parts = []
for y in BAYS:
    for sx in (-1, 1):
        truss_parts.append(i_beam(f"col_{y}_{sx}", (sx * SX, y, 0), (sx * SX, y, EAVE + 0.2), 0.45, 0.25))
        # concrete pedestal
        box(f"ped_{y}_{sx}", (0.7, 0.7, 0.5), (sx * SX, y, 0.25), grime_mat(f"ped_{y}{sx}", "#8f8a80", "#4d463c", (0.7, 0.95), 0, 2, 0.2), bevel=0.02)
    # truss: bottom chord, top chords, verticals and diagonals
    truss_parts.append(tube_between(f"bc_{y}", (-SX, y, EAVE), (SX, y, EAVE), 0.07, STEEL))
    for sx in (-1, 1):
        truss_parts.append(tube_between(f"tc_{y}_{sx}", (sx * SX, y, EAVE), (0, y, RIDGE), 0.08, STEEL))
    n = 14
    for i in range(1, n):
        x = -SX + i * 2 * SX / n
        truss_parts.append(tube_between(f"v_{y}_{i}", (x, y, EAVE), (x, y, roof_z(x)), 0.04, STEEL, 8))
        xn = -SX + (i + (1 if x < 0 else -1)) * 2 * SX / n
        truss_parts.append(tube_between(f"d_{y}_{i}", (x, y, EAVE), (xn, y, roof_z(xn)), 0.035, STEEL, 8))
# purlins and eave beams along the shed
for k in range(-10, 11):
    x = k * SX / 10
    truss_parts.append(box(f"purlin_{k}", (0.08, Y1 - Y0, 0.16), (x, (Y0 + Y1) / 2, roof_z(x) + 0.08), STEEL))
for sx in (-1, 1):
    truss_parts.append(box(f"eave_{sx}", (0.3, Y1 - Y0, 0.45), (sx * SX, (Y0 + Y1) / 2, EAVE + 0.1), STEEL))
join_tgt = truss_parts


def join(name, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = name
    return j


frame = join("frame", truss_parts)

# corrugated roof sheets: real geometry, 0.2 m pitch, with skylight strips
for sx in (-1, 1):
    bm = bmesh.new()
    pitch = 0.2
    nseg = int(SX / pitch * 4)
    sky_mi = []
    rows = []
    for i in range(nseg + 1):
        u = i / nseg * (SX + 0.6)
        x = sx * u
        z = roof_z(min(u, SX)) - (u - SX) * 0.14 if u > SX else roof_z(u)
        z += 0.018 * math.sin(i * 2 * math.pi / 4) + 0.24
        rows.append((bm.verts.new((x, Y0 - 0.5, z)), bm.verts.new((x, Y1 + 0.5, z))))
    for i in range(nseg):
        f = bm.faces.new((rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]))
        u = i / nseg * (SX + 0.6)
        f.material_index = 1 if (int(u / 1.0) % 5 == 2 and u < SX - 1) else 0
    o = mesh_obj(f"roof_{sx}", bm, [ROOF, SKY_SHEET])
    for p in o.data.polygons:
        p.use_smooth = True
# gable cladding at the far end, above eave height
bm = bmesh.new()
vs = [bm.verts.new((-SX, Y1 + 0.3, EAVE)), bm.verts.new((SX, Y1 + 0.3, EAVE)), bm.verts.new((0, Y1 + 0.3, RIDGE + 0.3))]
bm.faces.new(vs)
mesh_obj("gable", bm, ROOF)

# floor
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 30, 0))
fl = bpy.context.object
fl.name = "floor"
fl.scale = (400, 400, 1)
fl.data.materials.append(FLOOR)
# raised loading platforms along the far right side, with dark trader stalls
box("platform", (6.0, 70, 0.9), (SX - 5.5, 34, 0.45), grime_mat("platform", "#86817a", "#3f3a33", (0.6, 0.9), 0, 1.5, 0.2), bevel=0.03)
box("platform_edge", (0.12, 70, 0.9), (SX - 8.5, 34, 0.45), grime_mat("edge", "#b4a46a", "#5a4e32", (0.5, 0.8), 0.3, 3, 0.1))
# ── tube lights hanging from the trusses ────────────────────────────────
tubes = []
for y in BAYS[1:-1]:
    for x in (-13.5, -5.0, 5.0, 13.5):
        if random.random() < 0.08:
            continue
        hz = 6.4
        bt = box(f"batten_{x}_{y}", (0.07, 1.24, 0.06), (x, y + 2.0, hz), BATTEN, bevel=0.005)
        t = cyl(f"tube_{x}_{y}", 0.014, 0.014, 1.2, (x, y + 2.0, hz - 0.045), TUBE, 10)
        t.rotation_euler = (math.radians(90), 0, 0)
        for dy in (-0.5, 0.5):
            tube_between(f"rod_{x}_{y}_{dy}", (x, y + 2.0 + dy, hz + 0.03), (x, y + 2.0 + dy, EAVE), 0.004, STEEL, 6)
        a = light("AREA", (x, y + 2.0, hz - 0.08), 95, (0.9, 0.96, 1.0), size=0.06, rot=(0, 0, 0), shape="RECTANGLE")
        a.data.size_y = 1.2

for o in set(bpy.data.objects) - _before_shed:
    if o.parent is None and o.name != "floor":
        o.location.x += XOFF

# ── the tempo (Tata 407 feel) ────────────────────────────────────────────
TRUCK = Vector(tuple(float(v) for v in __import__("os").environ.get("TRUCK", "2.2,19.5,0").split(",")))
truck = bpy.data.objects.new("tempo", None)
coll.objects.link(truck)
TW = 1.95  # width
CR = (0.56, 0.38, 0.27)  # mango crate outer size
BED_Z = 1.02
BED_L = 3.3
CAB_L = 1.75


def tp(o):
    o.parent = truck
    return o


def wheel(name, x, y, dual=False):
    r = 0.36
    for k, dx in enumerate((0.0, 0.24) if dual else (0.0,)):
        xx = x + (dx if x > 0 else -dx)
        t = tp(cyl(f"{name}_tyre{k}", r, r, 0.21, (xx, y, r), TYRE, 40))
        t.rotation_euler = (0, math.radians(90), 0)
        bv = t.modifiers.new("bevel", "BEVEL")
        bv.width = 0.05
        bv.segments = 4
        rim = tp(cyl(f"{name}_rim{k}", 0.2, 0.2, 0.215, (xx, y, r), RIM, 32))
        rim.rotation_euler = (0, math.radians(90), 0)
    hub = tp(cyl(f"{name}_hub", 0.07, 0.07, 0.24, (x + (0.01 if x > 0 else -0.01), y, r), CHROME, 16))
    hub.rotation_euler = (0, math.radians(90), 0)


# chassis rails
for sx in (-0.45, 0.45):
    tp(box(f"rail_{sx}", (0.08, 5.2, 0.2), (sx, 2.4, 0.62), CHASSIS))
# wheels: front under the cab, rear duals under the bed
wheel("wf_l", -0.82, 4.15)
wheel("wf_r", 0.82, 4.15)
wheel("wr_l", -0.72, 0.85, dual=True)
wheel("wr_r", 0.72, 0.85, dual=True)
# rear axle and diff
ax = tp(cyl("axle", 0.05, 0.05, 1.5, (0, 0.85, 0.36), CHASSIS, 12))
ax.rotation_euler = (0, math.radians(90), 0)
tp(cyl("diff", 0.16, 0.16, 0.25, (0, 0.85, 0.36), CHASSIS, 20)).rotation_euler = (math.radians(90), 0, 0)
# cargo bed: floor, drop sides with ribs, headboard, open tailgate hanging down
bed_y0 = -0.75
bed_y1 = bed_y0 + BED_L
tp(box("bed_floor", (TW, BED_L, 0.08), (0, (bed_y0 + bed_y1) / 2, BED_Z - 0.04), PALLET_WOOD, bevel=0.01))
tp(box("bed_sill", (TW + 0.04, BED_L, 0.12), (0, (bed_y0 + bed_y1) / 2, BED_Z - 0.12), BED_PAINT, bevel=0.01))
for sx in (-1, 1):
    tp(box(f"side_{sx}", (0.04, BED_L, 0.6), (sx * (TW / 2 - 0.02), (bed_y0 + bed_y1) / 2, BED_Z + 0.3), BED_PAINT, bevel=0.008))
    for zr in (0.12, 0.3, 0.48):
        tp(box(f"rib_{sx}_{zr}", (0.035, BED_L - 0.04, 0.035), (sx * (TW / 2 + 0.005), (bed_y0 + bed_y1) / 2, BED_Z + zr), BED_PAINT, bevel=0.006))
    for yp in (bed_y0 + 0.03, bed_y0 + BED_L / 2, bed_y1 - 0.03):
        tp(box(f"stake_{sx}_{yp}", (0.07, 0.07, 0.66), (sx * (TW / 2 + 0.01), yp, BED_Z + 0.31), CHASSIS, bevel=0.008))
tp(box("headboard", (TW, 0.05, 1.25), (0, bed_y1 - 0.02, BED_Z + 0.62), BED_PAINT, bevel=0.01))
for k in range(5):
    tp(box(f"hb_bar_{k}", (0.03, 0.03, 0.5), (-0.8 + k * 0.4, bed_y1 + 0.02, BED_Z + 1.05), CHASSIS))
gate = tp(box("tailgate", (TW - 0.06, 0.04, 0.58), (0, bed_y0 - 0.03, BED_Z - 0.3), BED_PAINT, bevel=0.008))
for zr in (-0.12, -0.3, -0.48):
    tp(box(f"gate_rib_{zr}", (TW - 0.1, 0.035, 0.035), (0, bed_y0 - 0.06, BED_Z + zr), BED_PAINT, bevel=0.006))
# tail lights, reflectors, mud flaps, number plate on the gate
for sx in (-1, 1):
    tp(box(f"tail_{sx}", (0.16, 0.05, 0.1), (sx * 0.78, bed_y0 - 0.08, 0.86), TAIL, bevel=0.01))
    tp(box(f"flap_{sx}", (0.42, 0.012, 0.42), (sx * 0.72, bed_y0 + 0.25, 0.3), RUBBER))
tp(box("plate", (0.5, 0.012, 0.12), (0, bed_y0 - 0.06, BED_Z - 0.38), PLATE, bevel=0.004))
bpy.ops.object.text_add(location=(0, 0, 0))
pt = bpy.context.object
pt.name = "plate_text"
pt.data.body = "MH 43 E 4071"
fp = Path("/System/Library/Fonts/Supplemental/Arial Bold.ttf")
if fp.exists():
    pt.data.font = bpy.data.fonts.load(str(fp))
pt.data.size = 0.075
pt.data.align_x = "CENTER"
pt.data.align_y = "CENTER"
pt.data.materials.append(INK)
pt.parent = truck
# rear face looks toward -y: text must read correctly from -y
pt.rotation_euler = (math.radians(90), 0, 0)
pt.location = (0, bed_y0 - 0.067, BED_Z - 0.38)

# cab: body with a raked windscreen, doors, roof, bumper, lamps, grille
cy0 = bed_y1 + 0.08
cy1 = cy0 + CAB_L
bm = bmesh.new()
# profile in (y, z), extruded across x
prof = [(cy0, 0.78), (cy1, 0.78), (cy1 + 0.02, 1.35), (cy1 - 0.28, 2.3), (cy0 + 0.05, 2.36), (cy0, 2.3)]
vl = [bm.verts.new((-TW / 2, y, z)) for y, z in prof]
vr = [bm.verts.new((TW / 2, y, z)) for y, z in prof]
bm.faces.new(vl[::-1])
bm.faces.new(vr)
for i in range(len(prof)):
    j = (i + 1) % len(prof)
    bm.faces.new((vl[i], vl[j], vr[j], vr[i]))
cab = tp(mesh_obj("cab", bm, CAB_PAINT))
bv = cab.modifiers.new("bevel", "BEVEL")
bv.width = 0.06
bv.segments = 4
bv.limit_method = "ANGLE"
# windscreen and side windows (glass set slightly proud, rubber frame)
ws_a = Vector((0, cy1 + 0.0, 1.42))
ws_b = Vector((0, cy1 - 0.25, 2.22))
wsd = ws_b - ws_a
ws = tp(box("windscreen", (TW - 0.22, 0.012, wsd.length), ((ws_a + ws_b) / 2 + Vector((0, 0.035, 0))), GLASS))
ws.rotation_euler = (math.atan2(-wsd.y, wsd.z), 0, 0)
wsf = tp(box("ws_frame", (TW - 0.16, 0.01, wsd.length + 0.06), ((ws_a + ws_b) / 2 + Vector((0, 0.028, 0))), RUBBER))
wsf.rotation_euler = ws.rotation_euler
tp(box("ws_divider", (0.04, 0.02, wsd.length), ((ws_a + ws_b) / 2 + Vector((0, 0.045, 0))), RUBBER)).rotation_euler = ws.rotation_euler
for sx in (-1, 1):
    tp(box(f"sidewin_{sx}", (0.012, 0.95, 0.62), (sx * (TW / 2 + 0.005), cy0 + 0.75, 1.88), GLASS))
    tp(box(f"door_seam_{sx}", (0.006, 0.01, 1.1), (sx * (TW / 2 + 0.004), cy0 + 0.22, 1.25), RUBBER))
    tp(box(f"handle_{sx}", (0.02, 0.16, 0.03), (sx * (TW / 2 + 0.015), cy0 + 0.4, 1.45), CHROME, bevel=0.005))
    # mirror on a bent arm
    tp(box(f"mirror_arm_{sx}", (0.3, 0.02, 0.02), (sx * (TW / 2 + 0.15), cy1 - 0.15, 1.95), CHROME))
    tp(box(f"mirror_{sx}", (0.04, 0.16, 0.26), (sx * (TW / 2 + 0.3), cy1 - 0.15, 1.85), RUBBER, bevel=0.01))
    # wheel arches / mudguards
    tp(box(f"guard_{sx}", (0.3, 0.95, 0.05), (sx * 0.82, 4.15, 0.83), CHASSIS, bevel=0.01))
    # step
    tp(box(f"step_{sx}", (0.18, 0.4, 0.03), (sx * (TW / 2 - 0.05), cy0 + 0.3, 0.6), CHASSIS))
# interior: seat back and dashboard silhouettes behind the glass
tp(box("seat_back", (TW - 0.3, 0.12, 0.7), (0, cy0 + 0.25, 1.4), SEAT))
tp(box("dash", (TW - 0.2, 0.4, 0.25), (0, cy1 - 0.3, 1.35), SEAT))
st = tp(cyl("steering", 0.2, 0.2, 0.03, (-0.45, cy1 - 0.55, 1.6), RUBBER, 24))
st.rotation_euler = (math.radians(50), 0, 0)
# front: bumper, grille, round headlamps
tp(box("bumper", (TW + 0.08, 0.14, 0.2), (0, cy1 + 0.09, 0.82), CHASSIS, bevel=0.02))
tp(box("grille", (1.0, 0.03, 0.3), (0, cy1 + 0.025, 1.12), RUBBER, bevel=0.01))
for sx in (-1, 1):
    hl = tp(cyl(f"headlamp_{sx}", 0.09, 0.09, 0.05, (sx * 0.72, cy1 + 0.03, 1.12), HEADLAMP, 32))
    hl.rotation_euler = (math.radians(90), 0, 0)
    ind = tp(box(f"indicator_{sx}", (0.1, 0.03, 0.06), (sx * 0.72, cy1 + 0.02, 0.97), principled(f"amber{sx}", "#d98a1a", rough=0.2)))
# roof carrier rails (common on these tempos)
for sx in (-0.85, 0.85):
    tp(box(f"carrier_{sx}", (0.03, 1.2, 0.03), (sx, cy0 + 0.6, 2.46), CHASSIS))
for yy in (cy0 + 0.1, cy0 + 1.1):
    tp(box(f"carrier_x_{yy}", (1.7, 0.03, 0.03), (0, yy, 2.46), CHASSIS))
    tp(box(f"carrier_post_{yy}", (0.03, 0.03, 0.1), (0, yy, 2.4), CHASSIS))

# tarpaulin: pulled forward over the front of the load, rolled at its edge
TARP_Y0 = bed_y0 + 0.25 + 4 * (CR[1] + 0.01) - 0.2
load_top = BED_Z + 3 * CR[2]
bm = bmesh.new()
nx, ny = 48, 30
grid = []
for j in range(ny + 1):
    row = []
    for i in range(nx + 1):
        u = i / nx
        x = -TW / 2 - 0.12 + u * (TW + 0.24)
        y = TARP_Y0 + (bed_y1 + 0.03 - TARP_Y0) * j / ny
        ax_ = abs(x)
        if ax_ < TW / 2 - 0.1:
            z = load_top + 0.012 + 0.02 * math.sin(i * 0.9 + j * 0.4)
        else:
            k = min(1.0, (ax_ - (TW / 2 - 0.1)) / 0.22)
            z = load_top + 0.012 - k * k * 0.5 - (0.35 if ax_ > TW / 2 + 0.06 else 0)
            x = math.copysign(min(ax_, TW / 2 + 0.07), x)
        row.append(bm.verts.new((x, y, z)))
    grid.append(row)
for j in range(ny):
    for i in range(nx):
        bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
tarp = mesh_obj("tarp", bm, TARP, truck)
ttex = bpy.data.textures.new("tarp_folds", "CLOUDS")
ttex.noise_scale = 0.12
td = tarp.modifiers.new("folds", "DISPLACE")
td.texture = ttex
td.strength = 0.035
td.texture_coords = "LOCAL"
ss = tarp.modifiers.new("sub", "SUBSURF")
ss.levels = ss.render_levels = 1
for p in tarp.data.polygons:
    p.use_smooth = True
# the roll at the pulled-back edge, lumpy, with ropes hanging off the side
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.11, radius2=0.11, depth=TW + 0.1)
roll = mesh_obj("tarp_roll", bm, TARP, truck)
roll.location = (0, TARP_Y0 - 0.02, load_top + 0.1)
roll.rotation_euler = (0, math.radians(90), 0)
rs = roll.modifiers.new("sub", "SUBSURF")
rs.levels = rs.render_levels = 2
rtex = bpy.data.textures.new("roll_t", "CLOUDS")
rtex.noise_scale = 0.08
rd = roll.modifiers.new("lumps", "DISPLACE")
rd.texture = rtex
rd.strength = 0.06
for p in roll.data.polygons:
    p.use_smooth = True
ROPE = grime_mat("rope", "#c9b98d", "#6d5f42", (0.7, 0.9), 0, 10, 0.3)
for sx in (-1, 1):
    for yy in (TARP_Y0 + 0.4, bed_y1 - 0.3):
        bpy.ops.curve.primitive_bezier_curve_add(location=(0, 0, 0))
        cv = bpy.context.object
        cv.name = "rope"
        pts = cv.data.splines[0].bezier_points
        pts[0].co = (sx * (TW / 2 + 0.07), yy, load_top - 0.35)
        pts[0].handle_left = pts[0].co
        pts[0].handle_right = (sx * (TW / 2 + 0.12), yy, load_top - 0.7)
        pts[1].co = (sx * (TW / 2 + 0.05), yy + 0.12, BED_Z - 0.05)
        pts[1].handle_left = (sx * (TW / 2 + 0.1), yy + 0.1, BED_Z + 0.2)
        pts[1].handle_right = pts[1].co
        cv.data.bevel_depth = 0.006
        cv.data.materials.append(ROPE)
        cv.parent = truck

truck.location = TRUCK
truck.rotation_euler = (0, 0, math.radians(float(__import__("os").environ.get("TRUCK_ROT", "-148"))))

# ── crates and fruit ─────────────────────────────────────────────────────


def crate_mesh():
    """Slatted pine fruit crate: three slats a side, corner posts, slatted base."""
    bm = bmesh.new()
    lx, ly, lz = CR
    t = 0.012
    for sz, hz in ((0.025, 0.062), (0.11, 0.062), (0.198, 0.062)):
        z = sz + hz / 2
        bm_box(bm, (lx, t, hz), (0, -ly / 2 + t / 2, z))
        bm_box(bm, (lx, t, hz), (0, ly / 2 - t / 2, z))
        bm_box(bm, (t, ly - 2 * t, hz), (-lx / 2 + t / 2, 0, z))
        bm_box(bm, (t, ly - 2 * t, hz), (lx / 2 - t / 2, 0, z))
    for sx in (-1, 1):
        for sy in (-1, 1):
            bm_box(bm, (0.03, 0.03, lz), (sx * (lx / 2 - 0.022), sy * (ly / 2 - 0.022), lz / 2))
    for k in range(4):
        bm_box(bm, (lx - 0.02, 0.07, 0.012), (0, -ly / 2 + 0.05 + k * 0.093, 0.012))
    me = bpy.data.meshes.new("crate")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(CRATE_WOOD)
    return me


CRATE = crate_mesh()


def mango_mesh(seed):
    rnd = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=1.0)
    a, b, c = 0.058 * rnd.uniform(0.92, 1.08), 0.044 * rnd.uniform(0.92, 1.06), 0.041 * rnd.uniform(0.92, 1.06)
    for v in bm.verts:
        x, y, z = v.co
        # kidney shape: fuller shoulder, a beak at the far end
        xx = x * a * (1 + 0.12 * y)
        yy = y * b * (1 + 0.08 * x) + 0.008 * (x * x) - 0.004
        zz = z * c
        if x > 0.6:
            yy -= 0.01 * (x - 0.6) * 2.5
        v.co = Vector((xx, yy, zz))
    me = bpy.data.meshes.new(f"mango_{seed}")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(MANGO)
    return me


MANGOES = [mango_mesh(s) for s in range(6)]


def straw_pieces():
    col = bpy.data.collections.new("straw_src")
    for k in range(5):
        bm = bmesh.new()
        L = 0.04 + 0.025 * k
        n = 6
        prev = None
        bend = random.uniform(-0.02, 0.02)
        for i in range(n + 1):
            t = i / n
            p = Vector((t * L - L / 2, bend * math.sin(t * math.pi), 0.002))
            w = 0.0011
            vv = (bm.verts.new(p + Vector((0, -w, 0))), bm.verts.new(p + Vector((0, w, 0))))
            if prev:
                bm.faces.new((prev[0], prev[1], vv[1], vv[0]))
            prev = vv
        me = bpy.data.meshes.new(f"straw_{k}")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(STRAW)
        o = bpy.data.objects.new(f"straw_{k}", me)
        col.objects.link(o)
    return col


STRAW_COL = straw_pieces()


def straw_patch(name, size, loc, density, rot=0.0, parent=None):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0] * 2, v.co.y * size[1] * 2, 0))
    o = mesh_obj(name, bm, STRAW, parent)
    o.location = loc
    o.rotation_euler = (0, 0, rot)
    scatter(o, STRAW_COL, density, 0.8, 1.3, seed=len(name) * 7 + int(loc[0] * 10), tilt=0.25, keep_base=False)
    return o


def mango_crate(loc, rot=0.0, full=True, parent=None, seed=0, packed=True):
    rnd = random.Random(seed)
    o = bpy.data.objects.new("crate", CRATE)
    link(o, parent)
    o.location = loc
    o.rotation_euler = (0, 0, rot)
    if packed:
        # fruit packed below, seen through the slat gaps
        for i in range(4):
            for j in range(3):
                m = bpy.data.objects.new("mango_in", rnd.choice(MANGOES))
                link(m, o)
                m.location = (-CR[0] / 2 + 0.075 + i * (CR[0] - 0.15) / 3, -CR[1] / 2 + 0.07 + j * (CR[1] - 0.14) / 2, 0.075)
                m.rotation_euler = (0, 0, rnd.uniform(0, 6.28))
        box(f"cpack_{seed}", (CR[0] - 0.04, CR[1] - 0.04, 0.012), (0, 0, 0.13), STRAW, parent=o)
    if full:
        # straw bed just under the rim, then a layer of mangoes nestled in
        straw_patch(f"cstraw_{seed}", (CR[0] - 0.03, CR[1] - 0.03), (0, 0, CR[2] - 0.055), 2600, parent=o)
        box(f"cfill_{seed}", (CR[0] - 0.03, CR[1] - 0.03, 0.01), (0, 0, CR[2] - 0.065), STRAW, parent=o)
        nx, ny = 4, 3
        for i in range(nx):
            for j in range(ny):
                if rnd.random() < 0.05:
                    continue
                m = bpy.data.objects.new("mango", rnd.choice(MANGOES))
                link(m, o)
                m.location = (-CR[0] / 2 + 0.075 + i * (CR[0] - 0.15) / (nx - 1) + rnd.uniform(-0.012, 0.012),
                              -CR[1] / 2 + 0.07 + j * (CR[1] - 0.14) / (ny - 1) + rnd.uniform(-0.01, 0.01),
                              CR[2] - 0.045 + rnd.uniform(-0.006, 0.008))
                m.rotation_euler = (rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), rnd.uniform(0, 6.28))
    return o


def stack(base, rot, n, seed, top_full=True, jitter=0.012):
    rnd = random.Random(seed)
    for k in range(n):
        p = Vector(base) + Vector((rnd.uniform(-jitter, jitter), rnd.uniform(-jitter, jitter), k * CR[2]))
        mango_crate(p, rot + rnd.uniform(-0.04, 0.04), full=(k == n - 1 and top_full), seed=seed * 10 + k)


# load in the truck bed (local coordinates of the truck): 3 rows across, stacked
for row in range(int(BED_L / CR[1]) - 1):
    for col in range(3):
        y = bed_y0 + 0.25 + row * (CR[1] + 0.01)
        x = -TW / 2 + 0.33 + col * (CR[0] + 0.03)
        h = 3 if row > 2 else (2 if row > 0 else 1)
        for k in range(h):
            c = mango_crate((x, y, BED_Z + k * CR[2]), math.radians(90) * 0 + random.uniform(-0.03, 0.03), full=(k == h - 1), parent=truck, seed=900 + row * 10 + col * 3 + k)

# stacks on the floor beside the tailgate (being loaded), and foreground
for i, (x, y, n, r) in enumerate([
    (4.6, 10.6, 4, 0.1), (5.2, 10.7, 3, 0.05), (4.9, 10.1, 5, -0.08), (5.5, 10.2, 2, 0.3),
    (6.6, 8.6, 4, 0.0), (7.2, 8.7, 5, 0.02), (6.9, 8.1, 3, -0.06), (7.5, 8.1, 4, 0.12),
    (6.0, 7.9, 2, 0.2), (6.6, 7.6, 1, -0.25),
]):
    stack((x, y, 0.0), r, n, 30 + i)
# an empty crate tipped on its side, and a couple of loose mangoes
o = mango_crate((4.9, 9.0, CR[1] / 2), 0.4, full=False, seed=77, packed=False)
o.rotation_euler = (math.radians(90), 0, 0.4)
for k, (x, y) in enumerate([(5.2, 8.6), (4.9, 8.3), (5.5, 9.1)]):
    m = bpy.data.objects.new("loose_mango", MANGOES[k])
    coll.objects.link(m)
    m.location = (x, y, 0.04)
    m.rotation_euler = (random.uniform(-0.2, 0.2), math.radians(90) * random.random(), random.uniform(0, 6))

# wooden pallets under some stacks
def pallet(loc, rot):
    p = bpy.data.objects.new("pallet", None)
    coll.objects.link(p)
    for k in range(7):
        box(f"pal_top_{k}", (1.2, 0.1, 0.02), (0, -0.45 + k * 0.15, 0.13), PALLET_WOOD, parent=p, bevel=0.003)
    for sy in (-0.45, 0, 0.45):
        box(f"pal_block_{sy}", (1.2, 0.1, 0.1), (0, sy, 0.06), PALLET_WOOD, parent=p, bevel=0.003)
    p.location = loc
    p.rotation_euler = (0, 0, rot)
    return p


pallet((7.0, 8.4, 0), 0.05)
for o in list(bpy.data.objects):
    pass

# strawberries: red plastic crates (Poly Haven plastic_crate_03) heaped with fruit
def berry_mesh(seed):
    rnd = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=1.0)
    r = 0.016 * rnd.uniform(0.85, 1.2)
    for v in bm.verts:
        x, y, z = v.co
        k = 0.55 + 0.45 * (z + 1) / 2  # cone toward the tip (z = -1)
        v.co = Vector((x * r * k * 1.05, y * r * k, z * r * 1.25 + r * 1.2))
    me = bpy.data.meshes.new(f"berry_{seed}")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(STRAWBERRY)
    # calyx: a little green star on top
    return me


BERRIES = [berry_mesh(s) for s in range(5)]


def berry_crate(loc, rot, seed):
    root = instance("plastic_crate_03", loc, rot)
    rnd = random.Random(seed)
    # crate inner footprint ~0.46 x 0.24, height 0.266: heap above a fill
    box(f"bfill_{seed}", (0.44, 0.22, 0.01), (loc[0], loc[1], loc[2] + 0.2), principled("berry_fill", "#3a0a0a", rough=0.6), rot=(0, 0, rot))
    ca, sa = math.cos(rot), math.sin(rot)
    for k in range(150):
        lx, ly = rnd.uniform(-0.21, 0.21), rnd.uniform(-0.1, 0.1)
        h = 0.2 + 0.055 * (1 - (lx / 0.24) ** 2) * (1 - (ly / 0.13) ** 2) + rnd.uniform(-0.01, 0.01)
        b = bpy.data.objects.new("berry", rnd.choice(BERRIES))
        coll.objects.link(b)
        b.location = (loc[0] + lx * ca - ly * sa, loc[1] + lx * sa + ly * ca, loc[2] + h)
        b.rotation_euler = (rnd.uniform(1.2, 2.2), rnd.uniform(-0.6, 0.6), rnd.uniform(0, 6.28))
    return root


for i, (x, y, z, r) in enumerate([(3.6, 7.9, 0, 0.15), (4.12, 8.05, 0, 0.1), (3.85, 7.92, 0.266, 0.12), (3.7, 8.35, 0, -0.2), (4.35, 8.5, 0, 0.0)]):
    berry_crate((x, y, z), r, 500 + i)
# empty stacked red crates
for k in range(4):
    instance("plastic_crate_03", (5.0, 13.2, k * 0.25), 0.3 + random.uniform(-0.05, 0.05))
for k in range(3):
    instance("plastic_crate_03", (5.6, 13.5, k * 0.25), -0.2 + random.uniform(-0.05, 0.05))

# hand truck leaning by the stacks, cardboard boxes, a trash bag
ht = instance("hand_truck", (2.3, 11.0, 0), math.radians(150))
for i, (x, y, z, r) in enumerate([(8.4, 11.5, 0, 0.3), (8.6, 11.9, 0.33, 0.6), (8.0, 12.2, 0, -0.2), (7.6, 5.4, 0, 0.9)]):
    instance("cardboard_box_01", (x, y, z), r)
instance("trashbag", (8.9, 10.6, 0), 0.4)
# loose straw and paper on the floor around the loading zone
for i, (x, y, sx, sy) in enumerate([(4.9, 9.6, 1.2, 1.0), (5.6, 8.4, 2.0, 1.2), (6.6, 10.6, 1.5, 1.5), (3.0, 9.0, 1.4, 0.8)]):
    straw_patch(f"floor_straw_{i}", (sx, sy), (x, y, 0.001), 260, rot=random.uniform(0, 3))
# background: more stacks, another tempo-sized dark mass, sacks, along the shed
for i in range(26):
    x = XOFF + random.choice([-14, -11, -6, 4, 9]) + random.uniform(-1.5, 1.5)
    y = random.uniform(20, 75)
    if x < TRUCK.x + 3 and y < 22:
        continue
    for j in range(random.randint(2, 5)):
        stack((x + (j % 3) * 0.6, y + (j // 3) * 0.4, 0), random.uniform(-0.1, 0.1), random.randint(2, 6), 1000 + i * 10 + j, top_full=random.random() < 0.6)

# ── outside: dawn yard, next shed, a few far blocks ─────────────────────
# Vashi's low skyline and trees on the horizon, far beyond the yard
for i in range(70):
    x = random.uniform(-700, 200)
    y = random.uniform(650, 1000)
    h = random.choice([random.uniform(6, 14), random.uniform(14, 30)])
    box(f"skyline_{i}", (random.uniform(20, 60), random.uniform(15, 40), h), (x, y, h / 2), grime_mat(f"sk{i}", "#5d5a62", "#47454d", (0.8, 0.9), 0, 0.05, 0))
for i in range(30):
    instance(random.choice(["island_tree_01", "island_tree_02"]), (random.uniform(-500, -60), random.uniform(150, 330), 0), random.uniform(0, 6), random.uniform(2.0, 3.2))
# the next market shed across the yard to the left
box("next_shed_roof", (40, 110, 0.3), (-42, 40, 9.0), ROOF, rot=(0, math.radians(-8), 0))
for y in range(-24, 90, 8):
    i_beam(f"next_col_{y}", (-23, y, 0), (-23, y, 8.6), 0.45, 0.25)

# ── sky and dawn light ───────────────────────────────────────────────────
world = bpy.data.worlds.new("dawn")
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
    sky.sun_elevation = math.radians(float(os.environ.get("SUN_EL", "-1.0")))
    sky.sun_rotation = math.radians(float(os.environ.get("SUN_ROT", "300")))
    sky.altitude = 20
    sky.air_density = 1.6
    sky.dust_density = 4.0
    sky.ozone_density = 2.0
except AttributeError:
    pass
wnt.links.new(sky.outputs[0], bg.inputs[0])
bg.inputs["Strength"].default_value = float(os.environ.get("SKY", "1.0"))

# morning haze in the shed (dust, moisture from washing down)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 30, 6))
haze = bpy.context.object
haze.name = "haze"
haze.scale = (140, 160, 12)
hm = bpy.data.materials.new("haze")
hm.use_nodes = True
hnt = hm.node_tree
hnt.nodes.clear()
ho = hnt.nodes.new("ShaderNodeOutputMaterial")
hv = hnt.nodes.new("ShaderNodeVolumePrincipled")
hv.inputs["Color"].default_value = hexc("#b8b4c4")
hv.inputs["Density"].default_value = float(os.environ.get("HAZE", "0.008"))
hv.inputs["Anisotropy"].default_value = 0.5
hnt.links.new(hv.outputs[0], ho.inputs["Volume"])
haze.data.materials.append(hm)

# ── camera ───────────────────────────────────────────────────────────────
cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 32
cam_data.sensor_width = 36
cam_data.clip_end = 2000
cam_data.dof.use_dof = True
cam_data.dof.aperture_fstop = 5.6
cam = bpy.data.objects.new("cam", cam_data)
coll.objects.link(cam)
scene.camera = cam
cam.location = (2.3, 5.0, 1.55)
target = Vector((4.3, 14.0, 1.2))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
cam_data.dof.focus_distance = (Vector((3.6, 12.2, 1.3)) - cam.location).length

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
scene.cycles.transparent_max_bounces = 16
scene.cycles.use_light_tree = True
scene.cycles.volume_step_rate = 4.0
scene.render.resolution_x = W
scene.render.resolution_y = H
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
except TypeError:
    pass
scene.view_settings.exposure = float(os.environ.get("EXPO", "0.8"))

add_bloom(1.4, 0.3, 0.5)
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = str(OUT / "apmc.png")
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "apmc.blend"))
bpy.ops.render.render(write_still=True)
print("RENDERED", OUT / "apmc.png", flush=True)
if os.environ.get("NODEPTH"):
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
mr.inputs["From Max"].default_value = 45
mr.inputs["To Min"].default_value = 1
mr.inputs["To Max"].default_value = 0
dn.links.new(cd.outputs["View Distance"], mr.inputs["Value"])
de = dn.nodes.new("ShaderNodeEmission")
dn.links.new(mr.outputs["Result"], de.inputs["Color"])
dn.links.new(de.outputs[0], do.inputs["Surface"])
scene.view_layers[0].material_override = dm
bpy.data.objects["haze"].hide_render = True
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
scene.render.filepath = str(OUT / "apmc_depth.png")
bpy.ops.render.render(write_still=True)
print("DEPTH", OUT / "apmc_depth.png", flush=True)
