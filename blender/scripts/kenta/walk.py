"""The showroom as one live 3D model for the walk on the website.

The room's light is baked: every surface's diffuse light, colour and glow go into
one atlas per hall (plus the shell and the ceiling), exported as an emissive
texture. In the browser only reflections are live, from each hall's environment
map, as on the 3D display shelf. Stock is not exported here: its places go to a
JSON file, and the browser draws each product as instances of its own model.

Output, in `out`:
  room.glb       the room, roof left out
  stock.json     every stock copy: hall, product key, position and turn
"""

import json
import math
import re
import time
from pathlib import Path

import bpy
import numpy as np

from . import showroom as plan

PRODUCT_KIT = re.compile(r"^kit__(.+)__(shelf|hero)$")
# Drawn live as glass, never baked.
GLASS = {"shopfront_glass", "shelf_glass", "acrylic", "skylight"}
FLOORS = {"floor_tiles", "floor_dark", "rug_print"}
# Baked values are stored at half, so light up to twice white survives 8 bits;
# the material's emissive strength puts it back.
STORE = 0.5
METALS = {"gold": (0.83, 0.66, 0.36), "chrome": (0.9, 0.9, 0.9), "aluminium": (0.85, 0.86, 0.87)}


def _three(x, y, z):
    return (x, z, -y)


def _hall_of(obj):
    for owner in obj.users_collection:
        if owner.name.startswith("hall__"):
            return owner.name[len("hall__"):]
    if obj.parent:
        return _hall_of(obj.parent)
    return None


def _make_real():
    """Shelf units and other non-product kits become plain meshes."""
    bpy.ops.object.select_all(action="DESELECT")
    empties = [o for o in bpy.context.scene.objects
               if o.instance_type == "COLLECTION" and o.instance_collection
               and not PRODUCT_KIT.match(o.instance_collection.name)]
    for obj in empties:
        obj.select_set(True)
    if empties:
        bpy.context.view_layer.objects.active = empties[0]
        bpy.ops.object.duplicates_make_real(use_base_parent=False, use_hierarchy=False)
    print(f"WALK made {len(empties)} fixture instances real", flush=True)


def _static(roof):
    skip = {roof, *roof.children_recursive}
    out = []
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or obj in skip or obj.hide_render:
            continue
        if any(c.name.startswith("kit__") for c in obj.users_collection):
            continue
        names = {s.material.name for s in obj.material_slots if s.material}
        if not names or names <= {"ground"}:
            continue
        out.append(obj)
    return out


def _prepare(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.make_single_user(object=True, obdata=True)
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)


def _chunk(obj):
    hall = _hall_of(obj)
    if hall:
        return hall
    names = {s.material.name for s in obj.material_slots if s.material}
    return "ceiling" if any("ceiling" in n for n in names) else "shell"


def _glass_only(obj):
    return all(s.material and s.material.name in GLASS for s in obj.material_slots)


def _unwrap(objects, margin):
    # UV tools fit islands to the shape of an image in the material, and fall
    # back to any image node when none is active. The marble's print is 2.24
    # times wider than tall, which squashed every marble island and smeared its
    # light, so the images are taken off their nodes while unwrapping.
    detached = []
    for mat in {s.material for o in objects for s in o.material_slots if s.material}:
        for node in mat.node_tree.nodes if mat.node_tree else []:
            if node.type == "TEX_IMAGE" and node.image:
                detached.append((node, node.image))
                node.image = None
    for obj in objects:
        layer = obj.data.uv_layers.new(name="atlas")
        obj.data.uv_layers.active = layer
        layer.active_render = True
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin,
                             scale_to_bounds=False)
    bpy.ops.uv.select_all(action="SELECT")
    # Islands keep their real size against each other, so texels are even.
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=margin, rotate=True, scale=True, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")
    for node, image in detached:
        node.image = image


def _bake(objects, size, samples, name, out):
    image = bpy.data.images.new(f"bake__{name}", size, size, alpha=False, float_buffer=True)
    materials = {s.material for o in objects for s in o.material_slots if s.material}
    for mat in materials:
        tree = mat.node_tree
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        node.name = "bake_target"
        tree.nodes.active = node
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 6
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    # Bright bounces off gold and glass leave white specks on dark floors.
    scene.cycles.sample_clamp_indirect = 2.0
    bake = scene.render.bake
    bake.use_pass_direct = True
    bake.use_pass_indirect = True
    bake.use_pass_diffuse = True
    bake.use_pass_glossy = False
    bake.use_pass_transmission = False
    bake.use_pass_emit = True
    bake.margin = 6
    bake.use_clear = True
    started = time.time()
    bpy.ops.object.bake(type="COMBINED")
    print(f"WALK baked {name} {size}px {len(objects)} objects {time.time() - started:.0f} s",
          flush=True)
    for mat in materials:
        mat.node_tree.nodes.remove(mat.node_tree.nodes["bake_target"])

    pixels = np.empty(size * size * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(-1, 4)
    rgb = np.clip(pixels[:, :3] * STORE, 0, 1)
    # Linear to sRGB, so the dark corners keep their steps.
    rgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.power(rgb, 1 / 2.4) - 0.055)
    pixels[:, :3] = rgb
    pixels[:, 3] = 1
    saved = bpy.data.images.new(f"light__{name}", size, size, alpha=False)
    saved.colorspace_settings.name = "sRGB"
    saved.pixels.foreach_set(pixels.ravel())
    saved.filepath_raw = str(out / f"light-{name}.png")
    saved.file_format = "PNG"
    saved.save()
    bpy.data.images.remove(image)
    return saved


def _principled_value(mat, socket, fallback):
    node = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if node is None or node.inputs[socket].is_linked:
        return fallback
    value = node.inputs[socket].default_value
    return tuple(value) if hasattr(value, "__len__") else value


def _export_material(original, chunk, light, cache):
    key = (original.name, chunk)
    if key in cache:
        return cache[key]
    name = original.name
    mat = bpy.data.materials.new(f"{name}__{chunk}")
    mat.use_nodes = True
    mat.use_backface_culling = original.use_backface_culling or "from_below" in name
    tree, links = mat.node_tree, mat.node_tree.links
    shader = tree.nodes["Principled BSDF"]
    metal_colour = next((c for k, c in METALS.items() if k in name), None)
    metallic = _principled_value(original, "Metallic", 0.0)
    if metal_colour or (isinstance(metallic, float) and metallic > 0.5):
        colour = _principled_value(original, "Base Color", (*(metal_colour or (0.8, 0.8, 0.8)), 1))
        shader.inputs["Base Color"].default_value = colour
        shader.inputs["Metallic"].default_value = 1
        shader.inputs["Roughness"].default_value = max(0.12, _principled_value(original, "Roughness", 0.2))
    else:
        # Light and colour are in the bake; the black base keeps only reflections.
        shader.inputs["Base Color"].default_value = (0, 0, 0, 1)
        rough = _principled_value(original, "Roughness", 0.25 if "marble" in name else 0.6)
        shader.inputs["Roughness"].default_value = max(0.08, float(rough))
    node = tree.nodes.new("ShaderNodeTexImage")
    node.image = light
    links.new(node.outputs["Color"], shader.inputs["Emission Color"])
    shader.inputs["Emission Strength"].default_value = 1 / STORE
    cache[key] = mat
    return mat


def _glass_material(original, cache):
    key = (original.name, "glass")
    if key in cache:
        return cache[key]
    mat = bpy.data.materials.new(f"{original.name}__glass")
    mat.use_nodes = True
    mat.blend_method = "BLEND"
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (0.92, 0.96, 0.95, 1)
    shader.inputs["Roughness"].default_value = 0.05
    shader.inputs["Alpha"].default_value = 0.18
    cache[key] = mat
    return mat


def export(roof, out, sizes, samples, only=(), resume=False):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for obj in [roof, *roof.children_recursive]:
        obj.hide_render = True
    # Objects built last have no world matrix until the scene is evaluated.
    bpy.context.view_layer.update()
    _stock(out)
    if list(only) == ["stock"]:
        return
    _make_real()
    objects = _static(roof)
    _prepare(objects)
    chunks = {}
    for obj in objects:
        obj["walk_hall"] = _chunk(obj)
        names = {s.material.name for s in obj.material_slots if s.material}
        if names & FLOORS:
            obj["walk"] = "floor"
        if not _glass_only(obj):
            chunks.setdefault(obj["walk_hall"], []).append(obj)
    print("WALK chunks", {k: len(v) for k, v in chunks.items()}, flush=True)

    lights = {}
    for name, members in chunks.items():
        if only and name not in only:
            continue
        size = sizes.get(name, sizes["default"])
        _unwrap(members, 2 / size * 3)
        saved = out / f"light-{name}.png"
        if resume and saved.exists():
            # The unwrap is the same every run, so an earlier bake still fits.
            lights[name] = bpy.data.images.load(str(saved))
            print(f"WALK kept {name}", flush=True)
            continue
        lights[name] = _bake(members, size, samples, name, out)

    cache = {}
    exported = []
    for obj in objects:
        chunk = obj["walk_hall"]
        if chunk not in lights and not _glass_only(obj):
            continue
        for slot in obj.material_slots:
            if not slot.material:
                continue
            if slot.material.name in GLASS:
                slot.material = _glass_material(slot.material, cache)
            else:
                slot.material = _export_material(slot.material, chunk, lights[chunk], cache)
        for layer in [layer for layer in obj.data.uv_layers if layer.name != "atlas"]:
            obj.data.uv_layers.remove(layer)
        exported.append(obj)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in exported:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out / "room.glb"), export_format="GLB",
                              export_yup=True, export_apply=True, use_selection=True,
                              export_extras=True, export_animations=False,
                              export_image_format="AUTO", export_lights=False,
                              export_cameras=False)
    print(f"WALK exported {len(exported)} objects", flush=True)


def _stock(out):
    """Every product copy on the shelves, tables and counters, Three.js axes."""
    by_hall = {}
    count = 0
    for obj in bpy.context.scene.objects:
        if obj.instance_type != "COLLECTION" or not obj.instance_collection:
            continue
        match = PRODUCT_KIT.match(obj.instance_collection.name)
        if not match:
            continue
        hall = _hall_of(obj) or "shell"
        location, rotation, _ = obj.matrix_world.decompose()
        euler = rotation.to_euler()
        if abs(euler.x) > 1e-3 or abs(euler.y) > 1e-3:
            raise SystemExit(f"{obj.name} is tilted; the walk only turns copies about the up axis")
        x, y, z = _three(*location)
        values = by_hall.setdefault(hall, {}).setdefault(match.group(1), [])
        values += [round(x, 4), round(y, 4), round(z, 4), round(euler.z, 4)]
        count += 1
    halls = {h.key: {"rect": [h.rect[0], -h.rect[3], h.rect[2], -h.rect[1]]} for h in plan.HALLS}
    (out / "stock.json").write_text(json.dumps({
        "note": "Written by npm run walk. Never edit by hand. Each copy: x, y, z, turn.",
        "halls": halls,
        "stock": by_hall,
    }, separators=(",", ":")))
    print(f"WALK stock {count} copies", flush=True)
