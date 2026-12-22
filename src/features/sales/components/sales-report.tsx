import { ChartColumn } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import type { Locale } from "@/i18n/routing";
import { formatXaf } from "@/lib/utils/money";
import { cn } from "@/lib/utils/cn";
import {
  axisNumber,
  longBucketDate,
  niceScale,
  periodLabel,
  shortBucket,
} from "../chart";
import type { SalesReport as Report } from "../types";
import { SalesChart } from "./sales-chart";

const card = "rounded-panel border border-line bg-white p-4 sm:p-5";

/** The figures, the chart with its table, and the best sellers for a period. */
export function SalesReport({ report }: { report: Report }) {
  const t = useTranslations("admin.sales");
  const locale = useLocale() as Locale;
  const { range, totals, series, bestSellers } = report;
  const money = (xaf: number) => formatXaf(xaf, locale);
  const period = periodLabel(range.from, range.to, locale);

  const bucketWord = t(`chart.by.${range.bucket}`);
  const longDate = (bucket: string) => {
    const date = longBucketDate(bucket, range.bucket, locale);
    return range.bucket === "week" ? t("chart.weekOf", { date }) : date;
  };
  const scale = niceScale(Math.max(0, ...series.map((p) => p.salesXaf)));

  return (
    <div className="grid gap-5">
      <p className="text-muted" data-period>
        {t("period", { period })}
      </p>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className={cn(card, "col-span-2 lg:col-span-1")}>
          <dt className="text-sm font-semibold text-muted">
            {t("totals.sales")}
          </dt>
          <dd
            className="mt-1 text-4xl font-semibold text-forest sm:text-5xl"
            data-total="sales"
          >
            {money(totals.salesXaf)}
          </dd>
          <dd className="mt-1 text-sm text-muted">{t("totals.salesHint")}</dd>
        </div>
        <div className={card}>
          <dt className="text-sm font-semibold text-muted">
            {t("totals.orders")}
          </dt>
          <dd className="mt-1 text-2xl font-semibold" data-total="orders">
            {totals.orders.toLocaleString(locale === "fr" ? "fr-FR" : "en-GB")}
          </dd>
        </div>
        <div className={card}>
          <dt className="text-sm font-semibold text-muted">
            {t("totals.average")}
          </dt>
          <dd className="mt-1 text-2xl font-semibold" data-total="average">
            {totals.averageXaf === null ? "–" : money(totals.averageXaf)}
          </dd>
        </div>
        <div className={cn(card, "col-span-2 lg:col-span-1")}>
          <dt className="text-sm font-semibold text-muted">
            {t("totals.delivery")}
          </dt>
          <dd className="mt-1 text-2xl font-semibold" data-total="delivery">
            {money(totals.deliveryXaf)}
          </dd>
          <dd className="mt-1 text-sm text-muted">
            {t("totals.deliveryHint")}
          </dd>
        </div>
      </dl>

      <div className="grid gap-5 xl:grid-cols-[3fr_2fr]">
        <section aria-labelledby="sales-chart-title" className={card}>
          <h3
            id="sales-chart-title"
            className="font-display text-lg font-semibold text-forest"
          >
            {t("chart.title", { by: bucketWord })}
          </h3>
          {totals.orders === 0 ? (
            <EmptyState
              icon={<ChartColumn />}
              title={t("empty.title")}
              description={t("empty.body")}
              className="mt-4 py-10"
            />
          ) : (
            <div className="mt-4 grid gap-3">
              <SalesChart
                label={t("chart.label", { by: bucketWord, period })}
                top={scale.top}
                ticks={scale.ticks.map((value) => ({
                  value,
                  text: axisNumber(value, locale),
                }))}
                points={series.map((point) => ({
                  value: point.salesXaf,
                  short: shortBucket(point.bucket, range.bucket, locale),
                  long: longDate(point.bucket),
                  valueText: money(point.salesXaf),
                  ordersText: t("chart.orders", { count: point.orders }),
                }))}
              />
              <details className="group">
                <summary className="min-h-11 cursor-pointer content-center font-semibold text-leaf underline-offset-4 hover:underline">
                  {t("chart.table")}
                </summary>
                <div className="mt-2 max-h-96 overflow-y-auto">
                  <Table caption={t("chart.title", { by: bucketWord })} dense>
                    <thead>
                      <tr>
                        <TableHeader>
                          {t(`chart.when.${range.bucket}`)}
                        </TableHeader>
                        <TableHeader numeric>{t("totals.orders")}</TableHeader>
                        <TableHeader numeric>{t("totals.sales")}</TableHeader>
                      </tr>
                    </thead>
                    <tbody>
                      {series.map((point) => (
                        <TableRow key={point.bucket}>
                          <TableCell>{longDate(point.bucket)}</TableCell>
                          <TableCell numeric>{point.orders}</TableCell>
                          <TableCell numeric>{money(point.salesXaf)}</TableCell>
                        </TableRow>
                      ))}
                    </tbody>
                  </Table>
                </div>
              </details>
            </div>
          )}
        </section>

        <section aria-labelledby="best-sellers-title" className={card}>
          <h3
            id="best-sellers-title"
            className="font-display text-lg font-semibold text-forest"
          >
            {t("best.title")}
          </h3>
          {bestSellers.length === 0 ? (
            <p className="mt-3 text-muted">{t("best.empty")}</p>
          ) : (
            <BestSellers
              rows={bestSellers}
              locale={locale}
              caption={t("best.title")}
            />
          )}
        </section>
      </div>

      <p className="max-w-prose text-sm text-muted">{t("definition")}</p>
    </div>
  );
}

function BestSellers({
  rows,
  locale,
  caption,
}: {
  rows: Report["bestSellers"];
  locale: Locale;
  caption: string;
}) {
  const t = useTranslations("admin.sales.best");
  const most = Math.max(...rows.map((row) => row.units));
  return (
    <div className="mt-3">
      <Table caption={caption} dense>
        <thead>
          <tr>
            <TableHeader>{t("product")}</TableHeader>
            <TableHeader numeric>{t("units")}</TableHeader>
            <TableHeader numeric>{t("sales")}</TableHeader>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <TableRow key={row.key} data-best-seller>
              <TableCell className="w-full min-w-40">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold">{row.name[locale]}</span>
                  {row.size && (
                    <span className="text-muted">{row.size[locale]}</span>
                  )}
                  {row.isSet && <Badge>{t("set")}</Badge>}
                </span>
                {/* The units as a thin bar; the number is in the next cell. */}
                <span
                  aria-hidden
                  className="mt-1.5 block h-1.5 rounded-full bg-mint"
                >
                  <span
                    className="block h-full rounded-full bg-leaf"
                    style={{ width: `${(row.units / most) * 100}%` }}
                  />
                </span>
              </TableCell>
              <TableCell numeric>{row.units}</TableCell>
              <TableCell numeric>{formatXaf(row.salesXaf, locale)}</TableCell>
            </TableRow>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
