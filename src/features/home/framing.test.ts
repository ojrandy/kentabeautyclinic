import { describe, expect, it } from "vitest";
import { coverFrame, textureCrop } from "./framing";

const image = { width: 1920, height: 1080 };

describe("coverFrame", () => {
  it("fills a wider box by width and crops the middle of the height", () => {
    const frame = coverFrame(
      image,
      { width: 2400, height: 900 },
      { x: 1, y: 0.5 },
    );
    expect(frame.width).toBe(2400);
    expect(frame.height).toBe(1350);
    expect(frame.left).toBe(0);
    expect(frame.top).toBe(225);
  });

  it("keeps the right edge of a narrower box when anchored right", () => {
    const frame = coverFrame(
      image,
      { width: 1200, height: 900 },
      { x: 1, y: 0.5 },
    );
    expect(frame.height).toBe(900);
    expect(frame.width).toBe(1600);
    expect(frame.left).toBe(400);
    expect(frame.top).toBe(0);
  });

  it("keeps the bottom of a square box over a portrait image", () => {
    const frame = coverFrame(
      { width: 1080, height: 1920 },
      { width: 390, height: 390 },
      { x: 0.5, y: 1 },
    );
    expect(frame.width).toBeCloseTo(390);
    expect(frame.height).toBeCloseTo(693.33, 1);
    expect(frame.top).toBeCloseTo(303.33, 1);
  });
});

describe("textureCrop", () => {
  it("shows the same part of the image, counted from the bottom", () => {
    const box = { width: 1200, height: 900 };
    const crop = textureCrop(coverFrame(image, box, { x: 1, y: 0.5 }), box);
    expect(crop.repeat[0]).toBeCloseTo(0.75);
    expect(crop.repeat[1]).toBeCloseTo(1);
    expect(crop.offset[0]).toBeCloseTo(0.25);
    expect(crop.offset[1]).toBeCloseTo(0);
  });
});
