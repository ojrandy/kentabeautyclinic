import { ArrowLeft, Hourglass } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatXaf } from "@/lib/utils/money";
import { formatDateTime } from "@/lib/utils/format";
import { actionsFor } from "../statuses";
import type { DeskOrder } from "../types";
import { CancelOrder } from "./cancel-order";
import { NextStep } from "./next-step";
import { OrderContact } from "./order-contact";
import { OrderEmails } from "./order-emails";
import { OrderHistory } from "./order-history";
import { OrderWatch } from "./order-watch";
import { PaymentReview } from "./payment-review";
import { QuoteForm } from "./quote-form";
import { StatusBadge } from "./status-badge";

const panel = "rounded-panel border border-line bg-white p-5 sm:p-6";

/**
 * One order: what to do now first, then what was ordered and its history,
 * with the customer and delivery beside it on wide screens. Only the actions
 * the current status allows are shown; the database checks them again.
 */
export function OrderDetail({ order }: { order: DeskOrder }) {
  const t = useTranslations("admin.orders");
  const locale = useLocale();
  const actions = actionsFor({
    status: order.status,
    hasPendingProof: order.pendingProof !== null,
  });
  const money = (amount: number) => formatXaf(amount, locale);
  const waiting =
    !actions.advanceTo && !actions.setQuote && !actions.reviewProof
      ? order.status
      : null;

  return (
    <div className="grid gap-6" data-order-status={order.status}>
      <OrderWatch orderId={order.id} status={order.status} />
      <Link
        href="/admin/orders"
        className="flex w-fit items-center gap-2 rounded-control py-2 font-semibold text-leaf hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t("detail.back")}
      </Link>

      <header className="grid gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-semibold text-forest tabular-nums sm:text-3xl">
            {order.number}
          </h1>
          <StatusBadge status={order.status} />
        </div>
        <p className="text-muted">
          {t("detail.placed", {
            date: formatDateTime(order.createdAt, locale),
          })}
          {" · "}
          {t(`methods.${order.paymentMethod}`)}
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:[&>:not(aside)]:col-start-1">
        {!(actions.reviewProof && order.pendingProof) && (
          <section
            aria-labelledby="now-title"
            className={`${panel} grid gap-4`}
          >
            <h2
              id="now-title"
              className="font-display text-lg font-semibold text-forest"
            >
              {t("detail.now")}
            </h2>
            {actions.advanceTo && (
              <NextStep
                orderId={order.id}
                from={order.status}
                to={actions.advanceTo}
              />
            )}
            {actions.setQuote && (
              <QuoteForm orderId={order.id} subtotalXaf={order.subtotalXaf} />
            )}
            {waiting && waiting in WAITING && (
              <p className="flex gap-2 text-muted">
                <Hourglass aria-hidden className="mt-0.5 size-5 shrink-0" />
                {t(`detail.waiting.${waiting as keyof typeof WAITING}`)}
              </p>
            )}
            {actions.cancel && (
              <div className="border-t border-line pt-3">
                <CancelOrder orderId={order.id} number={order.number} />
              </div>
            )}
          </section>
        )}

        {actions.reviewProof && order.pendingProof && (
          <PaymentReview
            order={order}
            pending={order.pendingProof}
            footer={
              actions.cancel && (
                <CancelOrder orderId={order.id} number={order.number} />
              )
            }
          />
        )}

        <aside className="grid gap-6 self-start lg:col-start-2 lg:row-span-6 lg:row-start-1">
          <div className={panel}>
            <OrderContact order={order} />
          </div>
          <section
            aria-labelledby="delivery-title"
            className={`${panel} grid gap-3`}
          >
            <h2
              id="delivery-title"
              className="font-display text-lg font-semibold text-forest"
            >
              {t("detail.deliveryTitle")}
            </h2>
            <dl className="grid gap-3">
              <div>
                <dt className="text-sm text-muted">{t("detail.zone")}</dt>
                <dd>
                  {order.zone[locale]}{" "}
                  <span className="text-muted">
                    (
                    {t(
                      order.deliveryMode === "fixed"
                        ? "detail.fixedFee"
                        : "detail.quotedFee",
                    )}
                    )
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted">{t("detail.address")}</dt>
                <dd className="whitespace-pre-line">{order.address}</dd>
              </div>
              {order.customerNote && (
                <div>
                  <dt className="text-sm text-muted">
                    {t("detail.customerNote")}
                  </dt>
                  <dd className="whitespace-pre-line">{order.customerNote}</dd>
                </div>
              )}
            </dl>
          </section>
          <div className={panel}>
            <OrderEmails
              emails={order.emails}
              hasCustomerEmail={order.customer.email !== null}
              ready={order.emailReady}
            />
          </div>
        </aside>

        <section
          aria-labelledby="items-title"
          className={`${panel} grid gap-4`}
        >
          <h2
            id="items-title"
            className="font-display text-lg font-semibold text-forest"
          >
            {t("detail.items")}
          </h2>
          <ul className="grid divide-y divide-line">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="flex justify-between gap-4 py-3 first:pt-0"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{item.name[locale]}</p>
                  <p className="text-sm text-muted tabular-nums">
                    {item.size && `${item.size[locale]} · `}
                    {item.quantity} × {money(item.unitPriceXaf)}
                  </p>
                </div>
                <p className="font-semibold whitespace-nowrap tabular-nums">
                  {money(item.lineTotalXaf)}
                </p>
              </li>
            ))}
          </ul>
          <dl className="grid gap-2 border-t border-line pt-4 tabular-nums">
            <div className="flex justify-between gap-4">
              <dt>{t("detail.subtotal")}</dt>
              <dd>{money(order.subtotalXaf)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>{t("detail.delivery")}</dt>
              <dd>
                {order.deliveryFeeXaf === null
                  ? t("detail.feeToSet")
                  : money(order.deliveryFeeXaf)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 text-lg font-semibold">
              <dt>{t("detail.total")}</dt>
              <dd data-total>
                {order.totalXaf === null
                  ? t("detail.feeToSet")
                  : money(order.totalXaf)}
              </dd>
            </div>
          </dl>
        </section>

        {order.proofs.some((proof) => proof.status !== "pending") && (
          <section
            aria-labelledby="proofs-title"
            className={`${panel} grid gap-3`}
          >
            <h2
              id="proofs-title"
              className="font-display text-lg font-semibold text-forest"
            >
              {t("review.earlier")}
            </h2>
            <ul className="grid gap-3">
              {order.proofs
                .filter((proof) => proof.status !== "pending")
                .map((proof) => (
                  <li key={proof.id} className="grid gap-1">
                    <p className="font-semibold">
                      {t(`review.statuses.${proof.status}`)}
                      {proof.reviewedBy &&
                        ` ${t("review.reviewedBy", { name: proof.reviewedBy })}`}
                    </p>
                    <p className="text-sm text-muted">
                      {t("review.earlierLine", {
                        transaction: proof.transactionId,
                        date: formatDateTime(proof.createdAt, locale),
                      })}
                    </p>
                    {proof.rejectionReason && (
                      <p className="rounded-control bg-mint px-3 py-2">
                        {proof.rejectionReason}
                      </p>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        )}

        <div className={panel}>
          <OrderHistory orderId={order.id} events={order.events} />
        </div>
      </div>
    </div>
  );
}

// Statuses where the clinic waits; each has a sentence saying so.
const WAITING = {
  awaiting_payment: true,
  delivered: true,
  cancelled: true,
  payment_review: true,
} as const;
