// The 3D display shelf a hall opens into: where its products stand and where
// the camera starts. Sizes are in metres, as layout.json, with the shelf front
// at z = 0 and its boards' heights in `shelf.boards`.
import layout from "./layout.json";

const { shelf } = layout;

/** Boards the products stand on, from eye level down. */
const ROW_BOARDS = [shelf.boards[1], shelf.boards[2], shelf.boards[3]];
/** On a tall screen a row holds two, this far apart, so they stay large. */
const TALL_GAP = 0.21;
/** Inside width between the side panels, less a little air at each end. */
const INNER_WIDTH = shelf.width - 2 * shelf.panel - 0.06;
/** Products stand this far behind the shelf front, clear of the label cards. */
const SET_BACK = 0.1;
/** The tallest model is under 0.17 m; framing leaves room for that. */
const PRODUCT_HEIGHT = 0.17;
/** The label card hangs below the board front and needs this much frame. */
const CARD_DROP = 0.12;
const MIN_SPAN_WIDE = { width: shelf.width + 0.12, height: 0.5 };
const MIN_SPAN_TALL = { width: 0.5, height: 0.4 };

export type Slot = { key: string; position: [number, number, number] };

export type ShelfLayout = {
  slots: Slot[];
  /** Where the camera looks, and the box it must keep in view. */
  target: [number, number, number];
  span: { width: number; height: number };
};

/**
 * Lines the products up on the eye-level board, spread evenly. A tall screen
 * cannot fit a long row at a useful size, so there they stand two to a board,
 * down to three boards, and the camera comes closer.
 */
export function arrangeShelf(keys: string[], tall: boolean): ShelfLayout {
  const perRow = tall
    ? Math.max(2, Math.ceil(keys.length / ROW_BOARDS.length))
    : Math.max(1, keys.length);
  const rows = Math.max(1, Math.ceil(keys.length / perRow));
  // Even spacing, but never wider apart than a third of the shelf, so a pair
  // stays together in the middle.
  const gap = tall
    ? Math.min(INNER_WIDTH / perRow, TALL_GAP)
    : Math.min(INNER_WIDTH / perRow, INNER_WIDTH / 3);

  const slots = keys.map((key, index) => {
    const row = Math.floor(index / perRow);
    const inRow = Math.min(perRow, keys.length - row * perRow);
    const column = index - row * perRow;
    const x = (column - (inRow - 1) / 2) * gap;
    const y = ROW_BOARDS[row] + shelf.board / 2;
    return { key, position: [x, y, -SET_BACK] as [number, number, number] };
  });

  const top = ROW_BOARDS[0] + shelf.board / 2 + PRODUCT_HEIGHT;
  const bottom = ROW_BOARDS[rows - 1] + shelf.board / 2 - CARD_DROP;
  const inFirstRow = Math.min(perRow, keys.length);
  // A wide screen always shows the whole unit with air round it, so it reads
  // as a shelf; a phone frames the products and leaves the rest to a pinch.
  const minimum = tall ? MIN_SPAN_TALL : MIN_SPAN_WIDE;
  return {
    slots,
    // The middle of the unit, so dragging turns the shelf round its own centre.
    target: [0, (top + bottom) / 2, -shelf.depth / 2],
    span: {
      width: Math.max(gap * Math.max(inFirstRow, 1), minimum.width),
      height: Math.max(top - bottom, minimum.height),
    },
  };
}

/**
 * How far the camera stands from the target so the span fills the view, for a
 * vertical field of view in degrees and the canvas's width over height.
 */
export function fitDistance(
  span: ShelfLayout["span"],
  fov: number,
  aspect: number,
  margin = 1.12,
) {
  const halfTan = Math.tan((fov * Math.PI) / 360);
  const forHeight = span.height / 2 / halfTan;
  const forWidth = span.width / 2 / (halfTan * aspect);
  return Math.max(forHeight, forWidth) * margin;
}

/** The camera keeps out of the shelf and the floor, and within the room. */
export const ORBIT = {
  minDistance: 0.3,
  maxDistance: 3.2,
  minPolarAngle: 0.35,
  maxPolarAngle: 1.85,
} as const;
