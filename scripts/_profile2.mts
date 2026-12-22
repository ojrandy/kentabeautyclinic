import { chromium } from "@playwright/test";
const url = process.argv[2];
type LongWindow = Window & { __long: (string | number)[][] };
const b = await chromium.launch({
  args: ["--use-angle=metal", "--ignore-gpu-blocklist"],
});
const ctx = await b.newContext({
  viewport: { width: 412, height: 823 },
  deviceScaleFactor: 1.75,
  isMobile: true,
  hasTouch: true,
});
const p = await ctx.newPage();
await p.addInitScript(() => {
  const w = window as unknown as LongWindow;
  w.__long = [];
  new PerformanceObserver((l) => {
    for (const e of l.getEntries())
      w.__long.push([Math.round(e.startTime), Math.round(e.duration)]);
  }).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries())
      w.__long.push([e.name, Math.round(e.startTime)]);
  }).observe({ type: "paint", buffered: true });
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
await c.send("Profiler.enable");
await c.send("Profiler.setSamplingInterval", { interval: 200 });
await c.send("Profiler.enable");
await p.goto(url, { waitUntil: "load" });
await p.waitForTimeout(2000);
await c.send("Profiler.start");
await p.waitForTimeout(5000);
const { profile } = await c.send("Profiler.stop");
console.log(
  JSON.stringify(
    await p.evaluate(() => (window as unknown as LongWindow).__long),
  ),
);
const self = new Map<string, number>();
const dt = profile.timeDeltas!;
const ids = profile.samples!;
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
for (let i = 0; i < ids.length; i++) {
  const n = byId.get(ids[i])!;
  const f = n.callFrame;
  const k = `${f.functionName || "(anon)"} ${f.url.split("/").pop()}:${f.lineNumber}`;
  self.set(k, (self.get(k) ?? 0) + dt[i] / 1000);
}
// Total by script file
const byFile = new Map<string, number>();
for (let i = 0; i < ids.length; i++) {
  const f = byId.get(ids[i])!.callFrame;
  const k = f.url.split("/").pop() || f.functionName;
  byFile.set(k, (byFile.get(k) ?? 0) + dt[i] / 1000);
}
console.log(
  [...byFile]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([k, v]) => `${v.toFixed(0)}ms ${k}`)
    .join("\n"),
);
console.log("---");
console.log(
  [...self]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([k, v]) => `${v.toFixed(0)}ms ${k}`)
    .join("\n"),
);
// Inclusive time per function, counted once per sample.
const parent = new Map<number, number>();
for (const n of profile.nodes)
  for (const c of n.children ?? []) parent.set(c, n.id);
const incl = new Map<string, number>();
for (let i = 0; i < ids.length; i++) {
  const seen = new Set<string>();
  let id: number | undefined = ids[i];
  while (id !== undefined) {
    const f = byId.get(id)!.callFrame;
    const k = `${f.functionName || "(anon)"} ${f.url.split("/").pop()}`;
    if (!seen.has(k)) {
      seen.add(k);
      incl.set(k, (incl.get(k) ?? 0) + dt[i] / 1000);
    }
    id = parent.get(id);
  }
}
console.log("--- inclusive");
console.log(
  [...incl]
    .sort((a, b) => b[1] - a[1])
    .filter(([k]) => !k.startsWith("("))
    .slice(0, 70)
    .map(([k, v]) => `${v.toFixed(0)}ms ${k}`)
    .join("\n"),
);
await b.close();
