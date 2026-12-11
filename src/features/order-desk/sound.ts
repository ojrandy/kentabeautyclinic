"use client";

// A short two-note chime made in the browser, so there is no file to load.
// Browsers start audio only after a tap or key press, so the first one on the
// page unlocks it.

const KEY = "kenta-order-sound";
let context: AudioContext | null = null;
const listeners = new Set<() => void>();

/** For useSyncExternalStore: tells the toggle when the choice changes. */
export function subscribeSound(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function soundEnabled() {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

export function setSoundEnabled(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Storage blocked: the choice lasts until the page closes.
  }
  for (const listener of listeners) listener();
  if (on) unlockAudio();
}

export function unlockAudio() {
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
  } catch {
    context = null;
  }
}

export function chime() {
  if (!context || context.state !== "running") return;
  const now = context.currentTime;
  for (const [index, frequency] of [880, 1320].entries()) {
    const start = now + index * 0.16;
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
    tone.connect(gain).connect(context.destination);
    tone.start(start);
    tone.stop(start + 0.55);
  }
}
