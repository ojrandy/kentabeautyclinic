"""The showroom floor plan, shared by every script that builds or renders it.

Blender axes, metres: X runs left to right across the front, Y runs from the
entrance (south, y = -13) to the back wall (north, y = 13), Z is up.

The halls form a loop. The visitor enters in the middle of the front, turns
left and walks up the left side, crosses the back, comes down the right side
and ends at the counter beside the door. Each hall in the tour shares a wall
and a doorway with the next one.

    y=13 +-----------+---------+-----------+
         | 4 soap    | 5 glow  | 7         |
         | bar       |  oil    | treatment |
     y=5 +-----------+---------+  suite    |  y=4
         | 3 body    | 6       +-----------+
         | care      | routine | 8 lounge  |
    y=-3 +-----------+ table   |           |
         | 2 face    |---------+-----------+  y=-5
         | care      | 1       | 9 counter |
         | gallery   | entrance|           |
   y=-13 +-----------+--glass--+-----------+
        x=-15      x=-4       x=4        x=15
"""

from dataclasses import dataclass

WIDTH = 30.0
DEPTH = 26.0
LEFT, RIGHT = -WIDTH / 2, WIDTH / 2
FRONT, BACK = -DEPTH / 2, DEPTH / 2
WALL_HEIGHT = 3.4
OUTER = 0.3
INNER = 0.16
DOOR = 2.0


@dataclass(frozen=True)
class Hall:
    key: str
    order: int
    rect: tuple  # x0, y0, x1, y1

    @property
    def centre(self):
        x0, y0, x1, y1 = self.rect
        return ((x0 + x1) / 2, (y0 + y1) / 2)


# Keys match `?hall=<key>` on the website.
HALLS = [
    Hall("entrance", 1, (-4, -13, 4, -4)),
    Hall("face-care", 2, (-15, -13, -4, -3)),
    Hall("body-care", 3, (-15, -3, -4, 5)),
    Hall("soap-bar", 4, (-15, 5, -4, 13)),
    Hall("glow-oil", 5, (-4, 7, 4, 13)),
    Hall("routine-table", 6, (-4, -4, 4, 7)),
    Hall("treatments", 7, (4, 4, 15, 13)),
    Hall("lounge", 8, (4, -5, 15, 4)),
    Hall("counter", 9, (4, -13, 15, -5)),
]
BY_KEY = {hall.key: hall for hall in HALLS}

# Wall lines: start, end, thickness, and the openings along them as distances
# from the start. Openings are full height, so the plan reads clearly from above.
WALLS = [
    # Outside. The front of the entrance is a glass shopfront.
    ((LEFT, FRONT), (RIGHT, FRONT), OUTER, [(11, 19)]),
    ((LEFT, BACK), (RIGHT, BACK), OUTER, []),
    ((LEFT, FRONT), (LEFT, BACK), OUTER, []),
    ((RIGHT, FRONT), (RIGHT, BACK), OUTER, []),
    # Left side: entrance to face care, body care to the table, soap bar to glow oil.
    ((-4, FRONT), (-4, BACK), INNER, [(3.6, 5.6), (13.5, 15.5), (21.5, 23.5)]),
    # Right side: entrance to counter, lounge to the table, table to treatments.
    ((4, FRONT), (4, BACK), INNER, [(3.0, 5.0), (12.0, 14.0), (17.4, 19.4)]),
    # Across the left column.
    ((LEFT, -3), (-4, -3), INNER, [(4.5, 6.5)]),
    ((LEFT, 5), (-4, 5), INNER, [(4.5, 6.5)]),
    # Across the right column.
    # The counter's back wall carries the logo, so its doorway sits at the east end.
    ((4, -5), (RIGHT, -5), INNER, [(8.4, 10.4)]),
    # Treatments to the lounge at the east end, clear of the sofa and certificates,
    # in line with the lounge's doorway to the counter.
    ((4, 4), (RIGHT, 4), INNER, [(8.4, 10.4)]),
    # The middle: an archway from the entrance to the table, a door to glow oil.
    ((-4, -4), (4, -4), INNER, [(1.2, 6.8)]),
    ((-4, 7), (4, 7), INNER, [(3.0, 5.0)]),
]

# The skylight over the routine table, where the logo is printed on the glass.
SKYLIGHT = (-6.0, -1.5, 6.0, 4.5)

# Cameras: position, target, focal length (36 mm film on the longer side).
# "showroom" is the whole building from above. Each hall's view frames its
# showcased products close up; the numbers come from `npm run showroom -- fit`,
# which places each camera from the directions in FRAMING in build_showroom.py.
SHAPES = {"landscape": (1920, 1080), "portrait": (1080, 1920)}

CAMERAS = {
    "showroom": {
        "landscape": dict(position=(0, -31.5, 39.0), target=(0, -0.2, 0), lens=36),
        "portrait": dict(position=(0, -15.0, 58.0), target=(0, 0.4, 0), lens=37),
    },
    "entrance": {
        "landscape": dict(position=(0.0, -10.21, 1.66), target=(0.0, -7.65, 1.03), lens=28),
        "portrait": dict(position=(0.0, -11.63, 2.02), target=(0.0, -7.65, 1.03), lens=26),
    },
    "face-care": {
        "landscape": dict(position=(-12.23, -6.93, 1.49), target=(-14.55, -7.6, 1.32), lens=30),
        "portrait": dict(position=(-12.59, -7.04, 1.46), target=(-14.55, -7.6, 1.32), lens=26),
    },
    "body-care": {
        "landscape": dict(position=(-12.35, 1.33, 1.72), target=(-14.55, 1.02, 1.64), lens=28),
        "portrait": dict(position=(-12.39, 1.33, 1.71), target=(-14.55, 1.02, 1.64), lens=26),
    },
    "soap-bar": {
        "landscape": dict(position=(-9.0, 9.78, 1.68), target=(-10.68, 9.16, 1.17), lens=28),
        "portrait": dict(position=(-8.09, 10.1, 1.96), target=(-10.68, 9.16, 1.17), lens=26),
    },
    "glow-oil": {
        "landscape": dict(position=(-0.83, 8.64, 1.27), target=(-1.01, 10.34, 1.03), lens=32),
        "portrait": dict(position=(-0.81, 8.49, 1.29), target=(-1.01, 10.34, 1.03), lens=28),
    },
    "routine-table": {
        "landscape": dict(position=(-0.0, -2.1, 1.83), target=(0.0, 0.14, 0.92), lens=28),
        "portrait": dict(position=(-0.0, -1.81, 1.71), target=(0.0, 0.14, 0.92), lens=26),
    },
    "treatments": {
        "landscape": dict(position=(7.97, 7.16, 1.29), target=(8.62, 8.37, 0.9), lens=30),
        "portrait": dict(position=(7.88, 6.98, 1.36), target=(8.62, 8.37, 0.9), lens=26),
    },
    "lounge": {
        "landscape": dict(position=(9.62, -0.63, 1.07), target=(9.88, 0.6, 0.46), lens=30),
        "portrait": dict(position=(9.51, -1.14, 1.33), target=(9.88, 0.6, 0.46), lens=26),
    },
    "counter": {
        "landscape": dict(position=(8.62, -8.71, 1.41), target=(8.95, -7.15, 1.13), lens=30),
        "portrait": dict(position=(8.5, -9.29, 1.51), target=(8.95, -7.15, 1.13), lens=26),
    },
}

# The views the website shows, in tour order. The showroom is rendered twice.
VIEWS = ["showroom-closed", "showroom-open"] + [hall.key for hall in HALLS]

# Doorways each tour walk passes through, at the middle of the opening.
DOORS = {
    ("entrance", "face-care"): (-4.0, -8.4),
    ("face-care", "body-care"): (-9.5, -3.0),
    ("body-care", "soap-bar"): (-9.5, 5.0),
    ("soap-bar", "glow-oil"): (-4.0, 9.5),
    ("glow-oil", "routine-table"): (0.0, 7.0),
    ("routine-table", "treatments"): (4.0, 5.4),
    ("treatments", "lounge"): (13.4, 4.0),
    ("lounge", "counter"): (13.4, -5.0),
}

# Clip lengths in frames at 30 fps, inside the 0.8 to 1.5 second budget.
FRAMES = {"roof": 42, "fly": 36, "walk": 45}


def clips():
    """Every clip rendered, as (name, kind, from view, to view). Each is also
    encoded in reverse for going back, so only forward moves are rendered."""
    found = [("showroom-closed--showroom-open", "roof", "showroom-closed", "showroom-open")]
    for hall in HALLS:
        found.append((f"showroom-open--{hall.key}", "fly", "showroom-open", hall.key))
    for a, b in DOORS:
        found.append((f"{a}--{b}", "walk", a, b))
    return found
