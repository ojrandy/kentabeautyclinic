// Lifts the clinic's own marble-effect vinyl from the drawer front in a photo.
// Run: npx tsx scripts/build-marble.mts
// Reads brand/ (never changes it) and writes blender/textures/marble-*.png.
import sharp from "sharp";

const PHOTO = "brand/photos/larry-shoot/_00A6320 copy.jpg.jpg";
// The drawer front, in pixels of the upright photo. About 77 x 36 cm.
const DRAWER = { left: 205, top: 5052, width: 1965, height: 876 };
// The handle, inside that crop, and a clean patch the same size just below it.
const HANDLE = { left: 795, top: 355, width: 470, height: 190 };
const PATCH_DROP = 175;
const PAPER = [242, 242, 240];

const { data, info } = await sharp(PHOTO)
  .rotate()
  .extract(DRAWER)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const { width, height } = info;
const pixels = new Float32Array(data);

// 1. Cover the handle with the vinyl just below it, feathered at the edges.
for (let y = 0; y < HANDLE.height; y++) {
  for (let x = 0; x < HANDLE.width; x++) {
    const edge = Math.min(x, y, HANDLE.width - 1 - x, HANDLE.height - 1 - y);
    const weight = Math.min(1, edge / 24);
    const to = ((HANDLE.top + y) * width + HANDLE.left + x) * 3;
    const from = to + PATCH_DROP * width * 3;
    for (let c = 0; c < 3; c++) {
      pixels[to + c] =
        pixels[to + c] * (1 - weight) + pixels[from + c] * weight;
    }
  }
}

// 2. Remove the room's light: divide by a heavily blurred copy.
const lit = await sharp(Buffer.from(Uint8Array.from(pixels)), {
  raw: { width, height, channels: 3 },
})
  .blur(90)
  .raw()
  .toBuffer();
const flat = new Uint8Array(width * height * 3);
const metal = new Uint8Array(width * height);
for (let i = 0; i < width * height; i++) {
  const r = pixels[i * 3] ?? 0;
  const g = pixels[i * 3 + 1] ?? 0;
  const b = pixels[i * 3 + 2] ?? 0;
  for (let c = 0; c < 3; c++) {
    // Per channel, so the room's warm colour cast goes too.
    const light = Math.max((lit[i * 3 + c] ?? 1) / 236, 0.2);
    const value = (pixels[i * 3 + c] ?? 0) / light;
    flat[i * 3 + c] = Math.max(
      0,
      Math.min(255, value * ((PAPER[c] ?? 240) / 236)),
    );
  }
  // 3. Gold foil is saturated and yellow. Grey veins are not.
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const saturation = high ? (high - low) / high : 0;
  const yellow = r >= b && g >= b && r - b > 30;
  metal[i] = yellow
    ? Math.max(0, Math.min(255, ((saturation - 0.24) / 0.16) * 255))
    : 0;
}

const raw = (buffer: Uint8Array, channels: 1 | 3) =>
  sharp(Buffer.from(buffer), { raw: { width, height, channels } });
await raw(flat, 3).png().toFile("blender/textures/marble-print.png");
await raw(metal, 1).blur(0.8).png().toFile("blender/textures/marble-metal.png");
console.log(`marble: ${width} x ${height}`);
