"""Builds the contents of each hall. Products come from the showcase list in
docs/SHOWROOM_3D.md: one full-detail `showcase` copy per product per hall, the
rest repeated as stock. Nothing here invents packaging.
"""

import math

import bpy

from . import building, fixtures, marble, props, stock
from . import materials as m
from . import showroom as plan

QUARTER = math.pi / 2
# Inner faces of the outside walls, and the half thickness of inside walls.
WEST = plan.LEFT + plan.OUTER / 2
EAST = plan.RIGHT - plan.OUTER / 2
SOUTH = plan.FRONT + plan.OUTER / 2
NORTH = plan.BACK - plan.OUTER / 2
HALF = plan.INNER / 2

# Containers that the clinic stacks on its shelves (see kenta9 and _00A6320).
STACKS = {
    "whitening-black-soap", "rejuvenating-and-repair-black-soap", "stretch-mark-repair-cream",
    "coffee-scrub", "whitening-face-cream", "acne-pimples-face-cream", "mango-body-butter",
    "acne-pimples-face-soap",
}

# The clinic's own shelf from 1.5, and a floor-to-ceiling version of it.
CLINIC_SHELF = dict(width=0.81, depth=0.32, height=2.0, panel=0.018, board=0.02,
                    boards=[1.59, 1.21, 0.82, 0.43])
TALL_SHELF = dict(width=0.81, depth=0.36, height=3.2, panel=0.018, board=0.02,
                  boards=[2.8, 2.4, 2.0, 1.6, 1.21, 0.82, 0.43])

_SHELVES = {}

# Face care: the niche columns holding the showcased products (see face_care).
FEATURE_COLUMNS = (5, 6)


def _shelf_parts(config):
    key = tuple(config["boards"]) + (config["height"], config["depth"])
    if key not in _SHELVES:
        kit = building.collection("kit__shelves")
        layer = bpy.context.view_layer.layer_collection.children[kit.name]
        # Joining the parts needs them in the view layer. Afterwards the originals
        # stay hidden, and the halls hold linked copies.
        layer.exclude = False
        unit, trim = fixtures.shelf_unit(marble.material(), m.gold_polished(), collection=kit,
                                         name=f"shelf_{len(_SHELVES)}", **config)
        layer.exclude = True
        _SHELVES[key] = (unit, trim)
    return _SHELVES[key]


def shelf(parent, name, x, y, turn, config):
    """A linked copy of a marble shelf unit, its front centre at x, y."""
    holder = props.group(name, parent, (x, y, 0), turn)
    for part in _shelf_parts(config):
        copy = part.copy()
        copy.name = f"{name}__{part.name.split('_')[0]}"
        fixtures.link(copy, holder.users_collection[0])
        copy.parent = holder
    shelf_lights(holder, name, config)
    return holder


def shelf_lights(holder, name, config):
    """A warm LED strip under the front of each board, lighting the compartment
    below it, as in a lit retail shelf."""
    strip = props.glow("shelf_led", "#ffd7a6", 30.0)
    inner = config["width"] - 2 * config["panel"] - 0.02
    ceilings = [config["height"]] + config["boards"][:-1]
    for i, top in enumerate(ceilings):
        props.box(holder, f"{name}__led_{i}", 0, 0.03, top - config["board"] - 0.004, inner, 0.012,
                  0.004, strip, 0)


def compartments(config):
    """Floor height and clear height of each open compartment, top first."""
    tops = [config["height"] - config["board"]] + [b - config["board"] for b in config["boards"]]
    return [(floor, ceiling - floor) for floor, ceiling in zip(config["boards"], tops)]


def fill(slug, parent, x0, x1, y0, y1, z, clear, hall=None, seed=0, max_high=3, gap=0.012):
    """Fills a space with stock, stacked if the container stacks. With `hall`,
    the middle of the front row is the full-detail copy a visitor taps."""
    width, depth, height = stock.size(slug)
    high = 1
    if slug in STACKS:
        high = max(1, min(max_high, int((clear - 0.015) // (height + 0.002))))
    elif height > clear - 0.01:
        return
    rows = max(1, int((y1 - y0 + gap) // (depth + gap)))
    for r in range(rows):
        y = y0 + depth / 2 + r * (depth + gap)
        xs = stock.row(slug, parent, x0, x1, y, z, high, gap, seed * 31 + r) if (r or not hall) \
            else None
        if xs is None:
            count = max(1, int((x1 - x0 + gap) // (width + gap)))
            middle = count // 2
            pitch = (x1 - x0 - width) / max(1, count - 1) if count > 1 else 0
            start = x0 + width / 2 if count > 1 else (x0 + x1) / 2
            for i in range(count):
                x = start + i * pitch
                for level in range(high):
                    if i == middle and level == 0:
                        stock.showcase(slug, parent, (x, y, z), hall)
                    else:
                        stock.place(slug, parent, (x, y, z + level * (height + 0.0015)),
                                    stock._jitter(seed + i * 5 + level) * 0.1)


def stock_shelf(holder, config, plan_rows, hall=None, showcase_rows=(), seed=0):
    """Fills a shelf's compartments, top first, with one product each.
    `plan_rows` lists a slug (or None) per compartment; `showcase_rows` the
    compartments whose front middle copy is the one a visitor taps."""
    inner = config["width"] / 2 - config["panel"] - 0.012
    for index, ((floor, clear), slug) in enumerate(zip(compartments(config), plan_rows)):
        if not slug:
            continue
        fill(slug, holder, -inner, inner, 0.018, config["depth"] - 0.02, floor, clear,
             hall if index in showcase_rows else None, seed + index)


# Halls -----------------------------------------------------------------------


def entrance(hall, where):
    """A marble podium under spotlights with the three best sellers."""
    root = props.group(f"hall__{hall.key}", collection=where)
    vinyl = marble.material()
    gold = m.gold_polished()
    stone = m.plastic("bar_top", "#f3f1ec", 0.18)
    props.cylinder(root, "room__podium_base", 0, -7.5, 0, 2.05, 0.06, stone, 96, bevel=0.01)
    props.cylinder(root, "room__podium_base_trim", 0, -7.5, 0.0, 2.08, 0.02, gold, 96)
    podiums = [
        ("whitening-black-soap", -1.05, -7.65, 0.46, 0.92),
        ("radiant-glow-oil", 0.0, -7.2, 0.5, 1.1),
        ("stretch-mark-repair-cream", 1.05, -7.65, 0.46, 0.8),
    ]
    for slug, x, y, radius, height in podiums:
        props.cylinder(root, f"room__podium_{slug}", x, y, 0.06, radius, height - 0.06, vinyl, 96,
                       bevel=0.008)
        props.cylinder(root, f"room__podium_ring_{slug}", x, y, height - 0.012, radius + 0.006,
                       0.014, gold, 96)
        top = props.group(f"room__podium_top_{slug}", root, (x, y, height))
        w, d, h = stock.size(slug)
        stock.showcase(slug, top, (0, -radius * 0.45, 0), hall.key)
        # A small pyramid of stock behind the showcase copy.
        step = w + 0.018
        back = [(-step, -radius * 0.45), (step, -radius * 0.45),
                (-step * 1.5, -radius * 0.45 + d + 0.03), (-step * 0.5, -radius * 0.45 + d + 0.03),
                (step * 0.5, -radius * 0.45 + d + 0.03), (step * 1.5, -radius * 0.45 + d + 0.03),
                (-step, -radius * 0.45 + 2 * (d + 0.03)), (0, -radius * 0.45 + 2 * (d + 0.03)),
                (step, -radius * 0.45 + 2 * (d + 0.03))]
        for i, (bx, by) in enumerate(back):
            stock.place(slug, top, (bx, by, 0), stock._jitter(i + x) * 0.2)
            # Jars stack into a small pyramid at the back.
            if slug in STACKS and i >= 2:
                stock.place(slug, top, (bx, by, h + 0.0015), stock._jitter(i + 9 + x) * 0.2)
            if slug in STACKS and i >= 6:
                stock.place(slug, top, (bx, by, 2 * (h + 0.0015)), stock._jitter(i + 19 + x) * 0.2)
        building.spot(f"light__podium_{slug}", (x * 0.6, y - 1.6, plan.WALL_HEIGHT - 0.05),
                      (x, y, height), 650, where, 22)
    # Plants either side of the archway and by the glass.
    props.topiary(root, "room__topiary_left", -3.35, -4.75, radius=0.34, stem=0.55)
    props.topiary(root, "room__topiary_right", 3.35, -4.75, radius=0.34, stem=0.55)
    props.snake_plant(root, "room__snake_left", -3.45, -12.35, 1.15, 1)
    props.snake_plant(root, "room__snake_right", 3.45, -12.35, 1.15, 2)
    # Marble panels with gold edges beside the archway.
    for side in (-1, 1):
        x = side * (4 - HALF - 0.03)
        props.slabs(root, f"room__cladding_{side}", x, -5.8, 0, 0.06, 2.9, plan.WALL_HEIGHT, vinyl,
                    1.0, 2 + side)
        for edge in (-7.25, -4.35):
            props.box(root, f"room__cladding_trim_{side}_{edge}", x - side * 0.035, edge, 0, 0.012,
                      0.02, plan.WALL_HEIGHT, gold, 0.002)
    building.hall_light(hall, where, 0.55)
    return root


def face_care(hall, where):
    """A long wall of backlit marble niches, one product to each."""
    root = props.group(f"hall__{hall.key}", collection=where)
    vinyl = marble.material()
    gold = m.gold_polished()
    length, depth = 8.8, 0.4
    wall = props.group("room__niche_wall", root, (WEST + depth, -8.0, 0), QUARTER)
    rows = [(0.74, 1.16), (1.3, 1.72), (1.86, 2.28)]
    columns = 11
    pitch = length / columns
    fin = 0.16
    # Base cabinet, bands between the rows, and the fascia up to the ceiling.
    props.slabs(wall, "room__niche_base", 0, depth / 2, 0, length, depth, rows[0][0], vinyl, pitch, 1)
    # Bands run between the rows of openings, and from the top row to the ceiling.
    bands = [(a[1], b[0]) for a, b in zip(rows, rows[1:])] + [(rows[-1][1], plan.WALL_HEIGHT)]
    for i, (low, high) in enumerate(bands):
        props.slabs(wall, f"room__niche_band_{i}", 0, depth / 2, low, length, depth, high - low,
                    vinyl, pitch, i * 5 + 2)
    # Fins stand between the openings of each row only, so no two solids overlap.
    for r, (low, high) in enumerate(rows):
        for c in range(columns + 1):
            x = -length / 2 + c * pitch
            w = fin if 0 < c < columns else fin / 2
            x += (w / 2 if c == 0 else -w / 2 if c == columns else 0)
            props.box(wall, f"room__niche_fin_{r}_{c}", x, depth / 2, low, w, depth, high - low,
                      vinyl, 0.003, c + r)
            props.box(wall, f"room__niche_gold_{r}_{c}", x, -0.004, low, 0.012, 0.008, high - low,
                      gold, 0.002)
    # Backlit marble behind the openings.
    props.slabs(wall, "room__niche_light", 0, depth - 0.01, rows[0][0], length, 0.02,
                rows[-1][1] - rows[0][0], backlit_marble(), pitch, 3, 0)
    products = ["gentle-face-cleanser", "hydrating-exfoliating-face-toner", "rose-glow-serum",
                "whitening-face-cream", "acne-pimples-face-cream"]
    inner = pitch - fin
    featured = set()
    for c in range(columns):
        cx = -length / 2 + (c + 0.5) * pitch
        for r, (floor, top) in enumerate(rows):
            slug = products[(c + r * 2) % len(products)]
            w, d, h = stock.size(slug)
            spot = props.group(f"room__niche_{c}_{r}", wall, (cx, 0, floor))
            # Two neighbouring columns in the middle of the wall show each product
            # once, so the camera can frame all five close up.
            hero = c in FEATURE_COLUMNS and slug not in featured
            if hero:
                featured.add(slug)
                stock.showcase(slug, spot, (0, 0.1, 0), hall.key)
            else:
                stock.place(slug, spot, (0, 0.1, 0), stock._jitter(c * 3 + r) * 0.15)
            # Two beside it at the front, two behind: five of the same product.
            spread = min(w * 1.2, inner / 2 - w / 2 - 0.01)
            for k, (px, py) in enumerate(((-spread, 0.1), (spread, 0.1),
                                          (-spread / 2, 0.24), (spread / 2, 0.24))):
                stock.place(slug, spot, (px, py, 0), stock._jitter(c + r * 3 + k) * 0.15)
    # A long velvet bench facing the niches, and plants.
    props.box(root, "room__bench_base", -10.6, -8.6, 0, 0.5, 2.6, 0.06,
              m.plastic("plinth_black", "#141414"), 0.004)
    props.box(root, "room__bench", -10.6, -8.6, 0.06, 0.55, 2.7, 0.4, props.velvet(), 0.05)
    props.snake_plant(root, "room__snake_face", -4.65, -12.3, 1.1, 3)
    props.topiary(root, "room__topiary_face", -4.7, -3.75, radius=0.3, stem=0.45)
    building.area("light__niche_wash", (-13.2, -8.0, plan.WALL_HEIGHT - 0.06), (-14.8, -8.0, 1.2),
                  240, (8.8, 0.5), where)
    building.hall_light(hall, where, 0.55)
    return root


def backlit_marble():
    """The marble print, lit from behind like onyx."""
    mat = bpy.data.materials.get("marble_backlit")
    if mat:
        return mat
    mat = marble.material().copy()
    mat.name = "marble_backlit"
    tree, links = mat.node_tree, mat.node_tree.links
    shader = tree.nodes["Principled BSDF"]
    colour = shader.inputs["Base Color"].links[0].from_socket
    warm = tree.nodes.new("ShaderNodeMix")
    warm.data_type = "RGBA"
    warm.blend_type = "MULTIPLY"
    warm.inputs["Factor"].default_value = 1
    warm.inputs[7].default_value = (1.0, 0.72, 0.42, 1)
    links.new(colour, warm.inputs[6])
    links.new(warm.outputs[2], shader.inputs["Emission Color"])
    shader.inputs["Emission Strength"].default_value = 3.2
    return mat


def body_care(hall, where):
    """Floor-to-ceiling marble shelving, stocked in quantity."""
    root = props.group(f"hall__{hall.key}", collection=where)
    config = TALL_SHELF
    units = 9
    width = config["width"]
    first = 1.0 - (units - 1) * width / 2
    # Top first: eight compartments. Lotions stand in the taller middle ones.
    layouts = {
        "brightening-moisturizing-body-lotion": ["mango-body-butter", "brightening-moisturizing-body-lotion",
                                                 "brightening-moisturizing-body-lotion",
                                                 "brightening-moisturizing-body-lotion",
                                                 "brightening-moisturizing-body-lotion",
                                                 "brightening-moisturizing-body-lotion",
                                                 "mango-body-butter"],
        "mango-body-butter": ["stretch-mark-repair-cream", "mango-body-butter", "mango-body-butter",
                              "mango-body-butter", "mango-body-butter", "mango-body-butter",
                              "mango-body-butter"],
        "stretch-mark-repair-cream": ["mango-body-butter", "stretch-mark-repair-cream",
                                      "stretch-mark-repair-cream", "stretch-mark-repair-cream",
                                      "stretch-mark-repair-cream", "stretch-mark-repair-cream",
                                      "stretch-mark-repair-cream"],
    }
    # The middle unit is a featured bay: one of each product, stacked at eye
    # level, so a camera can frame all three close up in both shapes.
    layouts["feature"] = ["mango-body-butter", "stretch-mark-repair-cream",
                          "stretch-mark-repair-cream", "brightening-moisturizing-body-lotion",
                          "mango-body-butter", "brightening-moisturizing-body-lotion",
                          "mango-body-butter"]
    order = ["brightening-moisturizing-body-lotion"] * 3 + ["mango-body-butter", "feature",
                                                          "mango-body-butter"] + \
        ["stretch-mark-repair-cream"] * 3
    for i in range(units):
        y = first + i * width
        unit = shelf(root, f"room__tall_shelf_{i}", WEST + config["depth"], y, QUARTER, config)
        slug = order[i]
        featured = slug == "feature"
        stock_shelf(unit, config, layouts[slug], hall.key if featured else None,
                    (2, 3, 4) if featured else (), seed=i * 11)
    props.ottoman(root, "room__ottoman_body_1", -12.3, 3.5)
    props.ottoman(root, "room__ottoman_body_2", -11.4, 4.1, turn=0.3)
    props.snake_plant(root, "room__snake_body_2", -7.6, 4.4, 1.1, 11)
    props.topiary(root, "room__topiary_body", -4.7, 4.3, radius=0.3, stem=0.45)
    props.snake_plant(root, "room__snake_body", -14.4, -2.55, 1.0, 4)
    building.area("light__shelf_wash", (-13.0, 1.0, plan.WALL_HEIGHT - 0.06), (-14.8, 1.0, 1.4),
                  700, (7.4, 0.5), where)
    building.hall_light(hall, where, 0.55)
    return root


def soap_bar(hall, where):
    """A counter-height marble bar with soaps and scrubs, and stock behind it."""
    root = props.group(f"hall__{hall.key}", collection=where)
    vinyl = marble.material()
    gold = m.gold_polished()
    top_stone = m.plastic("bar_top", "#f3f1ec", 0.18)
    bar = props.group("room__bar", root, (-10.4, 9.1, 0), QUARTER)
    length, depth, height = 5.0, 0.7, 0.98
    props.box(bar, "room__bar_kick", 0, depth / 2, 0, length - 0.08, depth - 0.08, 0.1, gold, 0.004)
    for i in range(5):
        x = -length / 2 + (i + 0.5) * length / 5
        props.box(bar, f"room__bar_front_{i}", x, depth / 2, 0.1, length / 5 - 0.004, depth,
                  height - 0.15, vinyl, 0.003, i)
    props.box(bar, "room__bar_top", 0, depth / 2 - 0.03, height - 0.05, length + 0.08, depth + 0.1,
              0.05, top_stone, 0.006)
    props.box(bar, "room__bar_line", 0, -0.001, height - 0.11, length, 0.004, 0.012, gold, 0.001)
    # A stepped display in the middle of the bar: three trays in front and two
    # raised behind, so all five products sit close together for the camera.
    # Left to right as the visitor sees it.
    z = height
    riser = 0.2
    props.box(bar, "room__bar_riser", 0, 0.5, z, 1.12, 0.26, riser, vinyl, 0.004, 7)
    props.box(bar, "room__bar_riser_trim", 0, 0.369, z + riser - 0.012, 1.12, 0.004, 0.012, gold,
              0.001)
    displays = [
        # slug, centre along the bar, depth from, depth to, height, stacked
        ("rejuvenating-and-repair-black-soap", -0.56, 0.08, 0.34, z, 1),
        ("whitening-black-soap", 0.0, 0.08, 0.34, z, 1),
        ("acne-pimples-face-soap", 0.56, 0.08, 0.34, z, 2),
        ("coffee-scrub", -0.28, 0.4, 0.62, z + riser, 1),
        ("whitening-black-soap--large", 0.28, 0.4, 0.62, z + riser, 1),
    ]
    for i, (slug, x, y0, y1, base, high) in enumerate(displays):
        half = 0.24 if base == z else 0.26
        tray = props.group(f"room__tray_{slug}", bar, (0, 0, base))
        props.box(tray, f"room__tray_{i}", x, (y0 + y1) / 2, 0, 2 * half + 0.04, y1 - y0 + 0.04,
                  0.012, gold, 0.003)
        fill(slug, tray, x - half, x + half, y0, y1, 0.012, 0.4, hall.key, seed=i, max_high=high)
    # Open bowls of the soap paste and the scrub, to show what is inside.
    bowl = m.plastic("bowl_ceramic", "#f6f4ef", 0.2)
    for i, (x, paste) in enumerate([(-1.08, m.black_soap_paste()), (1.08, m.coffee_scrub())]):
        props.cylinder(bar, f"room__bowl_{i}", x, 0.2, z, 0.1, 0.07, bowl, 48, radius_top=0.14)
        props.sphere(bar, f"room__paste_{i}", x, 0.2, z + 0.035, 0.12, paste, 3, 0.04).scale = (
            1, 1, 0.32)
    # Stock at both ends of the bar.
    for i, (slug, x0, x1) in enumerate((("whitening-black-soap", -2.35, -1.35),
                                        ("coffee-scrub", 1.35, 2.35))):
        tray = props.group(f"room__end_tray_{i}", bar, (0, 0, z))
        props.box(tray, f"room__end_tray_{i}_base", (x0 + x1) / 2, 0.36, 0, x1 - x0 + 0.06, 0.46,
                  0.012, gold, 0.003)
        fill(slug, tray, x0, x1, 0.15, 0.57, 0.012, 0.4, None, seed=20 + i, max_high=2)
    # Stock behind the bar, on the clinic's shelves.
    behind = {
        0: ["rejuvenating-and-repair-black-soap"] * 7,
        1: ["whitening-black-soap"] * 7,
        2: ["coffee-scrub", "whitening-black-soap--large", "whitening-black-soap--large",
            "acne-pimples-face-soap", "acne-pimples-face-soap", "coffee-scrub", "coffee-scrub"],
        3: ["whitening-black-soap"] * 7,
        4: ["rejuvenating-and-repair-black-soap"] * 7,
        5: ["coffee-scrub"] * 7,
    }
    for i in range(6):
        y = 9.1 - 2.5 * 0.81 + 0.405 + i * 0.81
        unit = shelf(root, f"room__bar_shelf_{i}", WEST + TALL_SHELF["depth"], y, QUARTER,
                     TALL_SHELF)
        stock_shelf(unit, TALL_SHELF, behind[i], seed=50 + i)
    for i in range(4):
        props.stool(root, f"room__stool_{i}", -9.35, 7.4 + i * 1.15)
    for i in range(3):
        props.pendant(root, f"room__bar_pendant_{i}", -10.35, 7.6 + i * 1.5, 1.35)
        building.spot(f"light__bar_{i}", (-10.2, 7.6 + i * 1.5, plan.WALL_HEIGHT - 0.1),
                      (-10.4, 7.6 + i * 1.5, 1.0), 120, where, 50)
    props.snake_plant(root, "room__snake_soap", -4.65, 12.35, 1.05, 5)
    building.area("light__bar_wash", (-12.6, 9.1, plan.WALL_HEIGHT - 0.06), (-14.8, 9.1, 1.4),
                  420, (5.0, 0.5), where)
    building.hall_light(hall, where, 0.5)
    return root


def glow_oil(hall, where):
    """A smaller, darker room: bottles on backlit glass."""
    root = props.group(f"hall__{hall.key}", collection=where)
    dark = props.paint("wall_dark", "#1d211e", 0.6)
    gold = m.gold_polished()
    x0, y0, x1, y1 = -4 + HALF, 7 + HALF, 4 - HALF, NORTH
    # Dark lining on the four walls, with the doorway left open.
    lining = 0.02
    props.box(root, "room__glow_lining_back", 0, y1 - lining / 2, 0, x1 - x0, lining,
              plan.WALL_HEIGHT, dark, 0)
    props.box(root, "room__glow_lining_1", x1 - lining / 2, (y0 + y1) / 2, 0, lining, y1 - y0,
              plan.WALL_HEIGHT, dark, 0)
    # The west wall keeps its doorway from the soap bar open.
    door0, door1 = plan.DOORS[("soap-bar", "glow-oil")][1] - 1.0, \
        plan.DOORS[("soap-bar", "glow-oil")][1] + 1.0
    for name, (a, b) in (("south", (y0, door0)), ("north", (door1, y1))):
        props.box(root, f"room__glow_lining_west_{name}", x0 + lining / 2, (a + b) / 2, 0, lining,
                  b - a, plan.WALL_HEIGHT, dark, 0)
    for side in (-1, 1):
        props.box(root, f"room__glow_lining_front_{side}", side * 2.46, y0 + lining / 2, 0, 2.92,
                  lining, plan.WALL_HEIGHT, dark, 0)
    dark_floor = m.plastic("floor_dark", "#2a2723", 0.25)
    props.box(root, "room__glow_floor", 0, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, 0.004, dark_floor, 0)
    # The glowing wall and its glass shelves.
    wall = props.group("room__glow_wall", root, (0, y1 - 0.32, 0))
    amber = props.glow("glow_amber", "#ffb867", 2.4)
    props.box(wall, "room__glow_panel", 0, 0.3, 0.45, 5.6, 0.02, 2.45, amber, 0)
    props.box(wall, "room__glow_frame_top", 0, 0.16, 2.9, 5.9, 0.32, 0.08, gold, 0.004)
    props.box(wall, "room__glow_frame_base", 0, 0.16, 0, 5.9, 0.32, 0.45,
              props.paint("plinth_dark", "#141614", 0.4), 0.004)
    for side in (-1, 1):
        props.box(wall, f"room__glow_frame_{side}", side * 2.91, 0.16, 0.45, 0.08, 0.32, 2.45,
                  gold, 0.004)
    shelf_glass = props.glass("shelf_glass", "#eef6f2")
    levels = [0.88, 1.32, 1.76, 2.2]
    for i, z in enumerate(levels):
        props.box(wall, f"room__glass_shelf_{i}", 0, 0.14, z - 0.012, 5.7, 0.28, 0.012,
                  shelf_glass, 0.002)
        props.box(wall, f"room__glass_edge_{i}", 0, 0.0, z - 0.016, 5.7, 0.006, 0.006, gold, 0.001)
        slug = "radiant-glow-oil--large" if i in (0, 3) else "radiant-glow-oil"
        # One spaced row, so each bottle reads against the light.
        fill(slug, wall, -2.7, 2.7, 0.08, 0.13, z, 0.42, None, seed=i,
             gap=0.11)
    # Both sizes again on a plinth in the middle of the room.
    plinth = props.group("room__glow_plinth", root, (-1.0, 10.4, 0))
    props.box(plinth, "room__glow_plinth_body", 0, 0, 0, 0.7, 0.7, 0.95, marble.material(), 0.004)
    props.box(plinth, "room__glow_plinth_ring", 0, 0, 0.94, 0.72, 0.72, 0.012, gold, 0.002)
    top = props.group("room__glow_plinth_top", plinth, (0, 0, 0.952))
    stock.showcase("radiant-glow-oil--large", top, (-0.09, -0.05, 0), hall.key)
    # Both sizes are showcased side by side on the plinth, close to the camera.
    stock.showcase("radiant-glow-oil", top, (0.08, -0.08, 0), hall.key, 0.1)
    stock.place("radiant-glow-oil", top, (0.15, 0.08, 0), -0.2)
    stock.place("radiant-glow-oil--large", top, (-0.02, 0.15, 0), 0.15)
    building.spot("light__glow_plinth", (-1.0, 9.4, plan.WALL_HEIGHT - 0.05), (-1.0, 10.4, 1.0), 90,
                  where, 20)
    building.area("light__glow_wash", (0, 10.6, plan.WALL_HEIGHT - 0.06), (0, 12.6, 1.5), 140,
                  (5.0, 0.4), where)
    building.hall_light(hall, where, 0.12, (1.0, 0.82, 0.62))
    return root


# The four sets, in table order. Only products with a model are laid out; each
# set also has a blank glass card for the website to write on (Prompt 3.2).
ROUTINES = [
    ("half-cast", ["whitening-black-soap", "whitening-face-cream", "coffee-scrub"]),
    ("caramel", ["radiant-glow-oil"]),
    ("acne-face", []),
    ("moisturizing-glow", []),
]


def routine_table(hall, where):
    """A long marble table with each set laid out as a routine."""
    root = props.group(f"hall__{hall.key}", collection=where)
    vinyl = marble.material()
    gold = m.gold_polished()
    acrylic = props.glass("acrylic", "#f7fbfa", 0.04)
    linen = m.plastic("linen_leaf", "#c9d8b4", 0.9)
    table = props.group("room__table", root, (0, 1.9, 0))
    length, width, height = 7.2, 1.2, 0.82
    props.slabs(table, "room__table_top", 0, 0, height - 0.06, width, length, 0.06, vinyl, 1.2, 2)
    for i, y in enumerate((-2.3, 2.3)):
        props.box(table, f"room__table_leg_{i}", 0, y, 0.04, 0.46, 1.5, height - 0.1, vinyl, 0.004,
                  i + 3)
        props.box(table, f"room__table_foot_{i}", 0, y, 0, 0.52, 1.56, 0.04, gold, 0.003)
    props.box(table, "room__table_runner", 0, 0, height, 0.46, length - 0.4, 0.003, linen, 0)
    pitch = length / 4
    for i, (key, slugs) in enumerate(ROUTINES):
        y = -length / 2 + (i + 0.5) * pitch
        station = props.group(f"room__routine_{key}", table, (0, y, height + 0.003))
        # The glass card, standing at the head of each set, blank on purpose.
        card = props.group(f"room__card_{key}", station, (0, -0.5, 0))
        props.box(card, f"room__card_foot_{key}", 0, 0, 0, 0.24, 0.06, 0.012, gold, 0.002)
        glass = props.box(card, f"room__card_glass_{key}", 0, 0, 0.012, 0.22, 0.008, 0.3, acrylic, 0.002)
        glass.rotation_euler = (math.radians(-8), 0, 0)
        glass["set"] = key
        for j, slug in enumerate(slugs):
            x = (j - (len(slugs) - 1) / 2) * 0.24
            riser = 0.04 if j % 2 == 0 else 0.0
            if riser:
                props.cylinder(station, f"room__riser_{key}_{j}", x, 0.05, 0, 0.08, riser, vinyl, 48,
                               bevel=0.003)
            stock.showcase(slug, station, (x, 0.05, riser), hall.key)
            stock.place(slug, station, (x + 0.06, 0.25, 0), 0.4)
        if not slugs:
            # A folded towel and a sprig mark a set with no product shown yet.
            props.box(station, f"room__towel_{key}", -0.12, 0.1, 0, 0.26, 0.18, 0.05,
                      m.plastic("towel_white", "#f4f2ec", 0.95), 0.015)
            props.topiary(station, f"room__sprig_{key}", 0.16, 0.12, radius=0.07, stem=0.06)
        props.pendant(root, f"room__table_pendant_{key}", 0, 1.9 + y, 1.45, radius=0.26)
        building.spot(f"light__routine_{key}", (0, 1.9 + y - 0.2, plan.WALL_HEIGHT - 0.15),
                      (0, 1.9 + y, height), 110, where, 45)
    for x, y in ((-3.4, -3.4), (3.4, -3.4)):
        props.snake_plant(root, f"room__snake_table_{x}", x, y, 1.0, int(x + 7))
    props.topiary(root, "room__topiary_table_l", -3.4, 6.4, radius=0.32, stem=0.5)
    props.topiary(root, "room__topiary_table_r", 3.4, 6.4, radius=0.32, stem=0.5)
    # Daylight from the skylight lights the table too.
    building.hall_light(hall, where, 0.4)
    return root


def treatments(hall, where):
    """A calm room with a treatment bed and soft light."""
    root = props.group(f"hall__{hall.key}", collection=where)
    vinyl = marble.material()
    gold = m.gold_polished()
    leather = m.plastic("leather_white", "#f3efe8", 0.45)
    towel = m.plastic("towel_sage", "#c7d6bd", 0.95)
    bed = props.group("room__bed", root, (10.4, 9.4, 0), 0.0)
    props.box(bed, "room__bed_base", 0, 0, 0, 1.75, 0.55, 0.06, m.plastic("plinth_black", "#141414"),
              0.004)
    props.box(bed, "room__bed_body", 0, 0, 0.06, 1.85, 0.62, 0.5, vinyl, 0.006, 1)
    props.box(bed, "room__bed_trim", 0, -0.312, 0.3, 1.85, 0.006, 0.012, gold, 0.001)
    props.box(bed, "room__bed_cushion", 0, 0, 0.56, 1.95, 0.72, 0.14, leather, 0.05)
    props.box(bed, "room__bed_pillow", 0.78, 0, 0.7, 0.3, 0.5, 0.1, leather, 0.04)
    props.box(bed, "room__bed_towel", -0.55, 0, 0.7, 0.5, 0.74, 0.03, towel, 0.012)
    props.box(bed, "room__bed_towel_folded", -0.62, 0.0, 0.73, 0.28, 0.36, 0.06, towel, 0.02)
    props.stool(root, "room__stool_treatment", 11.8, 8.7)
    # A trolley with the face products used in a treatment.
    trolley = props.group("room__trolley", root, (8.6, 8.4, 0), 0.2)
    shelf_glass = props.glass("shelf_glass", "#eef6f2")
    for z in (0.3, 0.82):
        props.box(trolley, f"room__trolley_glass_{z}", 0, 0, z, 0.6, 0.4, 0.012, shelf_glass, 0.002)
    for sx in (-1, 1):
        for sy in (-1, 1):
            props.box(trolley, f"room__trolley_post_{sx}_{sy}", sx * 0.29, sy * 0.19, 0, 0.018,
                      0.018, 0.84, gold, 0.003)
    for i, slug in enumerate(["rose-glow-serum", "hydrating-exfoliating-face-toner",
                              "gentle-face-cleanser", "whitening-face-cream"]):
        stock.showcase(slug, trolley, (-0.21 + i * 0.14, -0.04, 0.832), hall.key)
    # A backlit marble wall behind the bed, with plants either side.
    props.slabs(root, "room__treatment_panel", 10.4, NORTH - 0.03, 0, 4.2, 0.06, plan.WALL_HEIGHT,
                vinyl, 1.05, 4)
    props.box(root, "room__treatment_cove", 10.4, NORTH - 0.08, 2.9, 4.0, 0.03, 0.02,
              props.glow("cove_warm", "#ffe2bf", 8.0), 0)
    shelf_bar = props.group("room__treatment_shelf", root, (10.4, NORTH - 0.06 - 0.24, 1.25))
    props.box(shelf_bar, "room__treatment_shelf_board", 0, 0.12, 0, 2.2, 0.24, 0.04, vinyl, 0.004, 2)
    for i, slug in enumerate(["rose-glow-serum", "whitening-face-cream", "rose-glow-serum",
                              "acne-pimples-face-cream", "gentle-face-cleanser"]):
        stock.place(slug, shelf_bar, (-0.8 + i * 0.4, 0.12, 0.04), 0.0)
    props.snake_plant(root, "room__snake_treat_1", 7.6, 12.3, 1.15, 6)
    props.snake_plant(root, "room__snake_treat_2", 13.2, 12.3, 1.15, 7)
    props.topiary(root, "room__topiary_treat", 11.9, 4.7, radius=0.3, stem=0.45)
    building.area("light__treatment_soft", (10.4, 8.4, plan.WALL_HEIGHT - 0.06), (10.4, 9.6, 0),
                  260, (2.6, 1.6), where)
    building.hall_light(hall, where, 0.35)
    return root


def lounge(hall, where):
    """Emerald seats, certificates, plants and a screen, like the clinic's corner."""
    root = props.group(f"hall__{hall.key}", collection=where)
    vinyl = marble.material()
    gold = m.gold_polished()
    props.box(root, "room__rug", 10.0, -0.4, 0, 3.6, 3.0, 0.012, props.rug(), 0.004)
    props.sofa(root, "room__sofa", 10.0, NORTH_LOUNGE - 0.6, 2.4)
    props.ottoman(root, "room__ottoman_1", 9.1, -1.1, 0.58)
    props.ottoman(root, "room__ottoman_2", 10.9, -1.1, 0.58, turn=0.15)
    table = props.group("room__coffee_table", root, (10.0, 0.6, 0))
    props.cylinder(table, "room__coffee_base", 0, 0, 0, 0.16, 0.36, gold, 48)
    props.cylinder(table, "room__coffee_top", 0, 0, 0.36, 0.48, 0.04, vinyl, 96, bevel=0.006)
    top = props.group("room__coffee_products", table, (0, 0, 0.4))
    stock.showcase("rose-glow-serum", top, (-0.12, 0.0, 0), hall.key)
    stock.place("mango-body-butter", top, (0.12, 0.05, 0), 0.3)
    # Generic certificates above the sofa: the real ones cannot be read in any photo.
    for i, (art, x) in enumerate((("certificate-blue", 8.95), ("certificate-gold", 10.0),
                                  ("certificate-blue", 11.05))):
        props.frame(root, f"room__certificate_{i}", x, NORTH_LOUNGE - 0.02, 1.45, 0.72, 0.56, art)
    # A screen for the clinic's videos on the east wall.
    screen = props.group("room__screen", root, (EAST - 0.04, -0.2, 1.05), -QUARTER)
    props.box(screen, "room__screen_body", 0, 0.02, 0, 1.68, 0.04, 0.96,
              m.plastic("screen_black", "#0b0b0b", 0.2), 0.006)
    props.panel(screen, "room__screen_image", 0, -0.001, 0.03, 1.6, 0.9, props.screen_material())
    # The clinic's own shelf, stocked as in the photos, with a certificate inside.
    unit = shelf(root, "room__clinic_shelf_lounge", EAST - CLINIC_SHELF["depth"], -2.1, -QUARTER,
                 CLINIC_SHELF)
    stock_shelf(unit, CLINIC_SHELF, ["radiant-glow-oil", "whitening-black-soap",
                                     "rejuvenating-and-repair-black-soap",
                                     "rejuvenating-and-repair-black-soap"], seed=70)
    props.snake_plant(root, "room__snake_lounge_1", 5.0, NORTH_LOUNGE - 0.4, 1.2, 8)
    props.snake_plant(root, "room__snake_lounge_2", 11.9, NORTH_LOUNGE - 0.4, 1.2, 9)
    props.topiary(root, "room__topiary_lounge", 11.8, -4.4, radius=0.3, stem=0.45)
    building.area("light__lounge_wall", (10.0, 1.6, plan.WALL_HEIGHT - 0.06), (10.0, 3.9, 1.4), 300,
                  (3.4, 0.4), where)
    building.hall_light(hall, where, 0.5)
    return root


NORTH_LOUNGE = 4 - HALF


def counter(hall, where):
    """The reception counter, the roll-up banner and the logo on marble."""
    root = props.group(f"hall__{hall.key}", collection=where)
    vinyl = marble.material()
    gold = m.gold_polished()
    back = -5 - HALF
    # Marble wall with the logo behind the counter.
    props.slabs(root, "room__counter_wall", 10.0, back - 0.03, 0, 4.4, 0.06, plan.WALL_HEIGHT, vinyl,
                1.1, 5)
    for x in (7.8, 12.2):
        props.box(root, f"room__counter_wall_trim_{x}", x, back - 0.065, 0, 0.02, 0.012,
                  plan.WALL_HEIGHT, gold, 0.002)
    sign = props.picture("sign", "sign.png", 0.3, alpha=True)
    props.panel(root, "room__logo_sign", 10.0, back - 0.075, 1.75, 2.6, 2.6 * 655 / 1916, sign)
    # The counter.
    desk = props.group("room__counter_desk", root, (10.0, -7.4, 0))
    length, depth, height = 3.4, 0.7, 1.08
    props.box(desk, "room__desk_kick", 0, depth / 2, 0, length - 0.08, depth - 0.08, 0.1, gold, 0.004)
    for i in range(4):
        x = -length / 2 + (i + 0.5) * length / 4
        props.box(desk, f"room__desk_front_{i}", x, depth / 2, 0.1, length / 4 - 0.004, depth,
                  height - 0.16, vinyl, 0.003, i + 1)
    props.box(desk, "room__desk_top", 0, depth / 2 - 0.02, height - 0.06, length + 0.1, depth + 0.1,
              0.06, m.plastic("bar_top", "#f3f1ec", 0.18), 0.006)
    for z in (0.42, 0.74):
        props.box(desk, f"room__desk_line_{z}", 0, -0.001, z, length, 0.004, 0.012, gold, 0.001)
    on_top = props.group("room__counter_top", desk, (0, 0, height))
    # The products stand at the end nearer the door, which both camera shapes see.
    props.topiary(on_top, "room__topiary_counter", 1.35, 0.32, radius=0.13, stem=0.12)
    stock.showcase("whitening-black-soap", on_top, (-1.05, 0.25, 0), hall.key)
    stock.place("radiant-glow-oil", on_top, (-0.88, 0.3, 0), -0.2)
    stock.place("stretch-mark-repair-cream", on_top, (-1.24, 0.36, 0), 0.25)
    # The banner and the clinic's shelf, side by side as in _00A6320.
    unit = shelf(root, "room__clinic_shelf_counter", 6.3, back - CLINIC_SHELF["depth"], 0.0,
                 CLINIC_SHELF)
    stock_shelf(unit, CLINIC_SHELF, ["whitening-black-soap", "radiant-glow-oil",
                                     "rejuvenating-and-repair-black-soap",
                                     "rejuvenating-and-repair-black-soap"], seed=90)
    props.banner(root, "room__banner", 7.3, back - 0.35, -0.12)
    props.snake_plant(root, "room__snake_counter", 4.6, back - 0.45, 1.1, 10)
    props.ottoman(root, "room__ottoman_wait_1", 13.4, -11.6, 0.55)
    props.ottoman(root, "room__ottoman_wait_2", 14.1, -11.0, 0.55, turn=0.4)
    props.topiary(root, "room__topiary_counter_floor", 14.3, -12.3, radius=0.3, stem=0.45)
    building.area("light__counter_wall", (10.0, -6.6, plan.WALL_HEIGHT - 0.06), (10.0, -5.1, 1.6),
                  260, (4.0, 0.4), where)
    building.hall_light(hall, where, 0.55)
    return root


BUILDERS = {
    "entrance": entrance,
    "face-care": face_care,
    "body-care": body_care,
    "soap-bar": soap_bar,
    "glow-oil": glow_oil,
    "routine-table": routine_table,
    "treatments": treatments,
    "lounge": lounge,
    "counter": counter,
}
