import { Download } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { controlStyles } from "@/components/ui/field";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils/cn";
import { clinicToday, rangeQuery, type SalesRange } from "../range";

const QUICK = ["today", "7d", "30d"] as const;

const pill =
  "flex min-h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-semibold whitespace-nowrap text-ink hover:border-leaf hover:text-leaf-deep aria-[current=page]:border-forest aria-[current=page]:bg-forest aria-[current=page]:text-paper";

/**
 * One row above the figures it scopes. Links and a plain GET form, so each
 * period has its own address and works before any script loads.
 */
export function RangeFilter({ range }: { range: SalesRange }) {
  const t = useTranslations("admin.sales.range");
  const locale = useLocale() as Locale;
  const today = clinicToday();
  const query = rangeQuery(range);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t("label")}>
          <ul className="flex flex-wrap gap-2">
            {QUICK.map((preset) => (
              <li key={preset}>
                <Link
                  href={`/admin?range=${preset}`}
                  aria-current={range.preset === preset ? "page" : undefined}
                  className={pill}
                >
                  {t(preset)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {/* A file download, so a plain link rather than client navigation. */}
        <a
          href={`/${locale}/admin/orders/export?${query}`}
          download
          className={buttonVariants({ variant: "secondary", size: "sm" })}
          data-export
        >
          <Download aria-hidden className="size-4" />
          {t("export")}
        </a>
      </div>

      {/* Folded away until wanted; open while a chosen range is shown. */}
      <details
        open={range.preset === "custom"}
        className={cn(
          "rounded-panel border",
          range.preset === "custom"
            ? "border-forest bg-mint"
            : "border-line bg-white",
        )}
      >
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold text-forest">
          {t("custom")}
        </summary>
        <form method="get" className="flex flex-wrap items-end gap-2 px-4 pb-4">
          <input type="hidden" name="range" value="custom" />
          <label className="grid gap-1 text-sm">
            <span>{t("from")}</span>
            <input
              type="date"
              name="from"
              required
              max={today}
              defaultValue={range.from}
              className={cn(controlStyles, "w-40")}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span>{t("to")}</span>
            <input
              type="date"
              name="to"
              required
              max={today}
              defaultValue={range.to}
              className={cn(controlStyles, "w-40")}
            />
          </label>
          <button
            type="submit"
            className={buttonVariants({ variant: "primary" })}
          >
            {t("show")}
          </button>
        </form>
      </details>
    </div>
  );
}
