import "server-only";
import { getTranslations } from "next-intl/server";
import { siteConfig } from "@/config/site";
import type { Locale } from "@/i18n/routing";
import { emailConfig } from "@/lib/email/config";
import { orderToken } from "@/lib/orders/token";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatXaf } from "@/lib/utils/money";
import { PAGE_SIZE, type ListParams } from "../schemas";
import { statusesFor, TO_DO, type StatusCounts } from "../statuses";
import type {
  DeskEmail,
  DeskOrder,
  DeskProof,
  OrderList,
  OrderRow,
} from "../types";

// Every read here runs as the signed-in person, so row level security applies:
// only active staff and owners see orders.

const PROOF_BUCKET = "payment-proofs";
const SCREENSHOT_SECONDS = 60;

const LIST_COLUMNS =
  "id, number, created_at, customer_name, customer_phone, total_xaf, payment_method, status";

const toRow = (row: {
  id: string;
  number: string;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  total_xaf: number | null;
  payment_method: OrderRow["paymentMethod"];
  status: OrderRow["status"];
}): OrderRow => ({
  id: row.id,
  number: row.number,
  createdAt: row.created_at,
  customerName: row.customer_name,
  customerPhone: row.customer_phone,
  totalXaf: row.total_xaf,
  paymentMethod: row.payment_method,
  status: row.status,
});

export async function listOrders({
  tab,
  q,
  page,
}: ListParams): Promise<OrderList> {
  const supabase = await createSupabaseServerClient();
  const from = (page - 1) * PAGE_SIZE;

  let query = supabase
    .from("orders")
    .select(LIST_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  const statuses = statusesFor(tab);
  if (statuses) query = query.in("status", [...statuses]);

  // `q` holds only letters, digits, spaces and + ' . - (see searchTerm), so
  // it cannot break out of the quoted filter values.
  if (q) {
    const filters = [`number.ilike."%${q}%"`, `customer_name.ilike."%${q}%"`];
    const digits = q.replace(/\D/g, "");
    if (digits.length >= 3) filters.push(`customer_phone.ilike."%${digits}%"`);
    query = query.or(filters.join(","));
  }

  const [{ data, count, error }, counts] = await Promise.all([
    query,
    orderStatusCounts(),
  ]);
  if (error) throw new Error(`Orders: ${error.message}`);

  return { rows: data.map(toRow), total: count ?? 0, counts };
}

/** Orders per status, for the tabs and the dashboard home. */
export async function orderStatusCounts(): Promise<StatusCounts> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("order_status_counts");
  if (error) throw new Error(`Order counts: ${error.message}`);
  return Object.fromEntries(
    data.map((row) => [row.status, Number(row.count)]),
  ) as StatusCounts;
}

/** The orders that have waited longest for the clinic, oldest first. */
export async function oldestWaitingOrders(limit = 5): Promise<OrderRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("orders")
    .select(LIST_COLUMNS)
    .in("status", [...TO_DO])
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error(`Waiting orders: ${error.message}`);
  return data.map(toRow);
}

/** One customer's orders, newest first, up to `limit`. */
export async function ordersForPhone(
  phone: string,
  limit = 100,
): Promise<OrderRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("orders")
    .select(LIST_COLUMNS)
    .eq("customer_phone", phone)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Customer orders: ${error.message}`);
  return data.map(toRow);
}

const toProof = (row: {
  id: string;
  method: DeskProof["method"];
  transaction_id: string;
  status: DeskProof["status"];
  rejection_reason: string | null;
  created_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
}): DeskProof => ({
  id: row.id,
  method: row.method,
  transactionId: row.transaction_id,
  status: row.status,
  rejectionReason: row.rejection_reason,
  createdAt: row.created_at,
  reviewedBy: row.reviewed_by,
  reviewedAt: row.reviewed_at,
});

/** One order with everything the order page shows, or null. */
export async function getDeskOrder(number: string): Promise<DeskOrder | null> {
  const supabase = await createSupabaseServerClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select(
      `*,
       order_items (id, name_en, name_fr, size_label_en, size_label_fr,
         unit_price_xaf, quantity, line_total_xaf),
       payment_proofs (id, method, transaction_id, transaction_key, status,
         rejection_reason, created_at, reviewed_by, reviewed_at, storage_path),
       order_events (id, type, to_status, note, created_at, actor_id),
       email_outbox (id, template, recipient, status, attempts, last_error,
         sent_at, created_at)`,
    )
    .eq("number", number)
    .maybeSingle();
  if (error) throw new Error(`Order: ${error.message}`);
  if (!order) return null;

  const proofs = order.payment_proofs.toSorted((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );
  const pending = proofs.find((proof) => proof.status === "pending") ?? null;
  const actorIds = [
    ...new Set(
      [
        ...order.order_events.map((event) => event.actor_id),
        ...proofs.map((proof) => proof.reviewed_by),
      ].filter((value): value is string => Boolean(value)),
    ),
  ];

  const [names, account, screenshot, reuses] = await Promise.all([
    actorIds.length
      ? supabase.rpc("staff_names", { p_ids: actorIds })
      : Promise.resolve({ data: [], error: null }),
    order.payment_method === "cash_on_delivery"
      ? Promise.resolve({ data: null, error: null })
      : supabase
          .from("payment_accounts")
          .select("number, account_name")
          .eq("method", order.payment_method)
          .eq("active", true)
          .maybeSingle(),
    pending
      ? supabase.storage
          .from(PROOF_BUCKET)
          .createSignedUrl(pending.storage_path, SCREENSHOT_SECONDS)
      : Promise.resolve({ data: null, error: null }),
    pending
      ? supabase
          .from("payment_proofs")
          .select("status, orders!inner (number)")
          .eq("method", pending.method)
          .eq("transaction_key", pending.transaction_key)
          .neq("id", pending.id)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const nameOf = new Map(
    (names.data ?? []).map((row) => [row.id, row.full_name]),
  );
  const named = (id: string | null) => (id ? (nameOf.get(id) ?? null) : null);

  const locale = order.locale as Locale;
  const orderLink = `${siteConfig.url}/${locale}/order/${orderToken(order.idempotency_key)}`;
  const say = await getTranslations({
    locale,
    namespace: "admin.orders.whatsapp",
  });
  const whatsappMessage = [
    say("hello", { name: order.customer_name, number: order.number }),
    say(`statuses.${order.status}`, {
      total: order.total_xaf === null ? "" : formatXaf(order.total_xaf, locale),
    }),
    say("link", { link: orderLink }),
  ].join("\n\n");

  return {
    id: order.id,
    number: order.number,
    status: order.status,
    createdAt: order.created_at,
    locale,
    customer: {
      name: order.customer_name,
      phone: order.customer_phone,
      email: order.customer_email,
    },
    zone: { en: order.zone_name_en, fr: order.zone_name_fr },
    deliveryMode: order.delivery_mode,
    address: order.address,
    customerNote: order.customer_note,
    paymentMethod: order.payment_method,
    subtotalXaf: order.subtotal_xaf,
    deliveryFeeXaf: order.delivery_fee_xaf,
    totalXaf: order.total_xaf,
    items: order.order_items.map((item) => ({
      id: item.id,
      name: { en: item.name_en, fr: item.name_fr },
      size:
        item.size_label_en && item.size_label_fr
          ? { en: item.size_label_en, fr: item.size_label_fr }
          : null,
      unitPriceXaf: item.unit_price_xaf,
      quantity: item.quantity,
      // A generated column, so never null in practice.
      lineTotalXaf: item.line_total_xaf ?? item.unit_price_xaf * item.quantity,
    })),
    proofs: proofs.map((proof) =>
      toProof({ ...proof, reviewed_by: named(proof.reviewed_by) }),
    ),
    pendingProof: pending
      ? {
          proof: toProof(pending),
          screenshotUrl: screenshot.data?.signedUrl ?? null,
          reuses: (reuses.data ?? []).map((row) => ({
            orderNumber: row.orders.number,
            status: row.status,
          })),
        }
      : null,
    account: account.data
      ? { number: account.data.number, accountName: account.data.account_name }
      : null,
    events: order.order_events
      .toSorted((a, b) => a.created_at.localeCompare(b.created_at))
      .map((event) => ({
        id: event.id,
        type: event.type,
        toStatus: event.to_status,
        note: event.note,
        createdAt: event.created_at,
        actor: named(event.actor_id),
      })),
    orderLink,
    whatsappMessage,
    emails: order.email_outbox
      .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
      .map((email) => ({
        id: email.id,
        template: email.template,
        recipient: email.recipient,
        status: email.status,
        attempts: email.attempts,
        problem: emailProblem(email.last_error),
        sentAt: email.sent_at,
        createdAt: email.created_at,
      })),
    emailReady: emailConfig().ready,
  };
}

/** The sender's error codes, grouped by what staff can do about them. */
function emailProblem(error: string | null): DeskEmail["problem"] {
  if (!error) return null;
  if (error === "no_clinic_address") return "no_clinic_address";
  if (
    /^resend:(validation_error|missing_required_field|invalid_parameter|invalid_idempotent_request)$/.test(
      error,
    )
  ) {
    return "refused";
  }
  return "other";
}

/** A fresh 60-second link to a proof's screenshot. */
export async function proofScreenshotUrl(proofId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: proof } = await supabase
    .from("payment_proofs")
    .select("storage_path")
    .eq("id", proofId)
    .maybeSingle();
  if (!proof) return null;
  const { data } = await supabase.storage
    .from(PROOF_BUCKET)
    .createSignedUrl(proof.storage_path, SCREENSHOT_SECONDS);
  return data?.signedUrl ?? null;
}
