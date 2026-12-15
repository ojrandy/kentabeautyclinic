"use client";

import { Clock, MessageCircle } from "lucide-react";
import { useLocale, useMessages, useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { treatments, type Treatment } from "@/config/treatments";
import { cn } from "@/lib/utils/cn";
import { formatXaf } from "@/lib/utils/money";
import { useWhatsappUrl } from "@/components/layout/clinic-contact";

type Words = { name: string; description: string };

/** A treatment's name and description, from `treatments.items.<key>`. */
function useTreatmentWords() {
  const messages = useMessages() as {
    treatments?: { items?: Record<string, Words> };
  };
  return (treatment: Treatment) => messages.treatments?.items?.[treatment.key];
}

/**
 * The treatments, each with "Request a booking", which opens WhatsApp with the
 * treatment named in the visitor's language. Until the client sends the list,
 * "Treatments coming soon" and a WhatsApp link.
 */
export function TreatmentList({ className }: { className?: string }) {
  const t = useTranslations("hallContent");
  const locale = useLocale() === "fr" ? "fr" : "en";
  const wordsFor = useTreatmentWords();
  const whatsappUrl = useWhatsappUrl();
  const shown = treatments.flatMap((treatment) => {
    const words = wordsFor(treatment);
    return words ? [{ treatment, words }] : [];
  });

  if (shown.length === 0) {
    return (
      <div className={cn("grid gap-3", className)} data-treatments="soon">
        <p className="font-display text-xl font-semibold text-forest">
          {t("treatments.comingSoon")}
        </p>
        <p>{t("treatments.comingSoonText")}</p>
        <a
          href={whatsappUrl(t("treatments.askMessage"))}
          target="_blank"
          rel="noreferrer"
          className={cn(buttonVariants(), "justify-self-start")}
        >
          <MessageCircle aria-hidden className="size-5" />
          {t("whatsapp")}
        </a>
      </div>
    );
  }

  return (
    <ul className={cn("grid gap-3", className)}>
      {shown.map(({ treatment, words }) => (
        <li
          key={treatment.key}
          className="grid gap-2 rounded-panel border border-line bg-white p-4"
        >
          <h3 className="font-semibold text-forest">{words.name}</h3>
          <p className="flex flex-wrap gap-x-4 text-sm text-muted">
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden className="size-4" />
              {t("treatments.duration", {
                minutes: treatment.durationMinutes,
              })}
            </span>
            <span className="font-semibold text-ink tabular-nums">
              {formatXaf(treatment.priceXaf, locale)}
            </span>
          </p>
          <p className="text-sm">{words.description}</p>
          <a
            href={whatsappUrl(
              t("treatments.bookingMessage", { treatment: words.name }),
            )}
            target="_blank"
            rel="noreferrer"
            className={cn(
              buttonVariants({ variant: "secondary", size: "sm" }),
              "justify-self-start",
            )}
          >
            <MessageCircle aria-hidden className="size-4" />
            {t("treatments.request")}
          </a>
        </li>
      ))}
    </ul>
  );
}
