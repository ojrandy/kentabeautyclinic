import { PendingSection } from "@/features/admin/components/pending-section";
import { requireStaff } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "nav.products");

// Built in Prompt 4.3.
export default async function ProductsPage({ params }: AdminPageProps) {
  await adminLocale(params);
  await requireStaff();
  return <PendingSection section="products" />;
}
