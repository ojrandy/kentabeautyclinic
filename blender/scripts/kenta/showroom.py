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
    ((4, 4), (RIGHT, 4), INNER, [(4.5, 6.5)]),
    # The middle: an archway from the entrance to the table, a door to glow oil.
    ((-4, -4), (4, -4), INNER, [(1.2, 6.8)]),
    ((-4, 7), (4, 7), INNER, [(3.0, 5.0)]),
]

# The skylight over the routine table, where the logo is printed on the glass.
SKYLIGHT = (-6.0, -1.5, 6.0, 4.5)

# Cameras: position, target, focal length (36 mm film on the longer side).
# "showroom" is the whole building from above. Each hall has an eye-level view.
SHAPES = {"landscape": (1920, 1080), "portrait": (1080, 1920)}

CAMERAS = {
    "showroom": {
        "landscape": dict(position=(0, -31.5, 39.0), target=(0, -0.2, 0), lens=36),
        "portrait": dict(position=(0, -15.0, 58.0), target=(0, 0.4, 0), lens=37),
    },
    "entrance": {
        "landscape": dict(position=(0.0, -10.9, 1.5), target=(0.0, -7.3, 0.95), lens=24),
        "portrait": dict(position=(0.0, -10.6, 1.4), target=(0.0, -7.4, 0.95), lens=23),
    },
    "face-care": {
        "landscape": dict(position=(-11.0, -12.3, 1.5), target=(-14.6, -6.4, 1.25), lens=22),
        "portrait": dict(position=(-12.0, -11.9, 1.5), target=(-14.8, -7.4, 1.3), lens=22),
    },
    "body-care": {
        "landscape": dict(position=(-8.6, -2.5, 1.6), target=(-14.6, 2.6, 1.4), lens=21),
        "portrait": dict(position=(-12.3, -2.6, 1.6), target=(-14.8, 1.2, 1.55), lens=21),
    },
    "soap-bar": {
        "landscape": dict(position=(-7.0, 7.0, 1.6), target=(-11.8, 9.6, 1.05), lens=23),
        "portrait": dict(position=(-7.8, 7.4, 1.5), target=(-11.4, 9.4, 1.1), lens=22),
    },
    "glow-oil": {
        "landscape": dict(position=(0.4, 7.9, 1.45), target=(-0.3, 12.8, 1.35), lens=24),
        "portrait": dict(position=(0.6, 8.4, 1.45), target=(0.0, 12.8, 1.45), lens=21),
    },
    "routine-table": {
        "landscape": dict(position=(0.0, -3.0, 1.75), target=(0.0, 3.6, 0.75), lens=23),
        "portrait": dict(position=(0.0, -3.2, 1.8), target=(0.0, 2.8, 0.7), lens=20),
    },
    "treatments": {
        "landscape": dict(position=(6.8, 6.1, 1.5), target=(10.6, 10.2, 0.95), lens=24),
        "portrait": dict(position=(7.4, 6.4, 1.5), target=(10.4, 9.8, 0.95), lens=21),
    },
    "lounge": {
        "landscape": dict(position=(6.2, -3.8, 1.5), target=(11.0, 1.6, 1.0), lens=23),
        "portrait": dict(position=(7.0, -3.6, 1.5), target=(10.4, 1.6, 1.05), lens=21),
    },
    "counter": {
        "landscape": dict(position=(6.0, -11.6, 1.55), target=(9.0, -5.8, 1.25), lens=23),
        "portrait": dict(position=(6.8, -11.4, 1.5), target=(8.6, -6.0, 1.25), lens=21),
    },
}

# The views the website shows, in tour order. The showroom is rendered twice.
VIEWS = ["showroom-closed", "showroom-open"] + [hall.key for hall in HALLS]
