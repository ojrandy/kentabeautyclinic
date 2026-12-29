import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { itemsTotal, stockState } from "../stock";
import type {
  AdminProductRow,
  AdminServiceRow,
  AdminSetRow,
  AdminVariant,
  Category,
  EditableProduct,
  EditableService,
  EditableSet,
  LowStockItem,
  VariantOption,
} from "../types";

// Every read runs as the signed-in person: staff see drafts and archived
// products under row level security, visitors see nothing here.

export const IMAGE_BUCKET = "product-images";

type VariantRow = {
  id: string;
  size_label_en: string;
  size_label_fr: string;
  price_xaf: number | null;
  is_default: boolean;
  available: boolean;
  track_stock: boolean;
  stock: number;
  low_stock_at: number | null;
  sort_order: number;
};

const VARIANT_COLUMNS =
  "id, size_label_en, size_label_fr, price_xaf, is_default, available, track_stock, stock, low_stock_at, sort_order";

const toVariant = (row: VariantRow): AdminVariant => ({
  id: row.id,
  size: { en: row.size_label_en, fr: row.size_label_fr },
  priceXaf: row.price_xaf,
  isDefault: row.is_default,
  available: row.available,
  trackStock: row.track_stock,
  stock: row.stock,
  lowStockAt: row.low_stock_at,
});

const byOrder = <T extends { sort_order: number }>(a: T, b: T) =>
  a.sort_order - b.sort_order;

async function client() {
  const supabase = await createSupabaseServerClient();
  const imageUrl = (path: string) =>
    supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
  return { supabase, imageUrl };
}

function fail(what: string, error: { message: string } | null): never {
  throw new Error(`${what}: ${error?.message ?? "no data"}`);
}

export async function listCategories(): Promise<Category[]> {
  const { supabase } = await client();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name_en, name_fr")
    .order("sort_order");
  if (error) fail("Categories", error);
  return data.map((row) => ({
    id: row.id,
    name: { en: row.name_en, fr: row.name_fr },
  }));
}

/** Every product, about 50 at launch, so the list filters in memory. */
export async function listAdminProducts(): Promise<AdminProductRow[]> {
  const { supabase, imageUrl } = await client();
  const { data, error } = await supabase
    .from("products")
    .select(
      `id, slug, name_en, name_fr, status, showroom_key, sort_order,
       categories (id, name_en, name_fr, sort_order),
       product_variants (${VARIANT_COLUMNS}),
       product_images (path, sort_order)`,
    )
    .order("sort_order");
  if (error) fail("Products", error);
  return data
    .toSorted(
      (a, b) =>
        a.categories.sort_order - b.categories.sort_order ||
        a.sort_order - b.sort_order,
    )
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      name: { en: row.name_en, fr: row.name_fr },
      category: {
        id: row.categories.id,
        name: { en: row.categories.name_en, fr: row.categories.name_fr },
      },
      status: row.status,
      inShowroom: row.showroom_key !== null,
      thumbnail: row.product_images.toSorted(byOrder)[0]
        ? imageUrl(row.product_images.toSorted(byOrder)[0]!.path)
        : null,
      variants: row.product_variants.toSorted(byOrder).map(toVariant),
    }));
}

async function wasOrdered(column: "variant_id" | "set_id", ids: string[]) {
  if (ids.length === 0) return false;
  const { supabase } = await client();
  const { count, error } = await supabase
    .from("order_items")
    .select("id", { count: "exact", head: true })
    .in(column, ids);
  if (error) fail("Order items", error);
  return (count ?? 0) > 0;
}

export async function getEditableProduct(
  id: string,
): Promise<EditableProduct | null> {
  const { supabase, imageUrl } = await client();
  const { data: row, error } = await supabase
    .from("products")
    .select(
      `*, product_variants (${VARIANT_COLUMNS}),
       product_images (id, path, alt_en, alt_fr, sort_order)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) fail("Product", error);
  if (!row) return null;
  const variants = row.product_variants.toSorted(byOrder);
  return {
    id: row.id,
    slug: row.slug,
    updatedAt: row.updated_at,
    status: row.status,
    inShowroom: row.showroom_key !== null,
    ordered: await wasOrdered(
      "variant_id",
      variants.map((variant) => variant.id),
    ),
    categoryId: row.category_id,
    nameEn: row.name_en,
    nameFr: row.name_fr ?? "",
    descriptionEn: row.description_en ?? "",
    descriptionFr: row.description_fr ?? "",
    benefitsEn: row.benefits_en ?? "",
    benefitsFr: row.benefits_fr ?? "",
    usageEn: row.usage_en ?? "",
    usageFr: row.usage_fr ?? "",
    precautionsEn: row.precautions_en ?? "",
    precautionsFr: row.precautions_fr ?? "",
    ingredients: row.ingredients ?? "",
    adultsOnly: row.adults_only,
    variants: variants.map(toVariant),
    images: row.product_images.toSorted(byOrder).map((image) => ({
      id: image.id,
      url: imageUrl(image.path),
      alt: { en: image.alt_en, fr: image.alt_fr },
    })),
  };
}

export async function listAdminSets(): Promise<AdminSetRow[]> {
  const { supabase } = await client();
  const { data, error } = await supabase
    .from("sets")
    .select(
      "id, slug, name_en, name_fr, status, price_xaf, sort_order, set_items (quantity, product_variants (price_xaf))",
    )
    .order("sort_order");
  if (error) fail("Sets", error);
  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: { en: row.name_en, fr: row.name_fr },
    status: row.status,
    priceXaf: row.price_xaf,
    itemCount: row.set_items.length,
    itemsTotalXaf: itemsTotal(
      row.set_items.map((item) => ({
        quantity: item.quantity,
        priceXaf: item.product_variants.price_xaf,
      })),
    ),
  }));
}

export async function getEditableSet(id: string): Promise<EditableSet | null> {
  const { supabase } = await client();
  const { data: row, error } = await supabase
    .from("sets")
    .select("*, set_items (variant_id, quantity, id)")
    .eq("id", id)
    .maybeSingle();
  if (error) fail("Set", error);
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    updatedAt: row.updated_at,
    status: row.status,
    ordered: await wasOrdered("set_id", [row.id]),
    nameEn: row.name_en,
    nameFr: row.name_fr ?? "",
    descriptionEn: row.description_en ?? "",
    descriptionFr: row.description_fr ?? "",
    priceXaf: row.price_xaf,
    items: row.set_items.map((item) => ({
      variantId: item.variant_id,
      quantity: item.quantity,
    })),
  };
}

/** Every size of every product, for the set editor. Archived ones are marked there. */
export async function listVariantOptions(): Promise<VariantOption[]> {
  const { supabase } = await client();
  const { data, error } = await supabase
    .from("product_variants")
    .select(
      "id, size_label_en, size_label_fr, price_xaf, sort_order, products!inner (name_en, name_fr, status, sort_order)",
    );
  if (error) fail("Sizes", error);
  return data
    .toSorted(
      (a, b) =>
        a.products.name_en.localeCompare(b.products.name_en) ||
        a.sort_order - b.sort_order,
    )
    .map((row) => ({
      id: row.id,
      product: {
        en: row.products.name_en,
        fr: row.products.name_fr ?? row.products.name_en,
      },
      size: { en: row.size_label_en, fr: row.size_label_fr },
      priceXaf: row.price_xaf,
      productStatus: row.products.status,
    }));
}

/**
 * Sizes of active products that are switched on and priced, whose tracked
 * stock is at or under its warning level, or gone. Fewest left first.
 * Untracked sizes never appear: the clinic has not given counts for them.
 */
export async function listLowStock(): Promise<LowStockItem[]> {
  const { supabase } = await client();
  const { data, error } = await supabase
    .from("product_variants")
    .select(
      `${VARIANT_COLUMNS}, product_id, products!inner (name_en, name_fr, status)`,
    )
    .eq("track_stock", true)
    .eq("available", true)
    .not("price_xaf", "is", null)
    .eq("products.status", "active");
  if (error) fail("Low stock", error);

  return data
    .flatMap((row): LowStockItem[] => {
      const state = stockState(toVariant(row));
      if (state === "ok") return [];
      return [
        {
          productId: row.product_id,
          variantId: row.id,
          name: { en: row.products.name_en, fr: row.products.name_fr },
          size: { en: row.size_label_en, fr: row.size_label_fr },
          stock: row.stock,
          state,
        },
      ];
    })
    .toSorted(
      (a, b) => a.stock - b.stock || a.name.en.localeCompare(b.name.en),
    );
}

// ---------------------------------------------------------------- services

/** Every service, drafts and archived ones included, in each category's order. */
export async function listAdminServices(): Promise<AdminServiceRow[]> {
  const { supabase } = await client();
  const { data, error } = await supabase
    .from("services")
    .select(
      "id, slug, category, name_en, name_fr, status, price_xaf, price_from, duration_minutes, photo_path, sort_order",
    )
    .order("sort_order");
  if (error) fail("Services", error);
  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    category: row.category,
    name: { en: row.name_en, fr: row.name_fr },
    status: row.status,
    priceXaf: row.price_xaf,
    priceFrom: row.price_from,
    durationMinutes: row.duration_minutes,
    hasPhoto: row.photo_path !== null,
  }));
}

export async function getEditableService(
  id: string,
): Promise<EditableService | null> {
  const { supabase, imageUrl } = await client();
  const { data: row, error } = await supabase
    .from("services")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) fail("Service", error);
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    updatedAt: row.updated_at,
    status: row.status,
    category: row.category,
    nameEn: row.name_en,
    nameFr: row.name_fr ?? "",
    descriptionEn: row.description_en ?? "",
    descriptionFr: row.description_fr ?? "",
    priceXaf: row.price_xaf,
    priceFrom: row.price_from,
    durationMinutes: row.duration_minutes,
    photo: row.photo_path
      ? {
          id: row.id,
          url: imageUrl(row.photo_path),
          alt: { en: row.photo_alt_en ?? "", fr: row.photo_alt_fr ?? "" },
        }
      : null,
  };
}
