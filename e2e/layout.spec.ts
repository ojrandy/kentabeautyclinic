import { expect, test } from "@playwright/test";

test("language switch keeps the page, query and anchor", async ({ page }) => {
  await page.goto("/en?category=soap#main");
  // The switch needs the page's script. The canvas only appears once it runs.
  await expect(page.locator("canvas")).toBeVisible({ timeout: 60_000 });
  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "Français" })
    .click();
  await expect(page).toHaveURL(/\/fr\?category=soap#main$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");

  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "English" })
    .click();
  await expect(page).toHaveURL(/\/en\?category=soap#main$/);
});

test("phone menu opens, closes and returns focus", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "The menu button only shows on small screens");
  await page.goto("/fr");
  await expect(page.locator("canvas")).toBeVisible({ timeout: 60_000 });
  const opener = page.getByRole("button", { name: "Ouvrir le menu" });
  await opener.click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu.getByRole("link", { name: "Boutique" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(opener).toBeFocused();
});
