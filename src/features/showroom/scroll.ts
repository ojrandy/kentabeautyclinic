/** Scroll progress through the showroom, written by the page and read each frame. */
export const scrollState = { progress: 0 };

/** Screen positions of each product's anchor, written each frame by the canvas. */
export type Anchor = { x: number; y: number; visible: boolean };
export const anchorListeners = new Set<
  (anchors: Map<number, Anchor>) => void
>();
