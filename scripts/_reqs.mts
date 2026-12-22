import { chromium } from "@playwright/test";
const url = process.argv[2];
const mobile = process.argv[3] !== "desktop";
const b = await chromium.launch({
  args: ["--use-angle=metal", "--ignore-gpu-blocklist"],
});
const ctx = await b.newContext(
  mobile
    ? {
        viewport: { width: 412, height: 823 },
        deviceScaleFactor: 1.75,
        isMobile: true,
        hasTouch: true,
      }
    : { viewport: { width: 1440, height: 900 } },
);
const p = await ctx.newPage();
const c = await ctx.newCDPSession(p);
await c.send("Network.enable");
const t0 = Date.now();
type Req = {
  url: string;
  start: number;
  prio: string;
  type?: string;
  bytes?: number;
  end?: number;
};
const info = new Map<string, Req>();
c.on("Network.requestWillBeSent", (e) =>
  info.set(e.requestId, {
    url: e.request.url,
    start: Date.now() - t0,
    prio: e.request.initialPriority,
  }),
);
c.on("Network.responseReceived", (e) => {
  const i = info.get(e.requestId);
  if (i) i.type = e.type;
});
c.on("Network.loadingFinished", (e) => {
  const i = info.get(e.requestId);
  if (i) {
    i.bytes = e.encodedDataLength;
    i.end = Date.now() - t0;
  }
});
await p.goto(url, { waitUntil: "networkidle" });
await p.waitForTimeout(3000);
for (const i of [...info.values()].sort((a, b) => a.start - b.start))
  console.log(
    String(i.start).padStart(5),
    String(i.end ?? "").padStart(5),
    String(Math.round((i.bytes ?? 0) / 1024)).padStart(5) + "KB",
    (i.type ?? "").padEnd(10),
    i.prio.padEnd(8),
    i.url.replace(/^https?:\/\/[^/]+/, "").slice(0, 110),
  );
await b.close();
