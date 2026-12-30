import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import { SectionHeading } from "./section-heading";

/**
 * A few products and the sets, as the shop's own cards (passed in by the
 * route, from the catalogue feature), with live prices and quick add.
 */
export function ShopPicks({
  products,
  sets,
}: {
  products: ReactNode;
  sets: ReactNode;
}) {
  const t = useTranslations("home.picks");
  return (
    <section
      aria-labelledby="picks-title"
      className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 md:py-28 lg:px-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionHeading
          id="picks-title"
          eyebrow={t("eyebrow")}
          title={t("title")}
        >
          <p>{t("intro")}</p>
        </SectionHeading>
        <Link href="/shop" className={buttonVariants({ variant: "secondary" })}>
          {t("all")}
          <ArrowRight aria-hidden className="size-5" />
        </Link>
      </div>
      <ul
        className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 lg:gap-x-6"
        data-reveal
      >
        {products}
      </ul>
      {sets && (
        <div className="grid gap-6">
          <h3 className="font-display text-2xl font-semibold text-forest">
            {t("setsTitle")}
          </h3>
          <ul
            className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 lg:gap-x-6"
            data-reveal
          >
            {sets}
          </ul>
        </div>
      )}
    </section>
  );
}
