import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  createTestDatabase,
  visitor,
  type Caller,
  type TestDatabase,
} from "./helpers";

let db: TestDatabase;
let categoryId: string;

beforeAll(async () => {
  db = await createTestDatabase();
  const [row] = await db.sql<{ id: string }>(
    "select id from categories limit 1",
  );
  categoryId = row!.id;
});
afterAll(() => db.close());

type Saved = { id: string; updated_at: string };

const size = (values: Record<string, unknown> = {}) => ({
  size_label_en: "50ml",
  size_label_fr: "50 ml",
  price_xaf: 5000,
  ...values,
});

function product(values: Record<string, unknown> = {}) {
  return {
    slug: `p-${randomUUID()}`,
    category_id: categoryId,
    name_en: "Test cream",
    name_fr: "Crème test",
    ...values,
  };
}

async function save(
  input: Record<string, unknown>,
  variants: unknown[],
  caller: Caller = db.people.staff,
) {
  const [saved] = await db.as<Saved>(
    caller,
    "select * from save_product($1::jsonb, $2::jsonb)",
    [JSON.stringify(input), JSON.stringify(variants)],
  );
  return saved!;
}

const variantsOf = (productId: string) =>
  db.sql<{
    id: string;
    size_label_en: string;
    price_xaf: number | null;
    is_default: boolean;
    stock: number;
  }>(
    "select id, size_label_en, price_xaf, is_default, stock from product_variants where product_id = $1 order by sort_order",
    [productId],
  );

describe("save_product", () => {
  test("creates a draft with its sizes in one call", async () => {
    const saved = await save(product(), [
      size(),
      size({
        size_label_en: "100ml",
        size_label_fr: "100 ml",
        is_default: true,
        stock: 4,
      }),
    ]);
    const [row] = await db.sql<{ status: string }>(
      "select status from products where id = $1",
      [saved.id],
    );
    expect(row!.status).toBe("draft");
    const sizes = await variantsOf(saved.id);
    expect(sizes.map((s) => [s.size_label_en, s.is_default, s.stock])).toEqual([
      ["50ml", false, 0],
      ["100ml", true, 4],
    ]);
  });

  test("defaults to the first size when none is marked", async () => {
    const saved = await save(product(), [
      size(),
      size({ size_label_en: "1l" }),
    ]);
    const sizes = await variantsOf(saved.id);
    expect(sizes.map((s) => s.is_default)).toEqual([true, false]);
  });

  test("refuses a save over a colleague's newer one", async () => {
    const first = await save(product(), [size()]);
    const [current] = await variantsOf(first.id);
    const fields = { ...product(), id: first.id };
    const second = await save({ ...fields, updated_at: first.updated_at }, [
      { ...size({ price_xaf: 6000 }), id: current!.id },
    ]);
    await expect(
      save({ ...fields, updated_at: first.updated_at }, [
        { ...size({ price_xaf: 7000 }), id: current!.id },
      ]),
    ).rejects.toThrow("edited_elsewhere");
    expect(second.updated_at).not.toBe(first.updated_at);
    expect((await variantsOf(first.id))[0]!.price_xaf).toBe(6000);
  });

  test("never changes stock on save; only adjust_stock does", async () => {
    const saved = await save(product(), [size({ stock: 3 })]);
    const [current] = await variantsOf(saved.id);
    await save({ ...product(), id: saved.id, updated_at: saved.updated_at }, [
      { ...size({ stock: 99 }), id: current!.id },
    ]);
    expect((await variantsOf(saved.id))[0]!.stock).toBe(3);
  });

  test("names a duplicate size and a duplicate address", async () => {
    await expect(save(product(), [size(), size()])).rejects.toThrow(
      "duplicate_size",
    );
    const slug = `p-${randomUUID()}`;
    await save(product({ slug }), [size()]);
    await expect(save(product({ slug }), [size()])).rejects.toThrow(
      "duplicate_slug",
    );
  });

  test("keeps a size that was ordered", async () => {
    const { variantId, productId } = await db.addVariant();
    await db.createOrder({ items: [{ variant_id: variantId, quantity: 1 }] });
    const [row] = await db.sql<{ updated_at: string }>(
      "select updated_at from products where id = $1",
      [productId],
    );
    const fields = { ...product(), id: productId, updated_at: row!.updated_at };
    await expect(
      save(fields, [size({ size_label_en: "other" })]),
    ).rejects.toThrow("size_in_use");
    expect(await variantsOf(productId)).toHaveLength(1);
  });

  test("lets a past order keep its name and price after a change", async () => {
    const { variantId, productId } = await db.addVariant();
    const order = await db.createOrder({
      items: [{ variant_id: variantId, quantity: 1 }],
    });
    const [row] = await db.sql<{ updated_at: string }>(
      "select updated_at from products where id = $1",
      [productId],
    );
    await save(
      {
        ...product({ name_en: "Renamed" }),
        id: productId,
        updated_at: row!.updated_at,
      },
      [{ ...size({ price_xaf: 9999 }), id: variantId }],
    );
    const [item] = await db.sql<{ name_en: string; unit_price_xaf: number }>(
      "select name_en, unit_price_xaf from order_items where order_id = $1",
      [order.order_id],
    );
    expect(item).toEqual({ name_en: "Test product", unit_price_xaf: 5000 });
  });

  test("refuses to leave an active product without a price", async () => {
    const saved = await save(product(), [size()]);
    await db.as(
      db.people.staff,
      "update products set status = 'active' where id = $1",
      [saved.id],
    );
    const [current] = await variantsOf(saved.id);
    const [row] = await db.sql<{ updated_at: string }>(
      "select updated_at from products where id = $1",
      [saved.id],
    );
    await expect(
      save({ ...product(), id: saved.id, updated_at: row!.updated_at }, [
        { ...size({ price_xaf: null }), id: current!.id },
      ]),
    ).rejects.toThrow("active_product_needs_price");
  });

  test("refuses visitors and deactivated staff", async () => {
    await expect(save(product(), [size()], visitor)).rejects.toThrow(
      /permission denied/,
    );
    await expect(
      save(product(), [size()], db.people.formerStaff),
    ).rejects.toThrow("unauthorised");
  });
});

describe("adjust_stock", () => {
  test("adds and removes, never below zero", async () => {
    const { variantId } = await db.addVariant({ track_stock: true, stock: 2 });
    const adjust = (delta: number) =>
      db.as<{ adjust_stock: number }>(
        db.people.staff,
        "select adjust_stock($1, $2)",
        [variantId, delta],
      );
    expect((await adjust(5))[0]!.adjust_stock).toBe(7);
    await expect(adjust(-8)).rejects.toThrow("invalid_input");
    expect((await adjust(-7))[0]!.adjust_stock).toBe(0);
  });

  test("refuses a deactivated account", async () => {
    const { variantId } = await db.addVariant();
    await expect(
      db.as(db.people.formerStaff, "select adjust_stock($1, 1)", [variantId]),
    ).rejects.toThrow("unauthorised");
  });
});

describe("save_set", () => {
  const set = (values: Record<string, unknown> = {}) => ({
    slug: `s-${randomUUID()}`,
    name_en: "Test set",
    name_fr: "Coffret test",
    price_xaf: 9000,
    ...values,
  });
  const saveSet = async (input: unknown, items: unknown) => {
    const [saved] = await db.as<Saved>(
      db.people.staff,
      "select * from save_set($1::jsonb, $2::jsonb)",
      [JSON.stringify(input), JSON.stringify(items)],
    );
    return saved!;
  };

  test("replaces the contents whole, and refuses a stale save", async () => {
    const a = await db.addVariant();
    const b = await db.addVariant();
    const saved = await saveSet(set(), [
      { variant_id: a.variantId, quantity: 2 },
    ]);
    const again = await saveSet(
      { ...set(), id: saved.id, updated_at: saved.updated_at },
      [{ variant_id: b.variantId, quantity: 1 }],
    );
    const items = await db.sql<{ variant_id: string; quantity: number }>(
      "select variant_id, quantity from set_items where set_id = $1",
      [saved.id],
    );
    expect(items).toEqual([{ variant_id: b.variantId, quantity: 1 }]);
    await expect(
      saveSet({ ...set(), id: saved.id, updated_at: saved.updated_at }, []),
    ).rejects.toThrow("edited_elsewhere");
    expect(again.updated_at).not.toBe(saved.updated_at);
  });

  test("refuses to empty an active set", async () => {
    const a = await db.addVariant();
    const saved = await saveSet(set(), [
      { variant_id: a.variantId, quantity: 1 },
    ]);
    await db.as(
      db.people.staff,
      "update sets set status = 'active' where id = $1",
      [saved.id],
    );
    const [row] = await db.sql<{ updated_at: string }>(
      "select updated_at from sets where id = $1",
      [saved.id],
    );
    await expect(
      saveSet({ ...set(), id: saved.id, updated_at: row!.updated_at }, []),
    ).rejects.toThrow("active_set_needs_items");
  });

  test("names a size listed twice", async () => {
    const a = await db.addVariant();
    await expect(
      saveSet(set(), [
        { variant_id: a.variantId, quantity: 1 },
        { variant_id: a.variantId, quantity: 2 },
      ]),
    ).rejects.toThrow("duplicate_item");
  });
});
