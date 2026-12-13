import sharp from "sharp";

// Portrait 4:5, the shape of the shop's product cards.
export const PRODUCT_PHOTO = { width: 1200, height: 1500 } as const;

/**
 * A product photo as the shop shows it: upright, fitted whole into 4:5 and
 * saved as WebP. Photos are rarely 4:5, and cutting them would cut the
 * product, so the space around is filled with the same photo, blurred: a flat
 * colour showed as bands where a studio backdrop is uneven. Used by the seed
 * and by dashboard uploads. Node only.
 */
export async function renderProductPhoto(
  source: Buffer,
  crop?: { left: number; top: number; width: number; height: number },
): Promise<Buffer> {
  const { width, height } = PRODUCT_PHOTO;
  const upright = await sharp(source).rotate().toBuffer();
  const cropped = crop
    ? await sharp(upright).extract(crop).toBuffer()
    : upright;
  const backdrop = await sharp(cropped)
    .resize(width / 100, height / 100, { fit: "cover" })
    .blur(1)
    .resize(width, height)
    .toBuffer();
  const photo = await sharp(cropped)
    .resize(width, height, { fit: "inside" })
    .toBuffer();
  return sharp(backdrop)
    .composite([{ input: photo, gravity: "center" }])
    .webp({ quality: 82, effort: 6 })
    .toBuffer();
}
