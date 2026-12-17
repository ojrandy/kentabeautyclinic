"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { sendEmailsAfterResponse } from "@/lib/email/send";
import { hashOrderToken } from "@/lib/orders/token";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  MAX_PROOF_BYTES,
  PROOF_EXTENSION,
  proofUploadSchema,
  sniffImage,
  submitProofSchema,
} from "../proof";

const BUCKET = "payment-proofs";
const PROOF_LIMIT = { count: 10, seconds: 3600 };

type ProofCode =
  | "invalid_input"
  | "not_found"
  | "rate_limited"
  | "invalid_transition"
  | "invalid_file"
  | "server_error";

export type CreateProofUploadResult =
  | { ok: true; data: { url: string; path: string } }
  | { ok: false; code: ProofCode };

export type SubmitProofResult =
  | { ok: true; data: { status: string } }
  | { ok: false; code: ProofCode; fieldErrors?: Record<string, string> };

/**
 * The order behind a token, if it is waiting for a mobile money payment.
 * Counts the attempt against the order's limit first.
 */
async function orderAwaitingPayment(token: string) {
  const supabase = createSupabaseAdminClient();
  const hash = hashOrderToken(token);
  const { data: allowed, error: limitError } = await supabase.rpc(
    "check_rate_limit",
    {
      p_key: `proof:${hash}`,
      p_limit: PROOF_LIMIT.count,
      p_window_seconds: PROOF_LIMIT.seconds,
    },
  );
  if (limitError) return { error: "server_error" as const };
  if (!allowed) return { error: "rate_limited" as const };

  const { data: order, error } = await supabase
    .from("orders")
    .select("id, status, payment_method")
    .eq("access_token_hash", hash)
    .maybeSingle();
  if (error) return { error: "server_error" as const };
  if (!order) return { error: "not_found" as const };
  if (
    order.status !== "awaiting_payment" ||
    order.payment_method === "cash_on_delivery"
  ) {
    return { error: "invalid_transition" as const, order, supabase, hash };
  }
  return { order, supabase, hash };
}

/**
 * A signed address to upload one screenshot straight to private storage, so
 * the file never passes through the server's body limit.
 */
export async function createProofUpload(
  input: unknown,
): Promise<CreateProofUploadResult> {
  const parsed = proofUploadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  try {
    const found = await orderAwaitingPayment(parsed.data.token);
    if (found.error) return { ok: false, code: found.error };
    const path = `${found.order.id}/${randomUUID()}.${PROOF_EXTENSION[parsed.data.fileType]}`;
    const { data, error } = await found.supabase.storage
      .from(BUCKET)
      .createSignedUploadUrl(path);
    if (error) return { ok: false, code: "server_error" };
    return { ok: true, data: { url: data.signedUrl, path } };
  } catch {
    return { ok: false, code: "server_error" };
  }
}

/**
 * Checks the uploaded file itself, then records the proof and moves the order
 * to `payment_review`. A file that is not a real image is deleted.
 */
export async function submitPaymentProof(
  input: unknown,
): Promise<SubmitProofResult> {
  const parsed = submitProofSchema.safeParse(input);
  if (!parsed.success) {
    const transaction = parsed.error.issues.find(
      (issue) => issue.path[0] === "transactionId",
    );
    return transaction
      ? {
          ok: false,
          code: "invalid_input",
          fieldErrors: { transactionId: transaction.message },
        }
      : { ok: false, code: "invalid_input" };
  }
  const { token, transactionId, path } = parsed.data;

  try {
    const found = await orderAwaitingPayment(token);
    // The same proof again after a lost reply: report where the order is now.
    if (
      found.error === "invalid_transition" &&
      found.order?.status === "payment_review"
    ) {
      return { ok: true, data: { status: found.order.status } };
    }
    if (found.error) return { ok: false, code: found.error };
    const { order, supabase, hash } = found;
    if (!path.startsWith(`${order.id}/`))
      return { ok: false, code: "invalid_file" };

    const { data: file, error: downloadError } = await supabase.storage
      .from(BUCKET)
      .download(path);
    if (downloadError || !file) return { ok: false, code: "invalid_file" };
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (file.size > MAX_PROOF_BYTES || !sniffImage(head)) {
      await supabase.storage.from(BUCKET).remove([path]);
      return { ok: false, code: "invalid_file" };
    }

    const { data: status, error } = await supabase.rpc("submit_payment_proof", {
      p_access_token_hash: hash,
      p_transaction_id: transactionId,
      p_storage_path: path,
    });
    if (error) {
      const known: ProofCode[] = [
        "invalid_input",
        "not_found",
        "invalid_transition",
        "invalid_file",
      ];
      const code = known.find((item) => item === error.message);
      return code === "invalid_input"
        ? {
            ok: false,
            code,
            fieldErrors: { transactionId: "transactionId" },
          }
        : { ok: false, code: code ?? "server_error" };
    }
    sendEmailsAfterResponse();
    // The same response carries the page in its new state.
    refresh();
    return { ok: true, data: { status } };
  } catch {
    return { ok: false, code: "server_error" };
  }
}
