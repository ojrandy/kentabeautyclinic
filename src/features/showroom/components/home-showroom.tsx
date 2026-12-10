"use client";

import type { ReactNode } from "react";
import { useCart } from "@/lib/cart/store";
import type { HallKey } from "../halls";
import type { LocalisedProduct, LocalisedSet } from "../types";
import { Editorial } from "./editorial";
import type { LocalisedZone } from "./hall-content";
import { Showroom } from "./showroom";

type Props = {
  products: LocalisedProduct[];
  sets: LocalisedSet[];
  zones: LocalisedZone[];
  hallCounts: Partial<Record<HallKey, number>>;
  /** The treatment list, shown in the treatment suite and the editorial page. */
  treatments: ReactNode;
};

/** The home page: the showroom tour, then the editorial page. */
export function HomeShowroom({
  products,
  sets,
  zones,
  hallCounts,
  treatments,
}: Props) {
  // Adding only changes the cart. The panel says so beside the button, and the
  // cart opens over the scene on request, so the showroom never moves.
  const onAddToCart = useCart((state) => state.add);
  return (
    <>
      <Showroom
        products={products}
        sets={sets}
        zones={zones}
        hallCounts={hallCounts}
        treatments={treatments}
        onAddToCart={onAddToCart}
      />
      <Editorial
        sets={sets}
        zones={zones}
        treatments={treatments}
        onAddToCart={onAddToCart}
      />
    </>
  );
}
