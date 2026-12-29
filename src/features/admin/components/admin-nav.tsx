"use client";

import {
  LayoutDashboard,
  Package,
  ReceiptText,
  Settings,
  Sparkles,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { isCurrent, navFor, type AdminSection } from "../nav";
import type { StaffRole } from "../types";

const icons: Record<AdminSection, LucideIcon> = {
  overview: LayoutDashboard,
  orders: ReceiptText,
  products: Package,
  services: Sparkles,
  customers: Users,
  settings: Settings,
  staff: UserCog,
};

type AdminNavProps = {
  role: StaffRole;
  /** The sidebar is forest; the phone menu sits on paper. */
  surface: "dark" | "light";
  onNavigate?: () => void;
};

export function AdminNav({ role, surface, onNavigate }: AdminNavProps) {
  const t = useTranslations("admin.nav");
  const pathname = usePathname();
  const items = navFor(role);
  const groups = [
    { label: null, items: items.filter((item) => item.role === "staff") },
    { label: t("owner"), items: items.filter((item) => item.role === "owner") },
  ].filter((group) => group.items.length > 0);

  return (
    <nav aria-label={t("label")} className="grid gap-6">
      {groups.map((group) => (
        <div key={group.label ?? "staff"} className="grid gap-1">
          {group.label && (
            <p
              className={cn(
                "px-3 text-xs font-semibold tracking-wider uppercase",
                surface === "dark" ? "text-fog" : "text-muted",
              )}
            >
              {group.label}
            </p>
          )}
          <ul className="grid gap-1">
            {group.items.map(({ section, href }) => {
              const Icon = icons[section];
              return (
                <li key={section}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={
                      isCurrent(href, pathname) ? "page" : undefined
                    }
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-control px-3 font-semibold",
                      surface === "dark"
                        ? "text-paper hover:bg-paper/10 active:bg-paper/20 aria-[current=page]:bg-lime aria-[current=page]:text-ink"
                        : "text-ink hover:bg-mint hover:text-leaf-deep active:bg-line aria-[current=page]:bg-forest aria-[current=page]:text-paper",
                    )}
                  >
                    <Icon aria-hidden className="size-5 shrink-0" />
                    {t(section)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
