import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { getCatalogue } from "@/features/catalogue/queries";
import { showroomProducts } from "@/features/showroom/catalogue";
import { HomeShowroom } from "@/features/showroom/components/home-showroom";
import { HALL_KEYS, HALL_LINKS, type HallKey } from "@/features/showroom/halls";
import { TreatmentList } from "@/features/treatments/components/treatment-list";
import { routing } from "@/i18n/routing";

type Props = { params: Promise<{ locale: string }> };

// Prices and stock refresh every five minutes, and at once when the dashboard
// revalidates the catalogue.
export const revalidate = 300;

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const catalogue = await getCatalogue();

  // Each hall's "See all" count is the shop's count for the same filter.
  const counts = new Map(
    catalogue.categories.map((category) => [category.slug, category.count]),
  );
  counts.set("sets", catalogue.sets.length);
  const hallCounts: Partial<Record<HallKey, number>> = {};
  for (const hall of HALL_KEYS) {
    const link = HALL_LINKS[hall];
    if (link.kind === "category") hallCounts[hall] = counts.get(link.category);
  }

  return (
    <main id="main" tabIndex={-1} className="outline-none">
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
        treatments={<TreatmentList />}
      />
    </main>
  );
}
