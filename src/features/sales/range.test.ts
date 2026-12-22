import { describe, expect, it } from "vitest";
import {
  clinicStamp,
  clinicToday,
  parseRange,
  rangeInstants,
  rangeQuery,
} from "./range";

// 22 December 2026 at 23:30 UTC is already 23 December in Buea.
const lateNight = new Date("2026-12-22T23:30:00Z");
const noon = new Date("2026-12-22T11:00:00Z");

describe("clinicToday", () => {
  it("uses Buea's date, not the server's", () => {
    expect(clinicToday(lateNight)).toBe("2026-12-23");
    expect(clinicToday(noon)).toBe("2026-12-22");
  });
});

describe("parseRange", () => {
  it("opens on the last 7 days", () => {
    expect(parseRange({}, noon)).toEqual({
      preset: "7d",
      from: "2026-12-16",
      to: "2026-12-22",
      days: 7,
      bucket: "day",
    });
  });

  it("reads the presets, with hours for one day", () => {
    expect(parseRange({ range: "today" }, lateNight)).toMatchObject({
      from: "2026-12-23",
      to: "2026-12-23",
      days: 1,
      bucket: "hour",
    });
    expect(parseRange({ range: "30d" }, noon)).toMatchObject({
      from: "2026-11-23",
      to: "2026-12-22",
      days: 30,
    });
  });

  it("orders a custom range and keeps it out of the future", () => {
    expect(
      parseRange(
        { range: "custom", from: "2027-01-10", to: "2026-12-01" },
        noon,
      ),
    ).toMatchObject({ from: "2026-12-01", to: "2026-12-22", days: 22 });
  });

  it("cuts a long custom range to 367 days and charts it by week", () => {
    expect(
      parseRange(
        { range: "custom", from: "2020-01-01", to: "2026-12-22" },
        noon,
      ),
    ).toMatchObject({ from: "2025-12-21", days: 367, bucket: "week" });
  });

  it("falls back to 7 days on dates that do not exist", () => {
    for (const from of ["2026-02-30", "26-12-01", "yesterday", undefined]) {
      expect(
        parseRange({ range: "custom", from, to: "2026-12-10" }, noon).preset,
      ).toBe("7d");
    }
  });
});

describe("rangeQuery", () => {
  it("keeps dates only for a custom range", () => {
    expect(rangeQuery({ preset: "30d", from: "a", to: "b" })).toBe("range=30d");
    expect(
      rangeQuery({ preset: "custom", from: "2026-12-01", to: "2026-12-05" }),
    ).toBe("range=custom&from=2026-12-01&to=2026-12-05");
  });
});

describe("rangeInstants and clinicStamp", () => {
  it("turns Buea dates into instants and back", () => {
    expect(rangeInstants({ from: "2026-03-02", to: "2026-03-02" })).toEqual({
      start: "2026-03-01T23:00:00.000Z",
      end: "2026-03-02T23:00:00.000Z",
    });
    expect(clinicStamp("2026-03-01T23:30:00Z")).toBe("2026-03-02 00:30");
  });
});
