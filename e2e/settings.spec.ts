import {
  expect,
  test,
  type Browser,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { randomUUID, createHash } from "node:crypto";
import {
  createTestAccount,
  db,
  deleteTestAccounts,
  deleteTestOrders,
  deleteTestSettings,
  realOwnerExists,
  realPaymentAccountExists,
  testName,
  type TestAccount,
} from "./db";
import { signIn } from "./staff";

// The owner's settings change shared rows in the development project (the
// one settings row, one account per payment method), so these tests run one
// at a time, on the desktop project only, and put everything back. Phones get
// a layout check that changes nothing.
test.describe.configure({ mode: "serial" });

const created: string[] = [];
const orderNames: string[] = [];
// Payment account and zone names this file made, for its own cleanup.
const settingNames: string[] = [];
const SERVER = { timeout: 20_000 };
const GLOW_OIL = "374ca048-75d9-539c-93e7-bc1b6c3a5d81";

test.afterAll(async () => {
  test.setTimeout(120_000);
  await deleteTestOrders(orderNames);
  await deleteTestSettings(settingNames);
  await deleteTestAccounts(created);
});

async function account(...args: Parameters<typeof createTestAccount>) {
  const made = await createTestAccount(...args);
  created.push(made.id);
  return made;
}

const OWNER_PAGES = [
  "/admin/settings",
  "/admin/settings/delivery",
  "/admin/settings/clinic",
  "/admin/settings/activity",
  "/admin/staff",
];

async function needsOwner() {
  test.skip(
    !(await realOwnerExists()),
    "Needs the real owner (npm run owner): the database keeps the last owner, so a test owner could not be removed.",
  );
}

function desktopOnly(testInfo: TestInfo) {
  test.skip(
    testInfo.project.name !== "desktop",
    "Changes shared settings; runs once, on desktop.",
  );
}

async function signedInOwner(page: Page) {
  const owner = await account("owner", { role: "owner" });
  await signIn(page, owner);
  await expect(page).toHaveURL(/\/en\/admin$/, SERVER);
  return owner;
}

/** A cart with one glow oil, then checkout with a zone chosen. */
async function checkoutIn(page: Page, zone: string) {
  await page.goto("/en/shop/radiant-glow-oil");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.keyboard.press("Escape");
  await page.goto("/en/checkout");
  await page.getByText(zone, { exact: true }).click();
}

test("staff cannot reach any owner setting", async ({ page }) => {
  // Ten dashboard pages, each a round trip to the database.
  test.setTimeout(90_000);
  const staff = await account("staff", { role: "staff" });
  await signIn(page, staff);
  await expect(page).toHaveURL(/\/en\/admin$/, SERVER);
  for (const locale of ["en", "fr"]) {
    for (const path of OWNER_PAGES) {
      const response = await page.goto(`/${locale}${path}`);
      expect(response?.status(), path).toBe(404);
      // The 404 names nothing, and the settings menu is not drawn around it.
      await expect(page.locator("[data-payment-account]")).toHaveCount(0);
      await expect(
        page.getByRole("navigation", {
          name: /Settings sections|Rubriques des réglages/,
        }),
      ).toHaveCount(0);
    }
  }
});

test("visitors are sent to sign in from every owner page", async ({
  page,
}) => {
  for (const path of OWNER_PAGES) {
    await page.goto(`/fr${path}`);
    await expect(page).toHaveURL(/\/fr\/admin\/sign-in$/);
  }
});

test("a payment method is offered only while it is on, and only with the password", async ({
  page,
}, testInfo) => {
  desktopOnly(testInfo);
  await needsOwner();
  test.skip(
    await realPaymentAccountExists(),
    "A real payment account exists; this test never touches it.",
  );
  test.setTimeout(120_000);
  const owner = await signedInOwner(page);
  const accountName = testName("account");
  settingNames.push(accountName);

  await page.goto("/en/admin/settings");
  const mtn = page.locator('[data-payment-account="mtn_momo"]');
  await expect(mtn.getByText("Not set up")).toBeVisible();
  await mtn.getByRole("button", { name: "Set up MTN Mobile Money" }).click();
  await mtn.getByLabel("Number").fill("12345");
  await mtn.getByLabel("Account name").fill(accountName);
  await mtn.getByRole("button", { name: "Save MTN Mobile Money" }).click();
  await expect(mtn.getByText("9 digits starting with 6")).toBeVisible();
  await expect(mtn.getByText("Enter your password.")).toBeVisible();

  // A wrong password changes nothing.
  await mtn.getByLabel("Number").fill("6 70 00 00 01");
  await mtn.getByLabel("Your password").fill("not the password");
  await mtn.getByRole("button", { name: "Save MTN Mobile Money" }).click();
  await expect(mtn.locator("[data-settings-failure]")).toContainText(
    "That password is not right",
    SERVER,
  );
  const saved = () =>
    db
      .from("payment_accounts")
      .select("number, active")
      .eq("account_name", accountName);
  expect((await saved()).data).toEqual([]);

  await mtn.getByLabel("Your password").fill(owner.password);
  await mtn.getByRole("button", { name: "Save MTN Mobile Money" }).click();
  await expect(mtn.getByText("Offered at checkout")).toBeVisible(SERVER);
  await expect(mtn.getByText("670000001")).toBeVisible();
  expect((await saved()).data).toEqual([{ number: "670000001", active: true }]);

  // The clinic is alerted; the sender fills in the order address.
  const { data: alerts } = await db
    .from("email_outbox")
    .select("recipient, payload")
    .eq("template", "payment-account-clinic")
    .eq("payload->after->>accountName", accountName);
  expect(alerts).toHaveLength(1);
  expect(alerts![0]).toMatchObject({
    recipient: null,
    payload: { changedBy: owner.name, before: null },
  });

  const shopper = await page.context().newPage();
  await checkoutIn(shopper, "Buea");
  await expect(
    shopper.getByRole("radio", { name: /MTN Mobile Money/ }),
  ).toBeVisible();

  // Off: checkout stops offering it at once.
  await mtn.getByRole("button", { name: "Change MTN Mobile Money" }).click();
  await mtn.getByLabel("Offer MTN Mobile Money at checkout").uncheck();
  await mtn.getByLabel("Your password").fill(owner.password);
  await mtn.getByRole("button", { name: "Save MTN Mobile Money" }).click();
  await expect(mtn.getByText("Off at checkout")).toBeVisible(SERVER);

  await shopper.reload();
  await shopper.getByText("Buea", { exact: true }).click();
  await expect(
    shopper.getByRole("radio", { name: /Cash on delivery/ }),
  ).toBeVisible();
  await expect(
    shopper.getByRole("radio", { name: /MTN Mobile Money/ }),
  ).toHaveCount(0);
  await shopper.close();

  await page.goto("/en/admin/settings/activity?area=payments");
  const entry = page.locator("[data-audit-entry]").first();
  await expect(entry).toContainText(`${owner.name} changed MTN Mobile Money`);
  await expect(entry).toContainText("Offered at checkout: yes → no");
});

test("a new delivery fee applies to new orders only", async ({
  page,
}, testInfo) => {
  desktopOnly(testInfo);
  await needsOwner();
  test.setTimeout(120_000);
  await signedInOwner(page);
  const zone = testName("zone");
  settingNames.push(zone);

  await page.goto("/en/admin/settings/delivery");
  await page.getByRole("button", { name: "Add a zone" }).click();
  const form = page.locator("[data-zone-form]");
  await form.getByLabel("In English").fill(zone);
  await form.getByLabel("In French").fill(zone);
  await form.getByRole("button", { name: "Save zone" }).click();
  await expect(form.getByText(/Enter the fee in whole FCFA/)).toBeVisible();
  await form.getByLabel("Fee (FCFA)").fill("1 500");
  await form.getByLabel("Allow cash on delivery").check();
  await form.getByRole("button", { name: "Save zone" }).click();
  const row = page.locator(`[data-zone="${zone}"]`);
  await expect(row).toContainText("1,500 FCFA", SERVER);

  const { data: stored } = await db
    .from("delivery_zones")
    .select("id")
    .eq("name_en", zone)
    .single();
  const order = async (label: string) => {
    const name = testName(label);
    orderNames.push(name);
    const { data, error } = await db.rpc("create_order", {
      p_idempotency_key: randomUUID(),
      p_access_token_hash: createHash("sha256")
        .update(randomUUID())
        .digest("hex"),
      p_items: [{ variant_id: GLOW_OIL, quantity: 1 }],
      p_customer_name: name,
      p_customer_phone: "+237675527368",
      p_locale: "en",
      p_zone_id: stored!.id,
      p_address: "Down Beach",
      p_payment_method: "cash_on_delivery",
    });
    if (error) throw error;
    return (data as { order_id: string; delivery_fee_xaf: number }[])[0]!;
  };
  const earlier = await order("before fee");
  expect(earlier.delivery_fee_xaf).toBe(1500);

  await row.getByRole("button", { name: `Edit ${zone}` }).click();
  await row.getByLabel("Fee (FCFA)").fill("1750");
  await row.getByRole("button", { name: "Save zone" }).click();
  await expect(row).toContainText("1,750 FCFA", SERVER);

  expect((await order("after fee")).delivery_fee_xaf).toBe(1750);
  const { data: kept } = await db
    .from("orders")
    .select("delivery_fee_xaf")
    .eq("id", earlier.order_id)
    .single();
  expect(kept?.delivery_fee_xaf).toBe(1500);

  // Checkout shows the new fee at once.
  const shopper = await page.context().newPage();
  await checkoutIn(shopper, zone);
  await expect(shopper.locator("#main")).toContainText("1,750 FCFA");

  // Moving it up and back leaves the real zones in their order.
  const names = async () =>
    (
      await db
        .from("delivery_zones")
        .select("name_en")
        .order("sort_order")
        .order("created_at")
    ).data!.map((each) => each.name_en);
  const before = await names();
  await page
    .getByRole("button", { name: `Move ${zone} up` })
    .click();
  await expect(page.getByText("Order saved.")).toBeVisible(SERVER);
  expect((await names()).indexOf(zone)).toBe(before.indexOf(zone) - 1);
  // The buttons ignore presses until the first move has finished.
  const down = page.getByRole("button", { name: `Move ${zone} down` });
  await expect(down).not.toHaveAttribute("aria-busy", "true");
  await down.click();
  await expect.poll(names, SERVER).toEqual(before);
  await expect(
    page.getByRole("button", { name: `Move ${zone} down` }),
  ).not.toHaveAttribute("aria-busy", "true");

  // Off: checkout no longer lists it.
  await row.getByRole("button", { name: `Edit ${zone}` }).click();
  await row.getByLabel("Offer this zone at checkout").uncheck();
  await row.getByRole("button", { name: "Save zone" }).click();
  await expect(row.getByText("Off", { exact: true })).toBeVisible(SERVER);
  await shopper.reload();
  await expect(shopper.getByText(zone, { exact: true })).toHaveCount(0);
  await shopper.close();
});

test("clinic details reach the site, and the announcement needs both languages", async ({
  page,
}, testInfo) => {
  desktopOnly(testInfo);
  await needsOwner();
  test.setTimeout(120_000);
  const { data: original } = await db
    .from("site_settings")
    .select("order_email, whatsapp_numbers, announcement_en, announcement_fr")
    .single();
  try {
    await signedInOwner(page);
    await page.goto("/en/admin/settings/clinic");
    const form = page.locator("[data-clinic-form]");
    await form.getByLabel("WhatsApp number 1").fill("6 90 00 00 01");
    await form.getByRole("button", { name: "Add a number" }).click();
    await form.getByLabel("WhatsApp number 2").fill("+237 675 527 368");
    await form.getByLabel("In English").fill("E2E Test: closed on Monday");
    await form.getByRole("button", { name: "Save details" }).click();
    await expect(
      form.getByText("Write the announcement in both languages"),
    ).toBeVisible();

    await form.getByLabel("In French").fill("E2E Test : fermé lundi");
    await form.getByRole("button", { name: "Save details" }).click();
    await expect(page.getByText("Clinic details saved.")).toBeVisible(SERVER);

    await page.goto("/en/shop");
    await expect(page.locator("[data-announcement]")).toHaveText(
      "E2E Test: closed on Monday",
    );
    const footer = page.locator("footer");
    await expect(
      footer.getByRole("link", { name: /^WhatsApp/ }).first(),
    ).toHaveAttribute("href", "https://wa.me/237690000001");
    await expect(footer.getByRole("link", { name: /Call/ })).toHaveAttribute(
      "href",
      "tel:+237690000001",
    );
    await page.goto("/fr/shop/radiant-glow-oil");
    await expect(page.locator("[data-announcement]")).toHaveText(
      "E2E Test : fermé lundi",
    );

    await page.goto("/en/admin/settings/activity?area=clinic");
    await expect(page.locator("[data-audit-entry]").first()).toContainText(
      "WhatsApp numbers",
    );
  } finally {
    await db.from("site_settings").update(original!).eq("id", true);
  }
});

async function openInvitation(browser: Browser, link: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(link);
  const password = "a new staff password";
  await page.getByLabel("New password").fill(password);
  await page.getByLabel("Type it again").fill(password);
  await page.getByRole("button", { name: "Save the password" }).click();
  await expect(page).toHaveURL(/\/en\/admin$/, SERVER);
  return page;
}

test("the owner invites, promotes and turns off a colleague, but never themselves", async ({
  page,
  browser,
}, testInfo) => {
  desktopOnly(testInfo);
  await needsOwner();
  test.setTimeout(120_000);
  const owner: TestAccount = await signedInOwner(page);
  const name = testName("invited");
  const email = `e2e-${Math.random().toString(36).slice(2, 10)}@example.com`;

  await page.goto("/en/admin/staff");
  const invite = page.locator("[data-invite-form]");
  await invite.getByLabel("Full name").fill(name);
  await invite.getByLabel("Email").fill(email);
  await invite.getByRole("button", { name: "Make an invitation link" }).click();
  const dialog = page.getByRole("dialog", { name: `Send this link to ${name}` });
  await expect(dialog).toBeVisible(SERVER);
  const link = await dialog
    .getByRole("textbox", { name: "Sign-in link" })
    .inputValue();
  expect(link).toMatch(/\/en\/admin\/set-password\?token_hash=.+&type=invite$/);
  await dialog.getByRole("button", { name: "Done" }).click();

  const { data: profile } = await db
    .from("profiles")
    .select("id, role")
    .eq("full_name", name)
    .single();
  created.push(profile!.id);
  expect(profile?.role).toBe("staff");
  const person = page.locator(`[data-staff="${email}"]`);
  await expect(person).toContainText("Not signed in yet");

  // The same address cannot be invited twice.
  await invite.getByLabel("Full name").fill(name);
  await invite.getByLabel("Email").fill(email);
  await invite.getByRole("button", { name: "Make an invitation link" }).click();
  await expect(invite.getByText("Already on the team.")).toBeVisible(SERVER);

  const colleague = await openInvitation(browser, link);

  await person.getByLabel(`Role for ${name}`).selectOption("owner");
  await expect(page.getByText(`${name} is now an owner.`)).toBeVisible(SERVER);
  await person.getByLabel(`Role for ${name}`).selectOption("staff");
  await expect(page.getByText(`${name} is now staff.`)).toBeVisible(SERVER);

  await person
    .getByRole("button", { name: `Turn off access for ${name}` })
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Turn off access" }).click();
  await expect(person).toContainText("No access", SERVER);

  // Their open dashboard loses access at the next click.
  await colleague.goto(new URL("/en/admin/orders", link).toString());
  await expect(colleague).toHaveURL(/\/en\/admin\/sign-in$/);
  await colleague.context().close();

  // The owner's own row has no controls.
  const own = page.locator(`[data-staff="${owner.email}"]`);
  await expect(own).toContainText("Another owner changes your own role");
  await expect(own.getByRole("combobox")).toHaveCount(0);

  await page.goto("/en/admin/settings/activity?area=staff");
  await expect(page.locator("[data-audit-list]")).toContainText(
    `${owner.name} added ${name}`,
  );
});

test("owner pages fit a phone without sideways scrolling", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Phone layout only.");
  await needsOwner();
  test.setTimeout(90_000);
  await signedInOwner(page);
  for (const path of OWNER_PAGES) {
    for (const locale of ["en", "fr"]) {
      await page.goto(`/${locale}${path}`);
      await expect(page.locator("main h1")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${locale}${path}`).toBeLessThanOrEqual(0);
    }
  }
});
