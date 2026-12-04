"use client";

import { useLocale, useTranslations } from "next-intl";
import type { MouseEvent } from "react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils/cn";

// Each language is named in itself, so these are not translated.
const names: Record<Locale, string> = { en: "English", fr: "Français" };

export function LanguageSwitch({ className }: { className?: string }) {
  const t = useTranslations("language");
  const current = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  // Filters and anchors live in the address. Reading them on click, instead of
  // with useSearchParams, keeps every page statically rendered.
  function handleClick(event: MouseEvent<HTMLAnchorElement>, locale: Locale) {
    const newTab =
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (newTab) return;
    event.preventDefault();
    if (locale === current) return;
    const { search, hash } = window.location;
    router.replace(`${pathname}${search}${hash}`, { locale, scroll: false });
  }

  return (
    <div
      role="group"
      aria-label={t("label")}
      className={cn("w-fit", className)}
    >
      <ul className="flex rounded-control border border-current/40">
        {routing.locales.map((locale) => (
          <li key={locale}>
            <Link
              href={pathname}
              locale={locale}
              lang={locale}
              hrefLang={locale}
              aria-label={names[locale]}
              aria-current={locale === current ? "true" : undefined}
              onClick={(event) => handleClick(event, locale)}
              className="grid size-11 place-items-center rounded-[11px] text-sm font-semibold uppercase hover:bg-current/10 active:bg-current/20 aria-[current=true]:bg-forest aria-[current=true]:text-paper in-data-[surface=dark]:aria-[current=true]:bg-lime in-data-[surface=dark]:aria-[current=true]:text-ink"
            >
              {locale}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
