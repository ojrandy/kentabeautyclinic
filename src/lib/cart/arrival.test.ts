import { describe, expect, it } from "vitest";
import { flightStart } from "./arrival";

const viewport = { width: 390, height: 844 };
const button = { x: 200, y: 700, width: 160, height: 48 };
const fromButton = { x: 248, y: 684, width: 64, height: 80 };

describe("flightStart", () => {
  it("leaves from the page photo when it is on screen", () => {
    const photo = { x: 16, y: 80, width: 358, height: 448 };
    expect(flightStart(photo, button, viewport)).toEqual(photo);
  });

  it("leaves from the photo when half of it is still showing", () => {
    const photo = { x: 16, y: -224, width: 358, height: 448 };
    expect(flightStart(photo, button, viewport)).toEqual(photo);
  });

  it("leaves from the button when the photo is mostly scrolled away", () => {
    const photo = { x: 16, y: -300, width: 358, height: 448 };
    expect(flightStart(photo, button, viewport)).toEqual(fromButton);
  });

  it("leaves from the button when the photo is off screen or missing", () => {
    const below = { x: 16, y: 900, width: 358, height: 448 };
    expect(flightStart(below, button, viewport)).toEqual(fromButton);
    expect(flightStart(null, button, viewport)).toEqual(fromButton);
  });

  it("leaves from the button when the photo has no size", () => {
    const hidden = { x: 0, y: 0, width: 0, height: 0 };
    expect(flightStart(hidden, button, viewport)).toEqual(fromButton);
  });
});
