import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { getCatalogue } from "@/features/catalogue/server/queries";
import { DeliveryPage } from "@/features/info-pages/components/delivery";
import { routing } from "@/i18n/routing";
import { getClinicContact } from "@/lib/clinic/contact";
import { pageMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ locale: string }> };

// Zones and fees come from the dashboard, cached with the catalogue.
export const revalidate = 300;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "pages.delivery" });
  return pageMetadata({
    locale,
    path: "/delivery",
    title: t("metaTitle"),
    description: t("metaDescription"),
  });
}

export default async function Delivery({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [{ zones }, contact] = await Promise.all([
    getCatalogue(),
    getClinicContact(),
  ]);
  return (
    <DeliveryPage
      zones={zones}
      whatsapp={contact.whatsapp[0]}
      locale={locale}
    />
  );
}
