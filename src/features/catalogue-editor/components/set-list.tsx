import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Link } from "@/i18n/navigation";
import { formatXaf } from "@/lib/utils/money";
import type { AdminSetRow } from "../types";
import { statusTone } from "../status-tone";

export function SetList({ rows }: { rows: AdminSetRow[] }) {
  const t = useTranslations("admin.catalogue");
  const locale = useLocale();
  if (rows.length === 0) {
    return (
      <EmptyState
        title={t("list.setsEmpty")}
        description={t("list.setsEmptyBody")}
      />
    );
  }
  return (
    <ul className="grid gap-3" aria-label={t("list.setsCaption")} data-set-list>
      {rows.map((row) => (
        <li
          key={row.id}
          data-set={row.slug}
          className="grid gap-2 rounded-panel border border-line bg-white p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
        >
          <div className="grid gap-1.5">
            <Link
              href={`/admin/products/sets/${row.id}`}
              className="w-fit font-semibold text-leaf underline-offset-4 hover:underline"
            >
              {locale === "fr" && row.name.fr ? row.name.fr : row.name.en}
            </Link>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <Badge tone={statusTone(row.status)}>
                {t(`statuses.${row.status}`)}
              </Badge>
              {t("list.itemCount", { count: row.itemCount })}
            </div>
          </div>
          <div className="grid gap-0.5 text-right tabular-nums max-sm:text-left">
            <p className="font-semibold">
              {row.priceXaf === null
                ? t("list.noPrice")
                : formatXaf(row.priceXaf, locale)}
            </p>
            <p className="text-sm text-muted">
              {row.itemsTotalXaf === null
                ? t("list.sumUnknown")
                : t("list.sum", {
                    total: formatXaf(row.itemsTotalXaf, locale),
                  })}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
