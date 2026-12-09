import { create } from "zustand";
import type { HallKey } from "./halls";

/**
 * Product focus: exploring → focusing → focused → returning → exploring.
 *
 * `target` says where the motion is heading, and the scene moves `progress`
 * towards it. Reversing halfway only changes `target`, so an interruption can
 * never leave a product stranded or the page locked.
 */
export type FocusPhase = "exploring" | "focusing" | "focused" | "returning";

type Origin = { key: string; hall: HallKey };

type FocusState = {
  /** The product's showroom key. */
  key: string | null;
  /** The hall it lifts from, which places it over its rendered copy. */
  hall: HallKey | null;
  /** Where the motion is heading: 1 in front of the camera, 0 on the shelf. */
  target: 0 | 1;
  progress: number;
  /** Turn added by dragging or the turn buttons, in radians. */
  spin: number;
  tilt: number;
  /** A product asked for while another was still returning. */
  queued: Origin | null;
  /** Hovered or keyboard-focused product key, for the highlight. */
  hovered: string | null;
  /**
   * The product last sent back to the shelf. Its pin was gone while the
   * product was out, so focus fell to the page; the pin takes it back.
   */
  returned: string | null;
  open: (key: string, hall: HallKey, instant?: boolean) => void;
  close: () => void;
  setProgress: (progress: number) => void;
  turn: (spin: number, tilt?: number) => void;
  hover: (key: string | null) => void;
};

export const useFocus = create<FocusState>((set, get) => ({
  key: null,
  hall: null,
  target: 0,
  progress: 0,
  spin: 0,
  tilt: 0,
  queued: null,
  hovered: null,
  returned: null,
  open(key, hall, instant = false) {
    const state = get();
    if (state.key === key && state.target === 1) return;
    if (state.key === key && state.hall === hall && state.progress > 0) {
      // Still on its way back: turn it round.
      set({ target: 1, queued: null });
      return;
    }
    if (state.key && state.progress > 0) {
      // Another product is out. Send it back first, then bring this one.
      set({ target: 0, queued: { key, hall } });
      return;
    }
    set({
      key,
      hall,
      target: 1,
      progress: instant ? 1 : 0,
      spin: 0,
      tilt: 0,
      queued: null,
      returned: null,
    });
  },
  close() {
    set((state) => ({ target: 0, queued: null, returned: state.key }));
  },
  setProgress(progress) {
    const state = get();
    if (progress > 0 || state.target === 1) {
      set({ progress });
      return;
    }
    // Back on the shelf.
    if (state.queued) {
      set({
        key: state.queued.key,
        hall: state.queued.hall,
        target: 1,
        progress: 0,
        spin: 0,
        tilt: 0,
        queued: null,
      });
    } else {
      set({
        key: null,
        hall: null,
        progress: 0,
        spin: 0,
        tilt: 0,
      });
    }
  },
  turn(spin, tilt = 0) {
    set((state) => ({
      spin: state.spin + spin,
      tilt: Math.max(-0.5, Math.min(0.5, state.tilt + tilt)),
    }));
  },
  hover(key) {
    set({ hovered: key });
  },
}));

export function phaseOf(
  state: Pick<FocusState, "key" | "target" | "progress">,
): FocusPhase {
  if (!state.key) return "exploring";
  if (state.target === 1) return state.progress >= 1 ? "focused" : "focusing";
  return state.progress <= 0 ? "exploring" : "returning";
}
