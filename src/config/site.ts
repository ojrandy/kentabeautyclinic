export const siteConfig = {
  name: "Kenta Beauty Clinic",
  shortName: "KT Beauty Clinic",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  // Printed on every flyer. Dashboard settings replace it in Prompt 4.4.
  phone: { display: "+237 675 527 368", e164: "+237675527368" },
  social: {
    facebook: "https://web.facebook.com/Kentabeautyclinic/",
    instagram: "https://www.instagram.com/kentabeautyclinic/",
    tiktok: "https://www.tiktok.com/@kentabeautyclinic",
  },
} as const;

// `key` is the label in the `navigation` messages.
export const mainNavigation = [
  { key: "shop", href: "/shop" },
  { key: "services", href: "/services" },
  { key: "about", href: "/about" },
  { key: "contact", href: "/contact" },
] as const;
