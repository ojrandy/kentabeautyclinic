import { PendingSection } from "@/features/admin/components/pending-section";
import { requireOwner } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "nav.staff");

// Built in Prompt 4.4.
export default async function StaffPage({ params }: AdminPageProps) {
  await adminLocale(params);
  await requireOwner();
  return <PendingSection section="staff" />;
}
