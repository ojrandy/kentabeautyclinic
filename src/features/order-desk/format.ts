import type { Locale } from "@/i18n/routing";

/** The clinic's own clock, whatever the device is set to. */
export function formatDateTime(iso: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Douala",
  }).format(new Date(iso));
}

/** +237675527368 as +237 675 52 73 68, easier to read out. */
export function formatPhone(e164: string) {
  const match = /^\+237(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(e164);
  return match ? `+237 ${match.slice(1).join(" ")}` : e164;
}
