import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { SHOWROOM_PATH } from "@/config/site";
import { ProductCard } from "@/features/catalogue/components/product-card";
import { SetCard } from "@/features/catalogue/components/set-card";
import { getCatalogue } from "@/features/catalogue/server/queries";
import { setPhotos } from "@/features/catalogue/shop";
import { HomePage } from "@/features/home/components/home-page";
import type { Question } from "@/features/home/components/questions";
import { homePicks, homeSets } from "@/features/home/picks";
import { ServiceList } from "@/features/services/components/service-list";
import { getServices } from "@/features/services/server/queries";
import { HALL_KEYS } from "@/features/showroom/halls";
import { routing } from "@/i18n/routing";
import { getClinicContact } from "@/lib/clinic/contact";
import { HOME_SHARE_IMAGE, pageMetadata } from "@/lib/seo/metadata";
import {
  businessData,
  faqData,
  graph,
  websiteData,
} from "@/lib/seo/structured-data";
import { formatXaf } from "@/lib/utils/money";
import { whatsappUrl } from "@/lib/utils/whatsapp";

type Props = { params: Promise<{ locale: string }> };

export const revalidate = 300;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "home.meta" });
  return pageMetadata({
    locale,
    path: "/",
    title: t("title"),
    description: t("description"),
    absoluteTitle: true,
    image: { ...HOME_SHARE_IMAGE, alt: t("title") },
  });
}

export default async function Home({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [catalogue, services, contact, t, halls, meta] = await Promise.all([
    getCatalogue(),
    getServices(),
    getClinicContact(),
    getTranslations({ locale, namespace: "home" }),
    getTranslations({ locale, namespace: "halls" }),
    getTranslations({ locale, namespace: "meta" }),
  ]);
  const phone = contact.whatsapp[0];
  const picks = homePicks(catalogue.products);
  const sets = homeSets(catalogue.sets);
  const glowOil = catalogue.products.find((p) => p.slug === "radiant-glow-oil");
  const skincarePhoto = glowOil?.images[0] ?? picks[0]?.images[0] ?? null;
  const zone = catalogue.zones.find(
    (z) => z.mode === "fixed" && z.feeXaf !== null && z.codAllowed,
  );

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <JsonLd
        data={graph(
          websiteData(locale),
          businessData({
            locale,
            telephone: phone,
            description: meta("description"),
          }),
          faqData(t.raw("questions.items") as Question[]),
        )}
      />
      <HomePage
        locale={locale}
        bookUrl={whatsappUrl(phone, t("hero.bookMessage"))}
        visitUrl={whatsappUrl(phone, t("visit.askMessage"))}
        phone={phone}
        showroomHref={SHOWROOM_PATH}
        services={services}
        serviceMenu={
          <ServiceList
            services={services}
            className="md:grid-cols-2 md:gap-x-6"
            linkCategories
          />
        }
        products={picks.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            locale={locale}
            headingLevel={3}
          />
        ))}
        sets={
          sets.length
            ? sets.map((set) => (
                <SetCard
                  key={set.id}
                  set={set}
                  photos={setPhotos(catalogue, set)}
                  locale={locale}
                  headingLevel={3}
                />
              ))
            : null
        }
        skincarePhoto={skincarePhoto}
        halls={HALL_KEYS.map((key) => halls(`${key}.name`))}
        delivery={
          zone && zone.feeXaf !== null
            ? { zone: zone.name[locale], fee: formatXaf(zone.feeXaf, locale) }
            : null
        }
      />
    </main>
  );
}
