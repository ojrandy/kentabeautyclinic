import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { RenderReview } from "@/features/showroom/components/render-review";
import { measureBudgets, type Shape } from "@/features/showroom/renders";
import { routing } from "@/i18n/routing";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ shape?: string }>;
};

export const metadata: Metadata = {
  title: "Showroom renders",
  robots: { index: false, follow: false },
};

// Development only, like the design system page. Sizes are read from the
// files themselves, so the page shows what a visitor would download.
export default async function ShowroomReviewPage({
  params,
  searchParams,
}: Props) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const { shape: requested } = await searchParams;
  const shape: Shape = requested === "portrait" ? "portrait" : "landscape";

  const bytes = (url: string) => statSync(join("public", url)).size;
  const models = "public/models/products";
  const largestModel = Math.max(
    ...readdirSync(models)
      .filter((file) => file.endsWith(".glb"))
      .map((file) => statSync(join(models, file)).size),
  );

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <RenderReview
        shape={shape}
        budgets={measureBudgets(bytes, largestModel)}
      />
    </main>
  );
}
