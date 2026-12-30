// Rebuilds the home page's hero from Blender: stills, plates, environment map,
// the live model and its camera data, then measures them against the budgets
// in docs/HOME.md and makes a contact sheet for approval.
//
// Run: npm run hero              render everything (about an hour on this Mac)
//      npm run hero -- encode    publish and measure what is already rendered
//      npm run hero -- --samples 64 --scale 50   a quicker, smaller render
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";

const BLENDER =
  process.env.BLENDER ?? "/Applications/Blender.app/Contents/MacOS/Blender";
const RAW = "blender/renders/hero";
const IMAGES = "public/images/home/hero";
const MODELS = "public/models/hero";
const DATA = "src/features/home/generated/hero.json";
const SHEET = "blender/renders/hero-contact.jpg";
const SHAPES = ["landscape", "portrait"] as const;
type Shape = (typeof SHAPES)[number];

const args = process.argv.slice(2);
const encodeOnly = args[0] === "encode";

const kb = (bytes: number) => Math.round(bytes / 1024);
const size = async (path: string) => (await stat(path)).size;

if (!encodeOnly) {
  execFileSync(
    BLENDER,
    [
      "--background",
      "--python-exit-code",
      "1",
      "--python",
      "blender/scripts/build_hero.py",
      "--",
      RAW,
      ...args,
    ],
    { stdio: ["ignore", "inherit", "inherit"] },
  );
}

await mkdir(IMAGES, { recursive: true });
await mkdir(MODELS, { recursive: true });
await mkdir(join(DATA, ".."), { recursive: true });

// Stills are the first image of the page; plates sit behind the live scene.
const images: Record<string, Record<Shape, { avif: number; webp: number }>> = {
  still: {} as never,
  plate: {} as never,
};
for (const kind of ["still", "plate"] as const) {
  for (const shape of SHAPES) {
    const source = join(RAW, `${kind}-${shape}.png`);
    const name = kind === "still" ? shape : `plate-${shape}`;
    const avif = join(IMAGES, `${name}.avif`);
    const webp = join(IMAGES, `${name}.webp`);
    await sharp(source).avif({ quality: 64, effort: 6 }).toFile(avif);
    await sharp(source).webp({ quality: 84, effort: 6 }).toFile(webp);
    images[kind][shape] = { avif: await size(avif), webp: await size(webp) };
  }
}

await copyFile(join(RAW, "env.hdr"), join(MODELS, "env.hdr"));

// Keep every named node: the page finds the leaf and products by name.
const glb = join(MODELS, "hero.glb");
execFileSync(
  "npx",
  [
    "gltf-transform",
    "optimize",
    join(RAW, "hero.glb"),
    glb,
    ...["--compress", "meshopt"],
    ...["--texture-compress", "webp"],
    // The products float at a third of their showroom size on screen.
    ...["--texture-size", "1024"],
    ...["--flatten", "false"],
    ...["--join", "false"],
    ...["--instance", "false"],
    ...["--palette", "false"],
    ...["--simplify", "false"],
  ],
  { stdio: ["ignore", "ignore", "inherit"] },
);

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const document = await io.read(glb);
let triangles = 0;
for (const mesh of document.getRoot().listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
    triangles += (primitive.getIndices()?.getCount() ?? 0) / 3;
  }
}
const nodes = document
  .getRoot()
  .listNodes()
  .map((node) => node.getName())
  .filter((name) => /^(hero|product)__[a-z-]+$/.test(name));

const measured = {
  glbBytes: await size(glb),
  envBytes: await size(join(MODELS, "env.hdr")),
  triangles,
  images,
};
const scene = JSON.parse(await readFile(join(RAW, "hero.json"), "utf8"));
await writeFile(
  DATA,
  JSON.stringify({ ...scene, nodes, measured }, null, 2) + "\n",
);
// In the repository's own style, so the format check passes.
execFileSync("npx", ["prettier", "--write", DATA], { stdio: "ignore" });

// --------------------------------------------------------------- report

const portraitStill = images.still.portrait.avif;
const live = measured.glbBytes + measured.envBytes + images.plate.portrait.avif;
console.table([
  {
    measure: "Portrait still (first image on a phone)",
    measured: `${kb(portraitStill)} KB AVIF, ${kb(images.still.portrait.webp)} KB WebP`,
    budget: "part of 600 KB first download",
  },
  {
    measure: "Landscape still",
    measured: `${kb(images.still.landscape.avif)} KB AVIF, ${kb(images.still.landscape.webp)} KB WebP`,
    budget: "desktop",
  },
  {
    measure: "Live hero files on a phone: model, map, plate",
    measured: `${kb(live)} KB (${kb(measured.glbBytes)} + ${kb(measured.envBytes)} + ${kb(images.plate.portrait.avif)})`,
    budget: "1 MB with the 3D code",
  },
  {
    measure: "Triangles",
    measured: triangles.toLocaleString("en-US"),
    budget: "150,000",
  },
]);
console.log("Nodes:", nodes.join(", "));

// --------------------------------------------------------- contact sheet

/** A screen of the given size, filled as the page will fill it. */
async function screen(
  shape: Shape,
  width: number,
  height: number,
  text: { left: number; top: number; width: number; height: number },
) {
  const source = join(RAW, `still-${shape}.png`);
  const frame = await sharp(source)
    .resize(width, height, {
      fit: "cover",
      // Landscape keeps its right edge, portrait its bottom: the text side crops.
      position: shape === "landscape" ? "right" : "bottom",
    })
    .toBuffer();
  const block = Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect x="${text.left}" y="${text.top}" width="${text.width}" height="${text.height}"
        rx="16" fill="#1F3A1B" fill-opacity="0.08" stroke="#1F3A1B" stroke-opacity="0.35"
        stroke-dasharray="10 8"/>
      <text x="${text.left + 24}" y="${text.top + 48}" font-family="Helvetica" font-size="26"
        fill="#1F3A1B" fill-opacity="0.7">Headline, line and buttons</text>
    </svg>`,
  );
  return sharp(frame)
    .composite([{ input: block, top: 0, left: 0 }])
    .png()
    .toBuffer();
}

const desktop = await screen("landscape", 1440, 900, {
  left: 96,
  top: 220,
  width: 560,
  height: 420,
});
const phone = await screen("portrait", 390 * 2, 844 * 2, {
  left: 40,
  top: 180,
  width: 700,
  height: 620,
});
const gap = 40;
const sheetWidth = 1440 + gap + 390 + gap * 2;
const label = (text: string) =>
  Buffer.from(
    `<svg width="${sheetWidth}" height="60" xmlns="http://www.w3.org/2000/svg">
      <text x="${gap}" y="40" font-family="Helvetica" font-size="26" fill="#1F3A1B">${text}</text>
    </svg>`,
  );
const plates = await Promise.all(
  SHAPES.map((shape) =>
    sharp(join(RAW, `plate-${shape}.png`))
      .resize(shape === "landscape" ? 640 : 202)
      .toBuffer(),
  ),
);
await sharp({
  create: {
    width: sheetWidth,
    height: 60 + 900 + gap + 60 + 360 + gap,
    channels: 3,
    background: "#FAFCFA",
  },
})
  .composite([
    {
      input: label(
        "Desktop 1440 × 900 and phone 390 × 844, as the page fills them",
      ),
      top: 0,
      left: 0,
    },
    { input: desktop, top: 60, left: gap },
    {
      input: await sharp(phone).resize(390, 844).toBuffer(),
      top: 60,
      left: gap + 1440 + gap,
    },
    {
      input: label(
        "Plates: what the live scene draws the leaf and products over",
      ),
      top: 60 + 900 + gap,
      left: 0,
    },
    { input: plates[0]!, top: 60 + 900 + gap + 60, left: gap },
    { input: plates[1]!, top: 60 + 900 + gap + 60, left: gap + 640 + gap },
  ])
  .jpeg({ quality: 86 })
  .toFile(SHEET);
console.log("Contact sheet:", SHEET);

// The home page's share card is made from the landscape still.
execFileSync("npx", ["tsx", "scripts/build-share-image.mts"], {
  stdio: ["ignore", "inherit", "inherit"],
});
