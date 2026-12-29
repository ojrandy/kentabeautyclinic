import { ImageOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { SERVICE_CATEGORIES } from "@/config/services";
import { Link } from "@/i18n/navigation";
import { formatXaf } from "@/lib/utils/money";
import { statusTone } from "../status-tone";
import type { AdminServiceRow } from "../types";

/** Every service under its category, in the order the site shows them. */
export function AdminServiceList({ rows }: { rows: AdminServiceRow[] }) {
  const t = useTranslations("admin.services");
  const categories = useTranslations("services.categories");
  const locale = useLocale();
  if (rows.length === 0) {
    return <EmptyState title={t("empty")} description={t("emptyBody")} />;
  }
  const price = (row: AdminServiceRow) =>
    row.priceXaf === null
      ? t("priceOnRequest")
      : row.priceFrom
        ? t("from", { price: formatXaf(row.priceXaf, locale) })
        : formatXaf(row.priceXaf, locale);

  return (
    <div className="grid gap-8" aria-label={t("caption")} data-service-list>
      {SERVICE_CATEGORIES.map((category) => {
        const items = rows.filter((row) => row.category === category);
        return (
          <section
            key={category}
            aria-labelledby={`admin-services-${category}`}
            className="grid gap-3"
          >
            <h2
              id={`admin-services-${category}`}
              className="font-display text-xl font-semibold text-forest"
            >
              {categories(category)}
            </h2>
            {items.length === 0 ? (
              <p className="text-muted">{t("categoryEmpty")}</p>
            ) : (
              <ul className="grid gap-3">
                {items.map((row) => (
                  <li
                    key={row.id}
                    data-service={row.slug}
                    className="grid gap-2 rounded-panel border border-line bg-white p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                  >
                    <div className="grid gap-1.5">
                      <Link
                        href={`/admin/services/${row.id}`}
                        className="w-fit font-semibold text-leaf underline-offset-4 hover:underline"
                      >
                        {locale === "fr" && row.name.fr
                          ? row.name.fr
                          : row.name.en}
                      </Link>
                      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                        <Badge tone={statusTone(row.status)}>
                          {t(`statuses.${row.status}`)}
                        </Badge>
                        {row.durationMinutes !== null &&
                          t("duration", { minutes: row.durationMinutes })}
                        {!row.hasPhoto && (
                          <span className="inline-flex items-center gap-1">
                            <ImageOff aria-hidden className="size-4" />
                            {t("noPhoto")}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="font-semibold tabular-nums sm:text-right">
                      {price(row)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
