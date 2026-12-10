"use client";

import { CircleCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Sheet } from "@/components/ui/sheet";
import { startCartSync, useCart } from "@/lib/cart/store";
import { useCartView } from "../use-cart-view";
import { CartLines, CartTotals } from "./cart-contents";

/**
 * The cart beside the page. Mounted once in the site layout, where it also
 * loads the stored cart and keeps it in step with other tabs.
 */
export function CartDrawer() {
  const t = useTranslations("cart");
  const open = useCart((state) => state.drawerOpen);
  const close = useCart((state) => state.closeDrawer);
  const arrival = useCart((state) => state.arrival);
  const view = useCartView(open);

  useEffect(() => startCartSync(), []);

  return (
    <Sheet
      open={open}
      onClose={close}
      title={t("title")}
      className="cart-drawer"
      // Opened by an add: the page behind is inert, so say it here, where
      // screen readers hear it with the title.
      description={
        arrival && (
          <span className="flex items-center gap-2 font-semibold text-leaf-deep">
            <CircleCheck aria-hidden className="size-5 shrink-0" />
            {t("added", { count: arrival.quantity })}
          </span>
        )
      }
      footer={
        view.lines.length > 0 ? (
          <CartTotals view={view} onNavigate={close} showCartLink />
        ) : undefined
      }
    >
      <CartLines view={view} onNavigate={close} arrival={arrival} />
    </Sheet>
  );
}
