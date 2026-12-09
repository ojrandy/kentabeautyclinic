// Where the renders sit on screen. A render covers the stage like
// `object-fit: cover`, centred, and everything drawn over it (tap areas, pins,
// masks, clips and the live product's camera) shares that frame.
import type { Shape } from "./renders";

export type Size = { width: number; height: number };

/** The render's box in stage pixels. `left` and `top` are zero or negative. */
export type Frame = {
  width: number;
  height: number;
  left: number;
  top: number;
};

/** Pixel size of the renders, as `shapes` in the generated JSON. */
export const RENDER_SIZE: Record<Shape, Size> = {
  landscape: { width: 1920, height: 1080 },
  portrait: { width: 1080, height: 1920 },
};

/** Wide stages show the computer renders, tall ones the phone renders. */
export function shapeFor(stage: Size): Shape {
  return stage.width >= stage.height ? "landscape" : "portrait";
}

export function coverFrame(stage: Size, shape: Shape): Frame {
  const render = RENDER_SIZE[shape];
  const scale = Math.max(
    stage.width / render.width,
    stage.height / render.height,
  );
  const width = render.width * scale;
  const height = render.height * scale;
  return {
    width,
    height,
    left: (stage.width - width) / 2,
    top: (stage.height - height) / 2,
  };
}

/** A point given as fractions of the render, in stage pixels. */
export function toStage(frame: Frame, [x, y]: readonly number[]) {
  return { x: frame.left + x * frame.width, y: frame.top + y * frame.height };
}

/** The middle of a box given as [x0, y0, x1, y1] fractions. */
export function boxCentre([x0, y0, x1, y1]: readonly number[]) {
  return [(x0 + x1) / 2, (y0 + y1) / 2] as const;
}

/**
 * Where a product's pin goes: the middle of its outline, kept fully on the
 * stage when the crop cuts the product off, so it can always be tapped.
 */
export function pinPosition(
  frame: Frame,
  stage: Size,
  box: readonly number[],
  radius: number,
) {
  const { x, y } = toStage(frame, boxCentre(box));
  const clamp = (value: number, max: number) =>
    Math.max(radius, Math.min(max - radius, value));
  return { x: clamp(x, stage.width), y: clamp(y, stage.height) };
}

export type Rect = { left: number; top: number; right: number; bottom: number };

export function overlaps(a: Rect, b: Rect) {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  );
}

/** The top middle of a polygon's bounds, where a hall's card hangs. */
export function polygonTop(points: readonly (readonly number[])[]) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return [
    (Math.min(...xs) + Math.max(...xs)) / 2,
    Math.min(...ys),
    (Math.min(...ys) + Math.max(...ys)) / 2,
  ] as const;
}
