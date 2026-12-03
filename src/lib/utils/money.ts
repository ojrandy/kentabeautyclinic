import type { Locale } from "@/i18n/routing";

/** Formats whole FCFA. XAF has no minor unit, so amounts are always integers. */
export function formatXaf(amount: number, locale: Locale): string {
  if (!Number.isSafeInteger(amount)) {
    throw new RangeError("FCFA amounts must be whole numbers");
  }
  const number = new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    maximumFractionDigits: 0,
  }).format(amount);
  return `${number} FCFA`;
}
