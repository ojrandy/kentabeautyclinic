import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { getCatalogue } from "@/features/catalogue/server/queries";
import { CheckoutForm } from "@/features/checkout/components/checkout-form";
import { getActiveMobileMoney } from "@/features/checkout/server/payment-methods";
import { routing } from "@/i18n/routing";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "checkout" });
  return {
    title: t("title"),
    description: t("metaDescription"),
    robots: { index: false },
  };
}

// Zones and payment methods refresh every five minutes, and at once when the
// dashboard revalidates them. The cart itself is read in the browser.
export const revalidate = 300;

export default async function CheckoutPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("checkout");

  const [catalogue, activeMobileMoney] = await Promise.all([
    getCatalogue(),
    getActiveMobileMoney(),
  ]);

  return (
    <main id="main" tabIndex={-1} className="flex-1 outline-none">
      {/* The bottom padding clears the footer's wave. */}
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 pt-8 pb-20 sm:px-6 lg:px-8 lg:pt-12 lg:pb-28">
        <h1 className="font-display text-3xl font-semibold text-forest md:text-4xl">
          {t("title")}
        </h1>
        <CheckoutForm
          zones={catalogue.zones}
          activeMobileMoney={activeMobileMoney}
        />
      </div>
    </main>
  );
}
