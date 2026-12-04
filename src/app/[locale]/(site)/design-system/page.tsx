import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Specimens } from "./specimens";

type Props = { params: Promise<{ locale: string }> };

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

// Development only. Its labels are for developers, so they are not translated.
export default async function DesignSystemPage({ params }: Props) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return <Specimens />;
}
