import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireStaff } from "@/features/admin/server/auth";
import { adminLocale, adminMetadata } from "@/features/admin/server/page";
import { CustomerHeader } from "@/features/customers/components/customer-header";
import { phoneFromParam } from "@/features/customers/schemas";
import { getCustomer } from "@/features/customers/server/queries";
import { OrderList } from "@/features/order-desk/components/order-list";
import { ordersForPhone } from "@/features/order-desk/server/queries";

type Props = { params: Promise<{ locale: string; phone: string }> };

const SHOWN = 100;

// The title names no customer: browser history and tabs can be seen by others.
export const generateMetadata = ({ params }: Props) =>
  adminMetadata(params, "customers.detail.metaTitle");

export default async function CustomerPage({ params }: Props) {
  await adminLocale(params);
  await requireStaff();
  const t = await getTranslations("admin.customers.detail");
  const phone = phoneFromParam((await params).phone);
  if (!phone) notFound();

  const [customer, orders] = await Promise.all([
    getCustomer(phone),
    ordersForPhone(phone, SHOWN),
  ]);
  if (!customer) notFound();

  return (
    <div className="grid gap-8">
      <CustomerHeader customer={customer} />
      <section aria-labelledby="history-title" className="grid gap-3">
        <h2
          id="history-title"
          className="font-display text-xl font-semibold text-forest"
        >
          {t("history")}
        </h2>
        <OrderList rows={orders} tab="all" q="" />
        {customer.orders > SHOWN && (
          <p className="text-sm text-muted">
            {t("latest", { shown: SHOWN, total: customer.orders })}
          </p>
        )}
      </section>
    </div>
  );
}
