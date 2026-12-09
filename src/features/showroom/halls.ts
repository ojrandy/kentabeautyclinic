// The showroom's halls in tour order. Keys are the `?hall=` values and match
// `hall__<key>` in Blender (docs/SHOWROOM_3D.md).
export const HALL_KEYS = [
  "entrance",
  "face-care",
  "body-care",
  "soap-bar",
  "glow-oil",
  "routine-table",
  "treatments",
  "lounge",
  "counter",
] as const;

export type HallKey = (typeof HALL_KEYS)[number];

/** Every view with a still: the closed and open showroom, then each hall. */
export const VIEWS = [
  "showroom-closed",
  "showroom-open",
  ...HALL_KEYS,
] as const;

export type View = (typeof VIEWS)[number];

/** The rendered moves, each also encoded in reverse: the roof lift, a fly-in
 *  to every hall, and a walk to the next hall in the tour. */
export const MOVES: readonly (readonly [View, View])[] = [
  ["showroom-closed", "showroom-open"],
  ...HALL_KEYS.map((key) => ["showroom-open", key] as const),
  ...HALL_KEYS.slice(1).map((key, index) => [HALL_KEYS[index], key] as const),
];

export function isHall(view: string | null | undefined): view is HallKey {
  return (HALL_KEYS as readonly string[]).includes(view ?? "");
}

/**
 * Each hall's floor in metres, as `HALLS` in blender/scripts/kenta/showroom.py:
 * x0, y0, x1, y1 with the street at y = -13. The floor plan draws these.
 */
export const HALL_PLAN: Record<
  HallKey,
  readonly [number, number, number, number]
> = {
  entrance: [-4, -13, 4, -4],
  "face-care": [-15, -13, -4, -3],
  "body-care": [-15, -3, -4, 5],
  "soap-bar": [-15, 5, -4, 13],
  "glow-oil": [-4, 7, 4, 13],
  "routine-table": [-4, -4, 4, 7],
  treatments: [4, 4, 15, 13],
  lounge: [4, -5, 15, 4],
  counter: [4, -13, 15, -5],
};

/** The building's outline in metres, for the floor plan. */
export const PLAN_BOUNDS = [-15, -13, 15, 13] as const;

/**
 * Where each hall's "See all" card leads. `category` is the shop filter, and
 * must match a `categories.slug` when the catalogue is seeded (1.3).
 */
export type HallLink =
  | { kind: "category"; category: string }
  | { kind: "page"; href: "/shop" | "/services" | "/about" };

export const HALL_LINKS: Record<HallKey, HallLink> = {
  entrance: { kind: "page", href: "/shop" },
  "face-care": { kind: "category", category: "face-care" },
  "body-care": { kind: "category", category: "body-care" },
  "soap-bar": { kind: "category", category: "soaps-and-scrubs" },
  "glow-oil": { kind: "category", category: "glow-oils" },
  "routine-table": { kind: "category", category: "sets" },
  treatments: { kind: "page", href: "/services" },
  lounge: { kind: "page", href: "/about" },
  counter: { kind: "page", href: "/shop" },
};
