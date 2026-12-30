/**
 * Where an image drawn with `object-fit: cover` lands in its box: the size it
 * is drawn at and how far its top left corner sits outside the box. The live
 * hero uses this to show exactly the part of the render the still shows: as
 * the camera's view offset, and as the crop of its background plate.
 */
export type Cover = {
  /** The whole image's drawn size, in CSS pixels. */
  width: number;
  height: number;
  /** How far the box starts inside the drawn image. */
  left: number;
  top: number;
};

export function coverFrame(
  image: { width: number; height: number },
  box: { width: number; height: number },
  /** `object-position` as shares: 0 is left or top, 1 is right or bottom. */
  position: { x: number; y: number },
): Cover {
  const scale = Math.max(box.width / image.width, box.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  return {
    width,
    height,
    left: (width - box.width) * position.x,
    top: (height - box.height) * position.y,
  };
}

/**
 * The same crop for a texture drawn across the box: three.js offsets run from
 * the bottom left, so the vertical one counts from the image's bottom.
 */
export function textureCrop(
  cover: Cover,
  box: { width: number; height: number },
) {
  return {
    repeat: [box.width / cover.width, box.height / cover.height] as const,
    offset: [
      cover.left / cover.width,
      1 - (cover.top + box.height) / cover.height,
    ] as const,
  };
}

/** Which render a box shows: the page picks the portrait still for portrait screens. */
export const HERO_SHAPES = {
  landscape: { width: 1920, height: 1080, position: { x: 1, y: 0.5 } },
  portrait: { width: 1080, height: 1920, position: { x: 0.5, y: 1 } },
} as const;
export type HeroShape = keyof typeof HERO_SHAPES;
