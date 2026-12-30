export const siteConfig = {
  name: "Kenta Beauty Clinic",
  shortName: "KT Beauty Clinic",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  // Printed on every flyer. Used until the owner saves WhatsApp numbers in
  // Settings, which then also give the phone number.
  phone: { display: "+237 675 527 368", e164: "+237675527368" },
  social: {
    facebook: "https://web.facebook.com/Kentabeautyclinic/",
    instagram: "https://www.instagram.com/kentabeautyclinic/",
    tiktok: "https://www.tiktok.com/@kentabeautyclinic",
  },
} as const;

/** The 3D showroom. It was the home page until H.7 (docs/HOME.md). */
export const SHOWROOM_PATH = "/showroom";

// `key` is the label in the `navigation` messages.
export const mainNavigation = [
  { key: "shop", href: "/shop" },
  { key: "services", href: "/services" },
  { key: "showroom", href: "/showroom" },
  { key: "about", href: "/about" },
  { key: "contact", href: "/contact" },
] as const;

// Help pages, linked from the footer and listed in the sitemap. `key` is the
// label in the `navigation` messages.
export const helpNavigation = [
  { key: "delivery", href: "/delivery" },
  { key: "privacy", href: "/privacy" },
  { key: "terms", href: "/terms" },
] as const;

// The date shown on the delivery, privacy and terms pages. Change it whenever
// their words change.
export const policiesUpdated = "2026-12-17";
