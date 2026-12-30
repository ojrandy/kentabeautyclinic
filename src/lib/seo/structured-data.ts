import type {
  BreadcrumbList,
  FAQPage,
  Graph,
  HealthAndBeautyBusiness,
  Offer,
  Product,
  Thing,
  WebSite,
} from "schema-dts";
import { siteConfig } from "@/config/site";
import type { Locale } from "@/i18n/routing";
import type {
  CatalogueImage,
  CatalogueProduct,
  CatalogueSet,
} from "@/types/catalogue";
import { absoluteUrl, SHARE_IMAGE } from "./metadata";

// Structured data for search engines. Rule (CONTENT): state only what the
// page itself shows. No ratings, reviews, shipping or return details.

const BUSINESS_ID = new URL("/#business", siteConfig.url).toString();
const WEBSITE_ID = new URL("/#website", siteConfig.url).toString();
const BRAND_NAME = siteConfig.name;

const site = (path: string) => new URL(path, siteConfig.url).toString();

/** One `<script type="application/ld+json">` holding several items. */
export function graph(...items: (Thing | null)[]): Graph {
  return {
    "@context": "https://schema.org",
    "@graph": items.filter((item): item is Thing => item !== null),
  };
}

/**
 * The clinic, as the footer shows it on every page: name, phone, Buea and
 * the social pages. No street address or opening hours until the client
 * gives them (CONTENT, policies to confirm).
 */
export function businessData({
  locale,
  telephone,
  description,
}: {
  locale: Locale;
  /** E.164, the first WhatsApp number from the dashboard. */
  telephone: string;
  description: string;
}): HealthAndBeautyBusiness {
  return {
    "@type": "HealthAndBeautyBusiness",
    "@id": BUSINESS_ID,
    name: siteConfig.name,
    alternateName: siteConfig.shortName,
    description,
    url: absoluteUrl(locale, "/"),
    logo: site("/images/icons/icon-512.png"),
    image: site(SHARE_IMAGE.url),
    telephone,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Buea",
      addressCountry: "CM",
    },
    sameAs: Object.values(siteConfig.social),
  };
}

export function websiteData(locale: Locale): WebSite {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: siteConfig.name,
    alternateName: siteConfig.shortName,
    url: absoluteUrl(locale, "/"),
    inLanguage: locale,
    publisher: { "@id": BUSINESS_ID },
  };
}

function offer({
  name,
  priceXaf,
  inStock,
  url,
}: {
  name?: string;
  priceXaf: number;
  inStock: boolean;
  url: string;
}): Offer {
  return {
    "@type": "Offer",
    ...(name && { name }),
    price: priceXaf,
    priceCurrency: "XAF",
    availability: inStock
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock",
    url,
  };
}

const imageUrls = (images: CatalogueImage[]) => images.map(({ url }) => url);

/**
 * A product with one offer per priced size, as its page lists them. Null
 * when no size has a price, since search engines then want ratings instead.
 */
export function productData(
  product: CatalogueProduct,
  locale: Locale,
  category?: string,
): Product | null {
  const url = absoluteUrl(locale, `/shop/${product.slug}`);
  const offers = product.variants.flatMap((variant) =>
    variant.priceXaf === null
      ? []
      : [
          offer({
            name: variant.size[locale],
            priceXaf: variant.priceXaf,
            inStock: variant.inStock,
            url,
          }),
        ],
  );
  if (offers.length === 0) return null;
  return {
    "@type": "Product",
    "@id": `${url}#product`,
    name: product.name[locale],
    ...(product.description && { description: product.description[locale] }),
    ...(product.images.length > 0 && { image: imageUrls(product.images) }),
    ...(category && { category }),
    brand: { "@type": "Brand", name: BRAND_NAME },
    offers,
  };
}

/** A set is sold as one product. Its photos are those of what is inside. */
export function setData(
  set: CatalogueSet,
  locale: Locale,
  images: CatalogueImage[],
): Product {
  const url = absoluteUrl(locale, `/shop/sets/${set.slug}`);
  return {
    "@type": "Product",
    "@id": `${url}#product`,
    name: set.name[locale],
    ...(set.description && { description: set.description[locale] }),
    ...(images.length > 0 && { image: imageUrls(images) }),
    brand: { "@type": "Brand", name: BRAND_NAME },
    offers: offer({
      priceXaf: set.priceXaf,
      inStock: set.inStock,
      url,
    }),
  };
}

export type BreadcrumbStep = {
  name: string;
  /** Path without the locale. The last step, the page itself, has none. */
  path?: string;
};

/** The same steps as the breadcrumb shown on the page. */
export function breadcrumbData(
  steps: BreadcrumbStep[],
  locale: Locale,
): BreadcrumbList {
  return {
    "@type": "BreadcrumbList",
    itemListElement: steps.map((step, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: step.name,
      ...(step.path && { item: absoluteUrl(locale, step.path) }),
    })),
  };
}

/** The questions and answers exactly as the page shows them. */
export function faqData(items: { q: string; a: string }[]): FAQPage {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}
