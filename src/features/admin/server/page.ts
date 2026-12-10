import "server-only";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type Locale } from "@/i18n/routing";

export type AdminPageProps = { params: Promise<{ locale: string }> };

/** Checks the locale and sets it for the request. Returns it. */
export async function adminLocale(
  params: AdminPageProps["params"],
): Promise<Locale> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return locale;
}

/** A page title from the `admin` messages, for example `nav.orders`. */
export async function adminMetadata(
  params: AdminPageProps["params"],
  key: string,
): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "admin" });
  return { title: t(key as Parameters<typeof t>[0]) };
}
