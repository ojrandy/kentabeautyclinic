import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page, type Route } from "@playwright/test";
import { join } from "node:path";

// These tests place real orders in the linked development project, each under
// a unique test name, and delete exactly those orders afterwards. No payment
// account is configured there yet, so only cash on delivery in Buea can be
// ordered; mobile money is covered by unit and database tests.
process.loadEnvFile(join(process.cwd(), ".env.local"));
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  { auth: { persistSession: false } },
);

const created: string[] = [];
const testName = (label: string) => {
  const name = `E2E Test ${label} ${Math.random().toString(36).slice(2, 8)}`;
  created.push(name);
  return name;
};
const ordersNamed = async (name: string) => {
  const { data, error } = await db
    .from("orders")
    .select("number, customer_phone, subtotal_xaf, total_xaf, status")
    .eq("customer_name", name);
  if (error) throw error;
  return data;
};

test.afterAll(async () => {
  if (created.length > 0) {
    await db.from("orders").delete().in("customer_name", created);
  }
});

test.beforeEach(async ({ page }) => {
  // Each test is its own visitor, so the order limit per address holds apart.
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 250) + 1}, 10.0.0.${Math.floor(Math.random() * 250)}`,
  });
});

async function addGlowOil(page: Page, times = 1) {
  await page.goto("/en/shop/radiant-glow-oil");
  for (let n = 0; n < times; n += 1) {
    await page.getByRole("button", { name: "Add to cart" }).click();
  }
  await expect(page.getByText(`Added. ${times} `)).toBeVisible();
}

async function fillCheckout(page: Page, name: string, zone = "Buea") {
  await page.goto("/en/checkout");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill("6 75 52 73 68");
  await page.getByText(zone, { exact: true }).click();
  await page.getByLabel("Delivery address").fill("Molyko, near the junction");
}

const place = (page: Page) => page.getByRole("button", { name: "Place order" });

/**
 * Rewrites the body of the checkout's server action. Returns a check that
 * the rewrite really changed what was sent.
 */
async function rewriteOrder(
  page: Page,
  rewrite: (body: string) => string,
): Promise<() => boolean> {
  let changed = false;
  await page.route("**/en/checkout", async (route: Route) => {
    const request = route.request();
    if (request.method() !== "POST" || !request.headers()["next-action"]) {
      return route.continue();
    }
    const body = request.postData() ?? "";
    const next = rewrite(body);
    changed ||= next !== body;
    await route.continue({ postData: next });
  });
  return () => changed;
}

test("a cash on delivery order in Buea opens its private page", async ({
  page,
}) => {
  const name = testName("cod");
  await addGlowOil(page, 2);
  await fillCheckout(page, name);
  // Buea offers only cash on delivery while no account is set up, so it is chosen.
  await expect(page.getByLabel("Cash on delivery")).toBeChecked();
  await expect(page.locator("[data-checkout-total]")).toHaveAttribute(
    "data-checkout-total",
    "11000",
  );
  await place(page).click();

  await expect(page).toHaveURL(/\/en\/order\/[A-Za-z0-9_-]{43}$/);
  await expect(page.getByText("Thank you. We have your order.")).toBeVisible();
  await expect(page.locator("[data-order-total]")).toHaveText("11,000 FCFA");
  await expect(page.locator("[data-order-status]")).toHaveAttribute(
    "data-order-status",
    "new",
  );
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Cart, empty" }),
  ).toBeVisible();

  const [order] = await ordersNamed(name);
  expect(order).toMatchObject({
    customer_phone: "+237675527368",
    subtotal_xaf: 10000,
    total_xaf: 11000,
    status: "new",
  });
  await expect(page.locator("[data-order-number]")).toHaveAttribute(
    "data-order-number",
    order!.number,
  );

  // The page is private: no index, no referrer, and a changed link shows nothing.
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute(
    "content",
    "no-referrer",
  );
  const url = page.url();
  const wrong = `${url.slice(0, -1)}${url.endsWith("A") ? "B" : "A"}`;
  const response = await page.goto(wrong);
  expect(response?.status()).toBe(404);
  await expect(page.locator("main")).not.toContainText(order!.number);
  await expect(page.locator("main")).not.toContainText("11,000");

  // In French, the same link shows the order in French.
  await page.goto(url.replace("/en/", "/fr/"));
  await expect(page.getByText("Merci. Nous avons bien reçu")).toBeVisible();
});

test("a price changed in the browser has no effect", async ({ page }) => {
  const name = testName("price");
  await addGlowOil(page);
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("kenta-cart")!);
    data.lines[0].seenPriceXaf = 1;
    localStorage.setItem("kenta-cart", JSON.stringify(data));
  });
  await fillCheckout(page, name);
  const rewritten = await rewriteOrder(page, (body) =>
    body
      .replace(/"quantity":1/, '"quantity":1,"priceXaf":1,"unit_price_xaf":1')
      .replace(/^\[\{/, '[{"subtotalXaf":1,"totalXaf":1,'),
  );
  await place(page).click();
  await expect(page.locator("[data-order-total]")).toHaveText("6,000 FCFA");
  expect(rewritten()).toBe(true);
  const [order] = await ordersNamed(name);
  expect(order).toMatchObject({ subtotal_xaf: 5000, total_xaf: 6000 });
});

test("a double tap creates one order", async ({ page }) => {
  const name = testName("double");
  await addGlowOil(page);
  await fillCheckout(page, name);
  await place(page).dblclick();
  await expect(page).toHaveURL(/\/en\/order\//);
  expect(await ordersNamed(name)).toHaveLength(1);
});

test("a retry after a lost reply finds the same order", async ({ page }) => {
  const name = testName("retry");
  await addGlowOil(page);
  await fillCheckout(page, name);

  // The first request reaches the server, but its reply never arrives.
  let lost = false;
  await page.route("**/en/checkout", async (route) => {
    const request = route.request();
    if (
      !lost &&
      request.method() === "POST" &&
      request.headers()["next-action"]
    ) {
      lost = true;
      await route.fetch();
      return route.abort("connectionreset");
    }
    return route.continue();
  });
  await place(page).click();
  await expect(page.locator("[data-checkout-failure]")).toHaveAttribute(
    "data-checkout-failure",
    "network",
  );
  // Everything typed is still there.
  await expect(page.getByLabel("Full name")).toHaveValue(name);
  expect(await ordersNamed(name)).toHaveLength(1);

  await place(page).click();
  await expect(page).toHaveURL(/\/en\/order\//);
  expect(await ordersNamed(name)).toHaveLength(1);
});

test("the server refuses cash on delivery outside the allowed zones", async ({
  page,
}) => {
  const name = testName("cod-refused");
  await addGlowOil(page);
  await fillCheckout(page, name);
  const elsewhere = await page
    .getByLabel("Elsewhere in Cameroon")
    .getAttribute("value");
  const buea = await page.getByLabel("Buea").getAttribute("value");
  const rewritten = await rewriteOrder(page, (body) =>
    body.replace(buea!, elsewhere!),
  );
  await place(page).click();
  await expect(page.locator("[data-checkout-failure]")).toHaveAttribute(
    "data-checkout-failure",
    "cod_not_allowed",
  );
  expect(rewritten()).toBe(true);
  await expect(page).toHaveURL(/\/en\/checkout$/);
  expect(await ordersNamed(name)).toHaveLength(0);
});

test("a quoted zone with no payment method says how to order", async ({
  page,
}) => {
  await addGlowOil(page);
  await page.goto("/fr/checkout");
  await page.getByText("Ailleurs au Cameroun", { exact: true }).click();
  await expect(
    page.getByText("Le paiement en ligne n’est pas encore possible"),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Commander sur WhatsApp" }),
  ).toHaveAttribute("href", /wa\.me/);
  await expect(page.getByText("À confirmer")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Passer la commande" }),
  ).toBeDisabled();
});

test("mistakes are explained and what was typed survives a reload", async ({
  page,
}) => {
  await addGlowOil(page);
  await page.goto("/en/checkout");
  await place(page).click();
  await expect(page.getByText("Fill this in.").first()).toBeVisible();
  await expect(page.getByText("Choose where we should deliver.")).toBeVisible();

  await page.getByLabel("Full name").fill("Ama Ndoh");
  await page.getByLabel("Phone number").fill("12345");
  await page.getByLabel("Email").fill("ama@");
  await page.getByLabel("Email").blur();
  await expect(page.getByText(/Enter a number we can call/)).toBeVisible();
  await expect(page.getByText(/Enter an email such as/)).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Full name")).toHaveValue("Ama Ndoh");
  await expect(page.getByLabel("Phone number")).toHaveValue("12345");
});

test("an empty cart has nothing to check out", async ({ page }) => {
  await page.goto("/en/checkout");
  await expect(
    page.locator("#main").getByText("Your cart is empty"),
  ).toBeVisible();
});

test("checkout fits a 360 px screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await addGlowOil(page);
  await page.goto("/en/checkout");
  await page.getByText("Buea", { exact: true }).click();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
