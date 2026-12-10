"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { IconButton } from "@/components/ui/button";
import { showToast } from "@/components/ui/toast";
import { arriveInCart, cardPhoto } from "@/lib/cart/arrival";
import { itemLine, lineKey, MAX_QUANTITY } from "@/lib/cart/lines";
import { useCart } from "@/lib/cart/store";
import { cn } from "@/lib/utils/cn";
import type { CartItem } from "@/types/cart";

/**
 * Adds one of a card's item from the shop grid and sends the card's photo
 * into the opened drawer. Only for items with a single buyable choice: a
 * product with several sizes is chosen on its page.
 *
 * It sits over the corner of the photo, above the card's stretched link,
 * and follows the link in the tab order.
 */
export function QuickAdd({
  item,
  label,
  className,
}: {
  item: CartItem;
  /** The visible name, for "Add … to cart". */
  label: string;
  className?: string;
}) {
  const t = useTranslations("product");
  const cart = useTranslations("cart");
  const add = useCart((state) => state.add);

  return (
    <IconButton
      label={t("quickAdd", { name: label })}
      icon={<Plus aria-hidden className="size-6" />}
      variant="secondary"
      data-quick-add
      className={cn(
        "relative z-10 rounded-full border-line shadow-raised",
        className,
      )}
      onClick={(event) => {
        const outcome = add(item, 1);
        if (outcome.status === "added") {
          const button = event.currentTarget;
          arriveInCart(
            { key: lineKey(itemLine(item)), quantity: outcome.quantity },
            button,
            cardPhoto(button),
          );
          return;
        }
        // Nothing opens, so the toast is visible.
        showToast({
          tone: outcome.status === "full" ? "error" : "info",
          title:
            outcome.status === "full"
              ? cart("full")
              : cart("capped", { max: MAX_QUANTITY }),
        });
      }}
    />
  );
}
