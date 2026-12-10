import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { CartPageView } from "@/features/cart/components/cart-page-view";
import { routing } from "@/i18n/routing";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "cart" });
  return {
    title: t("title"),
    description: t("metaDescription"),
    robots: { index: false },
  };
}

// The cart is in the visitor's browser, so the page itself is the same for all.
export default async function CartPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <main id="main" tabIndex={-1} className="flex-1 outline-none">
      <CartPageView />
    </main>
  );
}
