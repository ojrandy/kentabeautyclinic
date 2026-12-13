import { describe, expect, it } from "vitest";
import { filterProducts } from "./list";
import {
  parseProductFilters,
  productProblems,
  setProblems,
  slugify,
} from "./schemas";
import { itemsTotal, productStockState, stockState } from "./stock";
import type { AdminProductRow, AdminVariant } from "./types";

const variant = (values: Partial<AdminVariant> = {}): AdminVariant => ({
  id: "v",
  size: { en: "50ml", fr: "50 ml" },
  priceXaf: 5000,
  isDefault: true,
  available: true,
  trackStock: false,
  stock: 0,
  lowStockAt: null,
  ...values,
});

const row = (values: Partial<AdminProductRow> = {}): AdminProductRow => ({
  id: "p",
  slug: "p",
  name: { en: "Face cream", fr: "Crème visage" },
  category: { id: "face", name: { en: "Face", fr: "Visage" } },
  status: "active",
  inShowroom: false,
  thumbnail: null,
  variants: [variant()],
  ...values,
});

describe("stock states", () => {
  it("reads switched-off and counted-out sizes as sold out", () => {
    expect(stockState(variant({ available: false }))).toBe("out");
    expect(stockState(variant({ trackStock: true, stock: 0 }))).toBe("out");
    expect(
      stockState(variant({ trackStock: true, stock: 0, available: true })),
    ).toBe("out");
    expect(stockState(variant())).toBe("ok");
  });

  it("warns at the size's own threshold", () => {
    expect(
      stockState(variant({ trackStock: true, stock: 3, lowStockAt: 3 })),
    ).toBe("low");
    expect(
      stockState(variant({ trackStock: true, stock: 4, lowStockAt: 3 })),
    ).toBe("ok");
    expect(stockState(variant({ trackStock: true, stock: 1 }))).toBe("ok");
  });

  it("ignores sizes with no price for the product's state", () => {
    expect(
      productStockState([
        variant(),
        variant({ priceXaf: null, available: false }),
      ]),
    ).toBe("ok");
    expect(productStockState([variant({ available: false }), variant()])).toBe(
      "low",
    );
    expect(productStockState([variant({ priceXaf: null })])).toBe("out");
  });
});

describe("filterProducts", () => {
  const rows = [
    row(),
    row({
      id: "q",
      name: { en: "Black soap", fr: "Savon noir" },
      status: "draft",
    }),
    row({ id: "r", variants: [variant({ available: false })] }),
  ];
  const filters = (params: Record<string, string>) =>
    parseProductFilters(params);

  it("finds a name in either language, without accents", () => {
    expect(
      filterProducts(rows, filters({ q: "creme" })).map((r) => r.id),
    ).toEqual(["p", "r"]);
    expect(
      filterProducts(rows, filters({ q: "savon" })).map((r) => r.id),
    ).toEqual(["q"]);
  });

  it("filters by status and stock", () => {
    expect(
      filterProducts(rows, filters({ status: "draft" })).map((r) => r.id),
    ).toEqual(["q"]);
    expect(
      filterProducts(rows, filters({ stock: "out" })).map((r) => r.id),
    ).toEqual(["r"]);
    expect(filters({ status: "bogus", stock: "x" })).toMatchObject({
      status: "all",
      stock: "all",
    });
  });
});

describe("publishing rules", () => {
  it("names what a product still needs", () => {
    expect(productProblems({ nameFr: " ", prices: [null] })).toEqual([
      "nameFr",
      "price",
    ]);
    expect(productProblems({ nameFr: "Crème", prices: [null, 5000] })).toEqual(
      [],
    );
  });

  it("names what a set still needs", () => {
    expect(setProblems({ nameFr: null, price: null, itemCount: 0 })).toEqual([
      "nameFr",
      "price",
      "items",
    ]);
  });
});

describe("helpers", () => {
  it("makes an address the database accepts", () => {
    expect(slugify("Crème Éclat & Glow 2")).toBe("creme-eclat-and-glow-2");
    expect(slugify("  ---  ")).toBe("product");
    expect(slugify("x".repeat(80))).toHaveLength(60);
  });

  it("adds up a set's items, unknown if one has no price", () => {
    expect(
      itemsTotal([
        { quantity: 2, priceXaf: 5000 },
        { quantity: 1, priceXaf: 3000 },
      ]),
    ).toBe(13000);
    expect(itemsTotal([{ quantity: 1, priceXaf: null }])).toBeNull();
  });
});
