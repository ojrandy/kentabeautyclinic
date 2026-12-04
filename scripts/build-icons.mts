// Builds the favicon and app icons from the traced symbol.
// Run: npx tsx scripts/build-icons.mts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const FOREST = "#1f3a1b";
const symbol = await readFile("public/images/logo/symbol.svg", "utf8");
const path = symbol.match(/<path[^>]*\/>/)?.[0];
const viewBox = symbol.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
if (!path || !viewBox) throw new Error("symbol.svg has an unexpected shape");
const [width, height] = [Number(viewBox[1]), Number(viewBox[2])];

// The outline alone, filled behind the symbol so the face shows on any tab colour.
const outline = path.match(/ d="(M[^Z]+Z)/)?.[1];
if (!outline) throw new Error("symbol.svg has no outline path");

function square(size: number, scale: number, background?: string) {
  const unit = (size * scale) / Math.max(width, height);
  const x = (size - width * unit) / 2;
  const y = (size - height * unit) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" fill-rule="evenodd">${
    background
      ? `<rect width="${size}" height="${size}" fill="${background}"/>`
      : ""
  }<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${unit.toFixed(4)})"><path fill="${FOREST}" d="${outline}"/>${path}</g></svg>\n`;
}

const png = (svg: string, size: number) =>
  sharp(Buffer.from(svg), { density: 300 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();

// An ICO is a small directory followed by ordinary PNG files.
function ico(images: { size: number; data: Buffer }[]) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const entry = 6 + 16 * index;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map(({ data }) => data)]);
}

const tab = square(128, 1);
const tile = square(512, 0.72, FOREST);
// Android crops maskable icons to a circle 80% wide.
const maskable = square(512, 0.56, FOREST);

await mkdir("public/images/icons", { recursive: true });
await writeFile("src/app/icon.svg", tab);
await writeFile(
  "src/app/favicon.ico",
  ico(
    await Promise.all(
      [16, 32, 48].map(async (size) => ({ size, data: await png(tab, size) })),
    ),
  ),
);
await writeFile("src/app/apple-icon.png", await png(tile, 180));
await writeFile("public/images/icons/icon-192.png", await png(tile, 192));
await writeFile("public/images/icons/icon-512.png", await png(tile, 512));
await writeFile(
  "public/images/icons/icon-maskable-512.png",
  await png(maskable, 512),
);
