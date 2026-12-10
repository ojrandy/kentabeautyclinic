"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { MAX_QUANTITY } from "@/lib/cart/lines";
import { useCart } from "@/lib/cart/store";
import { cn } from "@/lib/utils/cn";
import type { AddOutcome } from "@/types/cart";

/**
 * Says what an add button did, beside the button, and offers the cart. It
 * opens the cart over the page instead of leaving it, so adding from the
 * showroom never moves the scene. The status region is always rendered so
 * screen readers announce each change.
 */
export function AddedNote({
  outcome,
  className,
}: {
  outcome: AddOutcome | null;
  className?: string;
}) {
  const t = useTranslations("cart");
  const openDrawer = useCart((state) => state.openDrawer);
  const ok = outcome?.status === "added";

  return (
    <div
      className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", className)}
    >
      <p
        role="status"
        data-added-note={outcome?.status}
        className={cn(
          "flex items-center gap-2 text-sm font-semibold",
          ok ? "text-leaf-deep" : "text-warning",
        )}
      >
        {outcome &&
          (ok ? (
            <CircleCheck aria-hidden className="size-5 shrink-0" />
          ) : (
            <CircleAlert aria-hidden className="size-5 shrink-0" />
          ))}
        {outcome?.status === "added" && t("added", { count: outcome.quantity })}
        {outcome?.status === "capped" && t("capped", { max: MAX_QUANTITY })}
        {outcome?.status === "full" && t("full")}
      </p>
      {outcome && (
        <Button variant="secondary" size="sm" onClick={openDrawer}>
          {t("viewCart")}
        </Button>
      )}
    </div>
  );
}
