import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ProductView } from "@/features/catalogue/components/product-view";
import { getCatalogue } from "@/features/catalogue/server/queries";
import { routing } from "@/i18n/routing";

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
  const product = (await getCatalogue()).products.find((p) => p.slug === slug);
  if (!product) return {};
  return {
    title: product.name[locale],
    description: product.description?.[locale],
  };
}

export default async function ProductPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const catalogue = await getCatalogue();
  const product = catalogue.products.find((item) => item.slug === slug);
  if (!product) notFound();

  return (
    <main id="main" tabIndex={-1} className="flex-1 outline-none">
      <ProductView catalogue={catalogue} product={product} locale={locale} />
    </main>
  );
}
