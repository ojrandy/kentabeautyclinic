import { requireStaff } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { ProductEditor } from "@/features/catalogue-editor/components/product-editor";
import { listCategories } from "@/features/catalogue-editor/server/queries";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "catalogue.editor.newTitle");

export default async function NewProductPage({ params }: AdminPageProps) {
  await adminLocale(params);
  await requireStaff();
  return <ProductEditor product={null} categories={await listCategories()} />;
}
