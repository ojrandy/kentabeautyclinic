"use client";

import { Expand, TriangleAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { formatXaf } from "@/lib/utils/money";
import { formatDateTime } from "@/lib/utils/format";
import { approvePayment, getProofUrl, rejectPayment } from "../server/actions";
import type { DeskOrder } from "../types";
import { DeskFailure } from "./desk-failure";
import { useDeskAction } from "./use-desk-action";

type Pending = NonNullable<DeskOrder["pendingProof"]>;

export function PaymentReview({
  order,
  pending,
  footer,
}: {
  order: Pick<DeskOrder, "number" | "totalXaf" | "paymentMethod" | "account">;
  pending: Pending;
  /** Other actions for the order, such as cancelling, below the review. */
  footer?: ReactNode;
}) {
  const t = useTranslations("admin.orders");
  const locale = useLocale();
  const { proof, screenshotUrl, reuses } = pending;
  const method = t(`methods.${order.paymentMethod}`);
  const amount =
    order.totalXaf === null ? "" : formatXaf(order.totalXaf, locale);

  const [seen, setSeen] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [fullSize, setFullSize] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const approve = useDeskAction(approvePayment);
  const reject = useDeskAction(rejectPayment);
  const viewer = useDeskAction(getProofUrl);

  const approvedElsewhere = reuses.filter(
    (reuse) => reuse.status === "approved",
  );
  const sentElsewhere = reuses.filter((reuse) => reuse.status !== "approved");
  const list = (items: typeof reuses) =>
    new Intl.ListFormat(locale, { type: "conjunction" }).format(
      items.map((item) => item.orderNumber),
    );
  const busy = approve.pending || reject.pending;

  return (
    <section
      aria-labelledby="review-title"
      className="grid gap-5 rounded-panel border-2 border-warning/40 bg-white p-5 sm:p-6"
      data-payment-review
    >
      <h2
        id="review-title"
        className="font-display text-xl font-semibold text-forest"
      >
        {t("review.title")}
      </h2>

      <div className="grid gap-5 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
        <figure className="grid content-start gap-2">
          <div className="overflow-hidden rounded-control border border-line bg-mint">
            {screenshotUrl && !imageFailed ? (
              // eslint-disable-next-line @next/next/no-img-element -- a private screenshot behind a 60-second link; the image optimiser would keep a copy
              <img
                src={screenshotUrl}
                alt={t("review.screenshotAlt", { number: order.number })}
                onError={() => setImageFailed(true)}
                className="max-h-80 w-full object-contain"
              />
            ) : (
              <p className="p-4 text-sm text-muted">
                {t("review.screenshotMissing")}
              </p>
            )}
          </div>
          <figcaption>
            <Button
              variant="secondary"
              size="sm"
              loading={viewer.pending}
              onClick={() =>
                viewer.run({ proofId: proof.id }, undefined, ({ url }) =>
                  setFullSize(url),
                )
              }
            >
              <Expand aria-hidden className="size-4" />
              {t("review.fullSize")}
            </Button>
          </figcaption>
          <DeskFailure message={viewer.failure} />
        </figure>

        <dl className="grid content-start gap-4">
          <div className="grid gap-0.5">
            <dt className="text-sm text-muted">{t("review.expected")}</dt>
            <dd
              className="font-display text-2xl font-semibold tabular-nums"
              data-expected
            >
              {amount}
            </dd>
          </div>
          <div className="grid gap-0.5">
            <dt className="text-sm text-muted">{t("review.transaction")}</dt>
            <dd
              className="font-mono text-lg font-semibold break-all"
              data-transaction
            >
              {proof.transactionId}
            </dd>
          </div>
          <div className="grid gap-0.5">
            <dt className="text-sm text-muted">{t("review.into")}</dt>
            <dd>
              {order.account ? (
                <>
                  <span className="font-semibold">{method}</span>{" "}
                  <span className="tabular-nums">{order.account.number}</span>
                  <span className="block text-muted">
                    {order.account.accountName}
                  </span>
                </>
              ) : (
                t("review.noAccount", { method })
              )}
            </dd>
          </div>
          <div className="text-sm text-muted">
            {t("review.sentOn", {
              date: formatDateTime(proof.createdAt, locale),
            })}
          </div>
        </dl>
      </div>

      {approvedElsewhere.length > 0 && (
        <p
          role="note"
          data-reused="approved"
          className="flex gap-2 rounded-control bg-danger-soft p-4 font-semibold text-danger"
        >
          <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          {t("review.reusedApproved", { orders: list(approvedElsewhere) })}
        </p>
      )}
      {sentElsewhere.length > 0 && (
        <p
          role="note"
          data-reused="sent"
          className="flex gap-2 rounded-control bg-warning-soft p-4 font-semibold text-warning"
        >
          <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          {t("review.reused", { orders: list(sentElsewhere) })}
        </p>
      )}

      <div className="grid gap-4 border-t border-line pt-5">
        <Checkbox
          label={t("review.seen", { amount, method })}
          hint={t("review.seenHint")}
          checked={seen}
          onChange={(event) => setSeen(event.target.checked)}
          error={approve.fieldErrors.seenMoney}
        />
        <DeskFailure message={approve.failure} />
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            loading={approve.pending}
            aria-disabled={reject.pending || undefined}
            onClick={() => {
              if (busy) return;
              approve.run(
                // Sent as ticked or not; the server refuses an unticked approval.
                { proofId: proof.id, seenMoney: seen },
                t("review.approved"),
              );
            }}
          >
            {t("review.approve")}
          </Button>
          <Button
            variant="secondary"
            aria-disabled={busy || undefined}
            onClick={() => !busy && setRejecting(true)}
          >
            {t("review.reject")}
          </Button>
        </div>
      </div>

      {footer && <div className="border-t border-line pt-3">{footer}</div>}

      <Dialog
        open={rejecting}
        onClose={() => setRejecting(false)}
        dismissible={!reject.pending}
        title={t("review.rejectTitle")}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={reject.pending}
              onClick={() => setRejecting(false)}
            >
              {t("review.keep")}
            </Button>
            <Button
              variant="danger"
              loading={reject.pending}
              onClick={() =>
                reject.run(
                  { proofId: proof.id, reason },
                  t("review.rejected"),
                  () => setRejecting(false),
                )
              }
            >
              {t("review.rejectSubmit")}
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <DeskFailure message={reject.failure} />
          <Textarea
            label={t("review.reason")}
            hint={t("review.reasonHint")}
            value={reason}
            maxLength={500}
            rows={4}
            onChange={(event) => setReason(event.target.value)}
            error={reject.fieldErrors.reason}
          />
        </div>
      </Dialog>

      <Dialog
        open={fullSize !== null}
        onClose={() => setFullSize(null)}
        title={t("review.screenshot")}
        className="max-w-3xl"
      >
        {fullSize && (
          // eslint-disable-next-line @next/next/no-img-element -- a private screenshot behind a 60-second link
          <img
            src={fullSize}
            alt={t("review.screenshotAlt", { number: order.number })}
            className="mx-auto max-h-[75dvh] w-auto"
          />
        )}
      </Dialog>
    </section>
  );
}
