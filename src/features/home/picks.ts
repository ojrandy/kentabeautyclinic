import type { CatalogueProduct, CatalogueSet } from "@/types/catalogue";

/** How many products the home page shows before "See every product". */
export const PICK_COUNT = 4;

const buyable = (product: CatalogueProduct) =>
  product.variants.some((v) => v.priceXaf !== null && v.inStock);

/**
 * Products for the home page, in the clinic's own shop order: only ones with
 * a photo that can be bought today. Not called best sellers: the client has
 * not said which sell best (CONTENT, open question 16).
 */
export function homePicks(
  products: CatalogueProduct[],
  count = PICK_COUNT,
): CatalogueProduct[] {
  return products
    .filter((product) => product.images.length > 0 && buyable(product))
    .slice(0, count);
}

/** Sets that can be bought, in the shop's order. */
export const homeSets = (sets: CatalogueSet[]) =>
  sets.filter((set) => set.inStock);
