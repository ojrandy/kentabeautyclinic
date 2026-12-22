"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils/cn";

export type ChartPoint = {
  value: number;
  /** Under the bar. */
  short: string;
  /** The bucket in full, for the tooltip. */
  long: string;
  valueText: string;
  ordersText: string;
};

type Props = {
  points: ChartPoint[];
  top: number;
  ticks: { value: number; text: string }[];
  /** Names the chart and says how to move through it. */
  label: string;
};

// Every nth label, so they never collide: about 5 on a phone, 10 wider up.
const step = (count: number, labels: number) =>
  Math.max(1, Math.ceil(count / labels));

/**
 * One series of columns. Pointer and keyboard both show a tooltip, and the
 * table under the chart gives the same numbers without either.
 */
export function SalesChart({ points, top, ticks, label }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const liveId = useId();
  const count = points.length;
  const small = step(count, 5);
  const large = step(count, 10);
  const current = active === null ? null : points[active];

  function onKeyDown(event: KeyboardEvent) {
    const moves: Record<string, number> = {
      ArrowRight: (active ?? -1) + 1,
      ArrowLeft: (active ?? count) - 1,
      Home: 0,
      End: count - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.min(count - 1, Math.max(0, next)));
  }

  // Keeps the tooltip inside the plot at either end.
  const align =
    active === null
      ? ""
      : active < count * 0.2
        ? "translate-x-0"
        : active > count * 0.8
          ? "-translate-x-full"
          : "-translate-x-1/2";

  return (
    <div className="grid gap-2">
      <div className="relative h-56 sm:h-64">
        {/* Value axis and recessive gridlines. */}
        <div aria-hidden className="absolute inset-0 bottom-6">
          {ticks.map((tick) => (
            <div
              key={tick.value}
              className="absolute inset-x-0 flex items-center gap-2"
              style={{ bottom: `${top ? (tick.value / top) * 100 : 0}%` }}
            >
              <span className="w-12 shrink-0 translate-y-1/2 pr-1 text-right text-xs text-muted tabular-nums">
                {tick.text}
              </span>
              <span className="h-px flex-1 translate-y-1/2 bg-line" />
            </div>
          ))}
        </div>

        <div
          role="group"
          aria-label={label}
          aria-describedby={liveId}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onBlur={() => setActive(null)}
          onPointerLeave={() => setActive(null)}
          className="absolute inset-0 left-14 flex rounded-control"
        >
          {points.map((point, index) => (
            <div
              key={index}
              aria-hidden
              onPointerEnter={() => setActive(index)}
              onPointerDown={() => setActive(index)}
              className="relative flex h-full min-w-0 flex-1 flex-col"
            >
              <div
                className={cn(
                  "flex flex-1 items-end justify-center px-px",
                  index === active && "bg-mint",
                )}
              >
                {point.value > 0 && (
                  <div
                    className={cn(
                      "w-full max-w-6 rounded-t-[4px]",
                      index === active ? "bg-leaf-deep" : "bg-leaf",
                    )}
                    style={{ height: `${(point.value / top) * 100}%` }}
                  />
                )}
              </div>
              <span
                className={cn(
                  "flex h-6 items-end justify-center text-xs whitespace-nowrap text-muted",
                  index % small !== 0 && "invisible",
                  index % large === 0 && "sm:visible",
                  index % large !== 0 && "sm:invisible",
                )}
              >
                {point.short}
              </span>
            </div>
          ))}

          {current && active !== null && (
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute top-1 z-10 grid min-w-36 gap-0.5 rounded-control bg-white px-3 py-2 shadow-raised ring-1 ring-line",
                align,
              )}
              style={{ left: `${((active + 0.5) / count) * 100}%` }}
            >
              <span className="font-semibold text-ink tabular-nums">
                {current.valueText}
              </span>
              <span className="text-sm text-muted">{current.long}</span>
              <span className="text-sm text-muted">{current.ordersText}</span>
            </div>
          )}
        </div>
      </div>
      <p id={liveId} aria-live="polite" className="sr-only">
        {current
          ? `${current.long}: ${current.valueText}, ${current.ordersText}`
          : ""}
      </p>
    </div>
  );
}
