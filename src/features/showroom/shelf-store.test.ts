import { beforeEach, describe, expect, it } from "vitest";
import { useShelfFocus } from "./shelf-store";

const state = () => useShelfFocus.getState();

describe("shelf focus", () => {
  beforeEach(() => state().reset());

  it("lifts a product and puts it back", () => {
    state().open("coffee-scrub");
    expect(state()).toMatchObject({ key: "coffee-scrub", target: 1 });
    state().setProgress(1);
    state().close();
    expect(state().target).toBe(0);
    state().setProgress(0);
    expect(state().key).toBeNull();
  });

  it("sends one product back before lifting the next", () => {
    state().open("coffee-scrub");
    state().setProgress(0.6);
    state().open("whitening-black-soap");
    expect(state()).toMatchObject({ key: "coffee-scrub", target: 0 });
    state().setProgress(0);
    expect(state()).toMatchObject({
      key: "whitening-black-soap",
      target: 1,
      progress: 0,
    });
  });

  it("counts a camera button as moving the shelf", () => {
    expect(state().moved).toBe(false);
    state().send("closer");
    state().send("closer");
    expect(state().moved).toBe(true);
    expect(state().command).toEqual({ action: "closer", count: 2 });
  });
});
