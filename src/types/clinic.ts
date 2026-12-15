/** The clinic's public contact details, set by the owner in the dashboard. */
export type ClinicContact = {
  /** WhatsApp numbers in E.164, the first one used for every chat link. */
  whatsapp: [string, ...string[]];
  /** A one-line notice above the site's header, in both languages. */
  announcement: { en: string; fr: string } | null;
};
