import type {
  AddOutcome,
  CartItem,
  CartLine,
  CartLineInfo,
} from "@/types/cart";

/** The most of one item in an order. The add buttons stop at the same number. */
export const MAX_QUANTITY = 20;
/** Different items in one cart. `create_order` accepts up to 50 lines. */
export const MAX_LINES = 30;

export const CART_STORAGE_KEY = "kenta-cart";
const STORAGE_VERSION = 1;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const lineKey = (line: Pick<CartLine, "kind" | "id">) =>
  `${line.kind}:${line.id}`;

const clampQuantity = (value: number) =>
  Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(value)));

export function itemLine(item: CartItem): Pick<CartLine, "kind" | "id"> {
  return item.kind === "variant"
    ? { kind: "variant", id: item.variantId }
    : { kind: "set", id: item.setId };
}

/** Adds to an existing line or appends one, within the limits. */
export function addLine(
  lines: CartLine[],
  item: CartItem,
  quantity: number,
): { lines: CartLine[]; outcome: AddOutcome } {
  const { kind, id } = itemLine(item);
  const wanted = Number.isFinite(quantity) ? clampQuantity(quantity) : 1;
  const index = lines.findIndex((line) => line.kind === kind && line.id === id);

  if (index === -1) {
    if (lines.length >= MAX_LINES) {
      return { lines, outcome: { status: "full", quantity: 0 } };
    }
    const line = { kind, id, quantity: wanted, seenPriceXaf: item.priceXaf };
    return {
      lines: [...lines, line],
      outcome: { status: "added", quantity: wanted },
    };
  }

  const current = lines[index]!;
  const total = current.quantity + wanted;
  const next = Math.min(MAX_QUANTITY, total);
  const updated = lines.with(index, {
    ...current,
    quantity: next,
    seenPriceXaf: item.priceXaf,
  });
  return {
    lines: updated,
    outcome: {
      status: total > MAX_QUANTITY ? "capped" : "added",
      quantity: next,
    },
  };
}

export function setLineQuantity(
  lines: CartLine[],
  key: string,
  quantity: number,
): CartLine[] {
  if (!Number.isFinite(quantity)) return lines;
  return lines.map((line) =>
    lineKey(line) === key
      ? { ...line, quantity: clampQuantity(quantity) }
      : line,
  );
}

/** Puts a removed line back where it was, unless it was added again since. */
export function restoreLine(
  lines: CartLine[],
  removed: { line: CartLine; index: number },
): CartLine[] {
  const key = lineKey(removed.line);
  if (lines.some((line) => lineKey(line) === key)) return lines;
  if (lines.length >= MAX_LINES) return lines;
  return lines.toSpliced(
    Math.min(removed.index, lines.length),
    0,
    removed.line,
  );
}

export type CartSummary = {
  /** Every unit in the cart, for the header badge. */
  count: number;
  /** Lines that can be bought, priced from the server. */
  subtotalXaf: number;
  /** Lines that cannot be bought today. They are left out of the subtotal. */
  unavailable: number;
  /** Lines whose price differs from the one the visitor saw. */
  priceChanged: number;
};

/** Totals from server prices only. A line without its info counts as unknown. */
export function summarise(
  lines: CartLine[],
  info: ReadonlyMap<string, CartLineInfo>,
): CartSummary {
  let count = 0;
  let subtotalXaf = 0;
  let unavailable = 0;
  let priceChanged = 0;
  for (const line of lines) {
    count += line.quantity;
    const details = info.get(lineKey(line));
    if (!details) continue;
    if (details.status !== "available" || details.priceXaf === null) {
      unavailable += 1;
      continue;
    }
    subtotalXaf += details.priceXaf * line.quantity;
    if (
      line.seenPriceXaf !== undefined &&
      line.seenPriceXaf !== details.priceXaf
    ) {
      priceChanged += 1;
    }
  }
  return { count, subtotalXaf, unavailable, priceChanged };
}

export const countItems = (lines: CartLine[]) =>
  lines.reduce((sum, line) => sum + line.quantity, 0);

/**
 * Reads what the browser stored, keeping every line that still makes sense.
 * Damaged, old or edited data never throws: it gives an empty or shorter cart.
 */
export function parseStoredCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  const list =
    typeof data === "object" && data !== null && "lines" in data
      ? (data as { lines: unknown }).lines
      : null;
  if (!Array.isArray(list)) return [];

  const lines: CartLine[] = [];
  const seen = new Map<string, number>();
  for (const entry of list) {
    if (typeof entry !== "object" || entry === null) continue;
    const { kind, id, quantity, seenPriceXaf } = entry as Record<
      string,
      unknown
    >;
    if (kind !== "variant" && kind !== "set") continue;
    if (typeof id !== "string" || !UUID.test(id)) continue;
    if (typeof quantity !== "number" || !Number.isFinite(quantity)) continue;
    if (quantity < 1) continue;
    const line: CartLine = { kind, id, quantity: clampQuantity(quantity) };
    if (
      typeof seenPriceXaf === "number" &&
      Number.isSafeInteger(seenPriceXaf) &&
      seenPriceXaf > 0
    ) {
      line.seenPriceXaf = seenPriceXaf;
    }
    const key = lineKey(line);
    const at = seen.get(key);
    if (at !== undefined) {
      const first = lines[at]!;
      lines[at] = {
        ...first,
        quantity: clampQuantity(first.quantity + line.quantity),
      };
      continue;
    }
    if (lines.length >= MAX_LINES) continue;
    seen.set(key, lines.length);
    lines.push(line);
  }
  return lines;
}

export function serialiseCart(lines: CartLine[]): string {
  return JSON.stringify({ v: STORAGE_VERSION, lines });
}
