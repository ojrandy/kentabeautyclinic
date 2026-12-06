// Builds the flagship showroom in Blender and renders it into blender/renders.
// Run: npm run showroom -- plan                  labelled top view of the floor plan
//      npm run showroom -- previews [view ...]   quick stills of every view, both shapes
//      npm run showroom -- clip <hall> [shape]   a fly-in clip, encoded to H.264
//      npm run showroom -- save                  the scene as a .blend, to open by hand
// Options pass through to Blender: --samples N, --scale P, --frames N.
// Nothing here writes to public/. Prompt 2.3 adds the final renders and encoding.
import { spawnSync } from "node:child_process";
import { readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import ffmpeg from "ffmpeg-static";
import sharp from "sharp";

const BLENDER =
  process.env.BLENDER ?? "/Applications/Blender.app/Contents/MacOS/Blender";
const RENDERS = "blender/renders";
const [command = "previews", ...rest] = process.argv.slice(2);

// Tour order and names, as in docs/SHOWROOM_3D.md. Centres are metres on the plan.
const HALLS = [
  { key: "entrance", name: "1 Entrance", centre: [0, -8.5] },
  { key: "face-care", name: "2 Face care gallery", centre: [-9.5, -8] },
  { key: "body-care", name: "3 Body care hall", centre: [-9.5, 1] },
  { key: "soap-bar", name: "4 Soap and scrub bar", centre: [-9.5, 9] },
  { key: "glow-oil", name: "5 Glow oil room", centre: [0, 10] },
  { key: "routine-table", name: "6 Routine table", centre: [0, 1.5] },
  { key: "treatments", name: "7 Treatment suite", centre: [9.5, 8.5] },
  { key: "lounge", name: "8 Consultation lounge", centre: [9.5, -0.5] },
  { key: "counter", name: "9 Counter", centre: [9.5, -9] },
] as const;

function run(file: string, args: string[], show: RegExp) {
  const result = spawnSync(file, args, {
    encoding: "utf8",
    maxBuffer: 1 << 28,
  });
  for (const line of `${result.stdout}\n${result.stderr}`.split("\n")) {
    if (show.test(line)) console.log(line);
  }
  if (result.status !== 0) {
    console.error(result.stderr.slice(-4000));
    throw new Error(`${file} failed`);
  }
}

function blender(args: string[]) {
  run(
    BLENDER,
    [
      "--background",
      "--factory-startup",
      "--python-exit-code",
      "1",
      "--python",
      "blender/scripts/build_showroom.py",
      "--",
      ...args,
    ],
    /Built|PREVIEW|CLIP|Error|Traceback/,
  );
}

/** Numbers, names and the tour route over the orthographic top view. */
async function labelPlan() {
  const raw = join(RENDERS, "showroom-plan-raw.png");
  const { width = 1500, height = 1300 } = await sharp(raw).metadata();
  // The plan camera shows 32 m across the image, centred on the building.
  const scale = width / 32;
  const at = ([x, y]: readonly [number, number]) =>
    [width / 2 + x * scale, height / 2 - y * scale] as const;
  const route = HALLS.map((hall) => at(hall.centre).join(",")).join(" ");
  const labels = HALLS.map((hall) => {
    const [x, y] = at(hall.centre);
    const [number, ...words] = hall.name.split(" ");
    return `
      <circle cx="${x}" cy="${y}" r="24" fill="#16301f"/>
      <text x="${x}" y="${y + 9}" text-anchor="middle" font-size="26" font-weight="700" fill="#adf802">${number}</text>
      <rect x="${x - 150}" y="${y + 32}" width="300" height="40" rx="20" fill="#ffffff" fill-opacity="0.88"/>
      <text x="${x}" y="${y + 60}" text-anchor="middle" font-size="24" fill="#16301f">${words.join(" ")}</text>`;
  }).join("");
  const [ex, ey] = at([0, -13.6]);
  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica, Arial, sans-serif">
    <defs><marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
      <path d="M0 0L10 5L0 10z" fill="#3d9a45"/></marker></defs>
    <polyline points="${route}" fill="none" stroke="#3d9a45" stroke-width="6" stroke-dasharray="14 12"
      stroke-linejoin="round" marker-mid="url(#arrow)" marker-end="url(#arrow)" opacity="0.9"/>
    ${labels}
    <text x="${ex}" y="${ey + 8}" text-anchor="middle" font-size="24" font-weight="700" fill="#16301f">Street entrance</text>
  </svg>`;
  await sharp(raw)
    .extend({ bottom: 40, background: "#cfc8bd" })
    .composite([{ input: Buffer.from(overlay), top: 0, left: 0 }])
    .jpeg({ quality: 88 })
    .toFile(join(RENDERS, "showroom-plan.jpg"));
  console.log(`Plan: ${join(RENDERS, "showroom-plan.jpg")}`);
}

/** One sheet per shape, every view in tour order, for the client's review. */
async function contactSheets() {
  const folder = join(RENDERS, "previews");
  const files = new Set(await readdir(folder));
  const views = [
    "showroom-closed",
    "showroom-open",
    ...HALLS.map((h) => h.key),
  ];
  for (const [shape, columns, tile] of [
    ["landscape", 3, [640, 360]],
    ["portrait", 6, [270, 480]],
  ] as const) {
    const present = views.filter((view) => files.has(`${view}.${shape}.png`));
    if (!present.length) continue;
    const [w, h] = tile;
    const gap = 8;
    const caption = 30;
    const rows = Math.ceil(present.length / columns);
    const parts = await Promise.all(
      present.map(async (view, index) => {
        const image = await sharp(join(folder, `${view}.${shape}.png`))
          .resize(w, h)
          .toBuffer();
        const label = Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${caption}"><text x="4" y="21" font-family="Helvetica, Arial" font-size="18" fill="#16301f">${view}</text></svg>`,
        );
        const left = gap + (index % columns) * (w + gap);
        const top = gap + Math.floor(index / columns) * (h + caption + gap);
        return [
          { input: image, left, top },
          { input: label, left, top: top + h },
        ];
      }),
    );
    const out = join(RENDERS, `showroom-previews.${shape}.jpg`);
    await sharp({
      create: {
        width: gap + columns * (w + gap),
        height: gap + rows * (h + caption + gap),
        channels: 3,
        background: "#f4f1ec",
      },
    })
      .composite(parts.flat())
      .jpeg({ quality: 86 })
      .toFile(out);
    console.log(`Sheet: ${out}`);
  }
}

/** H.264, index at the start, no audio, so it autoplays inline on phones. */
async function encode(hall: string, shapes: string[]) {
  if (!ffmpeg) throw new Error("ffmpeg-static has no binary for this system");
  const rows = [];
  for (const shape of shapes) {
    const name = `showroom--${hall}.${shape}`;
    const frames = join(RENDERS, "clips", name);
    const sizes: [string, string][] =
      shape === "portrait"
        ? [
            ["1080", "1080:1920"],
            ["720", "720:1280"],
          ]
        : [
            ["1080", "1920:1080"],
            ["720", "1280:720"],
          ];
    for (const [label, size] of sizes) {
      const out = join(RENDERS, "clips", `${name}.${label}.mp4`);
      run(
        ffmpeg,
        [
          "-y",
          "-loglevel",
          "error",
          "-framerate",
          "30",
          "-i",
          join(frames, "%04d.png"),
          "-vf",
          `scale=${size}:flags=lanczos`,
          "-c:v",
          "libx264",
          "-preset",
          "slow",
          "-crf",
          "24",
          "-pix_fmt",
          "yuv420p",
          "-movflags",
          "+faststart",
          "-an",
          out,
        ],
        /error/i,
      );
      rows.push({
        clip: `${name}.${label}`,
        KB: Math.round((await stat(out)).size / 1024),
      });
    }
    // The poster is the first frame, which is also the showroom view.
    const poster = join(RENDERS, "clips", `${name}.poster.webp`);
    await sharp(join(frames, "0001.png")).webp({ quality: 80 }).toFile(poster);
    rows.push({
      clip: `${name}.poster`,
      KB: Math.round((await stat(poster)).size / 1024),
    });
  }
  console.table(rows);
}

run("npx", ["tsx", "scripts/build-showroom-art.mts"], /error/i);

if (command === "plan") {
  blender(["plan", ...rest]);
  await labelPlan();
  await rm(join(RENDERS, "showroom-plan-raw.png"));
} else if (command === "previews") {
  blender(["previews", ...rest]);
  await contactSheets();
} else if (command === "clip") {
  const [hall, ...options] = rest;
  if (!hall) throw new Error("Name a hall, for example: clip entrance");
  const shapes = options.filter((value) =>
    ["landscape", "portrait"].includes(value),
  );
  blender(["clip", hall, ...options]);
  await encode(hall, shapes.length ? shapes : ["landscape", "portrait"]);
} else if (command === "save") {
  blender(["save"]);
} else if (command === "sheets") {
  await contactSheets();
} else {
  throw new Error(`Unknown command ${command}`);
}
