import { create } from "zustand";
import type { HallKey } from "./halls";

/**
 * The live 3D walk's state, shared by the scene and the controls over it.
 * The lifted product itself uses the shelf's store (shelf-store.ts), because
 * the walk and the shelf are never open together and lift the same way.
 */
export type WalkMode = "overview" | "walk";

export type WalkCommand =
  | { kind: "overview" }
  | { kind: "hall"; hall: HallKey }
  | { kind: "turn"; by: number }
  | { kind: "step"; by: number }
  /** Lifts a product from its first copy in the hall, for the keyboard. */
  | { kind: "pick"; key: string };

type WalkState = {
  mode: WalkMode;
  /** The hall the visitor stands in, or hovers over from above. */
  hall: HallKey | null;
  /** The product under the pointer, by model key. */
  hovered: string | null;
  /** Whether the visitor has moved the view yet, which hides the hint. */
  moved: boolean;
  command: (WalkCommand & { count: number }) | null;
  /** The products each hall stocks, by model key, once the stock has loaded. */
  stocked: Partial<Record<HallKey, string[]>>;
  setStocked: (stocked: Partial<Record<HallKey, string[]>>) => void;
  setMode: (mode: WalkMode) => void;
  setHall: (hall: HallKey | null) => void;
  hover: (key: string | null) => void;
  send: (command: WalkCommand) => void;
  markMoved: () => void;
  reset: () => void;
};

export const useWalk = create<WalkState>((set, get) => ({
  mode: "overview",
  hall: null,
  hovered: null,
  moved: false,
  command: null,
  stocked: {},
  setStocked(stocked) {
    set({ stocked });
  },
  setMode(mode) {
    if (get().mode !== mode) set({ mode });
  },
  setHall(hall) {
    if (get().hall !== hall) set({ hall });
  },
  hover(hovered) {
    if (get().hovered !== hovered) set({ hovered });
  },
  send(command) {
    set((state) => ({
      moved: true,
      command: { ...command, count: (state.command?.count ?? 0) + 1 },
    }));
  },
  markMoved() {
    if (!get().moved) set({ moved: true });
  },
  reset() {
    set({
      mode: "overview",
      hall: null,
      hovered: null,
      moved: false,
      command: null,
    });
  },
}));
