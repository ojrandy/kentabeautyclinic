"""Products placed in the showroom as instances of one built copy each.

Every product is built once per detail level into its own hidden collection,
then placed as many times as needed. Products face -Y and stand on the origin,
as in the GLB files, so `turn` is the angle about Z away from facing the front.
"""

import math

import bpy
import numpy as np

from .products import build

_KITS = {}
_SIZES = {}


def kit(slug, detail="shelf"):
    key = (slug, detail)
    if key in _KITS:
        return _KITS[key]
    collection = bpy.data.collections.new(f"kit__{slug}__{detail}")
    bpy.context.scene.collection.children.link(collection)
    root = build(slug, "hero" if detail == "hero" else "shelf")
    parts = [root, *root.children_recursive]
    for obj in parts:
        for owner in list(obj.users_collection):
            owner.objects.unlink(obj)
        collection.objects.link(obj)
    bpy.context.view_layer.update()
    points = []
    for obj in parts:
        if obj.type != "MESH" or not obj.data.vertices:
            continue
        co = np.empty(len(obj.data.vertices) * 3)
        obj.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        world = np.array(obj.matrix_world)
        points.append(co @ world[:3, :3].T + world[:3, 3])
    points = np.concatenate(points)
    low, high = points.min(axis=0), points.max(axis=0)
    _SIZES[slug] = (high[0] - low[0], high[1] - low[1], high[2])
    bpy.context.view_layer.layer_collection.children[collection.name].exclude = True
    _KITS[key] = collection
    return collection


def size(slug):
    """Width, depth and height of a product, in metres."""
    kit(slug)
    return _SIZES[slug]


def place(slug, parent, location, turn=0.0, detail="shelf", name=None):
    obj = bpy.data.objects.new(name or f"stock__{slug}", None)
    obj.instance_type = "COLLECTION"
    obj.instance_collection = kit(slug, detail)
    obj.location = location
    obj.rotation_euler = (0, 0, turn)
    obj.parent = parent
    for owner in parent.users_collection:
        owner.objects.link(obj)
    return obj


def showcase(slug, parent, location, hall, turn=0.0):
    """The copy a visitor taps. It is full detail, and the tap areas in 2.3 find it
    by its `showcase` property."""
    obj = place(slug, parent, location, turn, "hero", f"hall__{hall}__{slug}")
    obj["showcase"] = slug
    obj["hall"] = hall
    return obj


def _jitter(seed):
    value = math.sin(seed * 12.9898) * 43758.5453
    return value - math.floor(value) - 0.5


def row(slug, parent, x0, x1, y, z, high=1, gap=0.012, seed=0, turn=0.0):
    """Fills x0..x1 with copies standing in a line, `high` copies tall.
    Returns the x positions used, so a showcase copy can replace one."""
    width, depth, height = size(slug)
    count = max(1, int((x1 - x0 + gap) // (width + gap)))
    pitch = (x1 - x0 - width) / max(1, count - 1) if count > 1 else 0
    start = x0 + width / 2 if count > 1 else (x0 + x1) / 2
    xs = []
    for i in range(count):
        x = start + i * pitch
        xs.append(x)
        for level in range(high):
            s = seed * 97 + i * 13 + level * 7
            place(slug, parent, (x + _jitter(s) * 0.004, y + _jitter(s + 3) * 0.006,
                                 z + level * (height + 0.0015)),
                  turn + _jitter(s + 5) * 0.12)
    return xs


def block(slug, parent, x0, x1, y0, y1, z, high=1, gap=0.012, seed=0, turn=0.0):
    """Rows from the front (y0) to the back (y1)."""
    width, depth, height = size(slug)
    rows = max(1, int((y1 - y0 + gap) // (depth + gap)))
    for r in range(rows):
        y = y0 + depth / 2 + r * (depth + gap)
        row(slug, parent, x0, x1, y, z, high, gap, seed * 31 + r, turn)
