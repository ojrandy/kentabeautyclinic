"""Builds the flagship showroom and renders it.

Blender --background --python blender/scripts/build_showroom.py -- <command> [options]

  save                         build and save blender/renders/showroom.blend
  plan                         a labelled top view of the floor plan
  previews [view ...]          quick Cycles stills of each view, both shapes
  stills [view ...]            final Cycles stills of each view, both shapes
  clips [name ...]             final EEVEE clips (names from kenta.showroom.clips)
  masks                        one mask per hall over the showroom view, both shapes
  env [hall ...]               an environment map from inside each hall
  data                         cameras and tap areas as JSON for the website
  walk [chunk ...]             the live walk: bake the room's light, export room.glb and
                               stock.json to blender/renders/walk (--atlas N for quick tests;
                               `walk stock` writes only stock.json)

Options: --samples N, --scale P (percent of full size), --frames N, --exposure EV,
--resume (keep frames and stills already rendered).
Use `npm run showroom` instead, which draws the artwork first and encodes clips.
Renders go to blender/renders, which is never served. Only `data` writes into the
app, to src/features/showroom/generated.
"""

import json
import math
import sys
import time
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kenta import building, halls  # noqa: E402
from kenta import showroom as plan  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
RENDERS = ROOT / "blender/renders"
FINAL = RENDERS / "final"
GENERATED = ROOT / "src/features/showroom/generated"

arguments = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else ["save"]


def option(name, default, kind=int):
    if f"--{name}" in arguments:
        index = arguments.index(f"--{name}")
        value = kind(arguments[index + 1])
        del arguments[index : index + 2]
        return value
    return default


RESUME = "--resume" in arguments
if RESUME:
    arguments.remove("--resume")
# Previews default to quick settings, final renders to full size.
SAMPLES = option("samples", 0)
SCALE = option("scale", 0)
FRAMES = option("frames", 0)
EXPOSURE = option("exposure", -0.6, float)
ATLAS = option("atlas", 0)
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


def settings(engine, shape, scale=None, samples=None):
    scene = bpy.context.scene
    width, height = plan.SHAPES[shape]
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = scale or SCALE or 50
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    # White marble and pale tiles fill most frames; this keeps them off pure white.
    scene.view_settings.exposure = EXPOSURE
    scene.render.fps = 30
    if engine == "CYCLES":
        scene.render.engine = "CYCLES"
        scene.cycles.device = "CPU"
        scene.cycles.samples = samples or SAMPLES or 48
        scene.cycles.use_denoising = True
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
        scene.cycles.max_bounces = 6
        scene.cycles.caustics_reflective = False
        scene.cycles.caustics_refractive = False
        scene.cycles.blur_glossy = 1.0
    else:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
        eevee = scene.eevee
        eevee.taa_render_samples = samples or SAMPLES or 64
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




# Final renders ---------------------------------------------------------------


def ease(t):
    return t * t * (3 - 2 * t)


# Frames held still at each end of a clip. The encoder corrects the first and
# last frames towards the Cycles stills; on still frames that leaves no trace.
HOLD = 2


def progress(frame, frames):
    """0 to 1 over a clip, eased, holding still for HOLD frames at each end."""
    moving = frames - 1 - 2 * HOLD
    return ease(min(1.0, max(0.0, (frame - 1 - HOLD) / moving)))


def bezier(a, b, c, t):
    a, b, c = Vector(a), Vector(b), Vector(c)
    return (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c


def stills(roof):
    """Full-size Cycles stills. Every clip starts and ends on one of these."""
    views = targets or plan.VIEWS
    out = FINAL / "stills"
    out.mkdir(parents=True, exist_ok=True)
    cam = camera()
    for view in views:
        show_roof(roof, view == "showroom-closed")
        for shape in plan.SHAPES:
            path = out / f"{view}.{shape}.png"
            if RESUME and path.exists():
                continue
            settings("CYCLES", shape, 100, SAMPLES or 96)
            scene = bpy.context.scene
            # Adaptive sampling stops early on flat walls and spends on the marble.
            scene.cycles.adaptive_threshold = 0.015
            aim(cam, **view_camera(view, shape))
            started = time.time()
            scene.render.filepath = str(path)
            bpy.ops.render.render(write_still=True)
            print(f"STILL {view} {shape} {time.time() - started:.0f} s", flush=True)


def _keyframe(cam, frame, position, target, lens):
    aim(cam, position, target, lens)
    cam.keyframe_insert("location", frame=frame)
    cam.keyframe_insert("rotation_euler", frame=frame)
    cam.data.keyframe_insert("lens", frame=frame)


def _fly(cam, shape, hall_key, frames):
    """Down from the showroom view into a hall. The path rises over the hall's
    middle, so the camera drops in from above rather than through a wall."""
    cx, cy = plan.BY_KEY[hall_key].centre
    start = plan.CAMERAS["showroom"][shape]
    end = plan.CAMERAS[hall_key][shape]
    bend = (cx + (end["position"][0] - cx) * 0.6, cy + (end["position"][1] - cy) * 0.6 - 1.5,
            plan.WALL_HEIGHT + 7)
    look_bend = (cx, cy, 0.4)
    for frame in range(1, frames + 1):
        t = progress(frame, frames)
        # Wide while high, narrowing to the hall's lens near the end.
        lens = start["lens"] + (end["lens"] - start["lens"]) * min(1, t * 1.6)
        _keyframe(cam, frame, bezier(start["position"], bend, end["position"], t),
                  bezier(start["target"], look_bend, end["target"], t), lens)


def _along(points, s):
    """The point at distance s along a polyline."""
    for a, b in zip(points, points[1:]):
        length = (b - a).length
        if s <= length or b is points[-1]:
            return a.lerp(b, min(1.0, s / length if length else 0))
        s -= length
    return points[-1]


def _yaw(v):
    return math.atan2(v.y, v.x)


def _walk(cam, shape, a, b, frames):
    """From one hall's view through the shared doorway to the next hall's view.

    The camera moves along the straight lines to and from the middle of the
    doorway, with the corner rounded by averaging along the path. It turns
    steadily from the first view's heading to the second's by the shorter way,
    so it never spins to face its path and back. Where both halls face the same
    way, as from the glow oil room to the routine table, it simply backs out."""
    start, end = plan.CAMERAS[a][shape], plan.CAMERAS[b][shape]
    p0, p2 = Vector(start["position"]), Vector(end["position"])
    door = plan.DOORS[(a, b)]
    p1 = Vector((door[0], door[1], (p0.z + p2.z) / 2))
    points = [p0, p1, p2]
    total = (p1 - p0).length + (p2 - p1).length
    window = min(0.8, total * 0.12)
    look0 = Vector(start["target"]) - p0
    look2 = Vector(end["target"]) - p2
    yaw0, yaw2 = _yaw(look0), _yaw(look2)
    turn = (yaw2 - yaw0 + math.pi) % (2 * math.pi) - math.pi
    pitch0 = math.atan2(look0.z, look0.xy.length)
    pitch2 = math.atan2(look2.z, look2.xy.length)
    for frame in range(1, frames + 1):
        t = progress(frame, frames)
        s = t * total
        samples = [_along(points, min(total, max(0.0, s + window * (k / 4 - 1)))) for k in range(9)]
        position = sum(samples, Vector()) / len(samples)
        yaw = yaw0 + turn * t
        pitch = pitch0 + (pitch2 - pitch0) * t
        direction = Vector((math.cos(yaw) * math.cos(pitch), math.sin(yaw) * math.cos(pitch),
                            math.sin(pitch)))
        lens = start["lens"] + (end["lens"] - start["lens"]) * t
        _keyframe(cam, frame, position, position + direction * 4, lens)


def _roof_lift(roof, frames):
    """The roof rises a little, then glides back and away out of the frame."""
    roof.animation_data_clear()
    for frame in range(1, frames + 1):
        t = min(1.0, max(0.0, (frame - 1 - HOLD) / (frames - 1 - 2 * HOLD)))
        rise = ease(min(1.0, t / 0.35))
        away = ease(max(0.0, (t - 0.2) / 0.8))
        roof.location = (0, 60 * away, 2.5 * rise + 14 * away)
        roof.rotation_euler = (math.radians(-12) * away, 0, 0)
        roof.keyframe_insert("location", frame=frame)
        roof.keyframe_insert("rotation_euler", frame=frame)


def clips_render(roof):
    wanted = targets or [name for name, *_ in plan.clips()]
    cam = camera()
    scene = bpy.context.scene
    for name, kind, a, b in plan.clips():
        if name not in wanted:
            continue
        frames = FRAMES or plan.FRAMES[kind]
        for shape in plan.SHAPES:
            settings("EEVEE", shape, 100)
            scene.frame_start, scene.frame_end = 1, frames
            cam.animation_data_clear()
            cam.data.animation_data_clear()
            roof.animation_data_clear()
            roof.location, roof.rotation_euler = (0, 0, 0), (0, 0, 0)
            show_roof(roof, kind == "roof")
            if kind == "roof":
                aim(cam, **plan.CAMERAS["showroom"][shape])
                _roof_lift(roof, frames)
            elif kind == "fly":
                _fly(cam, shape, b, frames)
            else:
                _walk(cam, shape, a, b, frames)
            folder = FINAL / "clips" / f"{name}.{shape}"
            folder.mkdir(parents=True, exist_ok=True)
            # Frames already on disk are kept, so a long run can pick up again.
            scene.render.use_overwrite = not RESUME
            scene.render.use_placeholder = RESUME
            scene.render.filepath = str(folder / "####")
            started = time.time()
            bpy.ops.render.render(animation=True)
            took = time.time() - started
            print(f"CLIP {name} {shape} {frames} frames {took:.0f} s, {took / frames:.1f} s per frame",
                  flush=True)
    roof.animation_data_clear()
    roof.location, roof.rotation_euler = (0, 0, 0), (0, 0, 0)


def env_maps(roof):
    """An equirectangular HDR from inside each hall, just in front of its camera,
    where the live product is shown. Radiance HDR is run-length compressed."""
    show_roof(roof, False)
    out = FINAL / "env"
    out.mkdir(parents=True, exist_ok=True)
    cam = camera("env")
    cam.data.type = "PANO"
    cam.data.panorama_type = "EQUIRECTANGULAR"
    scene = bpy.context.scene
    for key in targets or [hall.key for hall in plan.HALLS]:
        path = out / f"{key}.hdr"
        if RESUME and path.exists():
            continue
        settings("CYCLES", "landscape", 100, SAMPLES or 128)
        scene.render.resolution_x, scene.render.resolution_y = 512, 256
        view = plan.CAMERAS[key]["landscape"]
        position, target = Vector(view["position"]), Vector(view["target"])
        forward = (target - position).normalized()
        cam.location = position + forward * 0.6
        # Equirectangular: the camera's -Z is the middle of the image. Level it.
        cam.rotation_euler = (math.pi / 2, 0, _yaw(forward) - math.pi / 2)
        scene.render.image_settings.file_format = "HDR"
        scene.render.image_settings.color_mode = "RGB"
        scene.render.filepath = str(path)
        started = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"ENV {key} {time.time() - started:.0f} s", flush=True)
    bpy.context.scene.camera = camera()


def _prisms():
    """One box per hall from the floor to the wall tops, in a scene of their own."""
    scene = bpy.data.scenes.get("masks") or bpy.data.scenes.new("masks")
    boxes = {}
    for hall in plan.HALLS:
        x0, y0, x1, y1 = hall.rect
        mesh = bpy.data.meshes.new(f"mask__{hall.key}")
        z = plan.WALL_HEIGHT + 0.3
        corners = [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0),
                   (x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
        faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        mesh.from_pydata(corners, [], faces)
        obj = bpy.data.objects.new(f"mask__{hall.key}", mesh)
        scene.collection.objects.link(obj)
        boxes[hall.key] = obj
    return scene, boxes


def masks(roof):
    """White where a hall is seen in the showroom view, black elsewhere. The
    boxes reach the wall tops, so each mask covers its floor and inner walls."""
    show_roof(roof, False)
    cam = camera()
    scene, boxes = _prisms()
    scene.camera = cam
    if cam.name not in scene.collection.objects:
        scene.collection.objects.link(cam)
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "FLAT"
    scene.display.shading.color_type = "OBJECT"
    scene.display.render_aa = "16"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("mask_black")
    world.color = (0, 0, 0)
    scene.world = world
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "BW"
    out = FINAL / "masks"
    out.mkdir(parents=True, exist_ok=True)
    for shape in plan.SHAPES:
        width, height = plan.SHAPES[shape]
        scene.render.resolution_x, scene.render.resolution_y = width, height
        scene.render.resolution_percentage = 100
        aim(cam, **plan.CAMERAS["showroom"][shape])
        for key, obj in boxes.items():
            for other, box in boxes.items():
                box.color = (1, 1, 1, 1) if other == key else (0, 0, 0, 1)
            scene.render.filepath = str(out / f"{key}.{shape}.png")
            bpy.ops.render.render(write_still=True, scene=scene.name)
        print(f"MASKS {shape}", flush=True)


# Data for the website ----------------------------------------------------------

# Blender is Z up; Three.js and the GLB files are Y up: (x, y, z) -> (x, z, -y).
TO_THREE = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))


def _round(values, places=4):
    return [round(v, places) for v in values]


def _three_matrix(matrix):
    # The GLB models are Y up too, so their own axes convert as well as the
    # world's. Without the right-hand factor a model would lie on its side.
    converted = TO_THREE @ matrix @ TO_THREE.inverted()
    # Column-major, as Matrix4.fromArray reads it.
    return _round([converted[row][col] for col in range(4) for row in range(4)], 5)


def _camera_data(cam, shape):
    width, height = plan.SHAPES[shape]
    aspect = width / height
    lens = cam.data.lens
    # Sensor fit is automatic: the 36 mm film spans the longer side.
    if aspect >= 1:
        fov_y = 2 * math.atan(18 / lens / aspect)
    else:
        fov_y = 2 * math.atan(18 / lens)
    converted = TO_THREE @ cam.matrix_world
    location, rotation, _ = converted.decompose()
    return {
        "position": _round(location),
        "quaternion": _round((rotation.x, rotation.y, rotation.z, rotation.w), 6),
        "fov": round(math.degrees(fov_y), 4),
        "aspect": round(aspect, 6),
        "near": cam.data.clip_start,
        "far": cam.data.clip_end,
        "lens": lens,
    }


def _hull(points):
    """Convex hull, counter-clockwise on screen (monotone chain)."""
    points = sorted(set(points))
    if len(points) < 3:
        return points

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower, upper = [], []
    for p in points:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    for p in reversed(points):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]


def _clip_to_frame(polygon):
    """Sutherland-Hodgman against the unit square."""
    def clip(poly, inside, cross):
        out = []
        for i, current in enumerate(poly):
            previous = poly[i - 1]
            if inside(current):
                if not inside(previous):
                    out.append(cross(previous, current))
                out.append(current)
            elif inside(previous):
                out.append(cross(previous, current))
        return out

    def at_x(x):
        return lambda p, q: (x, p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]))

    def at_y(y):
        return lambda p, q: (p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]), y)

    for inside, cross in ((lambda p: p[0] >= 0, at_x(0)), (lambda p: p[0] <= 1, at_x(1)),
                          (lambda p: p[1] >= 0, at_y(0)), (lambda p: p[1] <= 1, at_y(1))):
        polygon = clip(polygon, inside, cross)
        if not polygon:
            break
    return polygon


def _area(polygon):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(polygon, polygon[1:] + polygon[:1]))) / 2


def _kit_points(instance):
    points = []
    for obj in instance.instance_collection.all_objects:
        if obj.type != "MESH":
            continue
        step = max(1, len(obj.data.vertices) // 400)
        world = instance.matrix_world @ obj.matrix_world
        vertices = obj.data.vertices
        points += [world @ vertices[i].co for i in range(0, len(vertices), step)]
    return points


def _seen(scene, depsgraph, origin, point, kit):
    """True when nothing but the product itself, or clear glass, lies between."""
    direction = point - origin
    distance = direction.length
    direction.normalize()
    start = origin
    for _ in range(6):
        hit, location, _, _, obj, _ = scene.ray_cast(depsgraph, start, direction,
                                                    distance=distance - (start - origin).length - 0.004)
        if not hit:
            return True
        if obj.name in kit:
            return True
        materials = [slot.material.name for slot in obj.material_slots if slot.material]
        if not any("glass" in name or name == "acrylic" for name in materials):
            return False
        start = location + direction * 0.002
    return False


def data(roof):
    show_roof(roof, False)
    scene = bpy.context.scene
    cam = camera()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    showcases = [obj for obj in scene.objects if "showcase" in obj]
    cameras, taps, halls_out = {}, {}, {}
    for view in ["showroom"] + [hall.key for hall in plan.HALLS]:
        cameras[view], taps[view] = {}, {}
        for shape in plan.SHAPES:
            width, height = plan.SHAPES[shape]
            scene.render.resolution_x, scene.render.resolution_y = width, height
            scene.render.resolution_percentage = 100
            aim(cam, **plan.CAMERAS[view][shape])
            bpy.context.view_layer.update()
            cameras[view][shape] = _camera_data(cam, shape)
            if view == "showroom":
                # Each hall's area is its rectangle at the wall tops: the halls
                # tile it without overlapping, and the floor is seen inside it.
                halls_out[shape] = {}
                for hall in plan.HALLS:
                    x0, y0, x1, y1 = hall.rect
                    corners = [Vector((x, y, plan.WALL_HEIGHT)) for x, y in
                               ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
                    projected = [world_to_camera_view(scene, cam, c) for c in corners]
                    halls_out[shape][hall.key] = [_round((p.x, 1 - p.y)) for p in projected]
                continue
            rows = []
            for obj in showcases:
                if obj["hall"] != view:
                    continue
                kit = {o.name for o in obj.instance_collection.all_objects}
                points = _kit_points(obj)
                screen = [world_to_camera_view(scene, cam, p) for p in points]
                polygon = _clip_to_frame(_hull([(p.x, 1 - p.y) for p in screen if p.z > 0]))
                step = max(1, len(points) // 60)
                checks = points[::step]
                seen = sum(_seen(scene, depsgraph, cam.location, p, kit) for p in checks)
                visible = seen / len(checks)
                if not polygon:
                    continue
                xs, ys = [p[0] for p in polygon], [p[1] for p in polygon]
                rows.append({
                    "slug": obj["showcase"],
                    "polygon": [_round(p) for p in polygon],
                    "box": _round((min(xs), min(ys), max(xs), max(ys))),
                    "area": round(_area(polygon), 6),
                    "visible": round(visible, 3),
                    "matrix": _three_matrix(obj.matrix_world),
                })
            rows.sort(key=lambda row: (row["box"][0], row["box"][1]))
            taps[view][shape] = rows
            low = [f"{r['slug']} {r['visible']:.0%}" for r in rows if r["visible"] < 0.5]
            print(f"TAPS {view} {shape} {len(rows)} products" + (f", partly hidden: {low}" if low else ""),
                  flush=True)
    del taps["showroom"]
    # Where each environment map was taken, and the direction at the middle of
    # the image, in Three.js axes, so the live product can turn it to match.
    env = {}
    for hall in plan.HALLS:
        view = plan.CAMERAS[hall.key]["landscape"]
        position, target = Vector(view["position"]), Vector(view["target"])
        forward = (target - position).normalized()
        level = Vector((forward.x, forward.y, 0)).normalized()
        centre = (TO_THREE @ (position + forward * 0.6).to_4d()).to_3d()
        env[hall.key] = {"position": _round(centre), "centre": _round((level.x, 0, -level.y))}
    GENERATED.mkdir(parents=True, exist_ok=True)
    note = "Written by npm run showroom -- data. Never edit by hand."
    common = {"note": note, "shapes": {k: list(v) for k, v in plan.SHAPES.items()}}
    # Compact: the website reads these, and nobody edits them.
    compact = dict(separators=(",", ":"))
    (GENERATED / "cameras.json").write_text(json.dumps(
        {**common, "exposure": EXPOSURE, "cameras": cameras, "env": env}, **compact) + "\n")
    (GENERATED / "taps.json").write_text(json.dumps(
        {**common, "halls": halls_out, "products": taps}, **compact) + "\n")
    print(f"DATA {GENERATED}", flush=True)


# Framing: the direction each hall is seen from, and the smallest area to keep
# in view around its showcased products (metres across, metres high), so a
# hall with one product still shows its setting. Yaw is degrees from +X
# towards +Y, pitch is degrees up.
FRAMING = {
    "entrance": dict(yaw=90, pitch=-14, lens=(28, 26), keep=(2.6, 0.9)),
    "face-care": dict(yaw=196, pitch=-4, lens=(30, 26), keep=(1.3, 1.2)),
    "body-care": dict(yaw=188, pitch=-2, lens=(28, 26), keep=(1.4, 1.2)),
    "soap-bar": dict(yaw=200, pitch=-16, lens=(28, 26), keep=(1.8, 0.7)),
    "glow-oil": dict(yaw=96, pitch=-8, lens=(32, 28), keep=(1.1, 0.8)),
    "routine-table": dict(yaw=90, pitch=-22, lens=(28, 26), keep=(1.3, 0.6)),
    "treatments": dict(yaw=62, pitch=-16, lens=(30, 26), keep=(1.0, 0.7)),
    "lounge": dict(yaw=78, pitch=-26, lens=(30, 26), keep=(1.2, 0.6)),
    "counter": dict(yaw=78, pitch=-10, lens=(30, 26), keep=(1.4, 0.8)),
}


def fit(roof):
    """Prints hall cameras that frame each hall's showcased products in both
    shapes. Copy the result into CAMERAS in kenta/showroom.py after review."""
    show_roof(roof, False)
    scene = bpy.context.scene
    cam = camera()
    showcases = [obj for obj in scene.objects if "showcase" in obj]
    out = {}
    for key in targets or list(FRAMING):
        frame = FRAMING[key]
        hall = plan.BY_KEY[key]
        points = []
        for obj in showcases:
            if obj["hall"] == key:
                points += _kit_points(obj)
        low = Vector((min(p.x for p in points), min(p.y for p in points), min(p.z for p in points)))
        high = Vector((max(p.x for p in points), max(p.y for p in points), max(p.z for p in points)))
        centre = (low + high) / 2
        yaw, pitch = math.radians(frame["yaw"]), math.radians(frame["pitch"])
        forward = Vector((math.cos(yaw) * math.cos(pitch), math.sin(yaw) * math.cos(pitch),
                          math.sin(pitch)))
        side = Vector((-math.sin(yaw), math.cos(yaw), 0))
        keep_w, keep_h = frame["keep"]
        # The products' box, widened to the area to keep in view.
        extra = [centre + side * (keep_w / 2 * sx) + Vector((0, 0, keep_h / 2 * sz))
                 for sx in (-1, 1) for sz in (-1, 1)]
        corners = [Vector((x, y, z)) for x in (low.x, high.x) for y in (low.y, high.y)
                   for z in (low.z, high.z)] + extra
        out[key] = {}
        for shape, lens in zip(plan.SHAPES, frame["lens"]):
            width, height = plan.SHAPES[shape]
            scene.render.resolution_x, scene.render.resolution_y = width, height
            scene.render.resolution_percentage = 100
            margin = (0.1, 0.12) if shape == "landscape" else (0.08, 0.2)
            distance = 0.8
            while distance < 12:
                position = centre - forward * distance
                aim(cam, tuple(position), tuple(centre), lens)
                bpy.context.view_layer.update()
                projected = [world_to_camera_view(scene, cam, c) for c in corners]
                if all(margin[0] <= p.x <= 1 - margin[0] and margin[1] <= p.y <= 1 - margin[1]
                       and p.z > 0 for p in projected):
                    break
                distance += 0.02
            x0, y0, x1, y1 = hall.rect
            inside = x0 + 0.25 < position.x < x1 - 0.25 and y0 + 0.25 < position.y < y1 - 0.25
            out[key][shape] = dict(position=_round(position, 2), target=_round(centre, 2), lens=lens)
            print(f"FIT {key} {shape} {distance:.2f} m{'' if inside else ' OUTSIDE THE HALL'}",
                  flush=True)
    print("FITTED " + json.dumps(out), flush=True)


roof = build()
if command == "save":
    path = RENDERS / "showroom.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(path))
elif command == "plan":
    plan_view(roof)
elif command == "previews":
    previews(roof)
elif command == "stills":
    stills(roof)
elif command == "clips":
    clips_render(roof)
elif command == "masks":
    masks(roof)
elif command == "env":
    env_maps(roof)
elif command == "data":
    data(roof)
elif command == "fit":
    fit(roof)
elif command == "walk":
    from kenta import walk  # noqa: E402

    sizes = {"default": 2048, "shell": 4096, "ceiling": 1024, "body-care": 4096, "face-care": 4096}
    if ATLAS:
        sizes = {"default": ATLAS}
    walk.export(roof, RENDERS / "walk", sizes, SAMPLES or 32, targets, RESUME)
else:
    raise SystemExit(f"Unknown command {command}")
