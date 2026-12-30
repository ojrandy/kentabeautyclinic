"use client";

import { Clock, MessageCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useWhatsappUrl } from "@/components/layout/clinic-contact";
import { buttonVariants } from "@/components/ui/button-variants";
import { SERVICE_CATEGORIES } from "@/config/services";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { formatXaf } from "@/lib/utils/money";
import type { Service } from "@/types/services";
import { categoryPath } from "../categories";

/**
 * The published services by category, each with "Book on WhatsApp", which
 * opens WhatsApp with the service named in the visitor's language. A service
 * the client has not priced says so instead of showing a price.
 */
export function ServiceList({
  services,
  className,
  linkCategories = false,
}: {
  services: Service[];
  className?: string;
  /** Make each category's heading a link to its page, where there is a list of several. */
  linkCategories?: boolean;
}) {
  const t = useTranslations("services");
  const locale = useLocale() === "fr" ? "fr" : "en";
  const whatsappUrl = useWhatsappUrl();

  if (services.length === 0) {
    return (
      <div className={cn("grid gap-3", className)} data-services="soon">
        <p className="font-display text-xl font-semibold text-forest">
          {t("comingSoon")}
        </p>
        <p>{t("comingSoonText")}</p>
        <a
          href={whatsappUrl(t("askMessage"))}
          target="_blank"
          rel="noreferrer"
          className={cn(buttonVariants(), "justify-self-start")}
        >
          <MessageCircle aria-hidden className="size-5" />
          {t("ask")}
        </a>
      </div>
    );
  }

  const groups = SERVICE_CATEGORIES.flatMap((category) => {
    const items = services.filter((service) => service.category === category);
    return items.length ? [{ category, items }] : [];
  });

  // One category needs no heading of its own; its services move up a level.
  const Name = groups.length > 1 ? "h4" : "h3";

  return (
    <div className={cn("grid gap-8", className)} data-services="menu">
      {groups.map(({ category, items }) => (
        <section
          key={category}
          aria-labelledby={
            groups.length > 1 ? `services-${category}` : undefined
          }
          className="grid content-start gap-3"
          data-service-category={category}
        >
          {groups.length > 1 && (
            <h3
              id={`services-${category}`}
              className="font-display text-lg font-semibold text-forest"
            >
              {linkCategories ? (
                <Link
                  href={categoryPath(category)}
                  className="rounded-control underline-offset-4 hover:underline"
                >
                  {t(`categories.${category}`)}
                </Link>
              ) : (
                t(`categories.${category}`)
              )}
            </h3>
          )}
          <ul className="grid content-start gap-3">
            {items.map((service) => {
              const name = service.name[locale];
              return (
                <li
                  key={service.id}
                  className="grid gap-2 rounded-panel border border-line bg-white p-4"
                  data-service={service.slug}
                >
                  <Name className="font-semibold text-forest">{name}</Name>
                  <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    {service.durationMinutes !== null && (
                      <span className="inline-flex items-center gap-1">
                        <Clock aria-hidden className="size-4" />
                        {t("duration", { minutes: service.durationMinutes })}
                      </span>
                    )}
                    <span className="font-semibold text-ink tabular-nums">
                      {service.priceXaf === null
                        ? t("priceOnRequest")
                        : service.priceFrom
                          ? t("from", {
                              price: formatXaf(service.priceXaf, locale),
                            })
                          : formatXaf(service.priceXaf, locale)}
                    </span>
                  </p>
                  {service.description && (
                    <p className="text-sm">{service.description[locale]}</p>
                  )}
                  <a
                    href={whatsappUrl(t("bookingMessage", { service: name }))}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      buttonVariants({ variant: "secondary", size: "sm" }),
                      "justify-self-start",
                    )}
                  >
                    <MessageCircle aria-hidden className="size-4" />
                    {t("book")}
                    {/* The visible words start the name, so voice control finds it. */}
                    <span className="sr-only">: {name}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
