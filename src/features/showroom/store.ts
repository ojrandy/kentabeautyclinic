import { create } from "zustand";
import type { ProductSlug } from "./types";

/**
 * Product focus: exploring → focusing → focused → returning → exploring.
 *
 * `target` says where the motion is heading, and the scene moves `progress`
 * towards it. Reversing halfway only changes `target`, so an interruption can
 * never leave a product stranded or the page locked.
 */
export type FocusPhase = "exploring" | "focusing" | "focused" | "returning";

type FocusState = {
  slug: ProductSlug | null;
  itemId: number | null;
  /** Where the motion is heading: 1 in front of the camera, 0 on the shelf. */
  target: 0 | 1;
  progress: number;
  /** Turn added by dragging or the turn buttons, in radians. */
  spin: number;
  tilt: number;
  /** A product asked for while another was still returning. */
  queued: { slug: ProductSlug; itemId: number } | null;
  /** Hovered or keyboard-focused item, for the highlight. */
  hoverId: number | null;
  open: (slug: ProductSlug, itemId: number, instant?: boolean) => void;
  close: () => void;
  setProgress: (progress: number) => void;
  turn: (spin: number, tilt?: number) => void;
  hover: (itemId: number | null) => void;
};

export const useFocus = create<FocusState>((set, get) => ({
  slug: null,
  itemId: null,
  target: 0,
  progress: 0,
  spin: 0,
  tilt: 0,
  queued: null,
  hoverId: null,
  open(slug, itemId, instant = false) {
    const state = get();
    if (state.slug === slug && state.target === 1) return;
    if (state.slug === slug && state.itemId === itemId && state.progress > 0) {
      // Still on its way back: turn it round.
      set({ target: 1, queued: null });
      return;
    }
    if (state.slug && state.progress > 0) {
      // Another product is out. Send it back first, then bring this one.
      set({ target: 0, queued: { slug, itemId } });
      return;
    }
    set({
      slug,
      itemId,
      target: 1,
      progress: instant ? 1 : 0,
      spin: 0,
      tilt: 0,
      queued: null,
    });
  },
  close() {
    set({ target: 0, queued: null });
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
        slug: state.queued.slug,
        itemId: state.queued.itemId,
        target: 1,
        progress: 0,
        spin: 0,
        tilt: 0,
        queued: null,
      });
    } else {
      set({ slug: null, itemId: null, progress: 0, spin: 0, tilt: 0 });
    }
  },
  turn(spin, tilt = 0) {
    set((state) => ({
      spin: state.spin + spin,
      tilt: Math.max(-0.5, Math.min(0.5, state.tilt + tilt)),
    }));
  },
  hover(itemId) {
    set({ hoverId: itemId });
  },
}));

export function phaseOf(
  state: Pick<FocusState, "slug" | "target" | "progress">,
): FocusPhase {
  if (!state.slug) return "exploring";
  if (state.target === 1) return state.progress >= 1 ? "focused" : "focusing";
  return state.progress <= 0 ? "exploring" : "returning";
}
