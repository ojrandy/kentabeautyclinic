import "server-only";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toCsv, type CsvValue } from "../csv";
import { clinicStamp, rangeInstants, type SalesRange } from "../range";

// PostgREST returns at most 1,000 rows a request, so the export reads in pages.
const PAGE = 1000;
// A year of orders at several hundred a day; past this the file is refused
// rather than cut short without a word.
const MAX_ROWS = 100_000;

export class ExportTooLarge extends Error {}

/**
 * Every order placed in the period, whatever its status, one row each, in the
 * staff member's language. Read as the signed-in person.
 */
export async function exportOrdersCsv(range: SalesRange, locale: Locale) {
  const supabase = await createSupabaseServerClient();
  const column = await getTranslations({
    locale,
    namespace: "admin.sales.export.columns",
  });
  const orders = await getTranslations({ locale, namespace: "admin.orders" });
  const { start, end } = rangeInstants(range);

  const rows: CsvValue[][] = [
    [
      column("number"),
      column("placed"),
      column("confirmed"),
      column("status"),
      column("customer"),
      column("phone"),
      column("email"),
      column("language"),
      column("zone"),
      column("payment"),
      column("items"),
      column("subtotal"),
      column("delivery"),
      column("total"),
    ],
  ];

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("orders")
      .select(
        `number, created_at, status, customer_name, customer_phone,
         customer_email, locale, zone_name_en, zone_name_fr, payment_method,
         subtotal_xaf, delivery_fee_xaf, total_xaf,
         order_items (name_en, name_fr, size_label_en, size_label_fr, quantity),
         order_events (created_at, to_status)`,
      )
      .gte("created_at", start)
      .lt("created_at", end)
      .eq("order_events.to_status", "confirmed")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`Export: ${error.message}`);

    for (const order of data) {
      const confirmed = order.order_events
        .map((event) => event.created_at)
        .toSorted()[0];
      const items = order.order_items
        .map((item) => {
          const name = locale === "fr" ? item.name_fr : item.name_en;
          const size =
            locale === "fr" ? item.size_label_fr : item.size_label_en;
          return `${item.quantity} × ${name}${size ? ` (${size})` : ""}`;
        })
        .join("; ");
      rows.push([
        order.number,
        clinicStamp(order.created_at),
        confirmed ? clinicStamp(confirmed) : null,
        orders(`statuses.${order.status}`),
        order.customer_name,
        order.customer_phone,
        order.customer_email,
        order.locale === "fr" ? "FR" : "EN",
        locale === "fr" ? order.zone_name_fr : order.zone_name_en,
        orders(`methods.${order.payment_method}`),
        items,
        order.subtotal_xaf,
        order.delivery_fee_xaf,
        order.total_xaf,
      ]);
    }

    if (rows.length - 1 > MAX_ROWS) throw new ExportTooLarge();
    if (data.length < PAGE) break;
  }

  return {
    filename: `kenta-orders-${range.from}-to-${range.to}.csv`,
    body: toCsv(rows),
  };
}
