import { describe, expect, it } from "vitest";
import type { CatalogueProduct } from "@/types/catalogue";
import { homePicks } from "./picks";

const product = (
  slug: string,
  { photo = true, price = 5000 as number | null, inStock = true } = {},
) =>
  ({
    id: slug,
    slug,
    images: photo
      ? [{ url: `/${slug}.webp`, alt: { en: slug, fr: slug } }]
      : [],
    variants: [
      {
        id: `${slug}-v`,
        size: { en: "", fr: "" },
        priceXaf: price,
        isDefault: true,
        inStock,
      },
    ],
  }) as unknown as CatalogueProduct;

describe("homePicks", () => {
  it("keeps the shop's order and only products with a photo that can be bought", () => {
    const picks = homePicks([
      product("a"),
      product("no-photo", { photo: false }),
      product("no-price", { price: null }),
      product("sold-out", { inStock: false }),
      product("b"),
    ]);
    expect(picks.map((p) => p.slug)).toEqual(["a", "b"]);
  });

  it("stops at the count", () => {
    const many = ["a", "b", "c", "d", "e", "f"].map((slug) => product(slug));
    expect(homePicks(many)).toHaveLength(4);
  });
});
