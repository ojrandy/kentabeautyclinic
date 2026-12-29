import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  createTestDatabase,
  server,
  visitor,
  type Caller,
  type TestDatabase,
} from "./helpers";

let db: TestDatabase;

beforeAll(async () => {
  db = await createTestDatabase();
  await db.orderInReview("ACCESS0001", "customer@example.com");
  await db.sql(
    "insert into storage.objects (bucket_id, name) values ('payment-proofs', 'a/b.jpg')",
  );
});
afterAll(() => db.close());

/** How many rows the caller sees. "denied" means no permission at all. */
async function visible(caller: Caller, table: string) {
  try {
    const rows = await db.as(caller, `select * from ${table}`);
    return rows.length;
  } catch (error) {
    if (error instanceof Error && /permission denied/.test(error.message)) {
      return "denied";
    }
    throw error;
  }
}

const privateTables = [
  "orders",
  "order_items",
  "order_events",
  "payment_proofs",
  "stock_reservations",
  "payment_accounts",
  "profiles",
  "site_settings",
  "audit_log",
  "email_outbox",
  "rate_limits",
];

test("every public table has row level security", async () => {
  const open = await db.sql(
    `select relname from pg_class
     where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')
       and not relrowsecurity`,
  );
  expect(open).toEqual([]);
});

test("every security definer function has an empty search_path", async () => {
  const unsafe = await db.sql(
    `select proname from pg_proc
     where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
       and prosecdef
       and not coalesce(proconfig, '{}') @> array['search_path=""']`,
  );
  expect(unsafe).toEqual([]);
});

test("only the intended functions can be called through the API", async () => {
  const callable = async (role: string) =>
    (
      await db.sql<{ proname: string }>(
        `select proname from pg_proc
         where pronamespace = 'public'::regnamespace
           and has_function_privilege($1, oid, 'execute')
         order by proname`,
        [role],
      )
    ).map((row) => row.proname);

  expect(await callable("anon")).toEqual([]);
  expect(await callable("authenticated")).toEqual([
    "add_order_note",
    "adjust_stock",
    "advance_order",
    "best_sellers",
    "cancel_order",
    "confirmed_orders_between",
    "customer_list",
    "is_owner",
    "is_staff",
    "order_delivery_zones",
    "order_status_counts",
    "resend_order_email",
    "review_payment_proof",
    "sales_series",
    "sales_totals",
    "save_delivery_zone",
    "save_product",
    "save_service",
    "save_set",
    "save_site_settings",
    "set_delivery_quote",
    "staff_names",
  ]);
});

describe("visitor", () => {
  test.each(privateTables)("cannot read %s", async (table) => {
    expect(await visible(visitor, table)).toBe("denied");
  });

  test("reads the active catalogue only", async () => {
    const active = await db.addVariant();
    const draft = await db.addVariant({}, "draft");
    const ids = (
      await db.as<{ id: string }>(visitor, "select id from products")
    ).map((row) => row.id);
    expect(ids).toContain(active.productId);
    expect(ids).not.toContain(draft.productId);

    const sizes = (
      await db.as<{ id: string }>(visitor, "select id from product_variants")
    ).map((row) => row.id);
    expect(sizes).toContain(active.variantId);
    expect(sizes).not.toContain(draft.variantId);
  });

  test("reads open delivery zones only", async () => {
    expect(await visible(visitor, "delivery_zones")).toBe(3);
  });

  test("cannot change the catalogue", async () => {
    await expect(
      db.as(visitor, "update product_variants set price_xaf = 1"),
    ).rejects.toThrow(/permission denied/);
  });

  test("cannot see or add payment screenshots", async () => {
    expect(await visible(visitor, "storage.objects")).toBe(0);
    await expect(
      db.as(
        visitor,
        "insert into storage.objects (bucket_id, name) values ('payment-proofs', 'x/y.jpg')",
      ),
    ).rejects.toThrow(/row-level security/);
  });

  test("cannot create an order directly", async () => {
    const { variantId } = await db.addVariant();
    await expect(
      db.createOrder(
        { items: [{ variant_id: variantId, quantity: 1 }] },
        visitor,
      ),
    ).rejects.toThrow(/permission denied/);
  });
});

describe.each(["stranger", "formerStaff"] as const)(
  "signed in without an active profile: %s",
  (person) => {
    test.each(privateTables)("sees nothing in %s", async (table) => {
      expect([0, "denied"]).toContain(await visible(db.people[person], table));
    });

    test("cannot change the catalogue or orders", async () => {
      const caller = db.people[person];
      const changed = await db.as(
        caller,
        "update products set name_en = 'Changed' returning id",
      );
      expect(changed).toEqual([]);
      await expect(
        db.as(
          caller,
          "select advance_order((select id from orders limit 1), 'new')",
        ),
      ).rejects.toThrow("unauthorised");
    });

    test("cannot see payment screenshots", async () => {
      expect(await visible(db.people[person], "storage.objects")).toBe(0);
    });
  },
);

describe("staff", () => {
  test("read orders, proofs and payment accounts", async () => {
    const { staff } = db.people;
    expect(await visible(staff, "orders")).toBeGreaterThan(0);
    expect(await visible(staff, "payment_proofs")).toBeGreaterThan(0);
    expect(await visible(staff, "payment_accounts")).toBe(1);
    expect(await visible(staff, "storage.objects")).toBe(1);
  });

  test("see only their own profile, and no audit log", async () => {
    expect(await visible(db.people.staff, "profiles")).toBe(1);
    expect(await visible(db.people.staff, "audit_log")).toBe(0);
  });

  test("change the catalogue", async () => {
    const { variantId } = await db.addVariant();
    const rows = await db.as(
      db.people.staff,
      "update product_variants set price_xaf = 6000 where id = $1 returning id",
      [variantId],
    );
    expect(rows).toHaveLength(1);
  });

  test("cannot change payment accounts at all", async () => {
    await expect(
      db.as(db.people.staff, "update payment_accounts set number = 'STOLEN'"),
    ).rejects.toThrow(/permission denied/);
  });

  test.each([
    "update delivery_zones set fee_xaf = 0 where mode = 'fixed' returning id",
    "update site_settings set order_email = 'x@example.com' returning id",
    "update profiles set role = 'owner' returning id",
  ])("cannot use owner controls: %s", async (statement) => {
    expect(await db.as(db.people.staff, statement)).toEqual([]);
  });

  test("cannot change or delete an order directly", async () => {
    await expect(
      db.as(db.people.staff, "update orders set status = 'delivered'"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.as(db.people.staff, "delete from order_events"),
    ).rejects.toThrow(/permission denied/);
  });

  test("cannot call the server-only functions", async () => {
    await expect(
      db.as(db.people.staff, "select submit_payment_proof('a', 'b', 'c')"),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("owner", () => {
  test("cannot change a payment number directly, even with a session", async () => {
    // Only the server writes accounts, after asking for the password again
    // (settings.db.test.ts).
    await expect(
      db.as(db.people.owner, "update payment_accounts set number = 'TEST-NEW'"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.as(
        db.people.owner,
        "select save_payment_account($1, 'mtn_momo', '670000000', 'X', true, null)",
        [
          db.people.owner.role === "authenticated"
            ? db.people.owner.userId
            : "",
        ],
      ),
    ).rejects.toThrow(/permission denied/);
  });

  test("cannot edit the audit log", async () => {
    await expect(
      db.as(db.people.owner, "delete from audit_log"),
    ).rejects.toThrow(/permission denied/);
  });

  test("cannot remove the last owner", async () => {
    await expect(
      db.as(
        db.people.owner,
        "update profiles set active = false where role = 'owner'",
      ),
    ).rejects.toThrow("last_owner");
  });
});

describe("catalogue rules", () => {
  test("an active product must keep a price", async () => {
    const { variantId } = await db.addVariant();
    await expect(
      db.as(
        db.people.staff,
        "update product_variants set price_xaf = null where id = $1",
        [variantId],
      ),
    ).rejects.toThrow("active_product_needs_price");
  });

  test("a product without a price cannot become active", async () => {
    await expect(db.addVariant({ price_xaf: null })).rejects.toThrow(
      "active_product_needs_price",
    );
  });

  test("an active set must keep its contents", async () => {
    const { variantId } = await db.addVariant();
    const setId = await db.addSet([{ variantId, quantity: 1 }]);
    await expect(
      db.as(db.people.staff, "delete from set_items where set_id = $1", [
        setId,
      ]),
    ).rejects.toThrow("active_set_needs_items");
  });
});

test("rate limit counts attempts, including simultaneous ones", async () => {
  const attempts = await Promise.all(
    Array.from({ length: 8 }, () =>
      db.as<{ allowed: boolean }>(
        server,
        "select check_rate_limit('test', 5, 86400) as allowed",
      ),
    ),
  );
  expect(attempts.filter(([row]) => row?.allowed)).toHaveLength(5);
});
