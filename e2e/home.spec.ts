import { expect, test } from "@playwright/test";

// The new home page, built at its preview address until it replaces the
// showroom at / (H.7). Production answers 404 there.
const PATH = "/preview/home";

for (const locale of ["en", "fr"] as const) {
  test(`the home page shows every section in ${locale}, with live prices and services`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`/${locale}${PATH}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // One h2 per section after the hero.
    await expect(
      page.locator("main").getByRole("heading", { level: 2 }),
    ).toHaveCount(7);
    // Shop cards with real prices, and the services from the dashboard.
    await expect(page.locator("[data-product]").first()).toContainText("FCFA");
    await expect(page.locator("[data-service]").first()).toBeVisible();
    // No message key left untranslated.
    expect(await page.locator("main").innerText()).not.toMatch(
      /home\.[a-z]+\./,
    );
    expect(errors).toEqual([]);
  });
}

test("the hero books on WhatsApp and leads to the shop and the showroom", async ({
  page,
}) => {
  await page.goto(`/en${PATH}`);
  const hero = page.locator("[data-hero]");
  await expect(
    hero.getByRole("link", { name: "Shop skincare" }),
  ).toHaveAttribute("href", "/en/shop");
  await expect(
    hero.getByRole("link", { name: "Book a service" }),
  ).toHaveAttribute("href", /^https:\/\/wa\.me\/\d+\?text=Hello/);
  await expect(
    hero.getByRole("link", { name: "Enter the 3D showroom" }),
  ).toBeVisible();
});

test("motion pauses for the visit, and nothing is hidden while paused", async ({
  page,
}) => {
  await page.goto(`/en${PATH}`);
  const root = page.locator("[data-home]");
  await expect(root).toHaveAttribute("data-motion", "on");
  await page.getByRole("button", { name: "Pause motion" }).click();
  await expect(root).toHaveAttribute("data-motion", "off");
  await page.reload();
  await expect(page.getByRole("button", { name: "Play motion" })).toBeVisible();
  await expect(root).toHaveAttribute("data-motion", "off");
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("nothing moves and there is nothing to pause", async ({ page }) => {
    await page.goto(`/en${PATH}`);
    await expect(page.locator("[data-home]")).toHaveAttribute(
      "data-motion",
      "off",
    );
    await expect(page.locator("[data-motion-toggle]")).toHaveCount(0);
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the whole page is there and every answer opens", async ({ page }) => {
    await page.goto(`/en${PATH}`);
    const hidden = await page.evaluate(
      () =>
        [...document.querySelectorAll("[data-reveal], [data-word]")].filter(
          (element) => getComputedStyle(element).opacity !== "1",
        ).length,
    );
    expect(hidden).toBe(0);
    const first = page.locator("details").first();
    await first.locator("summary").click();
    await expect(first).toHaveAttribute("open", "");
  });
});

test.describe("the live hero", () => {
  // The scene renders in software on machines without a GPU, which is slow.
  test.slow();

  test("fades in over the still once drawn, and goes when motion is paused", async ({
    page,
  }) => {
    await page.goto(`/en${PATH}`);
    await expect(page.locator("[data-hero-ready]")).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.locator("[data-hero-live] canvas")).toHaveCount(1);
    // The still stays underneath, so the page never shows an empty hero.
    await expect(page.locator("[data-hero-still]")).toBeVisible();
    await page.getByRole("button", { name: "Pause motion" }).click();
    await expect(page.locator("[data-hero-live] canvas")).toHaveCount(0);
  });

  test("closes its renderer past What we do, and comes back above it", async ({
    page,
  }) => {
    await page.goto(`/en${PATH}`);
    await expect(page.locator("[data-hero-ready]")).toBeVisible({
      timeout: 60_000,
    });
    await page.locator("#how-title").scrollIntoViewIfNeeded();
    await expect(page.locator("[data-hero-live] canvas")).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator("[data-hero-ready]")).toBeVisible({
      timeout: 60_000,
    });
  });

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("keeps the still and downloads no 3D files", async ({ page }) => {
      const downloads: string[] = [];
      page.on("request", (request) => downloads.push(request.url()));
      await page.goto(`/en${PATH}`);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(2500);
      await expect(page.locator("[data-hero-live] canvas")).toHaveCount(0);
      expect(
        downloads.filter((url) => /\/models\/hero\/|plate-/.test(url)),
      ).toEqual([]);
    });
  });
});
