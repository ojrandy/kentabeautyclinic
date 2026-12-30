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

// Adding on a shop page opens the drawer, which says what was added.
async function addGlowOil(page: Page, size?: string) {
  await page.goto("/en/shop/radiant-glow-oil");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  if (size) await page.getByText(size).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(drawer(page)).toBeVisible();
  await expect(drawer(page)).toHaveAccessibleDescription(/^Added\./);
}

test("add from a product page, change the quantity, remove and undo", async ({
  page,
}) => {
  const pageErrors = errors(page);
  await addGlowOil(page);
  await expect(drawer(page)).toHaveAccessibleDescription(
    "Added. 1 is in your cart.",
  );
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

  const cart = drawer(page);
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
  await page.keyboard.press("Escape");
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
  const line = drawer(page).locator("[data-cart-line]");
  await expect(line).toHaveCount(1);
  await expect(line).toContainText("Caramel");
  await expect(line).toContainText("Set");
});

test("adding on a shop page sends the photo into the opened drawer", async ({
  page,
}) => {
  const pageErrors = errors(page);
  await page.addInitScript(() => {
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = (update) => {
      const transition = start(update);
      (window as unknown as { arrivals: string[] }).arrivals ??= [];
      transition.finished.then(() =>
        (window as unknown as { arrivals: string[] }).arrivals.push("done"),
      );
      return transition;
    };
  });
  await page.goto("/en/shop/radiant-glow-oil");
  const add = page.getByRole("button", { name: "Add to cart" });
  await add.click();

  const cart = drawer(page);
  await expect(cart).toHaveAccessibleDescription("Added. 1 is in your cart.");
  // The line holds the page's photo, the transition ends and tidies up.
  await expect(cart.locator("[data-arrival-thumb] img")).toHaveAttribute(
    "src",
    /_next\/image/,
  );
  await page.waitForFunction(
    () => (window as unknown as { arrivals?: string[] }).arrivals?.length === 1,
  );
  await expect(page.locator("html")).not.toHaveAttribute("data-cart-arrival");
  await expect(page.locator(".cart-arrival-ghost")).toHaveCount(0);
  await expect(cart.locator("[data-cart-line]")).toContainText(
    "Radiant Moisturizing Glow Oil",
  );

  // Closing returns to the button, and the note beside it stays.
  await page.keyboard.press("Escape");
  await expect(cart).toBeHidden();
  await expect(add).toBeFocused();
  await expect(main(page).getByText("Added. 1 is in your cart.")).toBeVisible();

  // Adding again plays it again, and opening from the header shows no news.
  await add.click();
  await expect(cart).toHaveAccessibleDescription("Added. 2 are in your cart.");
  await page.waitForFunction(
    () => (window as unknown as { arrivals?: string[] }).arrivals?.length === 2,
  );
  await page.keyboard.press("Escape");
  await cartLink(page).click();
  await expect(cart).toBeVisible();
  await expect(cart).not.toHaveAccessibleDescription(/Added/);
  await expect(cart.locator("[data-arrival-thumb]")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("with reduced motion the drawer opens without the flight", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = (update) => {
      (window as unknown as { flights: number }).flights =
        ((window as unknown as { flights?: number }).flights ?? 0) + 1;
      return start(update);
    };
  });
  await addGlowOil(page);
  await expect(drawer(page)).toContainText("Radiant Moisturizing Glow Oil");
  expect(
    await page.evaluate(
      () => (window as unknown as { flights?: number }).flights ?? 0,
    ),
  ).toBe(0);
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
  await page.goto("/en/showroom?hall=glow-oil&product=radiant-glow-oil");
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

test("a shop card adds one in a tap, when it has one choice", async ({
  page,
}) => {
  const pageErrors = errors(page);
  await page.goto("/en/shop");
  const card = page.locator('[data-product="gentle-face-cleanser"]');
  const quick = card.getByRole("button", {
    name: "Add Gentle Face Cleanser to cart",
  });
  // Two sizes are chosen on the product page, so the glow oil has none.
  await expect(
    page.locator('[data-product="radiant-glow-oil"] [data-quick-add]'),
  ).toHaveCount(0);

  // The card's link comes first, then its quick add.
  await card.getByRole("link").focus();
  await page.keyboard.press("Tab");
  await expect(quick).toBeFocused();
  await page.keyboard.press("Enter");

  const cart = drawer(page);
  await expect(cart).toHaveAccessibleDescription("Added. 1 is in your cart.");
  await expect(cart.locator("[data-cart-line]")).toContainText(
    "Gentle Face Cleanser",
  );
  await expect(page.locator("html")).not.toHaveAttribute("data-cart-arrival");
  expect(page.url()).toMatch(/\/en\/shop$/);
  await page.keyboard.press("Escape");
  await expect(quick).toBeFocused();

  // At the most for one order, it says so instead of opening the cart.
  await page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key)!);
    data.lines[0].quantity = 20;
    localStorage.setItem(key, JSON.stringify(data));
  }, KEY);
  await page.reload();
  await quick.click();
  await expect(
    page.getByText("You have 20 in your cart, the most for one order."),
  ).toBeVisible();
  await expect(cart).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test("a set card adds the set in French", async ({ page }) => {
  await page.goto("/fr/shop?category=sets");
  await page
    .locator('[data-set="caramel-set"]')
    .getByRole("button", { name: /^Ajouter .* au panier$/ })
    .click();
  const cart = drawer(page, "Votre panier");
  await expect(cart).toHaveAccessibleDescription(
    "Ajouté. 1 est dans votre panier.",
  );
  await expect(cart.locator("[data-cart-line]")).toContainText("Coffret");
});

test("emptying the cart settles in the empty state, and an empty cart stays still", async ({
  page,
}) => {
  await page.goto("/en/cart");
  await expect(main(page).getByText("Your cart is empty")).toBeVisible();
  await expect(main(page).locator("[data-cart-emptied]")).toHaveCount(0);

  await page.goto("/en/shop");
  await page
    .getByRole("button", { name: "Add Gentle Face Cleanser to cart" })
    .click();
  const cart = drawer(page);
  await expect(cart).toHaveAccessibleDescription(/^Added\./);
  await cart
    .getByRole("button", { name: "Remove Gentle Face Cleanser" })
    .click();
  await expect(cart.getByText("Your cart is empty")).toBeVisible();
  await expect(cart.locator("[data-cart-emptied]")).toHaveCount(1);
  // What was added is no longer true, so the drawer stops saying it.
  await expect(cart).not.toHaveAccessibleDescription(/Added/);

  await cart.getByRole("button", { name: "Undo" }).click();
  await expect(cart.locator("[data-cart-line]")).toHaveCount(1);
  await expect(cart.locator("[data-cart-emptied]")).toHaveCount(0);
});

test("a removed product goes back to its card, or drifts away with none in view", async ({
  page,
}, testInfo) => {
  const pageErrors = errors(page);
  // Records where each removal's photo went, read while it travels.
  await page.addInitScript(() => {
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    const seen: string[] = [];
    (window as unknown as { leaving: string[] }).leaving = seen;
    document.startViewTransition = (update) => {
      const transition = start(update);
      transition.ready
        .then(() => {
          const mode = document.documentElement.dataset.cartLeaving;
          if (mode) seen.push(mode);
        })
        .catch(() => undefined);
      return transition;
    };
  });
  const leaving = () =>
    page.evaluate(() => (window as unknown as { leaving: string[] }).leaving);

  await page.goto("/en/shop");
  await page
    .getByRole("button", { name: "Add Gentle Face Cleanser to cart" })
    .click();
  const cart = drawer(page);
  await expect(cart).toHaveAccessibleDescription(/^Added\./);
  await page.waitForFunction(
    () => document.documentElement.dataset.cartArrival === undefined,
  );
  await cart
    .getByRole("button", { name: "Remove Gentle Face Cleanser" })
    .click();
  await expect(cart.getByText("Your cart is empty")).toBeVisible();
  // On a phone the drawer covers the card, so there is nowhere to land.
  const expected = testInfo.project.name === "mobile" ? "away" : "home";
  await expect.poll(leaving).toEqual([expected]);
  await page.waitForFunction(
    () => document.documentElement.dataset.cartLeaving === undefined,
  );
  await expect(page.locator(".cart-leaving-ghost")).toHaveCount(0);

  // On the cart page nothing of the shop is in view.
  await cart.getByRole("button", { name: "Undo" }).click();
  await page.goto("/en/cart");
  // Only a loaded photo travels; one still loading is removed at once.
  await page.waitForFunction(() => {
    const image = document.querySelector<HTMLImageElement>(
      "#main [data-line-photo] img",
    );
    return Boolean(image?.complete && image.naturalWidth > 0);
  });
  await main(page)
    .getByRole("button", { name: "Remove Gentle Face Cleanser" })
    .click();
  await expect(main(page).getByText("Your cart is empty")).toBeVisible();
  await expect.poll(leaving).toEqual(["away"]);
  expect(pageErrors).toEqual([]);
});
