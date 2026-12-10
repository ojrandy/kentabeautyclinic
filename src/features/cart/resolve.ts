import type { CartLine, CartLineInfo } from "@/types/cart";
import type { Catalogue } from "@/types/catalogue";

/**
 * Names, prices and availability for the cart's lines, from the public
 * catalogue. Drafts, archived products and hidden sets are not in it, so they
 * come back as `gone`.
 */
export function resolveCartLines(
  catalogue: Catalogue,
  lines: Pick<CartLine, "kind" | "id">[],
): CartLineInfo[] {
  const variants = new Map(
    catalogue.products.flatMap((product) =>
      product.variants.map((variant) => [variant.id, { product, variant }]),
    ),
  );
  const sets = new Map(catalogue.sets.map((set) => [set.id, set]));
  const photo = (slug: string) =>
    catalogue.products.find((product) => product.slug === slug)?.images[0] ??
    null;

  return lines.map(({ kind, id }): CartLineInfo => {
    if (kind === "variant") {
      const found = variants.get(id);
      if (!found) return { kind, id, status: "gone" };
      const { product, variant } = found;
      return {
        kind,
        id,
        status:
          variant.priceXaf === null
            ? "unpriced"
            : variant.inStock
              ? "available"
              : "sold_out",
        slug: product.slug,
        name: product.name,
        size: variant.size,
        priceXaf: variant.priceXaf,
        image: product.images[0] ?? null,
      };
    }
    const set = sets.get(id);
    if (!set) return { kind, id, status: "gone" };
    const withPhoto = set.items.find((item) => photo(item.productSlug));
    return {
      kind,
      id,
      status: set.inStock ? "available" : "sold_out",
      slug: set.slug,
      name: set.name,
      size: null,
      priceXaf: set.priceXaf,
      image: withPhoto ? photo(withPhoto.productSlug) : null,
    };
  });
}
