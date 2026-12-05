import { beforeEach, describe, expect, test } from "vitest";
import { phaseOf, useFocus } from "./store";

const state = () => useFocus.getState();

beforeEach(() => {
  useFocus.setState({
    slug: null,
    itemId: null,
    target: 0,
    progress: 0,
    spin: 0,
    tilt: 0,
    queued: null,
  });
});

describe("product focus", () => {
  test("goes through every phase and ends where it started", () => {
    state().open("radiant-glow-oil", 3);
    expect(phaseOf(state())).toBe("focusing");
    state().setProgress(1);
    expect(phaseOf(state())).toBe("focused");
    state().close();
    expect(phaseOf(state())).toBe("returning");
    state().setProgress(0.4);
    state().setProgress(0);
    expect(phaseOf(state())).toBe("exploring");
    expect(state().slug).toBeNull();
  });

  test("closing halfway sends the product back from where it is", () => {
    state().open("radiant-glow-oil", 3);
    state().setProgress(0.35);
    state().close();
    expect(state()).toMatchObject({ target: 0, progress: 0.35 });
    expect(phaseOf(state())).toBe("returning");
  });

  test("a second product waits until the first is back", () => {
    state().open("radiant-glow-oil", 3);
    state().setProgress(0.6);
    state().open("whitening-black-soap", 9);
    expect(state()).toMatchObject({ slug: "radiant-glow-oil", target: 0 });
    state().setProgress(0);
    expect(state()).toMatchObject({
      slug: "whitening-black-soap",
      itemId: 9,
      target: 1,
    });
  });

  test("reopening on the way back turns the same product round", () => {
    state().open("radiant-glow-oil", 3);
    state().setProgress(1);
    state().close();
    state().setProgress(0.7);
    state().open("radiant-glow-oil", 3);
    expect(state()).toMatchObject({ target: 1, progress: 0.7, queued: null });
  });

  test("a double click opens once", () => {
    state().open("radiant-glow-oil", 3);
    state().setProgress(0.2);
    state().open("radiant-glow-oil", 3);
    expect(state()).toMatchObject({ target: 1, progress: 0.2, queued: null });
  });

  test("a shared link opens without travelling", () => {
    state().open("whitening-black-soap", 2, true);
    expect(phaseOf(state())).toBe("focused");
  });

  test("tilt stays within limits", () => {
    state().turn(1, 3);
    expect(state().tilt).toBe(0.5);
  });
});
