import "server-only";
import { unstable_cache } from "next/cache";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import type {
  Catalogue,
  CatalogueProduct,
  CatalogueSet,
  CatalogueVariant,
  Pair,
} from "@/types/catalogue";

/** Expired by the dashboard whenever it changes the catalogue. */
export const CATALOGUE_TAG = "catalogue";

const pair = (en: string | null, fr: string | null): Pair | undefined =>
  en?.trim() && fr?.trim() ? { en, fr } : undefined;

const lines = (en: string | null, fr: string | null) => {
  const text = pair(en, fr);
  if (!text) return undefined;
  const split = (value: string) =>
    value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  return { en: split(text.en), fr: split(text.fr) };
};

type VariantRow = {
  id: string;
  size_label_en: string;
  size_label_fr: string;
  price_xaf: number | null;
  is_default: boolean;
  available: boolean;
  track_stock: boolean;
  stock: number;
  sort_order: number;
};

const toVariant = (row: VariantRow): CatalogueVariant => ({
  id: row.id,
  size: { en: row.size_label_en, fr: row.size_label_fr },
  priceXaf: row.price_xaf,
  isDefault: row.is_default,
  inStock: row.available && (!row.track_stock || row.stock > 0),
});

const byOrder = <T extends { sort_order: number }>(a: T, b: T) =>
  a.sort_order - b.sort_order;

async function loadCatalogue(): Promise<Catalogue> {
  const supabase = createSupabasePublicClient();
  const imageUrl = (path: string) =>
    supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;

  const [categories, products, sets, zones] = await Promise.all([
    supabase
      .from("categories")
      .select("id, slug, name_en, name_fr, sort_order")
      .order("sort_order"),
    supabase
      .from("products")
      .select(
        `id, slug, category_id, name_en, name_fr, description_en, description_fr,
         benefits_en, benefits_fr, usage_en, usage_fr, precautions_en,
         precautions_fr, ingredients, adults_only, showroom_key, sort_order,
         product_variants (id, size_label_en, size_label_fr, price_xaf,
           is_default, available, track_stock, stock, sort_order),
         product_images (path, alt_en, alt_fr, sort_order)`,
      )
      .eq("status", "active")
      .order("sort_order"),
    supabase
      .from("sets")
      .select(
        `id, slug, name_en, name_fr, description_en, description_fr, price_xaf,
         sort_order,
         set_items (quantity,
           product_variants (id, size_label_en, size_label_fr, price_xaf,
             is_default, available, track_stock, stock, sort_order,
             products (slug, name_en, name_fr, status)))`,
      )
      .eq("status", "active")
      .order("sort_order"),
    supabase
      .from("delivery_zones")
      .select("id, name_en, name_fr, mode, fee_xaf, cod_allowed, sort_order")
      .eq("active", true)
      .order("sort_order"),
  ]);
  for (const result of [categories, products, sets, zones]) {
    if (result.error) throw new Error(`Catalogue: ${result.error.message}`);
  }

  const categorySlug = new Map(
    (categories.data ?? []).map((row) => [row.id, row.slug]),
  );
  const categoryOrder = new Map(
    (categories.data ?? []).map((row) => [row.id, row.sort_order]),
  );

  const productList: CatalogueProduct[] = (products.data ?? [])
    .toSorted(
      (a, b) =>
        (categoryOrder.get(a.category_id) ?? 0) -
          (categoryOrder.get(b.category_id) ?? 0) ||
        a.sort_order - b.sort_order,
    )
    .flatMap((row) => {
      const name = pair(row.name_en, row.name_fr);
      const category = categorySlug.get(row.category_id);
      if (!name || !category) return [];
      return [
        {
          id: row.id,
          slug: row.slug,
          category,
          name,
          description: pair(row.description_en, row.description_fr),
          benefits: lines(row.benefits_en, row.benefits_fr),
          usage: pair(row.usage_en, row.usage_fr),
          precautions: pair(row.precautions_en, row.precautions_fr),
          ingredients: row.ingredients?.trim() || undefined,
          adultsOnly: row.adults_only,
          showroomKey: row.showroom_key,
          variants: row.product_variants
            .toSorted(
              (a, b) =>
                Number(b.is_default) - Number(a.is_default) || byOrder(a, b),
            )
            .map(toVariant),
          images: row.product_images.toSorted(byOrder).map((image) => ({
            url: imageUrl(image.path),
            alt: { en: image.alt_en, fr: image.alt_fr },
          })),
        },
      ];
    });

  const setList: CatalogueSet[] = (sets.data ?? []).flatMap((row) => {
    const name = pair(row.name_en, row.name_fr);
    if (!name || row.price_xaf === null) return [];
    let inStock = row.set_items.length > 0;
    const items = row.set_items.flatMap((item) => {
      const variant = item.product_variants;
      const product = variant?.products;
      // A size of a hidden product is not visible here, so the set cannot be sold.
      if (!variant || !product || product.status !== "active") {
        inStock = false;
        return [];
      }
      const itemInStock = toVariant(variant).inStock;
      if (!itemInStock) inStock = false;
      return [
        {
          productSlug: product.slug,
          name: { en: product.name_en, fr: product.name_fr ?? product.name_en },
          size: { en: variant.size_label_en, fr: variant.size_label_fr },
          quantity: item.quantity,
          inStock: itemInStock,
        },
      ];
    });
    // Set contents have no order of their own; by name reads predictably.
    items.sort((a, b) => a.name.en.localeCompare(b.name.en));
    return [
      {
        id: row.id,
        slug: row.slug,
        name,
        description: pair(row.description_en, row.description_fr),
        priceXaf: row.price_xaf,
        items,
        inStock,
      },
    ];
  });

  const counts = new Map<string, number>();
  for (const product of productList) {
    counts.set(product.category, (counts.get(product.category) ?? 0) + 1);
  }

  return {
    categories: (categories.data ?? []).flatMap((row) => {
      const name = pair(row.name_en, row.name_fr);
      return name
        ? [{ slug: row.slug, name, count: counts.get(row.slug) ?? 0 }]
        : [];
    }),
    products: productList,
    sets: setList,
    zones: (zones.data ?? []).map((row) => ({
      id: row.id,
      name: { en: row.name_en, fr: row.name_fr },
      mode: row.mode,
      feeXaf: row.fee_xaf,
      codAllowed: row.cod_allowed,
    })),
  };
}

/**
 * The public catalogue, cached for five minutes and dropped at once when the
 * dashboard's catalogue actions call `updateTag(CATALOGUE_TAG)`. Changes made
 * straight in the database wait for the five minutes.
 */
export const getCatalogue = unstable_cache(loadCatalogue, ["catalogue"], {
  tags: [CATALOGUE_TAG],
  revalidate: 300,
});
