import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "fr"],
  defaultLocale: "en",
  localePrefix: "always",
  // Each page declares its own canonical and language alternates in its
  // metadata (lib/seo). The middleware's Link header would add a second,
  // different set, on 404s too.
  alternateLinks: false,
});

export type Locale = (typeof routing.locales)[number];
