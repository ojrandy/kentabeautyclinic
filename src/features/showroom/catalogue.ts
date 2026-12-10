import type { CatalogueProduct } from "@/types/catalogue";
import type { Locale } from "@/i18n/routing";
import type { LocalisedProduct } from "./types";

/**
 * The showroom's products from the catalogue, in one language. A showcased
 * product's default size takes its `showroom_key`; a second priced size takes
 * `<key>--large`, the name of its own model (docs/SHOWROOM_3D.md). Sizes
 * without a price are left out, so they get no tap area.
 */
export function showroomProducts(
  products: CatalogueProduct[],
  locale: Locale,
): LocalisedProduct[] {
  return products.flatMap((product) => {
    const key = product.showroomKey;
    if (!key) return [];
    const [first, ...others] = product.variants;
    const main = first?.priceXaf !== null ? first : undefined;
    const large = others.find((variant) => variant.priceXaf !== null);
    return [
      main && { variant: main, key },
      large && { variant: large, key: `${key}--large` },
    ].flatMap((entry) =>
      entry
        ? [
            {
              key: entry.key,
              slug: product.slug,
              variantId: entry.variant.id,
              name: product.name[locale],
              size: entry.variant.size[locale],
              priceXaf: entry.variant.priceXaf ?? 0,
              inStock: entry.variant.inStock,
              category: product.category,
              description: product.description?.[locale],
              benefits: product.benefits?.[locale],
              usage: product.usage?.[locale],
              precautions: product.precautions?.[locale],
              ingredients: product.ingredients,
              adultsOnly: product.adultsOnly,
            },
          ]
        : [],
    );
  });
}
