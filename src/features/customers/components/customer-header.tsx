import { ArrowLeft, Mail, MessageCircle, Phone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatDateTime, formatPhone } from "@/lib/utils/format";
import { formatXaf } from "@/lib/utils/money";
import { whatsappUrl } from "@/lib/utils/whatsapp";
import type { Customer } from "../types";

/** Who the customer is, what they bought, and ways to reach them. */
export function CustomerHeader({ customer }: { customer: Customer }) {
  const t = useTranslations("admin.customers.detail");
  const locale = useLocale() as Locale;
  const button = buttonVariants({ variant: "secondary" });

  return (
    <div className="grid gap-5">
      <Link
        href="/admin/customers"
        className="flex min-h-11 w-fit items-center gap-2 font-semibold text-leaf underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden className="size-5" />
        {t("back")}
      </Link>
      <div className="grid gap-1">
        <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
          {customer.name}
        </h1>
        <p className="text-muted tabular-nums">{formatPhone(customer.phone)}</p>
        {customer.email && (
          <p className="break-all text-muted">{customer.email}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <a href={`tel:${customer.phone}`} className={button}>
          <Phone aria-hidden className="size-5" />
          {t("call")}
        </a>
        <a
          href={whatsappUrl(customer.phone)}
          target="_blank"
          rel="noopener noreferrer"
          className={button}
        >
          <MessageCircle aria-hidden className="size-5" />
          {t("whatsapp")}
        </a>
        {customer.email && (
          <a href={`mailto:${customer.email}`} className={button}>
            <Mail aria-hidden className="size-5" />
            {t("email")}
          </a>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: t("orders"), value: String(customer.orders) },
          { label: t("confirmed"), value: String(customer.boughtOrders) },
          { label: t("bought"), value: formatXaf(customer.boughtXaf, locale) },
          {
            label: t("first"),
            value: formatDateTime(customer.firstOrderAt, locale),
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-panel border border-line bg-white p-4"
          >
            <dt className="text-sm font-semibold text-muted">{item.label}</dt>
            <dd className="mt-1 text-lg font-semibold">{item.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted">{t("boughtHint")}</p>
    </div>
  );
}
