"use client";

import { useTranslations } from "next-intl";

const KEYS = [
  "required",
  "tooLong",
  "price",
  "count",
  "quantity",
  "category",
  "duplicateSize",
  "duplicateItem",
  "tooMany",
  "delta",
  "duration",
  "priceFrom",
] as const;
type Key = (typeof KEYS)[number];

/** A field's error key, from the browser's check or the server's, in words. */
export function useErrorText() {
  const t = useTranslations("admin.catalogue.errors");
  return (key: string | undefined) =>
    key
      ? t(KEYS.includes(key as Key) ? (key as Key) : "invalid_input")
      : undefined;
}
