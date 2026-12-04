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


PRODUCTS = {
    "whitening-black-soap": _whitening_black_soap,
    "rejuvenating-and-repair-black-soap": _rejuvenating_black_soap,
    "radiant-glow-oil": _radiant_glow_oil,
}


def build(slug, detail="hero"):
    suffix = "" if detail == "hero" else "__shelf"
    return g.join(f"product__{slug}{suffix}", PRODUCTS[slug](slug, detail))
