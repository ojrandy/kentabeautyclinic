import type { Metadata } from "next";
import { Montserrat, Montserrat_Alternates } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { siteConfig } from "@/config/site";
import { routing } from "@/i18n/routing";
import { SHARE_IMAGE } from "@/lib/seo/metadata";
import "../globals.css";

// `subsets` lists the files that are preloaded. English and French need only
// latin (é, ç and œ included). Latin-ext is still declared with its unicode
// range, so the browser fetches it only for a name that uses it.
const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
});

// Every display heading is semibold. Each extra weight was two more font
// files competing with the first paint on a phone.
const montserratAlternates = Montserrat_Alternates({
  subsets: ["latin"],
  weight: "600",
  variable: "--font-montserrat-alternates",
});

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: Omit<Props, "children">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "meta" });
  // Public pages replace the share card with their own (lib/seo); this one is
  // for the pages that have none, such as the cart.
  return {
    metadataBase: new URL(siteConfig.url),
    applicationName: siteConfig.name,
    title: { default: t("title"), template: `%s | ${siteConfig.name}` },
    description: t("description"),
    openGraph: {
      type: "website",
      siteName: siteConfig.name,
      images: [{ ...SHARE_IMAGE, alt: siteConfig.name }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html
      lang={locale}
      className={`${montserrat.variable} ${montserratAlternates.variable}`}
    >
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
