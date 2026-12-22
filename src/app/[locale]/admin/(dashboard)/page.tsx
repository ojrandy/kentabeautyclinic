import { getTranslations } from "next-intl/server";
import { WorkWaiting } from "@/features/admin/components/work-waiting";
import { requireStaff } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { LowStockList } from "@/features/catalogue-editor/components/low-stock-list";
import { listLowStock } from "@/features/catalogue-editor/server/queries";
import { OrderList } from "@/features/order-desk/components/order-list";
import {
  oldestWaitingOrders,
  orderStatusCounts,
} from "@/features/order-desk/server/queries";
import { Link } from "@/i18n/navigation";
import { RangeFilter } from "@/features/sales/components/range-filter";
import { SalesReport } from "@/features/sales/components/sales-report";
import { parseRange } from "@/features/sales/range";
import { getSalesReport } from "@/features/sales/server/queries";

type Props = AdminPageProps & {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "nav.overview");

export default async function OverviewPage({ params, searchParams }: Props) {
  await adminLocale(params);
  const member = await requireStaff();
  const t = await getTranslations("admin");
  const range = parseRange(await searchParams);

  const [counts, waiting, lowStock, report] = await Promise.all([
    orderStatusCounts(),
    oldestWaitingOrders(5),
    listLowStock(),
    getSalesReport(range),
  ]);

  return (
    <div className="grid gap-8">
      <div className="grid gap-1">
        <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
          {t("nav.overview")}
        </h1>
        <p className="text-muted">{t("welcome", { name: member.fullName })}</p>
      </div>

      <div className="grid gap-6">
        <WorkWaiting
          counts={{
            payments: counts.payment_review ?? 0,
            confirm: counts.new ?? 0,
            quotes: counts.awaiting_quote ?? 0,
            lowStock: lowStock.length,
          }}
        />
        {waiting.length > 0 && (
          <section aria-labelledby="oldest-title" className="grid gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3
                id="oldest-title"
                className="font-display text-lg font-semibold text-forest"
              >
                {t("overview.oldest.title")}
              </h3>
              <Link
                href="/admin/orders"
                className="font-semibold text-leaf underline-offset-4 hover:underline"
              >
                {t("overview.oldest.all")}
              </Link>
            </div>
            <OrderList rows={waiting} tab="todo" q="" />
          </section>
        )}
        <LowStockList items={lowStock} />
      </div>

      <section aria-labelledby="sales-title" className="grid gap-4">
        <h2
          id="sales-title"
          className="font-display text-xl font-semibold text-forest"
        >
          {t("sales.title")}
        </h2>
        <RangeFilter range={range} />
        <SalesReport report={report} />
      </section>
    </div>
  );
}
