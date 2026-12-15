import { z } from "zod";
import { MAX_LINES, MAX_QUANTITY } from "@/lib/cart/lines";
import type { DeliveryZone } from "@/types/catalogue";
import { normalisePhone } from "@/lib/utils/phone";

export const PAYMENT_METHODS = [
  "mtn_momo",
  "orange_money",
  "cash_on_delivery",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type MobileMoney = Exclude<PaymentMethod, "cash_on_delivery">;

/**
 * The methods a zone offers: mobile money when the owner has an active
 * account for it, and cash on delivery where the zone allows it. The database
 * checks the same rules again when the order is created.
 */
export function paymentMethodsFor(
  zone: Pick<DeliveryZone, "codAllowed"> | undefined,
  activeAccounts: readonly MobileMoney[],
): PaymentMethod[] {
  if (!zone) return [];
  const methods: PaymentMethod[] = PAYMENT_METHODS.filter(
    (method): method is MobileMoney =>
      method !== "cash_on_delivery" && activeAccounts.includes(method),
  );
  if (zone.codAllowed) methods.push("cash_on_delivery");
  return methods;
}

// Messages are keys in `checkout.errors`, so the form can translate them.
const text = (max: number) =>
  z.string().trim().min(1, "required").max(max, "tooLong");

/** What the customer types. Shared by the form and the server. */
export const checkoutSchema = z.object({
  name: text(120),
  phone: z
    .string()
    .trim()
    .min(1, "required")
    .refine((value) => normalisePhone(value) !== null, "phone"),
  email: z
    .string()
    .trim()
    .max(254, "tooLong")
    .refine(
      (value) => value === "" || z.email().safeParse(value).success,
      "email",
    ),
  zoneId: z.guid({ error: "zone" }),
  address: text(500),
  note: z.string().trim().max(1000, "tooLong"),
  paymentMethod: z.enum(PAYMENT_METHODS, { error: "paymentMethod" }),
});

export type CheckoutValues = z.input<typeof checkoutSchema>;

/** Everything `createOrder` accepts. Prices are not part of it. */
export const orderInputSchema = checkoutSchema.extend({
  items: z
    .array(
      z.object({
        kind: z.enum(["variant", "set"]),
        id: z.guid(),
        quantity: z.number().int().min(1).max(MAX_QUANTITY),
      }),
    )
    .min(1)
    .max(MAX_LINES),
  idempotencyKey: z.uuid(),
  locale: z.enum(["en", "fr"]),
  /** Hidden from people. Anything typed here came from a bot. */
  website: z.string().max(200),
});

export type OrderInput = z.input<typeof orderInputSchema>;
