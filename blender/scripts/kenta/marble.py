"""The clinic's marble-effect vinyl, lifted from a photo by scripts/build-marble.mts.

Parts carry a "print" UV map in real size (see `print_uvs`). Each part can show
the print flipped, so neighbouring compartments do not repeat visibly.
"""

from pathlib import Path

import bpy

TEXTURES = Path(__file__).resolve().parents[2] / "textures"
# The drawer front the print was taken from, in metres.
TILE = (0.774, 0.351)


def print_uvs(bm, uv_layer, flip=(False, False), shift=(0.0, 0.0), turn=False, scale=1.0):
    """Projects each face along its main axis at real size, starting from the
    part's own corner, so a part shows one unbroken piece of the print.
    `shift` slides the piece within the print, as a share of the spare room.
    `scale` enlarges the print, for wall-sized slabs in the showroom."""
    tile = (TILE[0] * scale, TILE[1] * scale)
    lows = [min(v.co[i] for v in bm.verts) for i in range(3)]
    highs = [max(v.co[i] for v in bm.verts) for i in range(3)]
    for face in bm.faces:
        axis = max(range(3), key=lambda i: abs(face.normal[i]))
        across, up = {0: (1, 2), 1: (0, 2), 2: (0, 1)}[axis]
        if turn:
            across, up = up, across
        spare_u = max(0.0, 1 - (highs[across] - lows[across]) / tile[0])
        spare_v = max(0.0, 1 - (highs[up] - lows[up]) / tile[1])
        for loop in face.loops:
            co = loop.vert.co
            u = (co[across] - lows[across]) / tile[0] + shift[0] * spare_u
            v = (co[up] - lows[up]) / tile[1] + shift[1] * spare_v
            loop[uv_layer].uv = (1 - u if flip[0] else u, 1 - v if flip[1] else v)


def cylinder_uvs(bm, uv_layer, radius, scale=1.0, centre=(0.0, 0.0)):
    """Wraps the print round a cylinder by arc length, and lays it flat on the caps."""
    import math

    tile = (TILE[0] * scale, TILE[1] * scale)
    for face in bm.faces:
        cap = abs(face.normal.z) > 0.7
        middle = face.calc_center_median()
        seam = math.atan2(middle.y - centre[1], middle.x - centre[0])
        for loop in face.loops:
            co = loop.vert.co
            x, y = co.x - centre[0], co.y - centre[1]
            if cap:
                u, v = (x + radius) / tile[0], (y + radius) / tile[1]
            else:
                angle = math.atan2(y, x)
                # Keep a face's corners on the same side of the seam.
                if angle - seam > math.pi:
                    angle -= 2 * math.pi
                elif seam - angle > math.pi:
                    angle += 2 * math.pi
                u, v = (angle + math.pi) * radius / tile[0], co.z / tile[1]
            loop[uv_layer].uv = (u, v)


def material(name="marble_vinyl"):
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree, links = mat.node_tree, mat.node_tree.links
    shader = tree.nodes["Principled BSDF"]
    uv = tree.nodes.new("ShaderNodeUVMap")
    uv.uv_map = "print"

    def image(file, colour):
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(TEXTURES / file), check_existing=True)
        node.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
        node.extension = "MIRROR"
        links.new(uv.outputs["UV"], node.inputs["Vector"])
        return node

    colour = image("marble-print.png", True)
    gold = image("marble-metal.png", False)
    links.new(colour.outputs["Color"], shader.inputs["Base Color"])
    # The foil is part mirror, part print, which keeps it bright from any angle.
    metal = tree.nodes.new("ShaderNodeMath")
    metal.operation = "MULTIPLY"
    metal.inputs[1].default_value = 0.55
    links.new(gold.outputs["Color"], metal.inputs[0])
    links.new(metal.outputs["Value"], shader.inputs["Metallic"])
    rough = tree.nodes.new("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value = 0.12
    rough.inputs["To Max"].default_value = 0.26
    links.new(gold.outputs["Color"], rough.inputs["Value"])
    links.new(rough.outputs["Result"], shader.inputs["Roughness"])
    return mat
