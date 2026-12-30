"""Builds the home page's hero: the Kenta leaf in frosted glass with a gold edge,
floating over a marble plinth with three of the clinic's products around it.

Blender --background --python blender/scripts/build_hero.py -- <folder> [options]
Use `npm run hero` instead, which also encodes, compresses and measures.

Options: --samples N, --scale P (percent of full size), --only test|stills|plates|env|glb

Writes into <folder>:
  still-<shape>.png   the whole scene, the page's first image
  plate-<shape>.png   the same frame without the leaf and products, which still
                      cast their shadows; the live scene draws them over it
  env.hdr             what the leaf and products reflect, from where they float
  hero.glb            the leaf (glass and gold) and the products, placed as rendered
  hero.json           cameras, exposure and environment, in Three.js axes

The backdrop and plinth never move, so they stay in the plate, rendered exactly
by Cycles. Only what moves is live: the leaf turns, the products float.
"""

import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kenta import geometry as g  # noqa: E402
from kenta import marble  # noqa: E402
from kenta import materials as m  # noqa: E402
from kenta.products import build as build_product  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SYMBOL = ROOT / "public/images/logo/symbol.svg"
arguments = sys.argv[sys.argv.index("--") + 1 :]
OUT = Path(arguments[0])


def option(name, default, kind=int):
    flag = f"--{name}"
    return kind(arguments[arguments.index(flag) + 1]) if flag in arguments else default


SAMPLES = option("samples", 128)
SCALE = option("scale", 100)
ONLY = option("only", "", str)
EXPOSURE = 1.0
BACKDROP_GLOW = 0.12

SHAPES = {"landscape": (1920, 1080), "portrait": (1080, 1920)}

# The leaf stands 30 cm tall, about two and a half glow oil bottles, centred
# 36 cm above the floor; the plinth's top is at 8 cm.
LEAF_HEIGHT = 0.30
LEAF_CENTRE = Vector((0.0, 0.0, 0.36))
LEAF_TURN = math.radians(-18)
PLINTH = {"radius": 0.22, "height": 0.08}

# Real products, floating around the leaf: where each stands and how it tilts.
PRODUCTS = {
    "radiant-glow-oil": dict(location=(-0.2, -0.2, 0.15), rotation=(4, -8, 20)),
    "whitening-black-soap": dict(location=(0.2, -0.22, 0.11), rotation=(-5, 6, -24)),
    "mango-body-butter": dict(location=(0.16, -0.03, 0.5), rotation=(9, 10, -34)),
}

# The text sits beside the hero on wide screens and above it on phones, so each
# camera leaves that side calm. The page anchors the landscape image to its
# right edge and the portrait image to its bottom, so narrower or taller
# screens crop the text side, never the hero.
CAMERAS = {
    "landscape": dict(position=(-0.25, -1.9, 0.5), target=(-0.25, 0.0, 0.33), lens=50),
    "portrait": dict(position=(0.0, -1.5, 0.78), target=(0.0, 0.0, 0.7), lens=30),
}


# ------------------------------------------------------------------- scene


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def leaf():
    """The symbol, extruded: frosted lime glass faces and a gold band round every
    edge, outside and in the cut-outs. Exact shape, never stretched."""
    bpy.ops.import_curve.svg(filepath=str(SYMBOL))
    curve = next(obj for obj in bpy.data.objects if obj.type == "CURVE")
    # Centre the outline on the origin and scale it to its height.
    xs = [p.co.x for s in curve.data.splines for p in s.bezier_points]
    ys = [p.co.y for s in curve.data.splines for p in s.bezier_points]
    centre = Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, 0))
    size = LEAF_HEIGHT / (max(ys) - min(ys))
    for spline in curve.data.splines:
        for point in spline.bezier_points:
            for attr in ("co", "handle_left", "handle_right"):
                setattr(point, attr, (getattr(point, attr) - centre) * size)
    curve.location = (0, 0, 0)
    curve.scale = (1, 1, 1)
    curve.data.dimensions = "2D"
    curve.data.resolution_u = 10

    band = curve.copy()
    band.data = curve.data.copy()
    link(band)

    glass = curve
    glass.name = "hero__glass"
    glass.data.fill_mode = "BOTH"
    glass.data.extrude = 0.02
    glass.data.bevel_depth = 0.003
    glass.data.bevel_resolution = 2
    glass.data.materials.clear()
    glass.data.materials.append(leaf_glass())

    band.name = "hero__gold"
    band.data.fill_mode = "NONE"
    band.data.extrude = 0.0235
    band.data.offset = 0.0006
    band.data.bevel_depth = 0.0
    band.data.materials.clear()
    band.data.materials.append(m.gold_polished())

    parts = []
    for obj in (glass, band):
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.convert(target="MESH")
        parts.append(bpy.context.view_layer.objects.active)
    gold = parts[1]
    # The band is a single surface; give it a little body so it reads as metal.
    solid = gold.modifiers.new("body", "SOLIDIFY")
    solid.thickness = 0.0012
    solid.offset = 1
    bpy.ops.object.select_all(action="DESELECT")
    gold.select_set(True)
    bpy.context.view_layer.objects.active = gold
    bpy.ops.object.modifier_apply(modifier="body")
    for obj in parts:
        obj.data.shade_smooth()
        obj.data.set_sharp_from_angle(angle=math.radians(40))

    root = link(bpy.data.objects.new("hero__leaf", None))
    for obj in parts:
        obj.parent = root
    # Stand it up facing the camera, turned a little so the gold edge shows.
    root.rotation_euler = (math.pi / 2, 0, LEAF_TURN)
    root.location = LEAF_CENTRE
    return root


def leaf_glass():
    """Frosted glass tinted with the logo's lime, so the mark keeps its colour."""
    material = bpy.data.materials.new("leaf_glass")
    material.use_nodes = True
    shader = material.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (0.5, 0.88, 0.06, 1)
    shader.inputs["Roughness"].default_value = 0.1
    shader.inputs["IOR"].default_value = 1.45
    shader.inputs["Transmission Weight"].default_value = 1
    return material


def plinth():
    """A round marble plinth in the clinic's own drawer-front print, with a gold lip."""
    radius, height = PLINTH["radius"], PLINTH["height"]
    mesh = bpy.data.meshes.new("plinth")
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=128, radius1=radius, radius2=radius,
                          depth=height)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, height / 2))
    layer = bm.loops.layers.uv.new("print")
    marble.cylinder_uvs(bm, layer, radius, scale=1.4)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(marble.material())
    obj = link(bpy.data.objects.new("plinth", mesh))
    bevel = obj.modifiers.new("edge", "BEVEL")
    bevel.width = 0.003
    bevel.segments = 3
    obj.data.shade_smooth()
    obj.data.set_sharp_from_angle(angle=math.radians(40))
    r, top = radius * 1000, height * 1000
    g.lathe("plinth__lip", [(r + 0.2, top - 7), (r + 1.4, top - 6.5), (r + 1.4, top + 0.3),
                            (r - 2, top + 0.3)], m.gold_polished(), segments=128)
    return obj


def backdrop():
    """A seamless sweep: floor in front, curving up behind, in warm paper white."""
    # Paper white leaning to the brand's mint, so the lime glass reads fresh.
    material = m.plastic("backdrop", "#f1f5ee", 0.8)
    # A faint glow of its own keeps the backdrop near the page's paper white
    # without overexposing the leaf, the gold and the labels.
    shader = material.node_tree.nodes["Principled BSDF"]
    shader.inputs["Emission Color"].default_value = shader.inputs["Base Color"].default_value
    shader.inputs["Emission Strength"].default_value = BACKDROP_GLOW
    width, depth, rise, radius = 9.0, 2.4, 5.0, 0.9
    back = 1.2
    profile = [(-depth, 0.0)]
    for step in range(25):
        turn = math.pi / 2 * step / 24
        profile.append((back - radius + radius * math.sin(turn), radius - radius * math.cos(turn)))
    profile.append((back, rise))
    verts, faces = [], []
    for y, z in profile:
        verts += [(-width / 2, y, z), (width / 2, y, z)]
    for i in range(len(profile) - 1):
        a = i * 2
        faces.append((a, a + 1, a + 3, a + 2))
    mesh = bpy.data.meshes.new("backdrop")
    mesh.from_pydata(verts, [], faces)
    mesh.shade_smooth()
    mesh.materials.append(material)
    return link(bpy.data.objects.new("backdrop", mesh))


def softbox(name, location, target, size, strength, colour=(1, 1, 1)):
    """A light that is also a surface, so glass and gold reflect its shape and the
    environment map holds it. Hidden from the camera."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.remove(tree.nodes["Principled BSDF"])
    emit = tree.nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = (*colour, 1)
    # Lit on its front only; a plane's back would light the backdrop behind it.
    back = tree.nodes.new("ShaderNodeNewGeometry")
    front = tree.nodes.new("ShaderNodeMath")
    front.operation = "MULTIPLY_ADD"
    front.inputs[1].default_value = -strength
    front.inputs[2].default_value = strength
    tree.links.new(back.outputs["Backfacing"], front.inputs[0])
    tree.links.new(front.outputs["Value"], emit.inputs["Strength"])
    tree.links.new(emit.outputs["Emission"], tree.nodes["Material Output"].inputs["Surface"])
    mesh = bpy.data.meshes.new(name)
    w, h = size
    mesh.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0),
                      (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
    mesh.materials.append(material)
    obj = link(bpy.data.objects.new(name, mesh))
    obj.location = location
    # The face points down its local -Z after this, towards the target.
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    obj.visible_camera = False
    # Panels light the scene; they must not shade each other or the backdrop.
    obj.visible_shadow = False
    return obj


def lights():
    world = bpy.data.worlds.new("hero")
    world.use_nodes = True
    # A bright studio all round, so the backdrop is airy and evenly lit; the
    # panels then give shape and the reflections.
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.96, 0.98, 0.95, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
    bpy.context.scene.world = world
    # A large window light above and to the left, a warm fill from the right,
    # and a strip behind the leaf that draws its gold edge.
    softbox("light__key", (-1.3, -1.2, 1.9), (0, 0, 0.3), (1.6, 1.1), 12.0, (1.0, 0.98, 0.95))
    softbox("light__fill", (1.5, -1.1, 0.8), (0, 0, 0.3), (0.9, 1.3), 2.6, (1.0, 0.93, 0.84))
    rim = softbox("light__rim", (0.45, 0.6, 0.9), (0, 0, 0.35), (0.22, 1.1), 6.0,
                  (1.0, 0.95, 0.86))
    # Seen only in reflections: it draws the gold edge without lighting the wall.
    rim.visible_diffuse = False



def flags():
    """Dark cards out of frame, seen only in reflections, as in product
    photography: in a white studio they give the gold its dark bands."""
    material = m.plastic("flag", "#1c211b", 0.5)
    for name, location in (("flag__right", (1.0, -0.5, 0.9)), ("flag__left", (-0.9, -0.9, 0.2)),
                           ("flag__top", (0.2, -0.3, 1.5))):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(-0.4, -0.5, 0), (0.4, -0.5, 0), (0.4, 0.5, 0), (-0.4, 0.5, 0)], [],
                         [(0, 1, 2, 3)])
        mesh.materials.append(material)
        obj = link(bpy.data.objects.new(name, mesh))
        obj.location = location
        obj.rotation_euler = (Vector((0, 0, 0.35)) - Vector(location)).to_track_quat(
            "Z", "Y").to_euler()
        obj.visible_camera = False
        obj.visible_diffuse = False
        obj.visible_shadow = False
        obj.visible_transmission = False


def products():
    placed = {}
    for slug, place in PRODUCTS.items():
        root = build_product(slug, "hero")
        root.location = place["location"]
        root.rotation_euler = tuple(math.radians(a) for a in place["rotation"])
        placed[slug] = root
    return placed


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    backdrop()
    plinth()
    lights()
    flags()
    return leaf(), products()


# ----------------------------------------------------------------- renders


def settings(shape, samples=None):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples or SAMPLES
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 12
    scene.cycles.transmission_bounces = 12
    scene.cycles.caustics_reflective = False
    # On, as in the shop's product renders: without refractive caustics no light
    # passes clear plastic, and the butter and paste inside render near black.
    scene.cycles.caustics_refractive = True
    scene.cycles.blur_glossy = 1.0
    width, height = SHAPES[shape]
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = SCALE
    # The same tone mapping and exposure as the showroom, which the live
    # scene repeats.
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = EXPOSURE
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"


def camera(shape):
    view = CAMERAS[shape]
    obj = bpy.data.objects.get("camera")
    if not obj:
        data = bpy.data.cameras.new("camera")
        data.sensor_fit = "AUTO"
        data.sensor_width = 36
        data.clip_start = 0.05
        data.clip_end = 30
        obj = link(bpy.data.objects.new("camera", data))
    obj.location = view["position"]
    obj.rotation_euler = (
        (Vector(view["target"]) - Vector(view["position"])).to_track_quat("-Z", "Y").to_euler()
    )
    obj.data.lens = view["lens"]
    bpy.context.scene.camera = obj
    return obj


def moving(leaf_root, placed):
    """Every mesh of the leaf and the products."""
    for root in (leaf_root, *placed.values()):
        for obj in root.children_recursive:
            if obj.type == "MESH":
                yield obj


def render(path):
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    print("RENDERED", path, flush=True)


def stills(leaf_root, placed, shapes):
    for shape in shapes:
        settings(shape)
        camera(shape)
        render(OUT / f"still-{shape}.png")


def plates(leaf_root, placed):
    # Hidden from the camera and from reflections, but still casting shadows,
    # so the plate's floor matches the still's.
    for obj in moving(leaf_root, placed):
        obj.visible_camera = False
        obj.visible_glossy = False
        obj.visible_transmission = False
        obj.visible_diffuse = False
    for shape in SHAPES:
        settings(shape)
        camera(shape)
        render(OUT / f"plate-{shape}.png")
    for obj in moving(leaf_root, placed):
        obj.visible_camera = obj.visible_glossy = True
        obj.visible_transmission = obj.visible_diffuse = True


def env(leaf_root, placed):
    """An equirectangular HDR from the leaf's centre, the leaf and products hidden."""
    for obj in moving(leaf_root, placed):
        obj.hide_render = True
    # The panels and dark cards are hidden from cameras in the still, but they
    # are what the glass and gold reflect, so the map must see them.
    helpers = [obj for obj in bpy.data.objects if obj.name.startswith(("light__", "flag__"))]
    for obj in helpers:
        obj.visible_camera = True
    settings("landscape", 128)
    scene = bpy.context.scene
    scene.render.resolution_percentage = 100
    scene.render.resolution_x, scene.render.resolution_y = 256, 128
    data = bpy.data.cameras.new("env")
    data.type = "PANO"
    data.panorama_type = "EQUIRECTANGULAR"
    cam = link(bpy.data.objects.new("env", data))
    cam.location = LEAF_CENTRE
    # Equirectangular: the camera's -Z is the middle of the image. Level, facing
    # the front camera, so the middle of the map is behind the viewer.
    cam.rotation_euler = (math.pi / 2, 0, math.pi)
    scene.camera = cam
    scene.render.image_settings.file_format = "HDR"
    render(OUT / "env.hdr")
    for obj in helpers:
        obj.visible_camera = False
    for obj in moving(leaf_root, placed):
        obj.hide_render = False


TO_THREE = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))


def _round(values, places=4):
    return [round(v, places) for v in values]


def camera_data(shape):
    cam = camera(shape)
    bpy.context.view_layer.update()
    width, height = SHAPES[shape]
    aspect = width / height
    lens = cam.data.lens
    # Sensor fit is automatic: the 36 mm film spans the longer side.
    fov_y = 2 * math.atan(18 / lens / aspect) if aspect >= 1 else 2 * math.atan(18 / lens)
    location, rotation, _ = (TO_THREE @ cam.matrix_world).decompose()
    return {
        "position": _round(location),
        "quaternion": _round((rotation.x, rotation.y, rotation.z, rotation.w), 6),
        "fov": round(math.degrees(fov_y), 4),
        "aspect": round(aspect, 6),
        "near": round(cam.data.clip_start, 4),
        "far": round(cam.data.clip_end, 4),
    }


def glb(leaf_root, placed):
    """The leaf and products only, in world place. The browser keeps the nodes'
    names: hero__leaf, and product__<slug> as in the product models."""
    roots = [leaf_root, *placed.values()]
    keep = {obj for root in roots for obj in (root, *root.children_recursive)}
    bpy.ops.object.select_all(action="DESELECT")
    for obj in keep:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / "hero.glb"),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_image_format="AUTO",
    )
    data = {
        "exposure": EXPOSURE,
        "toneMapping": "AgX",
        "cameras": {shape: camera_data(shape) for shape in SHAPES},
        "env": {"position": _round((TO_THREE @ LEAF_CENTRE.to_4d()).to_3d())},
        "leaf": {
            "position": _round((TO_THREE @ LEAF_CENTRE.to_4d()).to_3d()),
            "height": LEAF_HEIGHT,
        },
        "products": list(PRODUCTS),
    }
    (OUT / "hero.json").write_text(json.dumps(data, indent=2) + "\n")
    print("EXPORTED", OUT / "hero.glb", flush=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    leaf_root, placed = build()
    if ONLY == "test":
        stills(leaf_root, placed, list(SHAPES))
        return
    if ONLY in ("", "stills"):
        stills(leaf_root, placed, list(SHAPES))
    if ONLY in ("", "plates"):
        plates(leaf_root, placed)
    if ONLY in ("", "env"):
        env(leaf_root, placed)
    if ONLY in ("", "glb"):
        glb(leaf_root, placed)


main()
