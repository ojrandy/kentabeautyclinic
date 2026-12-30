import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { ServiceArt } from "@/components/services/service-art";
import { buttonVariants } from "@/components/ui/button-variants";
import { BookingSteps } from "@/features/services/components/booking-steps";
import { getClinicContact } from "@/lib/clinic/contact";
import { whatsappUrl } from "@/lib/utils/whatsapp";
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
  const [services, contact, t, page] = await Promise.all([
    getServices(),
    getClinicContact(),
    getTranslations({ locale, namespace: "services" }),
    getTranslations({ locale, namespace: "pages.services" }),
  ]);
  return (
    <ServicesPage
      media={
        <ServiceArt
          photo="welcome"
          priority
          sizes="(min-width: 768px) 38rem, 92vw"
          className="aspect-[4/3]"
        />
      }
      actions={
        <a
          href={whatsappUrl(contact.whatsapp[0], t("askMessage"))}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ className: "mt-2 justify-self-start" })}
        >
          <MessageCircle aria-hidden className="size-5" />
          {t("ask")}
        </a>
      }
      steps={<BookingSteps steps={page.raw("steps") as string[]} />}
      categories={<CategoryCards services={services} locale={locale} />}
    />
  );
}
