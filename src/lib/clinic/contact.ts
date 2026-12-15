import "server-only";
import { unstable_cache } from "next/cache";
import { siteConfig } from "@/config/site";
import { CLINIC_TAG } from "@/lib/cache-tags";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ClinicContact } from "@/types/clinic";

/** The flyers' number, until the owner saves WhatsApp numbers. */
export const DEFAULT_CONTACT: ClinicContact = {
  whatsapp: [siteConfig.phone.e164],
  announcement: null,
};

/**
 * The public part of the clinic's settings. Visitors cannot read the
 * settings row (it also holds the order email), so this reads with the secret
 * key and returns only the WhatsApp numbers and the announcement. Cached for
 * the public pages; saving the settings expires it.
 */
export const getClinicContact = unstable_cache(
  async (): Promise<ClinicContact> => {
    const { data, error } = await createSupabaseAdminClient()
      .from("site_settings")
      .select("whatsapp_numbers, announcement_en, announcement_fr")
      .maybeSingle();
    if (error) throw new Error(`Clinic contact: ${error.message}`);
    const [first, ...rest] = data?.whatsapp_numbers ?? [];
    return {
      whatsapp: first ? [first, ...rest] : DEFAULT_CONTACT.whatsapp,
      announcement:
        data?.announcement_en && data.announcement_fr
          ? { en: data.announcement_en, fr: data.announcement_fr }
          : null,
    };
  },
  ["clinic-contact"],
  { tags: [CLINIC_TAG], revalidate: 300 },
);
