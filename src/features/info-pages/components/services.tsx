import { ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import { InfoPage, InfoSection } from "./page-frame";

/**
 * The services overview. `categories` are the category cards from the
 * services feature, each leading to its page with the services and booking.
 */
export function ServicesPage({
  categories,
  steps,
  media,
  actions,
}: {
  categories: ReactNode;
  steps: ReactNode;
  media: ReactNode;
  actions: ReactNode;
}) {
  const t = useTranslations("pages.services");
  const services = useTranslations("services.page");
  return (
    <InfoPage
      wide
      media={media}
      actions={actions}
      eyebrow={t("eyebrow")}
      title={t("title")}
      intro={t("intro")}
    >
      <InfoSection
        id="services-categories"
        title={services("categoriesTitle")}
        className="max-w-none"
      >
        {categories}
      </InfoSection>
      <InfoSection
        id="services-how"
        title={t("howTitle")}
        className="max-w-none gap-8"
      >
        {steps}
      </InfoSection>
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
