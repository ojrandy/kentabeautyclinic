import { expect, test, type Page } from "@playwright/test";
import {
  createCashOrder,
  createTestAccount,
  db,
  deleteTestAccounts,
  deleteTestOrders,
  type TestOrder,
} from "./db";
import { signIn } from "./staff";

// Orders and logins are made in the development project under "E2E Test"
// names and removed afterwards. Other test runs may confirm orders at the same
// time, so sales are compared before and after, never as absolute numbers.
const SERVER = { timeout: 20_000 };
const logins: string[] = [];
const orders: string[] = [];

test.afterAll(async () => {
  test.setTimeout(120_000);
  await deleteTestOrders(orders);
  await deleteTestAccounts(logins);
});

/** A phone number no real customer has: +237 6 followed by random digits. */
const testPhone = () =>
  `+2376${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;

async function cashOrder(
  label: string,
  options?: { phone?: string; prefix?: string },
) {
  const made = await createCashOrder(label, options);
  orders.push(made.name);
  return made;
}

async function signedIn(page: Page) {
  const member = await createTestAccount("overview", { role: "staff" });
  logins.push(member.id);
  await signIn(page, member);
  await expect(page).toHaveURL(/\/en\/admin$/, SERVER);
  return member;
}

const digits = (text: string | null) => Number((text ?? "").replace(/\D/g, ""));

async function todaysSales(page: Page) {
  await page.goto("/en/admin?range=today");
  const sales = page.locator('[data-total="sales"]');
  await expect(sales).toBeVisible(SERVER);
  return {
    sales: digits(await sales.textContent()),
    orders: digits(await page.locator('[data-total="orders"]').textContent()),
  };
}

async function confirm(page: Page, order: TestOrder) {
  await page.goto(`/en/admin/orders/${order.number}`);
  await page
    .getByRole("button", { name: "Confirm the order", exact: true })
    .click();
  await expect(page.locator('[data-order-status="confirmed"]')).toBeVisible(
    SERVER,
  );
}

/**
 * Today's sales worked out here from raw rows, apart from the database's own
 * sums: orders whose confirmation falls on today's date in Buea (UTC+1) and
 * that are not cancelled, products only, delivery apart.
 */
async function salesByHand() {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
  }).format(new Date());
  const start = new Date(`${today}T00:00:00+01:00`);
  const end = new Date(start.getTime() + 86_400_000);
  const { data, error } = await db
    .from("order_events")
    .select("order_id, orders!inner (status, subtotal_xaf, delivery_fee_xaf)")
    .eq("to_status", "confirmed")
    .gte("created_at", start.toISOString())
    .lt("created_at", end.toISOString());
  if (error) throw error;
  type Sums = {
    status: string;
    subtotal_xaf: number;
    delivery_fee_xaf: number | null;
  };
  // The client here has no generated types, so the joined order may come
  // typed as a list; it is one row.
  const counted = new Map<string, Sums>();
  for (const row of data) {
    const order: Sums | undefined = [row.orders].flat()[0];
    if (order && order.status !== "cancelled") counted.set(row.order_id, order);
  }
  let sales = 0;
  let delivery = 0;
  for (const order of counted.values()) {
    sales += order.subtotal_xaf;
    delivery += order.delivery_fee_xaf ?? 0;
  }
  return { sales, delivery, orders: counted.size, ids: [...counted.keys()] };
}

test("puts work first, and counts a confirmed order in today's sales", async ({
  page,
}) => {
  await signedIn(page);
  const order = await cashOrder("overview sale");

  await page.goto("/en/admin?range=today");
  const toConfirm = page.locator('[data-work="confirm"]');
  await expect(toConfirm).not.toHaveAttribute("data-count", "0", SERVER);
  await expect(toConfirm.getByRole("link")).toHaveAttribute(
    "href",
    "/en/admin/orders?status=new",
  );
  await expect(
    page.getByRole("heading", { name: "Waiting longest" }),
  ).toBeVisible();

  await confirm(page, order);

  // Other test runs may confirm orders meanwhile, so read both sides again
  // until they agree on one moment.
  let byHand = await salesByHand();
  await expect
    .poll(
      async () => {
        byHand = await salesByHand();
        const shown = await todaysSales(page);
        const delivery = digits(
          await page.locator('[data-total="delivery"]').textContent(),
        );
        return [
          shown.sales - byHand.sales,
          shown.orders - byHand.orders,
          delivery - byHand.delivery,
        ];
      },
      { timeout: 30_000 },
    )
    .toEqual([0, 0, 0]);
  expect(byHand.ids).toContain(order.id);

  // The same figures have a text table under the chart.
  await page.getByText("Show the numbers as a table").click();
  await expect(
    page.getByRole("table", { name: "Sales by hour" }),
  ).toBeVisible();

  // French: the same figures under French words.
  await page.goto("/fr/admin?range=today");
  await expect(
    page.getByRole("heading", { name: "Ventes", exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-total="sales"]')).toContainText("FCFA");
});

test("a custom range and an empty period still read clearly", async ({
  page,
}) => {
  await signedIn(page);
  await page.goto("/en/admin?range=custom&from=2020-01-01&to=2020-01-03");
  await expect(page.locator("[data-period]")).toContainText(/1\s–\s3 Jan 2020/);
  await expect(
    page.getByText("No confirmed sales in this period"),
  ).toBeVisible();
  await expect(page.locator('[data-total="average"]')).toHaveText("–");
});

test("groups a customer's orders by phone number", async ({ page }) => {
  await signedIn(page);
  const phone = testPhone();
  const first = await cashOrder("customer one", { phone });
  const second = await cashOrder("customer two", { phone });

  await page.goto("/en/admin/customers");
  await page.getByLabel("Search customers").fill(second.name);
  await page.getByRole("button", { name: "Search" }).click();
  const row = page
    .locator(`[data-customer="${phone}"]`)
    .filter({ visible: true });
  await expect(row).toHaveCount(1, SERVER);
  await expect(row).toContainText("2");

  // Any name the customer used finds them, not only the latest.
  await page.goto(`/en/admin/customers?q=${encodeURIComponent(first.name)}`);
  await expect(
    page.locator(`[data-customer="${phone}"]`).filter({ visible: true }),
  ).toHaveCount(1, SERVER);

  await page.goto(`/en/admin/customers/${phone.slice(1)}`);
  await expect(page.getByRole("heading", { name: second.name })).toBeVisible();
  for (const order of [first, second]) {
    await expect(
      page.locator(`[data-order="${order.number}"]`).filter({ visible: true }),
    ).toHaveCount(1);
  }
  // No customer's name in the tab title.
  await expect(page).toHaveTitle(/^Customer/);

  await page.goto("/en/admin/customers/237000");
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
});

test("exports orders as a CSV that a spreadsheet cannot run", async ({
  page,
}) => {
  await signedIn(page);
  const order = await cashOrder("csv", { prefix: "=" });

  const response = await page.request.get(
    "/en/admin/orders/export?range=today",
  );
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("text/csv; charset=utf-8");
  expect(response.headers()["content-disposition"]).toMatch(
    /^attachment; filename="kenta-orders-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv"$/,
  );
  expect(response.headers()["cache-control"]).toContain("no-store");

  const csv = await response.text();
  expect(csv.startsWith('\uFEFF"Order","Placed (Buea time)"')).toBe(true);
  const line = csv
    .split("\r\n")
    .find((row) => row.startsWith(`"${order.number}"`));
  expect(line).toBeDefined();
  expect(line).toContain(`"'${order.name}"`);
  expect(line).toContain(`"'+237675527368"`);
  expect(line).toContain('"To confirm"');

  // French headings and statuses for a French dashboard.
  const french = await page.request.get("/fr/admin/orders/export?range=today");
  expect(await french.text()).toContain('"À confirmer"');
});

test("visitors get nothing from the overview, customers or export", async ({
  page,
}) => {
  const response = await page.request.get("/en/admin/orders/export?range=30d", {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(401);
  expect(await response.text()).toBe("");

  for (const path of [
    "/en/admin",
    "/en/admin/customers",
    "/en/admin/customers/237675527368",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/en\/admin\/sign-in$/);
  }
});
