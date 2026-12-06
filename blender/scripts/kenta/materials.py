"""Materials that look the same in Cycles and after glTF export."""

from pathlib import Path

import bpy
import numpy as np

TEXTURES = Path(__file__).resolve().parents[2] / "textures"


def _linear(hex_colour):
    channels = [int(hex_colour[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(
        c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels
    )


def _principled(name, colour="#ffffff", **inputs):
    existing = bpy.data.materials.get(name)
    if existing:
        return existing, existing.node_tree.nodes["Principled BSDF"], False
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    # Exported as single sided, which the browser draws faster.
    material.use_backface_culling = True
    shader = material.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*_linear(colour), 1)
    for key, value in inputs.items():
        shader.inputs[key].default_value = value
    return material, shader, True


def gold_satin():
    """Anodised jar lids: brushed and slightly soft."""
    return _principled("gold_satin", "#dfbe70", Metallic=1, Roughness=0.24)[0]


def gold_polished():
    """Pump collars: almost a mirror."""
    return _principled("gold_polished", "#e8c888", Metallic=1, Roughness=0.1)[0]


def gold_shell():
    """Polished gold seen from both sides, for open shapes like a dropper hood."""
    material, _, created = _principled(
        "gold_shell", "#e8c888", Metallic=1, Roughness=0.1
    )
    if created:
        material.use_backface_culling = False
    return material


def chrome_light():
    """The pale chrome collar of the body lotion: between silver and gold."""
    return _principled("chrome_light", "#e6dcc8", Metallic=1, Roughness=0.08)[0]


def beads():
    """White exfoliating beads settled at the bottom of a serum."""
    material, shader, created = _principled("serum_beads", "#f2f1ec", Roughness=0.8, IOR=1.45)
    if created:
        shader.inputs["Subsurface Weight"].default_value = 0.2
    return material


def plastic(name, colour, roughness=0.38):
    return _principled(name, colour, Roughness=roughness, IOR=1.49)[0]


def clear(name, colour="#ffffff", ior=1.49, roughness=0.02):
    """Clear plastic or glass with real thickness."""
    material, shader, created = _principled(
        name, colour, Roughness=roughness, IOR=ior
    )
    if created:
        shader.inputs["Transmission Weight"].default_value = 1
    return material


def liquid(name, colour, glow=0.0):
    """Solid on purpose: a browser cannot draw a clear liquid inside a clear bottle.

    A light liquid looks dull when solid, so `glow` adds a little light in its own
    colour, standing in for light passing through it.
    """
    material, shader, created = _principled(name, colour, Roughness=0.16, IOR=1.46)
    if created and glow:
        shader.inputs["Emission Color"].default_value = (*_linear(colour), 1)
        shader.inputs["Emission Strength"].default_value = glow
    return material


def cream(name, colour, roughness=0.45):
    """Opaque creams and butters pressed against a clear wall."""
    return _principled(name, colour, Roughness=roughness, IOR=1.45)[0]


def printed_label(slug):
    """Coated paper. Seen from inside the bottle it is plain white."""
    material, shader, created = _principled(
        f"label__{slug}", Roughness=0.33, IOR=1.45
    )
    if created:
        material.use_backface_culling = False
        _image(material, shader, "Base Color", TEXTURES / "labels" / f"{slug}.png")
    return material


def _image(material, shader, socket, path, colour=True):
    node = material.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = bpy.data.images.load(str(path), check_existing=True)
    node.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    node.extension = "REPEAT"
    node.interpolation = "Linear"
    output = node.outputs["Color"]
    if not colour:
        # glTF keeps roughness in the green channel.
        split = material.node_tree.nodes.new("ShaderNodeSeparateColor")
        material.node_tree.links.new(output, split.inputs["Color"])
        output = split.outputs["Green"]
    material.node_tree.links.new(output, shader.inputs[socket])
    return node


def _tiling_noise(rng, width, height, cells, octaves=6, stretch=1.0):
    """Smooth noise that joins up left to right, because it wraps a container."""
    total, weight = np.zeros((height, width)), 0
    for octave in range(octaves):
        across = max(2, int(cells * 2**octave))
        down = max(2, int(cells * 2**octave * height / width * stretch))
        grid = rng.random((down + 2, across))
        y = np.linspace(0, down, height, endpoint=False)
        x = np.linspace(0, across, width, endpoint=False)
        yi, xi = y.astype(int), x.astype(int)
        fy, fx = (y - yi)[:, None], (x - xi)[None, :]
        fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
        right = (xi + 1) % across
        top = grid[yi][:, xi] * (1 - fx) + grid[yi][:, right] * fx
        low = grid[yi + 1][:, xi] * (1 - fx) + grid[yi + 1][:, right] * fx
        strength = 0.55**octave
        total += (top * (1 - fy) + low * fy) * strength
        weight += strength
    return total / weight


def _save(name, pixels, colour):
    path = TEXTURES / "generated" / f"{name}.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    height, width = pixels.shape[:2]
    image = bpy.data.images.new(name, width, height, alpha=False, is_data=not colour)
    rgba = np.ones((height, width, 4), dtype=np.float32)
    rgba[..., :3] = pixels if pixels.ndim == 3 else pixels[..., None]
    image.pixels.foreach_set(np.clip(rgba, 0, 1).ravel())
    image.filepath_raw = str(path)
    image.file_format = "PNG"
    image.save()
    bpy.data.images.remove(image)
    return path


def black_soap_paste():
    """Dark paste pressed against the jar, with smeared films and air gaps."""
    return paste("black_soap_paste", 7, "#1a1311", "#46392f", "#4a2d1a", "#0d0a09")


def coffee_scrub():
    """Coffee grounds in oil: browner and grainier than black soap."""
    return paste("coffee_scrub", 11, "#2a1a10", "#5a3a22", "#6b4426", "#140c07")


def paste(name, seed, dark, film_colour, warm_colour, gap_colour):
    """A paste pressed against a clear wall, with smeared films and air gaps."""
    material, shader, created = _principled(name, IOR=1.45)
    if not created:
        return material
    rng = np.random.default_rng(seed)
    width, height = 2048, 1024
    base = _tiling_noise(rng, width, height, 13)
    film = _tiling_noise(rng, width, height, 15, stretch=0.7)
    grain = _tiling_noise(rng, width, height, 90, octaves=3)

    def step(values, low, high):
        t = np.clip((values - low) / (high - low), 0, 1)
        return t * t * (3 - 2 * t)

    smear = step(film, 0.46, 0.55)[..., None]
    gap = step(base, 0.5, 0.56)[..., None]
    warm = step(_tiling_noise(rng, width, height, 14), 0.52, 0.66)[..., None]

    def srgb(value):
        return np.array([int(value[i : i + 2], 16) / 255 for i in (1, 3, 5)])

    colour = srgb(dark) * np.ones((height, width, 3))
    colour = colour * (1 - smear) + srgb(film_colour) * smear
    colour = colour * (1 - warm * 0.5) + srgb(warm_colour) * warm * 0.5
    colour = colour * (1 - gap) + srgb(gap_colour) * gap
    colour *= (0.82 + 0.36 * grain)[..., None]
    rough = 0.34 + 0.3 * smear[..., 0] + 0.25 * grain - 0.15 * gap[..., 0]
    files = name.removesuffix("_paste").replace("_", "-")
    _image(material, shader, "Base Color", _save(f"{files}-colour", colour, True))
    _image(
        material, shader, "Roughness", _save(f"{files}-roughness", rough, False), False
    )
    return material


def floor_tiles():
    """Beige stone tiles with thin grout, as in the clinic."""
    existing = bpy.data.materials.get("floor_tiles")
    if existing:
        return existing
    mat = bpy.data.materials.new("floor_tiles")
    mat.use_nodes = True
    tree, links = mat.node_tree, mat.node_tree.links
    shader = tree.nodes["Principled BSDF"]
    coords = tree.nodes.new("ShaderNodeTexCoord")
    bricks = tree.nodes.new("ShaderNodeTexBrick")
    bricks.inputs["Scale"].default_value = 1
    bricks.inputs["Brick Width"].default_value = 0.6
    bricks.inputs["Row Height"].default_value = 0.6
    bricks.inputs["Mortar Size"].default_value = 0.002
    bricks.offset = 0
    bricks.inputs["Color1"].default_value = (0.78, 0.66, 0.52, 1)
    bricks.inputs["Color2"].default_value = (0.8, 0.69, 0.55, 1)
    bricks.inputs["Mortar"].default_value = (0.62, 0.55, 0.46, 1)
    links.new(coords.outputs["Object"], bricks.inputs["Vector"])
    noise = tree.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 9
    links.new(coords.outputs["Object"], noise.inputs["Vector"])
    tint = tree.nodes.new("ShaderNodeMix")
    tint.data_type = "RGBA"
    tint.blend_type = "MULTIPLY"
    tint.inputs["Factor"].default_value = 0.12
    links.new(bricks.outputs["Color"], tint.inputs[6])
    links.new(noise.outputs["Color"], tint.inputs[7])
    links.new(tint.outputs[2], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = 0.22
    return mat
