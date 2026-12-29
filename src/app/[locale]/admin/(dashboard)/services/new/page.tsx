import { requireStaff } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { ServiceEditor } from "@/features/catalogue-editor/components/service-editor";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "services.editor.newTitle");

export default async function NewServicePage({ params }: AdminPageProps) {
  await adminLocale(params);
  await requireStaff();
  return <ServiceEditor service={null} />;
}
