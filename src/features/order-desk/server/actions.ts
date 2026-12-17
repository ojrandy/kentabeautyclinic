"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { refresh, revalidateTag } from "next/cache";
import type { z } from "zod";
import { requireStaffAction } from "@/features/admin/server/auth";
import { CATALOGUE_TAG } from "@/features/catalogue/server/queries";
import { sendEmailsAfterResponse } from "@/lib/email/send";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  advanceSchema,
  approveSchema,
  cancelSchema,
  noteSchema,
  proofSchema,
  quoteSchema,
  rejectSchema,
  resendEmailSchema,
} from "../schemas";
import { proofScreenshotUrl } from "./queries";

export type DeskCode =
  | "invalid_input"
  | "unauthorised"
  | "not_found"
  | "invalid_transition"
  | "duplicate_transaction"
  | "already_queued"
  | "no_recipient"
  | "server_error";

export type DeskResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; code: DeskCode; fieldErrors?: Record<string, string> };

const DATABASE_CODES = new Set<DeskCode>([
  "invalid_input",
  "unauthorised",
  "not_found",
  "invalid_transition",
  "duplicate_transaction",
  "already_queued",
  "no_recipient",
]);

function invalid(error: z.ZodError): DeskResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "");
    if (field && !(field in fieldErrors)) fieldErrors[field] = issue.message;
  }
  return { ok: false, code: "invalid_input", fieldErrors };
}

/**
 * Checks the caller, then runs one order function as them, so the database
 * checks the role, the current status and the move again. When a colleague
 * got there first, the page is refreshed so it shows what happened.
 */
async function run<T>(
  call: (
    supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  ) => PromiseLike<{ data: T; error: PostgrestError | null }>,
): Promise<DeskResult<T>> {
  const access = await requireStaffAction();
  if (!access.ok) return access;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await call(supabase);
  if (error) {
    const code = error.message as DeskCode;
    if (!DATABASE_CODES.has(code)) return { ok: false, code: "server_error" };
    if (code === "invalid_transition") refresh();
    return { ok: false, code };
  }
  // Most moves queue an email for the customer or the clinic.
  sendEmailsAfterResponse();
  refresh();
  return { ok: true, data };
}

export async function advanceOrder(input: unknown) {
  const parsed = advanceSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { orderId, from } = parsed.data;
  return run((db) =>
    db.rpc("advance_order", { p_order_id: orderId, p_from: from }),
  );
}

export async function cancelOrder(input: unknown) {
  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { orderId, reason } = parsed.data;
  const result = await run((db) =>
    db.rpc("cancel_order", {
      p_order_id: orderId,
      p_reason: reason || undefined,
    }),
  );
  // Reserved stock went back on sale.
  if (result.ok) revalidateTag(CATALOGUE_TAG, "max");
  return result;
}

export async function setDeliveryQuote(input: unknown) {
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { orderId, feeXaf } = parsed.data;
  return run((db) =>
    db.rpc("set_delivery_quote", { p_order_id: orderId, p_fee_xaf: feeXaf }),
  );
}

export async function addOrderNote(input: unknown) {
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { orderId, note } = parsed.data;
  return run((db) =>
    db.rpc("add_order_note", { p_order_id: orderId, p_note: note }),
  );
}

/** Needs the ticked statement: a screenshot alone never confirms a payment. */
export async function approvePayment(input: unknown) {
  const parsed = approveSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  return run((db) =>
    db.rpc("review_payment_proof", {
      p_proof_id: parsed.data.proofId,
      p_approve: true,
    }),
  );
}

/** The reason is shown to the customer. */
export async function rejectPayment(input: unknown) {
  const parsed = rejectSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { proofId, reason } = parsed.data;
  return run((db) =>
    db.rpc("review_payment_proof", {
      p_proof_id: proofId,
      p_approve: false,
      p_reason: reason,
    }),
  );
}

/**
 * Queues a fresh copy of one of the order's emails, to the customer's
 * current address or the clinic's current order address.
 */
export async function resendOrderEmail(input: unknown) {
  const parsed = resendEmailSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  return run((db) =>
    db.rpc("resend_order_email", { p_email_id: parsed.data.emailId }),
  );
}

/** A fresh 60-second link to a screenshot. Changes nothing. */
export async function getProofUrl(
  input: unknown,
): Promise<DeskResult<{ url: string }>> {
  const parsed = proofSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const url = await proofScreenshotUrl(parsed.data.proofId);
  return url ? { ok: true, data: { url } } : { ok: false, code: "not_found" };
}
