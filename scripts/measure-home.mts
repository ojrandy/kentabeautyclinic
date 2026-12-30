// Measures the home page against the budgets in docs/HOME.md, on a production
// build served as a staging copy (the page lives at its preview address):
//
//   APP_ENV=preview npm run build && APP_ENV=preview npx next start -p 3100
//   npx tsx scripts/measure-home.mts [base]   (default http://localhost:3100)
//
// A phone profile: 412 × 823 at 1.75×, 4G (9 Mb/s down, 150 ms), CPU slowed
// four times. Frame rate is measured on this Mac's GPU, so read it as an upper
// bound; real phones are checked by hand (TESTING, "Real devices").
import { chromium, type Page } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:3100";
const PAGE = `${BASE}/en/preview/home`;
const PHONE = {
  viewport: { width: 412, height: 823 },
  deviceScaleFactor: 1.75,
  isMobile: true,
  hasTouch: true,
};

const browser = await chromium.launch({
  args: ["--use-angle=metal", "--ignore-gpu-blocklist"],
});

type Request = { url: string; type: string; bytes: number; at: number };

async function load(reducedMotion: "reduce" | "no-preference") {
  const context = await browser.newContext({ ...PHONE, reducedMotion });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (9 * 1024 * 1024) / 8,
    uploadThroughput: (1.5 * 1024 * 1024) / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const requests = new Map<string, Request>();
  const start = Date.now();
  cdp.on("Network.responseReceived", (event) => {
    requests.set(event.requestId, {
      url: event.response.url,
      type: event.type,
      bytes: 0,
      at: Date.now() - start,
    });
  });
  cdp.on("Network.loadingFinished", (event) => {
    const request = requests.get(event.requestId);
    if (request) request.bytes = event.encodedDataLength;
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __lcp: number; __tbt: number };
    w.__lcp = 0;
    w.__tbt = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) w.__lcp = entry.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    // Total blocking time counts long tasks after the first paint only.
    new PerformanceObserver((list) => {
      const paint = performance.getEntriesByName("first-contentful-paint")[0];
      for (const entry of list.getEntries()) {
        if (paint && entry.startTime > paint.startTime)
          w.__tbt += Math.max(0, entry.duration - 50);
      }
    }).observe({ type: "longtask", buffered: true });
  });
  await page.goto(PAGE, { waitUntil: "load" });
  return { context, page, cdp, requests: () => [...requests.values()] };
}

const kb = (bytes: number) => `${Math.round(bytes / 1024)} KB`;
const sum = (list: Request[]) => list.reduce((total, r) => total + r.bytes, 0);
const is3d = (r: Request) => /\/models\/hero\/|plate-/.test(r.url);

// ------------------------------------------------------------ still tier
const still = await load("reduce");
await still.page.waitForTimeout(6000);
const stillRequests = still.requests();
const stillJs = stillRequests.filter((r) => r.type === "Script");
const stillLcp = await still.page.evaluate(
  () => (window as unknown as { __lcp: number }).__lcp,
);
const stillTbt = await still.page.evaluate(
  () => (window as unknown as { __tbt: number }).__tbt,
);
const stillHas3d = stillRequests.some(is3d);
await still.context.close();

// ------------------------------------------------------------- full tier
const full = await load("no-preference");
await full.page.locator("[data-hero-ready]").waitFor({ timeout: 120_000 });
await full.page.waitForTimeout(1000);
const fullRequests = full.requests();
const files3d = fullRequests.filter(is3d);
const stillScripts = new Set(stillJs.map((r) => r.url));
const code3d = fullRequests.filter(
  (r) => r.type === "Script" && !stillScripts.has(r.url),
);
const fullLcp = await full.page.evaluate(
  () => (window as unknown as { __lcp: number }).__lcp,
);
const fullTbt = await full.page.evaluate(
  () => (window as unknown as { __tbt: number }).__tbt,
);

async function frameRate(page: Page, seconds: number) {
  // A string, because tsx would add a helper the page does not have.
  return page.evaluate<number>(`new Promise((resolve) => {
    let frames = 0;
    const begin = performance.now();
    const tick = (now) => {
      frames += 1;
      if (now - begin < ${seconds * 1000}) requestAnimationFrame(tick);
      else resolve((frames * 1000) / (now - begin));
    };
    requestAnimationFrame(tick);
  })`);
}
const phoneFps = await frameRate(full.page, 5);
await full.context.close();

const desktop = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
const desktopPage = await desktop.newPage();
await desktopPage.goto(PAGE, { waitUntil: "load" });
await desktopPage.locator("[data-hero-ready]").waitFor({ timeout: 60_000 });
const desktopFps = await frameRate(desktopPage, 5);

// Triangles drawn by the live hero, from the renderer's own counter.
const triangles = await desktopPage.evaluate(() => {
  const canvas = document.querySelector("[data-hero-live] canvas");
  return canvas ? Number(canvas.getAttribute("data-triangles") ?? 0) : 0;
});

// ------------------------------------------------- memory over ten visits
type NextWindow = Window & { next: { router: { push(href: string): void } } };
const cdp = await desktop.newCDPSession(desktopPage);
await cdp.send("HeapProfiler.enable");
await cdp.send("Performance.enable");
const heap: number[] = [];
for (let visit = 0; visit < 10; visit += 1) {
  await desktopPage.evaluate(() =>
    (window as unknown as NextWindow).next.router.push("/en/shop"),
  );
  await desktopPage.waitForURL(/\/en\/shop/);
  await desktopPage.waitForTimeout(500);
  await desktopPage.evaluate(() =>
    (window as unknown as NextWindow).next.router.push("/en/preview/home"),
  );
  await desktopPage.locator("[data-hero-ready]").waitFor({ timeout: 60_000 });
  await desktopPage.waitForTimeout(500);
  await cdp.send("HeapProfiler.collectGarbage");
  const { metrics } = await cdp.send("Performance.getMetrics");
  heap.push(
    metrics.find((metric) => metric.name === "JSHeapUsedSize")?.value ?? 0,
  );
}
await desktop.close();
await browser.close();

const firstDownload = sum(stillRequests);
console.table([
  {
    measure: "Largest Contentful Paint, phone on 4G, CPU ×4",
    measured: `${Math.round(fullLcp)} ms (still tier ${Math.round(stillLcp)} ms)`,
    budget: "2,500 ms",
  },
  {
    measure: "First download, everything before the 3D (still tier)",
    measured: `${kb(firstDownload)}, of which JavaScript ${kb(sum(stillJs))}`,
    budget: "600 KB",
  },
  {
    measure: "Live hero, added after load",
    measured: `${kb(sum(files3d) + sum(code3d))}: files ${kb(sum(files3d))}, code ${kb(sum(code3d))}`,
    budget: "1 MB",
  },
  {
    measure: "Still tier downloads 3D files or code",
    measured: stillHas3d ? "yes" : "no",
    budget: "no",
  },
  {
    measure: "Total blocking time, phone",
    measured: `${Math.round(fullTbt)} ms (still tier ${Math.round(stillTbt)} ms)`,
    budget: "200 ms",
  },
  {
    measure: "Frame rate",
    measured: `phone profile ${phoneFps.toFixed(0)} fps, desktop ${desktopFps.toFixed(0)} fps`,
    budget: "30 phone, 60 desktop",
  },
  {
    measure: "Triangles drawn",
    measured: triangles ? triangles.toLocaleString("en-US") : "not reported",
    budget: "150,000",
  },
  {
    measure: "JS heap after each of ten visits",
    measured:
      heap.map((value) => (value / 1024 / 1024).toFixed(1)).join(", ") + " MB",
    budget: "no steady growth",
  },
]);
console.log(
  "3D code chunks:",
  code3d.map((r) => `${r.url.split("/").pop()} ${kb(r.bytes)}`).join(", "),
);
