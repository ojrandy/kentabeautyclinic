"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import { useCart } from "@/lib/cart/store";
import { cn } from "@/lib/utils/cn";
import { useCartView } from "../use-cart-view";
import { CartLines, CartTotals } from "./cart-contents";

/** The cart as a page, for direct links and the drawer's "full cart" link. */
export function CartPageView() {
  const t = useTranslations("cart");
  const view = useCartView(true);
  const closeDrawer = useCart((state) => state.closeDrawer);

  // Arriving here from the drawer's "full cart" link leaves nothing open.
  useEffect(() => closeDrawer(), [closeDrawer]);

  return (
    // The bottom padding clears the footer's wave.
    <div className="mx-auto grid w-full max-w-5xl gap-6 px-4 pt-8 pb-20 sm:px-6 lg:px-8 lg:pt-12 lg:pb-28">
      <h1 className="font-display text-3xl font-semibold text-forest md:text-4xl">
        {t("title")}
      </h1>
      <div
        className={cn(
          "grid items-start gap-8",
          view.lines.length > 0 && "lg:grid-cols-[1fr_22rem]",
        )}
      >
        <CartLines view={view} />
        {view.lines.length > 0 && (
          <aside className="grid gap-4 rounded-panel bg-white p-5 shadow-soft lg:sticky lg:top-28">
            <CartTotals view={view} />
            <Link
              href="/shop"
              className={buttonVariants({ variant: "secondary" })}
            >
              {t("continue")}
            </Link>
          </aside>
        )}
      </div>
    </div>
  );
}
