import { create } from "zustand";

/**
 * The product lifted off the 3D display shelf. As with the hall's focus
 * (store.ts), `target` says where the motion is heading and the scene moves
 * `progress` towards it, so reversing halfway is always smooth.
 */
type ShelfFocus = {
  key: string | null;
  target: 0 | 1;
  progress: number;
  spin: number;
  tilt: number;
  /** A product asked for while another was still going back. */
  queued: string | null;
  hovered: string | null;
  /** Whether the visitor has turned or zoomed the shelf yet. */
  moved: boolean;
  /** The last camera button pressed; `count` makes a repeat press a change. */
  command: { action: CameraAction; count: number; key?: string } | null;
  open: (key: string) => void;
  close: () => void;
  setProgress: (progress: number) => void;
  turn: (spin: number, tilt?: number) => void;
  hover: (key: string | null) => void;
  send: (action: CameraAction) => void;
  /** Slides the view to a product, for a card reached by the keyboard. */
  show: (key: string) => void;
  markMoved: () => void;
  reset: () => void;
};

export type CameraAction =
  "reset" | "closer" | "further" | "left" | "right" | "show";

const idle = {
  key: null,
  target: 0 as const,
  progress: 0,
  spin: 0,
  tilt: 0,
  queued: null,
};

export const useShelfFocus = create<ShelfFocus>((set, get) => ({
  ...idle,
  hovered: null,
  moved: false,
  command: null,
  open(key) {
    const state = get();
    if (state.key === key) {
      set({ target: 1, queued: null });
      return;
    }
    if (state.key && state.progress > 0) {
      set({ target: 0, queued: key });
      return;
    }
    set({ ...idle, key, target: 1 });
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
    set(state.queued ? { ...idle, key: state.queued, target: 1 } : { ...idle });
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
  send(action) {
    set((state) => ({
      moved: true,
      command: { action, count: (state.command?.count ?? 0) + 1 },
    }));
  },
  show(key) {
    set((state) => ({
      command: { action: "show", key, count: (state.command?.count ?? 0) + 1 },
    }));
  },
  markMoved() {
    if (!get().moved) set({ moved: true });
  },
  reset() {
    set({ ...idle, hovered: null, moved: false, command: null });
  },
}));
