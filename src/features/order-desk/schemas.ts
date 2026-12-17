import { z } from "zod";
import { isTab, type Tab } from "./statuses";

export const PAGE_SIZE = 20;

/**
 * Keeps letters, digits, spaces and the few marks names, phone numbers and
 * order numbers use. Everything else is dropped, so the term is safe inside
 * a PostgREST filter and has no wildcards of its own.
 */
export function searchTerm(raw: unknown) {
  if (typeof raw !== "string") return "";
  return raw
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} +'.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

export type ListParams = { tab: Tab; q: string; page: number };

export function parseListParams(
  params: Record<string, string | string[] | undefined>,
): ListParams {
  const one = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;
  const tab = one(params.status);
  const page = Number.parseInt(one(params.page) ?? "1", 10);
  const q = searchTerm(one(params.q));
  return {
    // A search looks through every order unless a tab is chosen.
    tab: isTab(tab) ? tab : q ? "all" : "todo",
    q,
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10_000) : 1,
  };
}

/** The address of a list view, keeping only what differs from the default. */
export function listHref({ tab, q, page }: Partial<ListParams>) {
  const params = new URLSearchParams();
  if (tab && !(tab === "todo" && !q)) params.set("status", tab);
  if (q) params.set("q", q);
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/orders?${query}` : "/admin/orders";
}

const id = z.guid();

export const advanceSchema = z.object({
  orderId: id,
  // The status the page showed, so a double tap moves one step.
  from: z.enum([
    "new",
    "awaiting_quote",
    "awaiting_payment",
    "payment_review",
    "confirmed",
    "preparing",
    "out_for_delivery",
    "delivered",
    "cancelled",
  ]),
});

export const cancelSchema = z.object({
  orderId: id,
  reason: z.string().trim().max(1000, "cancelReason"),
});

export const quoteSchema = z.object({
  orderId: id,
  // Digits or a whole number. An empty field is not 0: free delivery must be typed.
  feeXaf: z
    .union(
      [
        z.number(),
        z
          .string()
          .trim()
          .regex(/^\d{1,8}$/)
          .transform(Number),
      ],
      "fee",
    )
    .pipe(z.number().int("fee").min(0, "fee").max(10_000_000, "fee")),
});

export const noteSchema = z.object({
  orderId: id,
  note: z.string().trim().min(1, "note").max(1000, "note"),
});

export const approveSchema = z.object({
  proofId: id,
  // The tick box. A screenshot alone is never proof of payment.
  seenMoney: z.literal(true, "seen"),
});

export const rejectSchema = z.object({
  proofId: id,
  reason: z.string().trim().min(1, "reason").max(500, "reasonLong"),
});

export const proofSchema = z.object({ proofId: id });

export const resendEmailSchema = z.object({ emailId: id });
