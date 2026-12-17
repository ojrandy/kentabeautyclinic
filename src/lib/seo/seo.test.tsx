import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JsonLd } from "@/components/seo/json-ld";
import type { CatalogueProduct, CatalogueSet } from "@/types/catalogue";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import {
  absoluteUrl,
  languageAlternates,
  localisedPath,
  pageMetadata,
} from "./metadata";
import { breadcrumbData, graph, productData, setData } from "./structured-data";

const pair = (text: string) => ({ en: text, fr: `${text} (fr)` });

const product: CatalogueProduct = {
  id: "p1",
  slug: "coffee-body-scrub",
  category: "soaps-and-scrubs",
  name: pair("Coffee Body Scrub"),
  description: pair("Removes dead skin cells."),
  adultsOnly: false,
  showroomKey: null,
  variants: [
    {
      id: "v1",
      size: pair("250ml"),
      priceXaf: 5000,
      isDefault: true,
      inStock: true,
    },
    {
      id: "v2",
      size: pair("Big size"),
      priceXaf: 10000,
      isDefault: false,
      inStock: false,
    },
    {
      id: "v3",
      size: pair("1 kg"),
      priceXaf: null,
      isDefault: false,
      inStock: false,
    },
  ],
  images: [{ url: "https://cdn.example/scrub.webp", alt: pair("A jar") }],
};

describe("addresses", () => {
  it("puts the locale first, and the home page has no trailing slash", () => {
    expect(localisedPath("fr", "/shop")).toBe("/fr/shop");
    expect(localisedPath("en", "/")).toBe("/en");
    expect(absoluteUrl("en", "/shop")).toMatch(/^https?:\/\/[^/]+\/en\/shop$/);
  });

  it("lists every language and English as the default", () => {
    expect(languageAlternates("/about")).toEqual({
      en: "/en/about",
      fr: "/fr/about",
      "x-default": "/en/about",
    });
  });
});

describe("pageMetadata", () => {
  it("gives the canonical, alternates and a share card", () => {
    const meta = pageMetadata({
      locale: "fr",
      path: "/contact",
      title: "Nous contacter",
      description: "Écrivez-nous.",
    });
    expect(meta.alternates?.canonical).toBe("/fr/contact");
    expect(meta.alternates?.languages).toMatchObject({ en: "/en/contact" });
    expect(meta.openGraph).toMatchObject({
      url: "/fr/contact",
      locale: "fr_FR",
      title: "Nous contacter | Kenta Beauty Clinic",
    });
    expect(meta.robots).toBeUndefined();
  });

  it("keeps searches out of the index but follows their links", () => {
    const meta = pageMetadata({
      locale: "en",
      path: "/shop",
      title: "Shop",
      noindex: true,
    });
    expect(meta.robots).toEqual({ index: false, follow: true });
  });
});

describe("productData", () => {
  it("offers every priced size, with its stock, and skips unpriced ones", () => {
    const data = productData(product, "en", "Soaps and scrubs");
    expect(data).toMatchObject({
      "@type": "Product",
      name: "Coffee Body Scrub",
      category: "Soaps and scrubs",
      image: ["https://cdn.example/scrub.webp"],
      brand: { name: "Kenta Beauty Clinic" },
    });
    expect(data && "offers" in data && data.offers).toEqual([
      expect.objectContaining({
        name: "250ml",
        price: 5000,
        priceCurrency: "XAF",
        availability: "https://schema.org/InStock",
      }),
      expect.objectContaining({
        name: "Big size",
        price: 10000,
        availability: "https://schema.org/OutOfStock",
      }),
    ]);
  });

  it("says nothing it does not know", () => {
    const bare = productData(
      { ...product, description: undefined, images: [] },
      "fr",
    );
    expect(bare).not.toHaveProperty("description");
    expect(bare).not.toHaveProperty("image");
    expect(bare).not.toHaveProperty("category");
    expect(bare).not.toHaveProperty("aggregateRating");
  });

  it("leaves out a product with no price", () => {
    const unpriced = {
      ...product,
      variants: product.variants.map((v) => ({ ...v, priceXaf: null })),
    };
    expect(productData(unpriced, "en")).toBeNull();
    expect(graph(productData(unpriced, "en"))["@graph"]).toEqual([]);
  });
});

describe("setData", () => {
  it("sells the set as one product at its own price", () => {
    const set: CatalogueSet = {
      id: "s1",
      slug: "caramel-set",
      name: pair("Caramel Set"),
      priceXaf: 33000,
      items: [],
      inStock: true,
    };
    expect(setData(set, "en", product.images)).toMatchObject({
      name: "Caramel Set",
      offers: { price: 33000, priceCurrency: "XAF" },
    });
  });
});

describe("breadcrumbData", () => {
  it("numbers the steps and links all but the current page", () => {
    const data = breadcrumbData(
      [
        { name: "Shop", path: "/shop" },
        { name: "Face care", path: "/shop?category=face-care" },
        { name: "Rose Glow Serum" },
      ],
      "en",
    );
    expect(data.itemListElement).toEqual([
      expect.objectContaining({ position: 1, name: "Shop" }),
      expect.objectContaining({
        position: 2,
        item: expect.stringMatching(/\/en\/shop\?category=face-care$/),
      }),
      { "@type": "ListItem", position: 3, name: "Rose Glow Serum" },
    ]);
  });
});

describe("JsonLd", () => {
  it("cannot be closed early by text from the database", () => {
    const html = renderToStaticMarkup(
      JsonLd({
        data: graph({
          "@type": "Thing",
          name: "</script><script>x()</script>",
        }),
      }) ?? <></>,
    );
    expect(html).not.toContain("</script><script>");
    expect(html).toContain("\\u003c/script>");
  });
});

describe("policy pages", () => {
  it("have the same sections in both languages", () => {
    for (const kind of ["privacy", "terms"] as const) {
      const shape = (sections: { body?: string[]; list?: string[] }[]) =>
        sections.map((s) => [s.body?.length ?? 0, s.list?.length ?? 0]);
      expect(shape(fr.pages[kind].sections)).toEqual(
        shape(en.pages[kind].sections),
      );
    }
    for (const key of ["how", "pay", "cancel", "returns"] as const) {
      expect(fr.pages.delivery[key]).toHaveLength(
        en.pages.delivery[key].length,
      );
    }
  });
});
