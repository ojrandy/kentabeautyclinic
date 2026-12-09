// The showroom's place in the address: `?hall=<key>` for a hall and
// `?product=<key>` for a product, changed without a page load.
import { isHall, type HallKey, type View } from "./halls";

export const HALL_PARAM = "hall";
export const PRODUCT_PARAM = "product";

export type Place = { hall: HallKey | null; product: string | null };

export function readPlace(search: string): Place {
  const params = new URLSearchParams(search);
  const hall = params.get(HALL_PARAM);
  return {
    hall: isHall(hall) ? hall : null,
    product: params.get(PRODUCT_PARAM) || null,
  };
}

/** The same address with the place changed. Other parameters are kept. */
export function placeUrl(href: string, place: Partial<Place>) {
  const url = new URL(href);
  for (const [param, value] of [
    [HALL_PARAM, place.hall],
    [PRODUCT_PARAM, place.product],
  ] as const) {
    if (value === undefined) continue;
    if (value === null) url.searchParams.delete(param);
    else url.searchParams.set(param, value);
  }
  return url;
}

/** The hall a view is in, for the address. The showroom views have none. */
export function hallOf(view: View): HallKey | null {
  return isHall(view) ? view : null;
}

/** Marks history entries this page added, and the scroll each was left at. */
export type ShowroomHistory = {
  showroom?: { pushed: boolean; scroll?: number };
};

export function historyState(): ShowroomHistory & Record<string, unknown> {
  const state: unknown = window.history.state;
  return state && typeof state === "object"
    ? (state as ShowroomHistory & Record<string, unknown>)
    : {};
}

/**
 * Adds an entry for a move the visitor chose, so Back undoes it. The current
 * entry first records its scroll position, so Back returns to it exactly.
 */
export function pushPlace(place: Partial<Place>) {
  const current = historyState();
  window.history.replaceState(
    {
      ...current,
      showroom: {
        pushed: current.showroom?.pushed ?? false,
        scroll: window.scrollY,
      },
    },
    "",
  );
  window.history.pushState(
    { ...historyState(), showroom: { pushed: true } },
    "",
    placeUrl(window.location.href, place),
  );
}

/** Changes the address in place, as the tour does while scrolling. */
export function replacePlace(place: Partial<Place>) {
  const url = placeUrl(window.location.href, place);
  if (url.href === window.location.href) return;
  window.history.replaceState(historyState(), "", url);
}
