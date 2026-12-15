"use client";

import { MessageCircle, ShoppingBag, Truck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import { formatXaf } from "@/lib/utils/money";
import { useWhatsappUrl } from "@/components/layout/clinic-contact";
import type { AddToCart, LocalisedSet } from "../types";
import { SetCards, StoryContent, type LocalisedZone } from "./hall-content";

type Props = {
  sets: LocalisedSet[];
  zones: LocalisedZone[];
  treatments: ReactNode;
  onAddToCart: AddToCart;
};

/**
 * The page after the tour: the story, the four sets, treatments, delivery and
 * WhatsApp. The row of figures waits for the client's numbers (CONTENT
 * question 14), so it is left out.
 */
export function Editorial({ sets, zones, treatments, onAddToCart }: Props) {
  const t = useTranslations("editorial");
  const content = useTranslations("hallContent");
  const whatsappUrl = useWhatsappUrl();
  const locale = useLocale() === "fr" ? "fr" : "en";
  const cashZone = zones.find(
    (zone) => zone.mode === "fixed" && zone.feeXaf !== null && zone.codAllowed,
  );
  const quoted = zones.filter((zone) => zone.mode === "quote");

  return (
    <div
      data-editorial
      className="bg-paper text-ink [&_section]:scroll-mt-24"
      aria-labelledby="editorial-title"
    >
      <div className="mx-auto grid max-w-6xl gap-16 px-4 py-16 sm:px-6 md:py-24 lg:px-8">
        <section className="grid gap-6 md:grid-cols-[1fr_1.2fr] md:items-start">
          <div className="grid gap-3">
            <p className="text-sm font-semibold tracking-wide text-leaf uppercase">
              {t("storyTitle")}
            </p>
            <h2
              id="editorial-title"
              className="font-display text-3xl leading-tight font-semibold text-balance text-forest md:text-5xl"
            >
              {t("title")}
            </h2>
          </div>
          <div className="text-lg">
            <StoryContent withVideos={false} />
          </div>
        </section>

        <section aria-labelledby="editorial-sets" className="grid gap-6">
          <div className="grid max-w-2xl gap-2">
            <h2
              id="editorial-sets"
              className="font-display text-3xl font-semibold text-forest md:text-4xl"
            >
              {t("setsTitle")}
            </h2>
            <p className="text-muted">{t("setsIntro")}</p>
          </div>
          <SetCards sets={sets} onAddToCart={onAddToCart} large />
        </section>

        <div className="grid gap-10 md:grid-cols-2">
          <section
            aria-labelledby="editorial-treatments"
            className="grid content-start gap-4"
          >
            <h2
              id="editorial-treatments"
              className="font-display text-3xl font-semibold text-forest"
            >
              {t("treatmentsTitle")}
            </h2>
            {treatments}
          </section>

          <section
            aria-labelledby="editorial-delivery"
            className="grid content-start gap-4"
          >
            <h2
              id="editorial-delivery"
              className="font-display text-3xl font-semibold text-forest"
            >
              {t("deliveryTitle")}
            </h2>
            <ul className="grid gap-2">
              {cashZone && cashZone.feeXaf !== null && (
                <li className="flex gap-3">
                  <Truck
                    aria-hidden
                    className="mt-0.5 size-5 shrink-0 text-leaf"
                  />
                  {t("deliveryBuea", {
                    zone: cashZone.name,
                    fee: formatXaf(cashZone.feeXaf, locale),
                  })}
                </li>
              )}
              {quoted.length > 0 && (
                <li className="flex gap-3">
                  <Truck
                    aria-hidden
                    className="mt-0.5 size-5 shrink-0 text-leaf"
                  />
                  {t("deliveryQuoted")}
                </li>
              )}
            </ul>
            <div className="mt-2 grid gap-3 rounded-panel bg-forest p-5 text-paper">
              <h3 className="font-display text-xl font-semibold">
                {t("whatsappTitle")}
              </h3>
              <p className="text-paper/90">{t("whatsappText")}</p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={whatsappUrl(content("counter.orderMessage"))}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ variant: "accent" })}
                >
                  <MessageCircle aria-hidden className="size-5" />
                  {content("whatsapp")}
                </a>
                <Link
                  href="/shop"
                  className={buttonVariants({ variant: "ghost" })}
                >
                  <ShoppingBag aria-hidden className="size-5" />
                  {content("shop")}
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
