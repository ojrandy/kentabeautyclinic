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
});
afterAll(() => db.close());

const idOf = (caller: Caller) =>
  caller.role === "authenticated" ? caller.userId : "";

type Saved = { id: string; updated_at: Date; changed: boolean };

/** What the server does once the owner's password has been checked. */
function saveAccount(
  actor: Caller,
  values: {
    method?: "mtn_momo" | "orange_money";
    number?: string;
    name?: string;
    active?: boolean;
    updatedAt: Date | null;
  },
) {
  return db.as<Saved>(
    server,
    "select * from save_payment_account($1, $2, $3, $4, $5, $6, 'fr')",
    [
      idOf(actor),
      values.method ?? "mtn_momo",
      values.number ?? "670000001",
      values.name ?? "Kenta Beauty",
      values.active ?? true,
      values.updatedAt,
    ],
  );
}

async function account(method: string) {
  const [row] = await db.sql<{
    id: string;
    number: string;
    active: boolean;
    updated_at: Date;
  }>(
    "select id, number, active, updated_at from payment_accounts where method = $1 order by updated_at desc limit 1",
    [method],
  );
  return row;
}

const alerts = async () =>
  db.sql<{ template: string; recipient: string | null; locale: string; payload: Record<string, unknown> }>(
    "select template, recipient, locale, payload from email_outbox where template = 'payment-account-clinic' order by created_at",
  );

describe("save_payment_account", () => {
  test("changes the number, records who did it, and alerts the clinic", async () => {
    const before = await account("mtn_momo");
    const [saved] = await saveAccount(db.people.owner, {
      number: "670000002",
      updatedAt: before!.updated_at,
    });
    expect(saved?.changed).toBe(true);
    expect((await account("mtn_momo"))?.number).toBe("670000002");

    const [entry] = await db.sql<{ actor_id: string; before: string; after: string }>(
      `select actor_id, before ->> 'number' as before, after ->> 'number' as after
       from audit_log where entity = 'payment_accounts' and action = 'update'`,
    );
    expect(entry).toEqual({
      actor_id: idOf(db.people.owner),
      before: "TEST-NUMBER",
      after: "670000002",
    });

    const [alert] = await alerts();
    expect(alert).toMatchObject({
      recipient: null,
      locale: "fr",
      payload: {
        method: "mtn_momo",
        changedBy: "Test Person",
        before: { number: "TEST-NUMBER", accountName: "Test Account", active: true },
        after: { number: "670000002", accountName: "Kenta Beauty", active: true },
      },
    });
  });

  test("saving the same values changes nothing and sends no alert", async () => {
    const before = await account("mtn_momo");
    const count = (await alerts()).length;
    const [saved] = await saveAccount(db.people.owner, {
      number: before!.number,
      updatedAt: before!.updated_at,
    });
    expect(saved?.changed).toBe(false);
    expect(await alerts()).toHaveLength(count);
  });

  test("refuses a save over a newer one", async () => {
    const stale = (await account("mtn_momo"))!.updated_at;
    await saveAccount(db.people.owner, { number: "670000003", updatedAt: stale });
    await expect(
      saveAccount(db.people.owner, { number: "670000004", updatedAt: stale }),
    ).rejects.toThrow("edited_elsewhere");
    // A page that showed no account, while one exists.
    await expect(
      saveAccount(db.people.owner, { number: "670000004", updatedAt: null }),
    ).rejects.toThrow("edited_elsewhere");
  });

  test("adds the first account for a method", async () => {
    const [saved] = await saveAccount(db.people.owner, {
      method: "orange_money",
      number: "690000001",
      updatedAt: null,
    });
    expect(saved?.changed).toBe(true);
    const [alert] = (await alerts()).slice(-1);
    expect(alert?.payload).toMatchObject({
      method: "orange_money",
      before: null,
    });
  });

  test("turning a method off takes it out of checkout at once", async () => {
    const { variantId } = await db.addVariant();
    const order = () =>
      db.createOrder({
        items: [{ variant_id: variantId, quantity: 1 }],
        method: "orange_money",
      });
    await expect(order()).resolves.toBeTruthy();

    await saveAccount(db.people.owner, {
      method: "orange_money",
      number: "690000001",
      active: false,
      updatedAt: (await account("orange_money"))!.updated_at,
    });
    await expect(order()).rejects.toThrow("payment_method_unavailable");
  });

  test.each([
    ["staff", () => db.people.staff],
    ["a deactivated account", () => db.people.formerStaff],
    ["a login with no profile", () => db.people.stranger],
  ])("refuses %s as the person changing it", async (_, caller) => {
    await expect(
      saveAccount(caller(), {
        number: "670000009",
        updatedAt: (await account("mtn_momo"))!.updated_at,
      }),
    ).rejects.toThrow("unauthorised");
  });

  test("refuses cash on delivery and blank values", async () => {
    await expect(
      db.as(
        server,
        "select * from save_payment_account($1, 'cash_on_delivery', '670000000', 'X', true, null)",
        [idOf(db.people.owner)],
      ),
    ).rejects.toThrow("invalid_input");
    await expect(
      saveAccount(db.people.owner, {
        number: "  ",
        updatedAt: (await account("mtn_momo"))!.updated_at,
      }),
    ).rejects.toThrow("invalid_input");
  });

  test("staff still read the accounts, and visitors cannot call it", async () => {
    expect(
      (await db.as(db.people.staff, "select id from payment_accounts")).length,
    ).toBeGreaterThan(0);
    await expect(
      db.as(
        visitor,
        "select save_payment_account($1, 'mtn_momo', '670000000', 'X', true, null)",
        [idOf(db.people.owner)],
      ),
    ).rejects.toThrow(/permission denied/);
  });
});

type Zone = { id: string; updated_at: Date };

function saveZone(caller: Caller, zone: Record<string, unknown>) {
  return db.as<Zone>(caller, "select * from save_delivery_zone($1)", [
    JSON.stringify(zone),
  ]);
}

async function zone(id: string) {
  const [row] = await db.sql<{
    fee_xaf: number | null;
    cod_allowed: boolean;
    sort_order: number;
    updated_at: Date;
    active: boolean;
  }>(
    "select fee_xaf, cod_allowed, sort_order, updated_at, active from delivery_zones where id = $1",
    [id],
  );
  return row!;
}

describe("save_delivery_zone", () => {
  test("adds a zone last", async () => {
    const [saved] = await saveZone(db.people.owner, {
      name_en: " Limbe ",
      name_fr: "Limbé",
      mode: "fixed",
      fee_xaf: 1500,
      cod_allowed: true,
    });
    const [last] = await db.sql<{ id: string; name_en: string }>(
      "select id, name_en from delivery_zones order by sort_order desc limit 1",
    );
    expect(last).toEqual({ id: saved!.id, name_en: "Limbe" });
  });

  test("a quoted zone has no fee and no cash on delivery", async () => {
    const [saved] = await saveZone(db.people.owner, {
      name_en: "Abroad",
      name_fr: "Étranger",
      mode: "quote",
      fee_xaf: 3000,
      cod_allowed: true,
    });
    expect(await zone(saved!.id)).toMatchObject({
      fee_xaf: null,
      cod_allowed: false,
    });
  });

  test("a new fee applies to new orders only", async () => {
    const { variantId } = await db.addVariant();
    const order = () =>
      db.createOrder({
        items: [{ variant_id: variantId, quantity: 1 }],
        method: "cash_on_delivery",
      });
    const earlier = await order();
    expect(earlier.delivery_fee_xaf).toBe(1000);

    await saveZone(db.people.owner, {
      id: db.zones.buea,
      updated_at: (await zone(db.zones.buea)).updated_at,
      name_en: "Test town",
      name_fr: "Ville test",
      mode: "fixed",
      fee_xaf: 750,
      cod_allowed: true,
    });

    expect((await order()).delivery_fee_xaf).toBe(750);
    const [kept] = await db.sql<{ delivery_fee_xaf: number; total_xaf: number }>(
      "select delivery_fee_xaf, total_xaf from orders where id = $1",
      [earlier.order_id],
    );
    expect(kept).toEqual({
      delivery_fee_xaf: 1000,
      total_xaf: earlier.total_xaf,
    });
  });

  test("turning a zone off removes it from checkout", async () => {
    const [saved] = await saveZone(db.people.owner, {
      name_en: "Tiko",
      name_fr: "Tiko",
      mode: "fixed",
      fee_xaf: 1000,
      cod_allowed: true,
    });
    await saveZone(db.people.owner, {
      id: saved!.id,
      updated_at: saved!.updated_at,
      name_en: "Tiko",
      name_fr: "Tiko",
      mode: "fixed",
      fee_xaf: 1000,
      cod_allowed: true,
      active: false,
    });
    const { variantId } = await db.addVariant();
    await expect(
      db.createOrder({
        items: [{ variant_id: variantId, quantity: 1 }],
        method: "cash_on_delivery",
        zoneId: saved!.id,
      }),
    ).rejects.toThrow("invalid_input");
  });

  test("refuses a save over a newer one", async () => {
    const stale = (await zone(db.zones.fixedNoCash)).updated_at;
    const values = {
      id: db.zones.fixedNoCash,
      updated_at: stale,
      name_en: "No cash",
      name_fr: "Sans espèces",
      mode: "fixed",
    };
    await saveZone(db.people.owner, { ...values, fee_xaf: 2100 });
    await expect(
      saveZone(db.people.owner, { ...values, fee_xaf: 2200 }),
    ).rejects.toThrow("edited_elsewhere");
  });

  test("refuses a fixed zone without a fee", async () => {
    await expect(
      saveZone(db.people.owner, {
        name_en: "X",
        name_fr: "X",
        mode: "fixed",
      }),
    ).rejects.toThrow("invalid_input");
  });

  test("refuses staff and visitors", async () => {
    await expect(
      saveZone(db.people.staff, {
        name_en: "X",
        name_fr: "X",
        mode: "quote",
      }),
    ).rejects.toThrow("unauthorised");
    await expect(
      saveZone(visitor, { name_en: "X", name_fr: "X", mode: "quote" }),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("order_delivery_zones", () => {
  const ids = async () =>
    (
      await db.sql<{ id: string }>(
        "select id from delivery_zones order by sort_order, created_at",
      )
    ).map((row) => row.id);

  test("puts the zones in the given order, recording only real moves", async () => {
    const current = await ids();
    await db.as(db.people.owner, "select order_delivery_zones($1)", [current]);
    const moves = async () =>
      (
        await db.sql(
          "select 1 from audit_log where entity = 'delivery_zones' and before ->> 'sort_order' is distinct from after ->> 'sort_order'",
        )
      ).length;
    const settled = await moves();

    const reversed = current.toReversed();
    await db.as(db.people.owner, "select order_delivery_zones($1)", [reversed]);
    expect(await ids()).toEqual(reversed);

    await db.as(db.people.owner, "select order_delivery_zones($1)", [reversed]);
    // The second, identical call wrote nothing.
    expect(await moves()).toBe(settled + current.length - (current.length % 2));
  });

  test("refuses a list that misses a zone", async () => {
    await expect(
      db.as(db.people.owner, "select order_delivery_zones($1)", [
        (await ids()).slice(1),
      ]),
    ).rejects.toThrow("edited_elsewhere");
  });

  test("refuses staff", async () => {
    await expect(
      db.as(db.people.staff, "select order_delivery_zones($1)", [await ids()]),
    ).rejects.toThrow("unauthorised");
  });
});

describe("save_site_settings", () => {
  const version = async () =>
    (
      await db.sql<{ updated_at: Date }>("select updated_at from site_settings")
    )[0]!.updated_at;

  function save(
    caller: Caller,
    values: {
      updatedAt: Date;
      email?: string | null;
      whatsapp?: string[];
      en?: string | null;
      fr?: string | null;
    },
  ) {
    return db.as(caller, "select save_site_settings($1, $2, $3, $4, $5)", [
      values.updatedAt,
      values.email ?? "orders@example.com",
      values.whatsapp ?? ["+237675527368"],
      values.en ?? null,
      values.fr ?? null,
    ]);
  }

  test("saves the clinic's details", async () => {
    await save(db.people.owner, {
      updatedAt: await version(),
      whatsapp: ["+237675527368", "+237690000000"],
      en: "Closed on 25 December",
      fr: "Fermé le 25 décembre",
    });
    const [row] = await db.sql(
      "select order_email, whatsapp_numbers, announcement_en from site_settings",
    );
    expect(row).toEqual({
      order_email: "orders@example.com",
      whatsapp_numbers: ["+237675527368", "+237690000000"],
      announcement_en: "Closed on 25 December",
    });
  });

  test("refuses a save over a newer one", async () => {
    const stale = await version();
    await save(db.people.owner, { updatedAt: stale });
    await expect(save(db.people.owner, { updatedAt: stale })).rejects.toThrow(
      "edited_elsewhere",
    );
  });

  test("refuses a number that is not E.164, and an announcement in one language", async () => {
    await expect(
      save(db.people.owner, { updatedAt: await version(), whatsapp: ["675527368"] }),
    ).rejects.toThrow(/whatsapp_numbers_e164/);
    await expect(
      save(db.people.owner, { updatedAt: await version(), en: "Hello" }),
    ).rejects.toThrow(/announcement_in_both/);
  });

  test("refuses staff", async () => {
    await expect(
      save(db.people.staff, { updatedAt: await version() }),
    ).rejects.toThrow("unauthorised");
  });
});

describe("audit log", () => {
  test("owners read who changed a zone; staff read nothing", async () => {
    const rows = await db.as<{ actor_id: string }>(
      db.people.owner,
      `select actor_id from audit_log
       where entity = 'delivery_zones' and action = 'insert'
         and after ->> 'name_en' in ('Limbe', 'Abroad', 'Tiko')`,
    );
    expect(rows).toHaveLength(3);
    expect(rows.every((row) => row.actor_id === idOf(db.people.owner))).toBe(
      true,
    );
    expect(await db.as(db.people.staff, "select id from audit_log")).toEqual(
      [],
    );
  });
});
