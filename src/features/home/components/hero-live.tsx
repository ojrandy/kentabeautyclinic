"use client";

import dynamic from "next/dynamic";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils/cn";
import type { HeroShape } from "../framing";
import { useMotionOn } from "../motion-store";
import type { HeroSceneProps, Pointer, Touch } from "../scene/hero-scene";

// Three.js loads only here, and only on the full tier (HOME.md, "Quality tiers").
const HeroScene = dynamic(() => import("../scene/hero-scene"), { ssr: false });

const PORTRAIT = "(orientation: portrait)";
function subscribeShape(change: () => void) {
  const query = window.matchMedia(PORTRAIT);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}
const useShape = (): HeroShape =>
  useSyncExternalStore(
    subscribeShape,
    () => (window.matchMedia(PORTRAIT).matches ? "portrait" : "landscape"),
    () => "landscape",
  );

// Too slow once is too slow for the visit.
let tooSlowForVisit = false;

/** WebGL 2 and no data saver: the full tier's own conditions. */
function capable() {
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  if (connection?.saveData) return false;
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

/** Waits until the still has painted and the browser is idle. */
function afterStill(still: HTMLImageElement | null, then: () => void) {
  let cancelled = false;
  const idle = () => {
    if (cancelled) return;
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(() => !cancelled && then(), { timeout: 2000 });
    } else setTimeout(() => !cancelled && then(), 200);
  };
  const decoded = still
    ? still.decode().catch(() => undefined)
    : Promise.resolve();
  const loaded = new Promise<void>((resolve) => {
    if (document.readyState === "complete") resolve();
    else window.addEventListener("load", () => resolve(), { once: true });
  });
  void Promise.all([decoded, loaded]).then(idle);
  return () => {
    cancelled = true;
  };
}

/** Whether an element is on screen, or within a margin of it. */
function useOnScreen(selector: string, margin: string) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const element = document.querySelector(selector);
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => setOn(Boolean(entry?.isIntersecting)),
      { rootMargin: margin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [selector, margin]);
  return on;
}

/** Pointer position over the page, or the phone's tilt, as -1..1. */
function usePointer(pointer: RefObject<Pointer>) {
  useEffect(() => {
    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (event.clientY / window.innerHeight) * 2 - 1;
    }
    // Only where the browser gives tilt without asking: the hero never asks
    // for a permission (iPhones then simply do not tilt it).
    function tilt(event: DeviceOrientationEvent) {
      if (event.gamma === null || event.beta === null) return;
      pointer.current.x = Math.max(-1, Math.min(1, event.gamma / 30));
      pointer.current.y = Math.max(-1, Math.min(1, (event.beta - 45) / 30));
    }
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("deviceorientation", tilt, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("deviceorientation", tilt);
    };
  }, [pointer]);
}

/** Radians the leaf turns for each pixel dragged. */
const TURN = 0.012;
const FULL = Math.PI * 2;

/**
 * Dragging sideways turns the leaf; let go and it swings on to face front
 * again. A press without a drag sends it round once. Pointing at a product's
 * link picks that product.
 */
function useTouch(
  box: RefObject<HTMLDivElement | null>,
  touch: RefObject<Touch>,
  live: boolean,
) {
  useEffect(() => {
    const area = box.current?.parentElement;
    if (!area || !live) return;
    let last: { x: number; at: number; speed: number; moved: number } | null =
      null;
    const spot = (event: Event) =>
      (event.target as Element).closest<SVGElement>("[data-hero-spot]");
    function down(event: PointerEvent) {
      if (event.button !== 0 || spot(event)) return;
      last = { x: event.clientX, at: event.timeStamp, speed: 0, moved: 0 };
    }
    function move(event: PointerEvent) {
      if (!last) return;
      const by = event.clientX - last.x;
      const time = Math.max(1, event.timeStamp - last.at);
      last = {
        x: event.clientX,
        at: event.timeStamp,
        speed: by / time,
        moved: last.moved + Math.abs(by),
      };
      touch.current.turn += by * TURN;
    }
    function up() {
      if (!last) return;
      const throwBy = last.moved < 6 ? FULL : last.speed * TURN * 250;
      touch.current.turn =
        Math.round((touch.current.turn + throwBy) / FULL) * FULL;
      last = null;
    }
    // The browser took the gesture over to scroll the page.
    function cancel() {
      if (!last) return;
      touch.current.turn = Math.round(touch.current.turn / FULL) * FULL;
      last = null;
    }
    const pick = (event: Event) => {
      touch.current.product = spot(event)?.dataset.heroSpot ?? null;
    };
    const drop = () => {
      touch.current.product = null;
    };
    area.addEventListener("pointerdown", down);
    area.addEventListener("pointerover", pick);
    area.addEventListener("pointerleave", drop);
    area.addEventListener("focusin", pick);
    area.addEventListener("focusout", drop);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      cancel();
      drop();
      area.removeEventListener("pointerdown", down);
      area.removeEventListener("pointerover", pick);
      area.removeEventListener("pointerleave", drop);
      area.removeEventListener("focusin", pick);
      area.removeEventListener("focusout", drop);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
  }, [box, touch, live]);
}

const COARSE = "(pointer: coarse)";
function subscribeCoarse(change: () => void) {
  const query = window.matchMedia(COARSE);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}
const useCoarsePointer = () =>
  useSyncExternalStore(
    subscribeCoarse,
    () => window.matchMedia(COARSE).matches,
    () => true,
  );

/** The scene and its fade. Mounted afresh each time, so it fades in each time. */
function LiveScene(
  props: Omit<HeroSceneProps, "onReady"> & {
    box: { width: number; height: number };
  },
) {
  const [shown, setShown] = useState(false);
  return (
    <div
      className={cn(
        "absolute inset-0 transition-opacity duration-[600ms] ease-enter",
        shown ? "opacity-100" : "opacity-0",
      )}
      data-hero-ready={shown || undefined}
    >
      <HeroScene {...props} onReady={() => setShown(true)} />
    </div>
  );
}

/**
 * The live hero over its still. It loads after the still has painted, fades
 * in once drawn, draws only while the hero is on screen, and closes (freeing
 * its renderer) once the visitor has scrolled past "What we do". Reduced
 * motion, "Pause motion", data saver, no WebGL 2, or a frame rate too low even
 * at the lowest resolution keep the still, and no 3D code is downloaded.
 */
export function HeroLive() {
  const box = useRef<HTMLDivElement>(null);
  const pointer = useRef<Pointer>({ x: 0, y: 0 });
  const touch = useRef<Touch>({ turn: 0, product: null });
  const scroll = useRef(0);
  const motion = useMotionOn();
  const shape = useShape();
  const coarse = useCoarsePointer();
  const [able, setAble] = useState(false);
  const [started, setStarted] = useState(false);
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null,
  );
  const [slow, setSlow] = useState(tooSlowForVisit);
  const heroOnScreen = useOnScreen("[data-hero]", "0px");
  // Kept open through "What we do", so scrolling back is instant.
  const heroNear = useOnScreen("[data-hero]", "200px");
  const chaptersNear = useOnScreen("[data-chapters]", "200px");
  usePointer(pointer);

  // Capability and the still are checked once, in the browser.
  useEffect(() => {
    if (!capable()) return;
    const still = document.querySelector<HTMLImageElement>("[data-hero-still]");
    return afterStill(still, () => {
      setAble(true);
      setStarted(true);
    });
  }, []);

  // The box the image fills, which the scene's camera crops to.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const hero = document.querySelector("[data-hero]");
    if (!hero) return;
    function update() {
      const rect = hero!.getBoundingClientRect();
      scroll.current = Math.min(1, Math.max(0, -rect.top / rect.height));
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const live =
    motion &&
    able &&
    started &&
    !slow &&
    size !== null &&
    (heroNear || chaptersNear);
  useTouch(box, touch, live);

  return (
    <div
      ref={box}
      aria-hidden
      className={cn(
        "absolute inset-0 touch-pan-y select-none",
        live && "cursor-grab active:cursor-grabbing",
      )}
      data-hero-live={live ? "on" : "off"}
    >
      {live && (
        <LiveScene
          shape={shape}
          box={size}
          drawing={heroOnScreen}
          pointer={pointer}
          touch={touch}
          scroll={scroll}
          coarsePointer={coarse}
          onTooSlow={() => {
            tooSlowForVisit = true;
            setSlow(true);
          }}
        />
      )}
    </div>
  );
}
