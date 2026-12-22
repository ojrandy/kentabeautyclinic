import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createTestDatabase, visitor, type TestDatabase } from "./helpers";

// Known orders with totals worked out by hand. Confirmation times are moved to
// fixed moments in March 2026 so the sums do not depend on today's date.
//
//   A  COD, Buea (fee 1,000)       2 × A (5,000)          = 10,000  confirmed 2 Mar 09:00 local
//   B  MoMo, Buea (fee 1,000)      1 × A + 1 × B (3,000)  =  8,000  confirmed 2 Mar 23:30 local
//   C  COD, Buea                   1 × B                  =  3,000  confirmed 1 Mar 23:30 UTC,
//                                                                    which is 2 Mar 00:30 in Buea
//   D  COD, Buea                   3 × B                  =  9,000  confirmed 4 Mar, then cancelled
//   E  COD, Buea                   1 × A                  =  5,000  never confirmed
//   F  COD, Buea                   2 × B                  =  6,000  confirmed 5 Mar 12:00 local
//
// 2 March: A + B + C = 3 orders, 21,000 sales, 3,000 delivery, 7,000 average.
// 1 to 7 March: adds F = 4 orders, 27,000 sales, 4,000 delivery.
// Units 1 to 7 March: A 3 (15,000), B 4 (12,000).

let db: TestDatabase;
let variantA: string;
let variantB: string;
const STAFF_PHONE = "+237677000001";
const OTHER_PHONE = "+237699000002";

async function confirmedCod(
  items: { variant_id: string; quantity: number }[],
  at: string,
  phone = STAFF_PHONE,
  name = "Awa Nfor",
) {
  const order = await db.createOrder({
    items,
    method: "cash_on_delivery",
    phone,
    name,
  });
  await db.as(db.people.staff, "select advance_order($1, 'new')", [
    order.order_id,
  ]);
  await moveConfirmation(order.order_id, at);
  return order.order_id;
}

async function moveConfirmation(orderId: string, at: string) {
  await db.sql(
    "update order_events set created_at = $2 where order_id = $1 and to_status = 'confirmed'",
    [orderId, at],
  );
}

beforeAll(async () => {
  db = await createTestDatabase();
  variantA = (await db.addVariant({ price_xaf: 5000 })).variantId;
  variantB = (await db.addVariant({ price_xaf: 3000 })).variantId;

  await confirmedCod(
    [{ variant_id: variantA, quantity: 2 }],
    "2026-03-02 09:00+01",
  );

  const momo = await db.createOrder({
    items: [
      { variant_id: variantA, quantity: 1 },
      { variant_id: variantB, quantity: 1 },
    ],
    tokenHash: "b".repeat(64),
    phone: OTHER_PHONE,
    name: "Jean Mbah",
  });
  const proof = await db.submitProof(
    momo.order_id,
    "b".repeat(64),
    "SALES0002",
  );
  await db.as(db.people.staff, "select review_payment_proof($1, true)", [
    proof,
  ]);
  await moveConfirmation(momo.order_id, "2026-03-02 23:30+01");

  await confirmedCod(
    [{ variant_id: variantB, quantity: 1 }],
    "2026-03-01 23:30+00",
  );

  const cancelled = await confirmedCod(
    [{ variant_id: variantB, quantity: 3 }],
    "2026-03-04 10:00+01",
  );
  await db.as(db.people.staff, "select cancel_order($1, 'Changed mind')", [
    cancelled,
  ]);

  await db.createOrder({
    items: [{ variant_id: variantA, quantity: 1 }],
    method: "cash_on_delivery",
    phone: STAFF_PHONE,
    name: "Awa N.",
  });

  await confirmedCod(
    [{ variant_id: variantB, quantity: 2 }],
    "2026-03-05 12:00+01",
  );
});
afterAll(() => db.close());

type Totals = { orders: string; sales_xaf: string; delivery_xaf: string };

const totals = async (from: string, to: string) => {
  const [row] = await db.as<Totals>(
    db.people.staff,
    "select * from sales_totals($1, $2)",
    [from, to],
  );
  return row;
};

describe("sales_totals", () => {
  test("matches the hand calculation for one day, in Buea time", async () => {
    expect(await totals("2026-03-02", "2026-03-02")).toEqual({
      orders: "3",
      sales_xaf: "21000",
      delivery_xaf: "3000",
    });
  });

  test("counts a confirmation at 23:30 UTC on the next Buea day", async () => {
    expect(await totals("2026-03-01", "2026-03-01")).toEqual({
      orders: "0",
      sales_xaf: "0",
      delivery_xaf: "0",
    });
  });

  test("leaves out cancelled and unconfirmed orders across a week", async () => {
    expect(await totals("2026-03-01", "2026-03-07")).toEqual({
      orders: "4",
      sales_xaf: "27000",
      delivery_xaf: "4000",
    });
  });

  test("refuses a reversed or over-long range", async () => {
    await expect(totals("2026-03-07", "2026-03-01")).rejects.toThrow(
      /invalid_range/,
    );
    await expect(totals("2025-01-01", "2026-03-01")).rejects.toThrow(
      /invalid_range/,
    );
  });

  test("shows nothing to a deactivated account and refuses visitors", async () => {
    const [row] = await db.as<Totals>(
      db.people.formerStaff,
      "select * from sales_totals('2026-03-01', '2026-03-07')",
    );
    expect(row?.orders).toBe("0");
    await expect(
      db.as(visitor, "select * from sales_totals('2026-03-01', '2026-03-07')"),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("sales_series", () => {
  test("fills every day of the range, including quiet ones", async () => {
    const rows = await db.as<{
      bucket: string;
      orders: string;
      sales_xaf: string;
    }>(
      db.people.staff,
      "select bucket::text as bucket, orders, sales_xaf from sales_series('2026-03-01', '2026-03-07', 'day')",
    );
    expect(rows.map((row) => [row.bucket, row.sales_xaf])).toEqual([
      ["2026-03-01 00:00:00", "0"],
      ["2026-03-02 00:00:00", "21000"],
      ["2026-03-03 00:00:00", "0"],
      ["2026-03-04 00:00:00", "0"],
      ["2026-03-05 00:00:00", "6000"],
      ["2026-03-06 00:00:00", "0"],
      ["2026-03-07 00:00:00", "0"],
    ]);
  });

  test("gives 24 hours for one day", async () => {
    const rows = await db.as<{ bucket: string; sales_xaf: string }>(
      db.people.staff,
      "select bucket::text as bucket, sales_xaf from sales_series('2026-03-02', '2026-03-02', 'hour')",
    );
    expect(rows).toHaveLength(24);
    expect(rows.filter((row) => row.sales_xaf !== "0")).toEqual([
      { bucket: "2026-03-02 00:00:00", sales_xaf: "3000" },
      { bucket: "2026-03-02 09:00:00", sales_xaf: "10000" },
      { bucket: "2026-03-02 23:00:00", sales_xaf: "8000" },
    ]);
  });

  test("refuses an unknown bucket and hours over a long range", async () => {
    for (const bucket of ["month", "hour"]) {
      await expect(
        db.as(
          db.people.staff,
          "select * from sales_series('2026-03-01', '2026-03-31', $1)",
          [bucket],
        ),
      ).rejects.toThrow(/invalid_range/);
    }
  });
});

describe("best_sellers", () => {
  test("ranks by units, with money and order counts", async () => {
    const rows = await db.as<{
      variant_id: string;
      units: string;
      sales_xaf: string;
      orders: string;
    }>(
      db.people.staff,
      "select variant_id, units, sales_xaf, orders from best_sellers('2026-03-01', '2026-03-07')",
    );
    expect(rows).toEqual([
      { variant_id: variantB, units: "4", sales_xaf: "12000", orders: "3" },
      { variant_id: variantA, units: "3", sales_xaf: "15000", orders: "2" },
    ]);
  });
});

describe("customer_list", () => {
  type Customer = {
    phone: string;
    name: string;
    orders: string;
    bought_orders: string;
    bought_xaf: string;
    total: string;
  };
  const list = (q = "", phone: string | null = null) =>
    db.as<Customer>(
      db.people.staff,
      "select phone, name, orders, bought_orders, bought_xaf, total from customer_list($1, 20, 0, $2)",
      [q, phone],
    );

  test("groups orders by phone, with the latest name and confirmed spend", async () => {
    const rows = await list();
    const awa = rows.find((row) => row.phone === STAFF_PHONE);
    // A, C, D (cancelled), E (new), F: bought A 10,000 + C 3,000 + F 6,000.
    expect(awa).toEqual({
      phone: STAFF_PHONE,
      name: "Awa Nfor",
      orders: "5",
      bought_orders: "3",
      bought_xaf: "19000",
      total: "2",
    });
  });

  test("finds a customer by any name they used, or by phone digits", async () => {
    expect((await list("awa n.")).map((row) => row.phone)).toEqual([
      STAFF_PHONE,
    ]);
    expect((await list("699 000")).map((row) => row.phone)).toEqual([
      OTHER_PHONE,
    ]);
    expect(await list("nobody")).toEqual([]);
  });

  test("picks one customer by exact phone", async () => {
    const rows = await list("", OTHER_PHONE);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.bought_xaf).toBe("8000");
  });

  test("shows nothing to a deactivated account and refuses visitors", async () => {
    expect(
      await db.as(db.people.formerStaff, "select * from customer_list()"),
    ).toEqual([]);
    await expect(
      db.as(visitor, "select * from customer_list()"),
    ).rejects.toThrow(/permission denied/);
  });
});
