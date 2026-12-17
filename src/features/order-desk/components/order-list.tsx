import { ChevronRight, Inbox } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import { formatXaf } from "@/lib/utils/money";
import { formatDateTime, formatPhone } from "@/lib/utils/format";
import type { Tab } from "../statuses";
import type { OrderRow } from "../types";
import { StatusBadge } from "./status-badge";

const orderHref = (number: string) => `/admin/orders/${number}`;

export function OrderList({
  rows,
  tab,
  q,
}: {
  rows: OrderRow[];
  tab: Tab;
  q: string;
}) {
  const t = useTranslations("admin.orders");
  const locale = useLocale();

  if (rows.length === 0) {
    const empty = q
      ? {
          title: t("list.empty.search", { q }),
          body: t("list.empty.searchBody"),
        }
      : tab === "todo"
        ? { title: t("list.empty.todo"), body: t("list.empty.todoBody") }
        : { title: t("list.empty.tab"), body: t("list.empty.tabBody") };
    return (
      <EmptyState
        icon={<Inbox />}
        title={empty.title}
        description={empty.body}
      />
    );
  }

  const total = (row: OrderRow) =>
    row.totalXaf === null
      ? t("list.feeToSet")
      : formatXaf(row.totalXaf, locale);

  return (
    <>
      {/* Phones: one card per order, the whole card a link. */}
      <ul className="grid gap-3 md:hidden" data-order-list>
        {rows.map((row) => (
          <li key={row.id}>
            <Link
              href={orderHref(row.number)}
              data-order={row.number}
              className="flex items-center gap-3 rounded-panel border border-line bg-white p-4 hover:border-leaf active:bg-mint"
            >
              <div className="grid min-w-0 flex-1 gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold tabular-nums">
                    {row.number}
                  </span>
                  <StatusBadge status={row.status} />
                </div>
                <p className="truncate">{row.customerName}</p>
                <p className="flex flex-wrap justify-between gap-x-3 text-sm text-muted">
                  <span>{formatDateTime(row.createdAt, locale)}</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {total(row)}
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
        <Table caption={t("list.caption")} dense>
          <thead>
            <tr>
              <TableHeader>{t("list.number")}</TableHeader>
              <TableHeader>{t("list.placed")}</TableHeader>
              <TableHeader>{t("list.customer")}</TableHeader>
              <TableHeader numeric>{t("list.total")}</TableHeader>
              <TableHeader>{t("list.payment")}</TableHeader>
              <TableHeader>{t("list.status")}</TableHeader>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <TableRow key={row.id} data-order={row.number}>
                <TableCell>
                  <Link
                    href={orderHref(row.number)}
                    className="font-semibold text-leaf tabular-nums underline-offset-4 hover:underline"
                  >
                    {row.number}
                  </Link>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDateTime(row.createdAt, locale)}
                </TableCell>
                <TableCell>
                  <span className="block font-semibold">
                    {row.customerName}
                  </span>
                  <span className="block text-muted tabular-nums">
                    {formatPhone(row.customerPhone)}
                  </span>
                </TableCell>
                <TableCell numeric>{total(row)}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {t(`methods.${row.paymentMethod}`)}
                </TableCell>
                <TableCell>
                  <StatusBadge status={row.status} />
                </TableCell>
              </TableRow>
            ))}
          </tbody>
        </Table>
      </div>
    </>
  );
}
