import { createTranslator } from "next-intl";
import type { Locale } from "@/i18n/routing";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

// Emails are sent outside any page request (after a response, or from the
// scheduled job), so they read the messages directly instead of through
// next-intl's request config.
const messages = { en, fr } satisfies Record<Locale, typeof en>;

export function emailTranslator(locale: Locale) {
  return createTranslator({
    locale,
    messages: messages[locale],
    namespace: "emails",
  });
}

export type EmailTranslator = ReturnType<typeof emailTranslator>;
