import { z } from "zod";
import type { CheckoutValues } from "./schemas";

const KEY = "kenta-checkout";

// Loose on purpose: a damaged or old draft only loses the fields that fail.
const draftSchema = z.object({
  idempotencyKey: z.uuid(),
  values: z
    .object({
      name: z.string().catch(""),
      phone: z.string().catch(""),
      email: z.string().catch(""),
      zoneId: z.string().catch(""),
      address: z.string().catch(""),
      note: z.string().catch(""),
      paymentMethod: z
        .enum(["mtn_momo", "orange_money", "cash_on_delivery"])
        .optional()
        .catch(undefined),
    })
    .partial(),
});

export type CheckoutDraft = {
  values: Partial<CheckoutValues>;
  idempotencyKey: string;
};

/**
 * What the customer typed, kept for this tab only (sessionStorage), so a
 * reload or a failed attempt never loses it. Cleared once the order exists.
 */
export function readDraft(): CheckoutDraft | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = draftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? (parsed.data as CheckoutDraft) : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: CheckoutDraft) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Blocked storage: the form still keeps its values while the page is open.
  }
}

export function clearDraft() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
