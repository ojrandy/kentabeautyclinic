import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { SetView } from "@/features/catalogue/components/set-view";
import { getCatalogue } from "@/features/catalogue/server/queries";
import { routing } from "@/i18n/routing";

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
  const set = (await getCatalogue()).sets.find((item) => item.slug === slug);
  if (!set) return {};
  return { title: set.name[locale], description: set.description?.[locale] };
}

export default async function SetPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const catalogue = await getCatalogue();
  const set = catalogue.sets.find((item) => item.slug === slug);
  if (!set) notFound();

  return (
    <main id="main" tabIndex={-1} className="flex-1 outline-none">
      <SetView catalogue={catalogue} set={set} locale={locale} />
    </main>
  );
}
