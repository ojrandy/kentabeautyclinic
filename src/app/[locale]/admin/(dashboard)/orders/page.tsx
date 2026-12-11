import { getTranslations } from "next-intl/server";
import { requireStaff } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { OrderList } from "@/features/order-desk/components/order-list";
import { OrderPagination } from "@/features/order-desk/components/order-pagination";
import { OrderSearch } from "@/features/order-desk/components/order-search";
import { OrderTabs } from "@/features/order-desk/components/order-tabs";
import { SoundToggle } from "@/features/order-desk/components/sound-toggle";
import { parseListParams } from "@/features/order-desk/schemas";
import { listOrders } from "@/features/order-desk/server/queries";

type Props = AdminPageProps & {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "orders.title");

export default async function OrdersPage({ params, searchParams }: Props) {
  await adminLocale(params);
  await requireStaff();
  const t = await getTranslations("admin.orders");
  const view = parseListParams(await searchParams);
  const { rows, total, counts } = await listOrders(view);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
          {t("title")}
        </h1>
        <SoundToggle />
      </div>
      <OrderSearch q={view.q} tab={view.tab} />
      <OrderTabs current={view.tab} counts={counts} q={view.q} />
      {view.q && (
        <p className="font-semibold" role="status">
          {t("search.results", { q: view.q })}
        </p>
      )}
      <OrderList rows={rows} tab={view.tab} q={view.q} />
      <OrderPagination params={view} total={total} />
    </div>
  );
}
