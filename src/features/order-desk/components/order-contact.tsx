import { MessageCircle, Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { CopyButton } from "@/components/ui/copy-button";
import { formatPhone } from "@/lib/utils/format";
import type { DeskOrder } from "../types";

export function OrderContact({ order }: { order: DeskOrder }) {
  const t = useTranslations("admin.orders.detail");
  const digits = order.customer.phone.replace(/\D/g, "");
  const whatsapp = `https://wa.me/${digits}?text=${encodeURIComponent(order.whatsappMessage)}`;

  return (
    <section aria-labelledby="customer-title" className="grid gap-4">
      <h2
        id="customer-title"
        className="font-display text-lg font-semibold text-forest"
      >
        {t("customer")}
      </h2>
      <dl className="grid gap-3">
        <div>
          <dt className="sr-only">{t("customer")}</dt>
          <dd className="text-lg font-semibold">{order.customer.name}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">{t("phone")}</dt>
          <dd className="tabular-nums">{formatPhone(order.customer.phone)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">{t("email")}</dt>
          <dd className="break-all">{order.customer.email ?? t("noEmail")}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">{t("writes")}</dt>
          <dd>{t(`languages.${order.locale}`)}</dd>
        </div>
      </dl>
      <div className="grid grid-cols-2 gap-2">
        <a
          href={`tel:${order.customer.phone}`}
          className={buttonVariants({ variant: "secondary" })}
        >
          <Phone aria-hidden className="size-5" />
          {t("call")}
        </a>
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "secondary" })}
          data-whatsapp
        >
          <MessageCircle aria-hidden className="size-5" />
          {t("whatsapp")}
        </a>
      </div>
      <p className="text-sm text-muted">
        {t("whatsappHint", { language: t(`languages.${order.locale}`) })}
      </p>
      <CopyButton value={order.orderLink} what={t("orderLink")}>
        {t("copyLink")}
      </CopyButton>
    </section>
  );
}
