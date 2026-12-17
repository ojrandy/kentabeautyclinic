import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

/**
 * Search engines may read the public site. Private order links, the cart,
 * checkout, the dashboard and the development pages stay out (they also send
 * noindex). Preview deployments share the database and are kept out whole.
 */
export default function robots(): MetadataRoute.Robots {
  const preview =
    process.env.VERCEL_ENV !== undefined &&
    process.env.VERCEL_ENV !== "production";
  if (preview) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/*/admin",
        "/*/order/",
        "/*/cart",
        "/*/checkout",
        "/*/design-system",
        "/*/showroom-review",
      ],
    },
    sitemap: new URL("/sitemap.xml", siteConfig.url).toString(),
  };
}
