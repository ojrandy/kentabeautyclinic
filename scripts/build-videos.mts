// Compresses the client's videos for the lounge, with a poster for each.
// Run: npm run videos
// The originals in brand/videos are only read.
import { execFileSync } from "node:child_process";
import { mkdir, stat } from "node:fs/promises";
import { join } from "node:path";
import ffmpeg from "ffmpeg-static";
import sharp from "sharp";

const SOURCE = "brand/videos";
const OUT = "public/videos";

/** Each file and where its poster frame is taken, in seconds. */
const VIDEOS = [
  { source: "IMG_1323.MP4", name: "lounge-1", poster: 12 },
  { source: "IMG_1324.MP4", name: "lounge-2", poster: 2 },
  { source: "IMG_1325.MP4", name: "lounge-3", poster: 2 },
] as const;

if (!ffmpeg) throw new Error("ffmpeg-static has no binary for this machine");
await mkdir(OUT, { recursive: true });

for (const video of VIDEOS) {
  const input = join(SOURCE, video.source);
  const output = join(OUT, `${video.name}.mp4`);
  // 540 x 960 is sharp on a phone in the panel; it plays only when pressed.
  execFileSync(ffmpeg, [
    "-v",
    "error",
    "-y",
    "-i",
    input,
    "-vf",
    "scale=540:-2",
    "-c:v",
    "libx264",
    "-profile:v",
    "high",
    "-crf",
    "28",
    "-preset",
    "slow",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "96k",
    "-ac",
    "2",
    "-movflags",
    "+faststart",
    output,
  ]);
  const frame = execFileSync(ffmpeg, [
    "-v",
    "error",
    "-ss",
    String(video.poster),
    "-i",
    input,
    "-frames:v",
    "1",
    "-vf",
    "scale=540:-2",
    "-f",
    "image2pipe",
    "-vcodec",
    "png",
    "-",
  ]);
  const poster = join(OUT, `${video.name}.webp`);
  await sharp(frame).webp({ quality: 72 }).toFile(poster);
  const size = async (file: string) =>
    `${((await stat(file)).size / 1e6).toFixed(2)} MB`;
  console.log(`${output} ${await size(output)}, poster ${await size(poster)}`);
}
