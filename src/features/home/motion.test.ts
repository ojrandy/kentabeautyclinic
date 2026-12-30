import { describe, expect, it } from "vitest";
import { currentChapter, progressThrough, wordsLit } from "./motion";

describe("progressThrough", () => {
  it("is 0 before the section reaches the start line and 1 after it passes the end", () => {
    expect(progressThrough(1000, 400, 800)).toBe(0);
    expect(progressThrough(-1000, 400, 800)).toBe(1);
  });

  it("moves evenly in between", () => {
    // From 680 (0.85 × 800) to 0 (0.5 × 800 − 400): halfway is 340.
    expect(progressThrough(340, 400, 800)).toBeCloseTo(0.5);
  });
});

describe("wordsLit", () => {
  it("lights none at the start, all at the end, and rounds up between", () => {
    expect(wordsLit(0, 10)).toBe(0);
    expect(wordsLit(0.01, 10)).toBe(1);
    expect(wordsLit(1, 10)).toBe(10);
  });
});

describe("currentChapter", () => {
  it("picks the chapter nearest the middle of the screen", () => {
    const chapters = [
      { top: -900, height: 600 },
      { top: 100, height: 600 },
      { top: 900, height: 600 },
    ];
    expect(currentChapter(chapters, 800)).toBe(1);
    expect(currentChapter([], 800)).toBe(-1);
  });
});
