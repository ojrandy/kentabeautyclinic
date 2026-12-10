import { expect, test, type Page } from "@playwright/test";

// Seeded catalogue (supabase/seed/catalogue.ts): the toner and the face soap
// are drafts; the Radiant glow oil has a 100 ml and a big size.
const DRAFTS = ["hydrating-exfoliating-face-toner", "acne-pimples-face-soap"];

/** Three.js marks the page when it loads. */
const loadsThree = (page: Page) => page.evaluate(() => "__THREE__" in window);

const errors = (page: Page) => {
  const found: string[] = [];
  page.on("pageerror", (error) => found.push(error.message));
  return found;
};

test("the shop, a product and a set load no Three.js", async ({ page }) => {
  const pageErrors = errors(page);
  for (const path of [
    "/en/shop",
    "/en/shop/radiant-glow-oil",
    "/en/shop/sets/half-cast-set",
  ]) {
    // Not "networkidle": the header prefetches pages that 5.1 builds.
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await loadsThree(page), path).toBe(false);
  }
  expect(pageErrors).toEqual([]);
});

for (const locale of ["en", "fr"]) {
  test(`draft products and unknown sets are not found in ${locale}`, async ({
    page,
  }) => {
    const pageErrors = errors(page);
    for (const slug of DRAFTS) {
      const response = await page.goto(`/${locale}/shop/${slug}`);
      expect(response?.status(), slug).toBe(404);
      await expect(page.locator("[data-not-found]")).toBeVisible();
    }
    const response = await page.goto(`/${locale}/shop/sets/no-such-set`);
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("link", {
        name: locale === "en" ? "Back to the shop" : "Retour à la boutique",
      }),
    ).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test(`the shop has no missing strings in ${locale}`, async ({ page }) => {
    for (const path of [
      "/shop",
      "/shop?category=sets",
      "/shop?q=zzzz",
      "/shop/whitening-face-cream",
      "/shop/sets/half-cast-set",
    ]) {
      await page.goto(`/${locale}${path}`);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      // next-intl shows a missing message as its key, such as "shop.title".
      const text = await page.locator("main").innerText();
      expect(text, path).not.toMatch(/\b(shop|product)\.[a-z][A-Za-z.-]+/);
    }
  });
}

test("category chips filter through the address and count what they show", async ({
  page,
}) => {
  await page.goto("/en/shop");
  const chip = page.locator('[data-filter="glow-oils"]');
  const count = Number(await chip.locator("span").innerText());
  await chip.click();
  await expect(page).toHaveURL(/\/en\/shop\?category=glow-oils$/);
  await expect(chip).toHaveAttribute("aria-current", "page");
  await expect(page.locator("[data-shop-grid] > li")).toHaveCount(count);

  await page.locator('[data-filter="sets"]').click();
  await expect(page).toHaveURL(/category=sets/);
  await expect(page.locator("[data-set]")).toHaveCount(4);

  await page.goBack();
  await expect(page).toHaveURL(/category=glow-oils/);
});

test("search and sort live in the address, with an empty state", async ({
  page,
}) => {
  await page.goto("/en/shop");
  await page.getByLabel("Search the shop").fill("black soap");
  await expect(page).toHaveURL(/q=black\+soap|q=black%20soap/);
  await expect(page.locator("[data-results]")).toContainText("black soap");
  await expect(page.locator("[data-product]").first()).toContainText(
    "Black Soap",
  );

  await page.getByLabel("Sort by").selectOption("price-desc");
  await expect(page).toHaveURL(/sort=price-desc/);

  await page.reload();
  await expect(page.getByLabel("Search the shop")).toHaveValue("black soap");
  await expect(page.getByLabel("Sort by")).toHaveValue("price-desc");

  await page.getByLabel("Search the shop").fill("zzzz");
  await expect(page.getByText("Nothing matches “zzzz”")).toBeVisible();
  await page.getByRole("link", { name: "Clear the search" }).click();
  await expect(page).not.toHaveURL(/q=/);
  await expect(page.locator("[data-product]").first()).toBeVisible();
});

test("search works before the JavaScript bundles load", async ({ page }) => {
  // The inline streaming script still runs; the app's own code never arrives.
  await page.route("**/_next/static/chunks/**", (route) => route.abort());
  await page.goto("/fr/shop?category=glow-oils");
  await page.getByLabel("Rechercher dans la boutique").fill("curcuma");
  await page.getByLabel("Rechercher dans la boutique").press("Enter");
  await expect(page).toHaveURL(/category=glow-oils.*q=curcuma/);
  await expect(page.locator("[data-product]")).toHaveCount(1);
});

test("a product page switches sizes and prices", async ({ page }) => {
  await page.goto("/en/shop/radiant-glow-oil");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const price = page.locator("p.text-3xl");
  await expect(price).toContainText("5,000 FCFA");
  await page.getByText("Big size").click();
  await expect(price).toContainText("20,000 FCFA");
  await page.getByRole("button", { name: "Add to cart" }).click();
  const cart = page.getByRole("dialog", { name: "Your cart" });
  await expect(cart).toContainText("Big size");
  await expect(cart.locator("[data-cart-subtotal]")).toHaveAttribute(
    "data-cart-subtotal",
    "20000",
  );
});

test("adults-only products and sets show their precautions first", async ({
  page,
}) => {
  await page.goto("/fr/shop/whitening-face-cream");
  const notice = page.locator("[data-adults-only]");
  await expect(notice).toContainText("Réservé aux adultes");
  await expect(notice).toContainText("Précautions");

  await page.goto("/en/shop/sets/half-cast-set");
  await expect(page.locator("[data-adults-only]")).toContainText(
    "Half-Cast Body Lotion Day",
  );
});

test("/shop/sets leads to the sets filter", async ({ page }) => {
  await page.goto("/fr/shop/sets");
  await expect(page).toHaveURL(/\/fr\/shop\?category=sets$/);
});
