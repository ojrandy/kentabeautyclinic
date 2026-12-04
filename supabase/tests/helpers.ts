import { createHash, randomUUID } from "node:crypto";
import { Client, Pool, type PoolClient } from "pg";
import { inject } from "vitest";

export type Caller =
  { role: "anon" | "service_role" } | { role: "authenticated"; userId: string };

export const visitor: Caller = { role: "anon" };
export const server: Caller = { role: "service_role" };

type Row = Record<string, unknown>;

/** A fresh copy of the migrated database, with people and a small catalogue. */
export async function createTestDatabase() {
  const connection = {
    host: "127.0.0.1",
    port: inject("databasePort"),
    password: "test",
  };
  const name = `test_${randomUUID().replaceAll("-", "")}`;
  const admin = new Client({
    ...connection,
    user: "supabase_admin",
    database: "postgres",
  });
  await admin.connect();
  await admin.query(`create database ${name} template migrated owner postgres`);
  await admin.end();

  const pool = new Pool({
    ...connection,
    user: "postgres",
    database: name,
    max: 25,
  });

  /** Runs SQL as the database owner, skipping row level security. */
  async function sql<T extends Row = Row>(text: string, values?: unknown[]) {
    return (await pool.query<T>(text, values)).rows;
  }

  /** Runs SQL the way the Supabase API does for this caller. */
  async function as<T extends Row = Row>(
    caller: Caller,
    text: string,
    values?: unknown[],
  ) {
    const client: PoolClient = await pool.connect();
    try {
      await client.query("begin");
      const claims =
        caller.role === "authenticated" ? { sub: caller.userId } : {};
      await client.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify(claims),
      ]);
      await client.query(`set local role ${caller.role}`);
      const result = await client.query<T>(text, values);
      await client.query("commit");
      return result.rows;
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }

  async function addPerson(profile?: {
    role: "owner" | "staff";
    active?: boolean;
  }): Promise<Caller> {
    const userId = randomUUID();
    await sql("insert into auth.users (id) values ($1)", [userId]);
    if (profile) {
      await sql(
        "insert into profiles (id, full_name, role, active) values ($1, 'Test Person', $2, $3)",
        [userId, profile.role, profile.active ?? true],
      );
    }
    return { role: "authenticated", userId };
  }

  async function insert(table: string, values: Row): Promise<string> {
    const columns = Object.keys(values);
    const [row] = await sql<{ id: string }>(
      `insert into ${table} (${columns.join(", ")})
       values (${columns.map((_, index) => `$${index + 1}`).join(", ")})
       returning id`,
      Object.values(values),
    );
    if (!row) throw new Error(`Nothing inserted into ${table}`);
    return row.id;
  }

  const people = {
    owner: await addPerson({ role: "owner" }),
    staff: await addPerson({ role: "staff" }),
    formerStaff: await addPerson({ role: "staff", active: false }),
    stranger: await addPerson(),
  };

  const categoryId = await insert("categories", {
    slug: "test",
    name_en: "Test",
    name_fr: "Test",
  });

  async function addVariant(
    values: Row = {},
    productStatus: "active" | "draft" = "active",
  ) {
    const productId = await insert("products", {
      slug: `p-${randomUUID()}`,
      category_id: categoryId,
      name_en: "Test product",
      name_fr: "Produit test",
    });
    const variantId = await insert("product_variants", {
      product_id: productId,
      size_label_en: "50ml",
      size_label_fr: "50ml",
      price_xaf: 5000,
      ...values,
    });
    await sql("update products set status = $2 where id = $1", [
      productId,
      productStatus,
    ]);
    return { productId, variantId };
  }

  async function addSet(
    items: { variantId: string; quantity: number }[],
    price = 9000,
  ) {
    const setId = await insert("sets", {
      slug: `s-${randomUUID()}`,
      name_en: "Test set",
      name_fr: "Coffret test",
      price_xaf: price,
    });
    for (const { variantId, quantity } of items) {
      await insert("set_items", {
        set_id: setId,
        variant_id: variantId,
        quantity,
      });
    }
    await sql("update sets set status = 'active' where id = $1", [setId]);
    return setId;
  }

  const zones = {
    buea: await insert("delivery_zones", {
      name_en: "Test town",
      name_fr: "Ville test",
      mode: "fixed",
      fee_xaf: 1000,
      cod_allowed: true,
    }),
    fixedNoCash: await insert("delivery_zones", {
      name_en: "No cash",
      name_fr: "Sans espèces",
      mode: "fixed",
      fee_xaf: 2000,
    }),
    quoted: await insert("delivery_zones", {
      name_en: "Far away",
      name_fr: "Loin",
      mode: "quote",
    }),
    closed: await insert("delivery_zones", {
      name_en: "Closed",
      name_fr: "Fermée",
      mode: "fixed",
      fee_xaf: 1000,
      active: false,
    }),
  };
  await insert("payment_accounts", {
    method: "mtn_momo",
    number: "TEST-NUMBER",
    account_name: "Test Account",
  });

  type OrderInput = {
    key?: string;
    tokenHash?: string;
    items: unknown;
    name?: string;
    phone?: string;
    email?: string | null;
    zoneId?: string;
    method?: "mtn_momo" | "orange_money" | "cash_on_delivery";
  };
  type CreatedOrder = {
    order_id: string;
    order_number: string;
    order_status: string;
    subtotal_xaf: number;
    delivery_fee_xaf: number | null;
    total_xaf: number | null;
    is_new: boolean;
  };

  async function createOrder(input: OrderInput, caller: Caller = server) {
    const [order] = await as<CreatedOrder>(
      caller,
      `select * from create_order(
        p_idempotency_key => $1, p_access_token_hash => $2, p_items => $3,
        p_customer_name => $4, p_customer_phone => $5, p_locale => 'en',
        p_zone_id => $6, p_address => 'Test street', p_payment_method => $7,
        p_customer_email => $8)`,
      [
        input.key ?? randomUUID(),
        input.tokenHash ?? hash(randomUUID()),
        JSON.stringify(input.items),
        input.name ?? "Test Customer",
        input.phone ?? "+237600000000",
        input.zoneId ?? zones.buea,
        input.method ?? "mtn_momo",
        input.email ?? null,
      ],
    );
    if (!order) throw new Error("create_order returned nothing");
    return order;
  }

  async function statusOf(orderId: string) {
    const [row] = await sql<{ status: string }>(
      "select status from orders where id = $1",
      [orderId],
    );
    return row?.status;
  }

  async function stockOf(variantId: string) {
    const [row] = await sql<{ stock: number }>(
      "select stock from product_variants where id = $1",
      [variantId],
    );
    return row?.stock;
  }

  /** An order whose customer has sent a transaction ID and a screenshot. */
  async function orderInReview(transactionId: string, email?: string) {
    const { variantId } = await addVariant();
    const tokenHash = hash(randomUUID());
    const order = await createOrder({
      items: [{ variant_id: variantId, quantity: 1 }],
      tokenHash,
      email,
    });
    const proofId = await submitProof(order.order_id, tokenHash, transactionId);
    return { orderId: order.order_id, tokenHash, proofId };
  }

  async function submitProof(
    orderId: string,
    tokenHash: string,
    transactionId: string,
  ) {
    const path = `${orderId}/${randomUUID()}.jpg`;
    await as(server, "select submit_payment_proof($1, $2, $3)", [
      tokenHash,
      transactionId,
      path,
    ]);
    const [proof] = await sql<{ id: string }>(
      "select id from payment_proofs where storage_path = $1",
      [path],
    );
    if (!proof) throw new Error("Proof not saved");
    return proof.id;
  }

  return {
    sql,
    as,
    insert,
    people,
    zones,
    addVariant,
    addSet,
    createOrder,
    statusOf,
    stockOf,
    orderInReview,
    submitProof,
    close: () => pool.end(),
  };
}

export type TestDatabase = Awaited<ReturnType<typeof createTestDatabase>>;

export function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
