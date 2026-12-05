"""Renders a product from the angle of its reference photo, for comparison.

Blender --background --python blender/scripts/render_product.py -- <slug> [samples]
Saves to blender/renders/<slug>.png, which git ignores.

Blender --background --python blender/scripts/render_product.py -- <slug> <samples> still <out.png>
renders a clean still on a transparent background for the website instead.
"""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kenta.geometry import MM  # noqa: E402
from kenta.products import build  # noqa: E402

# Matched by eye to the photo: camera distance and height, what it looks at,
# the width of the view at the product, the turn of the product, the picture size.
SHOTS = {
    "whitening-black-soap": dict(
        distance=250, height=62, look=48, view=92.5, turn=8, size=(1000, 1500), shift=-1.2
    ),
    "rejuvenating-and-repair-black-soap": dict(
        distance=270, height=50, look=33, view=100.5, turn=5, size=(1297, 1500), shift=-0.6
    ),
    "radiant-glow-oil": dict(
        distance=420, height=64, look=73.6, view=113, turn=-2, size=(1000, 1500), shift=-1.3
    ),
    "stretch-mark-repair-cream": dict(
        distance=250, height=52, look=38, view=104, turn=0, size=(1000, 1034), shift=0
    ),
}

# The photo each shot is matched to, for side-by-side comparison.
PHOTOS = {
    "whitening-black-soap": "kareme-shoot/HA102248.jpg",
    "rejuvenating-and-repair-black-soap": "kareme-shoot/HA102243.jpg",
    "radiant-glow-oil": "kareme-shoot/HA102250.jpg",
    "stretch-mark-repair-cream": "kareme-shoot/HA102246.jpg",
}


def area(name, location, size, energy, target=(0, 0, 0.05), colour=(1, 1, 1)):
    light = bpy.data.lights.new(name, "AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = size
    light.energy = energy
    light.color = colour
    obj = bpy.data.objects.new(name, light)
    obj.location = location
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(obj)


def studio():
    """A white sweep in a light tent, like the original shoot."""
    scene = bpy.context.scene
    world = bpy.data.worlds.new("studio")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.82, 0.81, 0.86, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.22
    scene.world = world

    paper = bpy.data.materials.new("sweep")
    paper.use_nodes = True
    shader = paper.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (0.8, 0.79, 0.81, 1)
    shader.inputs["Roughness"].default_value = 0.7
    points = [(-0.9, 0.0)] + [
        (0.25 + 0.25 * math.sin(a), 0.25 - 0.25 * math.cos(a))
        for a in [math.pi / 2 * i / 16 for i in range(17)]
    ] + [(0.5, 1.2)]
    verts = [(x, y, z) for y, z in points for x in (-1.2, 1.2)]
    faces = [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(len(points) - 1)]
    mesh = bpy.data.meshes.new("sweep")
    mesh.from_pydata(verts, [], faces)
    mesh.shade_smooth()
    mesh.materials.append(paper)
    scene.collection.objects.link(bpy.data.objects.new("sweep", mesh))

    area("top", (0, -0.05, 0.75), (0.5, 0.35), 4.2)
    area("left", (-0.6, -0.25, 0.3), (0.3, 0.6), 2.4)
    area("right", (0.6, -0.25, 0.3), (0.3, 0.6), 2.4)


def _size(product):
    """Height and width of a built product, in millimetres."""
    bpy.context.view_layer.update()
    points = [
        part.matrix_world @ Vector(corner)
        for part in product.children
        for corner in part.bound_box
    ]
    xs = [p.x for p in points]
    zs = [p.z for p in points]
    return (max(zs) - min(zs)) / MM, (max(xs) - min(xs)) / MM


def main():
    arguments = sys.argv[sys.argv.index("--") + 1 :]
    slug = arguments[0]
    samples = int(arguments[1]) if len(arguments) > 1 else 96
    still = len(arguments) > 3 and arguments[2] == "still"
    shot = {} if still else dict(SHOTS.get(slug, {}))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    product = build(slug)
    if not shot:
        # Front on, the product filling a tall frame: a still for the website,
        # or a first comparison before a camera is matched to the photo.
        height, width = _size(product)
        # A 2:3 frame with a little room around the product.
        view = max(width * 1.25, height * 1.12 * 2 / 3)
        shot.update(distance=420, height=height * 0.62, look=height / 2,
                    view=view, turn=-14 if still else 0, size=(600, 900), shift=0)
    product.rotation_euler.z = math.radians(shot["turn"])
    studio()
    if still:
        bpy.data.objects["sweep"].hide_render = True
        scene.render.film_transparent = True

    camera = bpy.data.cameras.new("camera")
    camera.sensor_fit = "HORIZONTAL"
    camera.angle = 2 * math.atan(shot["view"] / 2 / shot["distance"])
    # The studio photos keep verticals upright, so shift the lens instead of tilting.
    camera.shift_y = (shot["look"] - shot["height"]) / shot["view"]
    camera.shift_x = -shot["shift"] / shot["view"]
    camera.clip_start = 0.01
    obj = bpy.data.objects.new("camera", camera)
    obj.location = (0, -shot["distance"] * MM, shot["height"] * MM)
    obj.rotation_euler = (math.pi / 2, 0, 0)
    scene.collection.objects.link(obj)
    scene.camera = obj

    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 16
    scene.cycles.transmission_bounces = 12
    scene.render.resolution_x, scene.render.resolution_y = shot["size"]
    # The website uses the same neutral tone mapping, which keeps label colours true.
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.view_settings.exposure = 0.1
    output = (
        Path(arguments[3])
        if still
        else Path(__file__).resolve().parents[1] / "renders" / f"{slug}.png"
    )
    scene.render.filepath = str(output)
    bpy.ops.render.render(write_still=True)
    print("Saved", output)


main()
