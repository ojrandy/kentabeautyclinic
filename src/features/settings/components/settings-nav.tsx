"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const SECTIONS = [
  { key: "payments", href: "/admin/settings" },
  { key: "delivery", href: "/admin/settings/delivery" },
  { key: "clinic", href: "/admin/settings/clinic" },
  { key: "activity", href: "/admin/settings/activity" },
] as const;

/** The settings sections as pill links; scrolls sideways on a phone. */
export function SettingsNav() {
  const t = useTranslations("admin.settings.sections");
  const pathname = usePathname();
  return (
    <nav aria-label={t("label")} className="-mx-4 overflow-x-auto px-4">
      <ul className="flex w-max gap-2">
        {SECTIONS.map(({ key, href }) => (
          <li key={key}>
            <Link
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className="flex min-h-11 items-center rounded-full border border-line bg-white px-4 font-semibold whitespace-nowrap hover:border-leaf aria-[current=page]:border-forest aria-[current=page]:bg-forest aria-[current=page]:text-paper"
            >
              {t(key)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
