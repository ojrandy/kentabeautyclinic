"""Container families from docs/SHOWROOM_3D.md.

Each function builds one container standing on z = 0 and facing -Y, and returns
its parts. `detail` is "hero" for the focused product or "shelf" for copies that
stay on the shelves.
"""

from . import geometry as g
from . import materials as m


def _segments(detail, hero=128, shelf=32):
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
            _segments(detail, 128, 48),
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
            _segments(detail, 128, 48),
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
    n, steps = _segments(detail, 96, 28), _fillet_steps(detail)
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
            _segments(detail, 96, 40),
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
