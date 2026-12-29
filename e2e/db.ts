import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { join } from "node:path";

// Browser tests that need orders write them to the linked development
// project under "E2E Test" names, and delete exactly those afterwards.
process.loadEnvFile(join(process.cwd(), ".env.local"));

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const db = createClient(SUPABASE_URL, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
});

export const testName = (label: string) =>
  `E2E Test ${label} ${Math.random().toString(36).slice(2, 8)}`;

/** Deletes the named test orders, their rows and their uploaded files. */
export async function deleteTestOrders(names: string[]) {
  if (names.length === 0) return;
  const { data } = await db
    .from("orders")
    .select("id")
    .in("customer_name", names);
  for (const { id } of data ?? []) {
    const { data: files } = await db.storage.from("payment-proofs").list(id);
    if (files?.length) {
      await db.storage
        .from("payment-proofs")
        .remove(files.map((file) => `${id}/${file.name}`));
    }
  }
  await db.from("orders").delete().in("customer_name", names);
}

export type TestAccount = {
  id: string;
  email: string;
  password: string;
  name: string;
};

const testEmail = () =>
  `e2e-${Math.random().toString(36).slice(2, 10)}@example.com`;

/**
 * A dashboard login with a profile, under an "E2E Test" name. Each test makes
 * its own, so the sign-in limit (per account and address) never carries over.
 */
export async function createTestAccount(
  label: string,
  profile: { role: "owner" | "staff"; active?: boolean } | null,
): Promise<TestAccount> {
  const email = testEmail();
  const password = `pw-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  const name = testName(label);
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  if (profile) {
    const { error: profileError } = await db.from("profiles").insert({
      id: data.user.id,
      full_name: name,
      role: profile.role,
      active: profile.active ?? true,
    });
    if (profileError) throw profileError;
  }
  return { id: data.user.id, email, password, name };
}

/** An invited login with a staff profile and its set-password link, as 4.4 will send. */
export async function createInvitedStaff(baseUrl: string) {
  const email = testEmail();
  const { data, error } = await db.auth.admin.generateLink({
    type: "invite",
    email,
  });
  if (error) throw error;
  const { error: profileError } = await db.from("profiles").insert({
    id: data.user.id,
    full_name: testName("invited"),
    role: "staff",
  });
  if (profileError) throw profileError;
  const link = new URL("/en/admin/set-password", baseUrl);
  link.searchParams.set("token_hash", data.properties.hashed_token);
  link.searchParams.set("type", "invite");
  return { id: data.user.id, email, link: link.toString() };
}

/** Removes test logins and their profiles. Real accounts are never touched. */
export async function deleteTestAccounts(ids: string[]) {
  if (ids.length === 0) return;
  const { error } = await db
    .from("profiles")
    .delete()
    .in("id", ids)
    .like("full_name", "E2E Test %");
  if (error) throw error;
  // Last: removing the profiles above writes entries of its own.
  await deleteTestAuditEntries(ids);
  for (const id of ids) {
    const { data } = await db.auth.admin.getUserById(id);
    if (data.user?.email?.startsWith("e2e-")) {
      await db.auth.admin.deleteUser(id);
    }
  }
}

/** Whether a real, active owner exists, so a test owner can be removed again. */
export async function realOwnerExists() {
  const { data, error } = await db
    .from("profiles")
    .select("id")
    .eq("role", "owner")
    .eq("active", true)
    .not("full_name", "like", "E2E Test %")
    .limit(1);
  if (error) throw error;
  return data.length > 0;
}

const BUEA = "817eec18-7319-56f9-b0c0-d6f0c800bbbc";
const ELSEWHERE = "c2ff28ea-af41-5b87-99a1-0511b08dcef3";
const GLOW_OIL = "374ca048-75d9-539c-93e7-bc1b6c3a5d81";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

export type TestOrder = {
  id: string;
  number: string;
  name: string;
  tokenHash: string;
};

const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

/** A cash order in Buea, made by the real create_order, waiting to be confirmed. */
export async function createCashOrder(
  label: string,
  { phone = "+237675527368", prefix = "" } = {},
): Promise<TestOrder> {
  // A prefix tests names a spreadsheet would read as a formula.
  const name = `${prefix}${testName(label)}`;
  const tokenHash = sha256(randomUUID());
  const { data, error } = await db.rpc("create_order", {
    p_idempotency_key: randomUUID(),
    p_access_token_hash: tokenHash,
    p_items: [{ variant_id: GLOW_OIL, quantity: 1 }],
    p_customer_name: name,
    p_customer_phone: phone,
    p_locale: "fr",
    p_zone_id: BUEA,
    p_address: "Molyko, near the junction",
    p_payment_method: "cash_on_delivery",
  });
  if (error) throw error;
  const row = (data as { order_id: string; order_number: string }[])[0]!;
  return { id: row.order_id, number: row.order_number, name, tokenHash };
}

/**
 * A mobile money order, inserted directly: no payment account exists yet,
 * so create_order refuses mobile money. Quoted orders wait for a fee.
 */
export async function insertMobileMoneyOrder(
  label: string,
  { quoted = false } = {},
): Promise<TestOrder> {
  const name = testName(label);
  const tokenHash = sha256(randomUUID());
  const { data, error } = await db
    .from("orders")
    .insert({
      number: `E2E-${randomBytes(4).toString("hex").toUpperCase()}`,
      access_token_hash: tokenHash,
      idempotency_key: randomUUID(),
      customer_name: name,
      customer_phone: "+237675527368",
      locale: "en",
      zone_id: quoted ? ELSEWHERE : BUEA,
      zone_name_en: quoted ? "Elsewhere in Cameroon" : "Buea",
      zone_name_fr: quoted ? "Ailleurs au Cameroun" : "Buea",
      delivery_mode: quoted ? "quote" : "fixed",
      address: "Molyko",
      subtotal_xaf: 5000,
      delivery_fee_xaf: quoted ? null : 1000,
      payment_method: "mtn_momo",
      status: quoted ? "awaiting_quote" : "awaiting_payment",
    })
    .select("id, number")
    .single();
  if (error) throw error;
  const { error: itemError } = await db.from("order_items").insert({
    order_id: data.id,
    variant_id: GLOW_OIL,
    name_en: "Radiant Moisturizing Glow Oil",
    name_fr: "Huile éclat hydratante Radiant",
    size_label_en: "100 ml",
    size_label_fr: "100 ml",
    unit_price_xaf: 5000,
    quantity: 1,
  });
  if (itemError) throw itemError;
  await db.from("order_events").insert({
    order_id: data.id,
    type: "created",
    to_status: quoted ? "awaiting_quote" : "awaiting_payment",
  });
  return { id: data.id, number: data.number, name, tokenHash };
}

/** Uploads a screenshot and sends it as the customer would. */
export async function sendTestProof(order: TestOrder, transactionId: string) {
  const path = `${order.id}/${randomUUID()}.png`;
  const { error: uploadError } = await db.storage
    .from("payment-proofs")
    .upload(path, PNG, { contentType: "image/png" });
  if (uploadError) throw uploadError;
  const { error } = await db.rpc("submit_payment_proof", {
    p_access_token_hash: order.tokenHash,
    p_transaction_id: transactionId,
    p_storage_path: path,
  });
  if (error) throw error;
}

export async function orderStatus(id: string) {
  const { data } = await db
    .from("orders")
    .select("status")
    .eq("id", id)
    .single();
  return data?.status;
}

/**
 * Removes test products and sets ("E2E Test …") with their photos, and any
 * photo left in staging. Orders that used them must be deleted first.
 */
/**
 * Deletes the named test services and their photos. By name, not by the
 * "E2E Test" prefix, so it never removes another spec's rows mid-run.
 */
export async function deleteTestServices(names: string[]) {
  if (names.length === 0) return;
  const { data } = await db
    .from("services")
    .select("photo_path")
    .in("name_en", names);
  const photos = (data ?? []).flatMap((row) =>
    row.photo_path ? [row.photo_path] : [],
  );
  if (photos.length) await db.storage.from("product-images").remove(photos);
  await db.from("services").delete().in("name_en", names);
}

export async function deleteTestCatalogue() {
  await db.from("sets").delete().like("name_en", "E2E Test %");
  const { data: products } = await db
    .from("products")
    .select("id, product_images (path)")
    .like("name_en", "E2E Test %");
  const paths = (products ?? []).flatMap((product) =>
    (product.product_images as { path: string }[]).map((image) => image.path),
  );
  if (paths.length) await db.storage.from("product-images").remove(paths);
  await db.from("products").delete().like("name_en", "E2E Test %");
  const { data: staged } = await db.storage
    .from("product-images")
    .list("staging", { limit: 1000 });
  if (staged?.length) {
    await db.storage
      .from("product-images")
      .remove(staged.map((file) => `staging/${file.name}`));
  }
}

/**
 * A test product made directly, on sale unless `draft`. It bypasses the
 * dashboard, so the shop's cached catalogue does not see it until published
 * through the dashboard.
 */
export async function insertTestProduct(
  label: string,
  priceXaf = 4500,
  { draft = false } = {},
) {
  const name = testName(label);
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const { data: category } = await db
    .from("categories")
    .select("id")
    .limit(1)
    .single();
  const { data: product, error } = await db
    .from("products")
    .insert({
      slug,
      category_id: category!.id,
      name_en: name,
      name_fr: `${name} FR`,
      status: "draft",
    })
    .select("id")
    .single();
  if (error) throw error;
  const { data: variant, error: variantError } = await db
    .from("product_variants")
    .insert({
      product_id: product.id,
      size_label_en: "50ml",
      size_label_fr: "50 ml",
      price_xaf: priceXaf,
      is_default: true,
    })
    .select("id")
    .single();
  if (variantError) throw variantError;
  if (!draft) {
    await db.from("products").update({ status: "active" }).eq("id", product.id);
  }
  return { id: product.id, slug, name, variantId: variant.id };
}

/** A cash order in Buea for one size, made by the real create_order. */
export async function orderVariant(variantId: string, label: string) {
  const name = testName(label);
  const { data, error } = await db.rpc("create_order", {
    p_idempotency_key: randomUUID(),
    p_access_token_hash: sha256(randomUUID()),
    p_items: [{ variant_id: variantId, quantity: 1 }],
    p_customer_name: name,
    p_customer_phone: "+237675527368",
    p_locale: "en",
    p_zone_id: BUEA,
    p_address: "Molyko",
    p_payment_method: "cash_on_delivery",
  });
  if (error) throw error;
  const row = (data as { order_number: string }[])[0]!;
  return { number: row.order_number, name };
}

/**
 * Removes payment accounts and delivery zones made by tests ("E2E Test …"),
 * the clinic alerts they queued, and orders in those zones. Pass the names a
 * test file made, so a file finishing early on another device leaves its
 * neighbour's rows alone; with none, removes every test row.
 */
export async function deleteTestSettings(names?: string[]) {
  if (names?.length === 0) return;
  const pattern = "E2E Test %";

  const accounts = db.from("payment_accounts").delete();
  await (names
    ? accounts.in("account_name", names)
    : accounts.like("account_name", pattern));
  const alerts = db
    .from("email_outbox")
    .delete()
    .eq("template", "payment-account-clinic");
  await (names
    ? alerts.in("payload->after->>accountName", names)
    : alerts.like("payload->after->>accountName", pattern));
  const zoneQuery = db.from("delivery_zones").select("id");
  const { data: zones } = await (names
    ? zoneQuery.in("name_en", names)
    : zoneQuery.like("name_en", pattern));
  const ids = (zones ?? []).map((zone) => zone.id);
  if (ids.length) {
    const { data: orders } = await db
      .from("orders")
      .select("customer_name")
      .in("zone_id", ids);
    await deleteTestOrders(
      (orders ?? [])
        .map((order) => order.customer_name)
        .filter((name) => name.startsWith("E2E Test ")),
    );
    await db.from("delivery_zones").delete().in("id", ids);
  }
  await deleteTestAuditEntries();
}

/** Whether a payment account exists that a test did not make. */
export async function realPaymentAccountExists() {
  const { data, error } = await db
    .from("payment_accounts")
    .select("id")
    .not("account_name", "like", "E2E Test %")
    .limit(1);
  if (error) throw error;
  return data.length > 0;
}

/**
 * Removes audit log entries left by tests: what test accounts changed, and
 * any entry about an "E2E Test …" row, including its removal by cleanup.
 */
export async function deleteTestAuditEntries(actorIds: string[] = []) {
  if (actorIds.length) {
    await db.from("audit_log").delete().in("actor_id", actorIds);
  }
  // The log is small in development; read it and delete by id.
  const { data } = await db
    .from("audit_log")
    .select("id, before, after")
    .limit(10_000);
  const ids = (data ?? [])
    .filter((entry) =>
      JSON.stringify([entry.before, entry.after]).includes("E2E Test "),
    )
    .map((entry) => entry.id);
  for (let start = 0; start < ids.length; start += 200) {
    await db
      .from("audit_log")
      .delete()
      .in("id", ids.slice(start, start + 200));
  }
}
