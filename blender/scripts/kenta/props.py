"""Furniture, plants and signs for the showroom, from the clinic's own pieces:
emerald velvet seats, snake plants, topiary balls, the roll-up banner and
framed certificates. Everything is built at the origin facing -Y, then parented.
"""

import math
from pathlib import Path

import bmesh
import bpy

from . import fixtures, marble
from . import materials as m

ART = Path(__file__).resolve().parents[2] / "textures/generated/showroom"


# Materials -------------------------------------------------------------------


def _material(name):
    existing = bpy.data.materials.get(name)
    if existing:
        return existing, None
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    return mat, mat.node_tree.nodes["Principled BSDF"]


def paint(name="wall_paint", colour="#e8e1d7", roughness=0.85):
    return m.plastic(name, colour, roughness)


def velvet():
    """The emerald velvet of the clinic's seats (kenta11)."""
    mat, shader = _material("velvet_emerald")
    if shader:
        shader.inputs["Base Color"].default_value = (*m._linear("#0c3a29"), 1)
        shader.inputs["Roughness"].default_value = 0.85
        shader.inputs["Sheen Weight"].default_value = 1.0
        shader.inputs["Sheen Roughness"].default_value = 0.35
        shader.inputs["Sheen Tint"].default_value = (*m._linear("#5f9c7e"), 1)
    return mat


def glow(name, colour, strength):
    """A surface that gives light: backlit panels, lamp diffusers."""
    mat, shader = _material(name)
    if shader:
        shader.inputs["Base Color"].default_value = (*m._linear(colour), 1)
        shader.inputs["Emission Color"].default_value = (*m._linear(colour), 1)
        shader.inputs["Emission Strength"].default_value = strength
    return mat


def glass(name="glass", colour="#f3f8f6", roughness=0.02):
    return m.clear(name, colour, ior=1.5, roughness=roughness)


def leaf(name="leaf", colour="#2d5a2b", roughness=0.45):
    """Leaves vary a little from plant to plant."""
    mat, shader = _material(name)
    if shader:
        tree, links = mat.node_tree, mat.node_tree.links
        # Small leaves: lit faces with dark gaps between them, raised by a bump.
        coords = tree.nodes.new("ShaderNodeTexCoord")
        cells = tree.nodes.new("ShaderNodeTexVoronoi")
        cells.feature = "DISTANCE_TO_EDGE"
        cells.inputs["Scale"].default_value = 70
        links.new(coords.outputs["Object"], cells.inputs["Vector"])
        tone = tree.nodes.new("ShaderNodeTexVoronoi")
        tone.inputs["Scale"].default_value = 70
        links.new(coords.outputs["Object"], tone.inputs["Vector"])
        ramp = tree.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (*m._linear(colour), 1)
        ramp.color_ramp.elements[1].color = (*m._linear("#5d8a3a"), 1)
        links.new(tone.outputs["Color"], ramp.inputs["Fac"])
        gaps = tree.nodes.new("ShaderNodeMapRange")
        gaps.inputs["From Max"].default_value = 0.12
        gaps.inputs["To Min"].default_value = 0.25
        links.new(cells.outputs["Distance"], gaps.inputs["Value"])
        shade = tree.nodes.new("ShaderNodeMix")
        shade.data_type = "RGBA"
        shade.blend_type = "MULTIPLY"
        shade.inputs["Factor"].default_value = 1
        links.new(ramp.outputs["Color"], shade.inputs[6])
        links.new(gaps.outputs["Result"], shade.inputs[7])
        links.new(shade.outputs[2], shader.inputs["Base Color"])
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.6
        bump.inputs["Distance"].default_value = 0.01
        links.new(cells.outputs["Distance"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], shader.inputs["Normal"])
        shader.inputs["Roughness"].default_value = roughness
        mat.use_backface_culling = False
    return mat


def snake_leaf():
    """Sansevieria: dark green bands and a yellow edge."""
    mat, shader = _material("snake_leaf")
    if shader:
        tree, links = mat.node_tree, mat.node_tree.links
        uv = tree.nodes.new("ShaderNodeUVMap")
        sep = tree.nodes.new("ShaderNodeSeparateXYZ")
        links.new(uv.outputs["UV"], sep.inputs["Vector"])
        # Bands across the leaf.
        wave = tree.nodes.new("ShaderNodeTexWave")
        wave.inputs["Scale"].default_value = 6
        wave.inputs["Distortion"].default_value = 6
        links.new(uv.outputs["UV"], wave.inputs["Vector"])
        bands = tree.nodes.new("ShaderNodeValToRGB")
        bands.color_ramp.elements[0].color = (*m._linear("#1d3a1f"), 1)
        bands.color_ramp.elements[1].color = (*m._linear("#3f6b37"), 1)
        links.new(wave.outputs["Fac"], bands.inputs["Fac"])
        # u runs across the leaf: the edges are yellow.
        edge = tree.nodes.new("ShaderNodeMath")
        edge.operation = "PINGPONG"
        edge.inputs[1].default_value = 0.5
        links.new(sep.outputs["X"], edge.inputs[0])
        step = tree.nodes.new("ShaderNodeMapRange")
        step.inputs["From Min"].default_value = 0.06
        step.inputs["From Max"].default_value = 0.09
        links.new(edge.outputs["Value"], step.inputs["Value"])
        mix = tree.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.inputs[7].default_value = (*m._linear("#3f6b37"), 1)
        mix.inputs[6].default_value = (*m._linear("#c9c15a"), 1)
        links.new(step.outputs["Result"], mix.inputs["Factor"])
        links.new(bands.outputs["Color"], mix.inputs[7])
        links.new(mix.outputs[2], shader.inputs["Base Color"])
        shader.inputs["Roughness"].default_value = 0.4
        mat.use_backface_culling = False
    return mat


def rug():
    """The dark animal-print rug in the clinic's lounge (kenta11)."""
    mat, shader = _material("rug_print")
    if shader:
        tree, links = mat.node_tree, mat.node_tree.links
        coords = tree.nodes.new("ShaderNodeTexCoord")
        mapping = tree.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (1.0, 2.6, 1.0)
        links.new(coords.outputs["Object"], mapping.inputs["Vector"])
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 4.5
        noise.inputs["Detail"].default_value = 2
        noise.inputs["Distortion"].default_value = 0.6
        links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
        ramp = tree.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.interpolation = "EASE"
        ramp.color_ramp.elements[0].position = 0.47
        ramp.color_ramp.elements[0].color = (*m._linear("#a88458"), 1)
        ramp.color_ramp.elements[1].position = 0.53
        ramp.color_ramp.elements[1].color = (*m._linear("#1c1612"), 1)
        links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
        links.new(ramp.outputs["Color"], shader.inputs["Base Color"])
        shader.inputs["Roughness"].default_value = 0.95
        shader.inputs["Sheen Weight"].default_value = 0.6
    return mat


def picture(name, file, roughness=0.4, alpha=False):
    """A printed image: the banner, a certificate, the sign."""
    mat, shader = _material(f"art__{name}")
    if shader:
        tree, links = mat.node_tree, mat.node_tree.links
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(ART / file), check_existing=True)
        links.new(node.outputs["Color"], shader.inputs["Base Color"])
        shader.inputs["Roughness"].default_value = roughness
        if alpha:
            links.new(node.outputs["Alpha"], shader.inputs["Alpha"])
    return mat


def screen_material():
    mat, shader = _material("art__screen")
    if shader:
        tree, links = mat.node_tree, mat.node_tree.links
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(ART / "screen.png"), check_existing=True)
        links.new(node.outputs["Color"], shader.inputs["Emission Color"])
        shader.inputs["Base Color"].default_value = (0.01, 0.01, 0.01, 1)
        shader.inputs["Roughness"].default_value = 0.08
        shader.inputs["Emission Strength"].default_value = 1.4
    return mat


# Shapes ----------------------------------------------------------------------


def group(name, parent=None, location=(0, 0, 0), turn=0.0, collection=None):
    """An empty that a piece of furniture is built under."""
    obj = bpy.data.objects.new(name, None)
    obj.location = location
    obj.rotation_euler = (0, 0, turn)
    if parent:
        obj.parent = parent
        collection = collection or parent.users_collection[0]
    fixtures.link(obj, collection)
    return obj


def box(parent, name, x, y, z, w, d, h, material, bevel=0.004, variant=0, turn=False):
    """A box whose bottom sits at z, parented to `parent`."""
    obj = fixtures.slab(name, x, y, z + h / 2, w, d, h, material, bevel, variant,
                        parent.users_collection[0], turn=turn)
    obj.parent = parent
    return obj


def slabs(parent, name, x, y, z, w, d, h, material, piece=1.1, seed=0, bevel=0.003, turn=True):
    """A large marble surface laid as separate slabs along its longer side, each
    showing its own piece of the print, with a hairline joint between them."""
    along_x = w >= d
    length = w if along_x else d
    count = max(1, math.ceil(length / piece - 0.05))
    size = length / count
    for i in range(count):
        offset = -length / 2 + (i + 0.5) * size
        cx, cy = (x + offset, y) if along_x else (x, y + offset)
        pw, pd = (size - 0.002, d) if along_x else (w, size - 0.002)
        box(parent, f"{name}_{i}", cx, cy, z, pw, pd, h, material, bevel, seed + i * 7, turn)


def cylinder(parent, name, x, y, z, radius, height, material, segments=48, bevel=0.0,
             radius_top=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=radius,
                          radius2=radius if radius_top is None else radius_top, depth=height)
    bmesh.ops.translate(bm, vec=(x, y, z + height / 2), verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if not e.is_wire and
                                  abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6],
                        offset=bevel, segments=3, affect="EDGES")
    marble.cylinder_uvs(bm, bm.loops.layers.uv.new("print"), radius,
                        3.0 if radius > 0.3 else 1.0, (x, y))
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = fixtures.link(bpy.data.objects.new(name, mesh), parent.users_collection[0])
    obj.parent = parent
    mesh.materials.append(material)
    _sharp_caps(obj)
    return obj


def _sharp_caps(obj, angle=40):
    obj.data.set_sharp_from_angle(angle=math.radians(angle))


def sphere(parent, name, x, y, z, radius, material, subdivisions=3, bumps=0.0):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=radius)
    if bumps:
        # Leafy clumps: push each vertex out by a smooth hash of its direction.
        for v in bm.verts:
            n = v.co.normalized()
            wobble = (math.sin(n.x * 11.3 + n.y * 7.1) * math.cos(n.z * 9.7 + n.x * 3.3)
                      + 0.5 * math.sin(n.y * 23.0 + n.z * 19.0))
            v.co *= 1 + bumps * wobble
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = fixtures.link(bpy.data.objects.new(name, mesh), parent.users_collection[0])
    obj.parent = parent
    # Placed by its centre, so it can be squashed in place.
    obj.location = (x, y, z)
    mesh.materials.append(material)
    return obj


def quad(parent, name, corners, material, uvs=((0, 0), (1, 0), (1, 1), (0, 1))):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(corners, [], [(0, 1, 2, 3)])
    layer = mesh.uv_layers.new(name="UVMap")
    for loop, uv in zip(layer.data, uvs):
        loop.uv = uv
    obj = fixtures.link(bpy.data.objects.new(name, mesh), parent.users_collection[0])
    obj.parent = parent
    mesh.materials.append(material)
    return obj


def panel(parent, name, x, y, z, w, h, material, facing=-1):
    """An upright picture facing -Y (or +Y), its bottom edge at z."""
    xs = (x - w / 2, x + w / 2) if facing < 0 else (x + w / 2, x - w / 2)
    return quad(parent, name, [(xs[0], y, z), (xs[1], y, z), (xs[1], y, z + h), (xs[0], y, z + h)],
                material)


# Furniture -------------------------------------------------------------------


def pot(parent, name, x, y, radius, height, colour="#1b1b1b"):
    material = m.plastic(f"pot_{colour}", colour, 0.35)
    cylinder(parent, name, x, y, 0, radius * 0.82, height, material, radius_top=radius)
    cylinder(parent, f"{name}__soil", x, y, height - 0.03, radius * 0.95, 0.02,
             m.plastic("soil", "#2a2018", 0.95))


def snake_plant(parent, name, x, y, scale=1.0, seed=0, pot_colour="#1b1b1b"):
    """A tall sansevieria in a pot, as in the clinic's lounge."""
    pot_r, pot_h = 0.19 * scale, 0.36 * scale
    pot(parent, f"{name}__pot", x, y, pot_r, pot_h, pot_colour)
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    count = 14
    for blade in range(count):
        a = blade * 2.399 + seed
        r = 0.04 + 0.11 * ((blade * 37 % 11) / 11) * scale
        length = (0.75 + 0.55 * ((blade * 53 % 13) / 13)) * scale
        width = (0.055 + 0.02 * ((blade * 17 % 7) / 7)) * scale
        lean = 0.12 + 0.22 * r / (0.15 * scale)
        base = (x + math.cos(a) * r, y + math.sin(a) * r, pot_h - 0.03)
        steps = 8
        rows = []
        for s in range(steps + 1):
            t = s / steps
            # Wide in the middle, pointed at the tip, curving gently outwards.
            w = width * (math.sin(math.pi * min(1, t * 1.05)) ** 0.6 if t < 0.95 else 0.05)
            w = max(w, 0.004)
            out = lean * t * t * length
            cx = base[0] + math.cos(a) * out
            cy = base[1] + math.sin(a) * out
            cz = base[2] + length * t
            side = (-math.sin(a + 0.6 * t), math.cos(a + 0.6 * t))
            rows.append((bm.verts.new((cx - side[0] * w / 2, cy - side[1] * w / 2, cz)),
                         bm.verts.new((cx + side[0] * w / 2, cy + side[1] * w / 2, cz))))
        for s in range(steps):
            face = bm.faces.new((rows[s][0], rows[s][1], rows[s + 1][1], rows[s + 1][0]))
            for loop, (u, v) in zip(face.loops, ((0, s / steps), (1, s / steps),
                                                (1, (s + 1) / steps), (0, (s + 1) / steps))):
                loop[uv].uv = (u, v * length * 3)
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = fixtures.link(bpy.data.objects.new(name, mesh), parent.users_collection[0])
    obj.parent = parent
    mesh.materials.append(snake_leaf())
    return obj


def topiary(parent, name, x, y, z=0.0, radius=0.32, stem=0.5, pot_colour="#f2efe9"):
    """A clipped boxwood ball on a stem, like the one on the clinic's shelf."""
    pot_r = radius * 0.62
    holder = group(name, parent, (x, y, z))
    pot(holder, f"{name}__pot", 0, 0, pot_r, pot_r * 1.4, pot_colour)
    cylinder(holder, f"{name}__stem", 0, 0, pot_r * 1.2, 0.015 * radius / 0.3, stem,
             m.plastic("bark", "#5a4330", 0.8))
    sphere(holder, f"{name}__ball", 0, 0, pot_r * 1.2 + stem + radius * 0.8, radius,
           leaf("boxwood", "#3b6a2c", 0.6), 4, 0.06)
    return holder


def ottoman(parent, name, x, y, size=0.55, height=0.45, turn=0.0):
    holder = group(name, parent, (x, y, 0), turn)
    box(holder, f"{name}__base", 0, 0, 0, size, size, 0.05, m.plastic("plinth_black", "#141414"), 0.004)
    box(holder, f"{name}__seat", 0, 0, 0.05, size, size, height - 0.05, velvet(), 0.05)
    return holder


def sofa(parent, name, x, y, width=2.2, turn=0.0):
    """A low emerald velvet sofa, facing -Y."""
    holder = group(name, parent, (x, y, 0), turn)
    v = velvet()
    depth = 0.92
    box(holder, f"{name}__plinth", 0, 0, 0, width - 0.1, depth - 0.1, 0.08,
        m.plastic("plinth_black", "#141414"), 0.004)
    box(holder, f"{name}__base", 0, 0, 0.08, width, depth, 0.3, v, 0.05)
    for i, cx in enumerate((-width / 4 + 0.03, width / 4 - 0.03)):
        box(holder, f"{name}__cushion{i}", cx, -0.06, 0.38, width / 2 - 0.2, depth - 0.3, 0.12, v, 0.05)
    box(holder, f"{name}__back", 0, depth / 2 - 0.12, 0.38, width, 0.24, 0.42, v, 0.07)
    for side in (-1, 1):
        box(holder, f"{name}__arm{side}", side * (width / 2 - 0.1), 0, 0.38, 0.2, depth, 0.22, v, 0.06)
    return holder


def banner(parent, name, x, y, turn=0.0):
    """The client's roll-up banner, about 850 x 2000 mm on an aluminium base."""
    holder = group(name, parent, (x, y, 0), turn)
    alu = m.plastic("aluminium", "#c9c9c6", 0.3)
    alu.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 1
    box(holder, f"{name}__base", 0, 0, 0, 0.9, 0.24, 0.08, alu, 0.02)
    for side in (-1, 1):
        box(holder, f"{name}__foot{side}", side * 0.33, -0.12, 0, 0.05, 0.2, 0.015, alu, 0.004)
    box(holder, f"{name}__pole", 0, 0.04, 0.08, 0.016, 0.016, 2.02, alu, 0.003)
    box(holder, f"{name}__top", 0, -0.012, 2.06, 0.87, 0.02, 0.02, alu, 0.004)
    panel(holder, f"{name}__print", 0, -0.012, 0.075, 0.85, 1.99, picture("banner", "banner.png", 0.5))
    return holder


def frame(parent, name, x, y, z, w, h, art, moulding="#b8954a", metal=True, turn=0.0):
    """A framed picture hanging on a wall, facing -Y."""
    holder = group(name, parent, (x, y, z), turn)
    gold = m.plastic(f"frame_{moulding}", moulding, 0.3)
    gold.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 1 if metal else 0
    edge = 0.035
    box(holder, f"{name}__back", 0, 0.012, 0, w, 0.012, h, m.plastic("frame_back", "#ece9e2"), 0.002)
    for side in (-1, 1):
        box(holder, f"{name}__side{side}", side * (w / 2 - edge / 2), 0, 0, edge, 0.03, h, gold, 0.004)
        box(holder, f"{name}__rail{side}", 0, 0, (h - edge) if side > 0 else 0, w, 0.03, edge, gold, 0.004)
    panel(holder, f"{name}__art", 0, 0.0, edge + 0.03, w - 2 * edge - 0.06, h - 2 * edge - 0.06,
          picture(art, f"{art}.png", 0.25))
    return holder


def pendant(parent, name, x, y, drop, ceiling=3.4, radius=0.22):
    """A gold ring lamp on a thin cable, with a warm diffuser."""
    holder = group(name, parent, (x, y, 0))
    z = ceiling - drop
    cylinder(holder, f"{name}__cable", 0, 0, z + 0.03, 0.003, drop - 0.03, m.gold_polished(), 8)
    cylinder(holder, f"{name}__shade", 0, 0, z - 0.02, radius, 0.05, m.gold_polished(), 64,
             radius_top=radius * 0.55)
    cylinder(holder, f"{name}__diffuser", 0, 0, z - 0.024, radius * 0.94, 0.004,
             glow("lamp_warm", "#ffe3b8", 6.0), 64)
    return holder


def stool(parent, name, x, y, turn=0.0):
    holder = group(name, parent, (x, y, 0), turn)
    cylinder(holder, f"{name}__foot", 0, 0, 0, 0.2, 0.02, m.gold_polished(), 48)
    cylinder(holder, f"{name}__post", 0, 0, 0.02, 0.025, 0.6, m.gold_polished(), 16)
    cylinder(holder, f"{name}__ring", 0, 0, 0.3, 0.17, 0.012, m.gold_polished(), 48)
    cylinder(holder, f"{name}__seat", 0, 0, 0.62, 0.2, 0.1, velvet(), 48, bevel=0.03)
    return holder
