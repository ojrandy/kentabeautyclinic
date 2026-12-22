import { describe, expect, it } from "vitest";
import {
  axisNumber,
  longBucketDate,
  niceScale,
  periodLabel,
  shortBucket,
} from "./chart";

describe("niceScale", () => {
  it("rounds the top up to a clean step", () => {
    expect(niceScale(18_250)).toEqual({
      top: 20_000,
      ticks: [0, 5_000, 10_000, 15_000, 20_000],
    });
    expect(niceScale(3)).toEqual({ top: 3, ticks: [0, 1, 2, 3] });
    expect(niceScale(1_240_000).top).toBe(1_500_000);
  });

  it("has a single tick when nothing sold", () => {
    expect(niceScale(0)).toEqual({ top: 0, ticks: [0] });
  });
});

describe("labels", () => {
  it("writes axis numbers in full under 10,000", () => {
    expect(axisNumber(5_000, "en")).toBe("5,000");
    expect(axisNumber(20_000, "en")).toBe("20k");
  });

  it("keeps the clinic's hours and dates", () => {
    expect(shortBucket("2026-03-02T09:00:00", "hour", "en")).toBe("09:00");
    expect(shortBucket("2026-03-02T00:00:00", "day", "en")).toBe("2 Mar");
    expect(longBucketDate("2026-03-02T23:00:00", "hour", "en")).toBe(
      "23:00–00:00",
    );
    expect(longBucketDate("2026-03-02T00:00:00", "day", "en")).toBe(
      "Mon, 2 Mar 2026",
    );
  });

  it("names a period", () => {
    expect(periodLabel("2026-12-22", "2026-12-22", "en")).toBe("22 Dec 2026");
    expect(periodLabel("2026-12-16", "2026-12-22", "en")).toMatch(
      /^16\s–\s22 Dec 2026$/u,
    );
  });
});
