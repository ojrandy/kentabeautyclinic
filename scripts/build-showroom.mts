// Builds the flagship showroom in Blender, renders it and prepares it for the website.
//
// Final output (docs/SHOWROOM_3D.md):
//   npm run showroom -- all [--resume]          every still, clip, mask, map and data file
//   npm run showroom -- hall <key> [--resume]   one hall: its still, map, fly-in and walks
//   npm run showroom -- encode                  encode and compress what is rendered, then measure
//   npm run showroom -- data                    cameras and tap areas only (no rendering)
//   npm run showroom -- stills|clips|masks|env [name ...]   one step, raw renders only
//
// Review:
//   npm run showroom -- plan                    labelled top view of the floor plan
//   npm run showroom -- previews [view ...]     quick stills of every view, both shapes
//   npm run showroom -- sheets                  contact sheets of the previews
//   npm run showroom -- save                    the scene as a .blend, to open by hand
//
// Options pass through to Blender: --samples N, --scale P, --frames N, --exposure EV,
// --resume (keep frames already rendered, to pick up a stopped run).
// Raw renders stay in blender/renders. Only compressed files go to public/showroom,
// and the JSON to src/features/showroom/generated.
import { spawn, spawnSync } from "node:child_process";
import {
  copyFile,
  mkdir,
  readdir,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import ffmpeg from "ffmpeg-static";
import sharp from "sharp";

const BLENDER =
  process.env.BLENDER ?? "/Applications/Blender.app/Contents/MacOS/Blender";
const RENDERS = "blender/renders";
const FINAL = join(RENDERS, "final");
const PUBLIC = "public/showroom";
const GENERATED = "src/features/showroom/generated";
const SHAPES = ["landscape", "portrait"] as const;
type Shape = (typeof SHAPES)[number];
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
const HALL_KEYS: string[] = HALLS.map((hall) => hall.key);
const VIEWS = ["showroom-closed", "showroom-open", ...HALL_KEYS];

type Clip = { name: string; from: string; to: string };

/** The rendered clips, as in kenta/showroom.py: the roof lift, a fly-in to
 *  every hall, and a walk between each pair of halls next in the tour. Each is
 *  also encoded in reverse, for going back. */
const CLIPS: Clip[] = [
  ["showroom-closed", "showroom-open"],
  ...HALL_KEYS.map((key) => ["showroom-open", key]),
  ...HALL_KEYS.slice(1).map((key, index) => [HALL_KEYS[index], key]),
].map(([from, to]) => ({ name: `${from}--${to}`, from, to }));

// Frames at each end of a clip corrected towards the Cycles still it starts or
// ends on, so a clip leaves and lands on its still with no visible jump.
const BLEND = 4;

/** Runs a program and shows the lines worth seeing as they come. */
function run(file: string, args: string[], show: RegExp) {
  return new Promise<void>((done, fail) => {
    const child = spawn(file, args, { stdio: ["ignore", "pipe", "pipe"] });
    let tail = "";
    const read = (chunk: Buffer) => {
      const text = chunk.toString();
      tail = (tail + text).slice(-4000);
      for (const line of text.split("\n"))
        if (show.test(line)) console.log(line);
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    child.on("close", (code) => {
      if (code === 0) done();
      else {
        console.error(tail);
        fail(new Error(`${file} failed with ${code}`));
      }
    });
  });
}

function blender(args: string[]) {
  return run(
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
    /Built|PREVIEW|STILL|CLIP|MASKS|ENV|TAPS|DATA|FIT|Error|Traceback/,
  );
}

/** Frames in an encoded clip, counted by decoding it. */
function countFrames(file: string) {
  const result = spawnSync(
    ffmpeg!,
    ["-i", file, "-map", "0:v:0", "-f", "null", "-"],
    { encoding: "utf8" },
  );
  const found = [...result.stderr.matchAll(/frame=\s*(\d+)/g)].at(-1);
  return found ? Number(found[1]) : 0;
}

async function size(path: string) {
  return (await stat(path)).size;
}

const kb = (bytes: number) => Math.round(bytes / 1024);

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

/** One sheet per shape, every view in tour order, for review. */
async function contactSheets(folder: string, name: string) {
  const files = new Set(await readdir(folder));
  for (const [shape, columns, tile] of [
    ["landscape", 3, [640, 360]],
    ["portrait", 6, [270, 480]],
  ] as const) {
    const present = VIEWS.filter((view) => files.has(`${view}.${shape}.png`));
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
    const out = join(RENDERS, `${name}.${shape}.jpg`);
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

/** Middle frames of every clip side by side, to check the paths for walls. */
async function clipSheet(clips: Clip[]) {
  for (const shape of SHAPES) {
    const [w, h] = shape === "landscape" ? [320, 180] : [135, 240];
    const picks = [0.25, 0.5, 0.75];
    const rows = [];
    for (const clip of clips) {
      const folder = join(FINAL, "clips", `${clip.name}.${shape}`);
      if (!existsSync(folder)) continue;
      const frames = (await readdir(folder)).filter((f) => f.endsWith(".png"));
      if (!frames.length) continue;
      rows.push({ clip, folder, frames: frames.sort() });
    }
    if (!rows.length) continue;
    const label = 230;
    const parts = [];
    for (const [r, row] of rows.entries()) {
      parts.push({
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${label}" height="${h}"><text x="4" y="${h / 2}" font-family="Helvetica" font-size="13" fill="#16301f">${row.clip.name}</text></svg>`,
        ),
        left: 0,
        top: r * (h + 4),
      });
      for (const [c, pick] of picks.entries()) {
        const frame = row.frames[Math.floor(pick * (row.frames.length - 1))];
        parts.push({
          input: await sharp(join(row.folder, frame)).resize(w, h).toBuffer(),
          left: label + c * (w + 4),
          top: r * (h + 4),
        });
      }
    }
    const out = join(RENDERS, `showroom-clips.${shape}.jpg`);
    await sharp({
      create: {
        width: label + picks.length * (w + 4),
        height: rows.length * (h + 4),
        channels: 3,
        background: "#f4f1ec",
      },
    })
      .composite(parts)
      .jpeg({ quality: 82 })
      .toFile(out);
    console.log(`Sheet: ${out}`);
  }
}

function frameName(index: number) {
  return `${String(index).padStart(4, "0")}.png`;
}

/** H.264, index at the start, no audio, so it autoplays inline on phones. */
async function encodeClip(clip: Clip, shape: Shape) {
  if (!ffmpeg) throw new Error("ffmpeg-static has no binary for this system");
  const frames = join(FINAL, "clips", `${clip.name}.${shape}`);
  const stills = join(FINAL, "stills");
  const count = (await readdir(frames)).filter((f) =>
    /^\d{4}\.png$/.test(f),
  ).length;
  if (!count) throw new Error(`No frames in ${frames}`);
  const work = join(FINAL, "encode", `${clip.name}.${shape}`);
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  const raw = async (path: string) =>
    sharp(path).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // At each end, how far the EEVEE frame the clip starts or ends on is from
  // the Cycles still: added in full to that frame, fading over BLEND frames.
  // Only the difference moves, not the whole still, so nothing doubles while
  // the camera is still moving.
  const difference = async (still: string, frame: string) => {
    if (!existsSync(still)) return null;
    const [a, b] = await Promise.all([raw(still), raw(frame)]);
    const delta = new Int16Array(a.data.length);
    for (let i = 0; i < delta.length; i++) delta[i] = a.data[i] - b.data[i];
    return delta;
  };
  const deltas = {
    start: await difference(
      join(stills, `${clip.from}.${shape}.png`),
      join(frames, frameName(1)),
    ),
    end: await difference(
      join(stills, `${clip.to}.${shape}.png`),
      join(frames, frameName(count)),
    ),
  };
  for (let index = 1; index <= count; index++) {
    const source = join(frames, frameName(index));
    const target = join(work, frameName(index));
    const fromStart = index - 1;
    const fromEnd = count - index;
    const delta =
      fromStart < BLEND ? deltas.start : fromEnd < BLEND ? deltas.end : null;
    if (!delta) {
      await symlink(resolve(source), target);
      continue;
    }
    // 1 on the first and last frame, easing to 0 over BLEND frames.
    const linear = 1 - Math.min(fromStart, fromEnd) / BLEND;
    const weight = linear * linear * (3 - 2 * linear);
    const { data, info } = await raw(source);
    for (let i = 0; i < data.length; i++)
      data[i] = Math.max(0, Math.min(255, data[i] + delta[i] * weight));
    await sharp(data, { raw: info })
      .png({ compressionLevel: 1 })
      .toFile(target);
  }
  const out = join(PUBLIC, "clips");
  await mkdir(out, { recursive: true });
  const encode = async (file: string, reverse: boolean) => {
    await run(
      ffmpeg!,
      [
        "-y",
        "-loglevel",
        "error",
        "-framerate",
        "30",
        "-i",
        join(work, "%04d.png"),
        ...(reverse ? ["-vf", "reverse"] : []),
        "-c:v",
        "libx264",
        "-preset",
        "slow",
        "-crf",
        "24",
        "-profile:v",
        "high",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "-an",
        file,
      ],
      /error/i,
    );
    return size(file);
  };
  const forward = join(out, `${clip.from}--${clip.to}.${shape}.mp4`);
  const backward = join(out, `${clip.to}--${clip.from}.${shape}.mp4`);
  const bytes = [await encode(forward, false), await encode(backward, true)];
  await rm(work, { recursive: true, force: true });
  return { frames: count, bytes };
}

async function compressStill(view: string, shape: Shape) {
  const source = join(FINAL, "stills", `${view}.${shape}.png`);
  const folder = join(PUBLIC, view);
  await mkdir(folder, { recursive: true });
  const avif = join(folder, `${shape}.avif`);
  const webp = join(folder, `${shape}.webp`);
  await sharp(source).avif({ quality: 64, effort: 6 }).toFile(avif);
  await sharp(source).webp({ quality: 84, effort: 6 }).toFile(webp);
  return { avif: await size(avif), webp: await size(webp) };
}

/** White, with the hall in the alpha channel, for CSS mask-image. */
async function compressMask(hall: string, shape: Shape) {
  const source = join(FINAL, "masks", `${hall}.${shape}.png`);
  const folder = join(PUBLIC, "masks");
  await mkdir(folder, { recursive: true });
  const out = join(folder, `${hall}.${shape}.webp`);
  const { width = 0, height = 0 } = await sharp(source).metadata();
  const alpha = await sharp(source)
    .greyscale()
    // Half size is plenty for a soft glow, and a quarter of the bytes.
    .resize(Math.round(width / 2), Math.round(height / 2))
    .extractChannel(0)
    .raw()
    .toBuffer();
  await sharp({
    create: {
      width: Math.round(width / 2),
      height: Math.round(height / 2),
      channels: 3,
      background: "#ffffff",
    },
  })
    .joinChannel(alpha, {
      raw: {
        width: Math.round(width / 2),
        height: Math.round(height / 2),
        channels: 1,
      },
    })
    .webp({ lossless: true, effort: 6 })
    .toFile(out);
  return size(out);
}

async function copyEnv(hall: string) {
  const folder = join(PUBLIC, "env");
  await mkdir(folder, { recursive: true });
  const out = join(folder, `${hall}.hdr`);
  await copyFile(join(FINAL, "env", `${hall}.hdr`), out);
  return size(out);
}

type Media = {
  note: string;
  stills: Record<string, Record<Shape, { avif: number; webp: number }>>;
  masks: Record<string, Record<Shape, number>>;
  clips: Record<string, Record<Shape, { frames: number; bytes: number }>>;
  env: Record<string, number>;
};

/** Encodes and compresses everything rendered so far, and writes media.json
 *  with the size of every file. Clips are named from and to: each rendered
 *  clip gives a forward and a reverse file. */
async function encodeAll(only?: {
  clips: Clip[];
  views: string[];
  halls: string[];
}) {
  const media: Media = {
    note: "Written by npm run showroom. Sizes in bytes. Never edit by hand.",
    stills: {},
    masks: {},
    clips: {},
    env: {},
  };
  const has = (path: string) => existsSync(path);
  for (const view of only?.views ?? VIEWS) {
    for (const shape of SHAPES) {
      if (!has(join(FINAL, "stills", `${view}.${shape}.png`))) continue;
      (media.stills[view] ??= {} as Media["stills"][string])[shape] =
        await compressStill(view, shape);
    }
  }
  for (const hall of only?.halls ?? HALL_KEYS) {
    for (const shape of SHAPES) {
      if (!has(join(FINAL, "masks", `${hall}.${shape}.png`))) continue;
      (media.masks[hall] ??= {} as Media["masks"][string])[shape] =
        await compressMask(hall, shape);
    }
    if (has(join(FINAL, "env", `${hall}.hdr`)))
      media.env[hall] = await copyEnv(hall);
  }
  for (const clip of only?.clips ?? CLIPS) {
    for (const shape of SHAPES) {
      if (!has(join(FINAL, "clips", `${clip.name}.${shape}`))) continue;
      const { frames, bytes } = await encodeClip(clip, shape);
      const back = `${clip.to}--${clip.from}`;
      (media.clips[clip.name] ??= {} as Media["clips"][string])[shape] = {
        frames,
        bytes: bytes[0],
      };
      (media.clips[back] ??= {} as Media["clips"][string])[shape] = {
        frames,
        bytes: bytes[1],
      };
      console.log(
        `ENCODED ${clip.name} ${shape}: ${kb(bytes[0])} KB, reverse ${kb(bytes[1])} KB`,
      );
    }
  }
  return media;
}

/** Re-measures every file in public/showroom, so a one-hall rebuild keeps the
 *  sizes of the halls it did not touch. */
async function measure(): Promise<Media> {
  const media: Media = {
    note: "Written by npm run showroom. Sizes in bytes. Never edit by hand.",
    stills: {},
    masks: {},
    clips: {},
    env: {},
  };
  for (const view of VIEWS) {
    for (const shape of SHAPES) {
      const avif = join(PUBLIC, view, `${shape}.avif`);
      const webp = join(PUBLIC, view, `${shape}.webp`);
      if (!existsSync(avif) || !existsSync(webp)) continue;
      (media.stills[view] ??= {} as Media["stills"][string])[shape] = {
        avif: await size(avif),
        webp: await size(webp),
      };
    }
  }
  for (const hall of HALL_KEYS) {
    for (const shape of SHAPES) {
      const mask = join(PUBLIC, "masks", `${hall}.${shape}.webp`);
      if (existsSync(mask))
        (media.masks[hall] ??= {} as Media["masks"][string])[shape] =
          await size(mask);
    }
    const env = join(PUBLIC, "env", `${hall}.hdr`);
    if (existsSync(env)) media.env[hall] = await size(env);
  }
  for (const clip of CLIPS) {
    for (const name of [clip.name, `${clip.to}--${clip.from}`]) {
      for (const shape of SHAPES) {
        const file = join(PUBLIC, "clips", `${name}.${shape}.mp4`);
        if (!existsSync(file)) continue;
        const frames = countFrames(file);
        (media.clips[name] ??= {} as Media["clips"][string])[shape] = {
          frames,
          bytes: await size(file),
        };
      }
    }
  }
  await mkdir(GENERATED, { recursive: true });
  await writeFile(
    join(GENERATED, "media.json"),
    JSON.stringify(media, null, 2) + "\n",
  );
  return media;
}

/** The budgets in docs/SHOWROOM_3D.md, measured on the phone (portrait) files. */
async function report(media: Media) {
  const MB = 1024 * 1024;
  const still = (view: string) => media.stills[view]?.portrait?.avif ?? 0;
  const clip = (name: string) => media.clips[name]?.portrait?.bytes ?? 0;
  const masks = HALL_KEYS.reduce(
    (sum, hall) => sum + (media.masks[hall]?.portrait ?? 0),
    0,
  );
  const first =
    still("showroom-closed") +
    still("showroom-open") +
    masks +
    clip("showroom-closed--showroom-open");
  const rows: Record<string, string>[] = [
    {
      measure: "First showroom download (stills, masks, roof clip)",
      size: `${(first / MB).toFixed(2)} MB`,
      budget: "3 MB",
      ok: first <= 3 * MB ? "yes" : "NO",
    },
  ];
  for (const hall of HALL_KEYS) {
    const bytes = clip(`showroom-open--${hall}`) + still(hall);
    rows.push({
      measure: `Hall ${hall} (fly-in and still)`,
      size: `${(bytes / MB).toFixed(2)} MB`,
      budget: "2.5 MB",
      ok: bytes <= 2.5 * MB ? "yes" : "NO",
    });
  }
  const models = join("public/models/products");
  let largestModel = 0;
  if (existsSync(models)) {
    for (const file of await readdir(models))
      if (file.endsWith(".glb"))
        largestModel = Math.max(largestModel, await size(join(models, file)));
  }
  const largestEnv = Math.max(0, ...Object.values(media.env));
  rows.push({
    measure: "Product focus (largest model and map)",
    size: `${((largestModel + largestEnv) / MB).toFixed(2)} MB`,
    budget: "1 MB",
    ok: largestModel + largestEnv <= MB ? "yes" : "NO",
  });
  // Every hall visited by the tour: the forward clips and every still.
  const tour =
    first +
    HALL_KEYS.reduce((sum, hall) => sum + still(hall), 0) +
    clip(`showroom-open--${HALL_KEYS[0]}`) +
    HALL_KEYS.slice(1).reduce(
      (sum, hall, index) => sum + clip(`${HALL_KEYS[index]}--${hall}`),
      0,
    );
  rows.push({
    measure: "Whole tour, every hall",
    size: `${(tour / MB).toFixed(2)} MB`,
    budget: "25 MB",
    ok: tour <= 25 * MB ? "yes" : "NO",
  });
  console.table(rows);
  const total = (await du(PUBLIC)) / MB;
  console.log(`public/showroom holds ${total.toFixed(1)} MB in all.`);
}

async function du(folder: string): Promise<number> {
  if (!existsSync(folder)) return 0;
  let sum = 0;
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    sum += entry.isDirectory() ? await du(path) : await size(path);
  }
  return sum;
}

const names = rest.filter(
  (value, index) =>
    !value.startsWith("--") &&
    !rest[index - 1]?.match(/^--(samples|scale|frames|exposure)$/),
);
const passOptions = rest.filter((value) => !names.includes(value));

spawnSync("npx", ["tsx", "scripts/build-showroom-art.mts"], {
  stdio: "inherit",
});

const started = Date.now();
if (command === "plan") {
  await blender(["plan", ...rest]);
  await labelPlan();
  await rm(join(RENDERS, "showroom-plan-raw.png"));
} else if (command === "previews") {
  await blender(["previews", ...rest]);
  await contactSheets(join(RENDERS, "previews"), "showroom-previews");
} else if (command === "sheets") {
  await contactSheets(join(RENDERS, "previews"), "showroom-previews");
} else if (command === "save") {
  await blender(["save"]);
} else if (
  ["stills", "clips", "masks", "env", "data", "fit"].includes(command)
) {
  await blender([command, ...rest]);
} else if (command === "all") {
  await blender(["data", ...passOptions]);
  await blender(["masks", ...passOptions]);
  await blender(["env", ...passOptions]);
  await blender(["stills", ...passOptions]);
  await contactSheets(join(FINAL, "stills"), "showroom-stills");
  await blender(["clips", ...passOptions]);
  await clipSheet(CLIPS);
  await encodeAll();
  await report(await measure());
} else if (command === "hall") {
  const [hall] = names;
  if (!hall || !HALL_KEYS.includes(hall))
    throw new Error(`Name a hall: ${HALL_KEYS.join(", ")}`);
  // Its own still, map and moves. The showroom views and the other fly-ins see
  // every hall from above, so a change visible from above needs `all`.
  const clips = CLIPS.filter((clip) => clip.from === hall || clip.to === hall);
  await blender(["data", ...passOptions]);
  await blender(["env", hall, ...passOptions]);
  await blender(["stills", hall, ...passOptions]);
  await blender(["clips", ...clips.map((clip) => clip.name), ...passOptions]);
  await clipSheet(clips);
  await encodeAll({ clips, views: [hall], halls: [hall] });
  await report(await measure());
} else if (command === "encode" && names[0] === "stills") {
  // Stills, masks and maps only, for a look while the clips still render.
  await encodeAll({ clips: [], views: VIEWS, halls: HALL_KEYS });
  await report(await measure());
} else if (command === "encode") {
  await contactSheets(join(FINAL, "stills"), "showroom-stills");
  await clipSheet(CLIPS);
  await encodeAll();
  await report(await measure());
} else if (command === "measure") {
  await report(await measure());
} else {
  throw new Error(`Unknown command ${command}`);
}
console.log(`Done in ${((Date.now() - started) / 60000).toFixed(1)} min`);
