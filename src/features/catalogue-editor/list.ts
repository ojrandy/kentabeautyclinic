import type { ProductFilters } from "./schemas";
import { productStockState } from "./stock";
import type { AdminProductRow } from "./types";

const fold = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The admin list's filters. Names match in either language, ignoring accents. */
export function filterProducts(
  rows: AdminProductRow[],
  filters: ProductFilters,
) {
  const q = fold(filters.q.trim());
  return rows.filter((row) => {
    if (q && !fold(`${row.name.en} ${row.name.fr ?? ""}`).includes(q))
      return false;
    if (filters.category && row.category.id !== filters.category) return false;
    if (filters.status !== "all" && row.status !== filters.status) return false;
    if (filters.stock !== "all") {
      const state = productStockState(row.variants);
      if (filters.stock === "out" && state !== "out") return false;
      if (filters.stock === "low" && state !== "low") return false;
    }
    return true;
  });
}
