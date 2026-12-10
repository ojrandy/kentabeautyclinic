import { flushSync } from "react-dom";
import type { CartArrival } from "@/types/cart";
import { useCart } from "./store";

type Rect = { x: number; y: number; width: number; height: number };

/**
 * Where an add's photo comes from, set as `data-cart-photo` on its frame:
 * the page's main photo (product and set pages) or a shop card's.
 */
export type CartSource = "page" | "card";

/** The frame of the photo an add on this page sends into the cart. */
export const pagePhoto = () =>
  document.querySelector<HTMLElement>('[data-cart-photo="page"]');

/** The frame of the photo on the card that holds this button. */
export const cardPhoto = (button: HTMLElement) =>
  button
    .closest("[data-product], [data-set]")
    ?.querySelector<HTMLElement>('[data-cart-photo="card"]') ?? null;
type Size = { width: number; height: number };

/** A line's photo in the drawer: 64 × 80, the catalogue's 4:5. */
const THUMB: Size = { width: 64, height: 80 };

/** Share of the page photo that must be on screen to leave from it. */
const MIN_SHOWN = 0.5;

/** How long the drawer photo may hold the transition while it decodes. */
const DECODE_WAIT_MS = 200;

/**
 * Where the travelling photo starts: over the page photo when at least half
 * of it is on screen, otherwise as a thumbnail over the add button. On a
 * phone scrolled past the photo, the product still leaves from the tap.
 */
export function flightStart(
  photo: Rect | null,
  button: Rect,
  viewport: Size,
): Rect {
  if (photo && photo.width > 0 && photo.height > 0) {
    const width =
      Math.min(photo.x + photo.width, viewport.width) - Math.max(photo.x, 0);
    const height =
      Math.min(photo.y + photo.height, viewport.height) - Math.max(photo.y, 0);
    const shown =
      (Math.max(0, width) * Math.max(0, height)) / (photo.width * photo.height);
    if (shown >= MIN_SHOWN) return photo;
  }
  return {
    x: button.x + button.width / 2 - THUMB.width / 2,
    y: button.y + button.height / 2 - THUMB.height / 2,
    ...THUMB,
  };
}

/**
 * Opens the cart drawer on an item just added from a shop page, with the
 * photo in `frame` travelling into the item's line.
 *
 * The drawer is a modal `<dialog>` in the browser's top layer, which no
 * element of the page can be drawn above. A view transition can: it
 * snapshots a short-lived copy of the photo before the drawer opens and the
 * line's photo after, then moves one into the other. The CSS is in
 * `globals.css`, under `data-cart-arrival`.
 *
 * Without view transitions, with reduced motion, or without a photo, the
 * drawer opens as it always does.
 */
export function arriveInCart(
  arrival: Omit<CartArrival, "id" | "photo">,
  button: HTMLElement,
  frame: HTMLElement | null,
) {
  const image = frame?.querySelector("img");
  const photo =
    image?.complete && image.naturalWidth > 0 ? image.currentSrc : null;
  const open = () => useCart.getState().arrive({ ...arrival, photo });

  const root = document.documentElement;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // A second add while one is travelling just updates the open drawer.
  const busy = root.dataset.cartArrival !== undefined;
  if (!frame || !photo || still || busy || !document.startViewTransition) {
    open();
    return;
  }

  const start = flightStart(
    frame.getBoundingClientRect(),
    button.getBoundingClientRect(),
    { width: window.innerWidth, height: window.innerHeight },
  );
  const ghost = document.createElement("img");
  ghost.src = photo;
  ghost.alt = "";
  ghost.className = "cart-arrival-ghost";
  Object.assign(ghost.style, {
    left: `${start.x}px`,
    top: `${start.y}px`,
    width: `${start.width}px`,
    height: `${start.height}px`,
  });
  document.body.append(ghost);
  root.dataset.cartArrival = "";

  const done = () => {
    ghost.remove();
    delete root.dataset.cartArrival;
  };

  const transition = document.startViewTransition(async () => {
    // Only one element may carry the name in each snapshot.
    ghost.remove();
    flushSync(open);
    const landing = document.querySelector<HTMLImageElement>(
      "[data-arrival-thumb] img",
    );
    if (landing) {
      await Promise.race([
        landing.decode().catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, DECODE_WAIT_MS)),
      ]);
    }
  });
  // A skipped transition rejects `ready`; the drawer has opened regardless.
  transition.ready.catch(() => undefined);
  transition.finished.then(done, done);
}
