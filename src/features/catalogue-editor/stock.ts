import type { AdminVariant, StockState } from "./types";

export function stockState(variant: AdminVariant): StockState {
  if (!variant.available) return "out";
  if (!variant.trackStock) return "ok";
  if (variant.stock === 0) return "out";
  if (variant.lowStockAt !== null && variant.stock <= variant.lowStockAt)
    return "low";
  return "ok";
}

/** The worst state among a product's sizes that have a price. */
export function productStockState(variants: AdminVariant[]): StockState {
  const states = variants
    .filter((variant) => variant.priceXaf !== null)
    .map(stockState);
  if (states.length === 0 || states.every((state) => state === "out"))
    return "out";
  if (states.some((state) => state !== "ok")) return "low";
  return "ok";
}

/** The sum of a set's items at today's prices, or null if one has no price. */
export function itemsTotal(
  items: { quantity: number; priceXaf: number | null }[],
): number | null {
  let total = 0;
  for (const item of items) {
    if (item.priceXaf === null) return null;
    total += item.priceXaf * item.quantity;
  }
  return total;
}
