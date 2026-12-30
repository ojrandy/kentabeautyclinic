import { expect, test, type Page } from "@playwright/test";

const HALLS = [
  ["entrance", "Entrance"],
  ["face-care", "Face care gallery"],
  ["body-care", "Body care hall"],
  ["soap-bar", "Soap and scrub bar"],
  ["glow-oil", "Glow oil room"],
  ["routine-table", "Routine table"],
  ["treatments", "Treatment suite"],
  ["lounge", "Consultation lounge"],
  ["counter", "Counter"],
] as const;

const stage = (page: Page) => page.locator("[data-showroom-stage]");
const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
const hallButtons = (page: Page) =>
  page.getByRole("navigation", { name: "Halls" });

/** Waits until the showroom rests on a view, with no clip or cut running. */
async function settledOn(page: Page, view: string) {
  await expect(stage(page)).toHaveAttribute("data-view", view, {
    timeout: 15_000,
  });
}

async function openShowroom(page: Page, path = "/en/showroom") {
  await page.goto(path);
  await expect(stage(page)).not.toHaveAttribute("data-view", "moving");
}

// The pins drift with the render, so they never hold still for Playwright.
const pin = (page: Page, key: string) =>
  page.locator(`[data-product-pin="${key}"]`);
const dialog = (page: Page, name: string) => page.getByRole("dialog", { name });

/**
 * Presses a button in the hall's words from the keyboard. Those buttons drift
 * with the render, so a Playwright click waits for them to hold still and, on
 * a busy machine, times out or retries with the page scrolled elsewhere, which
 * moves the tour to a neighbouring hall. A visitor's click or Tab never
 * scrolls: the buttons are always on screen.
 */
async function pressHallButton(page: Page, name: string) {
  await page.getByRole("button", { name }).focus();
  await page.keyboard.press("Enter");
}

/**
 * Waits for the panel to finish sliding in. A click aimed at a moving button
 * can land on the stage beside it, and a click on the stage closes the panel.
 */
const panelSettled = (page: Page) =>
  page.waitForFunction(() => {
    const panel = document.querySelector("dialog[open] aside");
    return (
      panel !== null &&
      panel
        .getAnimations({ subtree: true })
        .every((animation) => animation.playState !== "running")
    );
  });

test.describe("levels", () => {
  test.slow();

  test("enter a hall and a product, and every way back keeps the view and scroll", async ({
    page,
  }) => {
    await openShowroom(page);
    await settledOn(page, "showroom-open");
    await hallButtons(page)
      .getByRole("button", { name: "Glow oil room" })
      .click();
    await settledOn(page, "glow-oil");
    await expect(page).toHaveURL(/\?hall=glow-oil$/);
    const y = await scrollY(page);

    const closers: [string, () => Promise<void>][] = [
      ["Escape", () => page.keyboard.press("Escape")],
      [
        "close button",
        async () => {
          await panelSettled(page);
          await dialog(page, "Radiant Moisturizing Glow Oil")
            .getByRole("button", { name: "Close" })
            .click();
        },
      ],
      [
        "click outside",
        async () => {
          // A click straight after opening is the end of a double click, and is ignored.
          await page.waitForTimeout(400);
          await page.mouse.click(60, 300);
        },
      ],
      ["Back", async () => void (await page.goBack())],
    ];
    for (const [index, [how, close]] of closers.entries()) {
      await test.step(how, async () => {
        // Every close hands focus back to the pin that opened the product.
        const opener = pin(page, "radiant-glow-oil");
        if (index === 0) await opener.focus();
        await expect(opener).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(
          dialog(page, "Radiant Moisturizing Glow Oil"),
        ).toBeVisible();
        await expect(page).toHaveURL(/hall=glow-oil&product=radiant-glow-oil$/);
        await close();
        await expect(
          dialog(page, "Radiant Moisturizing Glow Oil"),
        ).toBeHidden();
        await expect(page).toHaveURL(/\?hall=glow-oil$/);
        await settledOn(page, "glow-oil");
        expect(await scrollY(page)).toBe(y);
      });
    }

    // Back from the hall flies out to the showroom, at the same scroll as before.
    await page.goBack();
    await settledOn(page, "showroom-open");
    await expect(page).toHaveURL(/\/en\/showroom$/);
  });

  test("the arrows move along the hall and one Back leaves the product", async ({
    page,
  }) => {
    await openShowroom(page, "/en/showroom?hall=soap-bar");
    await settledOn(page, "soap-bar");
    await pin(page, "coffee-scrub").click({ force: true });
    await expect(dialog(page, "Coffee Body Scrub")).toBeVisible();
    await page.getByRole("button", { name: "Next product" }).click();
    await expect(page).toHaveURL(/product=whitening-black-soap/);
    await expect(dialog(page, "Whitening Black Soap")).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).toHaveURL(/\?hall=soap-bar$/);
  });

  test("closing mid-flight and double clicks leave nothing stuck", async ({
    page,
  }) => {
    await openShowroom(page, "/en/showroom?hall=face-care");
    await settledOn(page, "face-care");
    const y = await scrollY(page);
    await pin(page, "rose-glow-serum").dblclick({ force: true });
    await expect(dialog(page, "Rose Glow Serum")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page, "Rose Glow Serum")).toBeHidden();
    expect(await scrollY(page)).toBe(y);
    await expect(page).not.toHaveURL(/product=/);
    // The pins come back, and the page scrolls again.
    await expect(pin(page, "rose-glow-serum")).toBeVisible();
    await page.mouse.wheel(0, 1200);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(y);
  });

  test("survives a resize while open, and turning the phone mid-clip", async ({
    page,
  }) => {
    await openShowroom(
      page,
      "/en/showroom?hall=lounge&product=rose-glow-serum",
    );
    await expect(dialog(page, "Rose Glow Serum")).toBeVisible();
    await page.setViewportSize({ width: 700, height: 900 });
    await expect(dialog(page, "Rose Glow Serum")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page, "Rose Glow Serum")).toBeHidden();
    await hallButtons(page).getByRole("button", { name: "Counter" }).click();
    await page.setViewportSize({ width: 900, height: 600 });
    await settledOn(page, "counter");
    await expect(pin(page, "whitening-black-soap")).toBeVisible();
  });
});

test("the live product waits for its model before it reports ready", async ({
  page,
}) => {
  // Hold every product model until released.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let modelRequested = false;
  await page.route("**/models/products/*.glb", async (route) => {
    modelRequested = true;
    await held;
    await route.continue();
  });

  await openShowroom(
    page,
    "/en/showroom?hall=glow-oil&product=radiant-glow-oil",
  );
  await expect(dialog(page, "Radiant Moisturizing Glow Oil")).toBeVisible();
  await expect.poll(() => modelRequested, { timeout: 15_000 }).toBe(true);
  // The canvas and its environment map arrive, but the model does not. The
  // notice sits outside the open panel, which makes it inert, so it is found
  // by its text rather than its role.
  const loading = page.locator("p", { hasText: "Bringing it closer" });
  await expect(loading).toBeVisible();
  await page.waitForTimeout(3_000);
  await expect(loading).toBeVisible();

  release();
  await expect(loading).toBeHidden({ timeout: 15_000 });
});

test.describe("3D shelf", () => {
  test("opens from a hall, lifts a product from its card, and closes back to the hall", async ({
    page,
  }) => {
    await openShowroom(page, "/en/showroom?hall=soap-bar");
    await settledOn(page, "soap-bar");
    const before = await page.evaluate(() => window.scrollY);
    await pressHallButton(page, "Hold the shelf in 3D");
    const shelf = page.getByRole("dialog", { name: "The shelf in 3D" });
    await expect(shelf).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    // The first open compiles and downloads the shelf, which can take a while.
    await expect(shelf).toHaveAttribute("data-ready", "true", {
      timeout: 30_000,
    });

    const card = shelf.locator('[data-shelf-card="coffee-scrub"]');
    await expect(card).toContainText("Coffee Body Scrub");
    await expect(card).toContainText("5,000 FCFA");
    await expect(card).toContainText("coffee grounds");

    await shelf.getByRole("button", { name: "Move right" }).click();
    await shelf.getByRole("button", { name: "Back to the start" }).click();

    await card.click();
    const panel = dialog(page, "Coffee Body Scrub");
    await expect(
      panel.getByRole("button", { name: "Add to cart" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(shelf).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(shelf).toBeHidden();
    await expect(page).toHaveURL(/\?hall=soap-bar$/);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    await expect(pin(page, "coffee-scrub")).toBeVisible();
  });
});

test.describe("3D shelf sliding", () => {
  test("a sideways drag slides along the shelf and settles on a product", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "On a wide screen the whole row fits");
    await openShowroom(page, "/en/showroom?hall=face-care");
    await settledOn(page, "face-care");
    await pressHallButton(page, "Hold the shelf in 3D");
    const shelf = page.getByRole("dialog", { name: "The shelf in 3D" });
    await expect(shelf).toHaveAttribute("data-ready", "true", {
      timeout: 30_000,
    });
    /** The card nearest the middle of the screen, and its height on screen. */
    const centred = () =>
      page.evaluate(() => {
        const middle = window.innerWidth / 2;
        const cards = [...document.querySelectorAll("[data-shelf-card]")];
        return cards
          .map((card) => {
            const box = card.getBoundingClientRect();
            return {
              key: card.getAttribute("data-shelf-card"),
              offset: Math.abs(box.left + box.width / 2 - middle),
              top: Math.round(box.top),
            };
          })
          .sort((a, b) => a.offset - b.offset)[0];
      });
    await page.waitForTimeout(1500);
    const before = await centred();
    const { width, height } = page.viewportSize()!;
    await page.mouse.move(width * 0.8, height / 2);
    await page.mouse.down();
    for (let step = 1; step <= 10; step++)
      await page.mouse.move(width * 0.8 - step * 25, height / 2 + step * 4);
    await page.mouse.up();
    await page.waitForTimeout(1500);
    const after = await centred();
    expect(after.key).not.toBe(before.key);
    // Settled on the product, at the same height: the drag never tilts.
    expect(after.offset).toBeLessThan(40);
    expect(Math.abs(after.top - before.top)).toBeLessThan(4);
  });
});

test.describe("hall content", () => {
  test("the routine table shows the four sets with their prices", async ({
    page,
  }) => {
    await openShowroom(page, "/en/showroom?hall=routine-table");
    await settledOn(page, "routine-table");
    await expect(
      page.getByRole("link", { name: "See all sets (4)" }),
    ).toBeVisible();
    await pressHallButton(page, "See the four sets");
    const sets = page.getByRole("dialog", { name: "Our sets" });
    await expect(sets.locator("[data-set]")).toHaveCount(4);
    await expect(sets.locator('[data-set="half-cast-set"]')).toContainText(
      "68,000 FCFA",
    );
    await expect(
      sets.getByRole("button", { name: "Add the set to cart" }),
    ).toHaveCount(4);
    await page.keyboard.press("Escape");
    await expect(sets).toBeHidden();
  });

  test("the treatment suite, lounge and counter open their panels in French", async ({
    page,
  }) => {
    await openShowroom(page, "/fr/showroom?hall=treatments");
    await settledOn(page, "treatments");
    await pressHallButton(page, "Réserver un service");
    const services = page.getByRole("dialog", { name: "Services" });
    // The published services from the dashboard, each booked on WhatsApp.
    await expect(services).toContainText("Ongles");
    await expect(
      services.getByRole("link", { name: /^Réserver sur WhatsApp/ }).first(),
    ).toHaveAttribute("href", /^https:\/\/wa\.me\/237675527368\?text=Bonjour/);
    await page.keyboard.press("Escape");

    await page.goto("/fr/showroom?hall=counter");
    await settledOn(page, "counter");
    await pressHallButton(page, "Livraison et contact");
    const counter = page.getByRole("dialog", { name: "Livraison et contact" });
    await expect(counter).toContainText("Buea");
    await expect(counter).toContainText("1 000 FCFA");
    await page.keyboard.press("Escape");

    await page.goto("/fr/showroom?hall=lounge");
    await settledOn(page, "lounge");
    await pressHallButton(page, "Notre histoire");
    const story = page.getByRole("dialog", { name: "Notre histoire" });
    // Videos wait until they are played.
    await expect(story.locator("video")).toHaveCount(3);
    for (const video of await story.locator("video").all())
      await expect(video).toHaveAttribute("preload", "none");
  });

  test("each hall has a keyboard list of its products", async ({ page }) => {
    await openShowroom(page, "/en/showroom?hall=soap-bar");
    await settledOn(page, "soap-bar");
    const list = page.getByRole("navigation", {
      name: "Products in this hall",
    });
    await expect(list.getByRole("button")).not.toHaveCount(0);
    await list.getByRole("button", { name: /Coffee Body Scrub/ }).focus();
    await expect(list).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(dialog(page, "Coffee Body Scrub")).toBeVisible();
  });

  test("the editorial page follows the tour", async ({ page }) => {
    await page.goto("/en/showroom");
    const editorial = page.locator("[data-editorial]");
    await editorial.scrollIntoViewIfNeeded();
    await expect(editorial.locator("[data-set]")).toHaveCount(4);
    // The published services, from the dashboard.
    await expect(editorial).toContainText("Services at the clinic");
    await expect(editorial.locator("[data-service]").first()).toBeVisible();
    await expect(editorial).toContainText("Delivery in Buea: 1,000 FCFA");
  });
});

test.describe("links and refresh", () => {
  test.slow();

  test("a hall link starts in the hall, and Back leaves it", async ({
    page,
  }) => {
    await page.goto("/en/showroom");
    await openShowroom(page, "/en/showroom?hall=body-care");
    await settledOn(page, "body-care");
    await expect(
      page.getByRole("heading", { name: "Body care hall" }),
    ).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/en\/showroom$/);
  });

  test("an old link to the home page lands on the same hall at /showroom", async ({
    page,
  }) => {
    await page.goto("/en?hall=body-care");
    await expect(page).toHaveURL(/\/en\/showroom\?hall=body-care$/);
    await settledOn(page, "body-care");
  });

  test("a product link opens it in the visitor's language", async ({
    page,
  }) => {
    await openShowroom(page, "/fr/showroom?product=radiant-glow-oil");
    const panel = page.getByRole("dialog", {
      name: "Huile éclat hydratante Radiant",
    });
    await expect(panel).toBeVisible();
    await expect(panel.getByText("5 000 FCFA")).toBeVisible();
    // It was given a hall, so closing leaves the visitor in it.
    await panel.getByRole("button", { name: "Fermer" }).click();
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(/\/fr\/showroom\?hall=entrance$/);
  });

  test("refreshing part-way through the tour restores the view", async ({
    page,
  }) => {
    await openShowroom(page);
    await settledOn(page, "showroom-open");
    await hallButtons(page)
      .getByRole("button", { name: "Routine table" })
      .click();
    await settledOn(page, "routine-table");
    await page.reload();
    await settledOn(page, "routine-table");
    await expect(
      page.getByRole("heading", { name: "Routine table" }),
    ).toBeVisible();
  });
});

test.describe("tour", () => {
  test.slow();

  test("scrolling tours the halls, clicking leaves, scrolling rejoins at the current hall", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Wheel scrolling is a desktop gesture");
    await openShowroom(page);
    await settledOn(page, "showroom-open");
    // A little over one stop (80% of the screen) each time.
    const stop = await page.evaluate(() => window.innerHeight * 0.95);
    await page.mouse.move(700, 450);
    await page.mouse.wheel(0, stop);
    await settledOn(page, "entrance");
    await expect(page).toHaveURL(/\?hall=entrance$/);
    await page.mouse.wheel(0, stop);
    await settledOn(page, "face-care");

    // Clicking leaves the tour for a hall far away.
    await page
      .getByRole("navigation", { name: "Floor plan" })
      .getByRole("link", { name: "Treatment suite" })
      .click();
    await settledOn(page, "treatments");
    // Scrolling on goes to the next hall after it, not after face care.
    await page.mouse.wheel(0, stop);
    await settledOn(page, "lounge");
  });

  test("fast scrolling and jumping land on the right hall", async ({
    page,
  }) => {
    await openShowroom(page);
    await settledOn(page, "showroom-open");
    await page.keyboard.press("End");
    await settledOn(page, "counter");
    await page.keyboard.press("Home");
    await settledOn(page, "showroom-open");
  });
});

test.describe("fallbacks", () => {
  test.slow();

  test("when clips refuse to play, every hall is still reached and sells", async ({
    page,
  }) => {
    await page.route("**/showroom/clips/**", (route) => route.abort());
    await openShowroom(page);
    await settledOn(page, "showroom-open");
    for (const [key, name] of HALLS) {
      await hallButtons(page).getByRole("button", { name }).click();
      await settledOn(page, key);
    }
    await pin(page, "whitening-black-soap").click({ force: true });
    await expect(
      dialog(page, "Whitening Black Soap").getByRole("button", {
        name: "Add to cart",
      }),
    ).toBeVisible();
  });

  test("with reduced motion, the still tier reaches every hall and sells", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const clips: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/showroom/clips/")) clips.push(request.url());
    });
    await openShowroom(page);
    await settledOn(page, "showroom-open");
    for (const [key, name] of HALLS) {
      await hallButtons(page).getByRole("button", { name }).click();
      await settledOn(page, key);
    }
    await expect(page.locator("canvas")).toHaveCount(0);
    await pin(page, "whitening-black-soap").click();
    const panel = dialog(page, "Whitening Black Soap");
    await expect(
      panel.getByRole("button", { name: "Add to cart" }),
    ).toBeVisible();
    await expect(
      panel.locator('img[src*="whitening-black-soap"]'),
    ).toBeVisible();
    expect(clips).toEqual([]);
  });
});

test.describe("tap areas", () => {
  test.slow();
  for (const width of [360, 390, 768, 1440]) {
    test(`line up with the render and stay clear of controls at ${width}px`, async ({
      page,
    }) => {
      const height = width < 700 ? 760 : width < 1000 ? 1024 : 900;
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: "reduce" }); // no drift, exact positions
      // French labels are longer and wrap differently, so check both.
      for (const [key, locale] of HALLS.flatMap(([hall]) =>
        (["en", "fr"] as const).map((each) => [hall, each] as const),
      )) {
        await openShowroom(page, `/${locale}/showroom?hall=${key}`);
        await settledOn(page, key);
        // The hall's words try their places over a frame or two.
        await expect(page.locator('[data-placed="true"]')).toBeAttached();
        const problems = await page.evaluate(() => {
          const found: string[] = [];
          const img = document.querySelector<HTMLImageElement>(
            "[data-showroom-stage] img",
          );
          const box = img?.getBoundingClientRect();
          const area = document
            .querySelector("[data-showroom-stage]")!
            .getBoundingClientRect();
          const controls = [
            ...document.querySelectorAll("[data-showroom-control]"),
          ]
            .map((node) => node.getBoundingClientRect())
            .filter((rect) => rect.width > 0 && rect.height > 0);
          for (const pinNode of document.querySelectorAll<HTMLElement>(
            "[data-product-pin]",
          )) {
            const rect = pinNode.getBoundingClientRect();
            const name = pinNode.dataset.productPin;
            if (rect.width < 44 || rect.height < 44)
              found.push(`${name} is smaller than 44 px`);
            if (
              rect.left < area.left - 1 ||
              rect.right > area.right + 1 ||
              rect.top < area.top - 1 ||
              rect.bottom > area.bottom + 1
            )
              found.push(`${name} is off the stage`);
            for (const control of controls)
              if (
                rect.left < control.right &&
                control.left < rect.right &&
                rect.top < control.bottom &&
                control.top < rect.bottom
              )
                found.push(`${name} is under a control`);
          }
          if (
            !box ||
            box.width < area.width - 1 ||
            box.height < area.height - 1
          )
            found.push("render does not cover the stage");
          return found;
        });
        expect(problems, `${locale} ${key}`).toEqual([]);
      }
    });
  }
});

test("downloads stay inside the phone budgets", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The budgets are for phones");
  test.slow();
  const sizes = new Map<string, number>();
  page.on("response", async (response) => {
    const url = new URL(response.url());
    if (
      !url.pathname.startsWith("/showroom/") &&
      !/\.(glb|hdr)$/.test(url.pathname)
    )
      return;
    const body = await response.body().catch(() => null);
    sizes.set(
      url.pathname,
      (sizes.get(url.pathname) ?? 0) + (body?.length ?? 0),
    );
  });
  const total = () => [...sizes.values()].reduce((sum, size) => sum + size, 0);

  await openShowroom(page);
  await settledOn(page, "showroom-open");
  await page.waitForLoadState("networkidle");
  const first = total();
  // No 3D before a product is wanted.
  expect([...sizes.keys()].filter((path) => /\.(glb|hdr)$/.test(path))).toEqual(
    [],
  );
  expect(first).toBeLessThan(3 * 1024 * 1024);

  await hallButtons(page)
    .getByRole("button", { name: "Body care hall" })
    .click();
  await settledOn(page, "body-care");
  await page.waitForLoadState("networkidle");
  expect(total() - first).toBeLessThan(2.5 * 1024 * 1024);
  console.log(
    `First ${(first / 1048576).toFixed(2)} MB, body care hall ${((total() - first) / 1048576).toFixed(2)} MB`,
  );
});
