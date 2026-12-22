import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SalesRange } from "../range";
import type { SalesReport } from "../types";

// Every sum is made in the database, as the signed-in person, so row level
// security applies and thousands of orders never travel to the server.

export async function getSalesReport(range: SalesRange): Promise<SalesReport> {
  const supabase = await createSupabaseServerClient();
  const dates = { p_from: range.from, p_to: range.to };

  const [totals, series, best] = await Promise.all([
    supabase.rpc("sales_totals", dates),
    supabase.rpc("sales_series", { ...dates, p_bucket: range.bucket }),
    supabase.rpc("best_sellers", { ...dates, p_limit: 10 }),
  ]);
  if (totals.error) throw new Error(`Sales totals: ${totals.error.message}`);
  if (series.error) throw new Error(`Sales series: ${series.error.message}`);
  if (best.error) throw new Error(`Best sellers: ${best.error.message}`);

  const sum = totals.data[0];
  const orders = Number(sum?.orders ?? 0);
  const salesXaf = Number(sum?.sales_xaf ?? 0);

  return {
    range,
    totals: {
      orders,
      salesXaf,
      deliveryXaf: Number(sum?.delivery_xaf ?? 0),
      averageXaf: orders ? Math.round(salesXaf / orders) : null,
    },
    series: series.data.map((row) => ({
      // PostgREST sends `2026-03-02T09:00:00`; keep it as local time.
      bucket: row.bucket,
      orders: Number(row.orders),
      salesXaf: Number(row.sales_xaf),
    })),
    bestSellers: best.data.map((row) => ({
      key: row.variant_id ?? row.set_id,
      name: { en: row.name_en, fr: row.name_fr },
      size:
        row.size_label_en && row.size_label_fr
          ? { en: row.size_label_en, fr: row.size_label_fr }
          : null,
      isSet: row.set_id !== null,
      units: Number(row.units),
      salesXaf: Number(row.sales_xaf),
      orders: Number(row.orders),
    })),
  };
}
