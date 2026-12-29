import "server-only";
import { unstable_cache } from "next/cache";
import { SERVICE_CATEGORIES } from "@/config/services";
import { SERVICES_TAG } from "@/lib/cache-tags";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import type { Service } from "@/types/services";

const pair = (en: string | null, fr: string | null) =>
  en?.trim() && fr?.trim() ? { en, fr } : undefined;

/** Published services in menu order: by category, then the staff's order. */
async function loadServices(): Promise<Service[]> {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("services")
    .select(
      "id, slug, category, name_en, name_fr, description_en, description_fr, price_xaf, price_from, duration_minutes, photo_path, photo_alt_en, photo_alt_fr, sort_order",
    )
    .eq("status", "active")
    .order("sort_order");
  if (error) throw new Error(`Services: ${error.message}`);

  const rank = (category: string) =>
    SERVICE_CATEGORIES.indexOf(category as Service["category"]);
  return data
    .flatMap((row): Service[] => {
      // The table refuses to publish without both names; this keeps types honest.
      const name = pair(row.name_en, row.name_fr);
      if (!name) return [];
      const alt = pair(row.photo_alt_en, row.photo_alt_fr);
      return [
        {
          id: row.id,
          slug: row.slug,
          category: row.category,
          name,
          description: pair(row.description_en, row.description_fr),
          priceXaf: row.price_xaf,
          priceFrom: row.price_from,
          durationMinutes: row.duration_minutes,
          photo:
            row.photo_path && alt
              ? {
                  url: supabase.storage
                    .from("product-images")
                    .getPublicUrl(row.photo_path).data.publicUrl,
                  alt,
                }
              : null,
        },
      ];
    })
    .sort((a, b) => rank(a.category) - rank(b.category));
}

export const getServices = unstable_cache(loadServices, ["services"], {
  tags: [SERVICES_TAG],
  revalidate: 300,
});
