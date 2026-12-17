// Builds the default share image (Open Graph and X cards) from the showroom
// entrance render, with the logo on a forest band.
// Run: npm run share-image
import { mkdir, readFile } from "node:fs/promises";
import sharp from "sharp";

const RENDER = "public/showroom/entrance/landscape.webp";
const LOGO = "public/images/logo/logo-on-dark.svg";
const OUT = "public/images/share/showroom.jpg";
const WIDTH = 1200;
const HEIGHT = 630;
const BAND = 150;

await mkdir("public/images/share", { recursive: true });

// The render is 16:9; 1200 × 630 is a little wider, so trim top and bottom.
const photo = await sharp(RENDER)
  .resize(WIDTH, HEIGHT, { fit: "cover", position: "centre" })
  .toBuffer();

// Forest (#1f3a1b) fading in under the logo, as the tour text does.
const band = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1f3a1b" stop-opacity="0"/>
      <stop offset="0.45" stop-color="#1f3a1b" stop-opacity="0.85"/>
      <stop offset="1" stop-color="#1f3a1b" stop-opacity="0.95"/>
    </linearGradient>
  </defs>
  <rect y="${HEIGHT - BAND - 70}" width="${WIDTH}" height="${BAND + 70}" fill="url(#fade)"/>
  <rect y="${HEIGHT - 4}" width="${WIDTH}" height="4" fill="#c9a227"/>
</svg>`);

const logo = await sharp(await readFile(LOGO), { density: 300 })
  .resize({ height: 104 })
  .png()
  .toBuffer();

await sharp(photo)
  .composite([
    { input: band, top: 0, left: 0 },
    { input: logo, top: HEIGHT - 104 - 26, left: 48 },
  ])
  .jpeg({ quality: 82, mozjpeg: true })
  .toFile(OUT);

console.log(`Wrote ${OUT}`);
