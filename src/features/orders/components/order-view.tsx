import { CircleCheck, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatXaf } from "@/lib/utils/money";
import { whatsappUrl } from "@/lib/utils/whatsapp";
import type { CustomerOrder } from "../server/queries";

/**
 * The private order page, kept minimal for now: what was ordered, the totals
 * and the next step. Payment details and proof upload arrive in 3.6.
 */
export function OrderView({
  order,
  locale,
}: {
  order: CustomerOrder;
  locale: Locale;
}) {
  const t = useTranslations("order");
  const checkout = useTranslations("checkout");
  const placedOn = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "Africa/Douala",
  }).format(new Date(order.createdAt));
  const method = checkout(`methods.${order.paymentMethod}`);
  const total =
    order.totalXaf !== null ? formatXaf(order.totalXaf, locale) : null;

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 pt-8 pb-24 sm:px-6 lg:pt-12 lg:pb-28">
      <header className="grid gap-2">
        <p className="flex items-center gap-2 font-semibold text-leaf-deep">
          <CircleCheck aria-hidden className="size-5" />
          {t("received")}
        </p>
        <h1
          data-order-number={order.number}
          className="font-display text-3xl font-semibold text-forest md:text-4xl"
        >
          {t.rich("number", {
            number: order.number,
            num: (chunks) => (
              <span className="whitespace-nowrap">{chunks}</span>
            ),
          })}
        </h1>
        <p className="text-muted">{t("placedOn", { date: placedOn })}</p>
      </header>

      <section
        data-order-status={order.status}
        className="grid gap-2 rounded-panel bg-mint p-5"
      >
        <p className="text-sm font-semibold text-muted">
          {t("status")}: {t(`statuses.${order.status}`)}
        </p>
        <p className="text-lg font-semibold text-forest">
          {t(`next.${order.status}`, { total: total ?? "", method })}
        </p>
      </section>

      <p className="rounded-control border border-gold/60 bg-white p-4">
        {t("saveLink")}
      </p>

      <section className="grid gap-4 rounded-panel bg-white p-5 shadow-soft">
        <h2 className="font-display text-xl font-semibold text-forest">
          {t("items")}
        </h2>
        <ul className="grid gap-3">
          {order.items.map((item, index) => (
            <li
              key={index}
              className="flex justify-between gap-4 border-b border-line pb-3 last:border-b-0"
            >
              <span>
                {item.quantity} × {item.name[locale]}
                <span className="block text-sm text-muted">
                  {item.size ? item.size[locale] : t("set")}
                </span>
              </span>
              <span className="font-semibold whitespace-nowrap tabular-nums">
                {formatXaf(item.lineTotalXaf, locale)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="grid gap-2 border-t border-line pt-4 tabular-nums">
          <div className="flex justify-between gap-4">
            <dt>{t("subtotal")}</dt>
            <dd>{formatXaf(order.subtotalXaf, locale)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>{t("delivery", { zone: order.zone[locale] })}</dt>
            <dd>
              {order.deliveryFeeXaf !== null
                ? formatXaf(order.deliveryFeeXaf, locale)
                : t("toConfirm")}
            </dd>
          </div>
          <div className="flex justify-between gap-4 text-lg font-semibold text-forest">
            <dt>{t("total")}</dt>
            <dd data-order-total={order.totalXaf ?? undefined}>
              {total ?? t("toConfirm")}
            </dd>
          </div>
          <div className="flex justify-between gap-4 text-sm text-muted">
            <dt>{t("methodLabel")}</dt>
            <dd>{method}</dd>
          </div>
        </dl>
      </section>

      <div className="flex flex-wrap gap-3">
        <a
          href={whatsappUrl(t("whatsappMessage", { number: order.number }))}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "secondary" })}
        >
          <MessageCircle aria-hidden className="size-5" />
          {t("whatsapp")}
        </a>
        <Link href="/shop" className={buttonVariants({ variant: "ghost" })}>
          {t("continue")}
        </Link>
      </div>
    </div>
  );
}
