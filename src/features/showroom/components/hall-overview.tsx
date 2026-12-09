"use client";

import { ArrowRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { formatXaf } from "@/lib/utils/money";
import { cn } from "@/lib/utils/cn";
import { polygonTop, toStage, type Frame, type Size } from "../geometry";
import { HALL_KEYS, type HallKey } from "../halls";
import { hallAreasFor, renderUrls, type Shape } from "../renders";

export type HallSummary = { count: number; fromXaf: number | null };

type Props = {
  shape: Shape;
  frame: Frame;
  stage: Size;
  selected: HallKey | null;
  summaries: Record<HallKey, HallSummary>;
  onSelect: (hall: HallKey | null) => void;
  onEnter: (hall: HallKey) => void;
};

const CARD_WIDTH = 256;

/**
 * The open showroom from above. Hovering a hall lights it through its mask and
 * shows a glass card; a click enters. On touch the first tap shows the card,
 * and its button, or a second tap, enters. Keyboards use the hall buttons.
 */
export function HallOverview({
  shape,
  frame,
  stage,
  selected,
  summaries,
  onSelect,
  onEnter,
}: Props) {
  const t = useTranslations("showroom");
  const halls = useTranslations("halls");
  const locale = useLocale();
  const areas = hallAreasFor(shape);
  const leaving = useRef(0);

  const keep = () => window.clearTimeout(leaving.current);
  const leave = () => {
    keep();
    // Long enough to move the pointer from a hall onto its card.
    leaving.current = window.setTimeout(() => onSelect(null), 220);
  };

  let card: { left: number; top: number; below: boolean } | null = null;
  if (selected) {
    const [x, top, middle] = polygonTop(areas[selected]);
    const anchor = toStage(frame, [x, top]);
    const centre = toStage(frame, [x, middle]);
    const left = Math.max(
      12,
      Math.min(stage.width - CARD_WIDTH - 12, anchor.x - CARD_WIDTH / 2),
    );
    // Above the hall when there is room under the header, else over its middle.
    const below = anchor.y < 200;
    card = { left, top: below ? centre.y : anchor.y - 12, below };
  }
  const summary = selected ? summaries[selected] : null;

  return (
    <>
      {/* The glow: gold through the hall's mask. Masks load with the view. */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {HALL_KEYS.map((hall) => (
          <div
            key={hall}
            className={cn(
              "absolute inset-0 bg-gold mix-blend-screen transition-opacity duration-slow",
              selected === hall ? "opacity-60" : "opacity-0",
            )}
            style={{
              maskImage: `url(${renderUrls.mask(hall, shape)})`,
              WebkitMaskImage: `url(${renderUrls.mask(hall, shape)})`,
              maskSize: "100% 100%",
              WebkitMaskSize: "100% 100%",
            }}
          />
        ))}
      </div>
      <svg
        aria-hidden
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
      >
        {HALL_KEYS.map((hall) => (
          <polygon
            key={hall}
            data-hall-area={hall}
            points={areas[hall].map(([x, y]) => `${x},${y}`).join(" ")}
            className="cursor-pointer fill-transparent"
            onPointerEnter={(event) => {
              if (event.pointerType !== "mouse") return;
              keep();
              onSelect(hall);
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") leave();
            }}
            onClick={(event) => {
              const touch =
                (event.nativeEvent as PointerEvent).pointerType !== "mouse";
              if (touch && selected !== hall) onSelect(hall);
              else onEnter(hall);
            }}
          />
        ))}
      </svg>

      {selected && card && summary && (
        <div
          data-showroom-control
          className="absolute z-10"
          style={{
            left: card.left - frame.left,
            top: card.top - frame.top,
            width: CARD_WIDTH,
            transform: card.below ? undefined : "translateY(-100%)",
          }}
          onPointerEnter={keep}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") leave();
          }}
        >
          <div className="grid gap-3 rounded-panel bg-paper/80 p-4 text-ink shadow-raised backdrop-blur-md supports-[not(backdrop-filter:blur(1px))]:bg-paper">
            <div className="grid gap-1">
              <p className="font-display text-lg leading-tight font-semibold text-forest">
                {halls(`${selected}.name`)}
              </p>
              {summary.count > 0 && summary.fromXaf !== null && (
                <p className="text-sm text-muted">
                  {t("hallProducts", {
                    count: summary.count,
                    price: formatXaf(
                      summary.fromXaf,
                      locale === "fr" ? "fr" : "en",
                    ),
                  })}
                </p>
              )}
            </div>
            <Button size="sm" onClick={() => onEnter(selected)}>
              {t("enter")}
              <ArrowRight aria-hidden className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
