"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { create } from "zustand";
import { lineKey, summarise } from "@/lib/cart/lines";
import { useCart } from "@/lib/cart/store";
import type { CartLineInfo } from "@/types/cart";
import { loadCartLines } from "./server/actions";

type DetailsState = {
  info: ReadonlyMap<string, CartLineInfo>;
  status: "idle" | "loading" | "error" | "ready";
};

// Shared, so the drawer and the cart page show what was loaded last at once.
const useDetails = create<DetailsState>()(() => ({
  info: new Map(),
  status: "idle",
}));

/**
 * The cart with its names, prices and availability. While `active`, it loads
 * them from the server whenever the cart's items change, and again each time
 * it becomes active, so a price changed since is never missed.
 */
export function useCartView(active: boolean) {
  const lines = useCart((state) => state.lines);
  const loaded = useCart((state) => state.loaded);
  const { info, status } = useDetails();
  const [attempt, setAttempt] = useState(0);

  const keys = useMemo(() => lines.map(lineKey).toSorted().join(","), [lines]);

  useEffect(() => {
    if (!active || !loaded) return;
    if (!keys) {
      useDetails.setState({ status: "ready" });
      return;
    }
    let cancelled = false;
    const wanted = keys.split(",").map((key) => {
      const [kind, id] = key.split(":") as ["variant" | "set", string];
      return { kind, id };
    });
    useDetails.setState({ status: "loading" });
    loadCartLines(wanted)
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          useDetails.setState({ status: "error" });
          return;
        }
        const next = new Map(result.data.map((item) => [lineKey(item), item]));
        useDetails.setState({ info: next, status: "ready" });
        // Lines from older or damaged storage have no price to compare yet.
        useCart.getState().notePrices(currentPrices(next), true);
      })
      .catch(() => {
        if (!cancelled) useDetails.setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [active, loaded, keys, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const summary = useMemo(() => summarise(lines, info), [lines, info]);

  return { lines, loaded, info, status, summary, retry };
}

export function currentPrices(
  info: ReadonlyMap<string, CartLineInfo>,
): Map<string, number> {
  const prices = new Map<string, number>();
  for (const [key, item] of info) {
    if (item.status !== "gone" && item.priceXaf !== null) {
      prices.set(key, item.priceXaf);
    }
  }
  return prices;
}

export type CartView = ReturnType<typeof useCartView>;
