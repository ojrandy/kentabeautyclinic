"use client";

import { useTranslations } from "next-intl";
import { useCallback, type ReactNode } from "react";
import { showToast } from "@/components/ui/toast";
import type { HallKey } from "../halls";
import type { AddToCart, LocalisedProduct, LocalisedSet } from "../types";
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
  const t = useTranslations("showroom");
  // The cart arrives in 3.4; until then adding says how to order.
  const onAddToCart = useCallback<AddToCart>(() => {
    showToast({ tone: "info", title: t("cartSoon") });
  }, [t]);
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
