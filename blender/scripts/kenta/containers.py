"""Container families from docs/SHOWROOM_3D.md.

Each function builds one container standing on z = 0 and facing -Y, and returns
its parts. `detail` is "hero" for the focused product or "shelf" for copies that
stay on the shelves.
"""

import math

from . import geometry as g
from . import materials as m


def _segments(detail, hero=128, shelf=24):
    return hero if detail == "hero" else shelf


def _fillet_steps(detail):
    return 5 if detail == "hero" else 2


def jar_metal_lid(slug, contents, label, detail="hero", radius=35, body=82):
    """Clear jar with a ridged gold lid."""
    n, steps = _segments(detail), _fillet_steps(detail)
    clear = m.clear("clear_jar", "#fbfbfb", ior=1.5)
    gold = m.gold_satin()
    wall, neck = 0.8, radius - 2
    inside = radius - wall

    outline = g.rounded(
        [
            (0, 1.2),
            (radius - 9, 1.2, 1),
            (radius - 7.5, 0, 1),
            (radius, 0, 4.5),
            (radius, body, 3.2),
            (neck, body + 0.6, 0.8),
            (neck, body + 9, 0.4),
            (neck - wall, body + 9, 0.4),
            (neck - wall, body - 1.4, 1),
            (inside, body - 2, 2.4),
            (inside, wall + 0.6, 3.4),
            (0, wall + 1.2),
        ],
        steps,
    )
    # The paste touches the jar. A gap would act as a mirror and turn it grey.
    fill = inside + 0.04
    parts = [
        g.lathe("jar", outline, clear, n),
        g.lathe(
            "contents",
            g.rounded(
                [
                    (0, wall + 1.1),
                    (fill, wall + 0.5, 3.4),
                    (fill, body - 2.2, 2.2),
                    (neck - wall + 0.04, body - 1, 0.5),
                    (neck - wall + 0.04, body + 5, 1),
                    (0, body + 5),
                ],
                steps,
            ),
            contents,
            n,
        ),
        g.label(
            "label",
            m.printed_label(slug),
            radius + 0.12,
            label["bottom"],
            label["height"],
            label["start"],
            label["width"],
            _segments(detail, 128, 32),
        ),
    ]

    # The lid: rolled rim, plain band, groove, ridges, rounded top.
    base = body + 2.2
    lid = radius + 0.9
    grip_low, grip_high = base + 6.5, base + 9.4
    lower = g.rounded(
        [
            (lid - 1.6, base + 0.5, 0.3),
            (lid - 0.7, base, 0.4),
            (lid + 0.75, base, 0.55),
            (lid + 0.75, base + 1.1, 0.5),
            (lid - 0.1, base + 1.45, 0.3),
            (lid - 0.05, base + 4, 0.7),
            (lid - 0.95, base + 4.7, 0.7),
            (lid - 0.95, base + 5.2, 0.5),
            (lid, grip_low - 0.45, 0.5),
            (lid, grip_low),
        ],
        steps,
    )
    upper = g.rounded(
        [
            (lid, grip_high),
            (lid, grip_high + 1, 0.95),
            (lid - 2.6, grip_high + 1.05, 0.5),
            (lid - 3.3, grip_high + 0.7, 0.5),
            (0, grip_high + 0.7),
        ],
        steps,
    )
    if detail == "hero":
        parts += [
            g.lathe("lid_lower", lower, gold, n),
            g.ridged_band("lid_grip", gold, lid, grip_low, grip_high, 150, 0.5, 0.45),
            g.lathe("lid_upper", upper, gold, n),
        ]
    else:
        parts.append(g.lathe("lid", lower + upper, gold, n))
    return parts


def tub_white(slug, label, detail="hero", radius=42.7, height=59):
    """White plastic tub with a wide, finely ridged screw lid."""
    n, steps = _segments(detail), _fillet_steps(detail)
    white = m.plastic("plastic_white", "#f1f2f3", 0.36)
    taper = 0.9
    parts = [
        g.lathe(
            "tub",
            g.rounded(
                [
                    (0, 1),
                    (radius - 8, 1, 0.8),
                    (radius - 6.5, 0, 0.8),
                    (radius - taper, 0, 3),
                    (radius, height - 4, 1),
                    (radius - 0.8, height, 0.5),
                    (radius - 3, height + 1),
                ],
                steps,
            ),
            white,
            n,
        ),
        g.label(
            "label",
            m.printed_label(slug),
            radius - taper * 0.93 + 0.12,
            label["bottom"],
            label["height"],
            label["start"],
            label["width"],
            _segments(detail, 128, 32),
            radius_top=radius - taper * 0.06 + 0.12,
        ),
    ]
    base, lid = height - 5, radius + 2.3
    grip_low, grip_high = base + 2.9, base + 13.9
    lower = g.rounded(
        [
            (radius + 0.4, base + 0.8, 0.3),
            (radius + 0.6, base, 0.3),
            (lid + 0.25, base, 0.5),
            (lid + 0.15, grip_low - 0.3, 0.3),
            (lid, grip_low),
        ],
        steps,
    )
    upper = g.rounded(
        [
            (lid, grip_high),
            (lid - 0.1, grip_high + 2, 1.3),
            (lid - 3.2, grip_high + 2, 0.5),
            (lid - 4, grip_high + 1.3, 0.5),
            (0, grip_high + 1.3),
        ],
        steps,
    )
    if detail == "hero":
        parts += [
            g.lathe("lid_lower", lower, white, n),
            g.ridged_band("lid_grip", white, lid, grip_low, grip_high, 250, 0.28, 0.6),
            g.lathe("lid_upper", upper, white, n),
        ]
    else:
        parts.append(g.lathe("lid", lower + upper, white, n))
    return parts


def bottle_mist(slug, contents, label, detail="hero", radius=19, shoulder=99.2,
                fill=96.6):
    """Slim bottle with a gold collar, white pump and clear cap."""
    n, steps = _segments(detail, 96, 20), _fillet_steps(detail)
    clear = m.clear("clear_bottle", "#fbfaf7", ior=1.5)
    cap_clear = m.clear("clear_cap", "#f7f8f9", ior=1.46)
    gold = m.gold_polished()
    white = m.plastic("plastic_white", "#f1f2f3", 0.36)
    wall, neck = 0.8, 9.5
    inside = radius - wall

    parts = [
        g.lathe(
            "bottle",
            g.rounded(
                [
                    (0, 1),
                    (radius - 6, 1, 0.8),
                    (radius - 5, 0, 0.8),
                    (radius, 0, 3.6),
                    (radius, shoulder + 2.2, 4.6),
                    (neck, shoulder + 4.2, 1),
                    (neck, shoulder + 9, 0.3),
                    (neck - wall, shoulder + 9, 0.3),
                    (neck - wall, shoulder + 3.2, 1),
                    (inside, shoulder + 1.2, 3.6),
                    (inside, wall + 0.6, 2.8),
                    (0, wall + 1),
                ],
                steps,
            ),
            clear,
            n,
        ),
        g.lathe(
            "contents",
            g.rounded(
                [
                    (0, wall + 0.9),
                    (inside + 0.04, wall + 0.5, 2.8),
                    (inside + 0.04, fill, 0.3),
                    (0, fill),
                ],
                steps,
            ),
            contents,
            n,
        ),
        g.lathe(
            "dip_tube",
            [(2.6, fill - 4), (2.6, shoulder + 6)],
            white,
            16 if detail == "hero" else 8,
        ),
        g.label(
            "label",
            m.printed_label(slug),
            radius + 0.1,
            label["bottom"],
            label["height"],
            label["start"],
            label["width"],
            _segments(detail, 96, 28),
        ),
    ]

    ring = shoulder + 4.6
    collar, top = 11.8, ring + 26.2
    parts.append(
        g.lathe(
            "collar",
            g.rounded(
                [
                    (neck + 0.4, ring + 0.4, 0.2),
                    (neck + 1, ring, 0.3),
                    (14, ring, 0.7),
                    (14, ring + 3, 0.8),
                    (collar + 0.35, ring + 3.4, 0.4),
                    (collar + 0.35, ring + 6, 0.2),
                    (collar, ring + 6.4, 0.2),
                    (collar, top - 8.2, 1.2),
                    (9.9, top - 2.2, 2.2),
                    (9.7, top, 0.7),
                    (6, top),
                ],
                steps,
            ),
            gold,
            n,
        )
    )
    parts.append(
        g.lathe(
            "pump_head",
            g.rounded(
                [
                    (8.1, top - 1),
                    (8.5, top + 11.9, 1.5),
                    (6.4, top + 12.5, 0.8),
                    (0, top + 12),
                ],
                steps,
            ),
            white,
            n,
        )
    )
    cap_low, cap_top, cap = ring + 3.4, ring + 47.8, 13.4
    parts.append(
        g.lathe(
            "cap",
            g.rounded(
                [
                    (cap - 0.8, cap_low, 0.3),
                    (cap, cap_low, 0.3),
                    (cap - 0.25, cap_top, 2.6),
                    (0, cap_top + 0.35),
                    (0, cap_top - 0.6),
                    (cap - 1.05, cap_top - 0.9, 1.9),
                    (cap - 0.8, cap_low, 0.3),
                ],
                steps,
            ),
            cap_clear,
            n,
        )
    )
    if detail == "hero":
        parts.append(_nozzle(white, top + 8.6))
    return parts


def _nozzle(material, height):
    """The small opening on the side of the pump head."""
    nozzle = g.lathe(
        "nozzle",
        g.rounded([(2.1, 0), (2.1, 1.4, 0.4), (0.9, 1.4, 0.2), (0.9, 0.7), (0, 0.7)], 2),
        material,
        20,
    )
    nozzle.rotation_euler = (0, 1.5708, 0.6)
    nozzle.location = (8.1 * 0.825 * g.MM, 8.1 * 0.565 * g.MM, height * g.MM)
    return nozzle


def jar_low(slug, label, detail="hero", radius=31, body=31, lid_height=18):
    """Thick white jar with a smooth matte black lid, for face creams."""
    n, steps = _segments(detail), _fillet_steps(detail)
    white = m.plastic("plastic_white", "#f1f2f3", 0.36)
    black = m.plastic("plastic_black_matte", "#1c1c1d", 0.62)
    lid = radius + 0.7
    parts = [
        g.lathe(
            "jar",
            g.rounded(
                [
                    (0, 0.8),
                    (radius - 5, 0.8, 0.6),
                    (radius - 4, 0, 0.6),
                    (radius, 0, 2.2),
                    (radius, body, 0.6),
                    (radius - 2.2, body + 0.4, 0.4),
                    (radius - 2.2, body + 4),
                    (0, body + 4),
                ],
                steps,
            ),
            white,
            n,
        ),
        g.label(
            "label", m.printed_label(slug), radius + 0.12, label["bottom"],
            label["height"], label["start"], label["width"], _segments(detail, 128, 32),
        ),
        g.lathe(
            "lid",
            g.rounded(
                [
                    (radius - 1, body + 0.6),
                    (lid, body + 0.6, 0.4),
                    (lid + 0.15, body + lid_height, 2.4),
                    (0, body + lid_height + 0.2),
                ],
                steps,
            ),
            black,
            n,
        ),
    ]
    return parts


def jar_square(slug, label, detail="hero", half=30, corner=11, body=27, lid_height=17):
    """Rounded-square white jar with a pastel pink lid, for the acne cream."""
    n = _segments(detail, 160, 40)
    white = m.plastic("plastic_white", "#f1f2f3", 0.36)
    pink = m.plastic("plastic_pink", "#f2b6c7", 0.42)
    lid = half + 0.6
    parts = [
        g.loft(
            "jar",
            [
                (0, 0, 0, 0.8),
                (half - 3, half - 3, corner - 3, 0.8),
                (half - 0.6, half - 0.6, corner - 0.6, 0.15),
                (half, half, corner, 1.2),
                (half, half, corner, body),
                (half - 1.8, half - 1.8, corner - 1.8, body + 0.5),
                (half - 1.8, half - 1.8, corner - 1.8, body + 3),
                (0, 0, 0, body + 3),
            ],
            white,
            n,
        ),
        g.rect_label(
            "label", m.printed_label(slug), half + 0.12, half + 0.12, corner + 0.12,
            label["bottom"], label["height"], label["start"], label["width"],
            _segments(detail, 220, 48),
        ),
        g.loft(
            "lid",
            [
                (half - 1, half - 1, corner - 1, body + 0.6),
                (lid, lid, corner + 0.6, body + 0.6),
                (lid, lid, corner + 0.6, body + lid_height - 2.2),
                (lid - 0.6, lid - 0.6, corner, body + lid_height - 0.6),
                (lid - 2.2, lid - 2.2, corner - 1.6, body + lid_height),
                (0, 0, 0, body + lid_height),
            ],
            pink,
            n,
        ),
    ]
    return parts


def jar_ring_lid(slug, contents, label, detail="hero", radius=35, body=88):
    """Clear jar with a white screw lid wearing a gold band, for body butters."""
    n, steps = _segments(detail), _fillet_steps(detail)
    parts = _clear_jar(slug, contents, label, detail, radius, body)
    white = m.plastic("plastic_white", "#f1f2f3", 0.36)
    gold = m.gold_polished()
    base, lid = body + 1.6, radius + 1
    parts += [
        g.lathe(
            "lid",
            g.rounded(
                [
                    (radius - 1.5, base),
                    (lid, base, 0.4),
                    (lid, base + 13, 1.4),
                    (0, base + 13.2),
                ],
                steps,
            ),
            white,
            n,
        ),
        g.lathe(
            "lid_band",
            g.rounded(
                [(lid - 0.1, base + 0.3), (lid + 0.25, base + 0.5, 0.2),
                 (lid + 0.25, base + 6.4, 0.2), (lid - 0.1, base + 6.6)],
                2,
            ),
            gold,
            n,
        ),
    ]
    return parts


def _clear_jar(slug, contents, label, detail, radius, body):
    """A clear jar with real wall thickness, its contents and label, without a lid."""
    n, steps = _segments(detail), _fillet_steps(detail)
    clear = m.clear("clear_jar", "#fbfbfb", ior=1.5)
    wall, neck = 0.8, radius - 2
    inside = radius - wall
    fill = inside + 0.04
    return [
        g.lathe(
            "jar",
            g.rounded(
                [
                    (0, 1.2), (radius - 9, 1.2, 1), (radius - 7.5, 0, 1),
                    (radius, 0, 4.5), (radius, body, 3.2), (neck, body + 0.6, 0.8),
                    (neck, body + 9, 0.4), (neck - wall, body + 9, 0.4),
                    (neck - wall, body - 1.4, 1), (inside, body - 2, 2.4),
                    (inside, wall + 0.6, 3.4), (0, wall + 1.2),
                ],
                steps,
            ),
            clear,
            n,
        ),
        g.lathe(
            "contents",
            g.rounded(
                [
                    (0, wall + 1.1), (fill, wall + 0.5, 3.4), (fill, body - 2.2, 2.2),
                    (neck - wall + 0.04, body - 1, 0.5), (neck - wall + 0.04, body + 5, 1),
                    (0, body + 5),
                ],
                steps,
            ),
            contents,
            n,
        ),
        g.label(
            "label", m.printed_label(slug), radius + 0.12, label["bottom"],
            label["height"], label["start"], label["width"], _segments(detail, 128, 32),
        ),
    ]


def jar_tall_clear(slug, contents, label, detail="hero", radius=30, height=148):
    """Tall clear tube with a flat clear lid, for the large black soap."""
    n, steps = _segments(detail), _fillet_steps(detail)
    clear = m.clear("clear_jar", "#fbfbfb", ior=1.5)
    wall = 0.9
    inside = radius - wall
    return [
        g.lathe(
            "jar",
            g.rounded(
                [
                    (0, 1.2), (radius - 6, 1.2, 1), (radius - 5, 0, 1), (radius, 0, 3),
                    (radius, height, 0.5), (inside, height, 0.4),
                    (inside, wall + 0.6, 3), (0, wall + 1.2),
                ],
                steps,
            ),
            clear,
            n,
        ),
        g.lathe(
            "contents",
            g.rounded(
                [(0, wall + 1.1), (inside + 0.04, wall + 0.5, 3),
                 (inside + 0.04, height - 4, 0.5), (0, height - 4)],
                steps,
            ),
            contents,
            n,
        ),
        g.label(
            "label", m.printed_label(slug), radius + 0.12, label["bottom"],
            label["height"], label["start"], label["width"], _segments(detail, 128, 32),
        ),
        g.lathe(
            "lid",
            g.rounded(
                [
                    (inside - 0.6, height - 3), (inside - 0.6, height + 0.4),
                    (radius + 0.7, height + 0.4, 0.4), (radius + 0.7, height + 8, 1),
                    (0, height + 8), (0, height + 7.2),
                    (radius - 0.2, height + 7.2, 0.6), (radius - 0.2, height + 1.2),
                ],
                steps,
            ),
            m.clear("clear_lid", "#f7f8f9", ior=1.46),
            n,
        ),
    ]


def bottle_round(slug, label, detail="hero", radius=26, body=139):
    """Tall white bottle with a light chrome collar and a thick clear cap."""
    n, steps = _segments(detail, 96, 20), _fillet_steps(detail)
    white = m.plastic("plastic_white", "#f4f4f4", 0.3)
    chrome = m.chrome_light()
    cap_clear = m.clear("clear_cap", "#f7f8f9", ior=1.46)
    neck = 12
    top = body + 8
    parts = [
        g.lathe(
            "bottle",
            g.rounded(
                [(0, 1), (radius - 6, 1, 0.8), (radius - 5, 0, 0.8), (radius, 0, 3.4),
                 (radius, body - 1, 5.5), (neck, body + 1, 1), (neck, top), (0, top)],
                steps,
            ),
            white,
            n,
        ),
        g.label(
            "label", m.printed_label(slug), radius + 0.1, label["bottom"],
            label["height"], label["start"], label["width"], _segments(detail, 96, 28),
        ),
        g.lathe(
            "collar",
            g.rounded(
                [(neck + 0.3, body + 0.6), (13.5, body + 0.6, 0.3), (13.5, body + 5.5, 0.4),
                 (15.2, body + 6, 0.5), (15.2, body + 8.4, 0.5), (11, body + 8.6),
                 (11, body + 22, 1.2), (0, body + 22.2)],
                steps,
            ),
            chrome,
            n,
        ),
        g.lathe(
            "cap",
            g.rounded(
                [
                    (16.6, body + 7.8), (18, body + 7.8, 0.6), (18, body + 15, 0.8),
                    (17.2, body + 15.6, 0.4), (18, body + 16.2, 0.6), (18, body + 25.5, 2.2),
                    (0, body + 26.2), (0, body + 24.4), (15.8, body + 24.2, 1.6),
                    (16.6, body + 7.8),
                ],
                steps,
            ),
            cap_clear,
            n,
        ),
    ]
    return parts


def bottle_dropper(slug, label, detail="hero", radius=17, shoulder=56):
    """Clear glass bottle with a gold dropper, for serums.

    The serum itself is clear, so only the white beads that settle at the
    bottom are modelled.
    """
    n, steps = _segments(detail, 96, 20), _fillet_steps(detail)
    glass = m.clear("glass", "#fbfbfa", ior=1.52)
    gold = m.gold_polished()
    white = m.plastic("plastic_white", "#f4f4f4", 0.3)
    beads = m.beads()
    wall, base, neck = 1.4, 4, 8.6
    inside = radius - wall
    top = shoulder + 15
    parts = [
        g.lathe(
            "bottle",
            g.rounded(
                [
                    (0, 0.8), (radius - 5, 0.8, 0.8), (radius - 4, 0, 0.8), (radius, 0, 2.4),
                    (radius, shoulder, 7), (neck, shoulder + 6, 1.5), (neck, top, 0.3),
                    (neck - 1.2, top, 0.3), (neck - 1.2, shoulder + 5.2, 1.5),
                    (inside, shoulder - 0.6, 6), (inside, base, 2.5), (0, base),
                ],
                steps,
            ),
            glass,
            n,
        ),
        g.lathe(
            "contents",
            g.rounded(
                [(0, base - 0.05), (inside + 0.04, base - 0.05, 2.5),
                 (inside + 0.04, base + 9, 0.5), (0, base + 9.6)],
                steps,
            ),
            beads,
            n,
        ),
        g.label(
            "label", m.printed_label(slug), radius + 0.1, label["bottom"],
            label["height"], label["start"], label["width"], _segments(detail, 96, 28),
        ),
        g.lathe(
            "collar",
            g.rounded(
                [(neck + 0.2, top - 1.5), (10.2, top - 1.5, 0.5), (10.2, top + 11, 0.8),
                 (8.6, top + 13.8, 1.5), (7.4, top + 14.6, 0.5), (0, top + 14.6)],
                steps,
            ),
            gold,
            n,
        ),
        g.lathe(
            "bulb",
            g.rounded([(5.4, top + 13), (5.4, top + 33, 4.5), (0, top + 34.4)], steps),
            white,
            n,
        ),
    ]
    # The hood that holds the bulb: gold behind and over it, open at the front.
    hood = g.rounded(
        [(7, top + 14), (6.9, top + 31, 2), (5.6, top + 35.4, 1.6), (3, top + 37.2, 1.2),
         (0, top + 37.6)],
        steps,
    )
    parts.append(
        g.partial_lathe("hood", hood, m.gold_shell(), math.radians(38),
                        math.radians(322), 64 if detail == "hero" else 16)
    )
    return parts


def bottle_square(slug, label, body_material, detail="hero", half_x=22.5, half_y=19,
                  corner=4.5, body=67, neck=11, contents=None, wall=1.0):
    """Square bottle. Without `contents` the body is opaque and closed; with it,
    the body is clear with real wall thickness and the contents inside."""
    n = _segments(detail, 160, 40)
    shoulder = [
        (half_x, half_y, corner, body),
        (half_x - 0.8, half_y - 0.8, corner + 0.2, body + 1.6),
        (half_x * 0.62 + neck * 0.38, half_y * 0.62 + neck * 0.38,
         corner * 0.62 + neck * 0.38, body + 3.2),
        (neck + 1.2, neck + 1.2, neck + 1.2, body + 4.2),
        (neck, neck, neck, body + 4.8),
        (neck, neck, neck, body + 11),
    ]
    outside = [
        (0, 0, 0, 1.2),
        (half_x - 3, half_y - 3, corner - 3 if corner > 3 else 0.5, 1.2),
        (half_x - 0.7, half_y - 0.7, corner - 0.7, 0.15),
        (half_x, half_y, corner, 1.4),
    ] + shoulder
    if contents is None:
        rings = outside + [(0, 0, 0, body + 11)]
    else:
        def inset(ring, by):
            hx, hy, c, z = ring
            return (hx - by, hy - by, max(c - by, 0.3), z)

        inner = [inset(ring, wall) for ring in reversed(shoulder)]
        rings = outside + inner + [
            (half_x - wall, half_y - wall, corner - wall, wall + 1.4),
            (0, 0, 0, wall + 1.6),
        ]
    parts = [
        g.loft("bottle", rings, body_material, n),
        g.rect_label(
            "label", m.printed_label(slug), half_x + 0.12, half_y + 0.12, corner + 0.12,
            label["bottom"], label["height"], label["start"], label["width"],
            _segments(detail, 220, 48),
        ),
    ]
    if contents is not None:
        fill = wall - 0.04
        parts.append(
            g.loft(
                "contents",
                [
                    (0, 0, 0, wall + 1.5),
                    (half_x - fill, half_y - fill, corner - fill, wall + 1.5),
                    (half_x - fill, half_y - fill, corner - fill, contents[1]),
                    (0, 0, 0, contents[1]),
                ],
                contents[0],
                n,
            )
        )
    return parts


def pump_cleanser(material, base, detail="hero"):
    """Ribbed screw collar, short stem and a flat head with a long spout."""
    n, steps = _segments(detail, 96, 20), _fillet_steps(detail)
    parts = [
        g.lathe(
            "collar_lower",
            g.rounded([(10.8, base), (11.5, base, 0.4), (11.5, base + 1)], steps),
            material,
            n,
        ),
        g.lathe(
            "collar_upper",
            g.rounded([(11.5, base + 17), (11.5, base + 18, 0.6), (8.4, base + 18.2),
                       (8.4, base + 22.3, 0.4), (7, base + 22.5), (0, base + 22.5)], steps),
            material,
            n,
        ),
        g.lathe(
            "head",
            g.rounded([(4, base + 22.4), (10.5, base + 22.6, 0.8), (10.5, base + 26.6, 1.6),
                       (0, base + 27.4)], steps),
            material,
            n,
        ),
    ]
    if detail == "hero":
        parts.append(g.ridged_band("collar_grip", material, 11.5, base + 1, base + 17, 72, 0.35, 0.4))
    else:
        parts.append(g.lathe("collar_grip", [(11.5, base + 1), (11.5, base + 17)], material, n))
    spout = g.box("spout", material, 13, 3.4, 3.4, 1.6, 0.8, 0, 24 if detail == "hero" else 8)
    spout.location = (19 * g.MM, 0, (base + 23.6) * g.MM)
    spout.rotation_euler = (0, math.radians(-7), 0)
    parts.append(spout)
    return parts


def pump_gold(base, detail="hero"):
    """Gold collar, stem and head with a spout, for the large glow oil."""
    n, steps = _segments(detail, 96, 20), _fillet_steps(detail)
    gold = m.gold_polished()
    parts = [
        g.lathe(
            "collar",
            g.rounded([(11, base), (18.4, base, 0.6), (18.4, base + 12.4, 1.4),
                       (5, base + 12.6), (4, base + 12.6), (4, base + 24),
                       (0, base + 24)], steps),
            gold,
            n,
        ),
        g.lathe(
            "head",
            g.rounded([(4, base + 23), (9, base + 23.2, 0.8), (9, base + 30, 2.2),
                       (0, base + 30.6)], steps),
            gold,
            n,
        ),
    ]
    spout = g.box("spout", gold, 12, 2.8, 3, 1.4, 0.7, 0, 24 if detail == "hero" else 8)
    spout.location = (17 * g.MM, 0, (base + 26) * g.MM)
    parts.append(spout)
    return parts


def soap_bar(slug, detail="hero", half_x=44, half_y=15, height=52):
    """A soap bar in a paper sleeve, standing on its long edge, label to the front."""
    paper = m.plastic("paper_sleeve", "#f3f4f2", 0.55)
    soap = m.cream("soap_grey", "#6d7064", 0.75)
    segments = 64 if detail == "hero" else 16
    sleeve = g.box("sleeve", paper, half_x, half_y, height, 3.5, 1.2, 0, segments)
    top = g.box("soap", soap, half_x - 0.8, half_y - 0.8, 1.6, 3, 0.8, height - 1.2, segments)
    label = g.flat_label("label", m.printed_label(slug), -half_x + 2.2, half_x - 2.2, 0.6,
                         height - 0.6, -half_y - 0.08)
    return [sleeve, top, label]
