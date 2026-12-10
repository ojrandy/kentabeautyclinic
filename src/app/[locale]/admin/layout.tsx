import type { Metadata } from "next";
import { Toaster } from "@/components/ui/toast";
import { adminLocale, type AdminPageProps } from "@/features/admin/server/page";

// Every admin page depends on who is signed in. Rendering per request also
// sends Cache-Control: no-store, so no shared cache keeps a copy.
export const dynamic = "force-dynamic";

// next.config.ts sends the same rules as headers, for crawlers that skip HTML.
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default async function AdminLayout({
  children,
  params,
}: AdminPageProps & { children: React.ReactNode }) {
  await adminLocale(params);
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}
