import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  db,
  deleteTestOrders,
  PUBLISHABLE_KEY,
  SUPABASE_URL,
  testName,
} from "./db";

// No payment account exists yet, so checkout cannot make a mobile money
// order. These tests insert one directly, waiting for payment, under a test
// name, and delete it with its files afterwards.
const BUEA = "817eec18-7319-56f9-b0c0-d6f0c800bbbc";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const created: string[] = [];

test.afterAll(async () => {
  // Several orders and files, each a round trip to the database.
  test.setTimeout(120_000);
  await deleteTestOrders(created);
});

// Sending a proof makes several round trips to the database and returns the
// re-rendered page, which takes a few seconds from a machine far from it.
const SERVER = { timeout: 20_000 };

async function mobileMoneyOrder() {
  const name = testName("momo");
  created.push(name);
  const token = randomBytes(32).toString("base64url");
  const { data, error } = await db
    .from("orders")
    .insert({
      // The real numbering function is private; test orders do not use it.
      number: `E2E-${randomBytes(4).toString("hex")}`,
      access_token_hash: createHash("sha256").update(token).digest("hex"),
      idempotency_key: randomUUID(),
      customer_name: name,
      customer_phone: "+237675527368",
      locale: "en",
      zone_id: BUEA,
      zone_name_en: "Buea",
      zone_name_fr: "Buea",
      delivery_mode: "fixed",
      address: "Molyko",
      subtotal_xaf: 5000,
      delivery_fee_xaf: 1000,
      payment_method: "mtn_momo",
      status: "awaiting_payment",
    })
    .select("id, number")
    .single();
  if (error) throw error;
  const { data: size } = await db
    .from("product_variants")
    .select("id, products!inner (slug)")
    .eq("products.slug", "radiant-glow-oil")
    .eq("is_default", true)
    .single();
  const { error: itemError } = await db.from("order_items").insert({
    order_id: data.id,
    variant_id: size!.id,
    name_en: "Radiant Moisturizing Glow Oil",
    name_fr: "Huile éclat hydratante Radiant",
    size_label_en: "100 ml",
    size_label_fr: "100 ml",
    unit_price_xaf: 5000,
    quantity: 1,
  });
  if (itemError) throw itemError;
  return { ...data, token };
}

const orderNow = async (id: string) => {
  const { data } = await db
    .from("orders")
    .select("status, payment_proofs (storage_path, transaction_id, status)")
    .eq("id", id)
    .single();
  return data!;
};

const storedFiles = async (id: string) =>
  (await db.storage.from("payment-proofs").list(id)).data ?? [];

async function chooseScreenshot(
  page: Page,
  file: { name: string; mimeType: string; buffer: Buffer },
) {
  await page.locator("[data-proof-form] input[type=file]").setInputFiles(file);
}

const sendProof = (page: Page) =>
  page.locator("[data-proof-form] button[type=submit]").click();

const signedUpload = "**/storage/v1/object/upload/sign/payment-proofs/**";

test("a mobile money order shows how to pay and accepts a screenshot", async ({
  page,
}) => {
  const order = await mobileMoneyOrder();
  const response = await page.goto(`/en/order/${order.token}`);

  // The order-link rules: no referrer, not indexed, never cached.
  const headers = response!.headers();
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["x-robots-tag"]).toContain("noindex");
  expect(headers["cache-control"]).toContain("no-store");

  const pay = page.locator("[data-pay]");
  await expect(pay).toContainText("Pay with MTN Mobile Money");
  await expect(pay).toContainText("Send exactly 6,000 FCFA");
  // No account is set up in the development project yet.
  await expect(pay).toContainText("details are being updated");
  await expect(
    page.getByRole("button", { name: "Copy the link" }),
  ).toBeVisible();

  // The transaction ID is checked before anything is sent.
  await chooseScreenshot(page, {
    name: "payment.png",
    mimeType: "image/png",
    buffer: PNG,
  });
  await page.getByLabel("Transaction ID").fill("1.2");
  await sendProof(page);
  await expect(
    page.getByText(/at least four letters or numbers/),
  ).toBeVisible();

  await page.getByLabel("Transaction ID").fill("MP241210.1234.A12345");
  await sendProof(page);
  await expect(page.locator("[data-notice=wait]")).toBeVisible(SERVER);
  await expect(page.locator("[data-notice=wait]")).toContainText(
    "MP241210.1234.A12345",
  );
  await expect(pay).toBeHidden();

  const now = await orderNow(order.id);
  expect(now.status).toBe("payment_review");
  expect(now.payment_proofs).toHaveLength(1);
  const path = now.payment_proofs[0]!.storage_path;
  expect(path.startsWith(`${order.id}/`)).toBe(true);

  // The screenshot cannot be opened without a signed link.
  for (const [url, init] of [
    [`${SUPABASE_URL}/storage/v1/object/public/payment-proofs/${path}`, {}],
    [
      `${SUPABASE_URL}/storage/v1/object/payment-proofs/${path}`,
      { headers: { apikey: PUBLISHABLE_KEY } },
    ],
    [
      `${SUPABASE_URL}/storage/v1/object/authenticated/payment-proofs/${path}`,
      {
        headers: {
          apikey: PUBLISHABLE_KEY,
          authorization: `Bearer ${PUBLISHABLE_KEY}`,
        },
      },
    ],
  ] as const) {
    const attempt = await fetch(url, init);
    expect(attempt.ok, url).toBe(false);
  }
  const { data: signed } = await db.storage
    .from("payment-proofs")
    .createSignedUrl(path, 60);
  expect((await fetch(signed!.signedUrl)).ok).toBe(true);
});

test("a renamed file that is not an image is refused", async ({ page }) => {
  const order = await mobileMoneyOrder();
  await page.goto(`/en/order/${order.token}`);
  let uploads = 0;
  page.on("request", (request) => {
    if (request.url().includes("/object/upload/sign/")) uploads += 1;
  });

  // The browser refuses it first.
  await chooseScreenshot(page, {
    name: "payment.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("This is a text file with a .jpg name."),
  });
  await expect(
    page.getByText("This file is not a photo or screenshot."),
  ).toBeVisible();

  // A client that skips that check still meets the server's check of the
  // stored file: the bytes are swapped on the way to storage.
  await page.route(signedUpload, (route) =>
    route.continue({ postData: Buffer.from("%PDF-1.7 not an image at all") }),
  );
  await chooseScreenshot(page, {
    name: "payment.png",
    mimeType: "image/png",
    buffer: PNG,
  });
  await page.getByLabel("Transaction ID").fill("MP241210.9999");
  await sendProof(page);
  await expect(page.locator("[data-proof-failure]")).toHaveAttribute(
    "data-proof-failure",
    "invalid_file",
    SERVER,
  );
  expect(uploads).toBe(1);

  const now = await orderNow(order.id);
  expect(now.status).toBe("awaiting_payment");
  expect(now.payment_proofs).toHaveLength(0);
  // The refused file was deleted from storage.
  expect(await storedFiles(order.id)).toHaveLength(0);
});

test("a stopped upload can be retried", async ({ page }) => {
  // Two uploads and several round trips to the database.
  test.slow();
  const order = await mobileMoneyOrder();
  await page.goto(`/fr/order/${order.token}`);
  let attempts = 0;
  await page.route(signedUpload, (route) => {
    attempts += 1;
    return attempts === 1 ? route.abort("connectionreset") : route.continue();
  });

  await chooseScreenshot(page, {
    name: "paiement.png",
    mimeType: "image/png",
    buffer: PNG,
  });
  await page.getByLabel("Identifiant de transaction").fill("CI241210.5678");
  await sendProof(page);
  await expect(page.locator("[data-proof-failure]")).toHaveAttribute(
    "data-proof-failure",
    "uploadStopped",
    SERVER,
  );
  await expect(page.getByText("L’envoi s’est interrompu.")).toBeVisible();
  // What was typed and chosen is kept.
  await expect(page.getByLabel("Identifiant de transaction")).toHaveValue(
    "CI241210.5678",
  );

  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.locator("[data-notice=wait]")).toBeVisible(SERVER);
  expect(attempts).toBe(2);
  expect((await orderNow(order.id)).status).toBe("payment_review");
  expect(await storedFiles(order.id)).toHaveLength(1);
});

test("a large photo is made smaller before it is sent", async ({ page }) => {
  test.slow();
  const order = await mobileMoneyOrder();
  await page.goto(`/en/order/${order.token}`);
  // A 3000 × 4000 PNG saved without compression: about 36 MB, far over the
  // 5 MB limit, so it must be shrunk in the browser to be sent at all.
  const big = await sharp({
    create: {
      width: 3000,
      height: 4000,
      channels: 3,
      background: { r: 236, g: 253, b: 238 },
    },
  })
    .png({ compressionLevel: 0 })
    .toBuffer();
  expect(big.length).toBeGreaterThan(5 * 1024 * 1024);

  let sentType = "";
  page.on("request", (request) => {
    if (request.url().includes("/object/upload/sign/")) {
      sentType = request.headers()["content-type"] ?? "";
    }
  });
  await chooseScreenshot(page, {
    name: "photo.png",
    mimeType: "image/png",
    buffer: big,
  });
  await page.getByLabel("Transaction ID").fill("MP241210.4321");
  await sendProof(page);
  await expect(page.locator("[data-notice=wait]")).toBeVisible({
    timeout: 40_000,
  });
  expect(sentType).toBe("image/jpeg");
  const [stored] = await storedFiles(order.id);
  const size = Number(stored?.metadata?.size ?? 0);
  expect(size).toBeGreaterThan(0);
  expect(size).toBeLessThan(big.length / 10);
});

test("a missing token shows nothing about any order", async ({ page }) => {
  for (const path of ["/en/order/x", `/en/order/${"A".repeat(43)}`]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.locator("[data-not-found]")).toBeVisible();
    await expect(page.locator("main")).not.toContainText("KBC-");
  }
});
