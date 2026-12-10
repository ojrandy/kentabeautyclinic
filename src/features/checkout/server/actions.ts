"use server";

import { revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { CATALOGUE_TAG } from "@/features/catalogue/server/queries";
import {
  hashedClientKey,
  hashOrderToken,
  orderToken,
} from "@/lib/orders/token";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { normalisePhone } from "../phone";
import { orderInputSchema } from "../schemas";

export type CreateOrderCode =
  | "invalid_input"
  | "rate_limited"
  | "out_of_stock"
  | "unavailable_product"
  | "cod_not_allowed"
  | "payment_method_unavailable"
  | "server_error";

export type CreateOrderResult =
  | { ok: true; data: { number: string; token: string } }
  | {
      ok: false;
      code: CreateOrderCode;
      /** Keys in `checkout.errors`, by field. */
      fieldErrors?: Record<string, string>;
      /** The size or set the database refused, when it names one. */
      itemId?: string;
    };

const DATABASE_CODES = new Set<CreateOrderCode>([
  "invalid_input",
  "out_of_stock",
  "unavailable_product",
  "cod_not_allowed",
  "payment_method_unavailable",
]);

const ORDER_LIMIT = { count: 5, seconds: 600 };

async function clientAddress() {
  const list = await headers();
  // Vercel sets the first entry to the visitor's address.
  return (
    list.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    list.get("x-real-ip") ||
    "unknown"
  );
}

/**
 * Creates an order from the cart's IDs and quantities. The database prices
 * it, checks the zone and method, and returns the first order again when the
 * same idempotency key arrives twice. Emails are queued in the same
 * transaction and sent later (4.5), so a mail failure never loses an order.
 */
export async function createOrder(input: unknown): Promise<CreateOrderResult> {
  const parsed = orderInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "");
      if (field && !(field in fieldErrors)) fieldErrors[field] = issue.message;
    }
    return { ok: false, code: "invalid_input", fieldErrors };
  }
  const order = parsed.data;
  // A filled honeypot is a bot. Refuse without saying why.
  if (order.website !== "") return { ok: false, code: "invalid_input" };

  const token = orderToken(order.idempotencyKey);
  const supabase = createSupabaseAdminClient();

  try {
    const { data: allowed, error: limitError } = await supabase.rpc(
      "check_rate_limit",
      {
        p_key: hashedClientKey("create_order", await clientAddress()),
        p_limit: ORDER_LIMIT.count,
        p_window_seconds: ORDER_LIMIT.seconds,
      },
    );
    if (limitError) return { ok: false, code: "server_error" };
    if (!allowed) {
      // A retry of an order that was saved still finds it.
      const { data: existing } = await supabase
        .from("orders")
        .select("number")
        .eq("idempotency_key", order.idempotencyKey)
        .maybeSingle();
      return existing
        ? { ok: true, data: { number: existing.number, token } }
        : { ok: false, code: "rate_limited" };
    }

    const { data, error } = await supabase.rpc("create_order", {
      p_idempotency_key: order.idempotencyKey,
      p_access_token_hash: hashOrderToken(token),
      p_items: order.items.map((item) =>
        item.kind === "variant"
          ? { variant_id: item.id, quantity: item.quantity }
          : { set_id: item.id, quantity: item.quantity },
      ),
      p_customer_name: order.name,
      p_customer_phone: normalisePhone(order.phone)!,
      p_locale: order.locale,
      p_zone_id: order.zoneId,
      p_address: order.address,
      p_payment_method: order.paymentMethod,
      p_customer_email: order.email || undefined,
      p_customer_note: order.note || undefined,
    });

    if (error) {
      const code = error.message as CreateOrderCode;
      if (!DATABASE_CODES.has(code)) return { ok: false, code: "server_error" };
      const detail = error.details ?? "";
      return /^[0-9a-f-]{36}$/i.test(detail)
        ? { ok: false, code, itemId: detail }
        : { ok: false, code };
    }
    const created = data?.[0];
    if (!created) return { ok: false, code: "server_error" };

    // Tracked stock may have changed.
    if (created.is_new) revalidateTag(CATALOGUE_TAG, "max");
    return { ok: true, data: { number: created.order_number, token } };
  } catch {
    return { ok: false, code: "server_error" };
  }
}
