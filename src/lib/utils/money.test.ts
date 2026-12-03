import { describe, expect, it } from "vitest";
import { formatXaf } from "./money";

describe("formatXaf", () => {
  it("formats English amounts", () => {
    expect(formatXaf(22000, "en")).toBe("22,000 FCFA");
  });

  it("formats French amounts with a space separator", () => {
    expect(formatXaf(22000, "fr").replace(/\s/g, " ")).toBe("22 000 FCFA");
  });

  it("rejects fractions", () => {
    expect(() => formatXaf(10.5, "en")).toThrow(RangeError);
  });
});
