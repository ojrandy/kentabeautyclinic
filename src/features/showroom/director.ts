import { create } from "zustand";
import type { View } from "./halls";
import { route, type MoveKind } from "./tour";

/**
 * Where the showroom is and where it is going.
 *
 * `view` is the last view reached. `target` is where the visitor wants to be,
 * from scrolling (the tour) or from clicking (free). A move runs one clip or
 * cut at a time; when it arrives, the director routes on towards the target.
 * Changing the target mid-move never cuts a clip short: the clip lands, then
 * the next move starts from there, so the picture never jumps.
 */
export type Mode = "tour" | "free";

export type Move = { id: number; from: View; to: View; kind: MoveKind };

type DirectorState = {
  view: View;
  target: View;
  move: Move | null;
  mode: Mode;
  /** False on the still tier, where every move is a cut. */
  clips: boolean;
  /** Start at a view with no move, as on page load or a shared link. */
  start: (view: View, clips: boolean) => void;
  go: (target: View, mode: Mode) => void;
  /** The move with this id has finished. Stale ids are ignored. */
  arrive: (id: number) => void;
  setClips: (clips: boolean) => void;
};

let nextId = 1;

function plan(view: View, target: View, clips: boolean): Move | null {
  const step = route(view, target, clips);
  return step ? { id: nextId++, from: view, ...step } : null;
}

export const useDirector = create<DirectorState>((set, get) => ({
  view: "showroom-closed",
  target: "showroom-closed",
  move: null,
  mode: "tour",
  clips: true,
  start(view, clips) {
    set({ view, target: view, move: null, mode: "tour", clips });
  },
  go(target, mode) {
    const state = get();
    if (state.move) {
      set({ target, mode });
      return;
    }
    set({ target, mode, move: plan(state.view, target, state.clips) });
  },
  arrive(id) {
    const state = get();
    if (!state.move || state.move.id !== id) return;
    const view = state.move.to;
    set({ view, move: plan(view, state.target, state.clips) });
  },
  setClips(clips) {
    set({ clips });
  },
}));

/** The view on screen once nothing is moving, or null mid-move. */
export function settledView(state: Pick<DirectorState, "view" | "move">) {
  return state.move ? null : state.view;
}
