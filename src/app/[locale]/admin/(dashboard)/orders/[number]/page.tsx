import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/features/admin/server/auth";
import { adminLocale } from "@/features/admin/server/page";
import { OrderDetail } from "@/features/order-desk/components/order-detail";
import { getDeskOrder } from "@/features/order-desk/server/queries";

type Props = { params: Promise<{ locale: string; number: string }> };

// Real orders are KBC-000123; browser tests use E2E-… numbers.
const NUMBER = /^[A-Z0-9-]{3,40}$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { number } = await params;
  return { title: NUMBER.test(number) ? number : undefined };
}

export default async function OrderPage({ params }: Props) {
  await adminLocale(params);
  await requireStaff();
  const { number } = await params;
  if (!NUMBER.test(number)) notFound();
  const order = await getDeskOrder(number);
  if (!order) notFound();
  return <OrderDetail order={order} />;
}
