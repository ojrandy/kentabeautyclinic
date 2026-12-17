import "server-only";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import type { EmailOrder } from "@/emails/types";
import { routing, type Locale } from "@/i18n/routing";
import { getClinicContact } from "@/lib/clinic/contact";
import { orderToken } from "@/lib/orders/token";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { DeliveryDeps, Failure, OutboxRow, Prepared } from "./deliver";

// The outbox is server only: these use the secret key, as the order
// functions do. See docs/SECURITY.md.

const LEASE_SECONDS = 300;

type Admin = ReturnType<typeof createSupabaseAdminClient>;

const locale = (value: string): Locale =>
  (routing.locales as readonly string[]).includes(value)
    ? (value as Locale)
    : routing.defaultLocale;

export function outboxStore(
  supabase: Admin = createSupabaseAdminClient(),
): Pick<DeliveryDeps, "claim" | "finish" | "prepare"> {
  return {
    async claim(limit) {
      const { data, error } = await supabase.rpc("claim_emails", {
        p_limit: limit,
        p_lease_seconds: LEASE_SECONDS,
      });
      if (error) throw new Error(`Claim emails: ${error.message}`);
      return data.map((row): OutboxRow => ({
        id: row.id,
        claimId: row.claim_id ?? "",
        template: row.template,
        orderId: row.order_id,
        recipient: row.recipient,
        locale: locale(row.locale),
        payload: row.payload,
        attempts: row.attempts,
      }));
    },

    async finish(row, failure) {
      const { data, error } = await supabase.rpc("finish_email", {
        p_id: row.id,
        p_claim: row.claimId,
        p_error: failure?.error,
        p_permanent: failure?.permanent ?? false,
      });
      // The lease runs out and the next run retries it.
      if (error) return false;
      return data;
    },

    prepare: (row) => prepare(supabase, row),
  };
}

const stop = (error: string): Failure => ({
  ok: false,
  error,
  permanent: true,
});

const accountState = z.object({
  number: z.string(),
  accountName: z.string(),
  active: z.boolean(),
});
const accountChange = z.object({
  method: z.enum(["mtn_momo", "orange_money"]),
  changedBy: z.string(),
  changedAt: z.string(),
  before: accountState.nullable(),
  after: accountState,
});
const rejection = z.object({ reason: z.string().min(1) });
const statusChange = z.object({
  status: z.enum(["out_for_delivery", "delivered", "cancelled"]),
});

async function prepare(supabase: Admin, row: OutboxRow): Promise<Prepared> {
  const contact = await getClinicContact();
  const context = {
    locale: row.locale,
    whatsapp: contact.whatsapp[0] ?? siteConfig.phone.e164,
  };
  const clinicTemplate =
    row.template === "order-received-clinic" ||
    row.template === "payment-proof-clinic" ||
    row.template === "payment-account-clinic";
  const to = clinicTemplate ? await clinicAddress(supabase) : row.recipient;

  if (row.template === "payment-account-clinic") {
    const change = accountChange.safeParse(row.payload);
    if (!change.success) return stop("bad_payload");
    return {
      ok: true,
      to,
      context,
      content: {
        template: row.template,
        change: change.data,
        settingsLink: `${siteConfig.url}/${row.locale}/admin/settings`,
      },
    };
  }

  if (!row.orderId) return stop("no_order");
  const order = await loadOrder(supabase, row.orderId, row.locale);
  if (!order) return stop("order_gone");

  switch (row.template) {
    case "order-received-customer":
    case "order-received-clinic":
    case "quote-ready":
    case "payment-confirmed":
      return {
        ok: true,
        to,
        context,
        content: { template: row.template, order },
      };
    case "payment-proof-clinic": {
      const { data: proof } = await supabase
        .from("payment_proofs")
        .select("transaction_id, method")
        .eq("order_id", row.orderId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!proof) return stop("no_proof");
      return {
        ok: true,
        to,
        context,
        content: {
          template: row.template,
          order,
          proof: { transactionId: proof.transaction_id, method: proof.method },
        },
      };
    }
    case "payment-rejected": {
      const payload = rejection.safeParse(row.payload);
      if (!payload.success) return stop("bad_payload");
      return {
        ok: true,
        to,
        context,
        content: { template: row.template, order, reason: payload.data.reason },
      };
    }
    case "order-status": {
      const payload = statusChange.safeParse(row.payload);
      if (!payload.success) return stop("bad_payload");
      return {
        ok: true,
        to,
        context,
        content: { template: row.template, order, status: payload.data.status },
      };
    }
  }
}

/** Read when sending, so an order placed before the address was set still arrives. */
async function clinicAddress(supabase: Admin) {
  const { data, error } = await supabase
    .from("site_settings")
    .select("order_email")
    .maybeSingle();
  if (error) throw new Error(`Order email: ${error.message}`);
  return data?.order_email ?? null;
}

async function loadOrder(
  supabase: Admin,
  orderId: string,
  language: Locale,
): Promise<EmailOrder | null> {
  const { data: order, error } = await supabase
    .from("orders")
    .select(
      `number, status, customer_name, customer_phone, customer_email, locale,
       zone_name_en, zone_name_fr, address, customer_note, payment_method,
       subtotal_xaf, delivery_fee_xaf, total_xaf, idempotency_key,
       order_items (name_en, name_fr, size_label_en, size_label_fr,
         unit_price_xaf, quantity, line_total_xaf)`,
    )
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw new Error(`Order for email: ${error.message}`);
  if (!order) return null;

  const fr = language === "fr";
  // The customer's link opens in the language they ordered in.
  const orderLocale = locale(order.locale);
  return {
    number: order.number,
    status: order.status,
    customerName: order.customer_name,
    customerPhone: order.customer_phone,
    customerEmail: order.customer_email,
    zone: fr ? order.zone_name_fr : order.zone_name_en,
    address: order.address,
    note: order.customer_note,
    method: order.payment_method,
    items: order.order_items.map((item) => {
      const size = fr ? item.size_label_fr : item.size_label_en;
      return {
        name: fr ? item.name_fr : item.name_en,
        size: size ?? null,
        quantity: item.quantity,
        lineTotalXaf:
          item.line_total_xaf ?? item.unit_price_xaf * item.quantity,
      };
    }),
    subtotalXaf: order.subtotal_xaf,
    deliveryFeeXaf: order.delivery_fee_xaf,
    totalXaf: order.total_xaf,
    orderLink: `${siteConfig.url}/${orderLocale}/order/${orderToken(order.idempotency_key)}`,
    deskLink: `${siteConfig.url}/${language}/admin/orders/${order.number}`,
  };
}
