import layout from "./layout.json";

/** Shared between the canvas and the static view, so both frame the shelf alike. */
export type CameraPose = {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
};

type Vec = [number, number, number];

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalise = (a: Vec): Vec => scale(a, 1 / Math.hypot(...a));
const mix = (a: Vec, b: Vec, t: number): Vec => add(a, scale(sub(b, a), t));

// How much must stay in view across, in metres at the target.
const FIT_WIDTH = { wide: 1.25, bay: 0.86 };

/**
 * The camera for a scroll position from 0 (wide) to 1 (bay) and a screen shape.
 * Narrow screens step back until the shelf fits across.
 */
export function cameraAt(progress: number, aspect: number): CameraPose {
  const { wide, bay } = layout.cameras;
  const t = progress * progress * (3 - 2 * progress);
  const target = mix(wide.target as Vec, bay.target as Vec, t);
  const position = mix(wide.position as Vec, bay.position as Vec, t);
  const fov = wide.fov + (bay.fov - wide.fov) * t;
  const fit = FIT_WIDTH.wide + (FIT_WIDTH.bay - FIT_WIDTH.wide) * t;

  const away = sub(position, target);
  const distance = Math.hypot(...away);
  const halfHeight = Math.tan((fov * Math.PI) / 360);
  const needed = fit / 2 / (halfHeight * aspect);
  const pulled = Math.max(distance, needed);
  return {
    position: add(target, scale(normalise(away), pulled)),
    target,
    fov,
  };
}

/** Where a point lands on screen, from 0 to 1 across and down. */
export function project(pose: CameraPose, aspect: number, point: Vec) {
  const forward = normalise(sub(pose.target, pose.position));
  const right = normalise(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const relative = sub(point, pose.position);
  const depth = dot(relative, forward);
  const halfHeight = Math.tan((pose.fov * Math.PI) / 360) * depth;
  const x = dot(relative, right) / (halfHeight * aspect);
  const y = dot(relative, up) / halfHeight;
  return { x: (x + 1) / 2, y: (1 - y) / 2, depth };
}
