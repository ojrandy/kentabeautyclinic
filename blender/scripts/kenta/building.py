"""The shell of the showroom: floor, walls, ceiling, roof, ground, sky and light.

The ceiling and its light panels hide themselves from above: a camera looking
down sees straight through them into the halls, while from inside they are
solid, and they stop daylight reaching the halls. So the same scene serves the
cut-away view and every eye-level view, and the fly-in clips need no switch.
"""

import math

import bpy
from mathutils import Vector

from . import fixtures, props
from . import materials as m
from . import showroom as plan


def collection(name, parent=None):
    found = bpy.data.collections.get(name)
    if found:
        return found
    created = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(created)
    return created


def from_below(material):
    """Wraps a material so it is solid from below and invisible from above."""
    tree, links = material.node_tree, material.node_tree.links
    output = tree.nodes["Material Output"]
    surface = output.inputs["Surface"].links[0].from_socket
    geometry = tree.nodes.new("ShaderNodeNewGeometry")
    clear = tree.nodes.new("ShaderNodeBsdfTransparent")
    mix = tree.nodes.new("ShaderNodeMixShader")
    links.new(geometry.outputs["Backfacing"], mix.inputs["Fac"])
    links.new(surface, mix.inputs[1])
    links.new(clear.outputs["BSDF"], mix.inputs[2])
    links.new(mix.outputs["Shader"], output.inputs["Surface"])
    material.use_backface_culling = False
    return material


def floor(where):
    holder = props.group("room__floor", collection=where)
    x0, x1 = plan.LEFT - plan.OUTER / 2, plan.RIGHT + plan.OUTER / 2
    y0, y1 = plan.FRONT - plan.OUTER / 2, plan.BACK + plan.OUTER / 2
    props.quad(holder, "room__floor_tiles", [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)],
               m.floor_tiles())
    # The model base the building stands on.
    plinth = m.plastic("plinth_stone", "#d6cec2", 0.6)
    props.box(holder, "room__plinth", 0, 0, -0.35, x1 - x0 + 0.6, y1 - y0 + 0.6, 0.349, plinth, 0.01)


def walls(where):
    paint = props.paint()
    holder = props.group("room__walls", collection=where)
    for index, ((ax, ay), (bx, by), thick, openings) in enumerate(plan.WALLS):
        length = math.hypot(bx - ax, by - ay)
        ux, uy = (bx - ax) / length, (by - ay) / length
        cuts = [0.0] + [d for gap in openings for d in gap] + [length]
        # Outside walls run past the corners so the joins are closed.
        extra = thick / 2 if thick == plan.OUTER else 0
        for piece, (start, end) in enumerate(zip(cuts[::2], cuts[1::2])):
            if end - start < 1e-3:
                continue
            s = start - (extra if start == 0 else 0)
            e = end + (extra if end == length else 0)
            mid = (s + e) / 2
            cx, cy = ax + ux * mid, ay + uy * mid
            w, d = (e - s, thick) if abs(ux) > 0.5 else (thick, e - s)
            props.box(holder, f"room__wall_{index}_{piece}", cx, cy, 0, w, d, plan.WALL_HEIGHT,
                      paint, 0.006)


def shopfront(where):
    """Glass across the front of the entrance, in gold frames, with double doors."""
    holder = props.group("room__shopfront", collection=where)
    gold = m.gold_polished()
    pane = props.glass("shopfront_glass", "#f1f6f4")
    y = plan.FRONT
    posts = [-4, -2.4, -0.9, 0.9, 2.4, 4]
    for x in posts:
        props.box(holder, f"room__mullion_{x}", x, y, 0, 0.07, 0.12, plan.WALL_HEIGHT, gold, 0.006)
    props.box(holder, "room__transom", 0, y, 2.6, 8, 0.12, 0.07, gold, 0.006)
    props.box(holder, "room__sill", 0, y, 0, 8, 0.14, 0.05, gold, 0.006)
    for left, right in zip(posts, posts[1:]):
        props.box(holder, f"room__pane_{left}", (left + right) / 2, y, 0.05, right - left - 0.07,
                  0.016, plan.WALL_HEIGHT - 0.05, pane, 0)
    for side in (-1, 1):
        props.box(holder, f"room__handle_{side}", side * 0.12, y - 0.07, 0.9, 0.025, 0.04, 0.6,
                  gold, 0.008)


def ceiling(where):
    """One sheet over every hall, and a light panel in each, hidden from above."""
    holder = props.group("room__ceiling", collection=where)
    sheet = from_below(props.paint("ceiling_paint", "#f6f4f0", 0.9).copy())
    sheet.name = "ceiling_from_below"
    # Just under the wall tops, which stay visible and sunlit from above.
    z = plan.WALL_HEIGHT - 0.03
    x0, x1, y0, y1 = plan.LEFT, plan.RIGHT, plan.FRONT, plan.BACK
    # Faces down, so from above it is seen from the back and disappears.
    props.quad(holder, "room__ceiling_sheet", [(x0, y0, z), (x0, y1, z), (x1, y1, z), (x1, y0, z)],
               sheet)
    panel = from_below(props.glow("ceiling_panel", "#fff4e6", 1.2).copy())
    panel.name = "ceiling_panel_from_below"
    for hall in plan.HALLS:
        if hall.key == "glow-oil":
            continue
        hx0, hy0, hx1, hy1 = hall.rect
        cx, cy = (hx0 + hx1) / 2, (hy0 + hy1) / 2
        w, d = (hx1 - hx0) * 0.34, (hy1 - hy0) * 0.34
        zz = z - 0.01
        props.quad(holder, f"room__ceiling_light_{hall.key}",
                   [(cx - w / 2, cy - d / 2, zz), (cx - w / 2, cy + d / 2, zz),
                    (cx + w / 2, cy + d / 2, zz), (cx + w / 2, cy - d / 2, zz)], panel)


def roof(where):
    """The closed roof with the logo printed on a glass skylight. Its parts hang
    from `roof`, which the roof-lift clip moves."""
    holder = props.group("roof", collection=where)
    membrane = m.plastic("roof_membrane", "#ecebe7", 0.7)
    gold = m.gold_polished()
    z = plan.WALL_HEIGHT + 0.02
    thick = 0.28
    x0, x1 = plan.LEFT - plan.OUTER / 2 - 0.1, plan.RIGHT + plan.OUTER / 2 + 0.1
    y0, y1 = plan.FRONT - plan.OUTER / 2 - 0.1, plan.BACK + plan.OUTER / 2 + 0.1
    sx0, sy0, sx1, sy1 = plan.SKYLIGHT
    # Four slabs round the skylight opening.
    for name, (ax, ay, bx, by) in {
        "front": (x0, y0, x1, sy0),
        "back": (x0, sy1, x1, y1),
        "left": (x0, sy0, sx0, sy1),
        "right": (sx1, sy0, x1, sy1),
    }.items():
        props.box(holder, f"roof__{name}", (ax + bx) / 2, (ay + by) / 2, z, bx - ax, by - ay,
                  thick, membrane, 0.01)
    # A gold band round the edge, and a low parapet.
    top = z + thick
    for side, (cx, cy, w, d) in {
        "front": (0, y0, x1 - x0, 0.06), "back": (0, y1, x1 - x0, 0.06),
        "left": (x0, 0, 0.06, y1 - y0), "right": (x1, 0, 0.06, y1 - y0),
    }.items():
        props.box(holder, f"roof__band_{side}", cx, cy, z + 0.06, w + 0.06, d, 0.12, gold, 0.004)
        pw, pd = (w + 0.06, 0.15) if side in ("front", "back") else (0.15, d + 0.06)
        props.box(holder, f"roof__parapet_{side}", cx, cy, top, pw, pd, 0.22, membrane, 0.01)
    # Skylight: gold frame and glass with the logo.
    frame = 0.12
    for side, (cx, cy, w, d) in {
        "front": ((sx0 + sx1) / 2, sy0, sx1 - sx0 + frame, frame),
        "back": ((sx0 + sx1) / 2, sy1, sx1 - sx0 + frame, frame),
        "left": (sx0, (sy0 + sy1) / 2, frame, sy1 - sy0 + frame),
        "right": (sx1, (sy0 + sy1) / 2, frame, sy1 - sy0 + frame),
    }.items():
        props.box(holder, f"roof__skylight_{side}", cx, cy, top - 0.05, w, d, 0.14, gold, 0.006)
    for i in range(1, 4):
        x = sx0 + (sx1 - sx0) * i / 4
        props.box(holder, f"roof__skylight_bar_{i}", x, (sy0 + sy1) / 2, top - 0.01, 0.05,
                  sy1 - sy0, 0.05, gold, 0.004)
    props.quad(holder, "roof__skylight_glass",
               [(sx0, sy0, top), (sx1, sy0, top), (sx1, sy1, top), (sx0, sy1, top)], skylight())
    return holder


def skylight():
    """Pale glass, with the logo printed on it."""
    mat = bpy.data.materials.get("skylight")
    if mat:
        return mat
    mat = bpy.data.materials.new("skylight")
    mat.use_nodes = True
    tree, links = mat.node_tree, mat.node_tree.links
    output = tree.nodes["Material Output"]
    glass = tree.nodes["Principled BSDF"]
    glass.inputs["Base Color"].default_value = (*m._linear("#dfece8"), 1)
    glass.inputs["Roughness"].default_value = 0.05
    glass.inputs["Metallic"].default_value = 0.0
    glass.inputs["Coat Weight"].default_value = 1.0
    # Seen from above it reads as tinted glass over the room, not as a hole.
    glass.inputs["Alpha"].default_value = 0.78
    ink = tree.nodes.new("ShaderNodeBsdfPrincipled")
    ink.inputs["Roughness"].default_value = 0.35
    image = tree.nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(str(props.ART / "skylight.png"), check_existing=True)
    links.new(image.outputs["Color"], ink.inputs["Base Color"])
    mix = tree.nodes.new("ShaderNodeMixShader")
    links.new(image.outputs["Alpha"], mix.inputs["Fac"])
    links.new(glass.outputs["BSDF"], mix.inputs[1])
    links.new(ink.outputs["BSDF"], mix.inputs[2])
    links.new(mix.outputs["Shader"], output.inputs["Surface"])
    return mat


def ground(where):
    """A soft stone forecourt around the model, fading into the backdrop."""
    holder = props.group("room__ground", collection=where)
    mat = bpy.data.materials.get("ground") or bpy.data.materials.new("ground")
    mat.use_nodes = True
    tree, links = mat.node_tree, mat.node_tree.links
    shader = tree.nodes["Principled BSDF"]
    coords = tree.nodes.new("ShaderNodeTexCoord")
    gradient = tree.nodes.new("ShaderNodeTexGradient")
    gradient.gradient_type = "SPHERICAL"
    mapping = tree.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1 / 70, 1 / 70, 1)
    links.new(coords.outputs["Object"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], gradient.inputs["Vector"])
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*m._linear("#d9d3c8"), 1)
    ramp.color_ramp.elements[1].position = 0.6
    ramp.color_ramp.elements[1].color = (*m._linear("#cfc8bd"), 1)
    links.new(gradient.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = 0.75
    size = 140
    props.quad(holder, "room__ground_plane",
               [(-size, -size, -0.35), (size, -size, -0.35), (size, size, -0.35), (-size, size, -0.35)],
               mat)


def sky():
    world = bpy.data.worlds.new("showroom_sky")
    world.use_nodes = True
    background = world.node_tree.nodes["Background"]
    background.inputs["Color"].default_value = (*m._linear("#f1ece4"), 1)
    background.inputs["Strength"].default_value = 0.9
    bpy.context.scene.world = world


def _light(name, kind, location, target, energy, colour, where, size=None, spot=None):
    data = bpy.data.lights.new(name, kind)
    data.energy = energy
    data.color = colour
    if kind == "AREA":
        data.shape = "RECTANGLE"
        data.size, data.size_y = size
    if kind == "SPOT":
        data.spot_size = math.radians(spot)
        data.spot_blend = 0.6
        data.shadow_soft_size = 0.05
    if kind == "SUN":
        data.angle = math.radians(8)
    obj = bpy.data.objects.new(name, data)
    obj.location = location
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    obj.visible_camera = False
    fixtures.link(obj, where)
    return obj


WARM = (1.0, 0.9, 0.78)


DAY = (0.93, 0.96, 1.0)


def daylight(where):
    """Late-morning sun from the front left, for the outside and the roof, and the
    daylight it lets in. The ceiling keeps the sun out of the halls, so the light
    through the shopfront and the skylight is added as soft cool panels."""
    _light("light__sun", "SUN", (-30, -40, 50), (0, 0, 0), 3.2, (1.0, 0.96, 0.9), where)
    _light("light__shopfront", "AREA", (0, plan.FRONT + 0.25, 1.7), (0, -6.0, 0.6), 260, DAY,
           where, (7.6, 3.0))
    sx0, sy0, sx1, sy1 = plan.SKYLIGHT
    # Under the skylight, inside the routine table's walls.
    _light("light__skylight", "AREA", (0, (sy0 + sy1) / 2, plan.WALL_HEIGHT - 0.06),
           (0, (sy0 + sy1) / 2, 0), 320, DAY, where, (7.4, sy1 - sy0))


def hall_light(hall, where, strength=1.0, colour=WARM):
    """A soft ceiling light over the whole hall."""
    x0, y0, x1, y1 = hall.rect
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    area = (x1 - x0) * (y1 - y0)
    return _light(f"light__{hall.key}", "AREA", (cx, cy, plan.WALL_HEIGHT - 0.05), (cx, cy, 0),
                  9 * area * strength, colour, where, ((x1 - x0) * 0.55, (y1 - y0) * 0.55))


def spot(name, location, target, energy, where, angle=28, colour=WARM):
    return _light(name, "SPOT", location, target, energy, colour, where, spot=angle)


def area(name, location, target, energy, size, where, colour=WARM):
    return _light(name, "AREA", location, target, energy, colour, where, size)
