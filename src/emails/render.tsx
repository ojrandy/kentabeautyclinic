import { render } from "@react-email/render";
import type { ReactElement, ReactNode } from "react";
import { formatDateTime, formatPhone } from "@/lib/utils/format";
import { formatXaf } from "@/lib/utils/money";
import {
  Action,
  Callout,
  EmailFrame,
  Facts,
  OrderSummary,
  Paragraph,
} from "./parts";
import { emailTranslator, type EmailTranslator } from "./translator";
import type {
  EmailContent,
  EmailContext,
  EmailOrder,
  PaymentAccountState,
  RenderedEmail,
} from "./types";

type Built = {
  subject: string;
  heading: ReactNode;
  /** The line inboxes show after the subject. */
  preview: string;
  audience: "customer" | "clinic";
  body: ReactElement;
};

/**
 * Builds one email in its language, as HTML and as plain text. Pure: it
 * reads nothing, so the sender, the tests and the preview script share it.
 */
export async function renderEmail(
  content: EmailContent,
  context: EmailContext,
): Promise<RenderedEmail> {
  const t = emailTranslator(context.locale);
  const built = build(content, context, t);
  const element = (
    <EmailFrame
      t={t}
      locale={context.locale}
      preview={built.preview}
      heading={built.heading}
      audience={built.audience}
      whatsapp={context.whatsapp}
      testFor={context.testFor}
    >
      {built.body}
    </EmailFrame>
  );
  const [html, text] = await Promise.all([
    render(element),
    render(element, { plainText: true }),
  ]);
  return {
    subject: context.testFor
      ? t("testSubject", { subject: built.subject })
      : built.subject,
    html,
    text,
  };
}

function build(
  content: EmailContent,
  { locale }: EmailContext,
  t: EmailTranslator,
): Built {
  const money = (amount: number | null) =>
    amount === null ? t("toConfirm") : formatXaf(amount, locale);
  const method = (order: EmailOrder) => t(`methods.${order.method}`);
  // Order numbers stay on one line instead of breaking at their hyphen.
  const keep = (chunks: ReactNode) => (
    <span style={{ whiteSpace: "nowrap" }}>{chunks}</span>
  );
  const summary = (order: EmailOrder) => (
    <OrderSummary t={t} locale={locale} order={order} />
  );
  const viewOrder = (order: EmailOrder, label: string) => (
    <>
      <Action t={t} href={order.orderLink} label={label} />
      <Paragraph>{t("keepLink")}</Paragraph>
    </>
  );

  switch (content.template) {
    case "order-received-customer": {
      const { order } = content;
      const status =
        order.status === "new" || order.status === "awaiting_quote"
          ? order.status
          : "awaiting_payment";
      const values = { number: order.number };
      return {
        audience: "customer",
        subject: t("orderReceivedCustomer.subject", { number: order.number }),
        heading: t("orderReceivedCustomer.heading", {
          name: firstName(order.customerName),
        }),
        preview: t.markup("orderReceivedCustomer.intro", {
          ...values,
          num: text,
        }),
        body: (
          <>
            <Paragraph>
              {t.rich("orderReceivedCustomer.intro", { ...values, num: keep })}
            </Paragraph>
            <Callout tone="mint">
              {t(`orderReceivedCustomer.next.${status}`, {
                zone: order.zone,
                total: money(order.totalXaf),
                method: method(order),
              })}
            </Callout>
            {summary(order)}
            {viewOrder(order, t("orderReceivedCustomer.action"))}
          </>
        ),
      };
    }

    case "order-received-clinic": {
      const { order } = content;
      const status =
        order.status === "new" || order.status === "awaiting_quote"
          ? order.status
          : "awaiting_payment";
      const intro = t("orderReceivedClinic.intro", {
        name: order.customerName,
        method: method(order),
      });
      return {
        audience: "clinic",
        subject: t("orderReceivedClinic.subject", {
          number: order.number,
          name: order.customerName,
        }),
        heading: t.rich("orderReceivedClinic.heading", {
          number: order.number,
          num: keep,
        }),
        preview: intro,
        body: (
          <>
            <Paragraph>{intro}</Paragraph>
            <Callout tone="mint">
              {t(`orderReceivedClinic.next.${status}`, {
                total: money(order.totalXaf),
                method: method(order),
              })}
            </Callout>
            <Facts
              rows={[
                [t("orderReceivedClinic.customer"), order.customerName],
                [
                  t("orderReceivedClinic.phone"),
                  formatPhone(order.customerPhone),
                ],
                [
                  t("orderReceivedClinic.email"),
                  order.customerEmail ?? t("orderReceivedClinic.noEmail"),
                ],
                [
                  t("orderReceivedClinic.deliverTo"),
                  `${order.zone}\n${order.address}`,
                ],
                ...(order.note
                  ? ([[t("orderReceivedClinic.note"), order.note]] as [
                      string,
                      string,
                    ][])
                  : []),
              ]}
            />
            {summary(order)}
            <Action
              t={t}
              href={order.deskLink}
              label={t("orderReceivedClinic.action")}
            />
          </>
        ),
      };
    }

    case "payment-proof-clinic": {
      const { order, proof } = content;
      const paidWith = t(`methods.${proof.method}`);
      const values = { name: order.customerName, number: order.number };
      return {
        audience: "clinic",
        subject: t("paymentProofClinic.subject", { number: order.number }),
        heading: t("paymentProofClinic.heading"),
        preview: t.markup("paymentProofClinic.intro", { ...values, num: text }),
        body: (
          <>
            <Paragraph>
              {t.rich("paymentProofClinic.intro", { ...values, num: keep })}
            </Paragraph>
            <Facts
              rows={[
                [t("paymentProofClinic.transaction"), proof.transactionId],
                [t("paymentProofClinic.method"), paidWith],
                [t("paymentProofClinic.expected"), money(order.totalXaf)],
              ]}
            />
            <Callout tone="warning">
              {t("paymentProofClinic.warning", {
                total: money(order.totalXaf),
                method: paidWith,
              })}
            </Callout>
            <Action
              t={t}
              href={order.deskLink}
              label={t("paymentProofClinic.action")}
            />
          </>
        ),
      };
    }

    case "quote-ready": {
      const { order } = content;
      const values = {
        zone: order.zone,
        fee: money(order.deliveryFeeXaf),
        number: order.number,
        total: money(order.totalXaf),
      };
      return {
        audience: "customer",
        subject: t("quoteReady.subject", { number: order.number }),
        heading: t("quoteReady.heading"),
        preview: t.markup("quoteReady.intro", { ...values, num: text }),
        body: (
          <>
            <Paragraph>
              {t.rich("quoteReady.intro", { ...values, num: keep })}
            </Paragraph>
            <Callout tone="mint">
              {t("quoteReady.next", {
                total: money(order.totalXaf),
                method: method(order),
              })}
            </Callout>
            {summary(order)}
            {viewOrder(order, t("quoteReady.action"))}
          </>
        ),
      };
    }

    case "payment-confirmed": {
      const { order } = content;
      const values = { total: money(order.totalXaf), number: order.number };
      return {
        audience: "customer",
        subject: t("paymentConfirmed.subject", { number: order.number }),
        heading: t("paymentConfirmed.heading"),
        preview: t.markup("paymentConfirmed.intro", { ...values, num: text }),
        body: (
          <>
            <Paragraph>
              {t.rich("paymentConfirmed.intro", { ...values, num: keep })}
            </Paragraph>
            {summary(order)}
            {viewOrder(order, t("paymentConfirmed.action"))}
          </>
        ),
      };
    }

    case "payment-rejected": {
      const { order, reason } = content;
      const values = { number: order.number };
      return {
        audience: "customer",
        subject: t("paymentRejected.subject", { number: order.number }),
        heading: t("paymentRejected.heading"),
        preview: t.markup("paymentRejected.intro", { ...values, num: text }),
        body: (
          <>
            <Paragraph>
              {t.rich("paymentRejected.intro", { ...values, num: keep })}
            </Paragraph>
            <Callout tone="danger" title={t("paymentRejected.reason")}>
              {reason}
            </Callout>
            <Paragraph>{t("paymentRejected.next")}</Paragraph>
            {viewOrder(order, t("paymentRejected.action"))}
          </>
        ),
      };
    }

    case "order-status": {
      const { order, status } = content;
      const values = { number: order.number };
      return {
        audience: "customer",
        subject: t(`orderStatus.subject.${status}`, { number: order.number }),
        heading: t(`orderStatus.heading.${status}`),
        preview: t.markup(`orderStatus.intro.${status}`, {
          ...values,
          num: text,
        }),
        body: (
          <>
            <Paragraph>
              {t.rich(`orderStatus.intro.${status}`, { ...values, num: keep })}
            </Paragraph>
            {summary(order)}
            {viewOrder(order, t("orderStatus.action"))}
          </>
        ),
      };
    }

    case "payment-account-clinic": {
      const { change, settingsLink } = content;
      const methodName = t(`methods.${change.method}`);
      const values = {
        name: change.changedBy,
        method: methodName,
        date: formatDateTime(change.changedAt, locale),
      };
      const intro = change.before
        ? t("paymentAccountClinic.intro", values)
        : t("paymentAccountClinic.added", values);
      const describe = (account: PaymentAccountState) =>
        [
          t("pair", {
            label: t("paymentAccountClinic.number"),
            value: account.number,
          }),
          t("pair", {
            label: t("paymentAccountClinic.accountName"),
            value: account.accountName,
          }),
          t("pair", {
            label: t("paymentAccountClinic.active"),
            value: t(
              account.active
                ? "paymentAccountClinic.yes"
                : "paymentAccountClinic.no",
            ),
          }),
        ].join("\n");
      return {
        audience: "clinic",
        subject: t("paymentAccountClinic.subject", { method: methodName }),
        heading: t("paymentAccountClinic.heading"),
        preview: intro,
        body: (
          <>
            <Paragraph>{intro}</Paragraph>
            <Facts
              rows={[
                ...(change.before
                  ? ([
                      [
                        t("paymentAccountClinic.before"),
                        describe(change.before),
                      ],
                    ] as [string, string][])
                  : []),
                [t("paymentAccountClinic.after"), describe(change.after)],
              ]}
            />
            <Callout tone="warning">
              {t("paymentAccountClinic.warning")}
            </Callout>
            <Action
              t={t}
              href={settingsLink}
              label={t("paymentAccountClinic.action")}
            />
          </>
        ),
      };
    }
  }
}

/** A tag's content as plain text, for preview lines. */
const text = (chunks: string) => chunks;

/** "Thank you, Amina" reads warmer than the full name. */
function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}
