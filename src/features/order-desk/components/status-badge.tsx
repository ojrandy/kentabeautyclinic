import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { statusTone, type OrderStatus } from "../statuses";

export function StatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("admin.orders.statuses");
  return (
    <Badge tone={statusTone(status)} data-status={status}>
      {t(status)}
    </Badge>
  );
}
