import { expect, test } from "@playwright/test";

// The live 3D walk through the whole showroom (docs/SHOWROOM_3D.md).
test.describe("3D showroom walk", () => {
  test("opens from above, walks into a hall, lifts a product and closes back", async ({
    page,
  }) => {
    await page.goto("/en/showroom");
    const before = await page.evaluate(() => window.scrollY);
    await page.getByRole("button", { name: "Walk the showroom in 3D" }).click();
    const walk = page.getByRole("dialog", { name: "The showroom in 3D" });
    await expect(walk).toBeVisible();
    // The first open compiles and downloads the whole showroom.
    await expect(walk).toHaveAttribute("data-ready", "true", {
      timeout: 60_000,
    });
    await expect(walk).toHaveAttribute("data-walk-mode", "overview");
    await expect(walk.locator("[data-walk-hall]")).toHaveCount(9);

    const halls = walk.getByRole("navigation", { name: "Go to a hall" });
    await halls.getByRole("button", { name: "Glow oil room" }).click();
    await expect(walk).toHaveAttribute("data-walk-mode", "walk");
    await expect(
      halls.getByRole("button", { name: "Glow oil room" }),
    ).toHaveAttribute("aria-current", "location");
    await expect(
      walk.getByRole("toolbar", { name: "Move in the showroom" }),
    ).toBeVisible();

    // The keyboard reaches every product the hall stocks.
    const stocked = walk.getByRole("navigation", {
      name: "Products in this hall",
    });
    const product = stocked.getByRole("button", {
      name: /Radiant Moisturizing Glow Oil/,
    });
    await product.first().focus();
    await product.first().press("Enter");
    const panel = page.getByRole("dialog", {
      name: "Radiant Moisturizing Glow Oil",
    });
    await expect(
      panel.getByRole("button", { name: "Add to cart" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(walk).toBeVisible();

    await walk.getByRole("button", { name: "Whole showroom" }).click();
    await expect(walk).toHaveAttribute("data-walk-mode", "overview");

    await page.keyboard.press("Escape");
    await expect(walk).toBeHidden();
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
  });

  test("speaks French", async ({ page }) => {
    await page.goto("/fr/showroom");
    await page
      .getByRole("button", { name: "Visiter le showroom en 3D" })
      .click();
    const walk = page.getByRole("dialog", { name: "Le showroom en 3D" });
    await expect(walk).toHaveAttribute("data-ready", "true", {
      timeout: 60_000,
    });
    await expect(
      walk.getByRole("navigation", { name: "Aller dans un espace" }),
    ).toBeVisible();
  });
});
