import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  createCashOrder,
  createTestAccount,
  db,
  deleteTestAccounts,
  deleteTestOrders,
  insertMobileMoneyOrder,
  orderStatus,
  sendTestProof,
  type TestAccount,
  type TestOrder,
} from "./db";
import { signIn } from "./staff";

// Orders and logins are made in the development project under "E2E Test"
// names and removed afterwards. Each step is a round trip to the database
// far from this machine, so server answers get a generous wait.
const SERVER = { timeout: 20_000 };
const logins: string[] = [];
const orders: string[] = [];

test.afterAll(async () => {
  test.setTimeout(120_000);
  await deleteTestOrders(orders);
  await deleteTestAccounts(logins);
});

async function staffMember(label = "desk") {
  const made = await createTestAccount(label, { role: "staff" });
  logins.push(made.id);
  return made;
}

async function cashOrder(label: string) {
  const made = await createCashOrder(label);
  orders.push(made.name);
  return made;
}

async function mobileMoneyOrder(label: string, options?: { quoted?: boolean }) {
  const made = await insertMobileMoneyOrder(label, options);
  orders.push(made.name);
  return made;
}

async function signedIn(page: Page, staff?: TestAccount) {
  const member = staff ?? (await staffMember());
  await signIn(page, member);
  await expect(page).toHaveURL(/\/en\/admin$/, SERVER);
  return member;
}

/** A second person on another device. */
async function colleague(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  const member = await signedIn(page, await staffMember("colleague"));
  return { page, member, close: () => context.close() };
}

const openOrder = (page: Page, order: TestOrder) =>
  page.goto(`/en/admin/orders/${order.number}`);

const step = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

test("visitors cannot open an order", async ({ page }) => {
  const order = await cashOrder("visitor");
  await openOrder(page, order);
  await expect(page).toHaveURL(/\/en\/admin\/sign-in$/);
  await expect(page.getByText(order.name)).toHaveCount(0);
});

test("the list shows waiting work and finds an order", async ({ page }) => {
  const cash = await cashOrder("list cash");
  const quoted = await mobileMoneyOrder("list quoted", { quoted: true });
  await signedIn(page);

  await page.goto("/en/admin/orders");
  const list = page.locator("main");
  await expect(
    list.locator(`[data-order="${cash.number}"]:visible`),
  ).toBeVisible();
  await expect(
    list.locator(`[data-order="${quoted.number}"]:visible`),
  ).toBeVisible();

  await page
    .getByRole("searchbox", { name: "Search orders" })
    .fill(quoted.name);
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=/);
  await expect(
    list.locator(`[data-order="${quoted.number}"]:visible`),
  ).toBeVisible();
  await expect(
    list.locator(`[data-order="${cash.number}"]:visible`),
  ).toHaveCount(0);

  await page.getByRole("link", { name: quoted.number }).first().click();
  await expect(
    page.getByRole("heading", { name: quoted.number }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Set the delivery fee" }),
  ).toHaveCount(0);
  await expect(page.locator("[data-quote-form]")).toBeVisible();
});

test("a cash order goes through every step, once per tap", async ({ page }) => {
  const order = await cashOrder("every step");
  const staff = await signedIn(page);
  await openOrder(page, order);

  // In French, because the customer ordered in French.
  await expect(page.locator("[data-whatsapp]")).toHaveAttribute(
    "href",
    /text=Bonjour/,
  );

  const steps: [string, string][] = [
    ["Confirm the order", "confirmed"],
    ["Start preparing", "preparing"],
    ["Send out for delivery", "out_for_delivery"],
    ["Mark as delivered", "delivered"],
  ];
  for (const [label, status] of steps) {
    await step(page, label).click();
    await expect(page.locator(`[data-order-status="${status}"]`)).toBeVisible(
      SERVER,
    );
    expect(await orderStatus(order.id)).toBe(status);
  }
  await expect(page.getByText("Delivered. Nothing more to do.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Cancel the order" }),
  ).toHaveCount(0);
  await expect(page.locator("[data-history]")).toContainText(
    `by ${staff.name}`,
  );
});

test("a step taken on an old page is refused and the page catches up", async ({
  page,
  browser,
  baseURL,
}) => {
  const order = await cashOrder("stale page");
  await signedIn(page);
  await openOrder(page, order);
  const other = await colleague(browser, baseURL);
  await openOrder(other.page, order);

  await step(other.page, "Confirm the order").click();
  await expect(
    other.page.locator('[data-order-status="confirmed"]'),
  ).toBeVisible(SERVER);

  // This page may already have caught up live; if not, its tap is refused.
  const confirm = step(page, "Confirm the order");
  if (await confirm.isVisible()) {
    await confirm.click();
    await expect(page.locator("[data-desk-failure]")).toContainText(
      "A colleague changed this order",
      SERVER,
    );
  }
  await expect(page.locator('[data-order-status="confirmed"]')).toBeVisible(
    SERVER,
  );
  await expect(step(page, "Start preparing")).toBeVisible();
  expect(await orderStatus(order.id)).toBe("confirmed");
  await other.close();
});

test("a quoted order gets its fee, and a proof is rejected then approved", async ({
  page,
}) => {
  const order = await mobileMoneyOrder("quote and proof", { quoted: true });
  await signedIn(page);
  await openOrder(page, order);

  // An empty fee is not free delivery.
  await page.getByRole("button", { name: "Send the fee" }).click();
  await expect(page.getByText("Enter a whole number of FCFA")).toBeVisible(
    SERVER,
  );
  await page.getByLabel("Delivery fee (FCFA)").fill("2500");
  await expect(page.getByText("New total: 7,500 FCFA")).toBeVisible();
  await page.getByRole("button", { name: "Send the fee" }).click();
  await expect(
    page.locator('[data-order-status="awaiting_payment"]'),
  ).toBeVisible(SERVER);
  await expect(page.locator("[data-total]")).toHaveText("7,500 FCFA");

  // The customer sends a screenshot; the open page shows it without a reload.
  await sendTestProof(order, "MP241210.1234.A1");
  const review = page.locator("[data-payment-review]");
  await expect(review).toBeVisible(SERVER);
  await expect(review.locator("[data-expected]")).toHaveText("7,500 FCFA");
  await expect(review.locator("[data-transaction]")).toHaveText(
    "MP241210.1234.A1",
  );
  await expect(
    review.getByRole("img", { name: /Screenshot sent/ }),
  ).toBeVisible();

  // Approval needs the tick.
  await review.getByRole("button", { name: "Approve the payment" }).click();
  await expect(review.getByText("Tick the box once you have seen")).toBeVisible(
    SERVER,
  );

  await review.getByRole("button", { name: "Reject the proof" }).click();
  const dialog = page.getByRole("dialog", {
    name: "Reject this payment proof?",
  });
  await dialog
    .getByRole("button", { name: "Reject and tell the customer" })
    .click();
  await expect(
    dialog.getByText("Write a reason for the customer."),
  ).toBeVisible(SERVER);
  await dialog
    .getByLabel("Reason for the customer")
    .fill("The amount was 7,000, not 7,500.");
  await dialog
    .getByRole("button", { name: "Reject and tell the customer" })
    .click();
  await expect(
    page.locator('[data-order-status="awaiting_payment"]'),
  ).toBeVisible(SERVER);
  await expect(
    page.getByText("The amount was 7,000, not 7,500.").first(),
  ).toBeVisible();

  // Unique per run: an approved ID would block the other project's approval.
  await sendTestProof(order, `MP${Date.now()}.B2`);
  await expect(review).toBeVisible(SERVER);
  await review.getByLabel(/I saw 7,500 FCFA arrive/).check();
  await review.getByRole("button", { name: "Approve the payment" }).click();
  await expect(page.locator('[data-order-status="confirmed"]')).toBeVisible(
    SERVER,
  );
  expect(await orderStatus(order.id)).toBe("confirmed");
});

test("the second of two approvals at once gets a clear message", async ({
  page,
  browser,
  baseURL,
}) => {
  const order = await mobileMoneyOrder("two approvals");
  await sendTestProof(order, `TWO${Date.now()}`);
  await signedIn(page);
  const other = await colleague(browser, baseURL);
  await openOrder(page, order);
  await openOrder(other.page, order);

  const approve = async (p: Page) => {
    const review = p.locator("[data-payment-review]");
    await review.getByRole("checkbox").check();
    await review.getByRole("button", { name: "Approve the payment" }).click();
  };
  await Promise.all([approve(page), approve(other.page)]);

  // One page is confirmed by its own tap; the other is told, then catches up.
  const told = async (p: Page) =>
    (await p.locator("[data-desk-failure]").count()) > 0;
  await expect(async () => {
    expect((await told(page)) || (await told(other.page))).toBe(true);
  }).toPass(SERVER);
  for (const p of [page, other.page]) {
    if (await told(p)) {
      await expect(p.locator("[data-desk-failure]")).toContainText(
        "A colleague changed this order",
      );
    }
    await expect(p.locator('[data-order-status="confirmed"]')).toBeVisible(
      SERVER,
    );
  }
  const { data: proofs } = await db
    .from("payment_proofs")
    .select("status")
    .eq("order_id", order.id);
  expect(proofs).toEqual([{ status: "approved" }]);
  await other.close();
});

test("a reused transaction ID is pointed out", async ({ page }) => {
  const id = `REUSE${Date.now()}`;
  const first = await mobileMoneyOrder("reuse first");
  const second = await mobileMoneyOrder("reuse second");
  await sendTestProof(first, id);
  await sendTestProof(second, id.toLowerCase());
  await signedIn(page);
  await openOrder(page, second);
  await expect(page.locator('[data-reused="sent"]')).toContainText(
    first.number,
  );
});

test("a new order appears without refreshing, also after a lost connection", async ({
  page,
  context,
}) => {
  await signedIn(page);
  await page.goto("/en/admin/orders?status=all");
  // Give the live connection a moment to open.
  await page.waitForTimeout(2_000);

  const order = await cashOrder("live");
  await expect(page.getByText(`New order ${order.number}`)).toBeVisible(SERVER);
  await expect(
    page.locator(`[data-order="${order.number}"]:visible`),
  ).toBeVisible(SERVER);

  await context.setOffline(true);
  await expect(page.locator("[data-live-paused]")).toBeVisible(SERVER);
  const missed = await cashOrder("while offline");
  await context.setOffline(false);
  await expect(page.getByText("Live updates are back")).toBeVisible({
    timeout: 45_000,
  });
  await expect(
    page.locator(`[data-order="${missed.number}"]:visible`),
  ).toBeVisible(SERVER);
  await expect(page.locator("[data-live-paused]")).toHaveCount(0);
});

test("the order page lists its emails and sends a fresh copy", async ({
  page,
}) => {
  const order = await cashOrder("emails");
  // As if Resend had failed every attempt.
  const { error } = await db
    .from("email_outbox")
    .update({
      status: "failed",
      attempts: 8,
      last_error: "resend:internal_server_error",
    })
    .eq("order_id", order.id);
  if (error) throw error;

  await signedIn(page);
  await openOrder(page, order);
  const panel = page.locator("[data-order-emails]");
  await expect(
    panel.getByText("The customer gave no email address", { exact: false }),
  ).toBeVisible(SERVER);
  const failed = panel.locator(
    '[data-email="order-received-clinic"][data-email-status="failed"]',
  );
  await expect(failed.getByText("Stopped after 8 tries.")).toBeVisible();
  await expect(
    failed.getByText("To the clinic", { exact: true }),
  ).toBeVisible();

  await failed.getByRole("button", { name: "Send again" }).click();
  await expect(page.getByText("Queued. It goes out in a moment.")).toBeVisible(
    SERVER,
  );
  // The copy waits to be sent, so it offers no second copy.
  const copy = panel.locator(
    '[data-email="order-received-clinic"]:not([data-email-status="failed"])',
  );
  await expect(copy).toHaveCount(1, SERVER);
  await expect(copy.getByRole("button", { name: "Send again" })).toHaveCount(0);

  const { data } = await db
    .from("email_outbox")
    .select("template, recipient")
    .eq("order_id", order.id);
  expect(data).toEqual([
    { template: "order-received-clinic", recipient: null },
    { template: "order-received-clinic", recipient: null },
  ]);
});

test("an order page fits a phone", async ({ page }) => {
  const order = await mobileMoneyOrder("phone width");
  await sendTestProof(order, `PHONE${Date.now()}`);
  await signedIn(page);
  await openOrder(page, order);
  await expect(page.locator("[data-payment-review]")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
