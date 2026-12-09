"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect, useRef, type RefObject } from "react";
import { anchorProgress, stepAt } from "./tour";

export type TourScroll = {
  /** The tour stop the page is scrolled to now. */
  step: () => number;
  /** Scrolls to the middle of a stop at once, unless already inside it. */
  toStep: (step: number) => void;
  /** Scrolls to an exact position at once. */
  to: (y: number) => void;
  /** Stops and restarts smooth scrolling, while a product is open. */
  pause: () => void;
  resume: () => void;
};

/**
 * Turns scrolling through the showroom section into tour stops. ScrollTrigger
 * measures the section; Lenis smooths the wheel on the full tier only, since
 * reduced motion and the still tier keep native scrolling.
 */
export function useTourScroll(
  section: RefObject<HTMLElement | null>,
  options: {
    enabled: boolean;
    smooth: boolean;
    onStep: (step: number) => void;
  },
) {
  const { enabled, smooth, onStep } = options;
  const handler = useRef(onStep);
  const controller = useRef<TourScroll | null>(null);

  useEffect(() => {
    handler.current = onStep;
  }, [onStep]);

  useEffect(() => {
    const element = section.current;
    if (!enabled || !element) return;
    gsap.registerPlugin(ScrollTrigger);
    // Phone address bars change the height as they slide; that is not a resize.
    ScrollTrigger.config({ ignoreMobileResize: true });

    let lenis: Lenis | null = null;
    const tick = (time: number) => lenis?.raf(time * 1000);
    if (smooth) {
      lenis = new Lenis({ autoRaf: false, anchors: false });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    }

    let last = -1;
    const trigger = ScrollTrigger.create({
      trigger: element,
      // The showroom opens the page and its stage sticks from the first pixel,
      // so the tour starts at the top rather than when the header has gone.
      start: 0,
      end: "bottom bottom",
      onUpdate: (self) => {
        const step = stepAt(self.progress);
        if (step === last) return;
        last = step;
        handler.current(step);
      },
    });
    last = stepAt(trigger.progress);

    const to = (y: number) => {
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo({ top: y, behavior: "instant" });
      ScrollTrigger.update();
    };

    controller.current = {
      step: () => stepAt(trigger.progress),
      toStep(step) {
        if (stepAt(trigger.progress) === step) return;
        // Set first, so the scroll this causes is not taken for the visitor's.
        last = step;
        to(
          trigger.start + anchorProgress(step) * (trigger.end - trigger.start),
        );
      },
      to(y) {
        last = stepAt(
          (y - trigger.start) / Math.max(1, trigger.end - trigger.start),
        );
        to(y);
      },
      pause: () => lenis?.stop(),
      resume: () => lenis?.start(),
    };

    return () => {
      controller.current = null;
      trigger.kill();
      gsap.ticker.remove(tick);
      lenis?.destroy();
    };
  }, [section, enabled, smooth]);

  return controller;
}
