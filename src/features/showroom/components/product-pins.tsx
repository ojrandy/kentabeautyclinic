"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { cn } from "@/lib/utils/cn";
import { pinPosition, type Frame, type Size } from "../geometry";
import type { ProductTap } from "../renders";
import { useFocus } from "../store";
import type { LocalisedProduct } from "../types";

export const PIN_SIZE = 44;

type Props = {
  taps: { tap: ProductTap; product: LocalisedProduct }[];
  frame: Frame;
  stage: Size;
  /** Pins show a dot on the still tier and on touch, where nothing hovers. */
  visibleDots: boolean;
  onOpen: (key: string) => void;
  onPrepare: (key: string) => void;
};

/**
 * Hands focus back to the pin of the product that just went back to the shelf.
 * Its pin was gone while the product was out, so focus fell to the page.
 */
function focusReturnedPin() {
  const key = useFocus.getState().returned;
  if (!key || document.querySelector("dialog[open]")) return;
  const active = document.activeElement;
  if (active && active !== document.body) return;
  document
    .querySelector<HTMLButtonElement>(`[data-product-pin="${CSS.escape(key)}"]`)
    ?.focus({ preventScroll: true });
}

/**
 * Every product a visitor can tap in a hall: its outline from Blender, which
 * lights on hover, and a 44 px pin at its middle that names it and is easy to
 * hit. The pins are the hall's product list for keyboards and screen readers.
 * Everything sits in the render's frame, so it drifts with the image.
 */
export function ProductPins({
  taps,
  frame,
  stage,
  visibleDots,
  onOpen,
  onPrepare,
}: Props) {
  const t = useTranslations("showroom");
  const hovered = useFocus((state) => state.hovered);
  const hover = useFocus((state) => state.hover);
  // The pins come back once a product is on the shelf and its panel closed.
  useEffect(() => {
    const frameId = requestAnimationFrame(focusReturnedPin);
    return () => cancelAnimationFrame(frameId);
  }, []);

  return (
    <>
      <svg
        aria-hidden
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
      >
        {taps.map(({ tap }) => (
          <polygon
            key={tap.slug}
            points={tap.polygon.map(([x, y]) => `${x},${y}`).join(" ")}
            vectorEffect="non-scaling-stroke"
            strokeWidth={2}
            strokeLinejoin="round"
            className={cn(
              "cursor-pointer fill-paper/0 stroke-transparent transition-colors duration-fast",
              hovered === tap.slug && "fill-paper/15 stroke-lime",
            )}
            onPointerEnter={() => {
              hover(tap.slug);
              onPrepare(tap.slug);
            }}
            onPointerLeave={() => hover(null)}
            onClick={() => onOpen(tap.slug)}
          />
        ))}
      </svg>
      <ul aria-label={t("productsLabel")} className="contents">
        {taps.map(({ tap, product }) => {
          const pin = pinPosition(frame, stage, tap.box, PIN_SIZE / 2);
          const active = hovered === tap.slug;
          return (
            <li key={tap.slug} className="contents">
              <button
                type="button"
                data-product-pin={tap.slug}
                aria-label={t("view", {
                  name: product.name,
                  size: product.size,
                })}
                onClick={() => onOpen(tap.slug)}
                onFocus={() => {
                  hover(tap.slug);
                  onPrepare(tap.slug);
                }}
                onBlur={() => hover(null)}
                onPointerEnter={() => {
                  hover(tap.slug);
                  onPrepare(tap.slug);
                }}
                onPointerLeave={() => hover(null)}
                onPointerDown={() => onPrepare(tap.slug)}
                className="group absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
                style={{ left: pin.x - frame.left, top: pin.y - frame.top }}
              >
                <span
                  aria-hidden
                  className={cn(
                    "relative size-3.5 rounded-full border-2 border-paper bg-leaf shadow-raised transition-transform duration-fast",
                    visibleDots || active ? "opacity-100" : "opacity-80",
                    active && "scale-125",
                  )}
                >
                  <span className="absolute -inset-1.5 rounded-full border border-paper/70 motion-safe:animate-ping" />
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute top-full mt-0.5 rounded-full bg-paper px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-ink shadow-raised transition-opacity duration-fast",
                    active ? "opacity-100" : "opacity-0",
                  )}
                >
                  {product.name}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
