import { AdminShell } from "@/features/admin/components/admin-shell";
import { requireStaff } from "@/features/admin/server/auth";
import { adminLocale, type AdminPageProps } from "@/features/admin/server/page";
import { OrdersLive } from "@/features/order-desk/components/orders-live";

// Layouts are not re-run on every navigation, so each page checks access
// again. This check only decides whether to draw the frame.
export default async function DashboardLayout({
  children,
  params,
}: AdminPageProps & { children: React.ReactNode }) {
  await adminLocale(params);
  const member = await requireStaff();
  return (
    <AdminShell member={member}>
      {children}
      <OrdersLive />
    </AdminShell>
  );
}
