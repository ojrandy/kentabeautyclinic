import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { HomeShowroom } from "@/features/showroom/components/home-showroom";
import { localiseProduct } from "@/features/showroom/localise";
import { sampleProducts } from "@/features/showroom/sample-products";
import { routing } from "@/i18n/routing";

type Props = { params: Promise<{ locale: string }> };

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <HomeShowroom
        products={sampleProducts.map((product) =>
          localiseProduct(product, locale),
        )}
      />
    </main>
  );
}
