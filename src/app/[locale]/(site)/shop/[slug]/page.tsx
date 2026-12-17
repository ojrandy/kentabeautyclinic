import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { ProductView } from "@/features/catalogue/components/product-view";
import { getCatalogue } from "@/features/catalogue/server/queries";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbData, graph, productData } from "@/lib/seo/structured-data";

type Props = { params: Promise<{ locale: string; slug: string }> };

// Built ahead and refreshed like the catalogue. Products added later render on
// their first visit; draft and archived ones are not in the catalogue at all.
export const revalidate = 300;

export async function generateStaticParams() {
  const { products } = await getCatalogue();
  return routing.locales.flatMap((locale) =>
    products.map((product) => ({ locale, slug: product.slug })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const [catalogue, t] = await Promise.all([
    getCatalogue(),
    getTranslations({ locale, namespace: "shop" }),
  ]);
  const product = catalogue.products.find((p) => p.slug === slug);
  if (!product) return {};
  const name = product.name[locale];
  const [photo] = product.images;
  return pageMetadata({
    locale,
    path: `/shop/${slug}`,
    title: name,
    description: product.description?.[locale] ?? t("productMeta", { name }),
    image: photo && {
      url: photo.url,
      width: 1200,
      height: 1500,
      alt: photo.alt[locale],
    },
  });
}

export default async function ProductPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [catalogue, t] = await Promise.all([
    getCatalogue(),
    getTranslations({ locale, namespace: "shop" }),
  ]);
  const product = catalogue.products.find((item) => item.slug === slug);
  if (!product) notFound();
  const category = catalogue.categories.find(
    (item) => item.slug === product.category,
  );

  return (
    <main id="main" tabIndex={-1} className="flex-1 outline-none">
      <JsonLd
        data={graph(
          productData(product, locale, category?.name[locale]),
          breadcrumbData(
            [
              { name: t("title"), path: "/shop" },
              ...(category
                ? [
                    {
                      name: category.name[locale],
                      path: `/shop?category=${category.slug}`,
                    },
                  ]
                : []),
              { name: product.name[locale] },
            ],
            locale,
          ),
        )}
      />
      <ProductView catalogue={catalogue} product={product} locale={locale} />
    </main>
  );
}
