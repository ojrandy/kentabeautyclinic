"use client";

import { useTranslations } from "next-intl";
import { mainNavigation } from "@/config/site";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";

type MainNavProps = {
  layout: "row" | "column";
  onNavigate?: () => void;
  className?: string;
};

export function MainNav({ layout, onNavigate, className }: MainNavProps) {
  const t = useTranslations("navigation");
  const pathname = usePathname();

  return (
    <nav aria-label={t("label")} className={className}>
      <ul className={cn("flex", layout === "row" ? "gap-1" : "flex-col")}>
        {mainNavigation.map(({ key, href }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={key}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-control font-semibold hover:bg-mint hover:text-leaf-deep active:bg-line aria-[current=page]:text-leaf",
                  layout === "row"
                    ? "px-4"
                    : "-mx-3 min-h-14 px-3 font-display text-2xl",
                )}
              >
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
