"use client";

import { useEffect, useEffectEvent } from "react";

/**
 * Says what is inside its Suspense boundary is on screen, two frames after it
 * commits. An effect, not render: React can render this while a sibling is
 * still loading and throw that render away, but it commits it only once every
 * sibling in the same boundary is in. Put it in the innermost boundary that
 * holds what it reports on.
 */
export function Ready({ onReady }: { onReady: () => void }) {
  const ready = useEffectEvent(onReady);
  useEffect(() => {
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => ready());
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, []);
  return null;
}
