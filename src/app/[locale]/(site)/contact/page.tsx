import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { ContactPage } from "@/features/info-pages/components/contact";
import { routing } from "@/i18n/routing";
import { getClinicContact } from "@/lib/clinic/contact";
import { pageMetadata } from "@/lib/seo/metadata";
import { businessData, graph } from "@/lib/seo/structured-data";

type Props = { params: Promise<{ locale: string }> };

// The WhatsApp numbers come from the dashboard's settings.
export const revalidate = 300;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "pages.contact" });
  return pageMetadata({
    locale,
    path: "/contact",
    title: t("metaTitle"),
    description: t("metaDescription"),
  });
}

export default async function Contact({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [contact, t] = await Promise.all([
    getClinicContact(),
    getTranslations({ locale, namespace: "meta" }),
  ]);
  return (
    <>
      <JsonLd
        data={graph(
          businessData({
            locale,
            telephone: contact.whatsapp[0],
            description: t("description"),
          }),
        )}
      />
      <ContactPage whatsapp={contact.whatsapp} />
    </>
  );
}
