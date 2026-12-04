"""Exports each product as a GLB with two versions inside:

product__<slug>         full detail, for the focused product
product__<slug>__shelf  few triangles, for copies on the shelves

Blender --background --python blender/scripts/build_products.py -- <folder> [slug]
Use `npm run models` instead, which also draws the labels and compresses the files.
"""

import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kenta.products import PRODUCTS, build  # noqa: E402

arguments = sys.argv[sys.argv.index("--") + 1 :]
folder = Path(arguments[0])
folder.mkdir(parents=True, exist_ok=True)

for slug in arguments[1:] or PRODUCTS:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for detail in ("hero", "shelf"):
        build(slug, detail)
    bpy.ops.export_scene.gltf(
        filepath=str(folder / f"{slug}.glb"),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_image_format="AUTO",
    )
    print(f"Exported {slug}")
