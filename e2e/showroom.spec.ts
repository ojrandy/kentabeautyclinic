import { expect, test, type Page } from "@playwright/test";

const product = "Whitening Black Soap";

async function toShelf(page: Page) {
  const end = await page.evaluate(() => {
    const section = document.querySelector("section");
    if (!section) return 0;
    const top = section.getBoundingClientRect().top + window.scrollY;
    return Math.round(top + section.offsetHeight - window.innerHeight);
  });
  await page.evaluate((y) => window.scrollTo(0, y), end);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(end);
  // The buttons follow the camera, which eases into place.
  await page.waitForTimeout(1500);
  return end;
}

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);
const dialog = (page: Page) => page.getByRole("dialog", { name: product });
const viewButton = (page: Page) =>
  page.getByRole("button", { name: `View ${product}` });

test.describe("3D showroom", () => {
  test.slow();
  test.beforeEach(async ({ page }) => {
    await page.goto("/en");
    // Wait for the scene, which also places the product buttons.
    await expect(page.locator("canvas")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("status")).toHaveCount(0, { timeout: 60_000 });
  });

  test("opens by keyboard and every way of closing keeps the scroll position", async ({
    page,
  }) => {
    const y = await toShelf(page);
    const closers: [string, () => Promise<void>][] = [
      ["Escape", () => page.keyboard.press("Escape")],
      [
        "close button",
        () => dialog(page).getByRole("button", { name: "Close" }).click(),
      ],
      [
        "click outside",
        async () => {
          // A click straight after opening is the end of a double click, and is ignored.
          await page.waitForTimeout(400);
          await page.mouse.click(60, 150);
        },
      ],
      ["Back", async () => void (await page.goBack())],
    ];
    for (const [how, close] of closers) {
      await test.step(how, async () => {
        await viewButton(page).focus();
        await page.keyboard.press("Enter");
        await expect(dialog(page)).toBeVisible();
        await expect(page).toHaveURL(/product=whitening-black-soap/);
        await close();
        await expect(dialog(page)).toBeHidden();
        await expect(page).not.toHaveURL(/product=/);
        expect(await scrollY(page)).toBe(y);
      });
    }
    // The page scrolls again once the product is back.
    await page.mouse.wheel(0, -400);
    await expect.poll(() => scrollY(page)).toBeLessThan(y);
  });

  test("closing mid-flight and double clicks leave nothing stuck", async ({
    page,
  }) => {
    const y = await toShelf(page);
    await viewButton(page).dblclick({ force: true });
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    expect(await scrollY(page)).toBe(y);
    await expect(page).not.toHaveURL(/product=/);
    // It opens again normally, and one Back is enough to leave.
    await viewButton(page).click({ force: true });
    await expect(dialog(page)).toBeVisible();
    await page.goBack();
    await expect(dialog(page)).toBeHidden();
    await expect(page).toHaveURL(/\/en$/);
  });

  test("stays in 3D on a fast device", async ({ page }) => {
    // A healthy frame rate must never trigger the fall-back to the still view.
    await page.waitForTimeout(15_000);
    await expect(page.locator("canvas")).toBeVisible();
  });

  test("survives a resize while open", async ({ page }) => {
    await toShelf(page);
    await viewButton(page).click({ force: true });
    await expect(dialog(page)).toBeVisible();
    await page.setViewportSize({ width: 700, height: 900 });
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
  });
});

test("a shared link opens the product, and closing keeps the visitor on the page", async ({
  page,
}) => {
  await page.goto("/fr?product=radiant-glow-oil");
  const panel = page.getByRole("dialog", {
    name: "Huile éclat hydratante Radiant",
  });
  await expect(panel).toBeVisible();
  await expect(panel.getByText("5 000 FCFA")).toBeVisible();
  await panel.getByRole("button", { name: "Fermer" }).click();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/\/fr$/);
});

test("with reduced motion, the still view sells every product", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en");
  await expect(page.locator("canvas")).toHaveCount(0);
  for (const name of [
    product,
    "Radiant Moisturizing Glow Oil",
    "Rejuvenating and Repair Black Soap",
  ]) {
    await page.getByRole("button", { name: `View ${name}` }).click();
    const panel = page.getByRole("dialog", { name });
    await expect(
      panel.getByRole("button", { name: "Add to cart" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  }
});
