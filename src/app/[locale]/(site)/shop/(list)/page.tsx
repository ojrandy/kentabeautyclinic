import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ShopView } from "@/features/catalogue/components/shop-view";
import { getCatalogue } from "@/features/catalogue/server/queries";
import { parseShopParams, SETS_FILTER } from "@/features/catalogue/shop";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo/metadata";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// A category is its own page for search engines; sorting is not, and a
// search's results are kept out of the index.
export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const [t, catalogue] = await Promise.all([
    getTranslations({ locale, namespace: "shop" }),
    getCatalogue(),
  ]);
  const shop = parseShopParams(await searchParams, catalogue);
  const category =
    shop.category === SETS_FILTER
      ? t("sets")
      : catalogue.categories.find((item) => item.slug === shop.category)?.name[
          locale
        ];
  return pageMetadata({
    locale,
    path: shop.category ? `/shop?category=${shop.category}` : "/shop",
    title: category ? t("categoryTitle", { category }) : t("title"),
    description: t("metaDescription"),
    noindex: shop.query !== "",
  });
}

// Filters live in the address, so the page renders per request; the catalogue
// behind it is cached and dropped when the dashboard saves (ARCHITECTURE).
export default async function ShopPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const catalogue = await getCatalogue();
  const shop = parseShopParams(await searchParams, catalogue);

  return (
    <main id="main" tabIndex={-1} className="flex-1 outline-none">
      <ShopView catalogue={catalogue} params={shop} locale={locale} />
    </main>
  );
}
