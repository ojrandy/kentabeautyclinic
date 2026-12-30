import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import {
  createTestAccount,
  db,
  deleteTestAccounts,
  deleteTestServices,
  testName,
} from "./db";
import { signIn } from "./staff";

// Services are made in the development project under "E2E Test" names and
// removed afterwards, by name, with their photos.
const SERVER = { timeout: 20_000 };
const logins: string[] = [];
const names: string[] = [];

test.beforeEach(() => test.slow());

test.afterAll(async () => {
  test.setTimeout(120_000);
  await deleteTestServices(names);
  await deleteTestAccounts(logins);
});

async function signedIn(page: Page) {
  const staff = await createTestAccount("services", { role: "staff" });
  logins.push(staff.id);
  await signIn(page, staff);
  await expect(page).toHaveURL(/\/en\/admin$/, SERVER);
}

async function openEditor(page: Page, path: string) {
  await page.goto(path);
  await expect(
    page.locator("[data-service-editor] > fieldset"),
  ).not.toHaveAttribute("disabled", /.*/, SERVER);
}

const save = async (page: Page) => {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("[data-dirty]")).toHaveCount(0, SERVER);
};

test("a service made in the dashboard shows on the services page at once, and leaves when archived", async ({
  page,
}) => {
  await signedIn(page);
  const name = testName("nails");
  names.push(name);

  await page.goto("/en/admin/services");
  await expect(
    page.getByRole("heading", { name: "Services", level: 1 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "New service" }).click();
  await expect(
    page.locator("[data-service-editor] > fieldset"),
  ).not.toHaveAttribute("disabled", /.*/, SERVER);
  await page.getByLabel("Category").selectOption("nails");
  await page.getByLabel("Name in English").fill(name);
  // A starting price needs a price.
  await page.getByLabel("Show it as a starting price").check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("A starting price needs a price.")).toBeVisible();
  await page.getByLabel("Show it as a starting price").uncheck();
  await save(page);
  await expect(page).toHaveURL(/\/en\/admin\/services\/[0-9a-f-]{36}$/, SERVER);

  // A draft until it has its French name.
  const status = page.locator("[data-status-panel]");
  await expect(status).toHaveAttribute("data-status-panel", "draft");
  await expect(status.locator("[data-problems]")).toContainText(
    "Add the French name.",
  );
  await page.getByLabel("Name in French").fill(`${name} FR`);
  await page.getByLabel("Price in FCFA").fill("6000");
  await page.getByLabel("Show it as a starting price").check();
  await page.getByLabel("Length in minutes").fill("60");
  await expect(status.getByText("Save your changes first.")).toBeVisible();
  await save(page);
  await page
    .locator("[data-status-panel]")
    .getByRole("button", { name: "Publish" })
    .click();
  await expect(page.locator('[data-status-panel="active"]')).toBeVisible(
    SERVER,
  );

  // On the services page with the next request, booked on WhatsApp.
  const editor = page.url();
  await page.goto("/en/services/nails");
  const card = page.locator("[data-service]", { hasText: name });
  await expect(card).toContainText("From 6,000 FCFA");
  await expect(card).toContainText("60 min");
  // The visible words, then the service for screen readers.
  const book = card.getByRole("link", { name: /^Book on WhatsApp\W+E2E Test/ });
  await expect(book).toHaveAttribute(
    "href",
    new RegExp(`^https://wa\\.me/\\d+\\?text=.*${encodeURIComponent(name)}`),
  );
  await page.goto("/fr/services/nails");
  await expect(
    page.locator("[data-service]", { hasText: `${name} FR` }),
  ).toContainText("À partir de 6 000 FCFA");

  // A price change shows on the next request too.
  await openEditor(page, editor);
  await page.getByLabel("Price in FCFA").fill("7000");
  await page.getByLabel("Show it as a starting price").uncheck();
  await save(page);
  await page.goto("/en/services/nails");
  await expect(page.locator("[data-service]", { hasText: name })).toContainText(
    "7,000 FCFA",
  );
  await expect(
    page.locator("[data-service]", { hasText: name }),
  ).not.toContainText("From");

  // One photo, stored as the shop's WebP and described by the name.
  await openEditor(page, editor);
  const photo = await sharp({
    create: { width: 1200, height: 800, channels: 3, background: "#ADF802" },
  })
    .png()
    .toBuffer();
  await page.locator("[data-photo-input]").setInputFiles({
    name: "room.png",
    mimeType: "image/png",
    buffer: photo,
  });
  await expect(page.locator('[data-service-photo="set"]')).toBeVisible(SERVER);
  const { data: row } = await db
    .from("services")
    .select("photo_path, photo_alt_en")
    .eq("name_en", name)
    .single();
  expect(row?.photo_path).toMatch(/^services\/.+\.webp$/);
  expect(row?.photo_alt_en).toBe(name);

  // Archived, it leaves the site.
  await page
    .locator("[data-status-panel]")
    .getByRole("button", { name: "Archive" })
    .click();
  await expect(page.locator('[data-status-panel="archived"]')).toBeVisible(
    SERVER,
  );
  await page.goto("/en/services/nails");
  await expect(page.locator("[data-service]", { hasText: name })).toHaveCount(
    0,
  );
});

test("visitors cannot open the services dashboard", async ({ page }) => {
  await page.goto("/en/admin/services");
  await expect(page).toHaveURL(/\/en\/admin\/sign-in/);
});
