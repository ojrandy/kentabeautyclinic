import { describe, expect, test } from "vitest";
import { cameraAt, project } from "./view";

describe("showroom view", () => {
  test("the camera target lands in the middle of the screen", () => {
    const pose = cameraAt(1, 16 / 10);
    const point = project(pose, 16 / 10, pose.target);
    expect(point.x).toBeCloseTo(0.5);
    expect(point.y).toBeCloseTo(0.5);
  });

  test("a phone keeps the whole shelf width in view", () => {
    const aspect = 390 / 760;
    const pose = cameraAt(1, aspect);
    const left = project(pose, aspect, [-0.405, pose.target[1], 0]);
    const right = project(pose, aspect, [0.405, pose.target[1], 0]);
    expect(left.x).toBeGreaterThan(0);
    expect(right.x).toBeLessThan(1);
  });
});
