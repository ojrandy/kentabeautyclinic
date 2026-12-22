import { ChevronRight, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatDateTime, formatPhone } from "@/lib/utils/format";
import { formatXaf } from "@/lib/utils/money";
import { customerHref } from "../schemas";
import type { Customer } from "../types";

export function CustomerList({ rows, q }: { rows: Customer[]; q: string }) {
  const t = useTranslations("admin.customers.list");
  const locale = useLocale() as Locale;

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<Users />}
        title={q ? t("empty.search", { q }) : t("empty.none")}
        description={q ? t("empty.searchBody") : t("empty.noneBody")}
      />
    );
  }

  const orders = (row: Customer) => t("orders", { count: row.orders });

  return (
    <>
      {/* Phones: one card per customer, the whole card a link. */}
      <ul className="grid gap-3 md:hidden" data-customer-list>
        {rows.map((row) => (
          <li key={row.phone}>
            <Link
              href={customerHref(row.phone)}
              data-customer={row.phone}
              className="flex items-center gap-3 rounded-panel border border-line bg-white p-4 hover:border-leaf active:bg-mint"
            >
              <div className="grid min-w-0 flex-1 gap-1">
                <p className="truncate font-semibold">{row.name}</p>
                <p className="text-sm text-muted tabular-nums">
                  {formatPhone(row.phone)}
                </p>
                <p className="flex flex-wrap justify-between gap-x-3 text-sm">
                  <span className="text-muted">{orders(row)}</span>
                  <span className="font-semibold tabular-nums">
                    {formatXaf(row.boughtXaf, locale)}
                  </span>
                </p>
              </div>
              <ChevronRight
                aria-hidden
                className="size-5 shrink-0 text-muted"
              />
            </Link>
          </li>
        ))}
      </ul>

      <div className="max-md:hidden">
        <Table caption={t("caption")} dense>
          <thead>
            <tr>
              <TableHeader>{t("customer")}</TableHeader>
              <TableHeader numeric>{t("ordersColumn")}</TableHeader>
              <TableHeader numeric>{t("bought")}</TableHeader>
              <TableHeader>{t("last")}</TableHeader>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <TableRow key={row.phone} data-customer={row.phone}>
                <TableCell>
                  <Link
                    href={customerHref(row.phone)}
                    className="block font-semibold text-leaf underline-offset-4 hover:underline"
                  >
                    {row.name}
                  </Link>
                  <span className="block text-muted tabular-nums">
                    {formatPhone(row.phone)}
                  </span>
                </TableCell>
                <TableCell numeric>
                  {row.orders}
                  {row.boughtOrders !== row.orders && (
                    <span className="block text-muted">
                      {t("confirmedCount", { count: row.boughtOrders })}
                    </span>
                  )}
                </TableCell>
                <TableCell numeric>
                  {formatXaf(row.boughtXaf, locale)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDateTime(row.lastOrderAt, locale)}
                </TableCell>
              </TableRow>
            ))}
          </tbody>
        </Table>
      </div>
    </>
  );
}
