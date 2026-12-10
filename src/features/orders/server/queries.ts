import "server-only";
import { hashOrderToken, isOrderToken } from "@/lib/orders/token";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";

type Status = Database["public"]["Enums"]["order_status"];
type Method = Database["public"]["Enums"]["payment_method"];

export type CustomerProof = {
  status: Database["public"]["Enums"]["proof_status"];
  transactionId: string;
  /** Written by staff for the customer when they reject a proof. */
  rejectionReason: string | null;
};

export type PaymentAccount = { number: string; accountName: string };

export type CustomerOrder = {
  number: string;
  status: Status;
  paymentMethod: Method;
  deliveryMode: "fixed" | "quote";
  zone: { en: string; fr: string };
  subtotalXaf: number;
  deliveryFeeXaf: number | null;
  totalXaf: number | null;
  createdAt: string;
  /** The newest proof, if any. */
  latestProof: CustomerProof | null;
  items: {
    name: { en: string; fr: string };
    size: { en: string; fr: string } | null;
    quantity: number;
    lineTotalXaf: number;
  }[];
};

/**
 * The order behind a private link, or null. A malformed or unknown token
 * gives the same null, so a wrong link reveals nothing.
 */
export async function getOrderByToken(
  token: string,
): Promise<CustomerOrder | null> {
  if (!isOrderToken(token)) return null;
  const { data, error } = await createSupabaseAdminClient()
    .from("orders")
    .select(
      `number, status, payment_method, delivery_mode, zone_name_en,
       zone_name_fr, subtotal_xaf, delivery_fee_xaf, total_xaf, created_at,
       order_items (name_en, name_fr, size_label_en, size_label_fr, quantity,
         line_total_xaf),
       payment_proofs (status, transaction_id, rejection_reason, created_at)`,
    )
    .eq("access_token_hash", hashOrderToken(token))
    .maybeSingle();
  if (error) throw new Error(`Order: ${error.message}`);
  if (!data) return null;
  return {
    number: data.number,
    status: data.status,
    paymentMethod: data.payment_method,
    deliveryMode: data.delivery_mode,
    zone: { en: data.zone_name_en, fr: data.zone_name_fr },
    subtotalXaf: data.subtotal_xaf,
    deliveryFeeXaf: data.delivery_fee_xaf,
    totalXaf: data.total_xaf,
    createdAt: data.created_at,
    latestProof:
      data.payment_proofs
        .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
        .map((proof) => ({
          status: proof.status,
          transactionId: proof.transaction_id,
          rejectionReason: proof.rejection_reason,
        }))[0] ?? null,
    items: data.order_items.map((item) => ({
      name: { en: item.name_en, fr: item.name_fr },
      size:
        item.size_label_en && item.size_label_fr
          ? { en: item.size_label_en, fr: item.size_label_fr }
          : null,
      quantity: item.quantity,
      lineTotalXaf: item.line_total_xaf ?? 0,
    })),
  };
}

/**
 * The clinic's active account for a mobile money method, shown only on the
 * order page of an order waiting for that payment. Null when the owner has
 * not set one up.
 */
export async function getPaymentAccount(
  method: Method,
): Promise<PaymentAccount | null> {
  if (method === "cash_on_delivery") return null;
  const { data, error } = await createSupabaseAdminClient()
    .from("payment_accounts")
    .select("number, account_name")
    .eq("method", method)
    .eq("active", true)
    .maybeSingle();
  if (error) throw new Error(`Payment account: ${error.message}`);
  return data ? { number: data.number, accountName: data.account_name } : null;
}
