import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/features/admin/server/auth";
import { adminLocale } from "@/features/admin/server/page";
import { ProductEditor } from "@/features/catalogue-editor/components/product-editor";
import {
  getEditableProduct,
  listCategories,
} from "@/features/catalogue-editor/server/queries";

type Props = { params: Promise<{ locale: string; id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!UUID.test(id)) return {};
  const product = await getEditableProduct(id).catch(() => null);
  return { title: product?.nameEn };
}

export default async function EditProductPage({ params }: Props) {
  await adminLocale(params);
  await requireStaff();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [product, categories] = await Promise.all([
    getEditableProduct(id),
    listCategories(),
  ]);
  if (!product) notFound();
  // A new key after each save loads the saved version, new size ids included.
  return (
    <ProductEditor
      key={product.updatedAt}
      product={product}
      categories={categories}
    />
  );
}
