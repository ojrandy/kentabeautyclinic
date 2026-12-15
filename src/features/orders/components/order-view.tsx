import {
  CircleAlert,
  CircleCheck,
  Hourglass,
  MessageCircle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button-variants";
import { CopyButton } from "@/components/ui/copy-button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatXaf } from "@/lib/utils/money";
import { whatsappUrl } from "@/lib/utils/whatsapp";
import type { CustomerOrder, PaymentAccount } from "../server/queries";
import { OrderRefresh } from "./order-refresh";
import { ProofForm } from "./proof-form";
import { SaveLink } from "./save-link";

const SETTLED = new Set(["delivered", "cancelled"]);

/**
 * The private order page: status and next step, the clinic's payment details
 * and the proof form while a mobile money payment is due, what was ordered,
 * and ways to keep the link.
 */
export function OrderView({
  order,
  locale,
  token,
  account,
  whatsapp,
}: {
  order: CustomerOrder;
  locale: Locale;
  token: string;
  /** The clinic's account for this order's method, while payment is due. */
  account: PaymentAccount | null;
  /** The clinic's WhatsApp number, in E.164. */
  whatsapp: string;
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
  const payable =
    order.status === "awaiting_payment" &&
    order.paymentMethod !== "cash_on_delivery";
  const proof = order.latestProof;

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
          {t("statusLine", { status: t(`statuses.${order.status}`) })}
        </p>
        <p className="text-lg font-semibold text-forest">
          {t(`next.${order.status}`, { total: total ?? "", method })}
        </p>
      </section>

      {order.status === "payment_review" && proof?.status === "pending" && (
        <Notice tone="wait" title={t("pay.reviewTitle")}>
          {t("pay.reviewText", { id: proof.transactionId })}
        </Notice>
      )}

      {payable && proof?.status === "rejected" && (
        <Notice tone="problem" title={t("pay.rejectedTitle")}>
          {proof.rejectionReason &&
            t("pay.rejectedReason", { reason: proof.rejectionReason })}{" "}
          {t("pay.rejectedNext")}
        </Notice>
      )}

      {payable && (
        <section
          data-pay
          className="grid gap-5 rounded-panel bg-white p-5 shadow-soft"
        >
          <h2 className="font-display text-xl font-semibold text-forest">
            {t("pay.title", { method })}
          </h2>
          <ol className="grid list-decimal gap-1 pl-5">
            <li>{t("pay.step1", { total: total ?? "" })}</li>
            <li>{t("pay.step2")}</li>
            <li>{t("pay.step3")}</li>
          </ol>
          {account ? (
            <dl className="grid gap-3 rounded-control bg-mint p-4">
              <PayRow label={t("pay.accountName")}>
                <span data-account-name>{account.accountName}</span>
              </PayRow>
              <PayRow
                label={t("pay.number")}
                copy={{
                  value: account.number.replace(/\s/g, ""),
                  what: t("pay.number"),
                }}
              >
                <span data-account-number className="tabular-nums">
                  {account.number}
                </span>
              </PayRow>
              {order.totalXaf !== null && (
                <PayRow
                  label={t("pay.amount")}
                  copy={{
                    value: String(order.totalXaf),
                    what: t("pay.amount"),
                  }}
                >
                  <span className="tabular-nums">{total}</span>
                </PayRow>
              )}
            </dl>
          ) : (
            <p className="rounded-control bg-warning-soft p-4 font-semibold text-warning">
              {t("pay.noAccount", { method })}
            </p>
          )}
          <h3 className="font-display text-lg font-semibold text-forest">
            {t("pay.proofTitle")}
          </h3>
          <ProofForm token={token} />
        </section>
      )}

      <section className="grid gap-3 rounded-control border border-gold/60 bg-white p-4">
        <p>{t("saveLink")}</p>
        <SaveLink title={order.number} />
      </section>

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
          href={whatsappUrl(
            whatsapp,
            t("whatsappMessage", { number: order.number }),
          )}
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
      {!SETTLED.has(order.status) && <OrderRefresh />}
    </div>
  );
}

function Notice({
  tone,
  title,
  children,
}: {
  tone: "wait" | "problem";
  title: string;
  children: ReactNode;
}) {
  const Icon = tone === "wait" ? Hourglass : CircleAlert;
  return (
    <section
      data-notice={tone}
      className={
        tone === "wait"
          ? "grid gap-1 rounded-panel bg-warning-soft p-5 text-warning"
          : "grid gap-1 rounded-panel bg-danger-soft p-5 text-danger"
      }
    >
      <h2 className="flex items-center gap-2 font-semibold">
        <Icon aria-hidden className="size-5 shrink-0" />
        {title}
      </h2>
      <p>{children}</p>
    </section>
  );
}

function PayRow({
  label,
  copy,
  children,
}: {
  label: string;
  copy?: { value: string; what: string };
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="flex items-center gap-3 text-lg font-semibold">
        {children}
        {copy && <CopyButton value={copy.value} what={copy.what} />}
      </dd>
    </div>
  );
}
