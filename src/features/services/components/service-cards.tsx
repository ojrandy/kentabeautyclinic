"use client";

import { Clock, MessageCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useWhatsappUrl } from "@/components/layout/clinic-contact";
import { buttonVariants } from "@/components/ui/button-variants";
import {
  CLINIC_PHOTOS,
  hasServicePhoto,
  servicePhoto,
} from "@/config/clinic-photos";
import { cn } from "@/lib/utils/cn";
import { formatXaf } from "@/lib/utils/money";
import type { Service } from "@/types/services";
import { ServiceList } from "./service-list";

/**
 * Services as photo cards. Side by side, every card shares its row's grid
 * lines, so photos, names, prices and buttons line up however the text wraps.
 * The service's own photo and description come first; until staff add them, a
 * free photo and a general line stand in.
 */
export function ServiceCards({
  services,
  columns = 2,
}: {
  services: Service[];
  columns?: 2 | 3;
}) {
  const t = useTranslations("services");
  const locale = useLocale() === "fr" ? "fr" : "en";
  const whatsappUrl = useWhatsappUrl();

  if (services.length === 0) return <ServiceList services={[]} />;
  // A lone service fills the row, its photo beside its words.
  const alone = services.length === 1;

  return (
    <ul
      className={cn(
        "grid gap-4 md:gap-6",
        !alone && (columns === 3 ? "md:grid-cols-3" : "md:grid-cols-2"),
      )}
      data-services="menu"
    >
      {services.map((service) => {
        const name = service.name[locale];
        const { slug, category } = service;
        const about =
          service.description?.[locale] ??
          (hasServicePhoto(slug) ? t(`about.${slug}`) : null);
        const src =
          service.photo?.url ??
          (hasServicePhoto(slug)
            ? servicePhoto(slug)
            : CLINIC_PHOTOS[category].src);
        return (
          <li
            key={service.id}
            className={cn(
              "grid grid-cols-[6rem_minmax(0,1fr)] overflow-hidden rounded-panel border border-line bg-white shadow-soft",
              alone
                ? "md:grid-cols-2"
                : "md:row-span-4 md:grid-cols-1 md:grid-rows-subgrid md:gap-y-0",
            )}
            data-service={slug}
          >
            <div
              className={cn(
                "relative min-h-full bg-mint",
                alone ? "md:aspect-[4/3]" : "md:aspect-[4/3] md:min-h-0",
              )}
            >
              <Image
                src={src}
                alt={service.photo?.alt[locale] ?? ""}
                fill
                sizes={
                  columns === 3
                    ? "(min-width: 768px) 26rem, 6rem"
                    : "(min-width: 768px) 40rem, 6rem"
                }
                className="object-cover"
              />
            </div>
            <div
              className={cn(
                "grid content-center gap-3 p-4 md:p-6",
                !alone &&
                  "md:row-span-3 md:grid-rows-subgrid md:content-stretch",
              )}
            >
              <h3 className="font-display text-lg font-semibold text-balance text-forest md:text-xl">
                {name}
              </h3>
              <p className="text-pretty">{about}</p>
              <div className="grid content-start justify-items-start gap-3">
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                  <span className="font-semibold text-ink tabular-nums">
                    {service.priceXaf === null
                      ? t("priceOnRequest")
                      : service.priceFrom
                        ? t("from", {
                            price: formatXaf(service.priceXaf, locale),
                          })
                        : formatXaf(service.priceXaf, locale)}
                  </span>
                  {service.durationMinutes !== null && (
                    <span className="inline-flex items-center gap-1">
                      <Clock aria-hidden className="size-4" />
                      {t("duration", { minutes: service.durationMinutes })}
                    </span>
                  )}
                </p>
                <a
                  href={whatsappUrl(t("bookingMessage", { service: name }))}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({
                    variant: "secondary",
                    size: "sm",
                  })}
                >
                  <MessageCircle aria-hidden className="size-4" />
                  {t("book")}
                  {/* The visible words start the name, so voice control finds it. */}
                  <span className="sr-only">: {name}</span>
                </a>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
