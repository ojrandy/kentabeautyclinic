// Rebuilds the 3D files: labels, Blender export, compression, report.
// Run: npm run models            every product and the shelf
//      npm run models -- <slug>  one product
//      npm run models -- shelf   the shelf, wall and floor (bakes for a few minutes)
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";

const BLENDER =
  process.env.BLENDER ?? "/Applications/Blender.app/Contents/MacOS/Blender";
const OUT = "public/models/products";
const SHOWROOM = "public/models/showroom";
const STILLS = "public/images/products";
const slug = process.argv[2];
const shelf = !slug || slug === "shelf";
const products = slug !== "shelf";
const only = slug && products ? [slug] : [];

const run = (command: string, args: string[]) =>
  execFileSync(command, args, { stdio: ["ignore", "ignore", "inherit"] });

const raw = await mkdtemp(join(tmpdir(), "kenta-models-"));
try {
  if (shelf) {
    console.log("Lifting the marble print and baking the shelf");
    run("npx", ["tsx", "scripts/build-marble.mts"]);
    run(BLENDER, [
      "--background",
      "--python-exit-code",
      "1",
      "--python",
      "blender/scripts/build_shelf.py",
      "--",
      join(raw, "shelf.glb"),
      "2048",
      "96",
    ]);
  }

  if (products) {
    console.log("Drawing labels");
    run("npx", ["tsx", "scripts/build-labels.mts", ...only]);

    console.log("Building in Blender");
    run(BLENDER, [
      "--background",
      "--python-exit-code",
      "1",
      "--python",
      "blender/scripts/build_products.py",
      "--",
      raw,
      ...only,
    ]);
  }

  if (products) {
    console.log("Rendering stills for the view without 3D");
    await mkdir(STILLS, { recursive: true });
    const slugs = only.length
      ? only
      : (await readdir(raw))
          .filter((file) => file !== "shelf.glb")
          .map((file) => basename(file, ".glb"));
    for (const each of slugs) {
      const png = join(raw, `${each}.png`);
      run(BLENDER, [
        "--background",
        "--python-exit-code",
        "1",
        "--python",
        "blender/scripts/render_product.py",
        "--",
        each,
        "96",
        "still",
        png,
      ]);
      await sharp(png)
        .trim()
        .webp({ quality: 86, alphaQuality: 90 })
        .toFile(join(STILLS, `${each}.webp`));
      await rm(png);
    }
  }

  await mkdir(OUT, { recursive: true });
  await mkdir(SHOWROOM, { recursive: true });
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder });

  const report = [];
  for (const file of (await readdir(raw))
    .filter((name) => name.endsWith(".glb"))
    .sort()) {
    const target = join(file === "shelf.glb" ? SHOWROOM : OUT, file);
    // Keep every named part: the showroom finds nodes and materials by name.
    run("npx", [
      "gltf-transform",
      "optimize",
      join(raw, file),
      target,
      ...["--compress", "meshopt"],
      ...["--texture-compress", "webp"],
      ...["--texture-size", "2048"],
      ...["--flatten", "false"],
      ...["--join", "false"],
      ...["--instance", "false"],
      ...["--palette", "false"],
      ...["--simplify", "false"],
    ]);

    const document = await io.read(target);
    const triangles = { hero: 0, shelf: 0 };
    for (const node of document.getRoot().listNodes()) {
      if (!node.getName().includes("__")) continue;
      const detail = node.getName().endsWith("__shelf") ? "shelf" : "hero";
      node.traverse((part) => {
        for (const primitive of part.getMesh()?.listPrimitives() ?? []) {
          triangles[detail] += (primitive.getIndices()?.getCount() ?? 0) / 3;
        }
      });
    }
    report.push({
      product: basename(file, ".glb"),
      "raw KB": Math.round((await stat(join(raw, file))).size / 1024),
      "web KB": Math.round((await stat(target)).size / 1024),
      "hero triangles": triangles.hero,
      "shelf triangles": triangles.shelf,
    });
  }
  console.table(report);
} finally {
  await rm(raw, { recursive: true, force: true });
}
