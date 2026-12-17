// The live 3D walk through the whole showroom: where the stock stands, which
// copy is under the pointer, and which copies are close enough for full
// detail. Pure functions, so they are tested without WebGL. Three.js axes and
// metres: y is up and the street is at z = +13 (Blender's y = -13).
import { HALL_KEYS, HALL_PLAN, type HallKey } from "./halls";

export const WALK_BASE = "/models/showroom/walk";
export const walkUrls = {
  room: `${WALK_BASE}/room.glb`,
  stock: `${WALK_BASE}/stock.glb`,
  places: `${WALK_BASE}/stock.json`,
};

/** Eye height while walking, in metres. */
export const EYE = 1.6;
/** Copies nearer than this are drawn from the full shelf model. */
export const NEAR_RADIUS = 3.2;
/** Products further than this cannot be picked: too small to aim at. */
export const PICK_RANGE = 7;
/** How close the walk comes to a wall or fixture. */
export const BODY = 0.35;

/** Every copy of one product in one hall: x, y, z and turn, four numbers each. */
export type StockGroup = { hall: string; key: string; places: Float32Array };

export type StockFile = {
  stock: Record<string, Record<string, number[]>>;
};

export function readStock(file: StockFile): StockGroup[] {
  const groups: StockGroup[] = [];
  for (const [hall, products] of Object.entries(file.stock)) {
    for (const [key, values] of Object.entries(products)) {
      if (values.length % 4 !== 0) {
        throw new Error(`Stock for ${key} in ${hall} is not in fours`);
      }
      groups.push({ hall, key, places: Float32Array.from(values) });
    }
  }
  return groups;
}

export const copyCount = (group: StockGroup) => group.places.length / 4;

/** The hall whose floor holds a point, from its x and z. */
export function hallAt(x: number, z: number): HallKey | null {
  // The plan is in Blender's axes, where y runs the other way to z.
  const y = -z;
  return (
    HALL_KEYS.find((key) => {
      const [x0, y0, x1, y1] = HALL_PLAN[key];
      return x >= x0 && x <= x1 && y >= y0 && y <= y1;
    }) ?? null
  );
}

/** A hall's middle on the floor, in Three.js axes. */
export function hallCentre(key: HallKey): [number, number] {
  const [x0, y0, x1, y1] = HALL_PLAN[key];
  return [(x0 + x1) / 2, -(y0 + y1) / 2];
}

export type Vec3 = readonly [number, number, number];

/** A product's size: the widest it is across, and its height. */
export type Size = { radius: number; height: number };

/**
 * Where a ray first meets a box, or null. The box stands on `base` and is
 * `radius` wide each way, so it holds the product however it is turned.
 */
export function rayHitsBox(
  origin: Vec3,
  direction: Vec3,
  base: Vec3,
  size: Size,
): number | null {
  const low = [base[0] - size.radius, base[1], base[2] - size.radius];
  const high = [
    base[0] + size.radius,
    base[1] + size.height,
    base[2] + size.radius,
  ];
  let near = 0;
  let far = Infinity;
  for (let axis = 0; axis < 3; axis++) {
    const d = direction[axis];
    if (Math.abs(d) < 1e-9) {
      if (origin[axis] < low[axis] || origin[axis] > high[axis]) return null;
      continue;
    }
    let a = (low[axis] - origin[axis]) / d;
    let b = (high[axis] - origin[axis]) / d;
    if (a > b) [a, b] = [b, a];
    near = Math.max(near, a);
    far = Math.min(far, b);
    if (near > far) return null;
  }
  return near;
}

export type Pick = { group: number; copy: number; distance: number };

/** The nearest copy a ray meets within `range`, if any. */
export function pickCopy(
  origin: Vec3,
  direction: Vec3,
  groups: StockGroup[],
  sizes: Map<string, Size>,
  range = PICK_RANGE,
): Pick | null {
  let best: Pick | null = null;
  groups.forEach((group, g) => {
    const size = sizes.get(group.key);
    if (!size) return;
    const places = group.places;
    for (let i = 0; i < places.length; i += 4) {
      const dx = places[i] - origin[0];
      const dz = places[i + 2] - origin[2];
      if (dx * dx + dz * dz > range * range) continue;
      const hit = rayHitsBox(
        origin,
        direction,
        [places[i], places[i + 1], places[i + 2]],
        size,
      );
      if (hit !== null && hit <= range && (!best || hit < best.distance)) {
        best = { group: g, copy: i / 4, distance: hit };
      }
    }
  });
  return best;
}

/** Which copies of a group are near the eye, by index; the rest are far. */
export function splitByDistance(
  places: Float32Array,
  eye: Vec3,
  radius = NEAR_RADIUS,
): { near: number[]; far: number[] } {
  const near: number[] = [];
  const far: number[] = [];
  const limit = radius * radius;
  for (let i = 0; i < places.length; i += 4) {
    const dx = places[i] - eye[0];
    const dy = places[i + 1] - eye[1];
    const dz = places[i + 2] - eye[2];
    (dx * dx + dy * dy + dz * dz < limit ? near : far).push(i / 4);
  }
  return { near, far };
}

/** How far the walk may go towards `wanted` before `hit` stops it. */
export function stopShort(wanted: number, hit: number | null, body = BODY) {
  if (hit === null || hit > wanted + body) return wanted;
  return Math.max(0, hit - body);
}

/** The view from above leans this far from straight down, in radians. */
const OVERVIEW_TILT = 0.62;

/**
 * Where the camera starts above the showroom: from the street side, leaning
 * back, as far out as the screen's shape needs to hold the whole building.
 */
export function overviewPose(fovDegrees: number, aspect: number) {
  const halfV = (fovDegrees * Math.PI) / 360;
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  // The building is 30 by 26 m; a little air round it.
  const across = 16.5 / Math.tan(halfH);
  const deep = (14 * Math.cos(OVERVIEW_TILT) + 2) / Math.tan(halfV);
  const distance = Math.max(across, deep);
  const target: [number, number, number] = [0, 0, 0.5];
  const position: [number, number, number] = [
    0,
    distance * Math.cos(OVERVIEW_TILT),
    target[2] + distance * Math.sin(OVERVIEW_TILT),
  ];
  return { position, target, distance };
}
