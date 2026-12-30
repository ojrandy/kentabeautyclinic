import { expect, test, type Page } from "@playwright/test";

const structured = (page: Page) =>
  page.$$eval('script[type="application/ld+json"]', (scripts) =>
    scripts.flatMap((script) => {
      const data = JSON.parse(script.textContent ?? "{}");
      return (data["@graph"] ?? [data]) as Record<string, unknown>[];
    }),
  );

test("the overview leads to each category's page, in both languages", async ({
  page,
}) => {
  await page.goto("/en/services");
  const cards = page.locator("[data-service-category-card]");
  await expect(cards).toHaveCount(4);
  await cards.filter({ hasText: "Hair" }).getByRole("link").click();
  await expect(page).toHaveURL(/\/en\/services\/hair$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Hair, the way you want to wear it",
    }),
  ).toBeVisible();

  await page.goto("/fr/services");
  await page
    .locator("[data-service-category-card]")
    .filter({ hasText: "Ongles" })
    .getByRole("link")
    .click();
  await expect(page).toHaveURL(/\/fr\/services\/nails$/);
  await expect(page.locator("[data-service]").first()).toContainText(
    "Prix sur demande",
  );
});

test("a category page shows only its services, books on WhatsApp and describes itself to search engines", async ({
  page,
}) => {
  await page.goto("/en/services/hair");
  const services = page.locator("[data-service]");
  await expect(services).toHaveCount(4);
  await expect(page.locator("[data-service='gel-nails']")).toHaveCount(0);
  await expect(
    services.first().getByRole("link", { name: /^Book on WhatsApp/ }),
  ).toHaveAttribute("href", /^https:\/\/wa\.me\/\d+\?text=Hello/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/en\/services\/hair$/,
  );
  await expect(page.locator('link[hreflang="fr"]')).toHaveAttribute(
    "href",
    /\/fr\/services\/hair$/,
  );

  const items = await structured(page);
  const kinds = items.map((item) => item["@type"]);
  expect(kinds).toContain("BreadcrumbList");
  expect(kinds).toContain("FAQPage");
  // One Service per service on the page, named as the page names it.
  const named = items
    .filter((item) => item["@type"] === "Service")
    .map((item) => item.name);
  const shown = await services.locator("h3").allInnerTexts();
  expect(named).toEqual(shown);
  // No price on the page, so none in the data.
  expect(items.some((item) => "offers" in item)).toBe(false);
});

test("service cards side by side start and end on the same lines", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const locale of ["en", "fr"]) {
    await page.goto(`/${locale}/services/hair`);
    const lines = await page.locator("[data-service]").evaluateAll((cards) =>
      cards.slice(0, 2).map((card) => {
        const box = (selector: string) =>
          Math.round(
            card.querySelector(selector)?.getBoundingClientRect().top ?? -1,
          );
        const own = card.getBoundingClientRect();
        return [own.top, own.bottom, box("h3"), box("a[target]")].map(
          Math.round,
        );
      }),
    );
    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual(lines[1]);
  }
});

test("an unknown category is a 404", async ({ page }) => {
  const response = await page.goto("/en/services/tattoos");
  expect(response?.status()).toBe(404);
});

test("the sitemap lists every category page in both languages", async ({
  request,
}) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const category of ["makeup", "spa-massage", "hair", "nails"]) {
    expect(sitemap).toContain(`/en/services/${category}`);
    expect(sitemap).toContain(`/fr/services/${category}`);
  }
});
