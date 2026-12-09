import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import media from "./generated/media.json";
import taps from "./generated/taps.json";
import { HALL_KEYS, MOVES, VIEWS } from "./halls";
import {
  SHAPES,
  envPlacement,
  hallAreasFor,
  measureBudgets,
  productTapsFor,
  renderCamera,
  renderUrls,
} from "./renders";

const publicFile = (url: string) => join("public", url);
const bytes = (url: string) => statSync(publicFile(url)).size;
const models = "public/models/products";
const largestModel = Math.max(
  ...readdirSync(models)
    .filter((file) => file.endsWith(".glb"))
    .map((file) => statSync(join(models, file)).size),
);

describe("showroom renders", () => {
  test("every still exists in both shapes and formats", () => {
    for (const view of VIEWS)
      for (const shape of SHAPES)
        for (const format of ["avif", "webp"] as const)
          expect(
            existsSync(publicFile(renderUrls.still(view, shape, format))),
            `${view} ${shape} ${format}`,
          ).toBe(true);
  });

  test("every move has a clip both ways in both shapes", () => {
    for (const [from, to] of MOVES)
      for (const shape of SHAPES) {
        expect(
          existsSync(publicFile(renderUrls.clip(from, to, shape))),
          `${from}--${to}`,
        ).toBe(true);
        expect(
          existsSync(publicFile(renderUrls.clip(to, from, shape))),
          `${to}--${from}`,
        ).toBe(true);
      }
  });

  test("every hall has a mask, an environment map, cameras and an area", () => {
    for (const hall of HALL_KEYS) {
      expect(existsSync(publicFile(renderUrls.env(hall)))).toBe(true);
      expect(envPlacement(hall)).toBeDefined();
      for (const shape of SHAPES) {
        expect(existsSync(publicFile(renderUrls.mask(hall, shape)))).toBe(true);
        expect(renderCamera(hall, shape)).toBeDefined();
        expect(hallAreasFor(shape)[hall]).toHaveLength(4);
      }
    }
    for (const shape of SHAPES)
      expect(renderCamera("showroom", shape)).toBeDefined();
  });

  test("tap areas lie inside the image", () => {
    for (const hall of HALL_KEYS)
      for (const shape of SHAPES)
        for (const tap of productTapsFor(hall, shape)) {
          expect(tap.polygon.length).toBeGreaterThanOrEqual(3);
          for (const [x, y] of tap.polygon) {
            expect(x).toBeGreaterThanOrEqual(0);
            expect(x).toBeLessThanOrEqual(1);
            expect(y).toBeGreaterThanOrEqual(0);
            expect(y).toBeLessThanOrEqual(1);
          }
          expect(tap.matrix).toHaveLength(16);
        }
  });

  test("the live product's matrix stands it upright over its copy", () => {
    for (const hall of HALL_KEYS)
      for (const shape of SHAPES)
        for (const tap of productTapsFor(hall, shape)) {
          // The second column is where the model's up axis points: world up.
          const [x, y, z] = tap.matrix.slice(4, 7);
          expect(y, `${hall} ${shape} ${tap.slug}`).toBeGreaterThan(0.99);
          expect(Math.hypot(x, z)).toBeLessThan(0.05);
        }
  });

  test("every showcased product can be tapped in both shapes", () => {
    expect(Object.keys(taps.products).sort()).toEqual([...HALL_KEYS].sort());
    for (const hall of HALL_KEYS) {
      const [landscape, portrait] = SHAPES.map((shape) =>
        productTapsFor(hall, shape)
          .map((tap) => tap.slug)
          .sort(),
      );
      expect(landscape.length, hall).toBeGreaterThan(0);
      expect(portrait, hall).toEqual(landscape);
    }
  });

  test("media.json matches the files on disk", () => {
    for (const [view, shapes] of Object.entries(media.stills))
      for (const [shape, size] of Object.entries(shapes))
        expect(
          bytes(renderUrls.still(view, shape as "landscape", "avif")),
        ).toBe(size.avif);
  });

  test("every download budget is met on a phone", () => {
    for (const row of measureBudgets(bytes, largestModel))
      expect(row.bytes, row.measure).toBeLessThanOrEqual(row.budget);
  });

  test("clips are 0.8 to 1.5 seconds at 30 fps", () => {
    for (const shapes of Object.values(media.clips))
      for (const { frames } of Object.values(shapes)) {
        expect(frames / 30).toBeGreaterThanOrEqual(0.8);
        expect(frames / 30).toBeLessThanOrEqual(1.5);
      }
  });
});
