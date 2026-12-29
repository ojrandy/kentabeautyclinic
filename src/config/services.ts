import type { Database } from "@/types/database";

export type ServiceCategory = Database["public"]["Enums"]["service_category"];

/**
 * The service categories in the order every menu shows them. Their names are
 * in the messages files under `services.categories`. Adding one needs a
 * migration, since the database holds the same list.
 */
export const SERVICE_CATEGORIES: readonly ServiceCategory[] = [
  "makeup",
  "spa-massage",
  "hair",
  "nails",
];
