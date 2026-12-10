import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { SETS_FILTER } from "@/features/catalogue/shop";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

type Props = { params: Promise<{ locale: string }> };

/** The sets are a filter of the shop; this address leads there. */
export default async function SetsPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  redirect({
    href: { pathname: "/shop", query: { category: SETS_FILTER } },
    locale,
  });
}
