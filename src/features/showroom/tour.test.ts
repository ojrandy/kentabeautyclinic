import { beforeEach, describe, expect, test } from "vitest";
import { placeUrl, readPlace } from "./address";
import { settledView, useDirector } from "./director";
import { coverFrame, pinPosition, shapeFor } from "./geometry";
import { HALL_KEYS, MOVES, type View } from "./halls";
import {
  anchorProgress,
  likelyNext,
  route,
  stepAt,
  TOUR,
  tourStep,
  tourView,
} from "./tour";

const director = () => useDirector.getState();

/** Lands every move until the director rests, and lists what it played. */
function settle() {
  const played: string[] = [];
  for (let guard = 0; guard < 20; guard++) {
    const move = director().move;
    if (!move) return played;
    played.push(`${move.from}>${move.to}:${move.kind}`);
    director().arrive(move.id);
  }
  throw new Error("The director never settled");
}

describe("routes between views", () => {
  test("every rendered clip is used, both ways", () => {
    for (const [from, to] of MOVES) {
      expect(route(from, to, true)).toEqual({ to, kind: "clip" });
      expect(route(to, from, true)).toEqual({ to: from, kind: "clip" });
    }
  });

  test("halls apart are reached by a cut, not a string of walks", () => {
    expect(route("entrance", "lounge", true)).toEqual({
      to: "lounge",
      kind: "cut",
    });
  });

  test("the closed building opens before anything else", () => {
    expect(route("showroom-closed", "lounge", true)).toEqual({
      to: "showroom-open",
      kind: "clip",
    });
  });

  test("the still tier cuts straight to the target", () => {
    expect(route("showroom-closed", "lounge", false)).toEqual({
      to: "lounge",
      kind: "cut",
    });
  });

  test("standing still is no move", () => {
    expect(route("soap-bar", "soap-bar", true)).toBeNull();
  });
});

describe("tour position", () => {
  test("each stop owns an equal share of the scroll, in tour order", () => {
    expect(TOUR).toEqual(["showroom-open", ...HALL_KEYS]);
    expect(stepAt(0)).toBe(0);
    expect(stepAt(1)).toBe(TOUR.length - 1);
    expect(stepAt(-3)).toBe(0);
    for (let step = 0; step < TOUR.length; step++) {
      expect(stepAt(anchorProgress(step))).toBe(step);
      expect(tourStep(tourView(step))).toBe(step);
    }
    expect(tourStep("showroom-closed")).toBe(0);
  });

  test("the next likely clip follows the tour", () => {
    expect(likelyNext("showroom-closed")).toBe("showroom-open");
    expect(likelyNext("showroom-open")).toBe("entrance");
    expect(likelyNext("glow-oil")).toBe("routine-table");
    expect(likelyNext("counter")).toBeNull();
  });
});

describe("showroom levels", () => {
  beforeEach(() => director().start("showroom-closed", true));

  test("entering a hall lifts the roof, then flies in", () => {
    director().go("face-care", "free");
    expect(settle()).toEqual([
      "showroom-closed>showroom-open:clip",
      "showroom-open>face-care:clip",
    ]);
    expect(director()).toMatchObject({ view: "face-care", mode: "free" });
  });

  test("leaving a hall flies back up", () => {
    director().start("lounge", true);
    director().go("showroom-open", "free");
    expect(settle()).toEqual(["lounge>showroom-open:clip"]);
  });

  test("switching halls walks to a neighbour and cuts to one far away", () => {
    director().start("body-care", true);
    director().go("soap-bar", "free");
    expect(settle()).toEqual(["body-care>soap-bar:clip"]);
    director().go("counter", "free");
    expect(settle()).toEqual(["soap-bar>counter:cut"]);
  });

  test("a new target mid-clip waits for the clip to land", () => {
    director().start("showroom-open", true);
    director().go("entrance", "tour");
    const first = director().move;
    director().go("face-care", "tour");
    expect(director().move).toBe(first);
    expect(settledView(director())).toBeNull();
    expect(settle()).toEqual([
      "showroom-open>entrance:clip",
      "entrance>face-care:clip",
    ]);
  });

  test("going back mid-clip lands, then plays the reverse", () => {
    director().start("showroom-open", true);
    director().go("soap-bar", "free");
    director().go("showroom-open", "free");
    expect(settle()).toEqual([
      "showroom-open>soap-bar:clip",
      "soap-bar>showroom-open:clip",
    ]);
    expect(settledView(director())).toBe("showroom-open");
  });

  test("scrolling rejoins the tour from the hall the visitor is in", () => {
    director().start("showroom-open", true);
    director().go("glow-oil", "free");
    settle();
    director().go(tourView(tourStep("glow-oil") + 1), "tour");
    expect(settle()).toEqual(["glow-oil>routine-table:clip"]);
    expect(director().mode).toBe("tour");
  });

  test("fast scrolling skips the halls in between", () => {
    director().start("entrance", true);
    // The first step starts a walk; by the time it lands the visitor is far
    // ahead, so one cut skips the rest.
    for (const hall of HALL_KEYS.slice(1)) director().go(hall, "tour");
    expect(settle()).toEqual([
      "entrance>face-care:clip",
      "face-care>counter:cut",
    ]);
  });

  test("a stale or repeated arrival changes nothing", () => {
    director().start("showroom-open", true);
    director().go("entrance", "tour");
    const move = director().move!;
    director().arrive(move.id + 100);
    expect(director().move).toBe(move);
    director().arrive(move.id);
    director().arrive(move.id);
    expect(director().view).toBe("entrance");
  });

  test("the still tier cuts every move", () => {
    director().start("showroom-closed", false);
    director().go("treatments", "free");
    expect(settle()).toEqual(["showroom-closed>treatments:cut"]);
  });
});

describe("frame", () => {
  test("covers the stage and stays centred", () => {
    for (const stage of [
      { width: 360, height: 676 },
      { width: 390, height: 780 },
      { width: 768, height: 960 },
      { width: 1440, height: 820 },
      { width: 844, height: 326 },
    ]) {
      const frame = coverFrame(stage, shapeFor(stage));
      expect(frame.width).toBeGreaterThanOrEqual(stage.width - 0.001);
      expect(frame.height).toBeGreaterThanOrEqual(stage.height - 0.001);
      expect(frame.left * 2 + frame.width).toBeCloseTo(stage.width);
      expect(frame.top * 2 + frame.height).toBeCloseTo(stage.height);
    }
  });

  test("a pin cropped off the stage is pulled back on", () => {
    const stage = { width: 844, height: 300 };
    const frame = coverFrame(stage, "landscape");
    const pin = pinPosition(frame, stage, [0.36, 0.0, 0.38, 0.04], 22);
    expect(pin.y).toBe(22);
  });
});

describe("address", () => {
  test("reads a hall and product, and ignores unknown halls", () => {
    expect(readPlace("?hall=lounge&product=rose-glow-serum")).toEqual({
      hall: "lounge",
      product: "rose-glow-serum",
    });
    expect(readPlace("?hall=attic")).toEqual({ hall: null, product: null });
  });

  test("changes the place and keeps other parameters", () => {
    const url = placeUrl("https://x.test/en?utm=a&hall=entrance", {
      hall: "soap-bar",
      product: "coffee-scrub",
    });
    expect(url.search).toBe("?utm=a&hall=soap-bar&product=coffee-scrub");
    const cleared = placeUrl(url.href, { hall: null, product: null });
    expect(cleared.search).toBe("?utm=a");
  });

  test("every view has a place", () => {
    const views: View[] = ["showroom-closed", "showroom-open", ...HALL_KEYS];
    for (const view of views) expect(tourStep(view)).toBeGreaterThanOrEqual(0);
  });
});
