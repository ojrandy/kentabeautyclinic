import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { OrderView } from "@/features/orders/components/order-view";
import { getOrderByToken } from "@/features/orders/server/queries";
import { routing } from "@/i18n/routing";

type Props = { params: Promise<{ locale: string; token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "order" });
  // The link is the key to the order: never index it or pass it on.
  return {
    title: t("metaTitle"),
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

// Every visit reads the order afresh; a cached copy could show an old status.
export const dynamic = "force-dynamic";

export default async function OrderPage({ params }: Props) {
  const { locale, token } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const order = await getOrderByToken(token);
  if (!order) notFound();

  return (
    <main id="main" tabIndex={-1} className="flex-1 outline-none">
      <OrderView order={order} locale={locale} />
    </main>
  );
}
