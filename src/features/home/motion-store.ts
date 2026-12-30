"use client";

import { useSyncExternalStore } from "react";

// The home page's motion state, shared by the page's motion and the live hero:
// the visitor's reduced-motion setting, and "Pause motion", which lasts for the
// visit in session storage. Both are read the way React reads an outside
// store, so the server's HTML and the first render agree.

const STORAGE = "kenta-home-motion";
const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(change: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

/** True on the server, so nothing moves before the browser has said. */
export const useReducedMotion = () =>
  useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => true,
  );

const listeners = new Set<() => void>();
let pausedNow: boolean | null = null;

function readPaused() {
  if (pausedNow === null) {
    try {
      pausedNow = window.sessionStorage.getItem(STORAGE) === "paused";
    } catch {
      pausedNow = false;
    }
  }
  return pausedNow;
}

export function setPaused(paused: boolean) {
  pausedNow = paused;
  try {
    window.sessionStorage.setItem(STORAGE, paused ? "paused" : "on");
  } catch {
    // Private windows may refuse storage; the choice then lasts for the page.
  }
  for (const listener of listeners) listener();
}

function subscribePaused(change: () => void) {
  listeners.add(change);
  return () => listeners.delete(change);
}

export const usePaused = () =>
  useSyncExternalStore(subscribePaused, readPaused, () => false);

const subscribeNothing = () => () => {};

/** False in the server's HTML and until React has taken over the page. */
export const useMounted = () =>
  useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );

/** Motion is on once the page is live, unless reduced or paused. */
export function useMotionOn() {
  const reduced = useReducedMotion();
  const paused = usePaused();
  const mounted = useMounted();
  return mounted && !reduced && !paused;
}
