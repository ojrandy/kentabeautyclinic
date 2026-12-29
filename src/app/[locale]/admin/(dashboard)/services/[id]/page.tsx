import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/features/admin/server/auth";
import { adminLocale } from "@/features/admin/server/page";
import { ServiceEditor } from "@/features/catalogue-editor/components/service-editor";
import { getEditableService } from "@/features/catalogue-editor/server/queries";

type Props = { params: Promise<{ locale: string; id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!UUID.test(id)) return {};
  const service = await getEditableService(id).catch(() => null);
  return { title: service?.nameEn };
}

export default async function EditServicePage({ params }: Props) {
  await adminLocale(params);
  await requireStaff();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const service = await getEditableService(id);
  if (!service) notFound();
  return <ServiceEditor key={service.updatedAt} service={service} />;
}
