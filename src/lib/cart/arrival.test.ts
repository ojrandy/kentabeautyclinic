import { describe, expect, it } from "vitest";
import { driftFrom, flightStart, landingFor } from "./arrival";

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

describe("landingFor", () => {
  const desktop = { width: 1440, height: 900 };
  const drawerLeft = 1024;
  const card = { x: 112, y: 485, width: 286, height: 358 };

  it("lands on the first photo in view and clear of the drawer", () => {
    const underDrawer = { x: 1042, y: 485, width: 286, height: 358 };
    expect(landingFor([underDrawer, card], desktop, drawerLeft)).toBe(1);
  });

  it("finds nowhere when the photos are scrolled away or covered", () => {
    const above = { x: 112, y: -900, width: 286, height: 358 };
    const covered = { x: 900, y: 100, width: 286, height: 358 };
    expect(landingFor([above, covered], desktop, drawerLeft)).toBe(-1);
    expect(landingFor([], desktop, drawerLeft)).toBe(-1);
  });

  it("uses the whole width when there is no drawer", () => {
    const right = { x: 1100, y: 100, width: 286, height: 358 };
    expect(landingFor([right], desktop, Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("driftFrom", () => {
  it("drifts left and up, keeping the size", () => {
    expect(driftFrom({ x: 1048, y: 102, width: 64, height: 80 })).toEqual({
      x: 928,
      y: 86,
      width: 64,
      height: 80,
    });
  });
});
