import type { Database } from "@/types/database";

export type OrderStatus = Database["public"]["Enums"]["order_status"];
export type PaymentMethod = Database["public"]["Enums"]["payment_method"];

/** Work waiting on the clinic, most urgent first. */
export const TO_DO: readonly OrderStatus[] = [
  "payment_review",
  "new",
  "awaiting_quote",
];

export const TABS = [
  "todo",
  "all",
  "payment_review",
  "new",
  "awaiting_quote",
  "awaiting_payment",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;
export type Tab = (typeof TABS)[number];

export const isTab = (value: unknown): value is Tab =>
  TABS.includes(value as Tab);

/** The statuses a tab lists, or null for every order. */
export function statusesFor(tab: Tab): readonly OrderStatus[] | null {
  if (tab === "all") return null;
  if (tab === "todo") return TO_DO;
  return [tab];
}

export type StatusCounts = Partial<Record<OrderStatus, number>>;

export function tabCount(tab: Tab, counts: StatusCounts) {
  const statuses = statusesFor(tab) ?? (Object.keys(counts) as OrderStatus[]);
  return statuses.reduce((sum, status) => sum + (counts[status] ?? 0), 0);
}

export type Step = "confirmed" | "preparing" | "out_for_delivery" | "delivered";

/**
 * The one step `advance_order` makes from each status. Quotes and payments
 * move through their own functions, so they have no entry here.
 */
export const NEXT_STEP: Partial<Record<OrderStatus, Step>> = {
  new: "confirmed",
  confirmed: "preparing",
  preparing: "out_for_delivery",
  out_for_delivery: "delivered",
};

export type DeskActions = {
  advanceTo: Step | null;
  setQuote: boolean;
  reviewProof: boolean;
  cancel: boolean;
};

/** What staff may do now. The database checks the same rules again. */
export function actionsFor(order: {
  status: OrderStatus;
  hasPendingProof: boolean;
}): DeskActions {
  const { status } = order;
  return {
    advanceTo: NEXT_STEP[status] ?? null,
    setQuote: status === "awaiting_quote",
    reviewProof: status === "payment_review" && order.hasPendingProof,
    cancel: status !== "delivered" && status !== "cancelled",
  };
}

export type StatusTone = "warning" | "neutral" | "success" | "danger";

export function statusTone(status: OrderStatus): StatusTone {
  if (TO_DO.includes(status)) return "warning";
  if (status === "cancelled") return "danger";
  if (status === "awaiting_payment") return "neutral";
  return "success";
}
