import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import {
  createTestAccount,
  db,
  deleteTestAccounts,
  deleteTestCatalogue,
  deleteTestOrders,
  insertTestProduct,
  orderVariant,
  testName,
  type TestAccount,
} from "./db";
import { signIn } from "./staff";

// Products and sets are made in the development project under "E2E Test"
// names and removed afterwards, with their photos and any test orders.
const SERVER = { timeout: 20_000 };
const logins: string[] = [];
const orders: string[] = [];

// Each test makes many round trips to a database far from this machine.
test.beforeEach(() => test.slow());

test.afterAll(async () => {
  test.setTimeout(120_000);
  await deleteTestOrders(orders);
  await deleteTestCatalogue();
  await deleteTestAccounts(logins);
});

async function signedIn(page: Page): Promise<TestAccount> {
  const staff = await createTestAccount("catalogue", { role: "staff" });
  logins.push(staff.id);
  await signIn(page, staff);
  await expect(page).toHaveURL(/\/en\/admin$/, SERVER);
  return staff;
}

/** Opens an editor and waits until React has taken it over. */
async function openEditor(page: Page, path: string) {
  await page.goto(path);
  await expect(
    page
      .locator("[data-product-editor], [data-set-editor]")
      .locator("> fieldset"),
  ).not.toHaveAttribute("disabled", /.*/, SERVER);
}

const save = async (page: Page) => {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("[data-dirty]")).toHaveCount(0, SERVER);
};

test("a new product is explained until it can be published, then sells in the shop", async ({
  page,
}) => {
  await signedIn(page);
  const name = testName("cream");
  await openEditor(page, "/en/admin/products/new");

  await page.getByLabel("Name in English").fill(name);
  await page.getByLabel("Category").selectOption({ index: 1 });
  const size = page.locator('[data-size="0"]');
  await size.getByLabel("Size in English").fill("50ml");
  await size.getByLabel("Size in French").fill("50 ml");
  await save(page);
  await expect(page).toHaveURL(/\/en\/admin\/products\/[0-9a-f-]{36}$/, SERVER);

  // Not sellable yet: the panel says what is missing, in words.
  const status = page.locator("[data-status-panel]");
  await expect(status.locator("[data-problems]")).toContainText(
    "Add the French name.",
  );
  await expect(status.locator("[data-problems]")).toContainText(
    "Give at least one size a price.",
  );
  await status.getByRole("button", { name: "Publish" }).click();
  await expect(page.locator("[data-catalogue-failure]").first()).toContainText(
    "cannot go on sale yet",
    SERVER,
  );

  await page.getByLabel("Name in French").fill(`${name} FR`);
  await page.locator('[data-size="0"]').getByLabel("Price (FCFA)").fill("4500");
  // Publishing waits for a save.
  await expect(status.getByText("Save your changes first.")).toBeVisible();
  await save(page);
  await page
    .locator("[data-status-panel]")
    .getByRole("button", { name: "Publish" })
    .click();
  await expect(page.locator('[data-status-panel="active"]')).toBeVisible(
    SERVER,
  );

  // In the shop at once, with no 3D model and no photo.
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  await page.goto(`/en/shop/${slug}`);
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  await expect(page.getByText("4,500 FCFA").first()).toBeVisible();
  await page.goto(`/en/shop?q=${encodeURIComponent(name)}`);
  await expect(page.getByText(name).first()).toBeVisible();

  // The showroom still opens: it shows only products with a model.
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const home = await page.goto("/en/showroom");
  expect(home?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a price change reaches the shop and the cart, and past orders keep theirs", async ({
  page,
}) => {
  const product = await insertTestProduct("price change", 4500, {
    draft: true,
  });
  // Published through the dashboard, which refreshes the shop's cached catalogue.
  await signedIn(page);
  await openEditor(page, `/en/admin/products/${product.id}`);
  await page
    .locator("[data-status-panel]")
    .getByRole("button", { name: "Publish" })
    .click();
  await expect(page.locator('[data-status-panel="active"]')).toBeVisible(
    SERVER,
  );
  const order = await orderVariant(product.variantId, "price change");
  orders.push(order.name);

  // A customer has it in the cart at the old price.
  await page.goto(`/en/shop/${product.slug}`);
  await expect(page.getByText("4,500 FCFA").first()).toBeVisible();
  await page.getByRole("button", { name: "Add to cart" }).first().click();

  await openEditor(page, `/en/admin/products/${product.id}`);
  await page.locator('[data-size="0"]').getByLabel("Price (FCFA)").fill("4800");
  await save(page);

  await page.goto(`/en/shop/${product.slug}`);
  await expect(page.getByText("4,800 FCFA").first()).toBeVisible();
  await page.goto("/en/cart");
  await expect(page.locator("main")).toContainText("4,800 FCFA", SERVER);

  // The order placed before the change keeps the name and price it had.
  await page.goto(`/en/admin/orders/${order.number}`);
  await expect(page.locator("main")).toContainText("4,500 FCFA");
  await expect(page.locator("main")).toContainText(product.name);
});

test("an ordered product can be archived but not deleted, and keeps its size", async ({
  page,
}) => {
  const product = await insertTestProduct("ordered");
  const order = await orderVariant(product.variantId, "ordered");
  orders.push(order.name);
  await signedIn(page);
  await openEditor(page, `/en/admin/products/${product.id}`);

  const status = page.locator("[data-status-panel]");
  await expect(
    status.getByText("can be archived but not deleted"),
  ).toBeVisible();
  await expect(status.getByRole("button", { name: "Delete" })).toHaveCount(0);

  // Removing its only size is refused: it was ordered.
  await page.getByRole("button", { name: /Remove 50ml/ }).click();
  await page.getByRole("button", { name: "Add a size" }).click();
  const size = page.locator('[data-size="0"]');
  await size.getByLabel("Size in English").fill("75ml");
  await size.getByLabel("Size in French").fill("75 ml");
  await size.getByLabel("Price (FCFA)").fill("6000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("[data-catalogue-failure]").first()).toContainText(
    "Switch it off sale instead",
    SERVER,
  );

  await page.reload();
  await page
    .locator("[data-status-panel]")
    .getByRole("button", { name: "Archive" })
    .click();
  await expect(page.locator('[data-status-panel="archived"]')).toBeVisible(
    SERVER,
  );
  const shop = await page.goto(`/en/shop/${product.slug}`);
  expect(shop?.status()).toBe(404);
});

test("stock, the quick switch and two editors at once", async ({
  page,
  browser,
  baseURL,
}) => {
  const product = await insertTestProduct("stock");
  await signedIn(page);
  await openEditor(page, `/en/admin/products/${product.id}`);

  const size = page.locator('[data-size="0"]');
  await size.getByLabel("Count stock").check();
  await save(page);
  await page.locator('[data-size="0"]').getByLabel("Add or remove").fill("5");
  await page
    .locator('[data-size="0"]')
    .getByRole("button", { name: "Apply" })
    .click();
  await expect(page.getByText("Stock is now 5.")).toBeVisible(SERVER);
  await page.reload();
  await expect(page.locator('[data-size="0"] [data-stock="5"]')).toBeVisible();

  // A colleague switches the size off from the list while this editor is open.
  const context = await browser.newContext({ baseURL });
  const other = await context.newPage();
  const colleague = await createTestAccount("catalogue colleague", {
    role: "staff",
  });
  logins.push(colleague.id);
  await signIn(other, colleague);
  await expect(other).toHaveURL(/\/en\/admin$/, SERVER);
  await other.goto(`/en/admin/products?q=${encodeURIComponent(product.name)}`);
  await other.locator(`[data-availability="${product.variantId}"]`).click();
  await expect(other.getByText("is now off sale")).toBeVisible(SERVER);
  const { data } = await db
    .from("product_variants")
    .select("available")
    .eq("id", product.variantId)
    .single();
  expect(data?.available).toBe(false);
  await context.close();

  // This editor's save would bring the old switch back, so it is refused.
  await page.getByLabel("Name in English").fill(`${product.name} renamed`);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("[data-catalogue-failure]").first()).toContainText(
    "A colleague saved this",
    SERVER,
  );
});

test("photos are optimised, described, ordered and removed", async ({
  page,
}) => {
  const product = await insertTestProduct("photos");
  await signedIn(page);
  await openEditor(page, `/en/admin/products/${product.id}`);

  const photo = (color: string) =>
    sharp({
      create: { width: 1600, height: 900, channels: 3, background: color },
    })
      .png()
      .toBuffer();
  const input = page.locator("[data-photo-input]");
  await input.setInputFiles({
    name: "first.png",
    mimeType: "image/png",
    buffer: await photo("#ADF802"),
  });
  await expect(page.locator('[data-photo="1"]')).toBeVisible(SERVER);
  await input.setInputFiles({
    name: "second.png",
    mimeType: "image/png",
    buffer: await photo("#007215"),
  });
  await expect(page.locator('[data-photo="2"]')).toBeVisible(SERVER);

  const rows = async () =>
    (
      await db
        .from("product_images")
        .select("id, path, alt_en, sort_order")
        .eq("product_id", product.id)
        .order("sort_order")
    ).data ?? [];
  const [first, second] = await rows();
  expect(first!.path).toMatch(
    new RegExp(`^products/${product.slug}/[0-9a-f-]{36}\\.webp$`),
  );
  expect(first!.alt_en).toBe(product.name);
  const { data: stored } = await db.storage
    .from("product-images")
    .download(first!.path);
  const meta = await sharp(Buffer.from(await stored!.arrayBuffer())).metadata();
  expect([meta.width, meta.height, meta.format]).toEqual([1200, 1500, "webp"]);

  await page.getByRole("button", { name: "Move photo 1 later" }).click();
  await expect(async () => {
    expect((await rows()).map((row) => row.id)).toEqual([
      second!.id,
      first!.id,
    ]);
  }).toPass(SERVER);

  const firstRow = page.locator('[data-photo="1"]');
  await firstRow
    .getByLabel("Description in English")
    .fill("A green jar on marble");
  await firstRow.getByRole("button", { name: "Save descriptions" }).click();
  await expect(page.getByText("Descriptions saved.")).toBeVisible(SERVER);

  await page.getByRole("button", { name: "Remove photo 2" }).click();
  await expect(page.locator('[data-photo="2"]')).toHaveCount(0, SERVER);
  expect(await rows()).toHaveLength(1);
  const { data: gone } = await db.storage
    .from("product-images")
    .list(`products/${product.slug}`);
  expect(gone).toHaveLength(1);
});

test("a file that only claims to be a photo is refused", async ({ page }) => {
  const product = await insertTestProduct("bad photo");
  await signedIn(page);
  await openEditor(page, `/en/admin/products/${product.id}`);
  await page.locator("[data-photo-input]").setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: Buffer.from("<html>not a photo</html>"),
  });
  await expect(page.locator("[data-catalogue-failure]").first()).toContainText(
    "not a photo",
    SERVER,
  );
  const { data } = await db
    .from("product_images")
    .select("id")
    .eq("product_id", product.id);
  expect(data).toEqual([]);
});

test("the set editor adds up its items beside the price", async ({ page }) => {
  const first = await insertTestProduct("set item one", 5000);
  const second = await insertTestProduct("set item two", 3000);
  await signedIn(page);
  await openEditor(page, "/en/admin/products/sets/new");

  const name = testName("set");
  await page.getByLabel("Name in English").fill(name);
  await page.getByLabel("Item 1").selectOption(first.variantId);
  await page.getByRole("button", { name: "Add an item" }).click();
  await page.getByLabel("Item 2").selectOption(second.variantId);
  await page
    .locator("[data-set-items] li")
    .nth(1)
    .getByLabel("Quantity")
    .fill("2");
  await expect(page.locator("[data-items-sum]")).toHaveText(
    "Items add up to 11,000 FCFA",
  );
  await page.getByLabel("Set price (FCFA)").fill("11000");
  await expect(page.getByText("Matches the items")).toBeVisible();
  await save(page);
  await expect(page).toHaveURL(
    /\/en\/admin\/products\/sets\/[0-9a-f-]{36}$/,
    SERVER,
  );
  await expect(
    page.locator("[data-status-panel] [data-problems]"),
  ).toContainText("Add the French name.");
});

test("leaving with unsaved changes asks first", async ({ page }) => {
  const product = await insertTestProduct("unsaved");
  await signedIn(page);
  await openEditor(page, `/en/admin/products/${product.id}`);
  await page.getByLabel("Description in English").fill("Changed");
  await expect(page.locator("[data-dirty]")).toBeVisible();

  page.once("dialog", (dialog) => {
    expect(dialog.message()).toContain("unsaved changes");
    void dialog.dismiss();
  });
  await page.getByRole("link", { name: "All products" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/products/${product.id}$`));
  await expect(page.getByLabel("Description in English")).toHaveValue(
    "Changed",
  );

  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("link", { name: "All products" }).click();
  await expect(page).toHaveURL(/\/en\/admin\/products$/, SERVER);
});

test("the editor fits a phone", async ({ page }) => {
  const product = await insertTestProduct("phone");
  await signedIn(page);
  await openEditor(page, `/en/admin/products/${product.id}`);
  await expect(page.locator("[data-product-editor]")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
