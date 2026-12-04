import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createTestDatabase, hash, server, type TestDatabase } from "./helpers";

let db: TestDatabase;

beforeAll(async () => {
  db = await createTestDatabase();
});
afterAll(() => db.close());

const advance = (orderId: string, from: string) =>
  db.as(db.people.staff, "select advance_order($1, $2)", [orderId, from]);
const cancel = (orderId: string) =>
  db.as(db.people.staff, "select cancel_order($1, 'Test')", [orderId]);
const quote = (orderId: string, fee: number) =>
  db.as(db.people.staff, "select set_delivery_quote($1, $2)", [orderId, fee]);
const review = (proofId: string, approve: boolean, reason?: string) =>
  db.as(db.people.staff, "select review_payment_proof($1, $2, $3)", [
    proofId,
    approve,
    reason ?? null,
  ]);

async function cashOrder() {
  const { variantId } = await db.addVariant();
  const order = await db.createOrder({
    items: [{ variant_id: variantId, quantity: 1 }],
    method: "cash_on_delivery",
  });
  return order.order_id;
}

describe("create_order", () => {
  test("calculates totals itself and ignores a price from the browser", async () => {
    const { variantId } = await db.addVariant({ price_xaf: 5000 });
    const setId = await db.addSet([{ variantId, quantity: 2 }], 9000);
    const order = await db.createOrder({
      items: [
        { variant_id: variantId, quantity: 2, price_xaf: 1, unit_price_xaf: 1 },
        { set_id: setId, quantity: 1, price_xaf: 1 },
      ],
    });
    expect(order).toMatchObject({
      order_status: "awaiting_payment",
      subtotal_xaf: 19000,
      delivery_fee_xaf: 1000,
      total_xaf: 20000,
      is_new: true,
    });
    expect(order.order_number).toMatch(/^KBC-\d{6}$/);
  });

  test("keeps the price and name the customer saw", async () => {
    const { variantId } = await db.addVariant({ price_xaf: 5000 });
    const { order_id } = await db.createOrder({
      items: [{ variant_id: variantId, quantity: 1 }],
    });
    await db.sql("update product_variants set price_xaf = 8000 where id = $1", [
      variantId,
    ]);
    const items = await db.sql(
      "select name_fr, unit_price_xaf, line_total_xaf from order_items where order_id = $1",
      [order_id],
    );
    expect(items).toEqual([
      { name_fr: "Produit test", unit_price_xaf: 5000, line_total_xaf: 5000 },
    ]);
  });

  test("two simultaneous orders for the last item produce one order", async () => {
    const { variantId } = await db.addVariant({ track_stock: true, stock: 1 });
    const results = await Promise.allSettled(
      [1, 2].map(() =>
        db.createOrder({ items: [{ variant_id: variantId, quantity: 1 }] }),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failure = results.find((r) => r.status === "rejected");
    expect(failure?.reason).toHaveProperty("message", "out_of_stock");
    expect(await db.stockOf(variantId)).toBe(0);
  });

  test("never oversells or deadlocks under a rush for overlapping sets", async () => {
    const a = await db.addVariant({ track_stock: true, stock: 10 });
    const b = await db.addVariant({ track_stock: true, stock: 10 });
    const first = await db.addSet([
      { variantId: a.variantId, quantity: 1 },
      { variantId: b.variantId, quantity: 1 },
    ]);
    const second = await db.addSet([
      { variantId: b.variantId, quantity: 1 },
      { variantId: a.variantId, quantity: 1 },
    ]);
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, (_, index) =>
        db.createOrder({
          items: [{ set_id: index % 2 ? first : second, quantity: 1 }],
        }),
      ),
    );
    const failures = results.filter((r) => r.status === "rejected");
    expect(failures).toHaveLength(10);
    for (const { reason } of failures) {
      expect(reason).toHaveProperty("message", "out_of_stock");
    }
    expect(await db.stockOf(a.variantId)).toBe(0);
    expect(await db.stockOf(b.variantId)).toBe(0);
  });

  test("counts stock across a set and a single item together", async () => {
    const { variantId } = await db.addVariant({ track_stock: true, stock: 2 });
    const setId = await db.addSet([{ variantId, quantity: 2 }]);
    await expect(
      db.createOrder({
        items: [
          { set_id: setId, quantity: 1 },
          { variant_id: variantId, quantity: 1 },
        ],
      }),
    ).rejects.toThrow("out_of_stock");
    expect(await db.stockOf(variantId)).toBe(2);
  });

  test("repeating an idempotency key returns the first order", async () => {
    const { variantId } = await db.addVariant({ track_stock: true, stock: 5 });
    const input = {
      key: randomUUID(),
      tokenHash: hash("repeat"),
      items: [{ variant_id: variantId, quantity: 1 }],
      email: "customer@example.com",
    };
    const results = await Promise.all(
      Array.from({ length: 6 }, () => db.createOrder(input)),
    );
    expect(new Set(results.map((r) => r.order_number)).size).toBe(1);
    expect(results.filter((r) => r.is_new)).toHaveLength(1);
    expect(await db.stockOf(variantId)).toBe(4);

    const later = await db.createOrder(input);
    expect(later).toMatchObject({
      order_number: results[0]?.order_number,
      is_new: false,
    });
    const emails = await db.sql(
      "select template from email_outbox where order_id = $1 order by template",
      [later.order_id],
    );
    expect(emails).toHaveLength(2);
  });

  test("queues the clinic email before an order address is set", async () => {
    const { variantId } = await db.addVariant();
    const { order_id } = await db.createOrder({
      items: [{ variant_id: variantId, quantity: 1 }],
    });
    expect(
      await db.sql(
        "select template, recipient from email_outbox where order_id = $1",
        [order_id],
      ),
    ).toEqual([{ template: "order-received-clinic", recipient: null }]);
  });

  test("refuses what cannot be sold", async () => {
    const off = await db.addVariant({ available: false });
    const draft = await db.addVariant({}, "draft");
    const inside = await db.addSet([{ variantId: off.variantId, quantity: 1 }]);
    for (const item of [
      { variant_id: off.variantId, quantity: 1 },
      { variant_id: draft.variantId, quantity: 1 },
      { variant_id: randomUUID(), quantity: 1 },
      { set_id: randomUUID(), quantity: 1 },
      { set_id: inside, quantity: 1 },
    ]) {
      await expect(db.createOrder({ items: [item] })).rejects.toThrow(
        "unavailable_product",
      );
    }
  });

  test("refuses payment methods that are not offered", async () => {
    const { variantId } = await db.addVariant();
    const items = [{ variant_id: variantId, quantity: 1 }];
    for (const zoneId of [db.zones.fixedNoCash, db.zones.quoted]) {
      await expect(
        db.createOrder({ items, zoneId, method: "cash_on_delivery" }),
      ).rejects.toThrow("cod_not_allowed");
    }
    await expect(
      db.createOrder({ items, method: "orange_money" }),
    ).rejects.toThrow("payment_method_unavailable");
  });

  test("refuses bad input with a clean code", async () => {
    const { variantId } = await db.addVariant();
    const items = [{ variant_id: variantId, quantity: 1 }];
    const bad: Parameters<TestDatabase["createOrder"]>[0][] = [
      { items: [] },
      { items: {} },
      { items: null },
      { items: ["text"] },
      { items: [{ variant_id: "not-an-id", quantity: 1 }] },
      { items: [{ variant_id: variantId }] },
      { items: [{ variant_id: variantId, quantity: 0 }] },
      { items: [{ variant_id: variantId, quantity: -3 }] },
      { items: [{ variant_id: variantId, quantity: 1.5 }] },
      { items: [{ variant_id: variantId, quantity: 99999999999 }] },
      { items: Array(2).fill({ variant_id: variantId, quantity: 30 }) },
      { items: [{ variant_id: variantId, set_id: variantId, quantity: 1 }] },
      { items, name: "   " },
      { items, phone: "600000000" },
      { items, email: "nonsense" },
      { items, tokenHash: "short" },
      { items, zoneId: db.zones.closed },
      { items, zoneId: randomUUID() },
    ];
    for (const input of bad) {
      await expect(
        db.createOrder(input),
        JSON.stringify(input),
      ).rejects.toThrow(/^invalid_input$/);
    }
  });
});

describe("status moves", () => {
  test("cash order goes from new to delivered, one step at a time", async () => {
    const orderId = await cashOrder();
    for (const [from, to] of [
      ["new", "confirmed"],
      ["confirmed", "preparing"],
      ["preparing", "out_for_delivery"],
      ["out_for_delivery", "delivered"],
    ] as const) {
      await advance(orderId, from);
      expect(await db.statusOf(orderId)).toBe(to);
    }
    await expect(advance(orderId, "delivered")).rejects.toThrow(
      "invalid_transition",
    );
    await expect(cancel(orderId)).rejects.toThrow("invalid_transition");

    const events = await db.sql<{ to_status: string }>(
      "select to_status from order_events where order_id = $1 order by created_at",
      [orderId],
    );
    expect(events.map((event) => event.to_status)).toEqual([
      "new",
      "confirmed",
      "preparing",
      "out_for_delivery",
      "delivered",
    ]);
  });

  test("a double tap moves an order one step", async () => {
    const orderId = await cashOrder();
    const results = await Promise.allSettled([
      advance(orderId, "new"),
      advance(orderId, "new"),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.statusOf(orderId)).toBe("confirmed");
  });

  test("mobile money cannot skip payment", async () => {
    const { variantId } = await db.addVariant();
    const { order_id } = await db.createOrder({
      items: [{ variant_id: variantId, quantity: 1 }],
    });
    await expect(advance(order_id, "awaiting_payment")).rejects.toThrow(
      "invalid_transition",
    );
    await expect(quote(order_id, 0)).rejects.toThrow("invalid_transition");
  });

  test("a quoted order has no total until staff set the fee", async () => {
    const { variantId } = await db.addVariant({ price_xaf: 5000 });
    const tokenHash = hash(randomUUID());
    const order = await db.createOrder({
      items: [{ variant_id: variantId, quantity: 1 }],
      zoneId: db.zones.quoted,
      tokenHash,
    });
    expect(order).toMatchObject({
      order_status: "awaiting_quote",
      total_xaf: null,
    });
    await expect(
      db.submitProof(order.order_id, tokenHash, "EARLY0001"),
    ).rejects.toThrow("invalid_transition");
    await expect(quote(order.order_id, -1)).rejects.toThrow("invalid_input");

    await quote(order.order_id, 3500);
    const [row] = await db.sql(
      "select status, total_xaf from orders where id = $1",
      [order.order_id],
    );
    expect(row).toEqual({ status: "awaiting_payment", total_xaf: 8500 });
    await expect(quote(order.order_id, 1)).rejects.toThrow(
      "invalid_transition",
    );
  });

  test("cancelling returns exactly what was reserved, once", async () => {
    const { variantId } = await db.addVariant({ track_stock: true, stock: 10 });
    const setId = await db.addSet([{ variantId, quantity: 2 }]);
    const { order_id } = await db.createOrder({
      items: [
        { set_id: setId, quantity: 2 },
        { variant_id: variantId, quantity: 1 },
      ],
    });
    expect(await db.stockOf(variantId)).toBe(5);

    // The set changes after the order was placed.
    await db.sql("update set_items set quantity = 9 where set_id = $1", [
      setId,
    ]);
    const results = await Promise.allSettled([
      cancel(order_id),
      cancel(order_id),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.stockOf(variantId)).toBe(10);
  });

  test("an unquoted order can be cancelled", async () => {
    const { variantId } = await db.addVariant();
    const { order_id } = await db.createOrder({
      items: [{ variant_id: variantId, quantity: 1 }],
      zoneId: db.zones.quoted,
    });
    await cancel(order_id);
    expect(await db.statusOf(order_id)).toBe("cancelled");
  });
});

describe("payment proof", () => {
  test("rejected, sent again, then approved", async () => {
    const { orderId, tokenHash, proofId } = await db.orderInReview(
      "FIRST0001",
      "customer@example.com",
    );
    expect(await db.statusOf(orderId)).toBe("payment_review");
    await expect(review(proofId, false)).rejects.toThrow("invalid_input");

    await review(proofId, false, "Wrong amount");
    expect(await db.statusOf(orderId)).toBe("awaiting_payment");

    const secondId = await db.submitProof(orderId, tokenHash, "SECOND0002");
    await review(secondId, true);
    expect(await db.statusOf(orderId)).toBe("confirmed");

    const [proof] = await db.sql(
      "select status, reviewed_by from payment_proofs where id = $1",
      [secondId],
    );
    const { staff } = db.people;
    expect(proof).toEqual({
      status: "approved",
      reviewed_by: staff.role === "authenticated" ? staff.userId : null,
    });
    const emails = await db.sql<{ template: string }>(
      "select template from email_outbox where order_id = $1 and recipient is not null order by created_at",
      [orderId],
    );
    expect(emails.map((email) => email.template)).toEqual([
      "order-received-customer",
      "payment-rejected",
      "payment-confirmed",
    ]);
  });

  test("the second of two simultaneous reviews is refused", async () => {
    const { proofId } = await db.orderInReview("RACE0001");
    const results = await Promise.allSettled([
      review(proofId, true),
      review(proofId, false, "No money"),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failure = results.find((r) => r.status === "rejected");
    expect(failure?.reason).toHaveProperty("message", "invalid_transition");
  });

  test("one transaction cannot pay for two orders, however it is typed", async () => {
    const first = await db.orderInReview("mp24-1204.A1");
    const second = await db.orderInReview("MP24 1204 a1");
    const results = await Promise.allSettled([
      review(first.proofId, true),
      review(second.proofId, true),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failure = results.find((r) => r.status === "rejected");
    expect(failure?.reason).toHaveProperty("message", "duplicate_transaction");
  });

  test("needs the order's own token and folder", async () => {
    const { variantId } = await db.addVariant();
    const tokenHash = hash(randomUUID());
    await db.createOrder({
      items: [{ variant_id: variantId, quantity: 1 }],
      tokenHash,
    });
    const submit = (token: string, path: string) =>
      db.as(server, "select submit_payment_proof($1, 'TOKEN0001', $2)", [
        token,
        path,
      ]);
    await expect(submit(hash("guess"), "a/b.jpg")).rejects.toThrow("not_found");
    await expect(submit(tokenHash, `${randomUUID()}/b.jpg`)).rejects.toThrow(
      "invalid_file",
    );
  });

  test("sending the same proof twice is harmless", async () => {
    const { orderId, tokenHash } = await db.orderInReview("TWICE0001");
    const [proof] = await db.sql<{ storage_path: string }>(
      "select storage_path from payment_proofs where order_id = $1",
      [orderId],
    );
    await db.as(server, "select submit_payment_proof($1, $2, $3)", [
      tokenHash,
      "TWICE0001",
      proof?.storage_path,
    ]);
    expect(
      await db.sql("select id from payment_proofs where order_id = $1", [
        orderId,
      ]),
    ).toHaveLength(1);
  });
});

test("staff notes are added to the history", async () => {
  const orderId = await cashOrder();
  await db.as(db.people.staff, "select add_order_note($1, 'Call first')", [
    orderId,
  ]);
  await expect(
    db.as(db.people.staff, "select add_order_note($1, ' ')", [orderId]),
  ).rejects.toThrow("invalid_input");
  await expect(
    db.as(db.people.staff, "select add_order_note($1, 'Hi')", [randomUUID()]),
  ).rejects.toThrow("not_found");
});
