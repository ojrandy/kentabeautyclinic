import type { Locale } from "@/i18n/routing";
import type { LocalisedProduct, ShowroomProduct } from "./types";

export function localiseProduct(
  product: ShowroomProduct,
  locale: Locale,
): LocalisedProduct {
  return {
    key: product.key,
    slug: product.slug,
    variantId: product.variantId,
    name: product.name[locale],
    size: product.size[locale],
    priceXaf: product.priceXaf,
    description: product.description?.[locale],
    benefits: product.benefits?.[locale],
    usage: product.usage?.[locale],
    precautions: product.precautions?.[locale],
    ingredients: product.ingredients?.[locale],
  };
}
