"use client";

import { LayoutGrid, Map as MapIcon, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";
import { HALL_PARAM } from "../address";
import {
  HALL_KEYS,
  HALL_PLAN,
  PLAN_BOUNDS,
  type HallKey,
  type View,
} from "../halls";

type NavProps = {
  current: View;
  onGo: (view: View) => void;
  /** Called on hover or focus, to load the clip ahead. */
  onPrepare: (view: View) => void;
};

const GLASS =
  "bg-paper/80 shadow-raised backdrop-blur-md supports-[not(backdrop-filter:blur(1px))]:bg-paper";

/** A row of glass pills along the bottom: the whole showroom, then each hall. */
export function HallButtons({ current, onGo, onPrepare }: NavProps) {
  const t = useTranslations("showroom");
  const halls = useTranslations("halls");
  const list = useRef<HTMLUListElement>(null);
  const showroom = current === "showroom-open" || current === "showroom-closed";

  // Keep the current hall in sight on phones, where the row scrolls sideways.
  // Only the row scrolls: scrollIntoView would also shift the stage behind it.
  useEffect(() => {
    const row = list.current;
    const active = row?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!row || !active) return;
    row.scrollTo({
      left: active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [current]);

  const pill = (active: boolean) =>
    cn(
      "inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-fast",
      active
        ? "bg-forest text-paper shadow-raised"
        : cn(GLASS, "text-ink hover:bg-paper"),
    );

  return (
    <nav aria-label={t("hallsLabel")} data-showroom-control>
      <ul
        ref={list}
        className="relative flex [scrollbar-width:none] gap-2 overflow-x-auto overscroll-x-contain px-4 py-3 sm:px-6 lg:justify-center-safe lg:px-8"
      >
        <li>
          <button
            type="button"
            aria-current={showroom ? "location" : undefined}
            onClick={() => onGo("showroom-open")}
            onPointerEnter={() => onPrepare("showroom-open")}
            onFocus={() => onPrepare("showroom-open")}
            className={pill(showroom)}
          >
            <LayoutGrid aria-hidden className="size-4" />
            {t("overview")}
          </button>
        </li>
        {HALL_KEYS.map((key) => (
          <li key={key}>
            <button
              type="button"
              aria-current={current === key ? "location" : undefined}
              onClick={() => onGo(key)}
              onPointerEnter={() => onPrepare(key)}
              onFocus={() => onPrepare(key)}
              className={pill(current === key)}
            >
              {halls(`${key}.name`)}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const [MIN_X, MIN_Y, MAX_X, MAX_Y] = PLAN_BOUNDS;
const PLAN_W = MAX_X - MIN_X;
const PLAN_H = MAX_Y - MIN_Y;

/**
 * A small line drawing of the halls, street at the bottom, with the current
 * hall in leaf. Each hall is a link, so screen readers get a list of links.
 * On phones it folds into a button.
 */
export function FloorPlan({ current, onGo, onPrepare }: NavProps) {
  const t = useTranslations("showroom");
  const halls = useTranslations("halls");
  const [open, setOpen] = useState(false);

  const plan = (
    <ul className="relative aspect-[30/26] w-full">
      {HALL_KEYS.map((key: HallKey) => {
        const [x0, y0, x1, y1] = HALL_PLAN[key];
        const here = current === key;
        return (
          <li
            key={key}
            className="absolute p-px"
            style={{
              left: `${((x0 - MIN_X) / PLAN_W) * 100}%`,
              width: `${((x1 - x0) / PLAN_W) * 100}%`,
              // The street is at the bottom, so y grows upwards.
              top: `${((MAX_Y - y1) / PLAN_H) * 100}%`,
              height: `${((y1 - y0) / PLAN_H) * 100}%`,
            }}
          >
            <a
              href={`?${HALL_PARAM}=${key}`}
              aria-current={here ? "location" : undefined}
              aria-label={
                here
                  ? `${halls(`${key}.name`)}, ${t("youAreHere")}`
                  : halls(`${key}.name`)
              }
              onClick={(event) => {
                event.preventDefault();
                setOpen(false);
                onGo(key);
              }}
              onPointerEnter={() => onPrepare(key)}
              onFocus={() => onPrepare(key)}
              className={cn(
                "block size-full rounded-[3px] border transition-colors duration-fast",
                here
                  ? "border-leaf-deep bg-leaf"
                  : "border-forest/40 bg-paper/40 hover:bg-mint",
              )}
            />
          </li>
        );
      })}
    </ul>
  );

  return (
    <nav
      aria-label={t("planLabel")}
      data-showroom-control
      className="flex flex-col items-end gap-2"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "grid size-11 place-items-center rounded-full text-forest md:hidden",
          GLASS,
        )}
      >
        {open ? (
          <X aria-hidden className="size-5" />
        ) : (
          <MapIcon aria-hidden className="size-5" />
        )}
        <span className="sr-only">{open ? t("hidePlan") : t("showPlan")}</span>
      </button>
      <div
        className={cn(
          "w-56 rounded-panel p-2.5 md:block md:w-44 lg:w-48",
          GLASS,
          open ? "block" : "hidden",
        )}
      >
        {plan}
      </div>
    </nav>
  );
}
