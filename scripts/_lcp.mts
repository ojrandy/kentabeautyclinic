import { chromium } from "@playwright/test";
import { db } from "../e2e/db";
const { data } = await db
  .from("product_variants")
  .select("id, price_xaf, products!inner(status)")
  .eq("available", true)
  .eq("products.status", "active")
  .not("price_xaf", "is", null)
  .limit(2);
const cart = JSON.stringify({
  v: 1,
  lines: data!.map((v) => ({
    kind: "variant",
    id: v.id,
    quantity: 1,
    seenPriceXaf: v.price_xaf,
  })),
});
const url = process.argv[2];
type Rect = DOMRectReadOnly;
type ShiftEntry = PerformanceEntry & {
  value: number;
  sources?: { node?: Element; previousRect: Rect; currentRect: Rect }[];
};
type PaintEntry = PerformanceEntry & { element?: Element | null; size: number };
type LogWindow = Window & { __e: (string | number)[][] };
const b = await chromium.launch();
const ctx = await b.newContext({
  viewport: { width: 412, height: 823 },
  deviceScaleFactor: 1.75,
  isMobile: true,
  hasTouch: true,
});
const p = await ctx.newPage();
await p.addInitScript((c) => {
  localStorage.setItem("kenta-cart", c);
}, cart);
await p.addInitScript(() => {
  const w = window as unknown as LogWindow;
  w.__e = [];
  new PerformanceObserver((l) => {
    for (const e of l.getEntries() as PaintEntry[])
      w.__e.push([
        "lcp",
        Math.round(e.startTime),
        e.element?.tagName +
          "." +
          String(e.element?.className).slice(0, 80) +
          " :: " +
          (e.element?.textContent ?? "").slice(0, 60),
        e.size,
      ]);
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries() as ShiftEntry[])
      w.__e.push([
        "cls",
        Math.round(e.startTime),
        e.value.toFixed(4),
        (e.sources ?? [])
          .map(
            (s) =>
              s.node?.tagName +
              "." +
              String(s.node?.className).slice(0, 70) +
              " [" +
              JSON.stringify(s.previousRect) +
              "->" +
              JSON.stringify(s.currentRect) +
              "]",
          )
          .join(" | "),
      ]);
  }).observe({ type: "layout-shift", buffered: true });
});
const c = await ctx.newCDPSession(p);
await c.send("Network.enable");
await c.send("Network.emulateNetworkConditions", {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
});
await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await p.goto(url, { waitUntil: "networkidle" });
await p.waitForTimeout(1500);
for (const e of await p.evaluate(() => (window as unknown as LogWindow).__e))
  console.log(e.join("  "));
await b.close();
