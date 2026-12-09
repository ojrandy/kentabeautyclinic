import { describe, expect, it } from "vitest";
import layout from "./layout.json";
import { arrangeShelf, fitDistance } from "./shelf";

const keys = (count: number) =>
  Array.from({ length: count }, (_, index) => `product-${index}`);

describe("arrangeShelf", () => {
  it("puts every product on the eye-level board of a wide screen", () => {
    const { slots } = arrangeShelf(keys(5), false);
    const heights = new Set(slots.map((slot) => slot.position[1]));
    expect(heights.size).toBe(1);
    expect(slots[0].position[1]).toBeCloseTo(
      layout.shelf.boards[1] + layout.shelf.board / 2,
    );
  });

  it("keeps the row inside the shelf, centred and evenly spaced", () => {
    const xs = arrangeShelf(keys(5), false).slots.map((s) => s.position[0]);
    const inner = layout.shelf.width / 2 - layout.shelf.panel;
    for (const x of xs) expect(Math.abs(x)).toBeLessThan(inner - 0.03);
    expect(xs[0] + xs[4]).toBeCloseTo(0);
    expect(xs[1] - xs[0]).toBeCloseTo(xs[4] - xs[3]);
  });

  it("stands two to a board on a tall screen", () => {
    const { slots } = arrangeShelf(keys(5), true);
    const rows = slots.map((slot) => slot.position[1]);
    expect(new Set(rows).size).toBe(3);
    expect(rows.filter((y) => y === rows[0])).toHaveLength(2);
    // The last one stands alone in the middle of its board.
    expect(slots[4].position[0]).toBeCloseTo(0);
  });

  it("keeps a single product in the middle", () => {
    const { slots } = arrangeShelf(keys(1), true);
    expect(slots[0].position[0]).toBeCloseTo(0);
  });
});

describe("fitDistance", () => {
  it("stands further back for a narrow canvas", () => {
    const span = { width: 0.6, height: 0.3 };
    expect(fitDistance(span, 35, 0.5)).toBeGreaterThan(
      fitDistance(span, 35, 1.8),
    );
  });
});
