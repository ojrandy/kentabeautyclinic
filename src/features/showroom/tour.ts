// Pure rules for moving around the showroom: which clip or cut takes the
// visitor from one view to another, and where each view sits in the scroll
// tour. The director (director.ts) and the page use these.
import { HALL_KEYS, isHall, type HallKey, type View } from "./halls";

export type MoveKind = "clip" | "cut";

/** The tour's stops in scroll order: the open showroom, then every hall. */
export const TOUR: readonly View[] = ["showroom-open", ...HALL_KEYS];

const hallIndex = (key: HallKey) => HALL_KEYS.indexOf(key);

/**
 * The next step from one view towards another, or null when already there.
 *
 * Rendered clips exist for the roof lift, the fly-in to every hall and the walk
 * between halls next to each other in the tour, each both ways. Anything else
 * is a cut: a hall far away, or every move when clips are off (the still
 * tier). The closed building is only left by lifting the roof.
 */
export function route(
  from: View,
  to: View,
  clips: boolean,
): { to: View; kind: MoveKind } | null {
  if (from === to) return null;
  if (!clips) return { to, kind: "cut" };
  if (from === "showroom-closed") return { to: "showroom-open", kind: "clip" };
  if (to === "showroom-closed")
    return from === "showroom-open"
      ? { to, kind: "clip" }
      : { to: "showroom-open", kind: "clip" };
  if (from === "showroom-open" || to === "showroom-open")
    return { to, kind: "clip" };
  if (isHall(from) && isHall(to)) {
    const apart = Math.abs(hallIndex(from) - hallIndex(to));
    return { to, kind: apart === 1 ? "clip" : "cut" };
  }
  return { to, kind: "cut" };
}

/** The tour stop for a scroll progress from 0 to 1. */
export function stepAt(progress: number) {
  const clamped = Math.max(0, Math.min(1, progress));
  return Math.min(TOUR.length - 1, Math.floor(clamped * TOUR.length));
}

/** The progress at the middle of a stop, where scrolling rejoins the tour. */
export function anchorProgress(step: number) {
  return (step + 0.5) / TOUR.length;
}

/** The stop a view belongs to. The closed building counts as the first. */
export function tourStep(view: View) {
  return view === "showroom-closed" ? 0 : TOUR.indexOf(view);
}

/** The view the tour shows at a stop. */
export function tourView(step: number): View {
  return TOUR[Math.max(0, Math.min(TOUR.length - 1, step))];
}

/**
 * The move a visitor is most likely to make next from a view, so only its clip
 * is loaded ahead: the roof lift, the fly-in to the entrance, or the walk to
 * the next hall in the tour.
 */
export function likelyNext(view: View): View | null {
  if (view === "showroom-closed") return "showroom-open";
  if (view === "showroom-open") return HALL_KEYS[0];
  const next = HALL_KEYS[hallIndex(view) + 1];
  return next ?? null;
}
