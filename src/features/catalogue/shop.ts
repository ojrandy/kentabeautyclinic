import type { Locale } from "@/i18n/routing";
import type {
  Catalogue,
  CatalogueProduct,
  CatalogueSet,
  CatalogueVariant,
} from "@/types/catalogue";

/** The shop filter that holds the sets rather than a product category. */
export const SETS_FILTER = "sets";

export const SORTS = ["featured", "price-asc", "price-desc", "name"] as const;
export type Sort = (typeof SORTS)[number];

export type ShopParams = {
  /** A category slug, `sets`, or undefined for every product. */
  category?: string;
  query: string;
  sort: Sort;
};

type RawParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/**
 * Reads the shop's address. Anything unknown falls back to the default, so an
 * old or hand-written link still shows the shop.
 */
export function parseShopParams(
  raw: RawParams,
  catalogue: Pick<Catalogue, "categories">,
): ShopParams {
  const category = first(raw.category);
  const sort = first(raw.sort);
  const known =
    category === SETS_FILTER ||
    catalogue.categories.some((item) => item.slug === category);
  return {
    category: known ? category : undefined,
    query: (first(raw.q) ?? "").trim().slice(0, 80),
    sort: SORTS.includes(sort as Sort) ? (sort as Sort) : "featured",
  };
}

/** The address for a filter, leaving out defaults so links stay short. */
export function shopQuery(params: Partial<ShopParams>) {
  const query: Record<string, string> = {};
  if (params.category) query.category = params.category;
  if (params.query) query.q = params.query;
  if (params.sort && params.sort !== "featured") query.sort = params.sort;
  return query;
}

/**
 * How many items each shop filter holds. The showroom's "See all" cards use
 * the same numbers, so a hall and its shop page always agree.
 */
export function filterCounts(catalogue: Catalogue): Map<string, number> {
  const counts = new Map(
    catalogue.categories.map((category) => [category.slug, category.count]),
  );
  counts.set(SETS_FILTER, catalogue.sets.length);
  return counts;
}

/** Sizes that can be bought: priced, switched on and in stock. */
export const buyable = (variant: CatalogueVariant) =>
  variant.priceXaf !== null && variant.inStock;

export const isAvailable = (product: CatalogueProduct) =>
  product.variants.some(buyable);

/** The lowest price of any priced size, or null when none has a price yet. */
export function lowestPrice(product: CatalogueProduct): number | null {
  const prices = product.variants.flatMap((variant) =>
    variant.priceXaf === null ? [] : [variant.priceXaf],
  );
  return prices.length > 0 ? Math.min(...prices) : null;
}

/** Lower case without accents, so "creme" finds "Crème". */
export const normalise = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Every word of the search must appear in one of the texts. */
function matches(query: string, texts: (string | undefined)[]) {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalise(texts.filter(Boolean).join(" "));
  return words.every((word) => haystack.includes(word));
}

/** Searches names in both languages, so a French name works on /en. */
const productTexts = (
  product: CatalogueProduct,
  catalogue: Pick<Catalogue, "categories">,
) => {
  const category = catalogue.categories.find(
    (item) => item.slug === product.category,
  );
  return [
    product.name.en,
    product.name.fr,
    category?.name.en,
    category?.name.fr,
  ];
};

const byName = (locale: Locale) => {
  const collator = new Intl.Collator(locale);
  return (a: { name: Record<Locale, string> }, b: typeof a) =>
    collator.compare(a.name[locale], b.name[locale]);
};

/** Prices with nothing priced go last whichever way the list runs. */
const byPrice =
  <T>(price: (item: T) => number | null, direction: 1 | -1) =>
  (a: T, b: T) => {
    const left = price(a);
    const right = price(b);
    if (left === null || right === null) {
      return Number(left === null) - Number(right === null);
    }
    return (left - right) * direction;
  };

export function shopProducts(
  catalogue: Catalogue,
  params: ShopParams,
  locale: Locale,
): CatalogueProduct[] {
  const found = catalogue.products.filter(
    (product) =>
      (!params.category || product.category === params.category) &&
      matches(params.query, productTexts(product, catalogue)),
  );
  switch (params.sort) {
    case "price-asc":
      return found.toSorted(byPrice(lowestPrice, 1));
    case "price-desc":
      return found.toSorted(byPrice(lowestPrice, -1));
    case "name":
      return found.toSorted(byName(locale));
    default:
      // The clinic's own order, with what can be bought today first.
      return found.toSorted(
        (a, b) => Number(isAvailable(b)) - Number(isAvailable(a)),
      );
  }
}

export function shopSets(
  catalogue: Catalogue,
  params: ShopParams,
  locale: Locale,
): CatalogueSet[] {
  const found = catalogue.sets.filter((set) =>
    matches(params.query, [
      set.name.en,
      set.name.fr,
      ...set.items.flatMap((item) => [item.name.en, item.name.fr]),
    ]),
  );
  switch (params.sort) {
    case "price-asc":
      return found.toSorted(byPrice((set) => set.priceXaf, 1));
    case "price-desc":
      return found.toSorted(byPrice((set) => set.priceXaf, -1));
    case "name":
      return found.toSorted(byName(locale));
    default:
      return found.toSorted((a, b) => Number(b.inStock) - Number(a.inStock));
  }
}

/** Up to `limit` others from the same category, those for sale first. */
export function relatedProducts(
  catalogue: Catalogue,
  product: CatalogueProduct,
  limit = 4,
): CatalogueProduct[] {
  return catalogue.products
    .filter(
      (other) => other.category === product.category && other.id !== product.id,
    )
    .toSorted((a, b) => Number(isAvailable(b)) - Number(isAvailable(a)))
    .slice(0, limit);
}

/** The first photo of each product in a set that has one. */
export function setPhotos(catalogue: Catalogue, set: CatalogueSet) {
  return set.items.flatMap((item) => {
    const image = catalogue.products.find(
      (product) => product.slug === item.productSlug,
    )?.images[0];
    return image ? [image] : [];
  });
}
