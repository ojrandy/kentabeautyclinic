import { ImageOff, Sparkles } from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Link } from "@/i18n/navigation";
import { formatXaf } from "@/lib/utils/money";
import { stockState } from "../stock";
import type { AdminProductRow } from "../types";
import { AvailabilitySwitch } from "./availability-switch";
import { statusTone } from "../status-tone";

const stockTone = { out: "danger", low: "warning", ok: "success" } as const;

/** Cards on every width: each product with its sizes, prices, stock and switches. */
export function ProductList({ rows }: { rows: AdminProductRow[] }) {
  const t = useTranslations("admin.catalogue");
  const locale = useLocale();

  if (rows.length === 0) {
    return (
      <EmptyState title={t("list.empty")} description={t("list.emptyBody")} />
    );
  }

  return (
    <ul className="grid gap-3" aria-label={t("list.caption")} data-product-list>
      {rows.map((row) => {
        const name = locale === "fr" && row.name.fr ? row.name.fr : row.name.en;
        return (
          <li
            key={row.id}
            data-product={row.slug}
            className="grid gap-4 rounded-panel border border-line bg-white p-4 sm:grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,22rem)] sm:items-start"
          >
            {row.thumbnail ? (
              <Image
                src={row.thumbnail}
                alt=""
                width={144}
                height={180}
                sizes="4.5rem"
                className="aspect-[4/5] w-[4.5rem] rounded-control bg-mint object-cover max-sm:hidden"
              />
            ) : (
              <span
                className="grid aspect-[4/5] w-[4.5rem] place-items-center rounded-control bg-mint text-muted max-sm:hidden"
                title={t("list.noPhoto")}
              >
                <ImageOff aria-hidden className="size-5" />
                <span className="sr-only">{t("list.noPhoto")}</span>
              </span>
            )}
            <div className="grid content-start gap-1.5">
              <Link
                href={`/admin/products/${row.id}`}
                className="w-fit font-semibold text-leaf underline-offset-4 hover:underline"
              >
                {name}
              </Link>
              <p className="text-sm text-muted">{row.category.name[locale]}</p>
              <div className="flex flex-wrap gap-2">
                <Badge tone={statusTone(row.status)}>
                  {t(`statuses.${row.status}`)}
                </Badge>
                {row.inShowroom && (
                  <Badge tone="brand">
                    <Sparkles aria-hidden />
                    {t("list.showroom")}
                  </Badge>
                )}
              </div>
            </div>
            <ul className="grid gap-1" aria-label={t("list.sizes")}>
              {row.variants.map((variant) => {
                const state = stockState(variant);
                return (
                  <li key={variant.id} className="flex items-center gap-2">
                    <AvailabilitySwitch
                      variantId={variant.id}
                      available={variant.available}
                      size={variant.size[locale]}
                      name={name}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">
                        {variant.size[locale]}
                      </span>
                      {" · "}
                      <span className="tabular-nums">
                        {variant.priceXaf === null
                          ? t("list.noPrice")
                          : formatXaf(variant.priceXaf, locale)}
                      </span>
                    </span>
                    {variant.trackStock && state !== "out" && (
                      <span className="text-sm text-muted tabular-nums">
                        {t("list.stockLeft", { count: variant.stock })}
                      </span>
                    )}
                    {state !== "ok" && (
                      <Badge tone={stockTone[state]}>
                        {t(`stock.${state}`)}
                      </Badge>
                    )}
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
