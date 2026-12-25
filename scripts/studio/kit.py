"""Modelling, material, lighting and camera helpers for the site's 3D objects (Blender 5, Cycles)."""
import bpy, math, os, random
import numpy as np
from mathutils import Vector, Matrix, noise
from bpy_extras.object_utils import world_to_camera_view

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(HERE, "..", "..", "public")
TEX = os.path.join(HERE, "tex")
rad = math.radians
_mats = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    random.seed(7)


def rgb(h):
    h = h.lstrip("#")
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)


def mat(name, col="#888888", rough=0.45, metal=0, coat=0, trans=0, sss=0, sheen=0, emit=0, ior=1.45,
        bump=None, vary=0, vscale=3.0, col2=None, img=None, alpha=False, wood=False, wear=0):
    """bump = (kind, scale, strength): noise, voronoi (leather), brushed or weave."""
    if name in _mats:
        return _mats[name]
    m = _mats[name] = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    s = lambda k, v: b.inputs[k].__setattr__("default_value", v)
    s("Base Color", rgb(col)); s("Roughness", rough); s("Metallic", metal); s("Coat Weight", coat)
    s("Coat Roughness", 0.08); s("Transmission Weight", trans); s("IOR", ior); s("Sheen Weight", sheen)
    s("Subsurface Weight", sss); s("Subsurface Radius", (0.12, 0.05, 0.02))
    co = N.new("ShaderNodeTexCoord")
    if img:
        t = N.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(img if os.path.isabs(img) else os.path.join(TEX, img), check_existing=True)
        t.extension = "EXTEND"
        L.new(co.outputs["UV"], t.inputs["Vector"])
        L.new(t.outputs["Color"], b.inputs["Base Color"])
        if alpha: L.new(t.outputs["Alpha"], b.inputs["Alpha"])
        if emit:
            L.new(t.outputs["Color"], b.inputs["Emission Color"]); s("Emission Strength", emit); s("Base Color", (0, 0, 0, 1))
            for l in list(b.inputs["Base Color"].links): L.remove(l)
    elif emit:
        s("Emission Color", rgb(col)); s("Emission Strength", emit)
    if (vary or wood or col2) and not img:
        mp = N.new("ShaderNodeMapping"); L.new(co.outputs["Object"], mp.inputs["Vector"])
        n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = vscale; n.inputs["Detail"].default_value = 8
        if wood:
            mp.inputs["Scale"].default_value = (0.9, 9, 9); n.inputs["Distortion"].default_value = 0.8
        L.new(mp.outputs["Vector"], n.inputs["Vector"])
        r = N.new("ShaderNodeValToRGB"); e = r.color_ramp.elements
        e[0].position, e[1].position = 0.33, 0.68
        c = rgb(col); d = rgb(col2) if col2 else tuple(v * (1 - vary) for v in c[:3]) + (1,)
        e[0].color, e[1].color = d, c
        L.new(n.outputs["Fac"], r.inputs["Fac"]); L.new(r.outputs["Color"], b.inputs["Base Color"])
    if wear:  # uneven gloss: fingerprints and handling
        n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 5; n.inputs["Detail"].default_value = 10
        r = N.new("ShaderNodeMapRange"); r.inputs["To Min"].default_value = max(0.02, rough - wear); r.inputs["To Max"].default_value = rough + wear
        L.new(co.outputs["Object"], n.inputs["Vector"]); L.new(n.outputs["Fac"], r.inputs["Value"]); L.new(r.outputs["Result"], b.inputs["Roughness"])
    if bump:
        kind, scale, strength = bump
        mp = N.new("ShaderNodeMapping"); L.new(co.outputs["Object"], mp.inputs["Vector"])
        if kind == "brushed": mp.inputs["Scale"].default_value = (1, 60, 60)
        if kind == "voronoi":
            t = N.new("ShaderNodeTexVoronoi"); t.feature = "DISTANCE_TO_EDGE"; out = "Distance"
        elif kind == "weave":
            t = N.new("ShaderNodeTexChecker"); out = "Fac"
        else:
            t = N.new("ShaderNodeTexNoise"); t.inputs["Detail"].default_value = 6; out = "Fac"
        t.inputs["Scale"].default_value = scale
        bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = strength; bp.inputs["Distance"].default_value = 0.02
        L.new(mp.outputs["Vector"], t.inputs["Vector"]); L.new(t.outputs[out], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def fin(o, m=None, bev=0, seg=3, smooth=35):
    if m: o.data.materials.append(m)
    if hasattr(o.data, "polygons"):
        o.data.set_sharp_from_angle(angle=rad(smooth)) if not bev else None
        for p in o.data.polygons: p.use_smooth = True
    if bev:
        b = o.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = seg; b.limit_method = "ANGLE"; b.angle_limit = rad(32); b.harden_normals = True
    return o


def ob(name, verts, faces, m=None, bev=0, loc=(0, 0, 0), rot=(0, 0, 0), seg=3, smooth=35):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.validate(); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [rad(a) for a in rot]
    return fin(o, m, bev, seg, smooth)


def box(size, loc, m, bev=0.03, rot=(0, 0, 0), seg=3):
    x, y, z = (s / 2 for s in size)
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    return ob("box", v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, min(bev, min(size) * 0.49), loc, rot, seg)


def slab(w, h, r, depth, loc, m, bev=0.02, rot=(0, 0, 0), n=10):
    """A plate with rounded corners, facing up."""
    pts = []
    for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        pts += [(cx + r * math.cos(rad(a + 90 * i / n)), cy + r * math.sin(rad(a + 90 * i / n))) for i in range(n + 1)]
    return prism(pts, depth, loc, m, bev, rot)


def prism(pts, depth, loc, m, bev=0.02, rot=(0, 0, 0)):
    n = len(pts)
    v = [(x, y, -depth / 2) for x, y in pts] + [(x, y, depth / 2) for x, y in pts]
    f = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return ob("prism", v, f, m, bev, loc, rot)


def lathe(profile, loc, m, rot=(0, 0, 0), n=72, bev=0, cap=True):
    """Spin (radius, height) points around Z."""
    v, f = [], []
    for r, z in profile: v += [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)]
    for j in range(len(profile) - 1): f += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    if cap and profile[0][0] > 1e-4: f.append(tuple(range(n - 1, -1, -1)))
    if cap and profile[-1][0] > 1e-4: k = (len(profile) - 1) * n; f.append(tuple(range(k, k + n)))
    return ob("lathe", v, f, m, bev, loc, rot, smooth=40)


def cyl(r, h, loc, m, bev=0.02, rot=(0, 0, 0), n=72):
    return lathe([(r, -h / 2), (r, h / 2)], loc, m, rot, n, bev)


def knurl(r, h, loc, m, rot=(0, 0, 0), teeth=60, depth=0.03):
    pts = [((r - (depth if i % 4 > 1 else 0)) * math.cos(math.pi * i / (2 * teeth)), (r - (depth if i % 4 > 1 else 0)) * math.sin(math.pi * i / (2 * teeth))) for i in range(teeth * 4)]
    return prism(pts, h, loc, m, 0, rot)


def ball(r, loc, m, scale=(1, 1, 1), rot=(0, 0, 0), warp=None, sub=5):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r)
    o = bpy.context.object
    if warp:
        for v in o.data.vertices: v.co = warp(v.co.copy())
    o.scale = scale; o.location = loc; o.rotation_euler = [rad(a) for a in rot]
    return fin(o, m, smooth=180)


def tube(pts, r, m, cyclic=False, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True, flat=None):
    c = bpy.data.curves.new("tube", "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 6; c.resolution_u = 10; c.use_fill_caps = True
    sp = c.splines.new("NURBS" if smooth else "POLY"); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    sp.use_cyclic_u = cyclic
    if smooth: sp.order_u = 4; sp.use_endpoint_u = not cyclic
    o = bpy.data.objects.new("tube", c); bpy.context.collection.objects.link(o); c.materials.append(m)
    o.location = loc; o.rotation_euler = [rad(a) for a in rot]
    return o


def pic(w, h, loc, m, rot=(90, 0, 0)):
    """A flat picture facing -Y by default."""
    o = ob("pic", [(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [(0, 1, 2, 3)], m, 0, loc, rot)
    uv = o.data.uv_layers.new()
    for l, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))): l.uv = c
    return o


def text(s, size, loc, m, rot=(90, 0, 0), depth=0.02, font="/System/Library/Fonts/Supplemental/Arial Bold.ttf"):
    c = bpy.data.curves.new("text", "FONT"); c.body = s; c.size = size; c.extrude = depth; c.bevel_depth = depth * 0.2; c.align_x = "CENTER"; c.align_y = "CENTER"
    if os.path.exists(font): c.font = bpy.data.fonts.load(font, check_existing=True)
    o = bpy.data.objects.new("text", c); bpy.context.collection.objects.link(o); c.materials.append(m)
    o.location = loc; o.rotation_euler = [rad(a) for a in rot]
    return o


def grid(nx, ny, w, h, fn, m, loc=(0, 0, 0), smooth=180):
    v = [(x, y, fn(x, y)) for j in range(ny + 1) for i in range(nx + 1) for x, y in [((i / nx - 0.5) * w, (j / ny - 0.5) * h)]]
    f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    return ob("grid", v, f, m, 0, loc, smooth=smooth)


def copy(o, loc, rot=None, scale=None):
    d = o.copy(); bpy.context.collection.objects.link(d); d.location = loc
    if rot: d.rotation_euler = [rad(a) for a in rot]
    if scale: d.scale = scale
    return d


def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    e = bpy.data.objects.new("group", None); bpy.context.collection.objects.link(e)
    for o in objs:
        if o.parent is None: o.parent = e
    e.location = loc; e.rotation_euler = [rad(a) for a in rot]; e.scale = (scale,) * 3
    return e


class made:
    """with made() as g: ... collects everything built inside."""
    def __enter__(self): self.was = set(bpy.data.objects); return self
    def __exit__(self, *a): self.objs = [o for o in bpy.data.objects if o not in self.was]


class wall(made):
    """A room's wall and what hangs on it: with wall((0, 1), 1.9). It fades out while the camera is behind it."""
    def __init__(self, normal, offset): self.normal, self.offset = normal, offset
    def __exit__(self, *a):
        super().__exit__()
        for o in self.objs:
            if o.type == "LIGHT": continue
            o["wall"] = (*self.normal, self.offset)
            o.visible_shadow = o.visible_diffuse = False  # so the room's light never changes


def area(loc, size, power, col="#ffffff", at=(0, 0, 0)):
    l = bpy.data.lights.new("a", "AREA"); l.size = size; l.energy = power; l.color = rgb(col)[:3]
    o = bpy.data.objects.new("a", l); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.visible_camera = False
    o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def spin(turn, a):
    c = Vector(turn["pivot"])
    return Matrix.Translation(c) @ Matrix.Rotation(rad(a), 4, "Z") @ Matrix.Translation(-c)


def stage(turn, view=(0.62, -1, 0.5), aspect=1.25, world=0.55, exposure=0.0, lens=90, key=1.0, fit=0.93):
    """Light it, and frame it so it stays inside the picture through the whole turn."""
    sc = bpy.context.scene
    bpy.context.view_layer.update()
    pts = []
    dg = bpy.context.evaluated_depsgraph_get()
    for o in bpy.data.objects:
        if o.type in {"MESH", "CURVE", "FONT"} and not o.hide_render:
            pts += [turn.matrix_world.inverted() @ o.evaluated_get(dg).matrix_world @ Vector(c) for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
    mid, size = (lo + hi) / 2, (hi - lo).length
    turn["pivot"] = (mid.x, mid.y, 0)
    k = size / 4
    P = lambda *a: mid + Vector(a) * k
    area(P(-4, -4.5, 5), 3 * k, 420 * key * k * k, "#fff1df", mid)     # soft key
    area(P(5, -2.5, 2), 2.2 * k, 130 * key * k * k, "#dcecff", mid)     # fill
    area(P(3.5, 5, 4.5), 2 * k, 520 * key * k * k, "#cfe6ff", mid)      # cool rim, to lift it off the black page
    area(P(-5, 3, 1.5), 1.2 * k, 170 * key * k * k, "#ffcfa0", mid)     # warm edge
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    N, L = w.node_tree.nodes, w.node_tree.links
    bg = next(n for n in N if n.type == "BACKGROUND"); bg.inputs["Strength"].default_value = world
    e = N.new("ShaderNodeTexEnvironment")
    e.image = bpy.data.images.load(os.path.join(bpy.utils.resource_path("LOCAL"), "datafiles/studiolights/world/interior.exr"))
    L.new(e.outputs["Color"], bg.inputs["Color"])
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.lens = lens; cam.data.clip_end = 1000
    sc.render.resolution_x, sc.render.resolution_y = int(1000 * aspect), 1000
    d = Vector(view).normalized(); dist = size * 3; aim = mid.copy()
    for _ in range(14):
        cam.location = aim + d * dist; cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        bpy.context.view_layer.update()
        q = []
        for a in range(0, 360, 15):
            R = spin(turn, a)
            q += [world_to_camera_view(sc, cam, R @ p) for p in pts]
        x0, x1, y0, y1 = min(c.x for c in q), max(c.x for c in q), min(c.y for c in q), max(c.y for c in q)
        R = cam.matrix_world.to_3x3(); W = dist * 36 / lens * min(1, aspect) if aspect < 1 else dist * 36 / lens
        aim += R @ Vector((((x0 + x1) / 2 - 0.5) * W, ((y0 + y1) / 2 - 0.5) * W / aspect, 0))
        dist *= max(x1 - x0, y1 - y0) / fit
    sc.view_settings.exposure = exposure
    try: sc.view_settings.look = "AgX - Medium High Contrast"
    except TypeError: pass


def pixels(path):
    i = bpy.data.images.load(path); a = np.empty(len(i.pixels), np.float32); i.pixels.foreach_get(a); size = tuple(i.size)
    bpy.data.images.remove(i); return a.reshape(-1, 4), size


def mix(a, b, t, out):
    """Cross-fade two pictures with transparency."""
    (p, size), (q, _) = pixels(a), pixels(b)
    alpha = p[:, 3:] * (1 - t) + q[:, 3:] * t
    col = (p[:, :3] * p[:, 3:] * (1 - t) + q[:, :3] * q[:, 3:] * t) / np.maximum(alpha, 1e-5)
    i = bpy.data.images.new("mix", *size, alpha=True); i.pixels.foreach_set(np.hstack((col, alpha)).astype(np.float32).ravel())
    i.filepath_raw = out; i.file_format = "PNG"; i.save(); bpy.data.images.remove(i)


def render(turn, out, width, aspect, frames, samples=56):
    """One full, even turn that loops."""
    sc = bpy.context.scene; r = sc.render
    r.engine = "CYCLES"; c = sc.cycles
    p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "METAL"; p.get_devices()
    for d in p.devices: d.use = d.type == "METAL"
    c.device = "GPU"; c.samples = samples; c.use_denoising = c.denoising_use_gpu = True; c.max_bounces = 8; c.transparent_max_bounces = 12; c.sample_clamp_indirect = 6
    c.use_adaptive_sampling = True; c.adaptive_threshold = 0.02
    r.use_persistent_data = True; r.film_transparent = True
    r.resolution_x, r.resolution_y, r.resolution_percentage = width, round(width / aspect), 100
    r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"
    walls = [o for o in bpy.data.objects if "wall" in o]
    for i in range(frames):
        turn.matrix_world = spin(turn, 360 * i / frames)
        cam = turn.matrix_world.inverted() @ sc.camera.location
        gone = {}  # wall: how far it has faded
        for o in walls:
            nx, ny, d = o["wall"]; past = math.degrees(math.atan2(cam.x * nx + cam.y * ny - d, abs(cam.x * ny - cam.y * nx)))
            t = min(1, max(0, (past + 2) / 14)); gone[nx, ny] = t * t * (3 - 2 * t)
        path = f"{out}-{i:03d}.png"; fading = [k for k, t in gone.items() if 0 < t < 1]
        def shot(to, hide=()):
            for o in walls: k = tuple(o["wall"])[:2]; o.visible_camera = k not in hide and gone[k] < 1
            r.filepath = to; bpy.ops.render.render(write_still=True)
        shot(path)
        for k in fading:
            shot(path + ".b.png", [k]); mix(path, path + ".b.png", gone[k], path); os.remove(path + ".b.png")
