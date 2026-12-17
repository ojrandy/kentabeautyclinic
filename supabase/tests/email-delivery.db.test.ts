import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "vitest";
import {
  createTestDatabase,
  server,
  visitor,
  type TestDatabase,
} from "./helpers";

let db: TestDatabase;

beforeAll(async () => {
  db = await createTestDatabase();
});
afterAll(() => db.close());

// Each test starts from an empty outbox, so claims only see its own emails.
beforeEach(async () => {
  await db.sql("delete from email_outbox");
});

type Claimed = {
  id: string;
  template: string;
  attempts: number;
  claim_id: string;
  status: string;
};

const claim = (limit = 10, lease = 300) =>
  db.as<Claimed>(server, "select * from claim_emails($1, $2)", [limit, lease]);

const finish = (row: Claimed, error: string | null = null, permanent = false) =>
  db
    .as<{ finish_email: boolean }>(
      server,
      "select finish_email($1, $2, $3, $4)",
      [row.id, row.claim_id, error, permanent],
    )
    .then(([result]) => result?.finish_email);

const outbox = async (id: string) =>
  (
    await db.sql<{
      status: string;
      attempts: number;
      last_error: string | null;
      sent_at: Date | null;
      wait_minutes: number;
    }>(
      `select status, attempts, last_error, sent_at,
         round(extract(epoch from next_attempt_at - now()) / 60)::int as wait_minutes
       from email_outbox where id = $1`,
      [id],
    )
  )[0];

/** Makes every queued email due now, as if its wait had passed. */
const makeDue = () =>
  db.sql(
    "update email_outbox set next_attempt_at = now() - interval '1 second'",
  );

async function newOrder(email: string | null = "customer@example.com") {
  const { variantId } = await db.addVariant();
  return db.createOrder({
    items: [{ variant_id: variantId, quantity: 1 }],
    email,
  });
}

describe("claim_emails", () => {
  test("claims an order's two emails and counts the attempt", async () => {
    await newOrder();
    const rows = await claim();
    expect(rows.map((row) => row.template).sort()).toEqual([
      "order-received-clinic",
      "order-received-customer",
    ]);
    expect(rows.every((row) => row.status === "sending")).toBe(true);
    expect(rows.every((row) => row.attempts === 1)).toBe(true);
    expect(new Set(rows.map((row) => row.claim_id)).size).toBe(1);
    // Claimed rows are not due again until the lease ends.
    expect(await claim()).toEqual([]);
  });

  test("two runs at once never claim the same email", async () => {
    for (let index = 0; index < 10; index += 1) await newOrder();
    const runs = await Promise.all(Array.from({ length: 6 }, () => claim(50)));
    const ids = runs.flat().map((row) => row.id);
    expect(ids).toHaveLength(20);
    expect(new Set(ids).size).toBe(20);
  });

  test("respects the limit", async () => {
    for (let index = 0; index < 3; index += 1) await newOrder();
    expect(await claim(4)).toHaveLength(4);
    expect(await claim(4)).toHaveLength(2);
  });

  test("is refused to visitors and staff", async () => {
    await expect(
      db.as(visitor, "select * from claim_emails()"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.as(db.people.owner, "select * from claim_emails()"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.as(
        db.people.owner,
        "select finish_email(gen_random_uuid(), gen_random_uuid())",
      ),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("finish_email", () => {
  test("marks a sent email sent", async () => {
    await newOrder(null);
    const [row] = await claim();
    expect(await finish(row!)).toBe(true);
    const saved = await outbox(row!.id);
    expect(saved?.status).toBe("sent");
    expect(saved?.sent_at).not.toBeNull();
    expect(await claim()).toEqual([]);
  });

  test("retries a failure after a growing wait, then gives up", async () => {
    await newOrder(null);
    const waits: number[] = [];
    let id = "";
    for (let attempt = 1; attempt <= 8; attempt += 1) {
      await makeDue();
      const [row] = await claim();
      expect(row?.attempts).toBe(attempt);
      id = row!.id;
      expect(await finish(row!, "resend: down")).toBe(true);
      const saved = await outbox(id);
      if (attempt < 8) {
        expect(saved?.status).toBe("queued");
        waits.push(saved!.wait_minutes);
      } else {
        expect(saved?.status).toBe("failed");
      }
    }
    expect(waits).toEqual([1, 5, 15, 60, 180, 360, 720]);
    expect((await outbox(id))?.last_error).toBe("resend: down");
    await makeDue();
    expect(await claim()).toEqual([]);
  });

  test("does not retry a permanent failure", async () => {
    await newOrder(null);
    const [row] = await claim();
    await finish(row!, "validation_error", true);
    expect((await outbox(row!.id))?.status).toBe("failed");
  });

  test("a run whose lease ran out cannot overwrite the run that took over", async () => {
    await newOrder(null);
    const [first] = await claim(10, 30);
    await makeDue();
    const [second] = await claim();
    expect(second?.id).toBe(first!.id);
    expect(second?.attempts).toBe(2);
    expect(await finish(first!, "late failure")).toBe(false);
    expect(await finish(second!)).toBe(true);
    expect((await outbox(first!.id))?.status).toBe("sent");
  });

  test("a run that died on the last attempt leaves the email failed", async () => {
    await newOrder(null);
    const [row] = await claim();
    await db.sql(
      "update email_outbox set attempts = 8, next_attempt_at = now() - interval '1 second' where id = $1",
      [row!.id],
    );
    expect(await claim()).toEqual([]);
    expect((await outbox(row!.id))?.status).toBe("failed");
  });
});

describe("resend_order_email", () => {
  const emailsOf = (orderId: string) =>
    db.sql<{
      id: string;
      template: string;
      recipient: string | null;
      status: string;
    }>(
      "select id, template, recipient, status from email_outbox where order_id = $1 order by created_at",
      [orderId],
    );

  test("staff queue a fresh copy of a sent email", async () => {
    const order = await newOrder();
    for (const row of await claim()) await finish(row);
    const [clinic, customer] = await emailsOf(order.order_id);

    const [{ resend_order_email: copy }] = (await db.as<{
      resend_order_email: string;
    }>(db.people.staff, "select resend_order_email($1)", [customer!.id])) as [
      { resend_order_email: string },
    ];
    const rows = await emailsOf(order.order_id);
    expect(rows).toHaveLength(3);
    const added = rows.find((row) => row.id === copy);
    expect(added).toMatchObject({
      template: "order-received-customer",
      recipient: "customer@example.com",
      status: "queued",
    });

    // A clinic copy goes to the address read when sending.
    await db.as(db.people.staff, "select resend_order_email($1)", [clinic!.id]);
    const clinicCopy = (await emailsOf(order.order_id)).at(-1);
    expect(clinicCopy).toMatchObject({
      template: "order-received-clinic",
      recipient: null,
    });
  });

  test("refuses a second copy while one waits to be sent", async () => {
    const order = await newOrder();
    const [, customer] = await emailsOf(order.order_id);
    await expect(
      db.as(db.people.staff, "select resend_order_email($1)", [customer!.id]),
    ).rejects.toThrow(/already_queued/);
  });

  test("refuses visitors, former staff and payment account alerts", async () => {
    const order = await newOrder();
    const [, customer] = await emailsOf(order.order_id);
    await expect(
      db.as(visitor, "select resend_order_email($1)", [customer!.id]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.as(db.people.formerStaff, "select resend_order_email($1)", [
        customer!.id,
      ]),
    ).rejects.toThrow(/unauthorised/);

    const [alert] = await db.sql<{ id: string }>(
      `insert into email_outbox (dedupe_key, template, locale)
       values ('payment-account-clinic:test', 'payment-account-clinic', 'en')
       returning id`,
    );
    await expect(
      db.as(db.people.owner, "select resend_order_email($1)", [alert!.id]),
    ).rejects.toThrow(/not_found/);
  });

  test("staff read an order's emails, visitors and alerts stay hidden", async () => {
    const order = await newOrder();
    await db.sql(
      `insert into email_outbox (dedupe_key, template, locale)
       values ('payment-account-clinic:hidden', 'payment-account-clinic', 'en')`,
    );
    const seen = await db.as<{ template: string }>(
      db.people.staff,
      "select template from email_outbox",
    );
    expect(seen.map((row) => row.template).sort()).toEqual([
      "order-received-clinic",
      "order-received-customer",
    ]);
    expect(
      await db.as(db.people.formerStaff, "select id from email_outbox"),
    ).toEqual([]);
    await expect(db.as(visitor, "select id from email_outbox")).rejects.toThrow(
      /permission denied/,
    );
    // Staff cannot read the claim or the message's details.
    await expect(
      db.as(db.people.staff, "select payload from email_outbox"),
    ).rejects.toThrow(/permission denied/);
    expect(order.order_id).toBeTruthy();
  });
});
