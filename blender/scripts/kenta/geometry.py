"""Mesh helpers. Every function takes millimetres and creates an object in metres."""

import math

import bpy

MM = 0.001


def rounded(points, steps=4):
    """Turns (radius, height[, fillet]) corners into a smooth outline."""
    result = []
    for index, point in enumerate(points):
        fillet = point[2] if len(point) > 2 else 0
        if not fillet or index in (0, len(points) - 1):
            result.append((point[0], point[1]))
            continue
        before, after = points[index - 1], points[index + 1]
        ax, ay = before[0] - point[0], before[1] - point[1]
        bx, by = after[0] - point[0], after[1] - point[1]
        la, lb = math.hypot(ax, ay), math.hypot(bx, by)
        ax, ay, bx, by = ax / la, ay / la, bx / lb, by / lb
        angle = math.acos(max(-1, min(1, ax * bx + ay * by)))
        reach = min(fillet / math.tan(angle / 2), la * 0.49, lb * 0.49)
        radius = reach * math.tan(angle / 2)
        mx, my = ax + bx, ay + by
        length = math.hypot(mx, my)
        distance = radius / math.sin(angle / 2)
        cx = point[0] + mx / length * distance
        cy = point[1] + my / length * distance
        start = math.atan2(point[1] + ay * reach - cy, point[0] + ax * reach - cx)
        end = math.atan2(point[1] + by * reach - cy, point[0] + bx * reach - cx)
        sweep = (end - start + math.pi) % (2 * math.pi) - math.pi
        for step in range(steps + 1):
            turn = start + sweep * step / steps
            result.append((cx + radius * math.cos(turn), cy + radius * math.sin(turn)))
    return result


def _finish(name, verts, faces, material, uvs=None, sharp_angle=40):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x * MM, y * MM, z * MM) for x, y, z in verts], [], faces)
    if uvs:
        layer = mesh.uv_layers.new(name="UVMap")
        for polygon in mesh.polygons:
            for loop, uv in zip(polygon.loop_indices, uvs[polygon.index]):
                layer.data[loop].uv = uv
    mesh.validate()
    mesh.shade_smooth()
    if sharp_angle:
        mesh.set_sharp_from_angle(angle=math.radians(sharp_angle))
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def lathe(name, profile, material, segments=96, uv_repeat=1, sharp_angle=40):
    """Spins an outline around the vertical axis.

    Walk the outline so the solid is on the left: up the outside, down the inside.
    UVs run once around and once from bottom to top.
    """
    verts, rings = [], []
    for radius, height in profile:
        if radius < 1e-6:
            rings.append([len(verts)])
            verts.append((0, 0, height))
            continue
        ring = []
        for step in range(segments):
            turn = 2 * math.pi * step / segments
            ring.append(len(verts))
            verts.append((radius * math.sin(turn), -radius * math.cos(turn), height))
        rings.append(ring)

    travelled = [0]
    for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
        travelled.append(travelled[-1] + math.hypot(r1 - r0, z1 - z0))
    total = travelled[-1] or 1

    faces, uvs = [], []
    for index, (lower, upper) in enumerate(zip(rings, rings[1:])):
        v0, v1 = travelled[index] / total, travelled[index + 1] / total
        for step in range(segments):
            after = (step + 1) % segments
            u0, u1 = uv_repeat * step / segments, uv_repeat * (step + 1) / segments
            middle = (u0 + u1) / 2
            if len(lower) == 1 and len(upper) == 1:
                continue
            if len(lower) == 1:
                faces.append((lower[0], upper[after], upper[step]))
                uvs.append(((middle, v0), (u1, v1), (u0, v1)))
            elif len(upper) == 1:
                faces.append((lower[step], lower[after], upper[0]))
                uvs.append(((u0, v0), (u1, v0), (middle, v1)))
            else:
                faces.append((lower[step], lower[after], upper[after], upper[step]))
                uvs.append(((u0, v0), (u1, v0), (u1, v1), (u0, v1)))
    return _finish(name, verts, faces, material, uvs, sharp_angle)


def ridged_band(name, material, radius, bottom, top, ridges, depth, fade=0.5):
    """A grip band: vertical ridges that fade into a plain ring above and below.

    `radius` is the outside of the ridges. Grooves go `depth` inwards.
    """
    shape = (0.0, 0.0, 1.0, 1.0)
    count = ridges * len(shape)
    verts, faces = [], []
    levels = (
        (bottom, 0.0),
        (bottom + fade, 1.0),
        (top - fade, 1.0),
        (top, 0.0),
    )
    for height, amount in levels:
        for step in range(count):
            turn = 2 * math.pi * step / count
            r = radius - depth * amount * shape[step % len(shape)]
            verts.append((r * math.sin(turn), -r * math.cos(turn), height))
    for level in range(len(levels) - 1):
        for step in range(count):
            after = (step + 1) % count
            a, b = level * count, (level + 1) * count
            faces.append((a + step, a + after, b + after, b + step))
    return _finish(name, verts, faces, material, None, 60)


def label(name, material, radius, bottom, height, start, width, segments=96,
          radius_top=None):
    """A sheet wrapped around a cylinder. `start` is the left edge, seen from the
    front, as a distance along the surface from the middle of the front."""
    radius_top = radius if radius_top is None else radius_top
    verts, faces, uvs = [], [], []
    for step in range(segments + 1):
        along = step / segments
        turn = (start + width * along) / radius
        for r, z in ((radius, bottom), (radius_top, bottom + height)):
            verts.append((r * math.sin(turn), -r * math.cos(turn), z))
    for step in range(segments):
        a = step * 2
        u0, u1 = step / segments, (step + 1) / segments
        faces.append((a, a + 2, a + 3, a + 1))
        uvs.append(((u0, 0), (u1, 0), (u1, 1), (u0, 1)))
    return _finish(name, verts, faces, material, uvs, 0)


def _rect_path(hx, hy, corner):
    """The pieces of a rounded rectangle, starting at the middle of the front
    (-Y) and walking towards +X, like `lathe`. Returns pieces and the length."""
    c = max(0.0, min(corner, hx, hy))
    pieces = []  # (length, function from 0..1 to (x, y))

    def line(a, b):
        length = math.hypot(b[0] - a[0], b[1] - a[1])
        pieces.append((length, lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)))

    def arc(cx, cy, start):
        pieces.append(
            (
                math.pi / 2 * c,
                lambda t: (
                    cx + c * math.cos(start + t * math.pi / 2),
                    cy + c * math.sin(start + t * math.pi / 2),
                ),
            )
        )

    line((0, -hy), (hx - c, -hy))
    arc(hx - c, -hy + c, -math.pi / 2)
    line((hx, -hy + c), (hx, hy - c))
    arc(hx - c, hy - c, 0)
    line((hx - c, hy), (-hx + c, hy))
    arc(-hx + c, hy - c, math.pi / 2)
    line((-hx, hy - c), (-hx, -hy + c))
    arc(-hx + c, -hy + c, math.pi)
    line((-hx + c, -hy), (0, -hy))
    pieces = [piece for piece in pieces if piece[0] > 1e-9]
    return pieces, sum(length for length, _ in pieces)


def rect_point(hx, hy, corner, distance):
    """The point `distance` along a rounded rectangle from the middle of the front."""
    pieces, total = _rect_path(hx, hy, corner)
    distance %= total
    for length, point in pieces:
        if distance <= length:
            return point(distance / length)
        distance -= length
    return pieces[-1][1](1)


def loft(name, rings, material, segments=96, sharp_angle=40):
    """Like `lathe`, but each ring is a rounded rectangle.

    `rings` is a list of (half width, half depth, corner radius, height). A ring
    with zero half width is a single centre point. A ring whose corner equals both
    halves is a circle, so a square body can rise into a round neck. Points are
    spaced evenly along each ring, so every ring lines up with the next.
    """
    verts, rings_index = [], []
    for hx, hy, corner, height in rings:
        if hx < 1e-6:
            rings_index.append([len(verts)])
            verts.append((0, 0, height))
            continue
        _, total = _rect_path(hx, hy, corner)
        ring = []
        for step in range(segments):
            x, y = rect_point(hx, hy, corner, total * step / segments)
            ring.append(len(verts))
            verts.append((x, y, height))
        rings_index.append(ring)

    faces = []
    for lower, upper in zip(rings_index, rings_index[1:]):
        for step in range(segments):
            after = (step + 1) % segments
            if len(lower) == 1 and len(upper) == 1:
                continue
            if len(lower) == 1:
                faces.append((lower[0], upper[after], upper[step]))
            elif len(upper) == 1:
                faces.append((lower[step], lower[after], upper[0]))
            else:
                faces.append((lower[step], lower[after], upper[after], upper[step]))
    return _finish(name, verts, faces, material, None, sharp_angle)


def rect_label(name, material, hx, hy, corner, bottom, height, start, width,
               segments=160):
    """A label wrapped around a rounded rectangle. `start` and `width` are
    distances along the surface, as for `label`."""
    verts, faces, uvs = [], [], []
    for step in range(segments + 1):
        along = step / segments
        x, y = rect_point(hx, hy, corner, start + width * along)
        verts += [(x, y, bottom), (x, y, bottom + height)]
    for step in range(segments):
        a = step * 2
        u0, u1 = step / segments, (step + 1) / segments
        faces.append((a, a + 2, a + 3, a + 1))
        uvs.append(((u0, 0), (u1, 0), (u1, 1), (u0, 1)))
    return _finish(name, verts, faces, material, uvs, 30)


def partial_lathe(name, profile, material, start, end, segments=48):
    """A lathe over part of a turn, from angle `start` to `end` in radians,
    measured from the front. Used for the hood of a dropper."""
    verts, rings = [], []
    for radius, height in profile:
        ring = []
        for step in range(segments + 1):
            turn = start + (end - start) * step / segments
            ring.append(len(verts))
            verts.append((radius * math.sin(turn), -radius * math.cos(turn), height))
        rings.append(ring)
    faces = []
    for lower, upper in zip(rings, rings[1:]):
        for step in range(segments):
            faces.append((lower[step], lower[step + 1], upper[step + 1], upper[step]))
    return _finish(name, verts, faces, material, None, 50)


def box(name, material, hx, hy, height, corner, bevel=1.5, bottom=0.0, segments=64):
    """A block with rounded upright edges and softened top and bottom."""
    b = min(bevel, corner * 0.9, height / 3)
    rings = [
        (0, 0, 0, bottom),
        (hx - b, hy - b, corner - b, bottom),
        (hx - b * 0.3, hy - b * 0.3, corner - b * 0.3, bottom + b * 0.3),
        (hx, hy, corner, bottom + b),
        (hx, hy, corner, bottom + height - b),
        (hx - b * 0.3, hy - b * 0.3, corner - b * 0.3, bottom + height - b * 0.3),
        (hx - b, hy - b, corner - b, bottom + height),
        (0, 0, 0, bottom + height),
    ]
    return loft(name, rings, material, segments, 35)


def flat_label(name, material, x0, x1, z0, z1, y):
    """A flat label facing the front, for boxes and bars."""
    verts = [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]
    return _finish(name, verts, [(0, 1, 2, 3)], material, [((0, 0), (1, 0), (1, 1), (0, 1))], 0)


def join(name, objects):
    """Parents the parts to one empty, so a product is a single named node."""
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    for obj in objects:
        obj.parent = root
    return root
