"use server";

import { createClient, type PostgrestError } from "@supabase/supabase-js";
import { refresh, updateTag } from "next/cache";
import { getLocale } from "next-intl/server";
import { requireOwnerAction } from "@/features/admin/server/auth";
import { CATALOGUE_TAG } from "@/features/catalogue/server/queries";
import { CLINIC_TAG, PAYMENT_ACCOUNTS_TAG } from "@/lib/cache-tags";
import { sendEmailsAfterResponse } from "@/lib/email/send";
import { hashedClientKey } from "@/lib/orders/token";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getPublicEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  clinicSchema,
  fieldErrors,
  orderZonesSchema,
  paymentAccountSchema,
  saveClinicSchema,
  savePaymentAccountSchema,
  saveZoneSchema,
  zoneSchema,
} from "../schemas";

export type SettingsCode =
  | "invalid_input"
  | "unauthorised"
  | "not_found"
  | "edited_elsewhere"
  | "wrong_password"
  | "rate_limited"
  | "server_error";

export type SettingsResult<T = undefined> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: SettingsCode;
      /** Message keys by field path, such as `whatsapp.1`. */
      fieldErrors?: Record<string, string>;
    };

const DATABASE_CODES = new Set<string>([
  "invalid_input",
  "unauthorised",
  "not_found",
  "edited_elsewhere",
]);

function failure(error: PostgrestError): SettingsResult<never> {
  if (DATABASE_CODES.has(error.message)) {
    return { ok: false, code: error.message as SettingsCode };
  }
  // A check constraint the form should have caught.
  if (error.code === "23514") return { ok: false, code: "invalid_input" };
  return { ok: false, code: "server_error" };
}

/** Five password checks per quarter hour per owner. */
const PASSWORD_LIMIT = { count: 5, seconds: 900 };

/**
 * Whether `password` is the signed-in owner's. Signs in on a separate client
 * that keeps no cookies, then ends only that new session, so the owner's own
 * session is untouched.
 */
async function passwordMatches(email: string, password: string) {
  const env = getPublicEnv();
  const check = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { error } = await check.auth.signInWithPassword({ email, password });
  if (error) {
    return (error.status ?? 500) >= 500 ||
      error.code === "over_request_rate_limit"
      ? null
      : false;
  }
  await check.auth.signOut({ scope: "local" });
  return true;
}

// ---------------------------------------------------------- payment accounts

/**
 * Saves the account for one mobile money method after checking the owner's
 * password again. The database records the change in the audit log and
 * queues an alert to the clinic's order address. Checkout reads the methods
 * afresh at once.
 */
export async function savePaymentAccount(
  input: unknown,
): Promise<SettingsResult<{ changed: boolean; updatedAt: string }>> {
  const outer = savePaymentAccountSchema.safeParse(input);
  if (!outer.success) {
    return {
      ok: false,
      code: "invalid_input",
      fieldErrors: fieldErrors(outer.error),
    };
  }
  const parsed = paymentAccountSchema.safeParse(outer.data.values);
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      fieldErrors: fieldErrors(parsed.error),
    };
  }
  const access = await requireOwnerAction();
  if (!access.ok) return access;
  const { member } = access;

  const admin = createSupabaseAdminClient();
  const { data: permitted, error: limitError } = await admin.rpc(
    "check_rate_limit",
    {
      p_key: hashedClientKey("reauthenticate", member.id),
      p_limit: PASSWORD_LIMIT.count,
      p_window_seconds: PASSWORD_LIMIT.seconds,
    },
  );
  if (limitError) return { ok: false, code: "server_error" };
  if (!permitted) return { ok: false, code: "rate_limited" };

  const matches = await passwordMatches(member.email, outer.data.password);
  if (matches === null) return { ok: false, code: "server_error" };
  if (!matches) {
    return {
      ok: false,
      code: "wrong_password",
      fieldErrors: { password: "wrongPassword" },
    };
  }

  // The secret key, because only the server may write accounts; the function
  // checks again that this person is an active owner.
  const values = parsed.data;
  const { data, error } = await admin.rpc("save_payment_account", {
    p_actor: member.id,
    p_method: values.method,
    p_number: values.number,
    p_account_name: values.accountName,
    p_active: values.active,
    // A null version means "there was no account yet".
    p_updated_at: outer.data.updatedAt as string,
    p_locale: (await getLocale()) === "fr" ? "fr" : "en",
  });
  if (error) {
    if (error.message === "edited_elsewhere") refresh();
    return failure(error);
  }
  const row = data[0];
  if (!row) return { ok: false, code: "server_error" };
  updateTag(PAYMENT_ACCOUNTS_TAG);
  if (row.changed) sendEmailsAfterResponse();
  refresh();
  return {
    ok: true,
    data: { changed: row.changed, updatedAt: row.updated_at },
  };
}

// ------------------------------------------------------------ delivery zones

/** Adds or changes a zone. Orders keep the fee they were placed with. */
export async function saveDeliveryZone(
  input: unknown,
): Promise<SettingsResult<{ id: string; updatedAt: string }>> {
  const outer = saveZoneSchema.safeParse(input);
  if (!outer.success) return { ok: false, code: "invalid_input" };
  const parsed = zoneSchema.safeParse(outer.data.values);
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      fieldErrors: fieldErrors(parsed.error),
    };
  }
  const access = await requireOwnerAction();
  if (!access.ok) return access;

  const values = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("save_delivery_zone", {
    p_zone: {
      id: outer.data.id ?? "",
      updated_at: outer.data.updatedAt ?? null,
      name_en: values.nameEn,
      name_fr: values.nameFr,
      mode: values.mode,
      fee_xaf: values.fee,
      cod_allowed: values.codAllowed,
      active: values.active,
    },
  });
  if (error) {
    if (error.message === "edited_elsewhere") refresh();
    return failure(error);
  }
  const row = data[0];
  if (!row) return { ok: false, code: "server_error" };
  // Zones reach checkout and the showroom's counter through the catalogue.
  updateTag(CATALOGUE_TAG);
  refresh();
  return { ok: true, data: { id: row.id, updatedAt: row.updated_at } };
}

/** Puts the zones in the given order, as checkout lists them. */
export async function orderDeliveryZones(
  input: unknown,
): Promise<SettingsResult> {
  const parsed = orderZonesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  const access = await requireOwnerAction();
  if (!access.ok) return access;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("order_delivery_zones", {
    p_ids: parsed.data.ids,
  });
  if (error) {
    if (error.message === "edited_elsewhere") refresh();
    return failure(error);
  }
  updateTag(CATALOGUE_TAG);
  refresh();
  return { ok: true, data: undefined };
}

// ------------------------------------------------------------ clinic details

export async function saveClinicDetails(
  input: unknown,
): Promise<SettingsResult<{ updatedAt: string }>> {
  const outer = saveClinicSchema.safeParse(input);
  if (!outer.success) return { ok: false, code: "invalid_input" };
  const parsed = clinicSchema.safeParse(outer.data.values);
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      fieldErrors: fieldErrors(parsed.error),
    };
  }
  const access = await requireOwnerAction();
  if (!access.ok) return access;

  const values = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("save_site_settings", {
    p_updated_at: outer.data.updatedAt,
    p_order_email: values.orderEmail,
    p_whatsapp_numbers: values.whatsapp,
    p_announcement_en: values.announcementEn,
    p_announcement_fr: values.announcementFr,
  });
  if (error) {
    if (error.message === "edited_elsewhere") refresh();
    return failure(error);
  }
  updateTag(CLINIC_TAG);
  refresh();
  return { ok: true, data: { updatedAt: data } };
}
