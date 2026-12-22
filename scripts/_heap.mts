import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
const BASE = "http://localhost:3100";
const mode = process.argv[2] ?? "both"; // focus | shelf | both
const b = await chromium.launch({
  args: ["--use-angle=metal", "--ignore-gpu-blocklist"],
});
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await ctx.newPage();
const c = await ctx.newCDPSession(p);
type NextWindow = Window & { next: { router: { push(href: string): void } } };
const go = (href: string) =>
  p.evaluate(
    (t) => (window as unknown as NextWindow).next.router.push(t),
    href,
  );
await p.goto(`${BASE}/en/shop`, { waitUntil: "networkidle" });
async function visit() {
  if (mode !== "shelf") {
    await go("/en?hall=soap-bar&product=coffee-scrub");
    const panel = p.getByRole("dialog", { name: "Coffee Body Scrub" });
    await panel.waitFor({ timeout: 60000 });
    await p
      .locator("p", { hasText: "Bringing it closer" })
      .waitFor({ state: "hidden", timeout: 60000 });
    await p.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
  } else await go("/en?hall=soap-bar");
  if (mode !== "focus") {
    await p
      .locator('[data-showroom-stage][data-view="soap-bar"]')
      .waitFor({ timeout: 30000 });
    await p.getByRole("button", { name: "Hold the shelf in 3D" }).focus();
    await p.keyboard.press("Enter");
    const shelf = p.getByRole("dialog", { name: "The shelf in 3D" });
    await shelf
      .and(p.locator('[data-ready="true"]'))
      .waitFor({ timeout: 60000 });
    await p.keyboard.press("Escape");
    await shelf.waitFor({ state: "hidden" });
  }
  await go("/en/shop");
  await p.waitForURL(/\/en\/shop$/);
  await p.waitForTimeout(1000);
}
await c.send("HeapProfiler.enable");
for (let v = 1; v <= 4; v++) await visit();
for (let i = 0; i < 3; i++) await c.send("HeapProfiler.collectGarbage");
const chunks: string[] = [];
c.on("HeapProfiler.addHeapSnapshotChunk", (e: { chunk: string }) =>
  chunks.push(e.chunk),
);
await c.send("HeapProfiler.takeHeapSnapshot", { reportProgress: false });
await b.close();
const snap = JSON.parse(chunks.join(""));
writeFileSync(process.env.SNAP ?? "/tmp/x.heapsnapshot", chunks.join(""));
const m = snap.snapshot.meta;
const NF = m.node_fields.length,
  EF = m.edge_fields.length;
const nodeTypes = m.node_types[0],
  edgeTypes = m.edge_types[0];
const N = snap.nodes,
  E = snap.edges,
  S = snap.strings;
const nName = (i: number) => S[N[i * NF + 1]];
const nType = (i: number) => nodeTypes[N[i * NF]];
const count = N.length / NF;
const ECI = m.node_fields.indexOf("edge_count");
const firstEdge = new Int32Array(count + 1);
for (let i = 0, e = 0; i < count; i++) {
  firstEdge[i] = e;
  e += N[i * NF + ECI] * EF;
  firstEdge[i + 1] = e;
}
const retainers: [number, number][][] = Array.from({ length: count }, () => []);
for (let i = 0; i < count; i++)
  for (let e = firstEdge[i]; e < firstEdge[i + 1]; e += EF) {
    const to = E[e + 2] / NF;
    const et = edgeTypes[E[e]];
    if (et === "weak") continue;
    retainers[to].push([i, e]);
  }
const edgeName = (e: number) => {
  const et = edgeTypes[E[e]];
  const n = E[e + 1];
  return et === "element" || et === "hidden" ? `[${n}]` : S[n];
};
for (const want of process.argv.slice(3)) {
  const targets = [...Array(count).keys()].filter((i) => nName(i) === want);
  console.log(`\n### ${want}: ${targets.length}`);
  for (const t of [targets[0], targets[Math.floor(targets.length / 2)]]) {
    if (t === undefined) continue;
    const prev = new Map<number, [number, number]>();
    const q = [t];
    prev.set(t, [-1, -1]);
    let found = -1;
    while (q.length) {
      const x = q.shift()!;
      if (x === 0) {
        found = 0;
        break;
      }
      for (const [r, e] of retainers[x]) {
        if (prev.has(r)) continue;
        if (
          /DevTools console|UtilityScript/.test(nName(r)) ||
          /DevTools console/.test(edgeName(e))
        )
          continue;
        prev.set(r, [x, e]);
        q.push(r);
      }
    }
    if (found < 0) {
      console.log("no path");
      continue;
    }
    const path: string[] = [];
    let x = found;
    while (x !== -1 && x !== t) {
      const [next, e] = prev.get(x)!;
      path.push(
        `${nType(x)}:${nName(x).slice(0, 70).replace(/\n/g, " ")} --${edgeName(e)}-->`,
      );
      x = next;
    }
    console.log(path.join("\n") + "\n" + want);
  }
}
process.exit(0);
