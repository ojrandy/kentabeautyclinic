"use client";

import { ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MouseEvent } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { countItems } from "@/lib/cart/lines";
import { useCart } from "@/lib/cart/store";
import { cn } from "@/lib/utils/cn";

/**
 * The cart in the header. A link to the cart page that opens the drawer
 * instead once JavaScript runs, so it also works before the bundles load.
 */
export function CartButton({ className }: { className?: string }) {
  const t = useTranslations("cart");
  const pathname = usePathname();
  const count = useCart((state) => countItems(state.lines));
  const loaded = useCart((state) => state.loaded);
  const openDrawer = useCart((state) => state.openDrawer);

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    const newTab =
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (newTab || pathname === "/cart") return;
    event.preventDefault();
    openDrawer();
  }

  return (
    <Link
      href="/cart"
      onClick={handleClick}
      aria-label={t("open", { count: loaded ? count : 0 })}
      data-cart-count={loaded ? count : undefined}
      className={cn(
        "relative grid size-11 place-items-center rounded-control hover:bg-current/10 active:bg-current/20",
        className,
      )}
    >
      <ShoppingBag aria-hidden className="size-6" />
      {loaded && count > 0 && (
        <span
          key={count}
          aria-hidden
          className="absolute top-0 right-0 grid h-5 min-w-5 place-items-center rounded-full bg-leaf px-1 text-xs font-semibold text-paper tabular-nums motion-safe:animate-[cart-pop_300ms_var(--ease-enter)]"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
