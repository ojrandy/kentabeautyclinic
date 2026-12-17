import { ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import { InfoPage, InfoSection, TextBlock } from "./page-frame";

/**
 * The clinic's services. `treatments` is the treatment list from 3.2, with
 * the same WhatsApp booking as the showroom's treatment suite.
 */
export function ServicesPage({ treatments }: { treatments: ReactNode }) {
  const t = useTranslations("pages.services");
  return (
    <InfoPage eyebrow={t("eyebrow")} title={t("title")} intro={t("intro")}>
      <div className="grid gap-12 md:grid-cols-2 md:gap-10">
        <InfoSection id="services-menu" title={t("menuTitle")}>
          {treatments}
        </InfoSection>
        <InfoSection id="services-how" title={t("howTitle")}>
          <TextBlock list={t.raw("steps") as string[]} numbered />
        </InfoSection>
      </div>
      <InfoSection id="services-products" title={t("productsTitle")}>
        <p>{t("productsText")}</p>
        <Link
          href="/shop"
          className={buttonVariants({
            variant: "secondary",
            className: "justify-self-start",
          })}
        >
          <ShoppingBag aria-hidden className="size-5" />
          {t("shop")}
        </Link>
      </InfoSection>
    </InfoPage>
  );
}
