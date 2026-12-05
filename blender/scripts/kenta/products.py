"""What each product is made of. Label sizes must match scripts/build-labels.mts."""

from . import containers as c
from . import geometry as g
from . import materials as m


def _whitening_black_soap(slug, detail):
    return c.jar_metal_lid(
        slug,
        m.black_soap_paste(),
        {"bottom": 11, "height": 64, "start": -50.4, "width": 212},
        detail,
    )


def _rejuvenating_black_soap(slug, detail):
    return c.tub_white(
        slug,
        {"bottom": 2.3, "height": 50.5, "start": -71.4, "width": 255},
        detail,
    )


def _radiant_glow_oil(slug, detail):
    return c.bottle_mist(
        slug,
        m.liquid("oil_amber", "#4b2310"),
        {"bottom": 5.4, "height": 90, "start": -42, "width": 119.9},
        detail,
    )


def _stretch_mark_cream(slug, detail):
    # The 200 ml jar in HA102246: wider and lower than the black soap jar.
    return c.jar_metal_lid(
        slug,
        m.cream("cream_stretch_mark", "#cdbfb1", 0.5),
        {"bottom": 15.7, "height": 28.4, "start": -100, "width": 200},
        detail,
        radius=36,
        body=55,
    )


def _coffee_scrub(slug, detail):
    # The same 250 ml jar as the black soap.
    return c.jar_metal_lid(
        slug, m.coffee_scrub(), {"bottom": 9, "height": 68, "start": -106, "width": 212}, detail
    )


def _gentle_face_cleanser(slug, detail):
    # Dark green plastic: in every photo nothing shows through it.
    green = m.plastic("bottle_dark_green", "#13291a", 0.12)
    pump = m.plastic("plastic_dark_green", "#3c4b3b", 0.4)
    body = c.bottle_square(
        slug, {"bottom": 1, "height": 62, "start": -79, "width": 158}, green, detail,
        half_x=22.5, half_y=19, corner=4.5, body=67, neck=11,
    )
    return body + c.pump_cleanser(pump, 67 + 11 - 2, detail)


def _radiant_glow_oil_large(slug, detail):
    clear = m.clear("clear_bottle", "#fbfaf7", ior=1.5)
    body = c.bottle_square(
        slug, {"bottom": 36.4, "height": 58.4, "start": -87, "width": 172}, clear, detail,
        half_x=23, half_y=23, corner=5, body=121, neck=12,
        contents=(m.liquid("oil_golden", "#f7c75a", 0.45), 119.5),
    )
    return body + c.pump_gold(121 + 11 - 1.5, detail)


def _face_toner(slug, detail):
    return c.bottle_mist(
        slug,
        m.liquid("toner_pink", "#ff5c95", 0.4),
        {"bottom": 16, "height": 66.3, "start": -62, "width": 124},
        detail,
        radius=20,
        shoulder=90,
        fill=89,
    )


def _body_lotion(slug, detail):
    return c.bottle_round(
        slug, {"bottom": 21.2, "height": 101.5, "start": -80, "width": 160}, detail
    )


def _whitening_face_cream(slug, detail):
    return c.jar_low(slug, {"bottom": 0.5, "height": 30.2, "start": -95, "width": 190}, detail)


def _acne_face_cream(slug, detail):
    return c.jar_square(slug, {"bottom": 0.9, "height": 25, "start": -105, "width": 210}, detail)


def _mango_body_butter(slug, detail):
    return c.jar_ring_lid(
        slug,
        m.cream("butter_mango", "#fdf8dc", 0.55),
        {"bottom": 25.3, "height": 44.4, "start": -106, "width": 212},
        detail,
    )


def _rose_glow_serum(slug, detail):
    return c.bottle_dropper(
        slug, {"bottom": 8.6, "height": 51.2, "start": -52, "width": 104}, detail,
        shoulder=63,
    )


def _whitening_black_soap_large(slug, detail):
    return c.jar_tall_clear(
        slug,
        m.black_soap_paste(),
        {"bottom": 41.3, "height": 77, "start": -92, "width": 184},
        detail,
    )


def _acne_face_soap(slug, detail):
    return c.soap_bar(slug, detail)


PRODUCTS = {
    "whitening-black-soap": _whitening_black_soap,
    "rejuvenating-and-repair-black-soap": _rejuvenating_black_soap,
    "radiant-glow-oil": _radiant_glow_oil,
    "stretch-mark-repair-cream": _stretch_mark_cream,
    "coffee-scrub": _coffee_scrub,
    "gentle-face-cleanser": _gentle_face_cleanser,
    "radiant-glow-oil--large": _radiant_glow_oil_large,
    "hydrating-exfoliating-face-toner": _face_toner,
    "brightening-moisturizing-body-lotion": _body_lotion,
    "whitening-face-cream": _whitening_face_cream,
    "acne-pimples-face-cream": _acne_face_cream,
    "mango-body-butter": _mango_body_butter,
    "rose-glow-serum": _rose_glow_serum,
    "whitening-black-soap--large": _whitening_black_soap_large,
    "acne-pimples-face-soap": _acne_face_soap,
}


def build(slug, detail="hero"):
    suffix = "" if detail == "hero" else "__shelf"
    return g.join(f"product__{slug}{suffix}", PRODUCTS[slug](slug, detail))
