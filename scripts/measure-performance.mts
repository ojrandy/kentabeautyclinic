// Measures the production build the way an ordinary phone sees it.
// Run against `npm run build && npm run start`:
//   npm run perf                       all pages, mobile and desktop, 3 runs each
//   npm run perf -- --memory           also visits and leaves the home page ten times
//   npm run perf -- --only home --runs 1 --base http://localhost:3100
//
// Mobile is a mid-range Android on 4G as Lighthouse models it: a 412 × 823
// screen at 1.75 pixel ratio, the CPU slowed four times, 150 ms round trips,
// 1.6 Mbit/s down. Every run starts with an empty cache. The admin page signs in
// with a temporary "E2E Test" staff login on the development project and
// removes it afterwards. Never run this against production.
import { parseArgs } from "node:util";
import {
  chromium,
  type Browser,
  type BrowserContext,
  type CDPSession,
  type Page,
} from "@playwright/test";
import {
  createTestAccount,
  db,
  deleteTestAccounts,
  type TestAccount,
} from "../e2e/db";

const { values } = parseArgs({
  options: {
    base: { type: "string", default: "http://localhost:3000" },
    runs: { type: "string", default: "3" },
    only: { type: "string" },
    memory: { type: "boolean", default: false },
    "skip-pages": { type: "boolean", default: false },
  },
});

const BASE = values.base!.replace(/\/$/, "");
const RUNS = Number(values.runs);

const PAGES = [
  { name: "home", path: "/en" },
  { name: "shop", path: "/en/shop" },
  { name: "product", path: "/en/shop/radiant-glow-oil" },
  // An empty checkout is not what a buyer sees: it gets two cart lines.
  { name: "checkout", path: "/en/checkout", cart: true },
  { name: "admin orders", path: "/en/admin/orders", staff: true },
] as const;

const PROFILES = {
  mobile: {
    viewport: { width: 412, height: 823 },
    deviceScaleFactor: 1.75,
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    cpu: 4,
    network: {
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    },
  },
  desktop: {
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
    userAgent: undefined,
    cpu: 1,
    network: {
      latency: 40,
      downloadThroughput: (10 * 1024 * 1024) / 8,
      uploadThroughput: (10 * 1024 * 1024) / 8,
    },
  },
} as const;

type ProfileName = keyof typeof PROFILES;

type Sample = {
  ttfb: number;
  fcp: number;
  lcp: number;
  cls: number;
  tbt: number;
  requests: number;
  total: number;
  js: number;
  css: number;
  fonts: number;
  images: number;
  media: number;
  showroom: number;
};

const launch = () =>
  chromium.launch({
    // A real GPU on a Mac, as in the Playwright config.
    args:
      process.platform === "darwin"
        ? ["--use-angle=metal", "--ignore-gpu-blocklist"]
        : [],
  });

async function newContext(
  browser: Browser,
  profile: ProfileName,
  storageState?: Awaited<ReturnType<BrowserContext["storageState"]>>,
) {
  const p = PROFILES[profile];
  return browser.newContext({
    viewport: p.viewport,
    deviceScaleFactor: p.deviceScaleFactor,
    isMobile: p.isMobile,
    hasTouch: p.hasTouch,
    userAgent: p.userAgent,
    storageState,
  });
}

async function throttle(client: CDPSession, profile: ProfileName) {
  const p = PROFILES[profile];
  await client.send("Network.enable");
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });
  await client.send("Network.emulateNetworkConditions", {
    offline: false,
    ...p.network,
  });
  await client.send("Emulation.setCPUThrottlingRate", { rate: p.cpu });
}

const VITALS = () => {
  const w = window as unknown as {
    __vitals: {
      lcp: number;
      cls: number;
      fcp: number;
      long: { start: number; duration: number }[];
    };
  };
  w.__vitals = { lcp: 0, cls: 0, fcp: 0, long: [] };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) w.__vitals.lcp = entry.startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as (PerformanceEntry & {
      value: number;
      hadRecentInput: boolean;
    })[])
      if (!entry.hadRecentInput) w.__vitals.cls += entry.value;
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      if (entry.name === "first-contentful-paint")
        w.__vitals.fcp = entry.startTime;
  }).observe({ type: "paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      w.__vitals.long.push({
        start: entry.startTime,
        duration: entry.duration,
      });
  }).observe({ type: "longtask", buffered: true });
};

function kind(url: string, type: string) {
  if (type === "Script") return "js";
  if (type === "Stylesheet") return "css";
  if (type === "Font") return "fonts";
  if (type === "Image") return "images";
  if (type === "Media") return "media";
  if (/\.(mp4|webm)(\?|$)/.test(url)) return "media";
  return "other";
}

async function measure(
  browser: Browser,
  profile: ProfileName,
  path: string,
  storageState?: Awaited<ReturnType<BrowserContext["storageState"]>>,
  cart?: string,
): Promise<Sample> {
  const context = await newContext(browser, profile, storageState);
  const page = await context.newPage();
  await page.addInitScript(VITALS);
  if (cart)
    await page.addInitScript((stored) => {
      if (!localStorage.getItem("kenta-cart"))
        localStorage.setItem("kenta-cart", stored);
    }, cart);
  const client = await context.newCDPSession(page);
  await throttle(client, profile);

  const types = new Map<string, { url: string; type: string }>();
  const sample: Sample = {
    ttfb: 0,
    fcp: 0,
    lcp: 0,
    cls: 0,
    tbt: 0,
    requests: 0,
    total: 0,
    js: 0,
    css: 0,
    fonts: 0,
    images: 0,
    media: 0,
    showroom: 0,
  };
  client.on("Network.responseReceived", (event) =>
    types.set(event.requestId, { url: event.response.url, type: event.type }),
  );
  client.on("Network.loadingFinished", (event) => {
    const info = types.get(event.requestId);
    if (!info || info.url.startsWith("data:")) return;
    sample.requests += 1;
    sample.total += event.encodedDataLength;
    const k = kind(info.url, info.type);
    if (k !== "other") sample[k] += event.encodedDataLength;
    if (new URL(info.url).pathname.startsWith("/showroom/"))
      sample.showroom += event.encodedDataLength;
  });

  await page.goto(BASE + path, { waitUntil: "load", timeout: 120_000 });
  // Lets late requests (the showroom's first clip, idle preloads) finish.
  await page
    .waitForLoadState("networkidle", { timeout: 60_000 })
    .catch(() => {});
  await page.waitForTimeout(2_000);
  const vitals = await page.evaluate(
    () =>
      (
        window as unknown as {
          __vitals: {
            lcp: number;
            cls: number;
            fcp: number;
            long: { start: number; duration: number }[];
          };
        }
      ).__vitals,
  );
  sample.ttfb = await page.evaluate(
    () =>
      (
        performance.getEntriesByType(
          "navigation",
        )[0] as PerformanceNavigationTiming
      ).responseStart,
  );
  sample.fcp = vitals.fcp;
  sample.lcp = vitals.lcp;
  sample.cls = vitals.cls;
  // Total blocking time after the first paint, as Lighthouse counts it.
  sample.tbt = vitals.long
    .filter((task) => task.start >= vitals.fcp)
    .reduce((sum, task) => sum + Math.max(0, task.duration - 50), 0);
  await context.close();
  return sample;
}

const median = (numbers: number[]) =>
  [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)];
const kb = (bytes: number) => `${Math.round(bytes / 1024)} KB`;
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;
const s = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

async function signedInState(browser: Browser, account: TestAccount) {
  const context = await newContext(browser, "desktop");
  const page = await context.newPage();
  await page.goto(`${BASE}/en/admin/sign-in`);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/admin(?!\/sign-in)/, { timeout: 30_000 });
  const state = await context.storageState();
  await context.close();
  return state;
}

/** Two priced, available sizes from the catalogue, as the browser stores a cart. */
async function sampleCart() {
  const { data, error } = await db
    .from("product_variants")
    .select("id, price_xaf, products!inner(status)")
    .eq("available", true)
    .eq("products.status", "active")
    .not("price_xaf", "is", null)
    .limit(2);
  if (error) throw error;
  return JSON.stringify({
    v: 1,
    lines: data.map((variant) => ({
      kind: "variant",
      id: variant.id,
      quantity: 1,
      seenPriceXaf: variant.price_xaf,
    })),
  });
}

async function runPages(browser: Browser) {
  const wanted = PAGES.filter(
    (entry) => !values.only || entry.name === values.only,
  );
  let account: TestAccount | null = null;
  try {
    let state: Awaited<ReturnType<BrowserContext["storageState"]>> | undefined;
    if (wanted.some((entry) => "staff" in entry)) {
      account = await createTestAccount("performance", { role: "staff" });
      state = await signedInState(browser, account);
    }
    const cart = wanted.some((entry) => "cart" in entry)
      ? await sampleCart()
      : undefined;
    console.log(
      "| Page | Device | TTFB | LCP | FCP | TBT | CLS | Transferred | JS | CSS | Fonts | Images | Video | Requests |",
    );
    console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
    for (const entry of wanted) {
      for (const profile of Object.keys(PROFILES) as ProfileName[]) {
        const samples: Sample[] = [];
        for (let run = 0; run < RUNS; run++)
          samples.push(
            await measure(
              browser,
              profile,
              entry.path,
              "staff" in entry ? state : undefined,
              "cart" in entry ? cart : undefined,
            ),
          );
        const m = (key: keyof Sample) =>
          median(samples.map((sample) => sample[key]));
        console.log(
          `| ${entry.name} | ${profile} | ${s(m("ttfb"))} | ${s(m("lcp"))} | ${s(m("fcp"))} | ${Math.round(m("tbt"))} ms | ${m("cls").toFixed(3)} | ${mb(m("total"))} | ${kb(m("js"))} | ${kb(m("css"))} | ${kb(m("fonts"))} | ${kb(m("images"))} | ${kb(m("media"))} | ${m("requests")} |`,
        );
        if (entry.name === "home")
          console.log(
            `|  | ${profile}: showroom files on first load | ${mb(m("showroom"))} |`,
          );
      }
    }
  } finally {
    if (account) await deleteTestAccounts([account.id]);
  }
}

// ---- Memory: visit and leave the home page ten times ------------------------

// Weak references, so the tracker never keeps a canvas (and the scene its
// React props point to) alive by itself.
const TRACK_GL = () => {
  const contexts: WeakRef<WebGLRenderingContext | WebGL2RenderingContext>[] =
    [];
  (window as unknown as { __gl: typeof contexts }).__gl = contexts;
  const seen = new WeakSet<object>();
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (
    this: HTMLCanvasElement,
    ...args: Parameters<typeof original>
  ) {
    const context = original.apply(this, args);
    if (
      context &&
      (args[0] === "webgl2" || args[0] === "webgl") &&
      this.isConnected &&
      !seen.has(context)
    ) {
      seen.add(context);
      contexts.push(new WeakRef(context as WebGL2RenderingContext));
    }
    return context;
  } as typeof original;
};

async function heap(client: CDPSession) {
  for (let i = 0; i < 3; i++) await client.send("HeapProfiler.collectGarbage");
  const { usedSize } = await client.send("Runtime.getHeapUsage");
  const { result } = await client.send("Runtime.evaluate", {
    expression: `JSON.stringify({ nodes: document.getElementsByTagName("*").length, canvases: document.querySelectorAll("canvas").length, liveGl: window.__gl.filter((ref) => { const gl = ref.deref(); return gl && !gl.isContextLost(); }).length, kept: window.__gl.filter((ref) => ref.deref()).length, gl: window.__gl.length })`,
    returnByValue: true,
  });
  return {
    usedSize,
    ...(JSON.parse(result.value as string) as {
      nodes: number;
      canvases: number;
      liveGl: number;
      kept: number;
      gl: number;
    }),
  };
}

/** Client-side navigation, as a visitor's click on a link does. */
async function go(page: Page, href: string) {
  await page.evaluate((target) => {
    (
      window as unknown as {
        next: { router: { push: (href: string) => void } };
      }
    ).next.router.push(target);
  }, href);
}

async function runMemory(browser: Browser) {
  const context = await newContext(browser, "desktop");
  const page = await context.newPage();
  await page.addInitScript(TRACK_GL);
  const client = await context.newCDPSession(page);
  await client.send("HeapProfiler.enable");

  await page.goto(`${BASE}/en/shop`, { waitUntil: "networkidle" });
  const start = await heap(client);
  console.log(
    "\n| Visit | JS heap after leaving | DOM elements | Canvases | Live WebGL contexts | Contexts still in memory | Contexts made |",
  );
  console.log("|---|---|---|---|---|---|---|");
  console.log(
    `| before | ${mb(start.usedSize)} | ${start.nodes} | ${start.canvases} | ${start.liveGl} | ${start.kept} | ${start.gl} |`,
  );
  for (let visit = 1; visit <= 10; visit++) {
    // The home page with a live product, then its 3D shelf.
    await go(page, "/en?hall=soap-bar&product=coffee-scrub");
    const panel = page.getByRole("dialog", { name: "Coffee Body Scrub" });
    await panel.waitFor({ timeout: 60_000 });
    await page
      .locator("p", { hasText: "Bringing it closer" })
      .waitFor({ state: "hidden", timeout: 60_000 });
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    await page
      .locator('[data-showroom-stage][data-view="soap-bar"]')
      .waitFor({ timeout: 30_000 });
    await page.getByRole("button", { name: "Hold the shelf in 3D" }).focus();
    await page.keyboard.press("Enter");
    const shelf = page.getByRole("dialog", { name: "The shelf in 3D" });
    await shelf
      .and(page.locator('[data-ready="true"]'))
      .waitFor({ timeout: 60_000 });
    await page.keyboard.press("Escape");
    await shelf.waitFor({ state: "hidden" });
    // And the whole showroom in 3D, the heaviest of the three.
    await page.getByRole("button", { name: "Walk the showroom in 3D" }).click();
    const walk = page.getByRole("dialog", { name: "The showroom in 3D" });
    await walk
      .and(page.locator('[data-ready="true"]'))
      .waitFor({ timeout: 120_000 });
    await page.keyboard.press("Escape");
    await walk.waitFor({ state: "hidden" });
    // Leave for the shop.
    await go(page, "/en/shop");
    await page.waitForURL(/\/en\/shop$/);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.waitForTimeout(1_000);
    const after = await heap(client);
    console.log(
      `| ${visit} | ${mb(after.usedSize)} | ${after.nodes} | ${after.canvases} | ${after.liveGl} | ${after.kept} | ${after.gl} |`,
    );
  }
  await context.close();
}

const browser = await launch();
try {
  if (!values["skip-pages"]) await runPages(browser);
  if (values.memory) await runMemory(browser);
} finally {
  await browser.close();
}
