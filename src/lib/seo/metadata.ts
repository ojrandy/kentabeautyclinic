import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { routing, type Locale } from "@/i18n/routing";

/** Open Graph locale codes. Facebook does not know en_CM or fr_CM. */
const OG_LOCALE: Record<Locale, string> = { en: "en_GB", fr: "fr_FR" };

/** The default share image: the showroom entrance, with the logo. */
export const SHARE_IMAGE = {
  url: "/images/share/showroom.jpg",
  width: 1200,
  height: 630,
} as const;

/** The home page's share image: the hero still. Made by `npm run hero`. */
export const HOME_SHARE_IMAGE = {
  url: "/images/share/home.jpg",
  width: 1200,
  height: 630,
} as const;

export type ShareImage = {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
};

/** `/en/shop`; the home page is `/en`. `path` may carry a query. */
export function localisedPath(locale: Locale, path: string) {
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** The full address of a page, for structured data and the sitemap. */
export function absoluteUrl(locale: Locale, path: string) {
  return new URL(localisedPath(locale, path), siteConfig.url).toString();
}

/** Every language's address of a page, plus English as the default. */
export function languageAlternates(path: string, absolute = false) {
  const to = (locale: Locale) =>
    absolute ? absoluteUrl(locale, path) : localisedPath(locale, path);
  return {
    ...Object.fromEntries(
      routing.locales.map((locale) => [locale, to(locale)]),
    ),
    "x-default": to(routing.defaultLocale),
  } as Record<Locale | "x-default", string>;
}

type PageMetadata = {
  locale: Locale;
  /** The page's path without the locale, such as `/shop/coffee-scrub`. */
  path: string;
  title: string;
  description?: string;
  /** Use the title as is, without " | Kenta Beauty Clinic" after it. */
  absoluteTitle?: boolean;
  /** Defaults to the showroom share image. */
  image?: ShareImage;
  /** Kept out of search results, though its links are followed. */
  noindex?: boolean;
};

/**
 * Title, description, canonical address, language alternates and share card
 * for a public page. Next.js replaces `openGraph` whole rather than merging
 * it with the layout's, so every public page builds its own here.
 */
export function pageMetadata({
  locale,
  path,
  title,
  description,
  absoluteTitle = false,
  image,
  noindex = false,
}: PageMetadata): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} | ${siteConfig.name}`;
  const images = [image ?? { ...SHARE_IMAGE, alt: siteConfig.name }];
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: {
      canonical: localisedPath(locale, path),
      languages: languageAlternates(path),
    },
    openGraph: {
      type: "website",
      siteName: siteConfig.name,
      locale: OG_LOCALE[locale],
      alternateLocale: routing.locales
        .filter((other) => other !== locale)
        .map((other) => OG_LOCALE[other]),
      url: localisedPath(locale, path),
      title: fullTitle,
      description,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images,
    },
    ...(noindex && { robots: { index: false, follow: true } }),
  };
}
