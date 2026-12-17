import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { SetView } from "@/features/catalogue/components/set-view";
import { getCatalogue } from "@/features/catalogue/server/queries";
import { SETS_FILTER, setPhotos } from "@/features/catalogue/shop";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbData, graph, setData } from "@/lib/seo/structured-data";

type Props = { params: Promise<{ locale: string; slug: string }> };

export const revalidate = 300;

export async function generateStaticParams() {
  const { sets } = await getCatalogue();
  return routing.locales.flatMap((locale) =>
    sets.map((set) => ({ locale, slug: set.slug })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const [catalogue, t] = await Promise.all([
    getCatalogue(),
    getTranslations({ locale, namespace: "shop" }),
  ]);
  const set = catalogue.sets.find((item) => item.slug === slug);
  if (!set) return {};
  const name = set.name[locale];
  const [photo] = setPhotos(catalogue, set);
  return pageMetadata({
    locale,
    path: `/shop/sets/${slug}`,
    title: name,
    description: set.description?.[locale] ?? t("setMeta", { name }),
    image: photo && {
      url: photo.url,
      width: 1200,
      height: 1500,
      alt: photo.alt[locale],
    },
  });
}

export default async function SetPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [catalogue, t] = await Promise.all([
    getCatalogue(),
    getTranslations({ locale, namespace: "shop" }),
  ]);
  const set = catalogue.sets.find((item) => item.slug === slug);
  if (!set) notFound();

  return (
    <main id="main" tabIndex={-1} className="flex-1 outline-none">
      <JsonLd
        data={graph(
          setData(set, locale, setPhotos(catalogue, set)),
          breadcrumbData(
            [
              { name: t("title"), path: "/shop" },
              { name: t("sets"), path: `/shop?category=${SETS_FILTER}` },
              { name: set.name[locale] },
            ],
            locale,
          ),
        )}
      />
      <SetView catalogue={catalogue} set={set} locale={locale} />
    </main>
  );
}
