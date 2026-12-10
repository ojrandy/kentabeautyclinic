"use server";

import { getCatalogue } from "@/features/catalogue/server/queries";
import type { CartLineInfo } from "@/types/cart";
import { resolveCartLines } from "../resolve";
import { cartLinesSchema } from "../schemas";

export type LoadCartResult =
  | { ok: true; data: CartLineInfo[] }
  | { ok: false; code: "invalid_input" | "server_error" };

/**
 * Names, prices and availability for the lines in a visitor's cart. Reads the
 * cached public catalogue only, so it needs no session and changes nothing.
 */
export async function loadCartLines(input: unknown): Promise<LoadCartResult> {
  const parsed = cartLinesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  if (parsed.data.length === 0) return { ok: true, data: [] };
  try {
    const catalogue = await getCatalogue();
    return { ok: true, data: resolveCartLines(catalogue, parsed.data) };
  } catch {
    return { ok: false, code: "server_error" };
  }
}
