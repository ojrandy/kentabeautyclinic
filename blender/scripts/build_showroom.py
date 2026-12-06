"""Builds the flagship showroom and renders it.

Blender --background --python blender/scripts/build_showroom.py -- <command> [options]

  save                         build and save blender/renders/showroom.blend
  plan                         a labelled top view of the floor plan
  previews [view ...]          quick Cycles stills of each view, both shapes
  clip <hall> [shape ...]      the fly-in from the showroom view, rendered in EEVEE

Options: --samples N, --scale P (percent of full size), --frames N.
Use `npm run showroom` instead, which draws the artwork first and encodes clips.
Everything is written to blender/renders, which is never served.
"""

import math
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kenta import building, halls  # noqa: E402
from kenta import showroom as plan  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
RENDERS = ROOT / "blender/renders"

arguments = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else ["save"]


def option(name, default, kind=int):
    if f"--{name}" in arguments:
        index = arguments.index(f"--{name}")
        value = kind(arguments[index + 1])
        del arguments[index : index + 2]
        return value
    return default


SAMPLES = option("samples", 48)
SCALE = option("scale", 50)
FRAMES = option("frames", 36)
command, targets = arguments[0], arguments[1:]


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    started = time.time()
    shell = building.collection("showroom")
    building.sky()
    building.floor(shell)
    building.walls(shell)
    building.shopfront(shell)
    building.ceiling(shell)
    building.ground(shell)
    building.daylight(shell)
    roof = building.roof(building.collection("roof"))
    for hall in plan.HALLS:
        halls.BUILDERS[hall.key](hall, building.collection(f"hall__{hall.key}"))
    print(f"Built the showroom in {time.time() - started:.0f} s")
    return roof


def settings(engine, shape, scale=SCALE):
    scene = bpy.context.scene
    width, height = plan.SHAPES[shape]
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = scale
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    # White marble and pale tiles fill most frames; this keeps them off pure white.
    scene.view_settings.exposure = -0.6
    scene.render.fps = 30
    if engine == "CYCLES":
        scene.render.engine = "CYCLES"
        scene.cycles.device = "CPU"
        scene.cycles.samples = SAMPLES
        scene.cycles.use_denoising = True
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
        scene.cycles.max_bounces = 6
        scene.cycles.caustics_reflective = False
        scene.cycles.caustics_refractive = False
        scene.cycles.blur_glossy = 1.0
    else:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
        eevee = scene.eevee
        eevee.taa_render_samples = 64
        eevee.use_raytracing = True
        # Half-resolution rays, denoised, look the same on marble and halve the time.
        eevee.ray_tracing_options.resolution_scale = "2"
        eevee.ray_tracing_options.use_denoise = True
        eevee.use_shadows = True
        # Each hall has a soft area fill. Their shadows overflowed the default pool
        # and cost most of the frame time, while the sun and spots carry the shadows.
        eevee.shadow_pool_size = "1024"
        for light in bpy.data.lights:
            if light.type == "AREA":
                light.use_shadow = False
        eevee.shadow_ray_count = 2
        eevee.shadow_step_count = 8
        eevee.use_fast_gi = True
        eevee.fast_gi_method = "GLOBAL_ILLUMINATION"
        eevee.use_volumetric_shadows = False
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"


def camera(name="camera"):
    obj = bpy.data.objects.get(name)
    if not obj:
        data = bpy.data.cameras.new(name)
        data.sensor_fit = "AUTO"
        data.sensor_width = 36
        data.clip_start = 0.05
        data.clip_end = 400
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
    bpy.context.scene.camera = obj
    return obj


def aim(obj, position, target, lens):
    obj.location = position
    obj.rotation_euler = (Vector(target) - Vector(position)).to_track_quat("-Z", "Y").to_euler()
    obj.data.lens = lens


def view_camera(view, shape):
    return plan.CAMERAS["showroom" if view.startswith("showroom") else view][shape]


def show_roof(roof, visible):
    for obj in [roof, *roof.children_recursive]:
        obj.hide_render = not visible
        obj.hide_viewport = not visible


def previews(roof):
    views = targets or plan.VIEWS
    out = RENDERS / "previews"
    out.mkdir(parents=True, exist_ok=True)
    cam = camera()
    for view in views:
        show_roof(roof, view == "showroom-closed")
        for shape in plan.SHAPES:
            settings("CYCLES", shape)
            aim(cam, **view_camera(view, shape))
            started = time.time()
            bpy.context.scene.render.filepath = str(out / f"{view}.{shape}.png")
            bpy.ops.render.render(write_still=True)
            print(f"PREVIEW {view} {shape} {time.time() - started:.1f} s")


def plan_view(roof):
    """Straight down, orthographic, with the roof off."""
    show_roof(roof, False)
    settings("CYCLES", "landscape", 100)
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y = 1500, 1300
    cam = camera("plan")
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 32
    cam.location = (0, 0, 40)
    cam.rotation_euler = (0, 0, 0)
    scene.render.filepath = str(RENDERS / "showroom-plan-raw.png")
    bpy.ops.render.render(write_still=True)


def ease(t):
    return t * t * (3 - 2 * t)


def bezier(a, b, c, t):
    a, b, c = Vector(a), Vector(b), Vector(c)
    return (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c


def clip(roof, hall_key, shapes):
    """Flies from the showroom view down into a hall. The path rises over the
    hall's middle, so the camera drops in from above rather than through a wall."""
    show_roof(roof, False)
    hall = plan.BY_KEY[hall_key]
    cx, cy = hall.centre
    cam = camera()
    for shape in shapes:
        settings("EEVEE", shape, 100)
        start = plan.CAMERAS["showroom"][shape]
        end = plan.CAMERAS[hall_key][shape]
        bend = (cx + (end["position"][0] - cx) * 0.6, cy + (end["position"][1] - cy) * 0.6 - 1.5,
                plan.WALL_HEIGHT + 7)
        look_bend = (cx, cy, 0.4)
        scene = bpy.context.scene
        scene.frame_start, scene.frame_end = 1, FRAMES
        cam.animation_data_clear()
        cam.data.animation_data_clear()
        for frame in range(1, FRAMES + 1):
            t = ease((frame - 1) / (FRAMES - 1))
            position = bezier(start["position"], bend, end["position"], t)
            target = bezier(start["target"], look_bend, end["target"], t)
            # Wide while high, narrowing to the hall's lens near the end.
            lens = start["lens"] + (end["lens"] - start["lens"]) * min(1, t * 1.6)
            aim(cam, position, target, lens)
            cam.keyframe_insert("location", frame=frame)
            cam.keyframe_insert("rotation_euler", frame=frame)
            cam.data.keyframe_insert("lens", frame=frame)
        folder = RENDERS / "clips" / f"showroom--{hall_key}.{shape}"
        folder.mkdir(parents=True, exist_ok=True)
        scene.render.filepath = str(folder / "####")
        started = time.time()
        bpy.ops.render.render(animation=True)
        took = time.time() - started
        print(f"CLIP {hall_key} {shape} {FRAMES} frames {took:.1f} s, {took / FRAMES:.2f} s per frame")


roof = build()
if command == "save":
    path = RENDERS / "showroom.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(path))
elif command == "plan":
    plan_view(roof)
elif command == "previews":
    previews(roof)
elif command == "clip":
    clip(roof, targets[0], targets[1:] or list(plan.SHAPES))
else:
    raise SystemExit(f"Unknown command {command}")
