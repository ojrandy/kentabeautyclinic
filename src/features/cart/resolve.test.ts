import { describe, expect, it } from "vitest";
import type { Catalogue, CatalogueProduct } from "@/types/catalogue";
import { resolveCartLines } from "./resolve";
import { cartLinesSchema } from "./schemas";

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const pair = (text: string) => ({ en: text, fr: `${text} (fr)` });

const product = (
  n: number,
  variants: CatalogueProduct["variants"],
  images: CatalogueProduct["images"] = [],
): CatalogueProduct => ({
  id: id(100 + n),
  slug: `product-${n}`,
  category: "body",
  name: pair(`Product ${n}`),
  adultsOnly: false,
  showroomKey: null,
  variants,
  images,
});

const size = (n: number, priceXaf: number | null, inStock = true) => ({
  id: id(n),
  size: pair(`${n} ml`),
  priceXaf,
  isDefault: true,
  inStock,
});

const photo = { url: "https://example.test/a.webp", alt: pair("Jar") };

const catalogue: Catalogue = {
  categories: [],
  products: [
    product(1, [size(1, 2500), size(2, 4000, false), size(3, null)], [photo]),
    product(2, [size(4, 1500)]),
  ],
  sets: [
    {
      id: id(50),
      slug: "glow",
      name: pair("Glow set"),
      priceXaf: 15000,
      inStock: true,
      items: [
        {
          productSlug: "product-2",
          name: pair("Product 2"),
          size: pair("4 ml"),
          quantity: 1,
          inStock: true,
        },
        {
          productSlug: "product-1",
          name: pair("Product 1"),
          size: pair("1 ml"),
          quantity: 1,
          inStock: true,
        },
      ],
    },
    {
      id: id(51),
      slug: "acne",
      name: pair("Acne set"),
      priceXaf: 9000,
      inStock: false,
      items: [],
    },
  ],
  zones: [],
};

describe("resolveCartLines", () => {
  it("gives the name, size, price and photo of a size for sale", () => {
    expect(
      resolveCartLines(catalogue, [{ kind: "variant", id: id(1) }]),
    ).toEqual([
      {
        kind: "variant",
        id: id(1),
        status: "available",
        slug: "product-1",
        name: pair("Product 1"),
        size: pair("1 ml"),
        priceXaf: 2500,
        image: photo,
      },
    ]);
  });

  it("marks sold out and unpriced sizes", () => {
    const [soldOut, unpriced] = resolveCartLines(catalogue, [
      { kind: "variant", id: id(2) },
      { kind: "variant", id: id(3) },
    ]);
    expect(soldOut).toMatchObject({ status: "sold_out", priceXaf: 4000 });
    expect(unpriced).toMatchObject({ status: "unpriced", priceXaf: null });
  });

  it("gives a set its price and the first photo among its contents", () => {
    const [glow, acne] = resolveCartLines(catalogue, [
      { kind: "set", id: id(50) },
      { kind: "set", id: id(51) },
    ]);
    expect(glow).toMatchObject({
      status: "available",
      size: null,
      priceXaf: 15000,
      image: photo,
    });
    expect(acne).toMatchObject({ status: "sold_out", image: null });
  });

  it("reports items no longer in the catalogue as gone, in order", () => {
    const result = resolveCartLines(catalogue, [
      { kind: "variant", id: id(999) },
      { kind: "variant", id: id(4) },
      { kind: "set", id: id(1) },
    ]);
    expect(result.map((line) => line.status)).toEqual([
      "gone",
      "available",
      "gone",
    ]);
  });
});

describe("cartLinesSchema", () => {
  it("refuses anything but kinds and IDs", () => {
    expect(
      cartLinesSchema.safeParse([{ kind: "variant", id: id(1) }]).success,
    ).toBe(true);
    expect(
      cartLinesSchema.safeParse([{ kind: "gift", id: id(1) }]).success,
    ).toBe(false);
    expect(
      cartLinesSchema.safeParse([{ kind: "set", id: "1; drop" }]).success,
    ).toBe(false);
    expect(cartLinesSchema.safeParse("x").success).toBe(false);
    expect(
      cartLinesSchema.safeParse(
        Array.from({ length: 31 }, (_, n) => ({ kind: "set", id: id(n) })),
      ).success,
    ).toBe(false);
  });
});
