"use client";

import { Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useSyncExternalStore } from "react";
import { currentChapter, progressThrough, wordsLit } from "../motion";

const STORAGE = "kenta-home-motion";
const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(change: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}
const reducedNow = () => window.matchMedia(REDUCED).matches;

// "Pause motion" lasts for the visit, in session storage, and is read the
// way React reads any outside store, so the server's HTML and the first
// render agree.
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

function setPausedNow(paused: boolean) {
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

const subscribeNothing = () => () => {};

/**
 * The home page's motion: sections rise in, the statement's words light up,
 * the chapter rail follows the chapter in view and the showroom grows. It
 * only adds to a page that is whole without it, and stays off for reduced
 * motion or after "Pause motion", which lasts for the visit. The page's root
 * carries data-motion, which the 3D hero (H.5) reads too.
 */
export function HomeMotion() {
  const t = useTranslations("home.motion");
  const reduced = useSyncExternalStore(
    subscribeReduced,
    reducedNow,
    () => true,
  );
  const paused = useSyncExternalStore(subscribePaused, readPaused, () => false);
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );

  const on = mounted && !reduced && !paused;

  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-home]");
    if (!root) return;
    const reveals = [
      ...root.querySelectorAll<HTMLElement>("[data-reveal], [data-draw]"),
    ];
    const words = [...root.querySelectorAll<HTMLElement>("[data-word]")];
    const statement = root.querySelector<HTMLElement>("[data-statement]");
    const rail = root.querySelector<HTMLElement>("[data-rail]");
    const railItems = [
      ...root.querySelectorAll<HTMLElement>("[data-rail-item]"),
    ];
    const chapters = [...root.querySelectorAll<HTMLElement>("[data-chapter]")];
    const grow = root.querySelector<HTMLElement>("[data-grow]");

    if (!on) {
      root.dataset.motion = "off";
      for (const item of railItems) delete item.dataset.current;
      return;
    }

    // What is already on screen is shown at once, so nothing blinks out.
    const viewport = window.innerHeight;
    for (const element of reveals) {
      if (element.getBoundingClientRect().top < viewport * 0.9)
        element.dataset.shown = "";
    }
    root.dataset.motion = "on";

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.shown = "";
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.12 },
    );
    for (const element of reveals) {
      if (!("shown" in element.dataset)) observer.observe(element);
    }

    let frame = 0;
    function update() {
      frame = 0;
      const height = window.innerHeight;
      if (statement) {
        const box = statement.getBoundingClientRect();
        const lit = wordsLit(
          progressThrough(box.top, box.height, height, 0.8, 0.45),
          words.length,
        );
        words.forEach((word, index) => {
          if (index < lit) word.dataset.lit = "";
          else delete word.dataset.lit;
        });
      }
      if (rail && chapters.length) {
        const boxes = chapters.map((chapter) =>
          chapter.getBoundingClientRect(),
        );
        const current = currentChapter(boxes, height);
        const span = chapters.length > 1 ? chapters.length - 1 : 1;
        rail.style.setProperty("--rail", String(Math.max(0, current) / span));
        railItems.forEach((item, index) => {
          if (index === current) item.dataset.current = "";
          else delete item.dataset.current;
        });
      }
      if (grow) {
        const box = grow.getBoundingClientRect();
        grow.style.setProperty(
          "--grow",
          String(progressThrough(box.top, box.height, height, 1, 0.9)),
        );
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      root.dataset.motion = "off";
    };
  }, [on]);

  const toggle = () => setPausedNow(!paused);

  // Nothing moves for reduced motion, so there is nothing to pause.
  if (!mounted || reduced) return null;
  return (
    <button
      type="button"
      onClick={toggle}
      className="fixed right-4 bottom-4 z-30 flex min-h-11 items-center gap-2 rounded-full border border-line bg-paper/85 px-4 text-sm font-semibold text-forest shadow-raised backdrop-blur hover:bg-paper"
      data-motion-toggle
    >
      {paused ? (
        <Play aria-hidden className="size-4" />
      ) : (
        <Pause aria-hidden className="size-4" />
      )}
      {paused ? t("play") : t("pause")}
    </button>
  );
}
