import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ServicesPage } from "@/features/info-pages/components/services";
import { CategoryCards } from "@/features/services/components/category-cards";
import { getServices } from "@/features/services/server/queries";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ locale: string }> };

// Services refresh every five minutes, and at once when the dashboard saves one.
export const revalidate = 300;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "pages.services" });
  return pageMetadata({
    locale,
    path: "/services",
    title: t("metaTitle"),
    description: t("metaDescription"),
  });
}

export default async function Services({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <ServicesPage
      categories={
        <CategoryCards services={await getServices()} locale={locale} />
      }
    />
  );
}
