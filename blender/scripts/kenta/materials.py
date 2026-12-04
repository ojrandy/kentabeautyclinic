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


def liquid(name, colour):
    """Solid on purpose: a browser cannot draw a clear liquid inside a clear bottle."""
    return _principled(name, colour, Roughness=0.16, IOR=1.46)[0]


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
    material, shader, created = _principled("black_soap_paste", IOR=1.45)
    if not created:
        return material
    rng = np.random.default_rng(7)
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

    colour = srgb("#1a1311") * np.ones((height, width, 3))
    colour = colour * (1 - smear) + srgb("#46392f") * smear
    colour = colour * (1 - warm * 0.5) + srgb("#4a2d1a") * warm * 0.5
    colour = colour * (1 - gap) + srgb("#0d0a09") * gap
    colour *= (0.82 + 0.36 * grain)[..., None]
    rough = 0.34 + 0.3 * smear[..., 0] + 0.25 * grain - 0.15 * gap[..., 0]
    _image(material, shader, "Base Color", _save("black-soap-colour", colour, True))
    _image(
        material, shader, "Roughness", _save("black-soap-roughness", rough, False), False
    )
    return material
