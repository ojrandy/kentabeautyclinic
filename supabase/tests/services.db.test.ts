import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  createTestDatabase,
  visitor,
  type Caller,
  type TestDatabase,
} from "./helpers";

let db: TestDatabase;

beforeAll(async () => {
  db = await createTestDatabase();
});
afterAll(() => db.close());

type Saved = { id: string; updated_at: string };

function service(values: Record<string, unknown> = {}) {
  return {
    slug: `s-${randomUUID()}`,
    category: "nails",
    name_en: "Gel nails",
    name_fr: "Ongles en gel",
    ...values,
  };
}

async function save(
  input: Record<string, unknown>,
  caller: Caller = db.people.staff,
) {
  const [saved] = await db.as<Saved>(
    caller,
    "select * from save_service($1::jsonb)",
    [JSON.stringify(input)],
  );
  return saved!;
}

async function addService(status: "draft" | "active" | "archived") {
  const saved = await save(service());
  await db.sql("update services set status = $2 where id = $1", [
    saved.id,
    status,
  ]);
  return saved.id;
}

const visible = async (caller: Caller, id: string) =>
  (await db.as(caller, "select id from services where id = $1", [id])).length;

describe("who reads services", () => {
  test("visitors read published services only", async () => {
    const active = await addService("active");
    const draft = await addService("draft");
    const archived = await addService("archived");
    expect(await visible(visitor, active)).toBe(1);
    expect(await visible(visitor, draft)).toBe(0);
    expect(await visible(visitor, archived)).toBe(0);
  });

  test("staff read every service; strangers and former staff only published ones", async () => {
    const draft = await addService("draft");
    expect(await visible(db.people.staff, draft)).toBe(1);
    expect(await visible(db.people.owner, draft)).toBe(1);
    expect(await visible(db.people.stranger, draft)).toBe(0);
    expect(await visible(db.people.formerStaff, draft)).toBe(0);
  });
});

describe("who writes services", () => {
  test("visitors cannot add, change or delete", async () => {
    const id = await addService("active");
    await expect(
      db.as(
        visitor,
        "insert into services (slug, category, name_en) values ('x', 'hair', 'X')",
      ),
    ).rejects.toThrow();
    // Visitors hold no write grant, so the database refuses outright.
    await expect(
      db.as(visitor, "update services set name_en = 'Changed' where id = $1", [
        id,
      ]),
    ).rejects.toThrow("permission denied");
    await expect(
      db.as(visitor, "delete from services where id = $1", [id]),
    ).rejects.toThrow("permission denied");
    const [row] = await db.sql<{ name_en: string }>(
      "select name_en from services where id = $1",
      [id],
    );
    expect(row?.name_en).toBe("Gel nails");
  });

  test("a stranger or former staff member cannot save", async () => {
    await expect(save(service(), db.people.stranger)).rejects.toThrow(
      "unauthorised",
    );
    await expect(save(service(), db.people.formerStaff)).rejects.toThrow(
      "unauthorised",
    );
    await expect(save(service(), visitor)).rejects.toThrow();
  });

  test("a stranger's direct update changes nothing", async () => {
    const id = await addService("draft");
    await db.as(
      db.people.stranger,
      "update services set status = 'active' where id = $1",
      [id],
    );
    const [row] = await db.sql<{ status: string }>(
      "select status from services where id = $1",
      [id],
    );
    expect(row?.status).toBe("draft");
  });

  test("staff publish, archive and delete", async () => {
    const id = await addService("draft");
    await db.as(
      db.people.staff,
      "update services set status = 'active' where id = $1",
      [id],
    );
    expect(await visible(visitor, id)).toBe(1);
    await db.as(db.people.staff, "delete from services where id = $1", [id]);
    expect(await visible(db.people.staff, id)).toBe(0);
  });
});

describe("save_service", () => {
  test("creates a draft at the end of its category", async () => {
    const first = await save(service({ category: "makeup" }));
    const second = await save(service({ category: "makeup" }));
    const rows = await db.sql<{
      id: string;
      status: string;
      sort_order: number;
    }>("select id, status, sort_order from services where id = any($1)", [
      [first.id, second.id],
    ]);
    const order = new Map(rows.map((row) => [row.id, row.sort_order]));
    expect(rows.every((row) => row.status === "draft")).toBe(true);
    expect(order.get(second.id)! - order.get(first.id)!).toBe(10);
  });

  test("saves a price, a from price and a duration", async () => {
    const saved = await save(
      service({ price_xaf: 5000, price_from: true, duration_minutes: 90 }),
    );
    const [row] = await db.sql(
      "select price_xaf, price_from, duration_minutes from services where id = $1",
      [saved.id],
    );
    expect(row).toEqual({
      price_xaf: 5000,
      price_from: true,
      duration_minutes: 90,
    });
  });

  test("refuses a save over a newer one", async () => {
    const saved = await save(service());
    await save({ ...service(), id: saved.id, updated_at: saved.updated_at });
    await expect(
      save({ ...service(), id: saved.id, updated_at: saved.updated_at }),
    ).rejects.toThrow("edited_elsewhere");
  });

  test("an unknown id is not_found", async () => {
    await expect(
      save({
        ...service(),
        id: randomUUID(),
        updated_at: new Date().toISOString(),
      }),
    ).rejects.toThrow("not_found");
  });

  test("a taken slug is duplicate_slug", async () => {
    const slug = `s-${randomUUID()}`;
    await save(service({ slug }));
    await expect(save(service({ slug }))).rejects.toThrow("duplicate_slug");
  });

  test("refuses bad values as invalid_input", async () => {
    await expect(save(service({ category: "tattoos" }))).rejects.toThrow(
      "invalid_input",
    );
    await expect(save(service({ price_xaf: 0 }))).rejects.toThrow(
      "invalid_input",
    );
    await expect(save(service({ duration_minutes: 2 }))).rejects.toThrow(
      "invalid_input",
    );
    await expect(save(service({ name_en: " " }))).rejects.toThrow(
      "invalid_input",
    );
  });

  test("a from price needs a price", async () => {
    await expect(save(service({ price_from: true }))).rejects.toThrow(
      "invalid_input",
    );
  });

  test("an active service keeps its French name", async () => {
    const id = await addService("active");
    const [row] = await db.sql<{ updated_at: string }>(
      "select updated_at from services where id = $1",
      [id],
    );
    await expect(
      save({ ...service({ name_fr: null }), id, updated_at: row!.updated_at }),
    ).rejects.toThrow("invalid_input");
  });

  test("never changes the photo or the status", async () => {
    const id = await addService("active");
    await db.sql(
      "update services set photo_path = 'services/x.webp', photo_alt_en = 'A', photo_alt_fr = 'A' where id = $1",
      [id],
    );
    const [row] = await db.sql<{ updated_at: string }>(
      "select updated_at from services where id = $1",
      [id],
    );
    await save({ ...service(), id, updated_at: row!.updated_at });
    const [after] = await db.sql(
      "select status, photo_path from services where id = $1",
      [id],
    );
    expect(after).toEqual({ status: "active", photo_path: "services/x.webp" });
  });
});

describe("rules on the table", () => {
  test("publishing needs a French name", async () => {
    const saved = await save(service({ name_fr: null }));
    await expect(
      db.as(
        db.people.staff,
        "update services set status = 'active' where id = $1",
        [saved.id],
      ),
    ).rejects.toThrow("active_needs_both_names");
  });

  test("a photo needs a description in both languages", async () => {
    const saved = await save(service());
    await expect(
      db.as(
        db.people.staff,
        "update services set photo_path = 'services/y.webp', photo_alt_en = 'A' where id = $1",
        [saved.id],
      ),
    ).rejects.toThrow("photo_needs_alt");
  });

  test("price changes are audited", async () => {
    const saved = await save(service({ price_xaf: 4000 }));
    await save({
      ...service({ price_xaf: 4500 }),
      id: saved.id,
      updated_at: saved.updated_at,
    });
    const rows = await db.sql<{
      before: { price_xaf: number };
      after: { price_xaf: number };
    }>(
      "select before, after from audit_log where entity = 'services' and entity_id = $1",
      [saved.id],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.before.price_xaf).toBe(4000);
    expect(rows[0]?.after.price_xaf).toBe(4500);
  });
});
