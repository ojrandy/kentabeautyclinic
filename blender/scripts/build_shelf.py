"""Builds the shelf unit, its wall and floor, bakes their light and exports a GLB.

Blender --background --python blender/scripts/build_shelf.py -- <out.glb> [size] [samples]

Baked: light on the marble, wall and floor, as an emissive texture.
Live in the browser: reflections, gold, and everything that moves.
"""

import json
import math
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kenta import fixtures  # noqa: E402
from kenta import marble  # noqa: E402
from kenta import materials as m  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
LAYOUT = json.loads((ROOT / "src/features/showroom/layout.json").read_text())
arguments = sys.argv[sys.argv.index("--") + 1 :]
OUT = Path(arguments[0])
SIZE = int(arguments[1]) if len(arguments) > 1 else 2048
SAMPLES = int(arguments[2]) if len(arguments) > 2 else 64
TEXTURES = ROOT / "blender/textures/generated"


def plane(name, corners, material):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, -z, y) for x, y, z in corners], [], [(0, 1, 2, 3)])
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mesh.materials.append(material)
    return obj


def lights():
    world = bpy.data.worlds.new("clinic")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.95, 0.93, 0.9, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.12
    bpy.context.scene.world = world

    def area(name, location, rotation, size, energy, colour):
        light = bpy.data.lights.new(name, "AREA")
        light.shape = "RECTANGLE"
        light.size, light.size_y = size
        light.energy, light.color = energy, colour
        obj = bpy.data.objects.new(name, light)
        obj.location, obj.rotation_euler = location, rotation
        bpy.context.scene.collection.objects.link(obj)

    # Ceiling panel in front of the unit, and soft daylight from the left.
    area("ceiling", (0.05, -1.1, 2.75), (math.radians(20), 0, 0), (1.6, 1.0), 95, (1.0, 0.97, 0.92))
    area("window", (-2.2, -1.3, 1.5), (math.radians(80), 0, math.radians(-58)), (1.4, 1.6), 70,
         (0.95, 0.97, 1.0))


def unwrap(obj, margin):
    """Adds an "atlas" UV map for baking, and makes it the one the bake uses."""
    layer = obj.data.uv_layers.new(name="atlas")
    obj.data.uv_layers.active = layer
    layer.active_render = True
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin,
                             scale_to_bounds=True)
    # Packing only moves selected UVs, and a fresh map starts unselected.
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(margin=margin, rotate=True, scale=True, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")


def bake(obj, size, kind, name, colour=True):
    """Bakes into a new image node, then saves the image."""
    image = bpy.data.images.new(name, size, size, alpha=False, float_buffer=False)
    image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    for slot in obj.material_slots:
        tree = slot.material.node_tree
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        node.name = "bake_target"
        tree.nodes.active = node
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    scene = bpy.context.scene
    if kind == "DIFFUSE":
        scene.render.bake.use_pass_direct = True
        scene.render.bake.use_pass_indirect = True
        scene.render.bake.use_pass_color = True
    scene.render.bake.margin = 8
    bpy.ops.object.bake(type=kind)
    path = TEXTURES / f"{name}.png"
    image.filepath_raw = str(path)
    image.file_format = "PNG"
    image.save()
    for slot in obj.material_slots:
        tree = slot.material.node_tree
        tree.nodes.remove(tree.nodes["bake_target"])
    return image


def bake_masks(obj, size, slug):
    """Bakes the gold colour, roughness and metal of the marble into textures."""
    mat = obj.material_slots[0].material
    tree, links = mat.node_tree, mat.node_tree.links
    shader = tree.nodes["Principled BSDF"]
    output = tree.nodes["Material Output"]
    emit = tree.nodes.new("ShaderNodeEmission")
    links.new(emit.outputs["Emission"], output.inputs["Surface"])

    def source(socket):
        return socket.links[0].from_socket

    links.new(source(shader.inputs["Base Color"]), emit.inputs["Color"])
    colour = bake(obj, size, "EMIT", f"{slug}-colour")
    rough = tree.nodes.new("ShaderNodeCombineColor")
    links.new(source(shader.inputs["Roughness"]), rough.inputs["Green"])
    links.new(source(shader.inputs["Metallic"]), rough.inputs["Blue"])
    rough.inputs["Red"].default_value = 1
    links.new(rough.outputs["Color"], emit.inputs["Color"])
    orm = bake(obj, size, "EMIT", f"{slug}-orm", colour=False)
    links.new(shader.outputs["BSDF"], output.inputs["Surface"])
    tree.nodes.remove(emit)
    tree.nodes.remove(rough)
    return colour, orm


def export_material(obj, light, colour=None, orm=None, roughness=0.2):
    """Light comes from the bake. Colour and roughness only drive reflections."""
    mat = bpy.data.materials.new(f"{obj.name}__baked")
    mat.use_nodes = True
    mat.use_backface_culling = True
    tree, links = mat.node_tree, mat.node_tree.links
    shader = tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (0, 0, 0, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Emission Strength"].default_value = 1

    def texture(image, colourspace):
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        image.colorspace_settings.name = colourspace
        return node

    links.new(texture(light, "sRGB").outputs["Color"], shader.inputs["Emission Color"])
    if colour:
        # Only the gold veins keep their colour, for metal reflections.
        links.new(texture(colour, "sRGB").outputs["Color"], shader.inputs["Base Color"])
    if orm:
        split = tree.nodes.new("ShaderNodeSeparateColor")
        links.new(texture(orm, "Non-Color").outputs["Color"], split.inputs["Color"])
        links.new(split.outputs["Green"], shader.inputs["Roughness"])
        links.new(split.outputs["Blue"], shader.inputs["Metallic"])
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def preview(name, view, samples):
    """Renders the unbaked scene from a website camera, to judge it quickly."""
    camera = LAYOUT["cameras"][view]
    data = bpy.data.cameras.new(name)
    data.sensor_fit = "VERTICAL"
    data.angle = math.radians(camera["fov"])
    obj = bpy.data.objects.new(name, data)
    x, y, z = camera["position"]
    tx, ty, tz = camera["target"]
    from mathutils import Vector

    obj.location = (x, -z, y)
    obj.rotation_euler = (Vector((tx, -tz, ty)) - obj.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(obj)
    scene = bpy.context.scene
    scene.camera = obj
    scene.cycles.samples = samples
    scene.render.resolution_x, scene.render.resolution_y = 1440, 900
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.render.filepath = str(ROOT / "blender/renders" / f"{name}.png")
    bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = SAMPLES
    scene.cycles.device = "CPU"
    TEXTURES.mkdir(parents=True, exist_ok=True)

    vinyl = marble.material()
    s = LAYOUT["shelf"]
    unit, _ = fixtures.shelf_unit(vinyl, m.gold_polished(), s["width"], s["depth"], s["height"],
                                  s["panel"], s["board"], s["boards"])
    wall = plane("room__wall", [(-2.6, 0, -s["depth"] - 0.01), (2.6, 0, -s["depth"] - 0.01),
                                (2.6, 2.9, -s["depth"] - 0.01), (-2.6, 2.9, -s["depth"] - 0.01)],
                 m.plastic("wall_paint", "#ece8e2", 0.85))
    floor = plane("room__floor", [(-2.6, 0, 3.6), (2.6, 0, 3.6), (2.6, 0, -s["depth"] - 0.01),
                                  (-2.6, 0, -s["depth"] - 0.01)], m.floor_tiles())
    lights()

    if OUT.suffix == ".png":
        preview(OUT.stem, "wide" if "wide" in OUT.stem else "bay", SAMPLES)
        return

    unwrap(unit, 0.004)
    unwrap(wall, 0.01)
    unwrap(floor, 0.01)

    colour, orm = bake_masks(unit, SIZE, "shelf")
    light = bake(unit, SIZE, "DIFFUSE", "shelf-light")
    wall_light = bake(wall, SIZE // 4, "DIFFUSE", "wall-light")
    floor_light = bake(floor, SIZE // 2, "DIFFUSE", "floor-light")

    export_material(unit, light, colour, orm)
    export_material(wall, wall_light, roughness=0.9)
    export_material(floor, floor_light, roughness=0.25)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    for obj in (unit, wall, floor):
        if "print" in obj.data.uv_layers:
            obj.data.uv_layers.remove(obj.data.uv_layers["print"])
    bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", export_yup=True,
                              export_apply=True, export_animations=False)
    print("Exported", OUT)


main()
