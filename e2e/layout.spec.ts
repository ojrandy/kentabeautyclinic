import { expect, test } from "@playwright/test";

test("language switch keeps the page, query and anchor", async ({ page }) => {
  await page.goto("/en/showroom?category=soap#main");
  // The switch needs the page's script. The floor plan only appears once it runs.
  await expect(page.locator("[data-showroom-stage] nav").first()).toBeAttached({
    timeout: 60_000,
  });
  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "Français" })
    .click();
  // The showroom adds the hall it is on, which the switch keeps too.
  await expect(page).toHaveURL(
    /\/fr\/showroom\?category=soap(&hall=[a-z-]+)?#main$/,
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");

  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "English" })
    .click();
  await expect(page).toHaveURL(
    /\/en\/showroom\?category=soap(&hall=[a-z-]+)?#main$/,
  );
});

test("phone menu opens, closes and returns focus", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "The menu button only shows on small screens");
  await page.goto("/fr/showroom");
  await expect(page.locator("[data-showroom-stage] nav").first()).toBeAttached({
    timeout: 60_000,
  });
  const opener = page.getByRole("button", { name: "Ouvrir le menu" });
  await opener.click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu.getByRole("link", { name: "Boutique" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(opener).toBeFocused();
});
