import { describe, expect, it } from "vitest";
import layout from "./layout.json";
import {
  arrangeShelf,
  homeDistance,
  restingPlace,
  slideLimit,
  stepPlace,
  VIEW_HEIGHT,
  zoomRange,
} from "./shelf";

const keys = (count: number) =>
  Array.from({ length: count }, (_, index) => `product-${index}`);

const FOV = 35;

describe("arrangeShelf", () => {
  it("stands every product on the eye-level board", () => {
    const { slots } = arrangeShelf(keys(5));
    expect(new Set(slots.map((slot) => slot.position[1])).size).toBe(1);
    expect(slots[0].position[1]).toBeCloseTo(
      layout.shelf.boards[1] + layout.shelf.board / 2,
    );
  });

  it("keeps the row inside the shelf, centred and evenly spaced", () => {
    const xs = arrangeShelf(keys(5)).slots.map((s) => s.position[0]);
    const inner = layout.shelf.width / 2 - layout.shelf.panel;
    for (const x of xs) expect(Math.abs(x)).toBeLessThan(inner - 0.03);
    expect(xs[0] + xs[4]).toBeCloseTo(0);
    expect(xs[1] - xs[0]).toBeCloseTo(xs[4] - xs[3]);
  });

  it("keeps a single product in the middle", () => {
    const { slots, row } = arrangeShelf(keys(1));
    expect(slots[0].position[0]).toBeCloseTo(0);
    expect(row).toEqual([0, 0]);
  });
});

describe("framing", () => {
  it("shows a product at about 45% of the view's height", () => {
    // The tallest model is 0.17 m.
    expect(0.17 / VIEW_HEIGHT).toBeGreaterThan(0.44);
    const distance = homeDistance(FOV);
    const shown = 2 * distance * Math.tan((FOV * Math.PI) / 360);
    expect(shown).toBeCloseTo(VIEW_HEIGHT);
  });

  it("lets a phone slide to the ends of a long row", () => {
    const shelf = arrangeShelf(keys(5));
    const limit = slideLimit(shelf, homeDistance(FOV), FOV, 0.5);
    expect(limit).toBeGreaterThan(0.2);
    // At the limit the first product is in view.
    const halfView = homeDistance(FOV) * Math.tan((FOV * Math.PI) / 360) * 0.5;
    expect(-limit - halfView).toBeLessThan(shelf.row[0]);
  });

  it("does not slide when the whole row fits a wide screen", () => {
    const shelf = arrangeShelf(keys(2));
    expect(slideLimit(shelf, homeDistance(FOV), FOV, 2.2)).toBe(0);
  });

  it("zooms between close up and the whole unit", () => {
    const { min, max } = zoomRange(FOV, 0.5);
    expect(min).toBeLessThan(homeDistance(FOV));
    expect(max).toBeGreaterThan(homeDistance(FOV));
    expect(max).toBeLessThanOrEqual(3);
  });
});

describe("sliding", () => {
  const shelf = arrangeShelf(keys(4));
  const xs = shelf.slots.map((slot) => slot.position[0]);

  it("comes to rest on the nearest product", () => {
    expect(restingPlace(shelf, xs[1] + 0.04, 1)).toBeCloseTo(xs[1]);
    expect(restingPlace(shelf, xs[2] - 0.04, 1)).toBeCloseTo(xs[2]);
  });

  it("stays inside the limit at the ends", () => {
    expect(restingPlace(shelf, -5, 0.2)).toBeCloseTo(-0.2);
    expect(restingPlace(shelf, 0.3, 0)).toBe(0);
  });

  it("steps one product at a time and stops at the last", () => {
    expect(stepPlace(shelf, xs[0], 1, 1)).toBeCloseTo(xs[1]);
    expect(stepPlace(shelf, xs[3], 1, 1)).toBeCloseTo(xs[3]);
    expect(stepPlace(shelf, xs[2], -1, 1)).toBeCloseTo(xs[1]);
  });
});
