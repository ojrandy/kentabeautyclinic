import type { Locale } from "@/i18n/routing";
import type { Bucket } from "./range";

const STEPS = [1, 2, 2.5, 5, 10];

/**
 * A round top for the value axis and its ticks, so gridlines fall on clean
 * numbers: 0, 5,000, 10,000, 15,000, 20,000 rather than 0, 4,812, ...
 */
export function niceScale(max: number, ticks = 4) {
  if (!(max > 0)) return { top: 0, ticks: [0] };
  const rough = max / ticks;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = (STEPS.find((s) => s * power >= rough) ?? 10) * power;
  const top = Math.ceil(max / step) * step;
  return {
    top,
    ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) =>
      Math.round(i * step),
    ),
  };
}

/** Axis numbers: in full under 10,000, compact above (10k, 1.5M). */
export function axisNumber(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    notation: value >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}

// The bucket is a local time without a zone; reading it as UTC and printing
// in UTC keeps the clinic's hours whatever the server's zone is.
const asDate = (bucket: string) => new Date(`${bucket.slice(0, 19)}Z`);

const intl = (locale: Locale, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    ...options,
    timeZone: "UTC",
  });

/** A short label under a bar: "09:00", or "2 Mar". */
export function shortBucket(bucket: string, kind: Bucket, locale: Locale) {
  const date = asDate(bucket);
  if (kind === "hour") {
    return intl(locale, { hour: "2-digit", minute: "2-digit" }).format(date);
  }
  return intl(locale, { day: "numeric", month: "short" }).format(date);
}

/** The bucket's full date, for the tooltip and the table: "Mon, 2 Mar 2026". */
export function longBucketDate(bucket: string, kind: Bucket, locale: Locale) {
  const date = asDate(bucket);
  if (kind === "hour") {
    const time = intl(locale, { hour: "2-digit", minute: "2-digit" });
    const end = new Date(date.getTime() + 60 * 60 * 1000);
    return `${time.format(date)}–${time.format(end)}`;
  }
  return intl(locale, {
    weekday: kind === "day" ? "short" : undefined,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** A period as words: "2 Mar 2026", or "16 – 22 Dec 2026". */
export function periodLabel(from: string, to: string, locale: Locale) {
  const format = intl(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const start = new Date(`${from}T00:00:00Z`);
  return from === to
    ? format.format(start)
    : format.formatRange(start, new Date(`${to}T00:00:00Z`));
}
