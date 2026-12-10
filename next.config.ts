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
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
