// Builds the live 3D showroom walk (docs/SHOWROOM_3D.md, "Showroom walk").
//
//   npm run walk           compress what Blender exported and make the stock models
//   npm run walk -- bake [--resume]   bake the room's light in Blender first (hours;
//                                     --resume keeps halls already baked)
//
// In:  blender/renders/walk/room.glb and stock.json, written by
//      `build_showroom.py -- walk`; public/models/products/*.glb for the stock.
// Out: public/models/showroom/walk/room.glb, stock.glb and stock.json.
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { Document, NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
} from "@gltf-transform/extensions";
import {
  dedup,
  mergeDocuments,
  prune,
  simplify,
  textureCompress,
  unpartition,
  weld,
} from "@gltf-transform/functions";
import {
  MeshoptDecoder,
  MeshoptEncoder,
  MeshoptSimplifier,
} from "meshoptimizer";
import sharp from "sharp";

const BLENDER =
  process.env.BLENDER ?? "/Applications/Blender.app/Contents/MacOS/Blender";
const RAW = "blender/renders/walk";
const PRODUCTS = "public/models/products";
const OUT = "public/models/showroom/walk";
/** Far copies keep about this share of the shelf model's triangles. */
const FAR_RATIO = 0.12;
/** And stray at most this far from its shape, as a share of the model's size. */
const FAR_ERROR = 0.02;

const run = (command: string, args: string[]) =>
  execFileSync(command, args, { stdio: ["ignore", "inherit", "inherit"] });

if (process.argv[2] === "bake") {
  run(BLENDER, [
    "--background",
    "--python",
    "blender/scripts/build_showroom.py",
    "--",
    "walk",
    "--samples",
    "32",
    ...process.argv.slice(3),
  ]);
}

await mkdir(OUT, { recursive: true });
await Promise.all([
  MeshoptDecoder.ready,
  MeshoptEncoder.ready,
  MeshoptSimplifier.ready,
]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.decoder": MeshoptDecoder,
    "meshopt.encoder": MeshoptEncoder,
  });

// The room: names and extras are kept, because the walk finds floors and
// halls by them.
// A 3-pixel median takes out the single bright specks a short bake leaves,
// and keeps the edges of shadows.
const room = await io.read(join(RAW, "room.glb"));
for (const texture of room.getRoot().listTextures()) {
  const image = texture.getImage();
  if (!image) continue;
  texture.setImage(await sharp(image).median(3).png().toBuffer());
}
const smoothed = join(RAW, "room-smoothed.glb");
await io.write(smoothed, room);
run("npx", [
  "gltf-transform",
  "optimize",
  smoothed,
  join(OUT, "room.glb"),
  ...["--compress", "meshopt"],
  ...["--texture-compress", "webp"],
  ...["--texture-size", "4096"],
  ...["--flatten", "false"],
  ...["--join", "false"],
  ...["--instance", "false"],
  ...["--palette", "false"],
  ...["--simplify", "false"],
]);

// The stock: each product's shelf model as it is for copies close by, and a
// simplified one for the thousands further away.
async function shelfModel(file: string, detail: "near" | "far") {
  const document = await io.read(join(PRODUCTS, file));
  const key = file.replace(/\.glb$/, "");
  const root = document.getRoot();
  const shelf = root
    .listNodes()
    .find((node) => node.getName() === `product__${key}__shelf`);
  if (!shelf) throw new Error(`No shelf model in ${file}`);
  const scene = root.listScenes()[0];
  for (const child of scene.listChildren()) {
    if (child !== shelf) child.dispose();
  }
  shelf.setName(`walk__${key}__${detail}`);
  shelf.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]);
  if (detail === "far") {
    await document.transform(
      weld(),
      simplify({
        simplifier: MeshoptSimplifier,
        ratio: FAR_RATIO,
        error: FAR_ERROR,
      }),
    );
  }
  await document.transform(prune());
  return document;
}

const stock = new Document();
for (const file of (await readdir(PRODUCTS))
  .filter((name) => name.endsWith(".glb"))
  .sort()) {
  for (const detail of ["near", "far"] as const) {
    mergeDocuments(stock, await shelfModel(file, detail));
  }
}
const scenes = stock.getRoot().listScenes();
for (const scene of scenes.slice(1)) {
  for (const child of scene.listChildren()) scenes[0].addChild(child);
  scene.dispose();
}
await stock.transform(
  unpartition(),
  dedup(),
  prune(),
  textureCompress({ encoder: sharp, targetFormat: "webp", resize: [512, 512] }),
);
stock
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(join(OUT, "stock.glb"), stock);

await copyFile(join(RAW, "stock.json"), join(OUT, "stock.json"));

let total = 0;
for (const file of ["room.glb", "stock.glb", "stock.json"]) {
  const { size } = await stat(join(OUT, file));
  total += size;
  console.log(`${file.padEnd(12)} ${(size / 1e6).toFixed(2)} MB`);
}
console.log(`walk total   ${(total / 1e6).toFixed(2)} MB`);
