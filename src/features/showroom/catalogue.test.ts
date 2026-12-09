import { describe, expect, it } from "vitest";
import type { CatalogueProduct, CatalogueVariant } from "@/types/catalogue";
import { showroomProducts } from "./catalogue";

const variant = (
  id: string,
  priceXaf: number | null,
  inStock = true,
): CatalogueVariant => ({
  id,
  size: { en: id, fr: id },
  priceXaf,
  isDefault: false,
  inStock,
});

const product = (
  slug: string,
  showroomKey: string | null,
  variants: CatalogueVariant[],
): CatalogueProduct => ({
  id: slug,
  slug,
  category: "face-care",
  name: { en: `${slug} en`, fr: `${slug} fr` },
  adultsOnly: false,
  showroomKey,
  variants,
  images: [],
});

describe("showroomProducts", () => {
  it("gives a showcased product's sizes their model names", () => {
    const keys = showroomProducts(
      [
        product("oil", "radiant-glow-oil", [
          variant("100", 5000),
          variant("big", 20000),
        ]),
      ],
      "en",
    ).map((item) => item.key);
    expect(keys).toEqual(["radiant-glow-oil", "radiant-glow-oil--large"]);
  });

  it("leaves out products that are not on a shelf and sizes without a price", () => {
    const keys = showroomProducts(
      [
        product("shop-only", null, [variant("50", 5000)]),
        product("soap", "whitening-black-soap", [
          variant("250", 8000),
          variant("big", null),
        ]),
        product("toner", "toner", [variant("standard", null)]),
      ],
      "en",
    ).map((item) => item.key);
    expect(keys).toEqual(["whitening-black-soap"]);
  });

  it("keeps a sold-out product, marked so the panel says Back soon", () => {
    const [item] = showroomProducts(
      [product("cream", "whitening-face-cream", [variant("50", 7000, false)])],
      "fr",
    );
    expect(item).toMatchObject({ inStock: false, name: "cream fr" });
  });

  it("has nothing for a product the catalogue no longer returns", () => {
    // Hidden and archived products are not in the catalogue at all (row level
    // security and the query's status filter), so they get no tap area.
    expect(showroomProducts([], "en")).toEqual([]);
  });
});
