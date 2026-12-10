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

/** How far a photo with nowhere to land drifts, back towards the page. */
const DRIFT = { x: -120, y: -16 };

/** The share of a rectangle inside the viewport, from 0 to 1. */
export function shownShare(rect: Rect, viewport: Size): number {
  if (rect.width <= 0 || rect.height <= 0) return 0;
  const width =
    Math.min(rect.x + rect.width, viewport.width) - Math.max(rect.x, 0);
  const height =
    Math.min(rect.y + rect.height, viewport.height) - Math.max(rect.y, 0);
  return (
    (Math.max(0, width) * Math.max(0, height)) / (rect.width * rect.height)
  );
}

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
  if (photo && shownShare(photo, viewport) >= MIN_SHOWN) return photo;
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

/**
 * Where a removed item's photo lands: the index of the first of the item's
 * photos on the page that is at least half on screen and not under the
 * drawer (whose left edge is `coveredFrom`). -1 when none is, so the photo
 * drifts away instead.
 */
export function landingFor(
  frames: Rect[],
  viewport: Size,
  coveredFrom: number,
): number {
  return frames.findIndex(
    (frame) =>
      shownShare(frame, viewport) >= MIN_SHOWN &&
      frame.x + frame.width / 2 < coveredFrom,
  );
}

/** Where a photo with nowhere to land ends: a little left and up, faded. */
export const driftFrom = (from: Rect): Rect => ({
  ...from,
  x: from.x + DRIFT.x,
  y: from.y + DRIFT.y,
});

/** A removed line, as far as finding its photos on the page needs. */
export type LeavingLine = { kind: "variant" | "set"; slug: string };

/** The item's photos on this page: its own page's photo, then its cards. */
function photosOnPage(line: LeavingLine): HTMLElement[] {
  const ownPage =
    line.kind === "set" ? `/shop/sets/${line.slug}` : `/shop/${line.slug}`;
  const page = window.location.pathname.endsWith(ownPage) ? pagePhoto() : null;
  const card = line.kind === "set" ? "data-set" : "data-product";
  const cards = document.querySelectorAll<HTMLElement>(
    `[${card}="${CSS.escape(line.slug)}"] [data-cart-photo="card"]`,
  );
  return [...(page ? [page] : []), ...cards];
}

/**
 * Removes a line, with its photo leaving the cart and going back to the
 * product on the page behind: its card or its own page's photo, where one
 * is in view, otherwise drifting out towards the page. The reverse of
 * `arriveInCart`, with the same view transition and the same fallbacks.
 */
export function leaveCart(
  line: LeavingLine | null,
  button: HTMLElement,
  remove: () => void,
) {
  const root = document.documentElement;
  const thumb = button
    .closest("[data-cart-line]")
    ?.querySelector<HTMLElement>("[data-line-photo]");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const busy =
    root.dataset.cartArrival !== undefined ||
    root.dataset.cartLeaving !== undefined;
  if (!line || !thumb || still || busy || !document.startViewTransition) {
    remove();
    return;
  }

  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const drawer = button.closest("dialog");
  const coveredFrom = drawer
    ? drawer.getBoundingClientRect().left
    : Number.POSITIVE_INFINITY;
  const frames = photosOnPage(line);
  const rects = frames.map((frame) => frame.getBoundingClientRect());
  const index = landingFor(rects, viewport, coveredFrom);
  const landing = rects[index];
  const to = landing ?? driftFrom(thumb.getBoundingClientRect());

  // The landing photo's own image is sharper than the thumbnail's.
  const landingImage = frames[index]?.querySelector("img");
  const thumbImage = thumb.querySelector("img");
  const loaded = (image: HTMLImageElement | null | undefined) =>
    image?.complete && image.naturalWidth > 0 ? image.currentSrc : null;
  // A thumbnail still loading has nothing to show in flight.
  const source =
    loaded(thumbImage) && (loaded(landingImage) ?? loaded(thumbImage));
  if (!source) {
    remove();
    return;
  }

  const ghost = document.createElement("img");
  ghost.src = source;
  ghost.alt = "";
  ghost.className = "cart-leaving-ghost";
  Object.assign(ghost.style, {
    left: `${to.x}px`,
    top: `${to.y}px`,
    width: `${to.width}px`,
    height: `${to.height}px`,
  });
  thumb.dataset.leaving = "";
  root.dataset.cartLeaving = landing ? "home" : "away";

  const done = () => {
    ghost.remove();
    delete thumb.dataset.leaving;
    delete root.dataset.cartLeaving;
  };
  const transition = document.startViewTransition(() => {
    // The line goes, so only the ghost carries the name afterwards.
    flushSync(remove);
    document.body.append(ghost);
  });
  transition.ready.catch(() => undefined);
  transition.finished.then(done, done);
}
