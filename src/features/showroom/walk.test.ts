import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HALL_KEYS } from "./halls";
import {
  hallAt,
  hallCentre,
  overviewPose,
  pickCopy,
  rayHitsBox,
  readStock,
  splitByDistance,
  stopShort,
  type StockFile,
} from "./walk";

const size = { radius: 0.05, height: 0.1 };

describe("hallAt", () => {
  it("finds the hall under every hall's centre", () => {
    for (const key of HALL_KEYS) {
      const [x, z] = hallCentre(key);
      expect(hallAt(x, z)).toBe(key);
    }
  });

  it("turns the plan's y into Three's z", () => {
    // The face care gallery is at the front left, by the street (z > 0).
    expect(hallAt(-10, 8)).toBe("face-care");
    expect(hallAt(-10, -8)).toBe("soap-bar");
  });

  it("finds nothing outside the building", () => {
    expect(hallAt(20, 0)).toBeNull();
  });
});

describe("rayHitsBox", () => {
  it("meets a box straight ahead at its front face", () => {
    const hit = rayHitsBox([0, 0.05, 2], [0, 0, -1], [0, 0, 0], size);
    expect(hit).toBeCloseTo(1.95);
  });

  it("misses a box to the side", () => {
    expect(rayHitsBox([1, 0.05, 2], [0, 0, -1], [0, 0, 0], size)).toBeNull();
  });

  it("misses a box behind", () => {
    expect(rayHitsBox([0, 0.05, -2], [0, 0, -1], [0, 0, 0], size)).toBeNull();
  });
});

describe("pickCopy", () => {
  const groups = [
    { hall: "body-care", key: "a", places: Float32Array.from([0, 0, 0, 0]) },
    {
      hall: "body-care",
      key: "b",
      places: Float32Array.from([5, 0, 0, 0, 0, 0, 1, 0]),
    },
  ];
  const sizes = new Map([
    ["a", size],
    ["b", size],
  ]);

  it("picks the nearest copy on the ray", () => {
    expect(pickCopy([0, 0.05, 3], [0, 0, -1], groups, sizes)).toMatchObject({
      group: 1,
      copy: 1,
    });
  });

  it("ignores copies beyond the range", () => {
    expect(pickCopy([0, 0.05, 30], [0, 0, -1], groups, sizes)).toBeNull();
  });
});

describe("splitByDistance", () => {
  it("puts close copies near and the rest far", () => {
    const places = Float32Array.from([0, 0, 0, 0, 10, 0, 0, 0, 1, 1, 0, 0]);
    expect(splitByDistance(places, [0, 1, 0], 3)).toEqual({
      near: [0, 2],
      far: [1],
    });
  });
});

describe("stopShort", () => {
  it("goes all the way when nothing is in the way", () => {
    expect(stopShort(3, null)).toBe(3);
    expect(stopShort(3, 5)).toBe(3);
  });

  it("stops a body's width before a wall", () => {
    expect(stopShort(3, 2, 0.35)).toBeCloseTo(1.65);
    expect(stopShort(3, 0.1, 0.35)).toBe(0);
  });
});

describe("readStock", () => {
  it("refuses places that are not in fours", () => {
    expect(() => readStock({ stock: { x: { a: [1, 2, 3] } } })).toThrow();
  });

  const file = "public/models/showroom/walk/stock.json";
  it.runIf(existsSync(file))("holds every hall's stock inside its hall", () => {
    const groups = readStock(
      JSON.parse(readFileSync(file, "utf8")) as StockFile,
    );
    expect(groups.length).toBeGreaterThan(10);
    for (const group of groups) {
      expect(HALL_KEYS).toContain(group.hall);
      let inside = 0;
      for (let i = 0; i < group.places.length; i += 4) {
        if (hallAt(group.places[i], group.places[i + 2]) === group.hall) {
          inside += 1;
        }
      }
      // Proves the axes: a copy can only stray onto a wall line.
      expect(inside / (group.places.length / 4)).toBeGreaterThan(0.95);
      expect(
        existsSync(`public/models/products/${group.key}.glb`),
        `${group.key} has a model`,
      ).toBe(true);
    }
  });
});

describe("overviewPose", () => {
  it("stands further back on a phone than on a wide screen", () => {
    const wide = overviewPose(50, 16 / 9);
    const phone = overviewPose(50, 390 / 844);
    expect(phone.distance).toBeGreaterThan(wide.distance);
  });

  it("holds the whole width of the building", () => {
    for (const aspect of [390 / 844, 16 / 9]) {
      const { distance } = overviewPose(50, aspect);
      const halfH = Math.atan(Math.tan((50 * Math.PI) / 360) * aspect);
      expect(distance * Math.tan(halfH)).toBeGreaterThanOrEqual(15);
    }
  });
});
