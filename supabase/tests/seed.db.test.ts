import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { products, services, sets, zones } from "../seed/catalogue";
import { readPriceList } from "../seed/price-list";
import { catalogueSql, ids } from "../seed/sql";
import { createTestDatabase, visitor, type TestDatabase } from "./helpers";

const priceList = readPriceList();

const variantPrice = (product: string, variant: string) =>
  products
    .find((p) => p.slug === product)
    ?.variants.find((v) => v.key === variant)?.priceXaf;

describe("catalogue against the price list", () => {
  const priced = products.flatMap((product) =>
    product.variants
      .filter((variant) => variant.priceXaf !== null)
      .map((variant) => ({ product, variant })),
  );

  it("takes every price from a line of the price list", () => {
    for (const { product, variant } of priced) {
      const name = variant.priceListName;
      expect(name, `${product.slug} ${variant.key}`).toBeDefined();
      expect(priceList.products.get(name!), name).toBe(variant.priceXaf);
    }
  });

  it("uses every line of the price list", () => {
    const used = new Set(priced.map(({ variant }) => variant.priceListName));
    expect([...priceList.products.keys()].filter((n) => !used.has(n))).toEqual(
      [],
    );
  });

  it("keeps products without a price in draft", () => {
    for (const product of products) {
      const hasPrice = product.variants.some((v) => v.priceXaf !== null);
      if (!hasPrice) expect(product.status, product.slug).toBe("draft");
      if (product.status === "active") expect(hasPrice).toBe(true);
    }
  });

  it("prices each set as on the list, equal to the sum of its items", () => {
    expect(sets.map((s) => s.name.en)).toEqual(
      priceList.sets.map((s) => s.name),
    );
    for (const set of sets) {
      const listed = priceList.sets.find((s) => s.name === set.name.en)!;
      const sum = set.items.reduce(
        (total, item) => total + variantPrice(item.product, item.variant)!,
        0,
      );
      expect(set.priceXaf, set.slug).toBe(listed.priceXaf);
      expect(sum, set.slug).toBe(set.priceXaf);
      expect(set.items.map((i) => variantPrice(i.product, i.variant))).toEqual(
        listed.items.map((i) => i.priceXaf),
      );
    }
  });
});

describe("seed", () => {
  let db: TestDatabase;
  const run = () => db.sql(catalogueSql());

  const snapshot = async () => {
    const tables = [
      "categories",
      "products",
      "product_variants",
      "product_images",
      "sets",
      "set_items",
      "delivery_zones",
      "services",
    ];
    const rows: Record<string, unknown[]> = {};
    for (const table of tables) {
      rows[table] = await db.sql(
        `select to_jsonb(t) as row from ${table} t order by id`,
      );
    }
    return rows;
  };

  beforeAll(async () => {
    db = await createTestDatabase();
    await run();
  });
  afterAll(() => db.close());

  it("loads the whole catalogue", async () => {
    const count = async (table: string, where = "true") =>
      Number(
        (
          await db.sql<{ n: string }>(
            `select count(*) as n from ${table} where ${where}`,
          )
        )[0]!.n,
      );
    const seeded = (column: string, list: string[]) =>
      `${column} in (${list.map((id) => `'${id}'`).join(", ")})`;

    expect(
      await count(
        "products",
        seeded(
          "id",
          products.map((p) => ids.product(p.slug)),
        ),
      ),
    ).toBe(products.length);
    expect(
      await count(
        "product_variants",
        seeded(
          "id",
          products.flatMap((p) =>
            p.variants.map((v) => ids.variant(p.slug, v.key)),
          ),
        ),
      ),
    ).toBe(products.reduce((n, p) => n + p.variants.length, 0));
    expect(await count("sets", "status = 'active' and slug like '%-set'")).toBe(
      4,
    );
    expect(
      await count(
        "delivery_zones",
        seeded(
          "id",
          zones.map((z) => ids.zone(z.key)),
        ),
      ),
    ).toBe(3);
    // Published with names only: no price, duration or description invented.
    const seededServices = await db.sql(
      `select status, price_xaf, duration_minutes, description_en from services where ${seeded(
        "id",
        services.map((s) => ids.service(s.slug)),
      )}`,
    );
    expect(seededServices).toHaveLength(services.length);
    for (const row of seededServices) {
      expect(row).toEqual({
        status: "active",
        price_xaf: null,
        duration_minutes: null,
        description_en: null,
      });
    }
  });

  it("running it again changes nothing", async () => {
    const before = await snapshot();
    await run();
    expect(await snapshot()).toEqual(before);
  });

  // Before the edits below, which archive the sunscreen every set contains.
  it("sells a set for its listed price", async () => {
    const order = await db.createOrder({
      items: [{ set_id: ids.set("caramel-set"), quantity: 1 }],
    });
    expect(order.subtotal_xaf).toBe(33000);
  });

  it("leaves dashboard edits alone", async () => {
    const lotion = ids.variant("caramel-body-lotion", "300ml");
    const bigScrub = ids.variant("coffee-scrub", "big");
    const sunscreen = ids.product("sunscreen");
    await db.sql(
      "update product_variants set price_xaf = 11000 where id = $1",
      [lotion],
    );
    await db.sql(
      "update products set name_en = 'SPF Cream', status = 'archived' where id = $1",
      [sunscreen],
    );
    await db.sql("delete from product_variants where id = $1", [bigScrub]);
    await db.sql("update delivery_zones set fee_xaf = 500 where id = $1", [
      ids.zone("buea"),
    ]);

    await run();

    const [variant] = await db.sql(
      "select price_xaf from product_variants where id = $1",
      [lotion],
    );
    expect(variant?.price_xaf).toBe(11000);
    const [product] = await db.sql(
      "select name_en, status from products where id = $1",
      [sunscreen],
    );
    expect(product).toEqual({ name_en: "SPF Cream", status: "archived" });
    expect(
      await db.sql("select 1 from product_variants where id = $1", [bigScrub]),
    ).toEqual([]);
    const [zone] = await db.sql(
      "select fee_xaf from delivery_zones where id = $1",
      [ids.zone("buea")],
    );
    expect(zone?.fee_xaf).toBe(500);
  });

  it("refuses products and sizes without a price", async () => {
    for (const variantId of [
      ids.variant("hydrating-exfoliating-face-toner", "standard"),
      ids.variant("acne-pimples-face-soap", "standard"),
      ids.variant("whitening-black-soap", "big"),
    ]) {
      await expect(
        db.createOrder({ items: [{ variant_id: variantId, quantity: 1 }] }),
      ).rejects.toThrow("unavailable_product");
    }
  });

  it("hides drafts from visitors", async () => {
    const rows = await db.as(
      visitor,
      "select slug from products where status = 'draft'",
    );
    expect(rows).toEqual([]);
  });
});
