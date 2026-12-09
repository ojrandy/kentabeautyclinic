// The 3D display shelf a hall opens into: where its products stand and how the
// camera slides along them. Sizes are in metres, as layout.json, with the
// shelf front at z = 0 and its boards' heights in `shelf.boards`.
import layout from "./layout.json";

const { shelf } = layout;

/** The eye-level board, where every product stands. */
const BOARD = shelf.boards[1];
/** Inside width between the side panels, less a little air at each end. */
const INNER_WIDTH = shelf.width - 2 * shelf.panel - 0.06;
/** Products stand this far behind the shelf front, clear of the label cards. */
export const SET_BACK = 0.1;
/** The tallest model is under 0.17 m. */
const PRODUCT_HEIGHT = 0.17;
/** The label card hangs below the board front and needs this much frame. */
const CARD_DROP = 0.12;
/** Air beyond the first and last product when the view slides to them. */
const END_AIR = 0.07;
/**
 * How much shelf height the view shows at its starting distance: the product
 * and its card with a little air, so a product fills about 45% of the height
 * on any screen. The width follows the screen's shape, and a narrow one
 * slides to the products it cannot show at once.
 */
export const VIEW_HEIGHT = 0.36;

export type Slot = { key: string; position: [number, number, number] };

export type ShelfLayout = {
  slots: Slot[];
  /** The height the camera stays at and looks along. */
  eyeY: number;
  /** The first and last product's x. */
  row: [number, number];
  /** Space between neighbours, which one press of an arrow moves. */
  gap: number;
};

/** Neighbours never stand further apart than this, so they read as one display. */
const MAX_GAP = 0.2;

/** Every product in one row on the eye-level board, spread evenly. */
export function arrangeShelf(keys: string[]): ShelfLayout {
  const count = Math.max(1, keys.length);
  const gap = Math.min(INNER_WIDTH / count, MAX_GAP);
  const y = BOARD + shelf.board / 2;
  const slots = keys.map((key, index) => ({
    key,
    position: [(index - (keys.length - 1) / 2) * gap, y, -SET_BACK] as [
      number,
      number,
      number,
    ],
  }));
  const xs = slots.map((slot) => slot.position[0]);
  return {
    slots,
    eyeY: y + (PRODUCT_HEIGHT - CARD_DROP) / 2,
    row: [Math.min(0, ...xs), Math.max(0, ...xs)],
    gap,
  };
}

const halfTan = (fov: number) => Math.tan((fov * Math.PI) / 360);

/** Distance from the products at which the view shows `VIEW_HEIGHT`. */
export function homeDistance(fov: number) {
  return VIEW_HEIGHT / 2 / halfTan(fov);
}

/** How close and how far the visitor may zoom, for the canvas's shape. */
export function zoomRange(fov: number, aspect: number) {
  const home = homeDistance(fov);
  // Far enough back to see the whole unit's width, but not into the room.
  const whole = (shelf.width + 0.2) / 2 / (halfTan(fov) * aspect);
  return { min: home * 0.55, max: Math.min(3, Math.max(home * 2, whole)) };
}

/**
 * How far either side of the middle the camera may slide at a distance: far
 * enough to centre the first and last product, and not at all when the whole
 * row already fits the view.
 */
export function slideLimit(
  layout: ShelfLayout,
  distance: number,
  fov: number,
  aspect: number,
) {
  const halfView = distance * halfTan(fov) * aspect;
  const halfRow = (layout.row[1] - layout.row[0]) / 2;
  if (halfRow + END_AIR <= halfView) return 0;
  // Far enough to centre the first and last product; the shelf runs on
  // beyond them.
  return Math.max(halfRow + END_AIR - halfView, halfRow);
}

/**
 * Where a slide comes to rest: the product nearest to where it was heading,
 * kept inside the slide limit. A view that shows the whole row stays put.
 */
export function restingPlace(layout: ShelfLayout, x: number, limit: number) {
  if (limit === 0) return 0;
  const nearest = layout.slots.reduce(
    (best, slot) =>
      Math.abs(slot.position[0] - x) < Math.abs(best - x)
        ? slot.position[0]
        : best,
    layout.slots[0]?.position[0] ?? 0,
  );
  return Math.max(-limit, Math.min(limit, nearest));
}

/** The product one step left or right of where the view is. */
export function stepPlace(
  layout: ShelfLayout,
  x: number,
  direction: 1 | -1,
  limit: number,
) {
  const xs = layout.slots.map((slot) => slot.position[0]);
  if (limit === 0 || xs.length === 0) return 0;
  const here = xs.reduce(
    (best, value, index) =>
      Math.abs(value - x) < Math.abs(xs[best]! - x) ? index : best,
    0,
  );
  const next = Math.max(0, Math.min(xs.length - 1, here + direction));
  return Math.max(-limit, Math.min(limit, xs[next]!));
}
