// Rebuilds the product models: labels, Blender export, compression, report.
// Run: npm run models            every product
//      npm run models -- <slug>  one product
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

const BLENDER =
  process.env.BLENDER ?? "/Applications/Blender.app/Contents/MacOS/Blender";
const OUT = "public/models/products";
const slug = process.argv[2];
const only = slug ? [slug] : [];

const run = (command: string, args: string[]) =>
  execFileSync(command, args, { stdio: ["ignore", "ignore", "inherit"] });

const raw = await mkdtemp(join(tmpdir(), "kenta-models-"));
try {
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

  await mkdir(OUT, { recursive: true });
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder });

  const report = [];
  for (const file of (await readdir(raw)).sort()) {
    const target = join(OUT, file);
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
      if (!node.getName().startsWith("product__")) continue;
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
