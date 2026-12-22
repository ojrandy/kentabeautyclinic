import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Product photos are served from the public bucket in Supabase Storage.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  images: {
    remotePatterns: supabaseUrl
      ? [
          new URL(
            `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/product-images/**`,
          ),
        ]
      : [],
  },
  // A private order link must not leak through referrers or search engines.
  // The page is dynamic, so Next.js already sends Cache-Control: no-store.
  async headers() {
    return [
      {
        source: "/:locale(en|fr)/order/:token",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
      // The dashboard stays out of search engines, and its set-password
      // links carry a token in the address.
      {
        source: "/:locale(en|fr)/admin/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
    ];
  },
  // Hostinger's build servers block loopback TCP, which Turbopack's default
  // child-process loader runtime needs (Tailwind failed with ECONNREFUSED).
  experimental: {
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
