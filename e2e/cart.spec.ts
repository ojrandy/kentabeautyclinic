import { expect, test, type Page } from "@playwright/test";

// Seeded catalogue (supabase/seed/catalogue.ts): the Radiant glow oil is
// 5,000 FCFA for 100 ml and 20,000 FCFA for the big size.
const KEY = "kenta-cart";
const GONE = "00000000-0000-4000-8000-000000000000";

const errors = (page: Page) => {
  const found: string[] = [];
  page.on("pageerror", (error) => found.push(error.message));
  return found;
};

const cartLink = (page: Page) =>
  page.getByRole("banner").getByRole("link", { name: /^(Cart|Panier)/ });
const drawer = (page: Page, name = "Your cart") =>
  page.getByRole("dialog", { name });
const subtotal = (page: Page) =>
  page.locator("dialog[open], #main").locator("[data-cart-subtotal]").first();
// The closed drawer keeps its contents, so page checks look inside main.
const main = (page: Page) => page.locator("#main");
const stored = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), KEY);

async function addGlowOil(page: Page, size?: string) {
  await page.goto("/en/shop/radiant-glow-oil");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  if (size) await page.getByText(size).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Added" }),
  ).toBeVisible();
}

test("add from a product page, change the quantity, remove and undo", async ({
  page,
}) => {
  const pageErrors = errors(page);
  await addGlowOil(page);
  await expect(page.getByText("Added. 1 is in your cart.")).toBeVisible();
  await expect(cartLink(page)).toHaveAccessibleName("Cart, 1 item");

  // Only IDs and quantities are stored, with the price seen for comparison.
  const data = await stored(page);
  expect(Object.keys(data.lines[0]).sort()).toEqual([
    "id",
    "kind",
    "quantity",
    "seenPriceXaf",
  ]);
  expect(JSON.stringify(data)).not.toContain("Radiant");

  await page.getByRole("button", { name: "View cart" }).click();
  const cart = drawer(page);
  await expect(cart).toBeVisible();
  await expect(cart).toContainText("Radiant Moisturizing Glow Oil");
  await expect(subtotal(page)).toHaveAttribute("data-cart-subtotal", "5000");

  await cart
    .getByRole("button", { name: "One more Radiant Moisturizing Glow Oil" })
    .click();
  await expect(subtotal(page)).toHaveAttribute("data-cart-subtotal", "10000");
  await expect(cartLink(page)).toHaveAccessibleName("Cart, 2 items");

  await cart
    .getByRole("button", { name: "Remove Radiant Moisturizing Glow Oil" })
    .click();
  await expect(cart).toContainText(
    "Radiant Moisturizing Glow Oil was removed.",
  );
  await expect(cart).toContainText("Your cart is empty");
  await cart.getByRole("button", { name: "Undo" }).click();
  await expect(subtotal(page)).toHaveAttribute("data-cart-subtotal", "10000");

  await page.keyboard.press("Escape");
  await expect(cart).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test("the cart survives a reload, a language change and a second tab", async ({
  page,
  context,
}) => {
  await addGlowOil(page, "Big size");
  await page.reload();
  await expect(cartLink(page)).toHaveAccessibleName("Cart, 1 item");

  await page.getByRole("link", { name: "Français" }).first().click();
  await expect(page).toHaveURL(/\/fr\/shop\/radiant-glow-oil/);
  await expect(cartLink(page)).toHaveAccessibleName("Panier, 1 article");
  await cartLink(page).click();
  await expect(drawer(page, "Votre panier")).toContainText("Grand format");
  await expect(subtotal(page)).toHaveAttribute("data-cart-subtotal", "20000");
  await page.keyboard.press("Escape");

  // Another tab sees the same cart, and changes made there arrive here.
  const other = await context.newPage();
  await other.goto("/en/cart");
  await expect(main(other).locator("[data-cart-line]")).toHaveCount(1);
  await main(other)
    .getByRole("button", { name: /^One more/ })
    .click();
  await expect(cartLink(page)).toHaveAccessibleName("Panier, 2 articles");
  await main(other)
    .getByRole("button", { name: /^Remove/ })
    .click();
  await expect(cartLink(page)).toHaveAccessibleName("Panier, vide");
});

test("a set is added as one item", async ({ page }) => {
  await page.goto("/en/shop/sets/caramel-set");
  await page.getByRole("button", { name: "Add the set to cart" }).click();
  await page.getByRole("button", { name: "View cart" }).click();
  const line = drawer(page).locator("[data-cart-line]");
  await expect(line).toHaveCount(1);
  await expect(line).toContainText("Caramel");
  await expect(line).toContainText("Set");
});

test("a changed price and an item no longer sold are explained", async ({
  page,
}) => {
  await addGlowOil(page);
  // The price seen at the time was lower, and another item has left the shop.
  await page.evaluate(
    ([key, gone]) => {
      const data = JSON.parse(localStorage.getItem(key)!);
      data.lines[0].seenPriceXaf = 4000;
      data.lines.push({ kind: "variant", id: gone, quantity: 1 });
      localStorage.setItem(key, JSON.stringify(data));
    },
    [KEY, GONE],
  );
  await page.goto("/en/cart");
  await expect(
    main(page).getByText("A price has changed since you added it."),
  ).toBeVisible();
  await expect(main(page).getByText("Was 4,000 FCFA")).toBeVisible();
  await expect(main(page).locator('[data-status="gone"]')).toContainText(
    "This item was taken off sale.",
  );
  await expect(
    main(page).getByText("One item cannot be bought today."),
  ).toBeVisible();
  // The subtotal uses today's price and leaves the missing item out.
  await expect(subtotal(page)).toHaveAttribute("data-cart-subtotal", "5000");
  await expect(
    main(page).getByRole("button", { name: "Go to checkout" }),
  ).toBeDisabled();

  await main(page).getByRole("button", { name: "OK" }).click();
  await expect(main(page).getByText("Was 4,000 FCFA")).toBeHidden();
  await page
    .getByRole("button", { name: "Remove An item no longer sold" })
    .click();
  await expect(
    main(page).getByRole("link", { name: "Go to checkout" }),
  ).toBeVisible();
});

const damaged = [
  "not json at all {",
  '{"v":1,"lines":"everything"}',
  '{"v":1,"lines":[null,{"kind":"variant","id":"x","quantity":"lots"}]}',
  "[1,2,3]",
];

for (const value of damaged) {
  test(`damaged storage never breaks a page: ${value.slice(0, 24)}`, async ({
    page,
  }) => {
    const pageErrors = errors(page);
    await page.addInitScript(
      ([key, raw]) => localStorage.setItem(key, raw),
      [KEY, value],
    );
    for (const path of ["/en/cart", "/en/shop/radiant-glow-oil", "/fr"]) {
      await page.goto(path);
      await expect(cartLink(page)).toHaveAccessibleName(/^(Cart|Panier), /);
    }
    await page.goto("/en/cart");
    await expect(main(page).getByText("Your cart is empty")).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
}

test("adding in the showroom leaves the scene where it was", async ({
  page,
}) => {
  await page.goto("/en?hall=glow-oil&product=radiant-glow-oil");
  const panel = page.getByRole("dialog", {
    name: "Radiant Moisturizing Glow Oil",
  });
  await expect(panel).toBeVisible();
  const stage = page.locator("[data-showroom-stage]");
  const before = {
    url: page.url(),
    view: await stage.getAttribute("data-view"),
    y: await page.evaluate(() => window.scrollY),
  };

  // Pressed from the keyboard: the panel slides in, so a click could miss.
  await panel.getByRole("button", { name: "Add to cart" }).focus();
  await page.keyboard.press("Enter");
  await expect(panel.getByText("Added. 1 is in your cart.")).toBeVisible();
  await expect(panel).toBeVisible();
  expect(page.url()).toBe(before.url);
  await expect(stage).toHaveAttribute("data-view", before.view ?? "");
  expect(await page.evaluate(() => window.scrollY)).toBe(before.y);
  await expect(cartLink(page)).toHaveAccessibleName("Cart, 1 item");

  // The cart opens over the panel, and closing it returns to the panel.
  await panel.getByRole("button", { name: "View cart" }).focus();
  await page.keyboard.press("Enter");
  await expect(drawer(page)).toContainText("Radiant Moisturizing Glow Oil");
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toBeHidden();
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("button", { name: "View cart" })).toBeFocused();
  expect(page.url()).toBe(before.url);
});
