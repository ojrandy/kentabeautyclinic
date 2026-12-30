import { expect, test } from "@playwright/test";

// The home page, at /[locale]. Its tests write `/${locale}${PATH}`.
const PATH = "";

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

test("the photo panels lead to the shop and every service, and open one at a time", async ({
  page,
  isMobile,
}) => {
  await page.goto(`/en${PATH}`);
  const panels = page.locator("[data-panel]");
  await expect(panels).toHaveCount(5);
  expect(
    await panels
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
  ).toEqual([
    "/en/shop",
    "/en/services/makeup",
    "/en/services/spa-massage",
    "/en/services/hair",
    "/en/services/nails",
  ]);
  // Below `lg` every photo is whole and nothing needs opening.
  if (isMobile) return;
  const hair = page.locator("[data-panel='hair']");
  await hair.hover();
  await expect(hair).toHaveAttribute("data-open", "true");
  await expect(page.locator("[data-panel][data-open]")).toHaveCount(1);
  // Taken over by the visitor, they no longer move on by themselves.
  await page.waitForTimeout(4500);
  await expect(hair).toHaveAttribute("data-open", "true");
  await hair.click();
  await expect(page).toHaveURL(/\/en\/services\/hair$/);
});

test.describe("on a wide touch screen", () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  test("the first tap opens a photo panel and the second follows it", async ({
    page,
  }) => {
    await page.goto(`/en${PATH}`);
    await expect(page.locator("[data-motion-toggle]")).toBeVisible();
    const nails = page.locator("[data-panel='nails']");
    await nails.tap();
    await expect(nails).toHaveAttribute("data-open", "true");
    await expect(page).toHaveURL(/\/en$/);
    await nails.tap();
    await expect(page).toHaveURL(/\/en\/services\/nails$/);
  });
});

test("the photo panels open in turn until motion is paused", async ({
  page,
}) => {
  await page.goto(`/en${PATH}`);
  await page.locator("[data-panels]").scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2);
  const makeup = page.locator("[data-panel='makeup']");
  await expect(makeup).toHaveAttribute("data-open", "true", {
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Pause motion" }).click();
  const open = await page
    .locator("[data-panel][data-open]")
    .getAttribute("data-panel");
  await page.waitForTimeout(4500);
  await expect(page.locator(`[data-panel='${open}']`)).toHaveAttribute(
    "data-open",
    "true",
  );
});

test("the hero's products link to their pages", async ({ page }) => {
  await page.goto(`/en${PATH}`);
  const spot = page.locator("[data-hero-spot='radiant-glow-oil']:visible");
  await expect(spot).toHaveCount(1);
  await spot.locator("rect").click();
  await expect(page).toHaveURL(/\/en\/shop\/radiant-glow-oil$/);
});

test("a hero product's name never lies over the headline text", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "names show only on landscape screens");
  for (const locale of ["en", "fr"]) {
    await page.goto(`/${locale}${PATH}`);
    for (const [width, height] of [
      [1024, 768],
      [1280, 720],
      [1440, 900],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width, height });
      const spot = page.locator("[data-hero-spot='radiant-glow-oil']:visible");
      await spot.locator("circle").last().hover();
      const name = spot.locator("text");
      await expect(name).toHaveCSS("opacity", "1");
      const overlaps = await name.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const text = document.querySelector("#home-title")!.parentElement!;
        const range = document.createRange();
        return [...text.children].some((child) => {
          range.selectNodeContents(child);
          return [...range.getClientRects()].some(
            (line) =>
              line.left < box.right &&
              line.right > box.left &&
              line.top < box.bottom &&
              line.bottom > box.top,
          );
        });
      });
      expect(overlaps, `${locale} at ${width}px`).toBe(false);
    }
  }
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
