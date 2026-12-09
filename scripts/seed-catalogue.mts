// Loads the launch catalogue into the linked Supabase project.
// Run: npm run seed                  images, then the catalogue (asks first)
//      npm run seed -- --yes         the same without the question
//      npm run seed -- images <dir>  only write the images to <dir>, to look at
//      npm run seed -- sql           only print the SQL
//      npm run seed -- table         compare every price with the price list
//
// It only adds: images already in storage and rows already in the database are
// left as they are, so it is safe to run again. See supabase/seed/README.md.
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { products, sets, type SeedImage } from "../supabase/seed/catalogue";
import { readPriceList } from "../supabase/seed/price-list";
import { catalogueSql, imagePath } from "../supabase/seed/sql";

const PHOTOS = "brand/photos";
const BUCKET = "product-images";
// Portrait 4:5, the shape of the shop's product cards.
const WIDTH = 1200;
const HEIGHT = 1500;

const [mode, ...rest] = process.argv.slice(2);

/** A clean, upright copy on the photo's own background. The original is only read. */
async function render(image: SeedImage): Promise<Buffer> {
  const upright = await sharp(join(PHOTOS, image.source)).rotate().toBuffer();
  const cropped = image.crop
    ? await sharp(upright).extract(image.crop).toBuffer()
    : upright;
  // The photos are not 4:5, and cutting them would cut the products. The
  // space around is filled with the same photo, blurred, because a flat colour
  // showed as bands where the studio backdrop is uneven.
  const backdrop = await sharp(cropped)
    .resize(WIDTH / 100, HEIGHT / 100, { fit: "cover" })
    .blur(1)
    .resize(WIDTH, HEIGHT)
    .toBuffer();
  const photo = await sharp(cropped)
    .resize(WIDTH, HEIGHT, { fit: "inside" })
    .toBuffer();
  return sharp(backdrop)
    .composite([{ input: photo, gravity: "center" }])
    .webp({ quality: 82, effort: 6 })
    .toBuffer();
}

const allImages = () =>
  products.flatMap((product) =>
    (product.images ?? []).map((image, index) => ({
      path: imagePath(product.slug, index),
      image,
    })),
  );

async function writeImages(directory: string) {
  for (const { path, image } of allImages()) {
    const file = join(directory, path);
    await mkdir(dirname(file), { recursive: true });
    const data = await render(image);
    await writeFile(file, data);
    console.log(`${path}  ${(data.length / 1024).toFixed(0)} KB`);
  }
}

async function uploadImages() {
  process.loadEnvFile(".env.local");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error(
      "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local",
    );
  }
  const storage = createClient(url, key, {
    auth: { persistSession: false },
  }).storage.from(BUCKET);

  for (const { path, image } of allImages()) {
    const folder = dirname(path);
    const existing = await withRetry(() => storage.list(folder));
    if (existing.some((file) => `${folder}/${file.name}` === path)) {
      console.log(`kept      ${path}`);
      continue;
    }
    const data = await render(image);
    await withRetry(() =>
      storage.upload(path, data, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      }),
    );
    console.log(`uploaded  ${path}`);
  }
}

// Storage sometimes drops a connection; each step is safe to repeat.
async function withRetry<T>(
  step: () => Promise<{ data: T | null; error: Error | null }>,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      const { data, error } = await step();
      if (error) throw error;
      if (data === null) throw new Error("Storage returned nothing");
      return data;
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }
}

async function runSql(confirm: boolean) {
  const directory = await mkdtemp(join(tmpdir(), "kenta-seed-"));
  try {
    const file = join(directory, "catalogue.sql");
    await writeFile(file, catalogueSql());
    execFileSync(
      "npx",
      [
        "--no-install",
        "supabase",
        "db",
        "query",
        "--remote",
        "--file",
        file,
        ...(confirm ? ["--yes"] : []),
      ],
      { stdio: "inherit" },
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function priceTable() {
  const list = readPriceList();
  const rows = [
    "| Price list | Seeded as | Size | List | Seeded | Match |",
    "|---|---|---|---:|---:|---|",
  ];
  const format = (n: number | null | undefined) =>
    n == null ? "none" : n.toLocaleString("en-US");
  for (const product of products) {
    for (const variant of product.variants) {
      const listed = variant.priceListName
        ? list.products.get(variant.priceListName)
        : undefined;
      rows.push(
        `| ${variant.priceListName ?? "not listed"} | ${product.name.en}${product.status === "draft" ? " (draft)" : ""} | ${variant.size.en} | ${format(listed)} | ${format(variant.priceXaf)} | ${listed === variant.priceXaf || (listed === undefined && variant.priceXaf === null) ? "yes" : "NO"} |`,
      );
    }
  }
  for (const set of sets) {
    const listed = list.sets.find((s) => s.name === set.name.en);
    const sum = set.items.reduce((total, item) => {
      const variant = products
        .find((p) => p.slug === item.product)
        ?.variants.find((v) => v.key === item.variant);
      return total + (variant?.priceXaf ?? Number.NaN);
    }, 0);
    rows.push(
      `| ${listed?.name ?? "not listed"} | ${set.name.en} (${set.items.length} items, sum ${format(sum)}) | set | ${format(listed?.priceXaf)} | ${format(set.priceXaf)} | ${listed?.priceXaf === set.priceXaf && sum === set.priceXaf ? "yes" : "NO"} |`,
    );
  }
  console.log(rows.join("\n"));
}

switch (mode) {
  case "images":
    await writeImages(
      rest[0] ?? (await mkdtemp(join(tmpdir(), "kenta-images-"))),
    );
    break;
  case "sql":
    console.log(catalogueSql());
    break;
  case "table":
    priceTable();
    break;
  case undefined:
  case "--yes":
    await uploadImages();
    await runSql(mode === "--yes");
    break;
  default:
    throw new Error(`Unknown mode: ${mode}`);
}
