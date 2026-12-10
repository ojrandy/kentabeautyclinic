import { describe, expect, it } from "vitest";
import type {
  Catalogue,
  CatalogueProduct,
  CatalogueVariant,
} from "@/types/catalogue";
import {
  filterCounts,
  lowestPrice,
  parseShopParams,
  relatedProducts,
  shopProducts,
  shopQuery,
  shopSets,
  type ShopParams,
} from "./shop";

const variant = (
  priceXaf: number | null,
  inStock = true,
): CatalogueVariant => ({
  id: `v-${priceXaf}-${inStock}`,
  size: { en: "100ml", fr: "100 ml" },
  priceXaf,
  isDefault: true,
  inStock,
});

const product = (
  slug: string,
  category: string,
  name: [string, string],
  variants: CatalogueVariant[],
): CatalogueProduct => ({
  id: slug,
  slug,
  category,
  name: { en: name[0], fr: name[1] },
  adultsOnly: false,
  showroomKey: null,
  variants,
  images: [],
});

const catalogue: Catalogue = {
  categories: [
    {
      slug: "face-care",
      name: { en: "Face care", fr: "Soins du visage" },
      count: 3,
    },
    {
      slug: "glow-oils",
      name: { en: "Glow oils", fr: "Huiles éclat" },
      count: 1,
    },
  ],
  products: [
    product(
      "sold-out-serum",
      "face-care",
      ["Rose Glow Serum", "Sérum Rose Éclat"],
      [variant(5000, false)],
    ),
    product(
      "face-cream",
      "face-care",
      ["Whitening Face Cream", "Crème visage éclaircissante"],
      [variant(7000)],
    ),
    product(
      "unpriced-toner",
      "face-care",
      ["Face Toner", "Tonique visage"],
      [variant(null)],
    ),
    product(
      "glow-oil",
      "glow-oils",
      ["Radiant Glow Oil", "Huile éclat radiante"],
      [variant(5000), variant(20000)],
    ),
  ],
  sets: [
    {
      id: "a",
      slug: "acne",
      name: { en: "Acne Face", fr: "Visage acné" },
      priceXaf: 22000,
      items: [],
      inStock: false,
    },
    {
      id: "b",
      slug: "caramel",
      name: { en: "Caramel", fr: "Caramel" },
      priceXaf: 33000,
      items: [
        {
          productSlug: "glow-oil",
          name: { en: "Radiant Glow Oil", fr: "Huile éclat radiante" },
          size: { en: "100ml", fr: "100 ml" },
          quantity: 1,
          inStock: true,
        },
      ],
      inStock: true,
    },
  ],
  zones: [],
};

const params = (overrides: Partial<ShopParams> = {}): ShopParams => ({
  query: "",
  sort: "featured",
  ...overrides,
});

const slugs = (items: { slug: string }[]) => items.map((item) => item.slug);

describe("parseShopParams", () => {
  it("keeps known values", () => {
    expect(
      parseShopParams(
        { category: "glow-oils", q: " oil ", sort: "name" },
        catalogue,
      ),
    ).toEqual({ category: "glow-oils", query: "oil", sort: "name" });
  });

  it("accepts the sets filter", () => {
    expect(parseShopParams({ category: "sets" }, catalogue).category).toBe(
      "sets",
    );
  });

  it("falls back on unknown or repeated values", () => {
    expect(
      parseShopParams(
        { category: "nope", sort: ["cheap", "name"], q: ["a", "b"] },
        catalogue,
      ),
    ).toEqual({ category: undefined, query: "a", sort: "featured" });
  });
});

describe("shopQuery", () => {
  it("leaves defaults out of the address", () => {
    expect(shopQuery(params())).toEqual({});
    expect(
      shopQuery(params({ category: "sets", query: "oil", sort: "name" })),
    ).toEqual({
      category: "sets",
      q: "oil",
      sort: "name",
    });
  });
});

describe("filterCounts", () => {
  it("counts categories and sets as the shop shows them", () => {
    const counts = filterCounts(catalogue);
    expect(counts.get("face-care")).toBe(3);
    expect(counts.get("sets")).toBe(2);
    expect(
      shopProducts(catalogue, params({ category: "face-care" }), "en"),
    ).toHaveLength(3);
  });
});

describe("shopProducts", () => {
  it("puts products for sale first by default", () => {
    expect(slugs(shopProducts(catalogue, params(), "en"))).toEqual([
      "face-cream",
      "glow-oil",
      "sold-out-serum",
      "unpriced-toner",
    ]);
  });

  it("searches both languages without accents or case", () => {
    expect(
      slugs(shopProducts(catalogue, params({ query: "CREME" }), "en")),
    ).toEqual(["face-cream"]);
    expect(
      slugs(shopProducts(catalogue, params({ query: "glow oil" }), "fr")),
    ).toEqual(["glow-oil"]);
    expect(
      slugs(shopProducts(catalogue, params({ query: "huiles" }), "en")),
    ).toEqual(["glow-oil"]);
  });

  it("finds nothing for an unknown word", () => {
    expect(shopProducts(catalogue, params({ query: "zzz" }), "en")).toEqual([]);
  });

  it("sorts by lowest price, unpriced last either way", () => {
    expect(
      slugs(shopProducts(catalogue, params({ sort: "price-asc" }), "en")),
    ).toEqual(["sold-out-serum", "glow-oil", "face-cream", "unpriced-toner"]);
    expect(
      slugs(shopProducts(catalogue, params({ sort: "price-desc" }), "en")),
    ).toEqual(["face-cream", "sold-out-serum", "glow-oil", "unpriced-toner"]);
  });

  it("sorts by name in the visitor's language", () => {
    expect(
      slugs(shopProducts(catalogue, params({ sort: "name" }), "fr")),
    ).toEqual(["face-cream", "glow-oil", "sold-out-serum", "unpriced-toner"]);
  });
});

describe("shopSets", () => {
  it("searches set contents and sorts", () => {
    expect(
      slugs(shopSets(catalogue, params({ query: "radiant" }), "en")),
    ).toEqual(["caramel"]);
    expect(slugs(shopSets(catalogue, params(), "en"))).toEqual([
      "caramel",
      "acne",
    ]);
    expect(
      slugs(shopSets(catalogue, params({ sort: "price-asc" }), "en")),
    ).toEqual(["acne", "caramel"]);
  });
});

describe("lowestPrice and relatedProducts", () => {
  it("ignores unpriced sizes", () => {
    expect(lowestPrice(catalogue.products[3]!)).toBe(5000);
    expect(lowestPrice(catalogue.products[2]!)).toBeNull();
  });

  it("offers others from the same category, for sale first", () => {
    expect(slugs(relatedProducts(catalogue, catalogue.products[0]!))).toEqual([
      "face-cream",
      "unpriced-toner",
    ]);
  });
});
