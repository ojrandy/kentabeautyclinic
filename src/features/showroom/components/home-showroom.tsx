"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { showToast } from "@/components/ui/toast";
import type { LocalisedProduct } from "../types";
import { Showroom } from "./showroom";

/** The home page's showroom. The cart is built in Prompt 3.4. */
export function HomeShowroom({ products }: { products: LocalisedProduct[] }) {
  const t = useTranslations("showroom");
  const onAddToCart = useCallback(() => {
    showToast({ tone: "info", title: t("cartSoon") });
  }, [t]);
  return (
    <>
      <Showroom products={products} onAddToCart={onAddToCart} />
      {/* Room for the footer's curve, so it never covers the shelf's words. */}
      <div aria-hidden className="h-12 md:h-20" />
    </>
  );
}
