"""Marble furniture shared by the shelf section (1.5) and the showroom halls.

Everything here is in Blender axes: X right, Y away from the viewer, Z up, metres.
"""

import bmesh
import bpy

from . import marble
from . import materials as m

# Each compartment shows its own piece of the print, so repeats are hard to see.
VARIANTS = [
    dict(),
    dict(flip=(True, False), shift=(0.6, 0.2)),
    dict(flip=(False, True), shift=(0.2, 0.9)),
    dict(flip=(True, True), shift=(0.9, 0.5)),
    dict(shift=(0.4, 0.1)),
    dict(flip=(True, False), shift=(0.1, 0.7)),
]


def link(obj, collection=None):
    (collection or bpy.context.scene.collection).objects.link(obj)
    return obj


def slab(name, x, y, z, w, d, h, material, bevel=0.0015, variant=0, collection=None, scale=None,
         turn=False):
    """A box centred on x, y, z. Marble parts get real-size print UVs, or a larger
    print on parts bigger than the print itself, which would otherwise mirror visibly."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(x, y, z), verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect="EDGES")
    bm.normal_update()
    if scale is None:
        # Parts of the 1.5 shelf are all smaller than the print and keep it at real size.
        scale = 2.6 if max(w, d, h) > 0.8 else 1.0
    marble.print_uvs(bm, bm.loops.layers.uv.new("print"), scale=scale, turn=turn,
                     **VARIANTS[variant % len(VARIANTS)])
    bm.to_mesh(mesh)
    bm.free()
    obj = link(bpy.data.objects.new(name, mesh), collection)
    mesh.materials.append(material)
    return obj


def join(name, parts):
    bpy.ops.object.select_all(action="DESELECT")
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = name
    return obj


def shelf_unit(vinyl, gold, width, depth, height, panel, board, boards, name="room__shelf",
               collection=None):
    """The clinic's marble shelf: open compartments, a drawer, gold foil on the front edges.

    The front stands on y = 0 and the back runs to y = depth. Returns the marble
    body and the trim as two objects.
    """
    half = width / 2

    def box(part, x, y, z, w, h, d, material, bevel=0.0015, variant=0):
        # Written in the website's axes (Y up, Z towards the viewer), as in 1.5.
        return slab(part, x, -z, y, w, d, h, material, bevel, variant, collection)

    parts = []
    # Sides in one piece per compartment, like the back, so the print never repeats.
    levels = [height] + boards + [0.0]
    for side in (-1, 1):
        for index, (upper, lower) in enumerate(zip(levels, levels[1:])):
            parts.append(box(f"side_{side}_{index}", side * (half - panel / 2), (upper + lower) / 2,
                             -depth / 2, panel, upper - lower, depth, vinyl, 0,
                             index + (3 if side > 0 else 0)))
    parts.append(box("roof", 0, height - board / 2, -depth / 2, width - 2 * panel,
                     board, depth, vinyl, variant=2))
    # One back piece per compartment, each with its own view of the print.
    edges = [height - board] + list(boards) + [0.035]
    for index, (upper, lower) in enumerate(zip(edges, edges[1:])):
        parts.append(box(f"back_{index}", 0, (upper + lower) / 2, -depth + 0.004,
                         width - 2 * panel, upper - lower, 0.008, vinyl, 0, index + 1))
    for index, top in enumerate(boards):
        parts.append(box(f"board_{index}", 0, top - board / 2, -depth / 2 + 0.006,
                         width - 2 * panel, board, depth - 0.012, vinyl, variant=index + 1))
    drawer_top = boards[-1] - board
    parts.append(box("drawer", 0, (drawer_top + 0.035) / 2, -0.004, width - 2 * panel - 0.006,
                     drawer_top - 0.035, 0.008, vinyl, 0.003, variant=0))
    parts.append(box("plinth", 0, 0.0175, -depth / 2, width - 2 * panel, 0.035,
                     depth - 0.02, vinyl))
    unit = join(name, parts)

    # Gold foil on the front edges, and the drawer handle.
    trims = []
    for side in (-1, 1):
        trims.append(box(f"trim_{side}", side * (half - panel / 2), height / 2, 0.0012,
                         panel + 0.004, height, 0.0025, gold, 0.001))
    chrome = m.plastic("chrome", "#d9d7d2", 0.18)
    chrome.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 1
    handle = box("handle", 0, drawer_top - 0.13, 0.012, 0.13, 0.012, 0.012, chrome, 0.003)
    trim = join(name.replace("shelf", "trim") if "shelf" in name else f"{name}__trim",
                trims + [handle])
    return unit, trim
