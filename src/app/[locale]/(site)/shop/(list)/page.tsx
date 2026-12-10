import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ShopView } from "@/features/catalogue/components/shop-view";
import { getCatalogue } from "@/features/catalogue/server/queries";
import { parseShopParams } from "@/features/catalogue/shop";
import { routing } from "@/i18n/routing";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "shop" });
  return { title: t("title"), description: t("metaDescription") };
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
