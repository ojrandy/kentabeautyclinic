import { requireStaff } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { SetEditor } from "@/features/catalogue-editor/components/set-editor";
import { listVariantOptions } from "@/features/catalogue-editor/server/queries";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "catalogue.editor.newSetTitle");

export default async function NewSetPage({ params }: AdminPageProps) {
  await adminLocale(params);
  await requireStaff();
  return <SetEditor set={null} options={await listVariantOptions()} />;
}
