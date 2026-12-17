import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { policiesUpdated } from "@/config/site";
import type { Locale } from "@/i18n/routing";
import { formatXaf } from "@/lib/utils/money";
import { whatsappUrl } from "@/lib/utils/whatsapp";
import type { DeliveryZone } from "@/types/catalogue";
import { InfoPage, InfoSection, TextBlock, UpdatedOn } from "./page-frame";

/**
 * Delivery areas and fees from the dashboard, how to pay, and the returns
 * policy. Cancellations, returns and refunds are proposals until the client
 * confirms them (CONTENT, "Policies the client must confirm").
 */
export function DeliveryPage({
  zones,
  whatsapp,
  locale,
}: {
  zones: DeliveryZone[];
  whatsapp: string;
  locale: Locale;
}) {
  const t = useTranslations("pages.delivery");
  const footer = useTranslations("footer");
  const list = (key: "how" | "pay" | "cancel" | "returns") =>
    t.raw(key) as string[];

  return (
    <InfoPage
      eyebrow={t("eyebrow")}
      title={t("title")}
      intro={t("intro")}
      meta={<UpdatedOn date={policiesUpdated} locale={locale} />}
    >
      <InfoSection id="delivery-zones" title={t("zonesTitle")}>
        {zones.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-2">
            {zones.map((zone) => (
              <li
                key={zone.id}
                className="grid gap-2 rounded-panel border border-line bg-white p-4"
              >
                <h3 className="font-semibold text-forest">
                  {zone.name[locale]}
                </h3>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-muted">{t("fee")}</dt>
                  <dd className="font-semibold tabular-nums">
                    {zone.mode === "fixed" && zone.feeXaf !== null
                      ? formatXaf(zone.feeXaf, locale)
                      : t("quoted")}
                  </dd>
                  <dt className="text-muted">{t("cod")}</dt>
                  <dd>{zone.codAllowed ? t("codYes") : t("codNo")}</dd>
                </dl>
              </li>
            ))}
          </ul>
        )}
        <p>{t("zonesNote")}</p>
      </InfoSection>

      <InfoSection id="delivery-how" title={t("howTitle")}>
        <TextBlock list={list("how")} />
      </InfoSection>

      <InfoSection id="delivery-pay" title={t("payTitle")}>
        <TextBlock list={list("pay")} />
      </InfoSection>

      <InfoSection id="delivery-cancel" title={t("cancelTitle")}>
        <TextBlock body={list("cancel")} />
      </InfoSection>

      <InfoSection id="delivery-returns" title={t("returnsTitle")}>
        <TextBlock list={list("returns")} />
      </InfoSection>

      <div className="flex flex-wrap items-center gap-4 rounded-panel bg-mint p-5">
        <p className="font-semibold text-forest">{t("questions")}</p>
        <a
          href={whatsappUrl(whatsapp, t("whatsappOrder"))}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants()}
        >
          <MessageCircle aria-hidden className="size-5" />
          {footer("whatsapp")}
          <span className="sr-only">({footer("newTab")})</span>
        </a>
      </div>
    </InfoPage>
  );
}
