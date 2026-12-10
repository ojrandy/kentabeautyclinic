import { describe, expect, it } from "vitest";
import type { CartItem, CartLine, CartLineInfo } from "@/types/cart";
import {
  addLine,
  CART_STORAGE_KEY,
  countItems,
  lineKey,
  MAX_LINES,
  MAX_QUANTITY,
  parseStoredCart,
  restoreLine,
  serialiseCart,
  setLineQuantity,
  summarise,
} from "./lines";

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const variant = (n: number, priceXaf = 1000): CartItem => ({
  kind: "variant",
  variantId: id(n),
  slug: `product-${n}`,
  name: `Product ${n}`,
  size: "100 ml",
  priceXaf,
});

const set = (n: number, priceXaf = 15000): CartItem => ({
  kind: "set",
  setId: id(n),
  slug: `set-${n}`,
  name: `Set ${n}`,
  priceXaf,
});

const info = (
  line: Pick<CartLine, "kind" | "id">,
  priceXaf: number | null,
  status: "available" | "sold_out" | "unpriced" = "available",
): [string, CartLineInfo] => [
  lineKey(line),
  {
    ...line,
    status,
    slug: "x",
    name: { en: "X", fr: "X" },
    size: null,
    priceXaf,
    image: null,
  },
];

describe("addLine", () => {
  it("adds a new line with the price the visitor saw", () => {
    const { lines, outcome } = addLine([], variant(1, 2500), 2);
    expect(lines).toEqual([
      { kind: "variant", id: id(1), quantity: 2, seenPriceXaf: 2500 },
    ]);
    expect(outcome).toEqual({ status: "added", quantity: 2 });
  });

  it("adds to an existing line instead of repeating it", () => {
    const first = addLine([], variant(1), 2).lines;
    const { lines, outcome } = addLine(first, variant(1), 3);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.quantity).toBe(5);
    expect(outcome).toEqual({ status: "added", quantity: 5 });
  });

  it("keeps a variant and a set with the same ID apart", () => {
    const one = addLine([], variant(1), 1).lines;
    expect(addLine(one, set(1), 1).lines).toHaveLength(2);
  });

  it("stops at the most one order takes and says so", () => {
    const first = addLine([], variant(1), 15).lines;
    const { lines, outcome } = addLine(first, variant(1), 10);
    expect(lines[0]!.quantity).toBe(MAX_QUANTITY);
    expect(outcome).toEqual({ status: "capped", quantity: MAX_QUANTITY });
  });

  it("clamps odd quantities from a caller", () => {
    expect(addLine([], variant(1), 0).lines[0]!.quantity).toBe(1);
    expect(addLine([], variant(1), -4).lines[0]!.quantity).toBe(1);
    expect(addLine([], variant(1), 2.7).lines[0]!.quantity).toBe(2);
    expect(addLine([], variant(1), Number.NaN).lines[0]!.quantity).toBe(1);
    expect(addLine([], variant(1), 500).lines[0]!.quantity).toBe(MAX_QUANTITY);
  });

  it("refuses a new item when the cart is full, but still adds to a line", () => {
    let lines: CartLine[] = [];
    for (let n = 0; n < MAX_LINES; n += 1)
      lines = addLine(lines, variant(n), 1).lines;
    const full = addLine(lines, variant(999), 1);
    expect(full.outcome.status).toBe("full");
    expect(full.lines).toBe(lines);
    expect(addLine(lines, variant(0), 1).outcome.status).toBe("added");
  });
});

describe("quantities, removing and undo", () => {
  const lines = [variant(1), variant(2), set(3)].reduce<CartLine[]>(
    (all, item) => addLine(all, item, 1).lines,
    [],
  );

  it("sets a quantity within the limits", () => {
    const key = lineKey(lines[1]!);
    expect(setLineQuantity(lines, key, 4)[1]!.quantity).toBe(4);
    expect(setLineQuantity(lines, key, 0)[1]!.quantity).toBe(1);
    expect(setLineQuantity(lines, key, 99)[1]!.quantity).toBe(MAX_QUANTITY);
    expect(setLineQuantity(lines, key, Number.NaN)).toBe(lines);
  });

  it("puts a removed line back in its place", () => {
    const removed = { line: lines[1]!, index: 1 };
    expect(restoreLine(lines.toSpliced(1, 1), removed)).toEqual(lines);
  });

  it("does not restore a line that was added again since", () => {
    const removed = { line: lines[1]!, index: 1 };
    expect(restoreLine(lines, removed)).toBe(lines);
  });

  it("restores at the end when the cart has shrunk", () => {
    const removed = { line: lines[2]!, index: 2 };
    const restored = restoreLine([lines[0]!], removed);
    expect(restored.map(lineKey)).toEqual([
      lineKey(lines[0]!),
      lineKey(lines[2]!),
    ]);
  });
});

describe("summarise", () => {
  const a = {
    kind: "variant" as const,
    id: id(1),
    quantity: 3,
    seenPriceXaf: 1000,
  };
  const b = {
    kind: "set" as const,
    id: id(2),
    quantity: 2,
    seenPriceXaf: 15000,
  };
  const c = {
    kind: "variant" as const,
    id: id(3),
    quantity: 1,
    seenPriceXaf: 500,
  };

  it("totals with server prices, not the ones the browser saw", () => {
    const summary = summarise([a, b], new Map([info(a, 1200), info(b, 15000)]));
    expect(summary).toEqual({
      count: 5,
      subtotalXaf: 3 * 1200 + 2 * 15000,
      unavailable: 0,
      priceChanged: 1,
    });
  });

  it("leaves sold out, unpriced and gone lines out of the subtotal", () => {
    const gone: [string, CartLineInfo] = [
      lineKey(c),
      { kind: "variant", id: c.id, status: "gone" },
    ];
    const summary = summarise(
      [a, b, c],
      new Map([info(a, 1000, "sold_out"), info(b, null, "unpriced"), gone]),
    );
    expect(summary.subtotalXaf).toBe(0);
    expect(summary.unavailable).toBe(3);
    expect(summary.count).toBe(6);
  });

  it("counts lines without loaded info but does not price them", () => {
    const summary = summarise([a, b], new Map([info(a, 1000)]));
    expect(summary).toEqual({
      count: 5,
      subtotalXaf: 3000,
      unavailable: 0,
      priceChanged: 0,
    });
  });

  it("does not report a change when no price was seen", () => {
    const unseen = { kind: a.kind, id: a.id, quantity: a.quantity };
    expect(summarise([unseen], new Map([info(a, 9999)])).priceChanged).toBe(0);
  });

  it("stays a whole number for the largest cart", () => {
    const lines = Array.from({ length: MAX_LINES }, (_, n) => ({
      kind: "variant" as const,
      id: id(n),
      quantity: MAX_QUANTITY,
    }));
    const summary = summarise(
      lines,
      new Map(lines.map((line) => info(line, 10_000_000))),
    );
    expect(Number.isSafeInteger(summary.subtotalXaf)).toBe(true);
    expect(summary.subtotalXaf).toBe(MAX_LINES * MAX_QUANTITY * 10_000_000);
    expect(countItems(lines)).toBe(MAX_LINES * MAX_QUANTITY);
  });
});

describe("parseStoredCart", () => {
  const good = { kind: "variant", id: id(1), quantity: 2, seenPriceXaf: 1000 };

  it("reads what serialiseCart wrote", () => {
    const lines = addLine(addLine([], variant(1), 2).lines, set(2), 1).lines;
    expect(parseStoredCart(serialiseCart(lines))).toEqual(lines);
  });

  it.each([
    ["nothing", null],
    ["an empty string", ""],
    ["broken JSON", '{"v":1,"lines":[{'],
    ["a number", "42"],
    ["null", "null"],
    ["an array", "[1,2]"],
    ["lines that are not a list", '{"lines":"x"}'],
    ["another app's data", '{"cart":[{"sku":"A1"}]}'],
  ])("gives an empty cart for %s", (_, raw) => {
    expect(parseStoredCart(raw)).toEqual([]);
  });

  it("drops lines that make no sense and keeps the rest", () => {
    const raw = JSON.stringify({
      v: 1,
      lines: [
        good,
        null,
        "variant",
        { ...good, id: "not-a-uuid" },
        { ...good, id: id(3), kind: "gift" },
        { ...good, id: id(4), quantity: "2" },
        { ...good, id: id(5), quantity: 0 },
        { ...good, id: id(6), quantity: -1 },
        { ...good, id: id(7), quantity: Number.MAX_VALUE },
        { kind: "set", id: id(8), quantity: 1 },
      ],
    });
    expect(parseStoredCart(raw)).toEqual([
      good,
      {
        kind: "variant",
        id: id(7),
        quantity: MAX_QUANTITY,
        seenPriceXaf: 1000,
      },
      { kind: "set", id: id(8), quantity: 1 },
    ]);
  });

  it("ignores a stored price that is not a whole positive amount", () => {
    for (const seenPriceXaf of [-5, 0, 10.5, "1000", null]) {
      const [line] = parseStoredCart(
        JSON.stringify({ lines: [{ ...good, seenPriceXaf }] }),
      );
      expect(line).toEqual({ kind: "variant", id: id(1), quantity: 2 });
    }
  });

  it("merges repeated lines within the limit", () => {
    const raw = JSON.stringify({ lines: [good, { ...good, quantity: 19 }] });
    expect(parseStoredCart(raw)).toEqual([{ ...good, quantity: MAX_QUANTITY }]);
  });

  it("keeps no more lines than the cart allows", () => {
    const lines = Array.from({ length: MAX_LINES + 10 }, (_, n) => ({
      kind: "variant",
      id: id(n),
      quantity: 1,
    }));
    expect(parseStoredCart(JSON.stringify({ lines }))).toHaveLength(MAX_LINES);
  });

  it("reads data without a version, as from an earlier build", () => {
    expect(parseStoredCart(JSON.stringify({ lines: [good] }))).toEqual([good]);
  });

  it("uses a key of its own", () => {
    expect(CART_STORAGE_KEY).toBe("kenta-cart");
  });
});
