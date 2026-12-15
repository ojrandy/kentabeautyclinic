"use client";

import { MessageCircle, Phone, ShoppingBag } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { AddedNote } from "@/components/catalogue/added-note";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Sheet } from "@/components/ui/sheet";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { formatXaf } from "@/lib/utils/money";
import {
  useClinicContact,
  useWhatsappUrl,
} from "@/components/layout/clinic-contact";
import { formatPhone } from "@/lib/utils/phone";
import type { AddOutcome, AddToCart, LocalisedSet } from "../types";

/** A delivery zone in the visitor's language. */
export type LocalisedZone = {
  id: string;
  name: string;
  mode: "fixed" | "quote";
  feeXaf: number | null;
  codAllowed: boolean;
};

/** Halls whose content is a panel rather than products on shelves. */
export const CONTENT_HALLS = [
  "routine-table",
  "treatments",
  "lounge",
  "counter",
] as const;
export type ContentHall = (typeof CONTENT_HALLS)[number];

export const isContentHall = (hall: string): hall is ContentHall =>
  (CONTENT_HALLS as readonly string[]).includes(hall);

const OPEN_LABEL = {
  "routine-table": "sets.open",
  treatments: "treatments.open",
  lounge: "lounge.open",
  counter: "counter.open",
} as const;

const TITLE = {
  "routine-table": "sets.title",
  treatments: "treatments.title",
  lounge: "lounge.title",
  counter: "counter.title",
} as const;

export function useContentLabel() {
  const t = useTranslations("hallContent");
  return (hall: ContentHall) => t(OPEN_LABEL[hall]);
}

/** The four sets as glass cards: contents, price and one-tap add. */
export function SetCards({
  sets,
  onAddToCart,
  large = false,
}: {
  sets: LocalisedSet[];
  onAddToCart: AddToCart;
  large?: boolean;
}) {
  const t = useTranslations("hallContent");
  const showroom = useTranslations("showroom");
  const locale = useLocale() === "fr" ? "fr" : "en";
  const [added, setAdded] = useState<{ id: string; outcome: AddOutcome }>();
  return (
    <ul className={cn("grid gap-4", large && "sm:grid-cols-2 xl:grid-cols-4")}>
      {sets.map((set) => (
        <li
          key={set.id}
          data-set={set.slug}
          className={cn(
            "flex flex-col gap-3 rounded-panel border border-line bg-white p-4 shadow-soft",
            large && "p-5",
          )}
        >
          <div
            className={cn(
              "flex gap-3",
              large ? "flex-col gap-1" : "items-baseline justify-between",
            )}
          >
            <h3
              className={cn(
                "font-display font-semibold text-forest",
                large ? "text-2xl" : "text-xl",
              )}
            >
              {set.name}
            </h3>
            <p className="font-semibold whitespace-nowrap tabular-nums">
              <span className="sr-only">{showroom("price")}: </span>
              {formatXaf(set.priceXaf, locale)}
            </p>
          </div>
          <div className="flex-1">
            <p className="mb-1 text-sm font-semibold text-muted">
              {t("sets.contents")}
            </p>
            <ul className="grid gap-1 text-sm">
              {set.items.map((item) => (
                <li
                  key={`${item.productSlug}-${item.size}`}
                  className="flex justify-between gap-3"
                >
                  <Link
                    href={`/shop/${item.productSlug}`}
                    className="underline-offset-2 hover:underline"
                  >
                    {item.quantity > 1 && `${item.quantity} × `}
                    {item.name}
                  </Link>
                  <span className="whitespace-nowrap text-muted">
                    {item.size}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          {set.inStock ? (
            <>
              <Button
                size="sm"
                onClick={() =>
                  setAdded({
                    id: set.id,
                    outcome: onAddToCart(
                      {
                        kind: "set",
                        setId: set.id,
                        slug: set.slug,
                        name: set.name,
                        priceXaf: set.priceXaf,
                      },
                      1,
                    ),
                  })
                }
              >
                <ShoppingBag aria-hidden className="size-4" />
                {t("sets.add")}
              </Button>
              <AddedNote
                outcome={added?.id === set.id ? added.outcome : null}
                className="-mt-1"
              />
            </>
          ) : (
            <p className="rounded-control bg-mint px-3 py-2 text-sm font-semibold text-forest">
              {showroom("backSoon")}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

const VIDEOS = ["lounge-1", "lounge-2", "lounge-3"] as const;

/** The brand story and the clinic's videos, which load only when played. */
export function StoryContent({ withVideos = true }: { withVideos?: boolean }) {
  const t = useTranslations("hallContent.lounge");
  return (
    <div className="grid gap-4">
      <p>{t("p1")}</p>
      <p>{t("p2")}</p>
      <p>{t("p3")}</p>
      {withVideos && (
        <section className="grid gap-2">
          <h3 className="font-semibold text-forest">{t("videos")}</h3>
          <ul className="grid grid-cols-3 gap-2">
            {VIDEOS.map((name, index) => (
              <li key={name}>
                <video
                  controls
                  playsInline
                  preload="none"
                  poster={`/videos/${name}.webp`}
                  aria-label={t("video", {
                    number: index + 1,
                    count: VIDEOS.length,
                  })}
                  className="aspect-[9/16] w-full rounded-control bg-ink object-cover"
                >
                  <source src={`/videos/${name}.mp4`} type="video/mp4" />
                </video>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Delivery zones and fees, WhatsApp, the phone and the shop. */
export function CounterContent({ zones }: { zones: LocalisedZone[] }) {
  const t = useTranslations("hallContent");
  const whatsappUrl = useWhatsappUrl();
  const { whatsapp } = useClinicContact();
  const locale = useLocale() === "fr" ? "fr" : "en";
  return (
    <div className="grid gap-5">
      <section className="grid gap-2">
        <h3 className="font-semibold text-forest">{t("counter.delivery")}</h3>
        <ul className="grid gap-2">
          {zones.map((zone) => (
            <li
              key={zone.id}
              className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-control border border-line bg-white px-3 py-2"
            >
              <span className="font-semibold">{zone.name}</span>
              <span className="text-sm">
                {zone.mode === "fixed" && zone.feeXaf !== null
                  ? formatXaf(zone.feeXaf, locale)
                  : t("counter.quoted")}
                {zone.codAllowed && (
                  <span className="text-muted"> · {t("counter.cod")}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-2">
        <h3 className="font-semibold text-forest">{t("counter.contact")}</h3>
        <div className="flex flex-wrap gap-2">
          <a
            href={whatsappUrl(t("counter.orderMessage"))}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ size: "sm" })}
          >
            <MessageCircle aria-hidden className="size-4" />
            {t("whatsapp")}
          </a>
          <a
            href={`tel:${whatsapp[0]}`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <Phone aria-hidden className="size-4" />
            {t("counter.call", { phone: formatPhone(whatsapp[0]) })}
          </a>
          <Link
            href="/shop"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <ShoppingBag aria-hidden className="size-4" />
            {t("shop")}
          </Link>
        </div>
      </section>
    </div>
  );
}

type SheetProps = {
  hall: ContentHall | null;
  onClose: () => void;
  sets: LocalisedSet[];
  zones: LocalisedZone[];
  /** The treatment list, from the treatments feature. */
  treatments: ReactNode;
  onAddToCart: AddToCart;
};

/** What a content hall holds, in a panel beside the render. */
export function HallContentSheet({
  hall,
  onClose,
  sets,
  zones,
  treatments,
  onAddToCart,
}: SheetProps) {
  const t = useTranslations("hallContent");
  return (
    <Sheet
      open={hall !== null}
      onClose={onClose}
      title={hall ? t(TITLE[hall]) : ""}
      description={hall === "routine-table" ? t("sets.intro") : undefined}
      className="w-[min(100%-1rem,30rem)]"
    >
      <div data-lenis-prevent data-hall-content={hall ?? undefined}>
        {hall === "routine-table" && (
          <SetCards sets={sets} onAddToCart={onAddToCart} />
        )}
        {hall === "treatments" && treatments}
        {hall === "lounge" && <StoryContent />}
        {hall === "counter" && <CounterContent zones={zones} />}
      </div>
    </Sheet>
  );
}
