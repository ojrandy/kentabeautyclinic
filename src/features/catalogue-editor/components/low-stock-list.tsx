import { ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { LowStockItem } from "../types";

const SHOWN = 8;

/** Sizes running out, each a link to its product to restock. */
export function LowStockList({ items }: { items: LowStockItem[] }) {
  const t = useTranslations("admin.overview.lowStock");
  const locale = useLocale() as Locale;
  if (items.length === 0) return null;

  return (
    <section
      id="low-stock"
      aria-labelledby="low-stock-title"
      className="grid scroll-mt-24 gap-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3
          id="low-stock-title"
          className="font-display text-lg font-semibold text-forest"
        >
          {t("title")}
        </h3>
        <Link
          href="/admin/products?stock=low"
          className="font-semibold text-leaf underline-offset-4 hover:underline"
        >
          {t("all")}
        </Link>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.slice(0, SHOWN).map((item) => (
          <li key={item.variantId}>
            <Link
              href={`/admin/products/${item.productId}`}
              className="flex min-h-11 items-center gap-3 rounded-panel border border-line bg-white px-4 py-3 hover:border-leaf active:bg-mint"
            >
              <span className="grid min-w-0 flex-1">
                <span className="truncate font-semibold">
                  {item.name[locale] ?? item.name.en}
                </span>
                <span className="text-sm text-muted">{item.size[locale]}</span>
              </span>
              <Badge tone={item.state === "out" ? "danger" : "warning"}>
                {item.state === "out"
                  ? t("out")
                  : t("left", { count: item.stock })}
              </Badge>
              <ChevronRight
                aria-hidden
                className="size-5 shrink-0 text-muted"
              />
            </Link>
          </li>
        ))}
      </ul>
      {items.length > SHOWN && (
        <p className="text-sm text-muted">
          {t("more", { count: items.length - SHOWN })}
        </p>
      )}
    </section>
  );
}
