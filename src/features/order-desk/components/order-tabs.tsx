import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { listHref } from "../schemas";
import { TABS, tabCount, type StatusCounts, type Tab } from "../statuses";

/** Links, not script tabs: each view has its own address, so Back works. */
export function OrderTabs({
  current,
  counts,
  q,
}: {
  current: Tab;
  counts: StatusCounts;
  q: string;
}) {
  const t = useTranslations("admin.orders");
  return (
    <nav
      aria-label={t("tabs.label")}
      className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
    >
      <ul className="flex w-max gap-2 pb-1">
        {TABS.map((tab) => {
          const count = tabCount(tab, counts);
          const label =
            tab === "todo" || tab === "all"
              ? t(`tabs.${tab}`)
              : t(`statuses.${tab}`);
          return (
            <li key={tab}>
              <Link
                href={listHref({ tab, q })}
                aria-current={tab === current ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold whitespace-nowrap text-ink",
                  "hover:border-leaf hover:text-leaf-deep aria-[current=page]:border-forest aria-[current=page]:bg-forest aria-[current=page]:text-paper",
                )}
              >
                {label}
                <span
                  className={cn(
                    "min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs tabular-nums",
                    tab === current ? "bg-paper/15" : "bg-mint text-leaf-deep",
                  )}
                >
                  {count}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
