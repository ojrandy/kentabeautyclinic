import { getTranslations } from "next-intl/server";
import { requireStaff } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { CustomerList } from "@/features/customers/components/customer-list";
import { CustomerPagination } from "@/features/customers/components/customer-pagination";
import { CustomerSearch } from "@/features/customers/components/customer-search";
import { parseCustomerParams } from "@/features/customers/schemas";
import { listCustomers } from "@/features/customers/server/queries";

type Props = AdminPageProps & {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "nav.customers");

export default async function CustomersPage({ params, searchParams }: Props) {
  await adminLocale(params);
  await requireStaff();
  const t = await getTranslations("admin.customers");
  const view = parseCustomerParams(await searchParams);
  const { rows, total } = await listCustomers(view);

  return (
    <div className="grid gap-5">
      <div className="grid gap-1">
        <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
          {t("title")}
        </h1>
        <p className="max-w-prose text-muted">{t("intro")}</p>
      </div>
      <CustomerSearch q={view.q} />
      {view.q && (
        <p className="font-semibold" role="status">
          {t("search.results", { q: view.q })}
        </p>
      )}
      <CustomerList rows={rows} q={view.q} />
      <CustomerPagination params={view} total={total} />
    </div>
  );
}
