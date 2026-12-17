"""Home desk at night in Mumbai: the home plate.

Run headless:
  Blender -b -P assets/blender/scripts/build_home.py -- <out_dir> [samples] [width] [height]

Writes into <out_dir>: home.png (beauty), home_depth.png (normalised depth for
parallax, near = white, half resolution) and home.blend.

A desk by a window on a high floor: our laptop (assets/blender/source/
laptop.blend) open on a dark code editor, an arm desk lamp throwing a warm
pool, a wall shelf with books and a small plant, a speaker, a notebook and
pen, a coffee mug, a floor plant, and the lit city outside (window-lit
towers, red aviation lights, sodium street grid). Real scale in metres.
Props are Poly Haven CC0 models from assets/blender/_cache.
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
OUT = Path(argv[0] if argv else "/tmp/home")
SAMPLES = int(argv[1]) if len(argv) > 1 else 128
W = int(argv[2]) if len(argv) > 2 else 1920
H = int(argv[3]) if len(argv) > 3 else 1080
OUT.mkdir(parents=True, exist_ok=True)
ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "_cache"
random.seed(2026)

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


def plaster_mat(name, color):
    """Matt emulsion paint on plaster: faint roller texture and smudges."""
    m, nt, b = node_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 2.5
    n.inputs["Detail"].default_value = 10
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.3
    ramp.color_ramp.elements[0].color = (0.86, 0.85, 0.83, 1)
    ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"])
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs[0].default_value = 1.0
    mul.inputs[6].default_value = hexc(color)
    nt.links.new(ramp.outputs["Color"], mul.inputs[7])
    nt.links.new(mul.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.88
    n2 = nt.nodes.new("ShaderNodeTexNoise")
    n2.inputs["Scale"].default_value = 180
    n2.inputs["Detail"].default_value = 4
    nt.links.new(tc.outputs["Object"], n2.inputs["Vector"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.08
    nt.links.new(n2.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def wood_mat(name, c1, c2, scale=(1.0, 14.0, 14.0), rough=(0.3, 0.5)):
    """Oiled hardwood: long grain along x, figure, satin sheen that varies."""
    m, nt, b = node_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    wv = nt.nodes.new("ShaderNodeTexWave")
    wv.wave_type = "BANDS"
    wv.bands_direction = "X"
    wv.inputs["Scale"].default_value = 0.9
    wv.inputs["Distortion"].default_value = 7
    wv.inputs["Detail"].default_value = 5
    wv.inputs["Detail Scale"].default_value = 1.4
    # grain runs along x: swap so the bands vary across y
    sw = nt.nodes.new("ShaderNodeMapping")
    sw.inputs["Rotation"].default_value = (0, 0, math.radians(90))
    nt.links.new(mp.outputs[0], sw.inputs["Vector"])
    nt.links.new(sw.outputs[0], wv.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = hexc(c2)
    ramp.color_ramp.elements[1].color = hexc(c1)
    nt.links.new(wv.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 6
    n.inputs["Detail"].default_value = 8
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = rough[0]
    mr.inputs["To Max"].default_value = rough[1]
    nt.links.new(n.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.08
    bp.inputs["Distance"].default_value = 0.001
    nt.links.new(wv.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def code_screen(name):
    """A dark editor: file tree, gutter with line numbers, indented
    syntax-coloured code tokens, tab bar and status bar. Emissive."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes, nt.links
    out = N.new("ShaderNodeOutputMaterial")
    uv = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(uv.outputs["UV"], sep.inputs[0])
    U = sep.outputs["X"]
    V = sep.outputs["Y"]

    def M(op, a, b=None, v=None):
        n = N.new("ShaderNodeMath")
        n.operation = op
        if isinstance(a, (int, float)):
            n.inputs[0].default_value = a
        else:
            L.new(a, n.inputs[0])
        if b is not None:
            if isinstance(b, (int, float)):
                n.inputs[1].default_value = b
            else:
                L.new(b, n.inputs[1])
        return n.outputs[0]

    def between(x, lo, hi):
        return M("MULTIPLY", M("GREATER_THAN", x, lo), M("LESS_THAN", x, hi))

    def rnd2(a, b, seed):
        c = N.new("ShaderNodeCombineXYZ")
        L.new(a, c.inputs["X"])
        L.new(b, c.inputs["Y"])
        c.inputs["Z"].default_value = seed
        w = N.new("ShaderNodeTexWhiteNoise")
        w.noise_dimensions = "3D"
        L.new(c.outputs[0], w.inputs["Vector"])
        return w.outputs["Value"]

    ROWS = 40.0
    TOP, BOT = 0.935, 0.045
    # line index from the top
    vv = M("DIVIDE", M("SUBTRACT", TOP, V), (TOP - BOT) / ROWS)
    row = M("FLOOR", vv)
    rowf = M("FRACT", vv)
    in_rows = between(V, BOT, TOP)
    stroke = between(rowf, 0.3, 0.7)
    # code area: tokens of ~1/60 screen width
    CX0 = 0.245
    tu = M("DIVIDE", M("SUBTRACT", U, CX0), 0.0105)
    col = M("FLOOR", tu)
    colf = M("FRACT", tu)
    # per-line structure: indent (0..3 levels of 4 chars), length, blank lines
    r_ind = rnd2(row, M("MULTIPLY", row, 0.0), 1.0)
    indent = M("MULTIPLY", M("FLOOR", M("MULTIPLY", r_ind, 3.99)), 4.0)
    r_len = rnd2(row, M("MULTIPLY", row, 0.0), 2.0)
    length = M("ADD", M("MULTIPLY", r_len, 46.0), 6.0)
    r_blank = rnd2(row, M("MULTIPLY", row, 0.0), 3.0)
    notblank = M("GREATER_THAN", r_blank, 0.14)
    in_line = M("MULTIPLY", M("GREATER_THAN", col, M("SUBTRACT", indent, 0.5)), M("LESS_THAN", col, M("ADD", indent, length)))
    # words: runs of chars split by spaces (random per char cluster)
    word = M("FLOOR", M("DIVIDE", col, 5.0))
    r_sp = rnd2(M("ADD", col, 0.0), row, 4.0)
    not_space = M("GREATER_THAN", r_sp, 0.16)
    glyph = between(colf, 0.12, 0.88)
    code_mask = M("MULTIPLY", M("MULTIPLY", M("MULTIPLY", in_line, notblank), M("MULTIPLY", not_space, glyph)), M("MULTIPLY", stroke, in_rows))
    code_mask = M("MULTIPLY", code_mask, M("GREATER_THAN", U, CX0))
    r_col = rnd2(word, row, 5.0)
    pal = N.new("ShaderNodeValToRGB")
    pal.color_ramp.interpolation = "CONSTANT"
    els = pal.color_ramp.elements
    els[0].position = 0.0
    els[0].color = hexc("#c8d3f5")  # identifiers
    for pos, c in ((0.38, "#82aaff"), (0.55, "#c099ff"), (0.68, "#ffc777"), (0.8, "#c3e88d"), (0.9, "#ff966c")):
        e = els.new(pos)
        e.color = hexc(c)
    els[-1].position = 0.97
    els[-1].color = hexc("#7a88cf")  # comments
    L.new(r_col, pal.inputs["Fac"])
    # gutter: line numbers (2 glyphs, dim)
    gu = M("DIVIDE", M("SUBTRACT", U, 0.195), 0.0105)
    gmask = M("MULTIPLY", M("MULTIPLY", between(gu, 0.0, 2.0), between(M("FRACT", gu), 0.15, 0.85)), M("MULTIPLY", stroke, in_rows))
    # file tree in the sidebar: short dim lines, a highlighted current file
    su = M("DIVIDE", M("SUBTRACT", U, 0.02), 0.0105)
    r_tl = rnd2(row, M("MULTIPLY", row, 0.0), 7.0)
    t_ind = M("MULTIPLY", M("FLOOR", M("MULTIPLY", r_tl, 2.99)), 1.5)
    t_len = M("ADD", M("MULTIPLY", rnd2(row, M("MULTIPLY", row, 0.0), 8.0), 7.0), 5.0)
    tmask = M("MULTIPLY", M("MULTIPLY", M("GREATER_THAN", su, t_ind), M("LESS_THAN", su, M("ADD", t_ind, t_len))), M("MULTIPLY", between(M("FRACT", su), 0.12, 0.88), M("MULTIPLY", stroke, in_rows)))
    tmask = M("MULTIPLY", tmask, M("LESS_THAN", U, 0.17))
    tmask = M("MULTIPLY", tmask, M("LESS_THAN", row, 26.0))
    # backgrounds
    bgc = N.new("ShaderNodeMix")
    bgc.data_type = "RGBA"
    side = M("LESS_THAN", U, 0.18)
    L.new(side, bgc.inputs[0])
    bgc.inputs[6].default_value = hexc("#1e2030")
    bgc.inputs[7].default_value = hexc("#191a2a")
    cur = M("MULTIPLY", between(row, 10.5, 11.5), M("MULTIPLY", in_rows, M("GREATER_THAN", U, 0.18)))
    curc = N.new("ShaderNodeMix")
    curc.data_type = "RGBA"
    L.new(cur, curc.inputs[0])
    L.new(bgc.outputs[2], curc.inputs[6])
    curc.inputs[7].default_value = hexc("#2a2d45")
    tab = M("GREATER_THAN", V, TOP + 0.01)
    tabc = N.new("ShaderNodeMix")
    tabc.data_type = "RGBA"
    L.new(tab, tabc.inputs[0])
    L.new(curc.outputs[2], tabc.inputs[6])
    tabc.inputs[7].default_value = hexc("#131421")
    act = M("MULTIPLY", tab, between(U, 0.18, 0.33))
    actc = N.new("ShaderNodeMix")
    actc.data_type = "RGBA"
    L.new(act, actc.inputs[0])
    L.new(tabc.outputs[2], actc.inputs[6])
    actc.inputs[7].default_value = hexc("#222436")
    status = M("LESS_THAN", V, 0.03)
    stc = N.new("ShaderNodeMix")
    stc.data_type = "RGBA"
    L.new(status, stc.inputs[0])
    L.new(actc.outputs[2], stc.inputs[6])
    stc.inputs[7].default_value = hexc("#3e68d7")
    # compose: background, then gutter, tree, code
    c1 = N.new("ShaderNodeMix")
    c1.data_type = "RGBA"
    L.new(gmask, c1.inputs[0])
    L.new(stc.outputs[2], c1.inputs[6])
    c1.inputs[7].default_value = hexc("#444a73")
    c2 = N.new("ShaderNodeMix")
    c2.data_type = "RGBA"
    L.new(tmask, c2.inputs[0])
    L.new(c1.outputs[2], c2.inputs[6])
    c2.inputs[7].default_value = hexc("#828bb8")
    c3 = N.new("ShaderNodeMix")
    c3.data_type = "RGBA"
    L.new(code_mask, c3.inputs[0])
    L.new(c2.outputs[2], c3.inputs[6])
    L.new(pal.outputs["Color"], c3.inputs[7])
    em = N.new("ShaderNodeEmission")
    L.new(c3.outputs[2], em.inputs["Color"])
    em.inputs["Strength"].default_value = float(os.environ.get("SCREEN", "3.0"))
    # a glossy coat over the panel so the lamp catches it a little
    gl = N.new("ShaderNodeBsdfGlossy")
    gl.inputs["Roughness"].default_value = 0.12
    gl.inputs["Color"].default_value = (1, 1, 1, 1)
    fr = N.new("ShaderNodeLayerWeight")
    fr.inputs["Blend"].default_value = 0.05
    mx = N.new("ShaderNodeMixShader")
    L.new(fr.outputs["Fresnel"], mx.inputs[0])
    L.new(em.outputs[0], mx.inputs[1])
    L.new(gl.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs[0])
    return m


def window_mat(seed):
    """Tower facade at night: grid of windows, some lit warm, some cool."""
    m = bpy.data.materials.new(f"facade_{seed}")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tc = nt.nodes.new("ShaderNodeTexCoord")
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

    hsum = mathn("ADD", sep.outputs["X"], sep.outputs["Y"])
    col = mathn("DIVIDE", hsum.outputs[0], v=3.0)
    row = mathn("DIVIDE", sep.outputs["Z"], v=3.1)
    colf = mathn("FRACT", col.outputs[0])
    rowf = mathn("FRACT", row.outputs[0])

    def band(x, lo, hi):
        a = mathn("GREATER_THAN", x, v=lo)
        b = mathn("LESS_THAN", x, v=hi)
        return mathn("MULTIPLY", a.outputs[0], b.outputs[0])

    win = mathn("MULTIPLY", band(colf.outputs[0], 0.12, 0.88).outputs[0], band(rowf.outputs[0], 0.3, 0.78).outputs[0])
    cfl = mathn("FLOOR", col.outputs[0])
    rfl = mathn("FLOOR", row.outputs[0])
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(cfl.outputs[0], comb.inputs["X"])
    nt.links.new(rfl.outputs[0], comb.inputs["Y"])
    comb.inputs["Z"].default_value = seed
    wn = nt.nodes.new("ShaderNodeTexWhiteNoise")
    wn.noise_dimensions = "3D"
    nt.links.new(comb.outputs[0], wn.inputs["Vector"])
    lit = mathn("GREATER_THAN", wn.outputs["Value"], v=float(os.environ.get("LIT", "0.83")))
    litwin = mathn("MULTIPLY", win.outputs[0], lit.outputs[0])
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    gsep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["Normal"], gsep.inputs[0])
    side = mathn("LESS_THAN", gsep.outputs["Z"], v=0.5)
    litwin = mathn("MULTIPLY", litwin.outputs[0], side.outputs[0])
    tint = nt.nodes.new("ShaderNodeValToRGB")
    tint.color_ramp.interpolation = "CONSTANT"
    tint.color_ramp.elements[0].color = hexc("#ffb15c")
    tint.color_ramp.elements[1].color = hexc("#d8e4ff")
    tint.color_ramp.elements[1].position = 0.82
    e = tint.color_ramp.elements.new(0.7)
    e.color = hexc("#fff0d6")
    nt.links.new(wn.outputs["Value"], tint.inputs["Fac"])
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(tint.outputs["Color"], em.inputs["Color"])
    # brightness varies window to window (curtains, lamps vs tubes)
    br = mathn("MULTIPLY", wn.outputs["Value"], v=3.4)
    strength = mathn("MULTIPLY", litwin.outputs[0], br.outputs[0])
    nt.links.new(strength.outputs[0], em.inputs["Strength"])
    wall = nt.nodes.new("ShaderNodeBsdfPrincipled")
    wall.inputs["Base Color"].default_value = hexc(random.choice(["#1c1d20", "#211f1d", "#18191c", "#242220"]))
    wall.inputs["Roughness"].default_value = 0.8
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(wall.outputs[0], add.inputs[0])
    nt.links.new(em.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs[0])
    return m


def street_grid_mat():
    """The city floor far below: black with a mesh of sodium and LED points."""
    m = bpy.data.materials.new("street_grid")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    v = nt.nodes.new("ShaderNodeTexVoronoi")
    v.inputs["Scale"].default_value = 0.08
    v.feature = "F1"
    nt.links.new(tc.outputs["Object"], v.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = 0.0
    mr.inputs["From Max"].default_value = 0.035
    mr.inputs["To Min"].default_value = 1.0
    mr.inputs["To Max"].default_value = 0.0
    nt.links.new(v.outputs["Distance"], mr.inputs["Value"])
    col = nt.nodes.new("ShaderNodeValToRGB")
    col.color_ramp.elements[0].color = hexc("#ff9a3c")
    col.color_ramp.elements[1].color = hexc("#f4f1ff")
    nt.links.new(v.outputs["Color"], col.inputs["Fac"])
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(col.outputs["Color"], em.inputs["Color"])
    s = nt.nodes.new("ShaderNodeMath")
    s.operation = "MULTIPLY"
    s.inputs[1].default_value = 40.0
    nt.links.new(mr.outputs["Result"], s.inputs[0])
    nt.links.new(s.outputs[0], em.inputs["Strength"])
    df = nt.nodes.new("ShaderNodeBsdfDiffuse")
    df.inputs["Color"].default_value = hexc("#141210")
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(df.outputs[0], add.inputs[0])
    nt.links.new(em.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs[0])
    return m


WALL = plaster_mat("wall", "#d9d2c5")
CEIL = plaster_mat("ceiling", "#e8e4dc")
DESK = wood_mat("walnut", "#6e4a30", "#3e2818")
SHELF = wood_mat("shelf_oak", "#9c7a55", "#6d5238", rough=(0.4, 0.6))
FLOOR_W = wood_mat("floor_wood", "#7a5a3e", "#4b3524", scale=(0.25, 4.0, 4.0), rough=(0.25, 0.45))
METAL_BLK = noisy_rough(principled("powder_black", "#18191a", rough=0.45, metal=0.5), 0.35, 0.6, 30)
ALU_FRAME = noisy_rough(principled("window_alu", "#b8b9b6", rough=0.35, metal=0.9), 0.25, 0.45, 20)
GLASS = glass_mat("window_glass", "#d8dedb", 0.0)
CERAMIC = principled("mug_glaze", "#2c4a52", rough=0.18, **{"Coat Weight": 0.4})
COFFEE = principled("coffee", "#1c0d06", rough=0.08)
FABRIC = principled("speaker_cloth", "#2b2b2d", rough=0.95)
SPEAKER_BODY = principled("speaker_body", "#1c1c1e", rough=0.4)
CURTAIN = principled("curtain", "#5b5f66", rough=0.9, **{"Sheen Weight": 0.4})
SILL = principled("sill_stone", "#c9c4b8", rough=0.35)


# ── room ─────────────────────────────────────────────────────────────────
RZ = 2.85
XL, XR = -1.2, 2.95  # left and right walls
YB = 0.0  # window wall
WX0, WX1, WZ0, WZ1 = 0.85, 2.65, 0.92, 2.42  # window opening
DESK_Z = 0.75

box("floor", (XR - XL, 4.5, 0.02), ((XL + XR) / 2, -2.25, -0.01), FLOOR_W)
box("ceiling", (XR - XL, 4.5, 0.05), ((XL + XR) / 2, -2.25, RZ + 0.025), CEIL)
box("wall_left", (0.12, 4.5, RZ), (XL - 0.06, -2.25, RZ / 2), WALL)
box("wall_right", (0.12, 4.5, RZ), (XR + 0.06, -2.25, RZ / 2), WALL)
box("wall_behind", (XR - XL, 0.12, RZ), ((XL + XR) / 2, -4.5, RZ / 2), WALL)
# window wall in four pieces around the opening (0.23 m thick)
T = 0.23
box("ww_left", (WX0 - XL, T, RZ), ((XL + WX0) / 2, YB + T / 2, RZ / 2), WALL)
box("ww_right", (XR - WX1, T, RZ), ((WX1 + XR) / 2, YB + T / 2, RZ / 2), WALL)
box("ww_below", (WX1 - WX0, T, WZ0), ((WX0 + WX1) / 2, YB + T / 2, WZ0 / 2), WALL)
box("ww_above", (WX1 - WX0, T, RZ - WZ1), ((WX0 + WX1) / 2, YB + T / 2, (RZ + WZ1) / 2), WALL)
box("sill", (WX1 - WX0 + 0.1, T + 0.06, 0.03), ((WX0 + WX1) / 2, YB + T / 2 - 0.03, WZ0 - 0.015), SILL, bevel=0.004)
box("skirting", (XR - XL, 0.015, 0.08), ((XL + XR) / 2, YB - 0.008, 0.04), principled("skirt", "#e8e2d6", rough=0.4))
# sliding aluminium window: outer frame, three sashes, glass
FR = 0.05
for nm, sz, lc in [
    ("fr_b", (WX1 - WX0, 0.1, FR), ((WX0 + WX1) / 2, YB + 0.12, WZ0 + FR / 2)),
    ("fr_t", (WX1 - WX0, 0.1, FR), ((WX0 + WX1) / 2, YB + 0.12, WZ1 - FR / 2)),
    ("fr_l", (FR, 0.1, WZ1 - WZ0), (WX0 + FR / 2, YB + 0.12, (WZ0 + WZ1) / 2)),
    ("fr_r", (FR, 0.1, WZ1 - WZ0), (WX1 - FR / 2, YB + 0.12, (WZ0 + WZ1) / 2)),
]:
    box(nm, sz, lc, ALU_FRAME, bevel=0.004)
ns = 3
sw = (WX1 - WX0) / ns
for i in range(ns):
    x0 = WX0 + i * sw
    yy = YB + 0.1 + (0.035 if i % 2 else 0.0)
    for nm, sz, lc in [
        (f"s{i}_l", (0.04, 0.03, WZ1 - WZ0 - 0.1), (x0 + 0.02 + (0.01 if i else 0.03), yy, (WZ0 + WZ1) / 2)),
        (f"s{i}_r", (0.04, 0.03, WZ1 - WZ0 - 0.1), (x0 + sw - 0.02 - (0.01 if i < ns - 1 else 0.03), yy, (WZ0 + WZ1) / 2)),
        (f"s{i}_b", (sw, 0.03, 0.04), (x0 + sw / 2, yy, WZ0 + FR + 0.02)),
        (f"s{i}_t", (sw, 0.03, 0.04), (x0 + sw / 2, yy, WZ1 - FR - 0.02)),
    ]:
        box(nm, sz, lc, ALU_FRAME, bevel=0.003)
    box(f"glass_{i}", (sw - 0.06, 0.006, WZ1 - WZ0 - 0.16), (x0 + sw / 2, yy, (WZ0 + WZ1) / 2), GLASS)

# curtain bunched at the right of the window: a pleated sheet
bm = bmesh.new()
nx, nz = 60, 24
cw = 0.55
verts = []
for k in range(nz + 1):
    z = 0.02 + k * (RZ - 0.1) / nz
    row = []
    for i in range(nx + 1):
        u = i / nx
        x = WX1 - 0.1 + u * (XR - WX1 + 0.05)
        y = YB - 0.12 - 0.045 * math.sin(u * math.pi * 14) * (0.7 + 0.3 * math.sin(z * 2.1))
        row.append(bm.verts.new((x, y, z)))
    verts.append(row)
for k in range(nz):
    for i in range(nx):
        bm.faces.new((verts[k][i], verts[k][i + 1], verts[k + 1][i + 1], verts[k + 1][i]))
cur = mesh_obj("curtain", bm, CURTAIN)
for p in cur.data.polygons:
    p.use_smooth = True
sol = cur.modifiers.new("thick", "SOLIDIFY")
sol.thickness = 0.003
box("curtain_rail", (WX1 - WX0 + 0.6, 0.03, 0.03), ((WX0 + WX1) / 2 + 0.1, YB - 0.12, RZ - 0.06), METAL_BLK)

# ── desk ─────────────────────────────────────────────────────────────────
DX0, DX1 = -0.45, 2.9
DY0, DY1 = -0.72, -0.04
box("desk_top", (DX1 - DX0, DY1 - DY0, 0.03), ((DX0 + DX1) / 2, (DY0 + DY1) / 2, DESK_Z - 0.015), DESK, bevel=0.003)
for x in (DX0 + 0.05, DX1 - 0.05):
    for y in (DY0 + 0.05, DY1 - 0.05):
        box(f"leg_{x}_{y}", (0.04, 0.04, DESK_Z - 0.03), (x, y, (DESK_Z - 0.03) / 2), METAL_BLK, bevel=0.004)
box("desk_apron", (DX1 - DX0 - 0.1, 0.02, 0.06), ((DX0 + DX1) / 2, DY1 - 0.06, DESK_Z - 0.06), METAL_BLK)

# wall shelf above the left part of the desk, on two brackets
SH_Y0, SH_Y1, SH_Z = -0.66, -0.03, 1.27
box("shelf", (0.24, SH_Y1 - SH_Y0, 0.025), (XR - 0.12, (SH_Y0 + SH_Y1) / 2, SH_Z), SHELF, bevel=0.003)
for y in (SH_Y0 + 0.12, SH_Y1 - 0.12):
    box(f"bracket_{y}", (0.2, 0.02, 0.02), (XR - 0.11, y, SH_Z - 0.025), METAL_BLK)
    box(f"bracket_v_{y}", (0.02, 0.02, 0.15), (XR - 0.01, y, SH_Z - 0.09), METAL_BLK)
books = asset("book_encyclopedia_set_01", (XR - 0.11, SH_Y0 + 0.04, SH_Z + 0.0125), math.radians(90), 1.0)
books.scale = (0.85, 0.85, 0.85)
asset("potted_plant_04", (XR - 0.13, SH_Y1 - 0.12, SH_Z + 0.0125), 0.6, 1.0)
# warm LED strip under the shelf, washing the wall and the desk end
box("led_strip", (0.012, SH_Y1 - SH_Y0 - 0.1, 0.006), (XR - 0.2, (SH_Y0 + SH_Y1) / 2, SH_Z - 0.016), emission("led_strip", "#ffcf8a", 12))
_ls = light("AREA", (XR - 0.2, (SH_Y0 + SH_Y1) / 2, SH_Z - 0.03), float(os.environ.get("STRIP", "6")), (1.0, 0.76, 0.48), size=0.02, rot=(0, math.radians(-25), 0), shape="RECTANGLE")
_ls.data.size_y = SH_Y1 - SH_Y0 - 0.1

# ── laptop ───────────────────────────────────────────────────────────────
LAP = Vector((1.3, -0.4, DESK_Z))
with bpy.data.libraries.load(str(ROOT / "source" / "laptop.blend")) as (src, dst):
    dst.objects = [n for n in src.objects if n in ("Base", "Lid", "Screen")]
lap = bpy.data.objects.new("laptop", None)
coll.objects.link(lap)
for o in dst.objects:
    coll.objects.link(o)
    if o.name.startswith("Screen"):
        o.data.materials.clear()
        o.data.materials.append(code_screen("code"))
    if o.parent is None:
        o.parent = lap
    if o.name.startswith("Lid"):
        o.rotation_euler = (-math.radians(110), 0, 0)
lap.location = LAP
lap.rotation_euler = (0, 0, math.radians(14))
# screen spill onto the desk and the user (cool)
_spill = light("AREA", LAP + Vector((0.0, -0.06, 0.14)), 1.6, (0.62, 0.72, 1.0), size=0.26, rot=(math.radians(-80), 0, math.radians(14)))
_spill.visible_glossy = False
_spill.visible_camera = False

# ── desk lamp (Poly Haven arm lamp) with a warm spot from the shade ─────
LAMP = Vector((2.25, -0.16, DESK_Z))
lamp_rot = math.radians(float(os.environ.get("LROT", "75")))
lamp_root = asset("desk_lamp_arm_01", LAMP, lamp_rot, 1.0)
bpy.context.view_layer.update()
# find the bulb (faces using the lamp's "light" material) and the shade axis
bulb_pts, shade_pts = [], []
for o in lamp_root.children_recursive:
    if o.type != "MESH":
        continue
    mw = o.matrix_world
    for poly in o.data.polygons:
        mname = o.data.materials[poly.material_index].name if o.data.materials else ""
        c = mw @ poly.center
        if "light" in mname:
            bulb_pts.append(c)
        elif c.z > LAMP.z + 0.45:
            shade_pts.append(c)
head = sum(bulb_pts, Vector()) / len(bulb_pts) if bulb_pts else LAMP + Vector((0, 0, 0.6))
print("LAMP BULB", tuple(round(v, 3) for v in head), len(bulb_pts))
aim = (Vector((1.78, -0.46, DESK_Z)) - head).normalized()
light("SPOT", head + aim * 0.04, float(os.environ.get("LAMP", "45")), (1.0, 0.72, 0.42), size=0.02, rot=aim.to_track_quat("-Z", "Y").to_euler(), spot_size=math.radians(85), spot_blend=0.6)
# the bulb glows (seen inside the shade)
for o in lamp_root.children_recursive:
    if o.type == "MESH":
        for m in o.data.materials:
            if m and "light" in m.name:
                bb = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
                if bb:
                    bb.inputs["Emission Color"].default_value = (1.0, 0.75, 0.45, 1)
                    bb.inputs["Emission Strength"].default_value = 10.0

# ── notebook, pen, mug, speaker ─────────────────────────────────────────
_, npieces = asset_source("binder_notebook")
nb = next(i for i, o in enumerate(npieces) if "closed" not in o.name)
instance("binder_notebook", (1.82, -0.52, DESK_Z), math.radians(8), 1.0, piece=nb)
_, spieces = asset_source("stationery_supplies")
pen = next(i for i, o in enumerate(spieces) if o.name.endswith("pen_blue"))
instance("stationery_supplies", (1.9, -0.49, DESK_Z + 0.015), math.radians(70), 1.0, piece=pen)
# mug: a turned shell with a handle and coffee
MUG = Vector((1.56, -0.26, DESK_Z))
bm = bmesh.new()
prof = [(0.0, 0.0), (0.038, 0.0), (0.041, 0.004), (0.042, 0.096), (0.039, 0.098), (0.036, 0.094), (0.035, 0.008), (0.0, 0.008)]
spin_verts = [bm.verts.new((r, 0, z)) for r, z in prof]
for i in range(len(spin_verts) - 1):
    bm.edges.new((spin_verts[i], spin_verts[i + 1]))
bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=math.radians(360), steps=48, use_duplicate=False)
bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
mug = mesh_obj("mug", bm, CERAMIC)
for p in mug.data.polygons:
    p.use_smooth = True
mug.location = MUG
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=0.0352, radius2=0.0352, depth=0.002)
cf = mesh_obj("coffee", bm, COFFEE)
cf.location = MUG + Vector((0, 0, 0.078))
bpy.ops.mesh.primitive_torus_add(major_radius=0.026, minor_radius=0.0065, location=MUG + Vector((0.046, 0, 0.052)), rotation=(math.radians(90), 0, 0))
hd = bpy.context.object
hd.name = "mug_handle"
hd.data.materials.append(CERAMIC)
bpy.ops.object.shade_smooth()
mug.rotation_euler = (0, 0, math.radians(30))
# small bookshelf speaker on the right of the desk
SP = Vector((2.45, -0.16, DESK_Z))
spk = box("speaker", (0.11, 0.13, 0.18), SP + Vector((0, 0, 0.09)), SPEAKER_BODY, rot=(0, 0, math.radians(14)), bevel=0.008)
spk.modifiers["bevel"].segments = 4
cloth = box("speaker_cloth", (0.096, 0.004, 0.16), (0, 0, 0), FABRIC, bevel=0.003)
cloth.parent = spk
cloth.location = (0, -0.066, 0.0)
led = cyl("speaker_led", 0.0025, 0.0025, 0.002, (0, 0, 0), emission("led", "#ffffff", 20), 12)
led.parent = spk
led.location = (0.035, -0.069, -0.07)
led.rotation_euler = (math.radians(90), 0, 0)
# a phone face down and the laptop charger cable
box("phone", (0.075, 0.155, 0.008), (0.62, -0.6, DESK_Z + 0.004), principled("phone_back", "#26282b", rough=0.25, metal=0.3), rot=(0, 0, math.radians(-12)), bevel=0.006)
CABLE = principled("cable", "#e9e9e6", rough=0.45)
bpy.ops.curve.primitive_bezier_curve_add(location=(0, 0, 0))
cv = bpy.context.object
cv.name = "charger"
pts = cv.data.splines[0].bezier_points
pts[0].co = LAP + Vector((-0.155, 0.0, 0.008))
pts[0].handle_left = pts[0].co
pts[0].handle_right = LAP + Vector((-0.3, 0.05, 0.004))
pts[1].co = Vector((0.75, DY1 - 0.02, DESK_Z + 0.003))
pts[1].handle_left = Vector((0.95, -0.22, DESK_Z + 0.003))
pts[1].handle_right = pts[1].co
cv.data.bevel_depth = 0.0022
cv.data.materials.append(CABLE)
# floor plant by the window and a chair back in the foreground
asset("potted_plant_02", (2.62, -0.52, DESK_Z), math.radians(40), 0.62)

# ── the city ─────────────────────────────────────────────────────────────
GROUND_Z = -62.0
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 1500, GROUND_Z))
g = bpy.context.object
g.name = "city_floor"
g.scale = (6000, 3000, 1)
g.data.materials.append(street_grid_mat())
for i in range(320):
    d = random.uniform(700, 3200)
    a = random.uniform(-0.9, 0.9)
    x = d * math.sin(a)
    y = d * math.cos(a) + 20
    hgt = random.choice([random.uniform(25, 55), random.uniform(45, 80), random.uniform(70, 130)])
    if random.random() < 0.1 and d > 1400:
        hgt = random.uniform(160, 260)
    w = random.uniform(22, 48)
    dd = random.uniform(22, 44)
    box(f"tower_{i}", (w, dd, hgt), (x, y, GROUND_Z + hgt / 2), window_mat(i), rot=(0, 0, random.uniform(-0.3, 0.3)))
    if hgt > 110:
        box(f"aviation_{i}", (1.6, 1.6, 1.6), (x, y, GROUND_Z + hgt + 1.0), emission(f"av_{i}", "#ff2a1a", 600))
for i in range(900):
    d = random.uniform(500, 3200)
    a = random.uniform(-1.0, 1.0)
    hgt = random.uniform(10, 34)
    box(f"low_{i}", (random.uniform(16, 40), random.uniform(16, 40), hgt), (d * math.sin(a), d * math.cos(a) + 20, GROUND_Z + hgt / 2), window_mat(500 + i % 30))

# night sky: light-polluted orange haze low down, deep blue above
world = bpy.data.worlds.new("night")
scene.world = world
world.use_nodes = True
wnt = world.node_tree
bg = next(n for n in wnt.nodes if n.type == "BACKGROUND")
wtc = wnt.nodes.new("ShaderNodeTexCoord")
wsep = wnt.nodes.new("ShaderNodeSeparateXYZ")
wnt.links.new(wtc.outputs["Generated"], wsep.inputs[0])
wr = wnt.nodes.new("ShaderNodeValToRGB")
wr.color_ramp.elements[0].position = 0.0
wr.color_ramp.elements[0].color = hexc("#6a4a3a")
e = wr.color_ramp.elements.new(0.06)
e.color = hexc("#3a3048")
wr.color_ramp.elements[1].position = 0.28
wr.color_ramp.elements[1].color = hexc("#0b1022")
wnt.links.new(wsep.outputs["Z"], wr.inputs["Fac"])
wnt.links.new(wr.outputs["Color"], bg.inputs[0])
bg.inputs["Strength"].default_value = float(os.environ.get("SKY", "0.9"))

# city haze: thin volume between us and the towers
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 1500, 100))
haze = bpy.context.object
haze.name = "haze"
haze.scale = (7000, 2980, 330)
haze.location = (0, 1500 + 30, 100)
hm = bpy.data.materials.new("haze")
hm.use_nodes = True
hnt = hm.node_tree
hnt.nodes.clear()
ho = hnt.nodes.new("ShaderNodeOutputMaterial")
hv = hnt.nodes.new("ShaderNodeVolumePrincipled")
hv.inputs["Color"].default_value = hexc("#8a7a8a")
hv.inputs["Density"].default_value = float(os.environ.get("HAZE", "0.0006"))
hv.inputs["Anisotropy"].default_value = 0.3
hnt.links.new(hv.outputs[0], ho.inputs["Volume"])
haze.data.materials.append(hm)

# ── camera: seated, a step back, shallow depth of field on the laptop ────
cam_data = bpy.data.cameras.new("cam")
cam_data.lens = float(os.environ.get("LENS", "26"))
cam_data.sensor_width = 36
cam_data.clip_end = 6000
cam_data.dof.use_dof = True
cam_data.dof.aperture_fstop = float(os.environ.get("FSTOP", "1.4"))
cam = bpy.data.objects.new("cam", cam_data)
coll.objects.link(cam)
scene.camera = cam
cam.location = Vector((0.45, -1.85, 1.2))
target = Vector((1.5, -0.05, 1.1))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
cam_data.dof.focus_distance = (LAP + Vector((0, 0.05, 0.1)) - cam.location).length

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
scene.cycles.max_bounces = 10
scene.cycles.transparent_max_bounces = 16
scene.cycles.use_light_tree = True
scene.render.resolution_x = W
scene.render.resolution_y = H
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
except TypeError:
    pass
scene.view_settings.exposure = float(os.environ.get("EXPO", "0.75"))

add_bloom(1.0, 0.35, 0.55)
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = str(OUT / "home.png")
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "home.blend"))
bpy.ops.render.render(write_still=True)
print("RENDERED", OUT / "home.png", flush=True)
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
mr.inputs["From Min"].default_value = 0.4
mr.inputs["From Max"].default_value = 4.0
mr.inputs["To Min"].default_value = 1
mr.inputs["To Max"].default_value = 0
dn.links.new(cd.outputs["View Distance"], mr.inputs["Value"])
de = dn.nodes.new("ShaderNodeEmission")
dn.links.new(mr.outputs["Result"], de.inputs["Color"])
dn.links.new(de.outputs[0], do.inputs["Surface"])
scene.view_layers[0].material_override = dm
bpy.data.objects["haze"].hide_render = True
for o in bpy.data.objects:
    if o.name.startswith("glass_"):
        o.hide_render = True  # see the city through the window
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
scene.render.filepath = str(OUT / "home_depth.png")
bpy.ops.render.render(write_still=True)
print("DEPTH", OUT / "home_depth.png", flush=True)
