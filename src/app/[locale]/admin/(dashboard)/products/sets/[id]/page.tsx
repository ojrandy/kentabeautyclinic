import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/features/admin/server/auth";
import { adminLocale } from "@/features/admin/server/page";
import { SetEditor } from "@/features/catalogue-editor/components/set-editor";
import {
  getEditableSet,
  listVariantOptions,
} from "@/features/catalogue-editor/server/queries";

type Props = { params: Promise<{ locale: string; id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!UUID.test(id)) return {};
  const set = await getEditableSet(id).catch(() => null);
  return { title: set?.nameEn };
}

export default async function EditSetPage({ params }: Props) {
  await adminLocale(params);
  await requireStaff();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [set, options] = await Promise.all([
    getEditableSet(id),
    listVariantOptions(),
  ]);
  if (!set) notFound();
  return <SetEditor key={set.updatedAt} set={set} options={options} />;
}
