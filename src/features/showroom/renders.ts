// The showroom's rendered images, clips and the data exported with them by
// `npm run showroom`. See docs/SHOWROOM_3D.md for how they are made.
import cameraData from "./generated/cameras.json";
import { HALL_KEYS, MOVES } from "./halls";
import tapData from "./generated/taps.json";

export type Shape = "landscape" | "portrait";
export const SHAPES: readonly Shape[] = ["landscape", "portrait"];

/** A Blender camera in Three.js axes (Y up). `fov` is vertical, in degrees. */
export type RenderCamera = {
  position: number[];
  quaternion: number[];
  fov: number;
  aspect: number;
  near: number;
  far: number;
  lens: number;
};

/**
 * Where a showcased product sits in a hall's render. Points are fractions of
 * the image from its top left. `visible` is the share of the product not
 * hidden by something in front. `matrix` places the product's GLB node exactly
 * over its rendered copy, column-major as `Matrix4.fromArray` reads it.
 */
export type ProductTap = {
  slug: string;
  polygon: number[][];
  box: number[];
  area: number;
  visible: number;
  matrix: number[];
};

type ByShape<T> = Record<Shape, T>;

const cameras: Record<string, ByShape<RenderCamera>> = cameraData.cameras;
const hallAreas: ByShape<Record<string, number[][]>> = tapData.halls;
const productTaps: Record<string, ByShape<ProductTap[]>> = tapData.products;

/** The same exposure the renders used, for the live product's tone mapping. */
export const RENDER_EXPOSURE: number = cameraData.exposure;

/** The camera of a view: `showroom` for both showroom stills, or a hall key. */
export function renderCamera(view: string, shape: Shape) {
  return cameras[view]?.[shape];
}

/** Each hall's area over the showroom view, keyed by hall. */
export function hallAreasFor(shape: Shape) {
  return hallAreas[shape];
}

/** The products a visitor can tap in a hall's still. */
export function productTapsFor(hall: string, shape: Shape) {
  return productTaps[hall]?.[shape] ?? [];
}

/** Where the environment map was rendered and the direction at its middle. */
export function envPlacement(hall: string) {
  const env: Record<string, { position: number[]; centre: number[] }> =
    cameraData.env;
  return env[hall];
}

const BASE = "/showroom";

export const renderUrls = {
  still: (view: string, shape: Shape, format: "avif" | "webp") =>
    `${BASE}/${view}/${shape}.${format}`,
  /** A clip's poster is the still it starts on: its first frame is that still. */
  clip: (from: string, to: string, shape: Shape) =>
    `${BASE}/clips/${from}--${to}.${shape}.mp4`,
  mask: (hall: string, shape: Shape) => `${BASE}/masks/${hall}.${shape}.webp`,
  env: (hall: string) => `${BASE}/env/${hall}.hdr`,
};

const MB = 1024 * 1024;

export type BudgetRow = {
  measure: string;
  bytes: number;
  budget: number;
};

/**
 * The download budgets in docs/SHOWROOM_3D.md, measured on the phone
 * (portrait) files. `bytes` gives the size of a public URL; `largestModel`
 * the largest product GLB.
 */
export function measureBudgets(
  bytes: (url: string) => number,
  largestModel: number,
): BudgetRow[] {
  const still = (view: string) =>
    bytes(renderUrls.still(view, "portrait", "avif"));
  const clip = (from: string, to: string) =>
    bytes(renderUrls.clip(from, to, "portrait"));
  const masks = HALL_KEYS.reduce(
    (sum, hall) => sum + bytes(renderUrls.mask(hall, "portrait")),
    0,
  );
  const first =
    still("showroom-closed") +
    still("showroom-open") +
    masks +
    clip("showroom-closed", "showroom-open");
  const largestEnv = Math.max(
    ...HALL_KEYS.map((hall) => bytes(renderUrls.env(hall))),
  );
  const tour =
    first +
    HALL_KEYS.reduce((sum, hall) => sum + still(hall), 0) +
    // Every forward move: a visitor reaching each hall by fly-in and by walk.
    MOVES.slice(1).reduce((sum, [from, to]) => sum + clip(from, to), 0);
  return [
    { measure: "First showroom download", bytes: first, budget: 3 * MB },
    ...HALL_KEYS.map((hall) => ({
      measure: `Hall ${hall}: fly-in and still`,
      bytes: clip("showroom-open", hall) + still(hall),
      budget: 2.5 * MB,
    })),
    {
      measure: "Product focus: largest model and map",
      bytes: largestModel + largestEnv,
      budget: MB,
    },
    { measure: "Every move and still", bytes: tour, budget: 25 * MB },
  ];
}
