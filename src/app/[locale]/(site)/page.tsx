import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { siteConfig } from "@/config/site";
import { routing } from "@/i18n/routing";

type Props = { params: Promise<{ locale: string }> };

// Placeholder. The showroom replaces this in Prompt 1.5.
export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("home");

  return (
    <main
      id="main"
      tabIndex={-1}
      data-surface="dark"
      className="grid min-h-[70dvh] flex-1 place-items-center bg-forest px-6 py-20 text-center text-paper outline-none"
    >
      <div>
        <h1 className="font-display text-4xl font-semibold text-lime md:text-6xl">
          {siteConfig.name}
        </h1>
        <p className="mt-4 text-lg">{t("placeholder")}</p>
      </div>
    </main>
  );
}
