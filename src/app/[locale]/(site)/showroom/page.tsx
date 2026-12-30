import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { SHOWROOM_PATH } from "@/config/site";
import { getCatalogue } from "@/features/catalogue/server/queries";
import { filterCounts } from "@/features/catalogue/shop";
import { showroomProducts } from "@/features/showroom/catalogue";
import { HomeShowroom } from "@/features/showroom/components/home-showroom";
import { HALL_KEYS, HALL_LINKS, type HallKey } from "@/features/showroom/halls";
import { ServiceList } from "@/features/services/components/service-list";
import { getServices } from "@/features/services/server/queries";
import { routing } from "@/i18n/routing";
import { getClinicContact } from "@/lib/clinic/contact";
import { pageMetadata } from "@/lib/seo/metadata";
import { businessData, graph } from "@/lib/seo/structured-data";

type Props = { params: Promise<{ locale: string }> };

// Prices and stock refresh every five minutes, and at once when the dashboard
// revalidates the catalogue.
export const revalidate = 300;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "showroom.meta" });
  // Its share card is the showroom render, the site's default.
  return pageMetadata({
    locale,
    path: SHOWROOM_PATH,
    title: t("title"),
    description: t("description"),
  });
}

export default async function ShowroomPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [catalogue, services, contact, t] = await Promise.all([
    getCatalogue(),
    getServices(),
    getClinicContact(),
    getTranslations({ locale, namespace: "meta" }),
  ]);

  // Each hall's "See all" count is the shop's count for the same filter.
  const counts = filterCounts(catalogue);
  const hallCounts: Partial<Record<HallKey, number>> = {};
  for (const hall of HALL_KEYS) {
    const link = HALL_LINKS[hall];
    if (link.kind === "category") hallCounts[hall] = counts.get(link.category);
  }

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <JsonLd
        data={graph(
          businessData({
            locale,
            telephone: contact.whatsapp[0],
            description: t("description"),
          }),
        )}
      />
      <HomeShowroom
        products={showroomProducts(catalogue.products, locale)}
        sets={catalogue.sets.map((set) => ({
          id: set.id,
          slug: set.slug,
          name: set.name[locale],
          priceXaf: set.priceXaf,
          inStock: set.inStock,
          items: set.items.map((item) => ({
            productSlug: item.productSlug,
            name: item.name[locale],
            size: item.size[locale],
            quantity: item.quantity,
          })),
        }))}
        zones={catalogue.zones.map((zone) => ({
          id: zone.id,
          name: zone.name[locale],
          mode: zone.mode,
          feeXaf: zone.feeXaf,
          codAllowed: zone.codAllowed,
        }))}
        hallCounts={hallCounts}
        treatments={<ServiceList services={services} />}
      />
    </main>
  );
}
