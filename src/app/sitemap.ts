import type { MetadataRoute } from "next";
import { helpNavigation, mainNavigation } from "@/config/site";
import { getCatalogue } from "@/features/catalogue/server/queries";
import { SETS_FILTER } from "@/features/catalogue/shop";
import {
  categoryPath,
  servicesByCategory,
} from "@/features/services/categories";
import { getServices } from "@/features/services/server/queries";
import { routing } from "@/i18n/routing";
import { absoluteUrl, languageAlternates } from "@/lib/seo/metadata";

// Refreshed like the catalogue, so new products appear within five minutes.
export const revalidate = 300;

/** Every public page in both languages, each listing its other language. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ categories, products, sets }, services] = await Promise.all([
    getCatalogue(),
    getServices(),
  ]);
  const paths = [
    "/",
    ...mainNavigation.map(({ href }) => href),
    ...categories.map(({ slug }) => `/shop?category=${slug}`),
    ...(sets.length > 0 ? [`/shop?category=${SETS_FILTER}`] : []),
    ...products.map(({ slug }) => `/shop/${slug}`),
    ...sets.map(({ slug }) => `/shop/sets/${slug}`),
    // Only categories with a published service have a page.
    ...servicesByCategory(services).map(({ category }) =>
      categoryPath(category),
    ),
    ...helpNavigation.map(({ href }) => href),
  ];
  return paths.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: absoluteUrl(locale, path),
      alternates: { languages: languageAlternates(path, true) },
    })),
  );
}
