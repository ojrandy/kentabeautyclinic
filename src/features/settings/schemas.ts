import { z } from "zod";
import { normalisePhone } from "@/lib/utils/phone";

export const MOBILE_MONEY = ["mtn_momo", "orange_money"] as const;
export type MobileMoneyMethod = (typeof MOBILE_MONEY)[number];

export const MAX_WHATSAPP = 5;
export const ANNOUNCEMENT_MAX = 160;
const MAX_FEE = 10_000_000;

const text = (max: number) => z.string().trim().max(max, "tooLong");
const required = (max: number) => text(max).min(1, "required");

/**
 * A mobile money number as customers type it into their phone: nine digits
 * starting with 6. Spaces and a +237 prefix are accepted and removed.
 */
export function normaliseMobileMoney(input: string): string | null {
  const e164 = normalisePhone(input);
  return e164 && /^\+2376\d{8}$/.test(e164) ? e164.slice(4) : null;
}

// ---------------------------------------------------------- payment accounts

export const paymentAccountSchema = z.object({
  method: z.enum(MOBILE_MONEY),
  number: z
    .string()
    .refine((value) => normaliseMobileMoney(value) !== null, "momoNumber")
    .transform((value) => normaliseMobileMoney(value) ?? ""),
  accountName: required(80),
  active: z.boolean(),
});

export type PaymentAccountValues = z.output<typeof paymentAccountSchema>;

/**
 * The whole request: the account, the version shown, and the password. The
 * values are checked separately, so their field errors keep short paths.
 */
export const savePaymentAccountSchema = z.object({
  values: z.unknown(),
  /** The version the page showed; null when there was no account yet. */
  updatedAt: z.string().min(1).max(64).nullable(),
  password: z.string().min(1, "password").max(200),
});

// ------------------------------------------------------------ delivery zones

/** A fee as typed: whole FCFA, spaces allowed ("1 000"). */
const fee = z
  .string()
  .transform((value) => value.replace(/[\s  ]/g, ""))
  .refine((value) => value === "" || /^\d{1,8}$/.test(value), "fee")
  .transform((value) => (value === "" ? null : Number(value)))
  .refine((value) => value === null || value <= MAX_FEE, "fee");

export const zoneSchema = z
  .object({
    nameEn: required(60),
    nameFr: required(60),
    mode: z.enum(["fixed", "quote"]),
    fee,
    codAllowed: z.boolean(),
    active: z.boolean(),
  })
  .superRefine((value, context) => {
    if (value.mode === "fixed" && value.fee === null) {
      context.addIssue({ code: "custom", message: "fee", path: ["fee"] });
    }
  })
  // A quoted zone has no fee, and nobody pays cash before knowing the total.
  .transform((value) =>
    value.mode === "quote"
      ? { ...value, fee: null, codAllowed: false }
      : value,
  );

export type ZoneInput = z.input<typeof zoneSchema>;
export type ZoneValues = z.output<typeof zoneSchema>;

export const saveZoneSchema = z.object({
  id: z.guid().optional(),
  updatedAt: z.string().min(1).max(64).optional(),
  values: z.unknown(),
});

export const orderZonesSchema = z.object({
  ids: z.array(z.guid()).min(1).max(100),
});

// ------------------------------------------------------------ clinic details

export const clinicSchema = z
  .object({
    orderEmail: z
      .string()
      .trim()
      .max(254, "tooLong")
      .refine((value) => value === "" || z.email().safeParse(value).success, "email"),
    // Rows are checked where they were typed, so an error points at the right
    // field; empty rows are dropped afterwards.
    whatsapp: z
      .array(
        z
          .string()
          .trim()
          .refine(
            (value) => value === "" || normalisePhone(value) !== null,
            "phone",
          ),
      )
      .max(MAX_WHATSAPP, "tooMany"),
    announcementEn: text(ANNOUNCEMENT_MAX),
    announcementFr: text(ANNOUNCEMENT_MAX),
  })
  .superRefine((value, context) => {
    // The bar shows in the visitor's language, so it needs both or neither.
    if (Boolean(value.announcementEn) !== Boolean(value.announcementFr)) {
      const missing = value.announcementEn ? "announcementFr" : "announcementEn";
      context.addIssue({
        code: "custom",
        message: "announcementBoth",
        path: [missing],
      });
    }
    const seen = new Set<string>();
    value.whatsapp.forEach((typed, index) => {
      const number = normalisePhone(typed);
      if (!number) return;
      if (seen.has(number)) {
        context.addIssue({
          code: "custom",
          message: "duplicatePhone",
          path: ["whatsapp", index],
        });
      }
      seen.add(number);
    });
  })
  .transform((value) => ({
    ...value,
    whatsapp: value.whatsapp.flatMap((typed) => normalisePhone(typed) ?? []),
  }));

export type ClinicInput = z.input<typeof clinicSchema>;
export type ClinicValues = z.output<typeof clinicSchema>;

export const saveClinicSchema = z.object({
  updatedAt: z.string().min(1).max(64),
  values: z.unknown(),
});

/** Field errors by path, such as `whatsapp.1`, from a failed check. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.join(".");
    if (path && !(path in fields)) fields[path] = issue.message;
  }
  return fields;
}
