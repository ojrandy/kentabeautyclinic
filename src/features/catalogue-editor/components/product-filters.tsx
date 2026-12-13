import { useLocale, useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Link } from "@/i18n/navigation";
import { STATUS_FILTERS, STOCK_FILTERS, type ProductFilters } from "../schemas";
import type { Category } from "../types";
import { FiltersDisclosure } from "./filters-disclosure";

/** A plain GET form, so the filters live in the address and work without script. */
export function ProductFiltersForm({
  filters,
  categories,
  count,
}: {
  filters: ProductFilters;
  categories: Category[];
  count: number;
}) {
  const t = useTranslations("admin.catalogue.filters");
  const locale = useLocale();
  const active =
    filters.q ||
    filters.category ||
    filters.status !== "all" ||
    filters.stock !== "all";
  return (
    <form
      method="get"
      aria-label={t("label")}
      className="grid gap-4 rounded-panel border border-line bg-white p-4 sm:p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          type="search"
          name="q"
          label={t("search")}
          defaultValue={filters.q}
          autoComplete="off"
        />
        <FiltersDisclosure
          label={t("more")}
          startOpen={Boolean(
            filters.category ||
            filters.status !== "all" ||
            filters.stock !== "all",
          )}
        >
          <Select
            name="category"
            label={t("category")}
            defaultValue={filters.category}
          >
            <option value="">{t("allCategories")}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name[locale]}
              </option>
            ))}
          </Select>
          <Select
            name="status"
            label={t("status")}
            defaultValue={filters.status}
          >
            {STATUS_FILTERS.map((status) => (
              <option key={status} value={status}>
                {t(`statuses.${status}`)}
              </option>
            ))}
          </Select>
          <Select name="stock" label={t("stock")} defaultValue={filters.stock}>
            {STOCK_FILTERS.map((stock) => (
              <option key={stock} value={stock}>
                {t(`stocks.${stock}`)}
              </option>
            ))}
          </Select>
        </FiltersDisclosure>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className={buttonVariants({ variant: "primary" })}
        >
          {t("apply")}
        </button>
        {active && (
          <Link
            href="/admin/products"
            className={buttonVariants({ variant: "ghost" })}
          >
            {t("clear")}
          </Link>
        )}
        <p className="ml-auto text-sm text-muted" role="status">
          {t("count", { count })}
        </p>
      </div>
    </form>
  );
}
