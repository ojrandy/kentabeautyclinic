// The showroom's halls in tour order. Keys are the `?hall=` values and match
// `hall__<key>` in Blender (docs/SHOWROOM_3D.md). Categories and copy keys
// join in 3.1.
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
