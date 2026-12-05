// Captures the showroom stills from the 3D view itself, so the first image and
// the live scene match exactly. They are the first paint, and the whole view on
// devices that do not get 3D.
// Run with the site running: npx tsx scripts/capture-showroom.mts [url]
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = "public/images/showroom";

// The stage is the screen minus the header: 80px wide screens, 64px phones.
const SHAPES = [
  { name: "landscape", viewport: { width: 1600, height: 1080 }, scale: 1 },
  { name: "portrait", viewport: { width: 390, height: 824 }, scale: 2 },
] as const;

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({
  args: ["--use-angle=metal", "--ignore-gpu-blocklist"],
});
try {
  for (const shape of SHAPES) {
    const page = await browser.newPage({
      viewport: shape.viewport,
      deviceScaleFactor: shape.scale,
    });
    await page.goto(`${BASE}/en`, { waitUntil: "load" });
    await page.waitForFunction(
      () =>
        document.querySelector("canvas") &&
        !document.querySelector('[role="status"]'),
      null,
      { timeout: 90_000 },
    );
    // Only the room: no words, buttons or poster.
    await page.addStyleTag({
      content:
        "section h1,section h2,section p,section ul,section picture,footer,nextjs-portal{display:none!important}" +
        "section [data-surface] > div[style]{display:none!important}",
    });
    const stage = page.locator("section [data-surface]").first();
    for (const view of ["wide", "bay"] as const) {
      await page.evaluate((end) => {
        const section = document.querySelector("section");
        if (!section) return;
        const top = section.getBoundingClientRect().top + window.scrollY;
        window.scrollTo(
          0,
          end ? top + section.offsetHeight - window.innerHeight + 1 : 0,
        );
      }, view === "bay");
      await page.waitForTimeout(2500);
      const png = await stage.screenshot();
      const file = `${OUT}/${view}-${shape.name}.webp`;
      await sharp(png).webp({ quality: 82 }).toFile(file);
      const { width, height } = await sharp(png).metadata();
      console.log(`${file}: ${width} x ${height}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
