import { expect, test, type Page } from "@playwright/test";
import {
  createInvitedStaff,
  createTestAccount,
  db,
  deleteTestAccounts,
  realOwnerExists,
  type TestAccount,
} from "./db";

// Every test makes its own logins in the development project and removes
// them afterwards. Sign-in goes to Supabase, which is far from this machine.
const created: string[] = [];
const SERVER = { timeout: 20_000 };

test.afterAll(async () => {
  test.setTimeout(60_000);
  await deleteTestAccounts(created);
});

async function account(...args: Parameters<typeof createTestAccount>) {
  const made = await createTestAccount(...args);
  created.push(made.id);
  return made;
}

async function signIn(page: Page, { email, password }: TestAccount) {
  await page.goto("/en/admin/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

/** The dashboard's navigation, opening the phone menu first when needed. */
async function dashboardNav(page: Page) {
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Open menu" }).click();
    return page.getByRole("dialog", { name: "Menu" });
  }
  return page.getByRole("complementary");
}

test.describe("visitors", () => {
  test("are sent to sign in from every dashboard page", async ({ page }) => {
    for (const path of [
      "/en/admin",
      "/en/admin/orders",
      "/fr/admin/settings",
    ]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/(en|fr)\/admin\/sign-in$/);
    }
    await expect(
      page.getByRole("heading", { name: "Connexion au tableau de bord" }),
    ).toBeVisible();
  });

  test("never get a cached or indexed dashboard page", async ({ request }) => {
    for (const path of ["/en/admin/sign-in", "/fr/admin/forgot-password"]) {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      expect(response.headers()["x-robots-tag"]).toContain("noindex");
      expect(response.headers()["referrer-policy"]).toBe("no-referrer");
      expect(response.headers()["cache-control"]).toContain("no-store");
      expect(await response.text()).toContain('name="robots"');
    }
  });

  test("get the same answer for an unknown address", async ({ browser }) => {
    // The reset limit is per address, and every local request shares one.
    // An address of its own keeps reruns from tripping it.
    const context = await browser.newContext({
      extraHTTPHeaders: { "x-forwarded-for": `198.51.100.${Date.now() % 250}` },
    });
    const page = await context.newPage();
    await page.goto("/en/admin/forgot-password");
    await page.getByLabel("Email").fill("nobody-e2e@example.com");
    await page.getByRole("button", { name: "Send the link" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "account" }),
    ).toContainText("If that address has an account", SERVER);
    await context.close();
  });
});

test.describe("staff", () => {
  test("sign in, see only staff sections, and sign out", async ({ page }) => {
    const staff = await account("staff", { role: "staff" });
    await signIn(page, staff);
    await expect(page).toHaveURL(/\/en\/admin$/, SERVER);
    await expect(page.getByText(`Welcome, ${staff.name}`)).toBeVisible();

    const nav = await dashboardNav(page);
    await expect(nav.getByRole("link", { name: "Orders" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Settings" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Staff" })).toHaveCount(0);

    await nav.getByRole("link", { name: "Orders" }).click();
    await expect(page).toHaveURL(/\/en\/admin\/orders$/);
    await expect(page.getByRole("heading", { name: "Orders" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Typing an owner page's address gives a 404 that names nothing.
    for (const path of ["/en/admin/settings", "/fr/admin/staff"]) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
    }
    await expect(
      page.getByRole("heading", { name: "Page introuvable" }),
    ).toBeVisible();

    await page.goto("/en/admin");
    const accountArea = await dashboardNav(page);
    await accountArea.getByRole("button", { name: staff.name }).click();
    await accountArea.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/en\/admin\/sign-in$/, SERVER);
    await page.goto("/en/admin");
    await expect(page).toHaveURL(/\/en\/admin\/sign-in$/);
  });

  test("are told plainly about a wrong password", async ({ page }) => {
    const staff = await account("wrong password", { role: "staff" });
    await signIn(page, { ...staff, password: "not the password" });
    await expect(page.locator("[data-auth-failure]")).toContainText(
      "do not match an account",
      SERVER,
    );
    await expect(page.getByLabel("Email")).toHaveValue(staff.email);
    await expect(page.getByLabel("Password")).toHaveValue("");
  });

  test("lose access on the next request when deactivated", async ({ page }) => {
    const staff = await account("deactivated later", { role: "staff" });
    await signIn(page, staff);
    await expect(page).toHaveURL(/\/en\/admin$/, SERVER);

    await db.from("profiles").update({ active: false }).eq("id", staff.id);
    await page.goto("/en/admin/orders");
    await expect(page).toHaveURL(/\/en\/admin\/sign-in$/);
    await expect(page.locator("[data-auth-failure]")).toContainText(
      "cannot use the dashboard",
    );
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByLabel("Email")).toBeVisible(SERVER);
  });
});

test("a deactivated account cannot sign in", async ({ page }) => {
  const former = await account("deactivated", { role: "staff", active: false });
  await signIn(page, former);
  await expect(page.locator("[data-auth-failure]")).toContainText(
    "cannot use the dashboard",
    SERVER,
  );
  await page.goto("/en/admin");
  await expect(page).toHaveURL(/\/en\/admin\/sign-in$/);
});

test("a login with no profile cannot sign in", async ({ page }) => {
  const stranger = await account("no profile", null);
  await signIn(page, stranger);
  await expect(page.locator("[data-auth-failure]")).toContainText(
    "cannot use the dashboard",
    SERVER,
  );
});

test("an invitation sets a password once", async ({ page, baseURL }) => {
  const invited = await createInvitedStaff(baseURL!);
  created.push(invited.id);
  const password = "a new staff password";

  await page.goto(invited.link);
  await expect(
    page.getByRole("heading", { name: "Welcome. Choose your password" }),
  ).toBeVisible();

  // A mistake is caught before the link is spent.
  await page.getByLabel("New password").fill(password);
  await page.getByLabel("Type it again").fill(`${password}!`);
  await page.getByRole("button", { name: "Save the password" }).click();
  await expect(page.getByText("The two passwords are different")).toBeVisible(
    SERVER,
  );

  await page.getByLabel("New password").fill(password);
  await page.getByLabel("Type it again").fill(password);
  await page.getByRole("button", { name: "Save the password" }).click();
  await expect(page).toHaveURL(/\/en\/admin$/, SERVER);

  // The same link cannot be used again, even from another browser.
  await page.context().clearCookies();
  await page.goto(invited.link);
  await page.getByLabel("New password").fill(password);
  await page.getByLabel("Type it again").fill(password);
  await page.getByRole("button", { name: "Save the password" }).click();
  await expect(page.locator("[data-auth-failure]")).toContainText(
    "expired",
    SERVER,
  );
  await expect(
    page.getByRole("link", { name: "Ask for a new link" }),
  ).toBeVisible();

  await signIn(page, {
    id: invited.id,
    email: invited.email,
    password,
    name: "",
  });
  await expect(page).toHaveURL(/\/en\/admin$/, SERVER);
});

test("the owner sees and opens owner sections", async ({ page }) => {
  test.skip(
    !(await realOwnerExists()),
    "Needs the real owner (npm run owner): the database keeps the last owner, so a test owner could not be removed.",
  );
  const owner = await account("owner", { role: "owner" });
  await signIn(page, owner);
  await expect(page).toHaveURL(/\/en\/admin$/, SERVER);
  const nav = await dashboardNav(page);
  await nav.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
});
